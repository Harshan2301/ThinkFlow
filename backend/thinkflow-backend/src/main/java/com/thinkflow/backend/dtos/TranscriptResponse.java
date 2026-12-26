package com.thinkflow.backend.dto;

import com.thinkflow.backend.entity.Transcript;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TranscriptResponse {
    private Long id;
    private Long recordingId;
    private String text;
    private String language;
    private Double confidenceScore;
    private Boolean isEditable;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static TranscriptResponse from(Transcript transcript) {
        if (transcript == null) return null;
        return TranscriptResponse.builder()
                .id(transcript.getId())
                .recordingId(transcript.getRecordingId())
                .text(transcript.getText())
                .language(transcript.getLanguage())
                .confidenceScore(transcript.getConfidenceScore())
                .isEditable(transcript.getIsEditable())
                .createdAt(transcript.getCreatedAt())
                .updatedAt(transcript.getUpdatedAt())
                .build();
    }
}
