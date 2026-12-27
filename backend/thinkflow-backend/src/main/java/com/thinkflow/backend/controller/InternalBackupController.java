package com.thinkflow.backend.controller;

import com.thinkflow.backend.backup.AudioArchiveService;
import com.thinkflow.backend.backup.BackupSecretGuard;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;

@RestController
@RequestMapping("/internal/backup")
public class InternalBackupController {

    private final BackupSecretGuard backupSecretGuard;
    private final AudioArchiveService audioArchiveService;

    public InternalBackupController(BackupSecretGuard backupSecretGuard, AudioArchiveService audioArchiveService) {
        this.backupSecretGuard = backupSecretGuard;
        this.audioArchiveService = audioArchiveService;
    }

    @GetMapping("/audio-archive")
    public void exportAudioArchive(HttpServletRequest request, HttpServletResponse response) throws IOException {
        if (!backupSecretGuard.isAuthorized(request.getHeader("X-Backup-Secret"))) {
            response.setStatus(HttpServletResponse.SC_NOT_FOUND);
            return;
        }

        AudioArchiveService.PreparedArchive prepared = audioArchiveService.prepare();
        response.setContentType("application/zip");
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"thinkflow-audio-backup.zip\"");
        response.setHeader("X-Backup-File-Count", String.valueOf(prepared.entries().size()));
        response.setHeader("X-Backup-Total-Bytes", String.valueOf(prepared.totalBytes()));
        response.setHeader("X-Backup-Manifest-SHA256", prepared.manifestSha256());
        audioArchiveService.writeArchive(response.getOutputStream(), prepared);
    }
}
