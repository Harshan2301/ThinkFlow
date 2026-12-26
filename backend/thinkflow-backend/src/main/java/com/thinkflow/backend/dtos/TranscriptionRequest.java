package com.thinkflow.backend.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class TranscriptionRequest {
    @NotNull(message = "Recording ID is required")
    private Long recordingId;
}
