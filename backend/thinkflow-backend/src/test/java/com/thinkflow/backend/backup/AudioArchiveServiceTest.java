package com.thinkflow.backend.backup;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

class AudioArchiveServiceTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void createsZipWithManifestAndHashedFiles(@TempDir Path root) throws Exception {
        Files.writeString(root.resolve("a.webm"), "hello-audio");
        Path sub = Files.createDirectory(root.resolve("nested"));
        Files.writeString(sub.resolve("b.wav"), "wav-bytes");

        AudioArchiveService service = new AudioArchiveService(root);
        AudioArchiveService.PreparedArchive prepared = service.prepare();
        assertEquals(2, prepared.entries().size());
        assertEquals(20, prepared.totalBytes());

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        service.writeArchive(out, prepared);
        Map<String, byte[]> entries = readZip(out.toByteArray());

        assertTrue(entries.containsKey("manifest.json"));
        assertTrue(entries.containsKey("audio/a.webm"));
        assertTrue(entries.containsKey("audio/nested/b.wav"));

        JsonNode manifest = objectMapper.readTree(entries.get("manifest.json"));
        assertEquals(2, manifest.get("fileCount").asInt());
        assertEquals(20, manifest.get("totalBytes").asLong());
        JsonNode files = manifest.get("files");
        assertEquals("audio/a.webm", files.get(0).get("path").asText());
        assertEquals(sha256("hello-audio".getBytes(StandardCharsets.UTF_8)), files.get(0).get("sha256").asText());
        assertEquals(sha256("wav-bytes".getBytes(StandardCharsets.UTF_8)), files.get(1).get("sha256").asText());
    }

    @Test
    void skipsSymlinksPointingOutsideRoot(@TempDir Path root, @TempDir Path outside) throws Exception {
        Path secret = outside.resolve("outside.txt");
        Files.writeString(secret, "do-not-export");
        Files.writeString(root.resolve("inside.webm"), "inside");
        boolean linked;
        try {
            Files.createSymbolicLink(root.resolve("link.webm"), secret);
            linked = true;
        } catch (Exception e) {
            linked = false;
        }
        assumeTrue(linked, "symlink creation not available");

        AudioArchiveService service = new AudioArchiveService(root);
        AudioArchiveService.PreparedArchive prepared = service.prepare();

        assertEquals(1, prepared.entries().size());
        assertEquals("inside.webm", prepared.entries().get(0).relativePath());
    }

    @Test
    void emptyDirectoryProducesManifestOnlyArchive(@TempDir Path root) throws Exception {
        AudioArchiveService service = new AudioArchiveService(root);
        AudioArchiveService.PreparedArchive prepared = service.prepare();
        assertEquals(0, prepared.entries().size());

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        service.writeArchive(out, prepared);
        Map<String, byte[]> entries = readZip(out.toByteArray());
        assertEquals(1, entries.size());
        assertTrue(entries.containsKey("manifest.json"));
    }

    private Map<String, byte[]> readZip(byte[] bytes) throws Exception {
        Map<String, byte[]> entries = new LinkedHashMap<>();
        try (ZipInputStream zip = new ZipInputStream(new ByteArrayInputStream(bytes))) {
            ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) {
                entries.put(entry.getName(), zip.readAllBytes());
            }
        }
        return entries;
    }

    private String sha256(byte[] bytes) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    }
}
