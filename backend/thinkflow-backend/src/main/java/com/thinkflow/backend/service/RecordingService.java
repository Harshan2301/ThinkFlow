package com.thinkflow.backend.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.thinkflow.backend.dto.RecordingDetailResponse;
import com.thinkflow.backend.dto.RecordingSummaryResponse;
import com.thinkflow.backend.dto.TaskResponse;
import com.thinkflow.backend.dto.TranscriptResponse;
import com.thinkflow.backend.entity.Recording;
import com.thinkflow.backend.entity.RecordingAnalysis;
import com.thinkflow.backend.entity.RecordingStatus;
import com.thinkflow.backend.entity.Task;
import com.thinkflow.backend.entity.Transcript;
import com.thinkflow.backend.exception.BadRequestException;
import com.thinkflow.backend.exception.ResourceNotFoundException;
import com.thinkflow.backend.repository.RecordingAnalysisRepository;
import com.thinkflow.backend.repository.RecordingRepository;
import com.thinkflow.backend.repository.TaskRepository;
import com.thinkflow.backend.repository.TranscriptRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class RecordingService {

    private static final Set<String> ALLOWED_EXTENSIONS =
            Set.of("webm", "mp3", "wav", "m4a", "ogg", "mpeg", "mp4", "aac", "flac", "opus");

    private final RecordingRepository recordingRepository;
    private final TranscriptRepository transcriptRepository;
    private final RecordingAnalysisRepository analysisRepository;
    private final TaskRepository taskRepository;
    private final TranscriptionService transcriptionService;
    private final ObjectMapper objectMapper;

    @Value("${file.upload.path:/tmp/thinkflow-uploads}")
    private String uploadPath;

    @Value("${file.max.size:10485760}")
    private long maxFileSize;

    public RecordingService(RecordingRepository recordingRepository,
                            TranscriptRepository transcriptRepository,
                            RecordingAnalysisRepository analysisRepository,
                            TaskRepository taskRepository,
                            TranscriptionService transcriptionService,
                            ObjectMapper objectMapper) {
        this.recordingRepository = recordingRepository;
        this.transcriptRepository = transcriptRepository;
        this.analysisRepository = analysisRepository;
        this.taskRepository = taskRepository;
        this.transcriptionService = transcriptionService;
        this.objectMapper = objectMapper;
    }

    public Recording saveUpload(MultipartFile file, Integer durationSeconds, Long userId) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Audio file is required");
        }
        if (file.getSize() > maxFileSize) {
            throw new BadRequestException("Audio file is too large. Maximum size is "
                    + (maxFileSize / (1024 * 1024)) + "MB");
        }

        String originalFilename = sanitizeFilename(file.getOriginalFilename());
        String extension = extractExtension(originalFilename);
        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new BadRequestException("Unsupported audio format '" + extension
                    + "'. Supported: webm, mp3, wav, m4a, ogg, mp4, aac, flac, opus");
        }

        String storedFilename = "rec_" + userId + "_" + System.currentTimeMillis() + "_"
                + UUID.randomUUID().toString().substring(0, 8) + "." + extension;

        Path uploadDir = Paths.get(uploadPath).toAbsolutePath().normalize();
        Path target = uploadDir.resolve(storedFilename).normalize();
        if (!target.startsWith(uploadDir)) {
            throw new BadRequestException("Invalid upload path");
        }

        try {
            Files.createDirectories(uploadDir);
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            throw new RuntimeException("Failed to store audio file: " + e.getMessage(), e);
        }

        Recording recording = Recording.builder()
                .userId(userId)
                .filename(storedFilename)
                .originalFilename(originalFilename)
                .fileSize(file.getSize())
                .durationSeconds(durationSeconds != null && durationSeconds >= 0 ? durationSeconds : null)
                .status(RecordingStatus.UPLOADED)
                .cloudStoragePath(target.toString())
                .createdAt(LocalDateTime.now())
                .build();
        return recordingRepository.save(recording);
    }

    public List<RecordingSummaryResponse> listSummaries(Long userId) {
        return recordingRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toSummary)
                .toList();
    }

    public RecordingSummaryResponse getSummary(Long recordingId, Long userId) {
        Recording recording = getOwnedRecording(recordingId, userId);
        return toSummary(recording);
    }

    public RecordingDetailResponse getDetail(Long recordingId, Long userId) {
        Recording recording = getOwnedRecording(recordingId, userId);
        Transcript transcript = transcriptRepository.findByRecordingId(recordingId).orElse(null);
        RecordingAnalysis analysis = analysisRepository.findByRecordingId(recordingId).orElse(null);
        List<TaskResponse> tasks = taskRepository
                .findByRecordingIdAndUserIdOrderByCreatedAtAsc(recordingId, userId).stream()
                .map(TaskResponse::from)
                .toList();

        return RecordingDetailResponse.builder()
                .recording(toSummary(recording))
                .transcript(TranscriptResponse.from(transcript))
                .summary(analysis != null ? analysis.getSummary() : null)
                .keyPoints(parseKeyPoints(analysis != null ? analysis.getKeyPoints() : null))
                .tasks(tasks)
                .build();
    }

    public Recording processRecording(Long recordingId, Long userId) {
        return transcriptionService.processRecording(recordingId, userId);
    }

    public RecordingDetailResponse processAndGetDetail(Long recordingId, Long userId) {
        transcriptionService.processRecording(recordingId, userId);
        return getDetail(recordingId, userId);
    }

    public Recording getOwnedRecording(Long recordingId, Long userId) {
        return recordingRepository.findByIdAndUserId(recordingId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Recording not found"));
    }

    public Path getAudioPath(Long recordingId, Long userId) {
        Recording recording = getOwnedRecording(recordingId, userId);
        if (recording.getCloudStoragePath() == null) {
            throw new ResourceNotFoundException("Recording audio file not found");
        }
        Path path = Path.of(recording.getCloudStoragePath());
        if (!Files.exists(path)) {
            throw new ResourceNotFoundException("Recording audio file not found on disk");
        }
        return path;
    }

    public void deleteRecording(Long recordingId, Long userId) {
        Recording recording = getOwnedRecording(recordingId, userId);

        List<Task> tasks = taskRepository
                .findByRecordingIdAndUserIdOrderByCreatedAtAsc(recordingId, userId);
        if (!tasks.isEmpty()) {
            taskRepository.deleteAll(tasks);
        }

        if (recording.getCloudStoragePath() != null) {
            try {
                Files.deleteIfExists(Path.of(recording.getCloudStoragePath()));
            } catch (IOException ignored) {
                // best-effort file cleanup
            }
        }
        // Transcripts and analyses are removed by database ON DELETE CASCADE
        recordingRepository.delete(recording);
    }

    public RecordingSummaryResponse toSummary(Recording recording) {
        RecordingAnalysis analysis = analysisRepository.findByRecordingId(recording.getId()).orElse(null);
        boolean hasTranscript = transcriptRepository.findByRecordingId(recording.getId()).isPresent();
        int taskCount = taskRepository
                .findByRecordingIdAndUserIdOrderByCreatedAtAsc(recording.getId(), recording.getUserId()).size();

        return RecordingSummaryResponse.builder()
                .id(recording.getId())
                .originalFilename(recording.getOriginalFilename())
                .durationSeconds(recording.getDurationSeconds())
                .fileSize(recording.getFileSize())
                .status(recording.getStatus())
                .createdAt(recording.getCreatedAt())
                .summary(analysis != null ? analysis.getSummary() : null)
                .keyPoints(parseKeyPoints(analysis != null ? analysis.getKeyPoints() : null))
                .taskCount(taskCount)
                .hasTranscript(hasTranscript)
                .build();
    }

    private List<String> parseKeyPoints(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<List<String>>() {
            });
        } catch (Exception e) {
            return List.of();
        }
    }

    private String sanitizeFilename(String name) {
        if (name == null || name.isBlank()) {
            return "recording.webm";
        }
        String cleaned = name.replace('\\', '/');
        int slash = cleaned.lastIndexOf('/');
        if (slash >= 0) {
            cleaned = cleaned.substring(slash + 1);
        }
        cleaned = cleaned.replaceAll("[^A-Za-z0-9._-]", "_");
        if (cleaned.isBlank() || cleaned.equals(".") || cleaned.equals("..")) {
            return "recording.webm";
        }
        return cleaned.length() > 200 ? cleaned.substring(cleaned.length() - 200) : cleaned;
    }

    private String extractExtension(String filename) {
        int dot = filename.lastIndexOf('.');
        if (dot < 0 || dot == filename.length() - 1) {
            return "webm";
        }
        return filename.substring(dot + 1).toLowerCase(Locale.ROOT);
    }
}
