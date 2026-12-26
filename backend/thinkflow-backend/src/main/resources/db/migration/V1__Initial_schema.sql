-- Flyway Migration V1: Initial Schema for ThinkFlow
-- ================================================

-- Create enum types
CREATE TYPE user_role AS ENUM ('USER', 'ADMIN');
CREATE TYPE recording_status AS ENUM ('UPLOADED', 'TRANSCRIBING', 'ANALYZING', 'REVIEW_REQUIRED', 'COMPLETED', 'FAILED');
CREATE TYPE task_priority AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');
CREATE TYPE task_status AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
CREATE TYPE idea_category AS ENUM ('TASK', 'REMINDER', 'IDEAS', 'NOTES', 'JOURNAL', 'DRAFTS');
CREATE TYPE draft_type AS ENUM ('EMAIL', 'LINKEDIN_POST', 'SOCIAL_MEDIA_POST', 'STUDY_NOTES', 'PROJECT_DOCS', 'MEETING_SUMMARY', 'TODO_LIST');
CREATE TYPE journal_type AS ENUM ('PERSONAL', 'MOOD', 'EXPERIENCE');
CREATE TYPE ai_processing_status AS ENUM ('UPLOADED', 'TRANSCRIBING', 'ANALYZING', 'REVIEW_REQUIRED', 'COMPLETED', 'FAILED');

-- Users table
CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role user_role DEFAULT 'USER',
    is_email_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW()
);

-- Recordings table
CREATE TABLE recordings (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    filename VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    file_size BIGINT NOT NULL,
    duration_seconds INTEGER,
    status recording_status DEFAULT 'UPLOADED',
    cloud_storage_path VARCHAR(500),
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_recordings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Transcripts table
CREATE TABLE transcripts (
    id BIGSERIAL PRIMARY KEY,
    recording_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    text TEXT NOT NULL,
    language VARCHAR(50),
    confidence_score DOUBLE PRECISION,
    is_editable BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_transcripts_recording FOREIGN KEY (recording_id) REFERENCES recordings(id) ON DELETE CASCADE,
    CONSTRAINT fk_transcripts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Tasks table
CREATE TABLE tasks (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    recording_id BIGINT,
    description TEXT NOT NULL,
    priority task_priority DEFAULT 'MEDIUM',
    status task_status DEFAULT 'PENDING',
    deadline TIMESTAMP WITHOUT TIME ZONE,
    completed BOOLEAN DEFAULT FALSE,
    completed_at TIMESTAMP WITHOUT TIME ZONE,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_tasks_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_tasks_recording FOREIGN KEY (recording_id) REFERENCES recordings(id) ON DELETE SET NULL
);

-- Reminders table
CREATE TABLE reminders (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    recording_id BIGINT,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    event_time TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    priority task_priority DEFAULT 'MEDIUM',
    status task_status DEFAULT 'PENDING',
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_reminders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_reminders_recording FOREIGN KEY (recording_id) REFERENCES recordings(id) ON DELETE SET NULL
);

-- Ideas table
CREATE TABLE ideas (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    recording_id BIGINT,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    category idea_category NOT NULL,
    status task_status DEFAULT 'PENDING',
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_ideas_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_ideas_recording FOREIGN KEY (recording_id) REFERENCES recordings(id) ON DELETE SET NULL
);

-- Notes table
CREATE TABLE notes (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    recording_id BIGINT,
    title VARCHAR(255),
    content TEXT NOT NULL,
    category VARCHAR(50),
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_notes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_notes_recording FOREIGN KEY (recording_id) REFERENCES recordings(id) ON DELETE SET NULL
);

-- Journal entries table
CREATE TABLE journal_entries (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    recording_id BIGINT,
    title VARCHAR(255),
    content TEXT NOT NULL,
    journal_type journal_type DEFAULT 'PERSONAL',
    mood VARCHAR(50),
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_journal_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_journal_recording FOREIGN KEY (recording_id) REFERENCES recordings(id) ON DELETE SET NULL
);

-- Generated drafts table
CREATE TABLE generated_drafts (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    recording_id BIGINT,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    draft_type draft_type NOT NULL,
    status task_status DEFAULT 'PENDING',
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_generateddrafts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_generateddrafts_recording FOREIGN KEY (recording_id) REFERENCES recordings(id) ON DELETE SET NULL
);

-- AI processing jobs table
CREATE TABLE ai_processing_jobs (
    id BIGSERIAL PRIMARY KEY,
    recording_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    status ai_processing_status DEFAULT 'UPLOADED',
    progress INTEGER DEFAULT 0,
    result_json TEXT,
    error_message TEXT,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_ai_jobs_recording FOREIGN KEY (recording_id) REFERENCES recordings(id) ON DELETE CASCADE,
    CONSTRAINT fk_ai_jobs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_recordings_user ON recordings(user_id);
CREATE INDEX idx_transcripts_recording ON transcripts(recording_id);
CREATE INDEX idx_transcripts_user ON transcripts(user_id);
CREATE INDEX idx_tasks_user ON tasks(user_id);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_priority ON tasks(priority);
CREATE INDEX idx_tasks_deadline ON tasks(deadline);
CREATE INDEX idx_reminders_user ON reminders(user_id);
CREATE INDEX idx_ideas_user ON ideas(user_id);
CREATE INDEX idx_ideas_category ON ideas(category);
CREATE INDEX idx_notes_user ON notes(user_id);
CREATE INDEX journal_entries_user ON journal_entries(user_id);
CREATE INDEX generated_drafts_user ON generated_drafts(user_id);
CREATE INDEX ai_processing_jobs_recording ON ai_processing_jobs(recording_id);
CREATE INDEX ai_processing_jobs_status ON ai_processing_jobs(status);

-- Sequence for consistent ID generation (fallback if needed)
CREATE SEQUENCE user_seq START 1;
CREATE SEQUENCE recording_seq START 1;
CREATE SEQUENCE transcript_seq START 1;
CREATE SEQUENCE task_seq START 1;
CREATE SEQUENCE reminder_seq START 1;
CREATE SEQUENCE idea_seq START 1;
CREATE SEQUENCE note_seq START 1;
CREATE SEQUENCE journal_seq START 1;
CREATE SEQUENCE draft_seq START 1;
CREATE SEQUENCE ai_job_seq START 1;