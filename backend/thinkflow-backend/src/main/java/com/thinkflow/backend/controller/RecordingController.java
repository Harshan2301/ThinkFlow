package com.thinkflow.backend.controller;

import com.thinkflow.backend.dto.RecordingDetailResponse;
import com.thinkflow.backend.dto.RecordingSummaryResponse;
import com.thinkflow.backend.dto.TranscriptResponse;
import com.thinkflow.backend.entity.Recording;
import com.thinkflow.backend.entity.Transcript;
import com.thinkflow.backend.service.CurrentUserService;
import com.thinkflow.backend.service.RecordingService;
import com.thinkflow.backend.service.TranscriptionService;
import jakarta.validation.constraints.NotNull;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Path;
import java.util.List;
import java.util.Locale;

@RestController
@RequestMapping("/api/recordings")
public class RecordingController {

    private final RecordingService recordingService;
    private final TranscriptionService transcriptionService;
    private final CurrentUserService currentUserService;

    public RecordingController(RecordingService recordingService,
                               TranscriptionService transcriptionService,
                               CurrentUserService currentUserService) {
        this.recordingService = recordingService;
        this.transcriptionService = transcriptionService;
        this.currentUserService = currentUserService;
    }

    @GetMapping
    public ResponseEntity<List<RecordingSummaryResponse>> listMyRecordings() {
        Long userId = currentUserService.getCurrentUserId();
        return ResponseEntity.ok(recordingService.listSummaries(userId));
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<RecordingSummaryResponse> uploadRecording(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "durationSeconds", required = false) Integer durationSeconds) {
        Long userId = currentUserService.getCurrentUserId();
        Recording recording = recordingService.saveUpload(file, durationSeconds, userId);
        return new ResponseEntity<>(recordingService.toSummary(recording), HttpStatus.CREATED);
    }

    @GetMapping("/{id}")
    public ResponseEntity<RecordingDetailResponse> getRecording(@PathVariable Long id) {
        Long userId = currentUserService.getCurrentUserId();
        return ResponseEntity.ok(recordingService.getDetail(id, userId));
    }

    @GetMapping("/{id}/transcript")
    public ResponseEntity<TranscriptResponse> getTranscript(@PathVariable Long id) {
        Long userId = currentUserService.getCurrentUserId();
        Transcript transcript = transcriptionService.getTranscriptForRecording(id, userId);
        return ResponseEntity.ok(TranscriptResponse.from(transcript));
    }

    @GetMapping("/{id}/audio")
    public ResponseEntity<Resource> getAudio(@PathVariable Long id) {
        Long userId = currentUserService.getCurrentUserId();
        Path path = recordingService.getAudioPath(id, userId);
        Resource resource = new FileSystemResource(path);
        String filename = path.getFileName().toString().toLowerCase(Locale.ROOT);
        MediaType mediaType = MediaType.APPLICATION_OCTET_STREAM;
        if (filename.endsWith(".webm")) {
            mediaType = MediaType.parseMediaType("audio/webm");
        } else if (filename.endsWith(".mp3") || filename.endsWith(".mpeg")) {
            mediaType = MediaType.parseMediaType("audio/mpeg");
        } else if (filename.endsWith(".wav")) {
            mediaType = MediaType.parseMediaType("audio/wav");
        } else if (filename.endsWith(".m4a") || filename.endsWith(".mp4")) {
            mediaType = MediaType.parseMediaType("audio/mp4");
        } else if (filename.endsWith(".ogg") || filename.endsWith(".opus")) {
            mediaType = MediaType.parseMediaType("audio/ogg");
        } else if (filename.endsWith(".aac")) {
            mediaType = MediaType.parseMediaType("audio/aac");
        } else if (filename.endsWith(".flac")) {
            mediaType = MediaType.parseMediaType("audio/flac");
        }
        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .body(resource);
    }

    @PostMapping("/{id}/process")
    public ResponseEntity<RecordingDetailResponse> processRecording(@PathVariable Long id) {
        Long userId = currentUserService.getCurrentUserId();
        return ResponseEntity.ok(recordingService.processAndGetDetail(id, userId));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteRecording(@PathVariable Long id) {
        Long userId = currentUserService.getCurrentUserId();
        recordingService.deleteRecording(id, userId);
        return ResponseEntity.noContent().build();
    }
}
