package com.thinkflow.backend.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.thinkflow.backend.dto.AiAnalysisResult;
import com.thinkflow.backend.entity.Recording;
import com.thinkflow.backend.entity.RecordingAnalysis;
import com.thinkflow.backend.entity.RecordingStatus;
import com.thinkflow.backend.entity.Task;
import com.thinkflow.backend.entity.TaskPriority;
import com.thinkflow.backend.entity.TaskStatus;
import com.thinkflow.backend.entity.Transcript;
import com.thinkflow.backend.exception.BadRequestException;
import com.thinkflow.backend.exception.ResourceNotFoundException;
import com.thinkflow.backend.repository.RecordingAnalysisRepository;
import com.thinkflow.backend.repository.RecordingRepository;
import com.thinkflow.backend.repository.TaskRepository;
import com.thinkflow.backend.repository.TranscriptRepository;
import org.springframework.stereotype.Service;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

@Service
public class TranscriptionService {

    private final RecordingRepository recordingRepository;
    private final TranscriptRepository transcriptRepository;
    private final RecordingAnalysisRepository analysisRepository;
    private final TaskRepository taskRepository;
    private final AiClientService aiClientService;
    private final ObjectMapper objectMapper;

    public TranscriptionService(RecordingRepository recordingRepository,
                                TranscriptRepository transcriptRepository,
                                RecordingAnalysisRepository analysisRepository,
                                TaskRepository taskRepository,
                                AiClientService aiClientService,
                                ObjectMapper objectMapper) {
        this.recordingRepository = recordingRepository;
        this.transcriptRepository = transcriptRepository;
        this.analysisRepository = analysisRepository;
        this.taskRepository = taskRepository;
        this.aiClientService = aiClientService;
        this.objectMapper = objectMapper;
    }

    /**
     * Full pipeline: Whisper transcription -> transcript persistence -> AI summary/task extraction -> task persistence.
     */
    public Recording processRecording(Long recordingId, Long userId) {
        Recording recording = recordingRepository.findByIdAndUserId(recordingId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Recording not found"));

        Path audioPath = resolveAudioPath(recording);

        try {
            recording.setStatus(RecordingStatus.TRANSCRIBING);
            recording = recordingRepository.save(recording);

            AiClientService.TranscriptionResult transcription =
                    aiClientService.transcribe(audioPath, recording.getOriginalFilename(), null);

            Transcript transcript = transcriptRepository.findByRecordingId(recordingId)
                    .orElseGet(() -> Transcript.builder()
                            .recordingId(recordingId)
                            .userId(userId)
                            .build());
            transcript.setRecordingId(recordingId);
            transcript.setUserId(userId);
            transcript.setText(transcription.text());
            transcript.setLanguage(transcription.language());
            transcript.setConfidenceScore(transcription.confidenceScore());
            transcript.setIsEditable(true);
            transcript = transcriptRepository.save(transcript);

            recording.setStatus(RecordingStatus.ANALYZING);
            recording = recordingRepository.save(recording);

            analyzeAndStore(recording, userId, transcript);

            recording.setStatus(RecordingStatus.COMPLETED);
            return recordingRepository.save(recording);
        } catch (RuntimeException e) {
            markFailed(recording);
            throw e;
        }
    }

    /**
     * Re-runs AI summarization/task extraction on the stored (possibly user-edited) transcript.
     */
    public Recording reanalyzeTranscript(Long transcriptId, Long userId) {
        Transcript transcript = transcriptRepository.findByIdAndUserId(transcriptId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Transcript not found"));
        Recording recording = recordingRepository.findByIdAndUserId(transcript.getRecordingId(), userId)
                .orElseThrow(() -> new ResourceNotFoundException("Recording not found"));

        try {
            recording.setStatus(RecordingStatus.ANALYZING);
            recording = recordingRepository.save(recording);

            analyzeAndStore(recording, userId, transcript);

            recording.setStatus(RecordingStatus.COMPLETED);
            return recordingRepository.save(recording);
        } catch (RuntimeException e) {
            markFailed(recording);
            throw e;
        }
    }

    public Transcript updateTranscript(Long transcriptId, Long userId, String text) {
        Transcript transcript = transcriptRepository.findByIdAndUserId(transcriptId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Transcript not found"));
        if (Boolean.FALSE.equals(transcript.getIsEditable())) {
            throw new BadRequestException("Transcript is not editable");
        }
        String trimmed = text == null ? "" : text.trim();
        if (trimmed.isEmpty()) {
            throw new BadRequestException("Transcript text is required");
        }
        transcript.setText(trimmed);
        return transcriptRepository.save(transcript);
    }

    public Transcript getTranscriptForRecording(Long recordingId, Long userId) {
        Recording recording = recordingRepository.findByIdAndUserId(recordingId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Recording not found"));
        return transcriptRepository.findByRecordingId(recording.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Transcript not found"));
    }

    public Transcript getOwnedTranscript(Long transcriptId, Long userId) {
        return transcriptRepository.findByIdAndUserId(transcriptId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Transcript not found"));
    }

    private void analyzeAndStore(Recording recording, Long userId, Transcript transcript) {
        AiAnalysisResult result = aiClientService.analyze(transcript.getText());

        RecordingAnalysis analysis = analysisRepository.findByRecordingId(recording.getId())
                .orElseGet(RecordingAnalysis::new);
        analysis.setRecordingId(recording.getId());
        analysis.setUserId(userId);
        analysis.setSummary(result.getSummary());
        analysis.setKeyPoints(serializeKeyPoints(result.getKeyPoints()));
        analysisRepository.save(analysis);

        List<Task> existingTasks =
                taskRepository.findByRecordingIdAndUserIdOrderByCreatedAtAsc(recording.getId(), userId);
        if (!existingTasks.isEmpty()) {
            taskRepository.deleteAll(existingTasks);
        }

        if (result.getTasks() != null) {
            for (AiAnalysisResult.ExtractedTask extracted : result.getTasks()) {
                Task task = Task.builder()
                        .userId(userId)
                        .recordingId(recording.getId())
                        .description(extracted.getDescription())
                        .priority(extracted.getPriority() != null ? extracted.getPriority() : TaskPriority.MEDIUM)
                        .status(TaskStatus.PENDING)
                        .deadline(extracted.getDeadline())
                        .completed(false)
                        .build();
                taskRepository.save(task);
            }
        }
    }

    private Path resolveAudioPath(Recording recording) {
        if (recording.getCloudStoragePath() == null || recording.getCloudStoragePath().isBlank()) {
            throw new ResourceNotFoundException("Recording audio file not found");
        }
        Path path = Path.of(recording.getCloudStoragePath());
        if (!Files.exists(path)) {
            throw new ResourceNotFoundException("Recording audio file not found on disk");
        }
        return path;
    }

    private void markFailed(Recording recording) {
        if (recording != null && recording.getId() != null) {
            recording.setStatus(RecordingStatus.FAILED);
            recordingRepository.save(recording);
        }
    }

    private String serializeKeyPoints(List<String> keyPoints) {
        try {
            return objectMapper.writeValueAsString(keyPoints == null ? List.of() : keyPoints);
        } catch (Exception e) {
            return "[]";
        }
    }
}
