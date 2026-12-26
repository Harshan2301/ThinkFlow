package com.thinkflow.backend.dto;

import com.thinkflow.backend.entity.TaskPriority;
import com.thinkflow.backend.entity.TaskStatus;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class UpdateTaskRequest {
    private String description;
    private TaskPriority priority;
    private TaskStatus status;
    private LocalDateTime deadline;
    private Boolean completed;
}
