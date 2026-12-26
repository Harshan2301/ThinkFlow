package com.thinkflow.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.thinkflow.backend.dto.AiAnalysisResult;
import com.thinkflow.backend.entity.TaskPriority;
import com.thinkflow.backend.exception.AiApiException;
import com.thinkflow.backend.exception.AiNotConfiguredException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.client.RestTemplate;

import java.net.http.HttpClient;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Groq AI integration (OpenAI-compatible API).
 *
 * Provider configuration is centralized in application.properties and supplied via environment variables:
 * AI_PROVIDER, GROQ_API_KEY, GROQ_BASE_URL, GROQ_CHAT_MODEL, GROQ_STT_MODEL.
 *
 * - Speech-to-text ("Whisper"): POST {GROQ_BASE_URL}/audio/transcriptions with model GROQ_STT_MODEL
 * - Transcript analysis:        POST {GROQ_BASE_URL}/chat/completions with model GROQ_CHAT_MODEL (JSON object mode)
 *
 * OpenAI keys (OPENAI_API_KEY) and the obsolete WHISPER_API_KEY are never consulted.
 */
@Service
public class AiClientService {

    private static final Logger log = LoggerFactory.getLogger(AiClientService.class);
    private static final Pattern KEY_PATTERN = Pattern.compile("(?:gsk_|sk-)[A-Za-z0-9_\\-]{8,}");
    private static final String SUPPORTED_PROVIDER = "groq";
    private static final int MAX_HTTP_ATTEMPTS = 2;
    private static final int MAX_ANALYSIS_ATTEMPTS = 2;
    private static final long MAX_RETRY_WAIT_MILLIS = 5_000L;
    private static final String INVALID_JSON_PREFIX = "Groq returned invalid JSON";

    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate;

    @Value("${ai.provider:groq}")
    private String aiProvider;

    @Value("${ai.groq.api-key:}")
    private String groqApiKey;

    @Value("${ai.groq.base-url:https://api.groq.com/openai/v1}")
    private String groqBaseUrl;

    @Value("${ai.groq.chat-model:openai/gpt-oss-20b}")
    private String chatModel;

    @Value("${ai.groq.stt-model:whisper-large-v3-turbo}")
    private String sttModel;

    @Value("${ai.max-tokens:4000}")
    private int maxTokens;

    @Value("${ai.temperature:0.7}")
    private double temperature;

    @Value("${ai.max-audio-bytes:26214400}")
    private long maxAudioBytes;

    public AiClientService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        // JDK HttpClient preserves provider error bodies on failed multipart uploads
        // (HttpURLConnection returns an empty 401 body, which used to surface as "Unknown error").
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .version(HttpClient.Version.HTTP_1_1)
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(Duration.ofSeconds(180));
        this.restTemplate = new RestTemplate(factory);
    }

    public record TranscriptionResult(String text, String language, Double confidenceScore) {
    }

    /**
     * Sends an audio file to Groq's Whisper endpoint and returns the actual transcript.
     */
    public TranscriptionResult transcribe(Path audioPath, String originalFilename, String language) {
        String apiKey = resolveGroqKey();
        try {
            byte[] audioBytes = Files.readAllBytes(audioPath);
            if (audioBytes.length == 0) {
                throw new AiApiException("Audio file is empty");
            }
            if (audioBytes.length > maxAudioBytes) {
                throw new AiApiException("Audio file is too large for Groq transcription ("
                        + audioBytes.length + " bytes; limit " + maxAudioBytes + " bytes)");
            }
            String filename = (originalFilename != null && !originalFilename.isBlank())
                    ? originalFilename : audioPath.getFileName().toString();

            ByteArrayResource resource = new ByteArrayResource(audioBytes) {
                @Override
                public String getFilename() {
                    return filename;
                }
            };

            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("file", resource);
            body.add("model", sttModel);
            body.add("response_format", "verbose_json");
            if (language != null && !language.isBlank()) {
                body.add("language", language);
            }

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);
            headers.setBearerAuth(apiKey);

            ResponseEntity<String> response = postWithRetry(
                    groqEndpoint("/audio/transcriptions"),
                    new HttpEntity<>(body, headers));

            JsonNode root = objectMapper.readTree(response.getBody() == null ? "{}" : response.getBody());
            String text = root.path("text").asText("").trim();
            if (text.isEmpty()) {
                throw new AiApiException("Groq transcription returned an empty transcript");
            }
            String detectedLanguage = root.hasNonNull("language") ? root.get("language").asText() : language;
            Double confidence = computeConfidence(root.path("segments"));
            return new TranscriptionResult(text, detectedLanguage, confidence);
        } catch (RestClientResponseException e) {
            throw new AiApiException(buildProviderError("Groq transcription", e), e);
        } catch (ResourceAccessException e) {
            throw new AiApiException("Groq transcription request failed: " + safeMessage(e), e);
        } catch (AiNotConfiguredException | AiApiException e) {
            throw e;
        } catch (Exception e) {
            throw new AiApiException("Groq transcription failed: " + safeMessage(e), e);
        }
    }

    /**
     * Sends the transcript to Groq Chat Completions (JSON object mode) to produce a summary,
     * key points and extracted tasks. Invalid JSON responses are retried once, then rejected.
     */
    public AiAnalysisResult analyze(String transcriptText) {
        String apiKey = resolveGroqKey();
        if (transcriptText == null || transcriptText.isBlank()) {
            throw new AiApiException("Transcript text is empty; cannot analyze");
        }
        String userText = transcriptText.trim();
        AiApiException lastParseError = null;
        for (int attempt = 1; attempt <= MAX_ANALYSIS_ATTEMPTS; attempt++) {
            try {
                String content = requestAnalysisJson(apiKey, userText);
                return parseAnalysis(content);
            } catch (RestClientResponseException e) {
                throw new AiApiException(buildProviderError("Groq GPT analysis", e), e);
            } catch (ResourceAccessException e) {
                throw new AiApiException("Groq GPT analysis request failed: " + safeMessage(e), e);
            } catch (AiNotConfiguredException e) {
                throw e;
            } catch (AiApiException e) {
                if (e.getMessage() != null && e.getMessage().startsWith(INVALID_JSON_PREFIX)) {
                    lastParseError = e;
                    log.warn("Groq GPT analysis attempt {}/{} returned invalid JSON: {}",
                            attempt, MAX_ANALYSIS_ATTEMPTS, e.getMessage());
                    continue;
                }
                throw e;
            } catch (Exception e) {
                throw new AiApiException("Groq GPT analysis failed: " + safeMessage(e), e);
            }
        }
        throw lastParseError != null ? lastParseError : new AiApiException("Groq GPT analysis failed");
    }

    private String requestAnalysisJson(String apiKey, String transcriptText) {
        String systemPrompt = """
                You are ThinkFlow's AI assistant. You receive a voice transcript and must return ONLY valid JSON
                with this exact shape:
                {
                  "summary": "string - concise 2-4 sentence summary of what was said",
                  "keyPoints": ["string", "..."],
                  "tasks": [
                    {
                      "description": "string - clear actionable task",
                      "priority": "LOW | MEDIUM | HIGH | URGENT",
                      "deadline": "ISO-8601 local date-time (e.g. 2026-12-20T14:00:00) or null"
                    }
                  ]
                }
                Rules:
                - Respond with a single JSON object only. Do not wrap the JSON in markdown or add any text outside it.
                - Extract ONLY tasks that are explicitly actionable in the transcript. Do not invent tasks.
                - If no tasks are mentioned, return an empty array for tasks.
                - If a due date or time is mentioned for a task, convert it to ISO-8601 local date-time; otherwise null.
                - Choose priority based on urgency words (e.g. "urgent/asap" -> URGENT, "important/deadline" -> HIGH, default MEDIUM).
                - Provide 2-6 short key points.
                """;

        Map<String, Object> requestBody = new LinkedHashMap<>();
        requestBody.put("model", chatModel);
        requestBody.put("temperature", temperature);
        requestBody.put("max_completion_tokens", maxTokens);
        requestBody.put("response_format", Map.of("type", "json_object"));
        requestBody.put("messages", List.of(
                Map.of("role", "system", "content", systemPrompt),
                Map.of("role", "user", "content", transcriptText)
        ));

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.setBearerAuth(apiKey);

        ResponseEntity<String> response = postWithRetry(
                groqEndpoint("/chat/completions"),
                new HttpEntity<>(requestBody, headers));

        try {
            JsonNode root = objectMapper.readTree(response.getBody() == null ? "{}" : response.getBody());
            JsonNode choices = root.path("choices");
            if (!choices.isArray() || choices.isEmpty()) {
                throw new AiApiException("Groq GPT analysis returned no choices");
            }
            JsonNode message = choices.path(0).path("message");
            String content = message.path("content").asText("");
            if (content.isBlank()) {
                String refusal = message.path("refusal").asText("");
                if (!refusal.isBlank()) {
                    throw new AiApiException("Groq GPT analysis refused the request: " + refusal);
                }
                throw new AiApiException("Groq GPT analysis returned an empty response");
            }
            return content;
        } catch (AiApiException e) {
            throw e;
        } catch (Exception e) {
            throw new AiApiException("Failed to read Groq GPT analysis response: " + safeMessage(e), e);
        }
    }

    private AiAnalysisResult parseAnalysis(String content) {
        try {
            String cleaned = stripCodeFences(content);
            JsonNode root = parseJsonObject(cleaned);
            if (root == null || !root.isObject()) {
                throw new IllegalArgumentException("response is not a JSON object");
            }

            String summary = root.path("summary").asText("").trim();
            if (summary.isEmpty()) {
                throw new IllegalArgumentException("missing or empty 'summary'");
            }

            List<String> keyPoints = new ArrayList<>();
            JsonNode keyPointsNode = root.path("keyPoints");
            if (!keyPointsNode.isMissingNode() && !keyPointsNode.isNull()) {
                if (!keyPointsNode.isArray()) {
                    throw new IllegalArgumentException("'keyPoints' must be an array of strings");
                }
                for (JsonNode point : keyPointsNode) {
                    if (!point.isTextual()) {
                        throw new IllegalArgumentException("'keyPoints' entries must be strings");
                    }
                    String p = point.asText("").trim();
                    if (!p.isEmpty()) {
                        keyPoints.add(p);
                    }
                }
            }

            List<AiAnalysisResult.ExtractedTask> tasks = new ArrayList<>();
            JsonNode tasksNode = root.path("tasks");
            if (!tasksNode.isMissingNode() && !tasksNode.isNull()) {
                if (!tasksNode.isArray()) {
                    throw new IllegalArgumentException("'tasks' must be an array");
                }
                for (JsonNode taskNode : tasksNode) {
                    if (!taskNode.isObject()) {
                        throw new IllegalArgumentException("each task must be a JSON object");
                    }
                    String description = taskNode.path("description").asText("").trim();
                    if (description.isEmpty()) {
                        continue;
                    }
                    TaskPriority priority = parsePriority(taskNode.path("priority").asText(""));
                    LocalDateTime deadline = parseDeadline(taskNode.hasNonNull("deadline")
                            ? taskNode.get("deadline").asText(null) : null);
                    tasks.add(AiAnalysisResult.ExtractedTask.builder()
                            .description(description)
                            .priority(priority)
                            .deadline(deadline)
                            .build());
                }
            }

            return AiAnalysisResult.builder()
                    .summary(summary)
                    .keyPoints(keyPoints)
                    .tasks(tasks)
                    .build();
        } catch (Exception e) {
            String snippet = content == null ? "" : content.strip();
            if (snippet.length() > 200) {
                snippet = snippet.substring(0, 200) + "...";
            }
            String message = INVALID_JSON_PREFIX + " analysis: " + safeMessage(e)
                    + (snippet.isEmpty() ? "" : " | response starts with: " + snippet);
            throw new AiApiException(message, e);
        }
    }

    private JsonNode parseJsonObject(String cleaned) throws Exception {
        try {
            return objectMapper.readTree(cleaned);
        } catch (Exception first) {
            int start = cleaned.indexOf('{');
            int end = cleaned.lastIndexOf('}');
            if (start >= 0 && end > start) {
                return objectMapper.readTree(cleaned.substring(start, end + 1));
            }
            throw first;
        }
    }

    private String stripCodeFences(String content) {
        String cleaned = content == null ? "" : content.trim();
        if (cleaned.startsWith("```")) {
            cleaned = cleaned.replaceFirst("^```[a-zA-Z]*\\s*", "");
            cleaned = cleaned.replaceFirst("\\s*```\\s*$", "");
        }
        return cleaned.trim();
    }

    private TaskPriority parsePriority(String raw) {
        if (raw == null || raw.isBlank()) return TaskPriority.MEDIUM;
        try {
            return TaskPriority.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return TaskPriority.MEDIUM;
        }
    }

    private LocalDateTime parseDeadline(String raw) {
        if (raw == null) return null;
        String value = raw.trim();
        if (value.isEmpty() || "null".equalsIgnoreCase(value)) return null;
        try {
            return LocalDateTime.parse(value);
        } catch (Exception ignored) {
        }
        try {
            return OffsetDateTime.parse(value).toLocalDateTime();
        } catch (Exception ignored) {
        }
        try {
            return LocalDate.parse(value).atStartOfDay();
        } catch (Exception ignored) {
        }
        return null;
    }

    /**
     * Computes an average confidence from segment log-probabilities when the provider supplies them.
     * Groq/Whisper verbose_json may omit avg_logprob; in that case null is returned safely.
     */
    private Double computeConfidence(JsonNode segments) {
        if (segments == null || !segments.isArray() || segments.isEmpty()) {
            return null;
        }
        double sum = 0;
        int count = 0;
        for (JsonNode segment : segments) {
            JsonNode logProb = segment.path("avg_logprob");
            if (logProb.isNumber()) {
                sum += Math.exp(logProb.asDouble());
                count++;
            }
        }
        if (count == 0) return null;
        double confidence = sum / count;
        return Math.max(0.0, Math.min(1.0, confidence));
    }

    private ResponseEntity<String> postWithRetry(String url, HttpEntity<?> entity) {
        for (int attempt = 1; ; attempt++) {
            try {
                return restTemplate.exchange(url, HttpMethod.POST, entity, String.class);
            } catch (RestClientResponseException e) {
                int status = e.getStatusCode().value();
                boolean retryable = status == 429 || status >= 500;
                if (retryable && attempt < MAX_HTTP_ATTEMPTS) {
                    long wait = retryWaitMillis(e, attempt);
                    if (wait <= MAX_RETRY_WAIT_MILLIS) {
                        log.warn("Groq request to {} returned HTTP {}; retrying in {} ms (attempt {}/{})",
                                endpointName(url), status, wait, attempt + 1, MAX_HTTP_ATTEMPTS);
                        sleep(wait);
                        continue;
                    }
                }
                throw e;
            } catch (ResourceAccessException e) {
                if (attempt < MAX_HTTP_ATTEMPTS) {
                    long wait = 500L * attempt;
                    log.warn("Groq request to {} failed at transport level ({}); retrying in {} ms (attempt {}/{})",
                            endpointName(url), safeMessage(e), wait, attempt + 1, MAX_HTTP_ATTEMPTS);
                    sleep(wait);
                    continue;
                }
                throw e;
            }
        }
    }

    private long retryWaitMillis(RestClientResponseException e, int attempt) {
        try {
            if (e.getResponseHeaders() != null) {
                String retryAfter = e.getResponseHeaders().getFirst("Retry-After");
                if (retryAfter != null && !retryAfter.isBlank()) {
                    return Long.parseLong(retryAfter.trim()) * 1000L;
                }
            }
        } catch (Exception ignored) {
        }
        return 1000L * attempt;
    }

    private void sleep(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
        }
    }

    private String groqEndpoint(String path) {
        String base = firstNonBlank(groqBaseUrl, System.getenv("GROQ_BASE_URL"), "https://api.groq.com/openai/v1");
        while (base.endsWith("/")) {
            base = base.substring(0, base.length() - 1);
        }
        return base + path;
    }

    private String endpointName(String url) {
        int slash = url.lastIndexOf('/');
        return slash >= 0 ? url.substring(slash) : url;
    }

    private String safeMessage(Throwable e) {
        String msg = e.getMessage();
        return sanitizeSecrets(msg != null && !msg.isBlank() ? msg : e.getClass().getSimpleName());
    }

    /**
     * Builds a safe, informative provider error message. Never logs or returns API keys or Authorization headers.
     */
    private String buildProviderError(String provider, RestClientResponseException e) {
        int status = e.getStatusCode().value();
        String responseBody = e.getResponseBodyAsString();
        String detail = extractErrorMessage(responseBody);
        String contentType = "n/a";
        String requestId = "n/a";
        if (e.getResponseHeaders() != null) {
            if (e.getResponseHeaders().getContentType() != null) {
                contentType = e.getResponseHeaders().getContentType().toString();
            }
            String rid = e.getResponseHeaders().getFirst("x-request-id");
            if (rid != null && !rid.isBlank()) {
                requestId = rid;
            }
        }
        if (detail == null || detail.isBlank()) {
            String statusText = e.getStatusText();
            detail = (statusText != null && !statusText.isBlank())
                    ? statusText
                    : "provider rejected the request with HTTP " + status;
        }
        detail = sanitizeSecrets(detail);
        requestId = sanitizeSecrets(requestId);
        log.warn("{} request rejected: HTTP {} | detail={} | contentType={} | requestId={} | bodyBytes={}",
                provider, status, detail, contentType, requestId, responseBody == null ? 0 : responseBody.length());
        String hint = switch (status) {
            case 401, 403 -> " - verify GROQ_API_KEY is a valid, active Groq API key and restart the backend";
            case 429 -> " - Groq rate limit exceeded; wait and retry";
            case 404 -> " - Groq model or endpoint not found; verify GROQ_STT_MODEL, GROQ_CHAT_MODEL and GROQ_BASE_URL";
            case 413 -> " - audio file exceeds the Groq transcription size limit";
            default -> status >= 500 ? " - Groq service is temporarily unavailable; retry shortly" : "";
        };
        return provider + " API error (" + status + "): " + detail + hint;
    }

    private String sanitizeSecrets(String text) {
        if (text == null) {
            return null;
        }
        return KEY_PATTERN.matcher(text).replaceAll("***REDACTED***");
    }

    private String extractErrorMessage(String responseBody) {
        if (responseBody == null || responseBody.isBlank()) {
            return null;
        }
        try {
            JsonNode root = objectMapper.readTree(responseBody);
            JsonNode error = root.path("error");
            if (error.isTextual()) {
                return error.asText().trim();
            }
            String message = error.path("message").asText("").trim();
            String code = error.path("code").asText("").trim();
            String type = error.path("type").asText("").trim();
            if (!message.isBlank()) {
                StringBuilder sb = new StringBuilder(message);
                if (!code.isBlank()) {
                    sb.append(" [code=").append(code).append("]");
                } else if (!type.isBlank()) {
                    sb.append(" [type=").append(type).append("]");
                }
                return sb.toString();
            }
            if (!code.isBlank() || !type.isBlank()) {
                return "provider error (type=" + (type.isBlank() ? "n/a" : type)
                        + ", code=" + (code.isBlank() ? "n/a" : code) + ")";
            }
        } catch (Exception ignored) {
            // body is not JSON; fall through to raw text
        }
        String normalized = responseBody.strip();
        return normalized.length() > 300 ? normalized.substring(0, 300) + "..." : normalized;
    }

    private String firstNonBlank(String... values) {
        if (values == null) {
            return null;
        }
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value.trim();
            }
        }
        return null;
    }

    /**
     * Resolves the Groq API key. Never falls back to OPENAI_API_KEY or WHISPER_API_KEY.
     */
    private String resolveGroqKey() {
        String provider = firstNonBlank(aiProvider, System.getenv("AI_PROVIDER"), SUPPORTED_PROVIDER);
        if (!SUPPORTED_PROVIDER.equalsIgnoreCase(provider)) {
            throw new AiNotConfiguredException("Unsupported AI provider '" + provider
                    + "'. Only '" + SUPPORTED_PROVIDER + "' is supported; set AI_PROVIDER=groq and restart the backend.");
        }
        String key = firstNonBlank(groqApiKey, System.getenv("GROQ_API_KEY"));
        if (key == null) {
            throw new AiNotConfiguredException(
                    "Groq API key is not configured. Set the GROQ_API_KEY environment variable and restart the backend.");
        }
        return key;
    }
}
