-- FlowLite: Initial Schema
-- Run this in the Supabase SQL Editor

CREATE TABLE companies (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name        varchar(255) NOT NULL,
    slug        varchar(100) UNIQUE NOT NULL,
    is_active   boolean DEFAULT true,
    created_at  timestamptz DEFAULT now()
);

CREATE TABLE users (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id    uuid REFERENCES companies(id),
    name          varchar(255) NOT NULL,
    email         varchar(255) UNIQUE NOT NULL,
    password_hash varchar(255) NOT NULL,
    role          varchar(50) NOT NULL DEFAULT 'requester', -- admin, requester, approver, auditor
    is_active     boolean DEFAULT true,
    created_at    timestamptz DEFAULT now(),
    updated_at    timestamptz DEFAULT now()
);

CREATE TABLE request_types (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id  uuid REFERENCES companies(id),
    name        varchar(255) NOT NULL,
    description text,
    is_active   boolean DEFAULT true,
    created_at  timestamptz DEFAULT now()
);

CREATE TABLE requests (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id      uuid REFERENCES companies(id),
    requester_id    uuid REFERENCES users(id),
    request_type_id uuid REFERENCES request_types(id),
    title           varchar(500) NOT NULL,
    description     text,
    priority        varchar(50) DEFAULT 'medium', -- low, medium, high, urgent
    area            varchar(255),
    required_date   date,
    status          varchar(50) DEFAULT 'draft', -- draft, pending, approved, rejected, in_correction, closed, cancelled
    created_at      timestamptz DEFAULT now(),
    updated_at      timestamptz DEFAULT now()
);

CREATE TABLE approval_steps (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id  uuid REFERENCES requests(id),
    approver_id uuid REFERENCES users(id),
    step_order  int NOT NULL DEFAULT 1,
    status      varchar(50) DEFAULT 'pending', -- pending, approved, rejected, correction_requested
    comment     text,
    decided_at  timestamptz,
    created_at  timestamptz DEFAULT now()
);

CREATE TABLE request_files (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id        uuid REFERENCES requests(id),
    uploaded_by       uuid REFERENCES users(id),
    original_filename varchar(500) NOT NULL,
    storage_path      varchar(1000) NOT NULL,
    mime_type         varchar(100),
    file_size         int,
    uploaded_at       timestamptz DEFAULT now()
);

CREATE TABLE request_comments (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id uuid REFERENCES requests(id),
    author_id  uuid REFERENCES users(id),
    content    text NOT NULL,
    created_at timestamptz DEFAULT now()
);

CREATE TABLE audit_log (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id uuid REFERENCES requests(id),
    actor_id   uuid REFERENCES users(id),
    action     varchar(100) NOT NULL, -- created, submitted, approved, rejected, commented, file_uploaded, etc
    detail     text,
    occurred_at timestamptz DEFAULT now()
);

CREATE TABLE notifications (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    uuid REFERENCES users(id),
    request_id uuid REFERENCES requests(id),
    type       varchar(100) NOT NULL, -- new_request, approved, rejected, commented, etc
    is_sent    boolean DEFAULT false,
    sent_at    timestamptz,
    created_at timestamptz DEFAULT now()
);

-- Indexes
CREATE INDEX idx_requests_company_id    ON requests(company_id);
CREATE INDEX idx_requests_requester_id  ON requests(requester_id);
CREATE INDEX idx_requests_status        ON requests(status);
CREATE INDEX idx_approval_steps_request ON approval_steps(request_id);
CREATE INDEX idx_audit_log_request      ON audit_log(request_id);
CREATE INDEX idx_notifications_user_sent ON notifications(user_id, is_sent);
