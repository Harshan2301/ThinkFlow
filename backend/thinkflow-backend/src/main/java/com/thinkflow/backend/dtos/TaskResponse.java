package com.thinkflow.backend.dto;

import com.thinkflow.backend.entity.Task;
import com.thinkflow.backend.entity.TaskPriority;
import com.thinkflow.backend.entity.TaskStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TaskResponse {
    private Long id;
    private Long recordingId;
    private String description;
    private TaskPriority priority;
    private TaskStatus status;
    private LocalDateTime deadline;
    private Boolean completed;
    private LocalDateTime completedAt;
    private LocalDateTime createdAt;

    public static TaskResponse from(Task task) {
        return TaskResponse.builder()
                .id(task.getId())
                .recordingId(task.getRecordingId())
                .description(task.getDescription())
                .priority(task.getPriority())
                .status(task.getStatus())
                .deadline(task.getDeadline())
                .completed(task.getCompleted())
                .completedAt(task.getCompletedAt())
                .createdAt(task.getCreatedAt())
                .build();
    }
}
