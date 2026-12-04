CREATE TABLE tickets (
    id              VARCHAR(64)  PRIMARY KEY,
    ticket_number   VARCHAR(16)  NOT NULL,
    service_code    VARCHAR(32)  NOT NULL,
    customer_name   VARCHAR(128) NOT NULL,
    status          VARCHAR(16)  NOT NULL,
    registered_at   BIGINT       NOT NULL,
    called_at       BIGINT,
    served_at       BIGINT,
    completed_at    BIGINT,
    window_id       VARCHAR(8),
    result          VARCHAR(16)
);

CREATE INDEX idx_tickets_status ON tickets(status);
CREATE INDEX idx_tickets_window ON tickets(window_id);
CREATE INDEX idx_tickets_registered ON tickets(registered_at);

CREATE TABLE windows (
    id                 VARCHAR(8)   PRIMARY KEY,
    number             INTEGER      NOT NULL,
    name               VARCHAR(64)  NOT NULL,
    operator_name      VARCHAR(128),
    occupied_by        VARCHAR(128),
    status             VARCHAR(16)  NOT NULL,
    supported_services VARCHAR(512)
);

CREATE TABLE service_counters (
    service_code VARCHAR(32) PRIMARY KEY,
    last_seq     INTEGER    NOT NULL
);

CREATE TABLE app_counters (
    key   VARCHAR(32) PRIMARY KEY,
    value BIGINT      NOT NULL
);

CREATE TABLE events (
    id    BIGSERIAL    PRIMARY KEY,
    time  BIGINT       NOT NULL,
    type  VARCHAR(32)  NOT NULL,
    text  VARCHAR(512) NOT NULL,
    tone  VARCHAR(16)  NOT NULL
);

CREATE TABLE service_logs (
    id           BIGSERIAL   PRIMARY KEY,
    ticket_id    VARCHAR(64) NOT NULL,
    window_id    VARCHAR(8)  NOT NULL,
    started_at   BIGINT      NOT NULL,
    completed_at BIGINT      NOT NULL,
    duration_sec INTEGER     NOT NULL,
    result       VARCHAR(16) NOT NULL
);
