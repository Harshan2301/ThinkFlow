package com.thinkflow.backend.controller;

import com.thinkflow.backend.dto.RecordingDetailResponse;
import com.thinkflow.backend.dto.TranscriptResponse;
import com.thinkflow.backend.dto.UpdateTranscriptRequest;
import com.thinkflow.backend.entity.Recording;
import com.thinkflow.backend.entity.Transcript;
import com.thinkflow.backend.service.CurrentUserService;
import com.thinkflow.backend.service.RecordingService;
import com.thinkflow.backend.service.TranscriptionService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/transcripts")
public class TranscriptController {

    private final TranscriptionService transcriptionService;
    private final RecordingService recordingService;
    private final CurrentUserService currentUserService;

    public TranscriptController(TranscriptionService transcriptionService,
                                RecordingService recordingService,
                                CurrentUserService currentUserService) {
        this.transcriptionService = transcriptionService;
        this.recordingService = recordingService;
        this.currentUserService = currentUserService;
    }

    @GetMapping("/{id}")
    public ResponseEntity<TranscriptResponse> getTranscript(@PathVariable Long id) {
        Long userId = currentUserService.getCurrentUserId();
        return ResponseEntity.ok(TranscriptResponse.from(transcriptionService.getOwnedTranscript(id, userId)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<TranscriptResponse> updateTranscript(@PathVariable Long id,
                                                              @Valid @RequestBody UpdateTranscriptRequest request) {
        Long userId = currentUserService.getCurrentUserId();
        Transcript updated = transcriptionService.updateTranscript(id, userId, request.getText());
        return ResponseEntity.ok(TranscriptResponse.from(updated));
    }

    @PostMapping("/{id}/analyze")
    public ResponseEntity<RecordingDetailResponse> reanalyze(@PathVariable Long id) {
        Long userId = currentUserService.getCurrentUserId();
        Recording recording = transcriptionService.reanalyzeTranscript(id, userId);
        return ResponseEntity.ok(recordingService.getDetail(recording.getId(), userId));
    }
}
