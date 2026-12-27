package com.thinkflow.backend.backup;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/**
 * Builds a ZIP archive containing only regular files under the configured upload
 * directory. Symbolic links and paths outside the root are skipped.
 */
@Service
public class AudioArchiveService {

    public record ArchiveEntry(Path file, String relativePath, long size, String sha256) {
    }

    public record PreparedArchive(List<ArchiveEntry> entries, byte[] manifestJson, String manifestSha256,
                                   long totalBytes) {
    }

    private final Path root;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    public AudioArchiveService(@Value("${file.upload.path:/tmp/thinkflow-uploads}") String uploadPath) {
        this.root = Paths.get(uploadPath).toAbsolutePath().normalize();
    }

    AudioArchiveService(Path root) {
        this.root = root.toAbsolutePath().normalize();
    }

    public PreparedArchive prepare() throws IOException {
        List<ArchiveEntry> entries = new ArrayList<>();
        if (Files.isDirectory(root)) {
            try (Stream<Path> stream = Files.walk(root)) {
                stream.filter(path -> !path.equals(root))
                        .filter(path -> !Files.isSymbolicLink(path))
                        .filter(path -> Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS))
                        .forEach(path -> {
                            Path normalized = path.toAbsolutePath().normalize();
                            if (!normalized.startsWith(root)) {
                                return;
                            }
                            String relative = root.relativize(normalized).toString().replace('\\', '/');
                            try {
                                entries.add(new ArchiveEntry(normalized, relative, Files.size(normalized), sha256(normalized)));
                            } catch (IOException e) {
                                throw new IllegalStateException("Failed to read audio file for backup: " + relative, e);
                            }
                        });
            }
        }
        entries.sort(Comparator.comparing(ArchiveEntry::relativePath));
        byte[] manifestJson = buildManifest(entries);
        long totalBytes = entries.stream().mapToLong(ArchiveEntry::size).sum();
        return new PreparedArchive(List.copyOf(entries), manifestJson, sha256(manifestJson), totalBytes);
    }

    public void writeArchive(OutputStream out, PreparedArchive prepared) throws IOException {
        try (ZipOutputStream zip = new ZipOutputStream(out)) {
            zip.putNextEntry(new ZipEntry("manifest.json"));
            zip.write(prepared.manifestJson());
            zip.closeEntry();
            for (ArchiveEntry entry : prepared.entries()) {
                zip.putNextEntry(new ZipEntry("audio/" + entry.relativePath()));
                Files.copy(entry.file(), zip);
                zip.closeEntry();
            }
        }
    }

    private byte[] buildManifest(List<ArchiveEntry> entries) throws IOException {
        ObjectNode rootNode = objectMapper.createObjectNode();
        rootNode.put("version", 1);
        rootNode.put("generatedAt", Instant.now().toString());
        rootNode.put("fileCount", entries.size());
        rootNode.put("totalBytes", entries.stream().mapToLong(ArchiveEntry::size).sum());
        ArrayNode files = rootNode.putArray("files");
        for (ArchiveEntry entry : entries) {
            ObjectNode fileNode = files.addObject();
            fileNode.put("path", "audio/" + entry.relativePath());
            fileNode.put("filename", entry.file().getFileName().toString());
            fileNode.put("size", entry.size());
            fileNode.put("sha256", entry.sha256());
        }
        return objectMapper.writeValueAsBytes(rootNode);
    }

    private String sha256(Path path) throws IOException {
        MessageDigest digest = newMessageDigest();
        try (InputStream in = Files.newInputStream(path)) {
            byte[] buffer = new byte[8192];
            int read;
            while ((read = in.read(buffer)) != -1) {
                digest.update(buffer, 0, read);
            }
        }
        return HexFormat.of().formatHex(digest.digest());
    }

    private String sha256(byte[] bytes) {
        return HexFormat.of().formatHex(newMessageDigest().digest(bytes));
    }

    private MessageDigest newMessageDigest() {
        try {
            return MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
