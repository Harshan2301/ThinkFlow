-- ================================================
-- Flyway Migration V2: AI features and schema fixes
-- ================================================

-- 1. user_roles table required by User.authorities (@ElementCollection)
CREATE TABLE IF NOT EXISTS user_roles (
    user_id BIGINT NOT NULL,
    role VARCHAR(255),
    CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_user_roles_user ON user_roles(user_id);

-- 2. Convert PostgreSQL enum columns used by JPA entities to VARCHAR
--    (Hibernate binds @Enumerated(EnumType.STRING) values as varchar parameters)
ALTER TABLE users ALTER COLUMN role DROP DEFAULT;
ALTER TABLE users ALTER COLUMN role TYPE VARCHAR(20) USING role::text;
ALTER TABLE users ALTER COLUMN role SET DEFAULT 'USER';

ALTER TABLE recordings ALTER COLUMN status DROP DEFAULT;
ALTER TABLE recordings ALTER COLUMN status TYPE VARCHAR(30) USING status::text;
ALTER TABLE recordings ALTER COLUMN status SET DEFAULT 'UPLOADED';

ALTER TABLE tasks ALTER COLUMN priority DROP DEFAULT;
ALTER TABLE tasks ALTER COLUMN priority TYPE VARCHAR(20) USING priority::text;
ALTER TABLE tasks ALTER COLUMN priority SET DEFAULT 'MEDIUM';

ALTER TABLE tasks ALTER COLUMN status DROP DEFAULT;
ALTER TABLE tasks ALTER COLUMN status TYPE VARCHAR(30) USING status::text;
ALTER TABLE tasks ALTER COLUMN status SET DEFAULT 'PENDING';

-- 3. Transcripts updated_at for edit tracking
ALTER TABLE transcripts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW();

-- 4. Recording analyses (AI summary + key points)
CREATE TABLE IF NOT EXISTS recording_analyses (
    id BIGSERIAL PRIMARY KEY,
    recording_id BIGINT NOT NULL UNIQUE,
    user_id BIGINT NOT NULL,
    summary TEXT NOT NULL,
    key_points TEXT,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_analyses_recording FOREIGN KEY (recording_id) REFERENCES recordings(id) ON DELETE CASCADE,
    CONSTRAINT fk_analyses_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_analyses_user ON recording_analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_recording ON tasks(recording_id);
