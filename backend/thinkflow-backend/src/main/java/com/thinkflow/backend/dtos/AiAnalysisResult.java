package com.thinkflow.backend.dto;

import com.thinkflow.backend.entity.TaskPriority;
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
public class AiAnalysisResult {
    private String summary;
    private List<String> keyPoints;
    private List<ExtractedTask> tasks;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ExtractedTask {
        private String description;
        private TaskPriority priority;
        private LocalDateTime deadline;
    }
}
