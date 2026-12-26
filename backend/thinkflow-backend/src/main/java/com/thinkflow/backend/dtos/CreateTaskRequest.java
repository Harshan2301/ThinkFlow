package com.thinkflow.backend.dto;

import com.thinkflow.backend.entity.TaskPriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.time.LocalDateTime;

@Data
public class CreateTaskRequest {
    @NotBlank(message = "Description is required")
    @Size(max = 2000, message = "Description is too long")
    private String description;

    private TaskPriority priority;

    private LocalDateTime deadline;
}
