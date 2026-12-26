package com.thinkflow.backend.dto;

import com.thinkflow.backend.entity.RecordingStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RecordingSummaryResponse {
    private Long id;
    private String originalFilename;
    private Integer durationSeconds;
    private Long fileSize;
    private RecordingStatus status;
    private LocalDateTime createdAt;
    private String summary;
    private List<String> keyPoints;
    private int taskCount;
    private boolean hasTranscript;
}
