package com.thinkflow.backend.service;

import com.thinkflow.backend.dto.CreateTaskRequest;
import com.thinkflow.backend.dto.TaskResponse;
import com.thinkflow.backend.dto.UpdateTaskRequest;
import com.thinkflow.backend.entity.Task;
import com.thinkflow.backend.entity.TaskPriority;
import com.thinkflow.backend.entity.TaskStatus;
import com.thinkflow.backend.exception.BadRequestException;
import com.thinkflow.backend.exception.ResourceNotFoundException;
import com.thinkflow.backend.repository.TaskRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class TaskService {

    private final TaskRepository taskRepository;

    public TaskService(TaskRepository taskRepository) {
        this.taskRepository = taskRepository;
    }

    public List<TaskResponse> listTasks(Long userId) {
        return taskRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(TaskResponse::from)
                .toList();
    }

    public TaskResponse createTask(Long userId, CreateTaskRequest request) {
        Task task = Task.builder()
                .userId(userId)
                .description(request.getDescription().trim())
                .priority(request.getPriority() != null ? request.getPriority() : TaskPriority.MEDIUM)
                .status(TaskStatus.PENDING)
                .deadline(request.getDeadline())
                .completed(false)
                .build();
        return TaskResponse.from(taskRepository.save(task));
    }

    public TaskResponse updateTask(Long userId, Long taskId, UpdateTaskRequest request) {
        Task task = taskRepository.findByIdAndUserId(taskId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));

        if (request.getDescription() != null) {
            String description = request.getDescription().trim();
            if (description.isEmpty()) {
                throw new BadRequestException("Task description cannot be empty");
            }
            task.setDescription(description);
        }
        if (request.getPriority() != null) {
            task.setPriority(request.getPriority());
        }
        if (request.getDeadline() != null) {
            task.setDeadline(request.getDeadline());
        }

        if (request.getCompleted() != null) {
            if (request.getCompleted()) {
                task.setCompleted(true);
                task.setStatus(TaskStatus.COMPLETED);
                if (task.getCompletedAt() == null) {
                    task.setCompletedAt(LocalDateTime.now());
                }
            } else {
                task.setCompleted(false);
                if (task.getStatus() == TaskStatus.COMPLETED) {
                    task.setStatus(TaskStatus.PENDING);
                }
                task.setCompletedAt(null);
            }
        }

        if (request.getStatus() != null) {
            task.setStatus(request.getStatus());
            if (request.getStatus() == TaskStatus.COMPLETED) {
                task.setCompleted(true);
                if (task.getCompletedAt() == null) {
                    task.setCompletedAt(LocalDateTime.now());
                }
            } else {
                task.setCompleted(false);
                task.setCompletedAt(null);
            }
        }

        return TaskResponse.from(taskRepository.save(task));
    }

    public void deleteTask(Long userId, Long taskId) {
        Task task = taskRepository.findByIdAndUserId(taskId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));
        taskRepository.delete(task);
    }
}
