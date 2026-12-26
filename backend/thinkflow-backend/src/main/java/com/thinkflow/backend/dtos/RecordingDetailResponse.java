package com.thinkflow.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RecordingDetailResponse {
    private RecordingSummaryResponse recording;
    private TranscriptResponse transcript;
    private String summary;
    private List<String> keyPoints;
    private List<TaskResponse> tasks;
}
