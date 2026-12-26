package com.thinkflow.backend.repository;

import com.thinkflow.backend.entity.Recording;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RecordingRepository extends JpaRepository<Recording, Long> {

    List<Recording> findByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<Recording> findByIdAndUserId(Long id, Long userId);
}
