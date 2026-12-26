package com.thinkflow.backend.repository;

import com.thinkflow.backend.entity.Task;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TaskRepository extends JpaRepository<Task, Long> {

    List<Task> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<Task> findByRecordingIdAndUserIdOrderByCreatedAtAsc(Long recordingId, Long userId);

    Optional<Task> findByIdAndUserId(Long id, Long userId);
}
