package com.thinkflow.backend.controller;

import com.thinkflow.backend.dto.RecordingDetailResponse;
import com.thinkflow.backend.dto.TranscriptionRequest;
import com.thinkflow.backend.service.CurrentUserService;
import com.thinkflow.backend.service.RecordingService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/transcription")
public class TranscriptionController {

    private final RecordingService recordingService;
    private final CurrentUserService currentUserService;

    public TranscriptionController(RecordingService recordingService,
                                   CurrentUserService currentUserService) {
        this.recordingService = recordingService;
        this.currentUserService = currentUserService;
    }

    /**
     * Runs the full pipeline (Whisper transcription + AI summary/task extraction) for a recording owned by the caller.
     */
    @PostMapping
    public ResponseEntity<RecordingDetailResponse> transcribe(@Valid @RequestBody TranscriptionRequest request) {
        Long userId = currentUserService.getCurrentUserId();
        return ResponseEntity.ok(recordingService.processAndGetDetail(request.getRecordingId(), userId));
    }
}
