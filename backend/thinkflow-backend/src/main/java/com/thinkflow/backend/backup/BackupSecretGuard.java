package com.thinkflow.backend.backup;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * Constant-time guard for the internal backup export endpoint.
 * The configured secret is never logged.
 */
@Component
public class BackupSecretGuard {

    private final String configuredSecret;

    @Autowired
    public BackupSecretGuard(@Value("${backup.api-secret:}") String configuredSecret) {
        this.configuredSecret = configuredSecret == null ? "" : configuredSecret;
    }

    public boolean isAuthorized(String providedSecret) {
        if (!StringUtils.hasText(configuredSecret) || !StringUtils.hasText(providedSecret)) {
            return false;
        }
        byte[] expected = configuredSecret.getBytes(StandardCharsets.UTF_8);
        if (expected.length < 32) {
            return false;
        }
        byte[] provided = providedSecret.getBytes(StandardCharsets.UTF_8);
        return MessageDigest.isEqual(expected, provided);
    }
}
