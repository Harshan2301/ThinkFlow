package com.thinkflow.backend.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class UpdateTranscriptRequest {
    @NotBlank(message = "Transcript text is required")
    private String text;
}
