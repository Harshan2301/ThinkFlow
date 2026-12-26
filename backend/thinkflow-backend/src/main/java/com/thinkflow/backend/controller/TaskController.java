package com.thinkflow.backend.controller;

import com.thinkflow.backend.dto.CreateTaskRequest;
import com.thinkflow.backend.dto.TaskResponse;
import com.thinkflow.backend.dto.UpdateTaskRequest;
import com.thinkflow.backend.service.CurrentUserService;
import com.thinkflow.backend.service.TaskService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {

    private final TaskService taskService;
    private final CurrentUserService currentUserService;

    public TaskController(TaskService taskService, CurrentUserService currentUserService) {
        this.taskService = taskService;
        this.currentUserService = currentUserService;
    }

    @GetMapping
    public ResponseEntity<List<TaskResponse>> listTasks() {
        Long userId = currentUserService.getCurrentUserId();
        return ResponseEntity.ok(taskService.listTasks(userId));
    }

    @PostMapping
    public ResponseEntity<TaskResponse> createTask(@Valid @RequestBody CreateTaskRequest request) {
        Long userId = currentUserService.getCurrentUserId();
        return new ResponseEntity<>(taskService.createTask(userId, request), HttpStatus.CREATED);
    }

    @PatchMapping("/{id}")
    public ResponseEntity<TaskResponse> updateTask(@PathVariable Long id,
                                                   @RequestBody UpdateTaskRequest request) {
        Long userId = currentUserService.getCurrentUserId();
        return ResponseEntity.ok(taskService.updateTask(userId, id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTask(@PathVariable Long id) {
        Long userId = currentUserService.getCurrentUserId();
        taskService.deleteTask(userId, id);
        return ResponseEntity.noContent().build();
    }
}
