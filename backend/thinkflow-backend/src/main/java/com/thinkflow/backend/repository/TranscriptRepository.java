package com.thinkflow.backend.repository;

import com.thinkflow.backend.entity.Transcript;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TranscriptRepository extends JpaRepository<Transcript, Long> {

    Optional<Transcript> findByRecordingId(Long recordingId);

    Optional<Transcript> findByIdAndUserId(Long id, Long userId);

    List<Transcript> findByUserIdOrderByCreatedAtDesc(Long userId);
}
