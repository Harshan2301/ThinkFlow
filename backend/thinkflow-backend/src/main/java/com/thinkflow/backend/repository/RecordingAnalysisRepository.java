package com.thinkflow.backend.repository;

import com.thinkflow.backend.entity.RecordingAnalysis;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RecordingAnalysisRepository extends JpaRepository<RecordingAnalysis, Long> {

    Optional<RecordingAnalysis> findByRecordingId(Long recordingId);

    Optional<RecordingAnalysis> findByRecordingIdAndUserId(Long recordingId, Long userId);
}
