package com.thinkflow.backend.security;

import com.thinkflow.backend.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.util.Date;
import java.util.Locale;
import java.util.function.Function;

@Component
public class JwtUtil {

    private static final int MIN_SECRET_BYTES = 32;

    private long expiration = 86400000L;

    private long refreshExpiration = 2592000000L;

    private final Key key;

    public JwtUtil(@Value("${jwt.secret:}") String secret) {
        if (!StringUtils.hasText(secret)) {
            throw new IllegalStateException(
                    "JWT_SECRET environment variable is required and must not be blank");
        }
        String normalized = secret.trim().toLowerCase(Locale.ROOT);
        if (normalized.startsWith("replace_with") || normalized.startsWith("your_")
                || normalized.startsWith("your-") || normalized.startsWith("changeme")
                || normalized.startsWith("change_me")) {
            throw new IllegalStateException(
                    "JWT_SECRET is still set to a placeholder value; provide a strong random secret");
        }
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                    "JWT_SECRET must be at least 32 bytes (256 bits) long for HS256");
        }
        this.key = Keys.hmacShaKeyFor(keyBytes);
    }

    public String extractToken(HttpServletRequest request) {
        String bearerToken = request.getHeader("Authorization");
        if (StringUtils.hasText(bearerToken) && bearerToken.startsWith("Bearer ")) {
            return bearerToken.substring(7);
        }
        return null;
    }

    public String extractUsername(String token) {
        return extractClaim(token, Claims::getSubject);
    }

    public Long extractUserId(String token) {
        return extractClaim(token, claims -> {
            Object id = claims.get("userId");
            if (id instanceof Number number) {
                return number.longValue();
            }
            return null;
        });
    }

    public Date extractExpiration(String token) {
        return extractClaim(token, Claims::getExpiration);
    }

    public <T> T extractClaim(String token, Function<Claims, T> claimsResolver) {
        final Claims claims = extractAllClaims(token);
        return claimsResolver.apply(claims);
    }

    private Claims extractAllClaims(String token) {
        return Jwts
                .parser()
                .setSigningKey(key)
                .build()
                .parseClaimsJws(token)
                .getBody();
    }

    private Boolean isTokenExpired(String token) {
        return extractExpiration(token).before(new Date());
    }

    public String generateToken(Object userDetails) {
        return generateToken(userDetails, expiration);
    }

    public String generateRefreshToken(Object userDetails) {
        return generateToken(userDetails, refreshExpiration);
    }

    private String generateToken(Object userDetails, long expiry) {
        if (userDetails instanceof User user) {
            return Jwts
                    .builder()
                    .setSubject(user.getUsername())
                    .claim("username", user.getUsername())
                    .claim("userId", user.getId())
                    .setIssuedAt(new Date())
                    .setExpiration(new Date(System.currentTimeMillis() + expiry))
                    .signWith(key, SignatureAlgorithm.HS256)
                    .compact();
        }
        String username = userDetails instanceof UserDetails
                ? ((UserDetails) userDetails).getUsername()
                : String.valueOf(userDetails);
        return Jwts
                .builder()
                .setSubject(username)
                .claim("username", username)
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + expiry))
                .signWith(key, SignatureAlgorithm.HS256)
                .compact();
    }

    public Boolean validateToken(String token, UserDetails userDetails) {
        final String username = extractUsername(token);
        return (username.equals(userDetails.getUsername()) && !isTokenExpired(token));
    }
}
