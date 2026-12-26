package com.thinkflow.backend.controller;

import com.thinkflow.backend.dto.AuthenticationRequest;
import com.thinkflow.backend.dto.AuthenticationResponse;
import com.thinkflow.backend.dto.RegisterRequest;
import com.thinkflow.backend.entity.User;
import com.thinkflow.backend.security.JwtUtil;
import com.thinkflow.backend.service.AuthenticationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthenticationService authService;
    private final JwtUtil jwtUtil;

    @PostMapping("/register")
    public ResponseEntity<AuthenticationResponse> register(@Valid @RequestBody RegisterRequest request) {
        User user = authService.register(request);
        String token = jwtUtil.generateToken(user);
        AuthenticationResponse response = AuthenticationResponse.builder()
                .token(token)
                .userId(user.getId())
                .username(user.getUsername())
                .build();
        return ResponseEntity.ok(response);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthenticationResponse> login(@Valid @RequestBody AuthenticationRequest request) {
        User user = authService.authenticate(request);
        String token = jwtUtil.generateToken(user);
        AuthenticationResponse response = AuthenticationResponse.builder()
                .token(token)
                .userId(user.getId())
                .username(user.getUsername())
                .build();
        return ResponseEntity.ok(response);
    }
}
