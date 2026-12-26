package com.thinkflow.backend.dto;

import lombok.Data;
import lombok.Builder;

@Data
@Builder
public class AuthenticationResponse {
    private String token;
    private Long userId;
    private String username;
}