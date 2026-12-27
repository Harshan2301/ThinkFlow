package com.thinkflow.backend.backup;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class BackupSecretGuardTest {

    @Test
    void acceptsExactSecretAndRejectsOthers() {
        String secret = "test-only-secret-value-0123456789";
        BackupSecretGuard guard = new BackupSecretGuard(secret);
        assertTrue(guard.isAuthorized(secret));
        assertFalse(guard.isAuthorized("wrong-secret"));
        assertFalse(guard.isAuthorized(secret + " "));
        assertFalse(guard.isAuthorized(null));
        assertFalse(guard.isAuthorized(""));
    }

    @Test
    void shortConfiguredSecretDisablesEndpoint() {
        assertFalse(new BackupSecretGuard("short-secret").isAuthorized("short-secret"));
    }

    @Test
    void blankConfiguredSecretDisablesEndpoint() {
        assertFalse(new BackupSecretGuard("").isAuthorized("anything"));
        assertFalse(new BackupSecretGuard(null).isAuthorized("anything"));
    }
}
