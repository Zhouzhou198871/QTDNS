PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS mailboxes (
 id TEXT PRIMARY KEY, user_ref TEXT NOT NULL, address TEXT NOT NULL UNIQUE,
 domain TEXT NOT NULL, prefix TEXT NOT NULL, password_hash TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'active', capacity_bytes INTEGER NOT NULL DEFAULT 1073741824,
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS mailboxes_user_ref ON mailboxes(user_ref);
CREATE INDEX IF NOT EXISTS mailboxes_domain ON mailboxes(domain);
CREATE TABLE IF NOT EXISTS messages (
 id TEXT PRIMARY KEY, mailbox_id TEXT NOT NULL REFERENCES mailboxes(id) ON DELETE CASCADE,
 direction TEXT NOT NULL, sender TEXT NOT NULL, recipients TEXT NOT NULL,
 subject TEXT NOT NULL DEFAULT '', text_body TEXT NOT NULL DEFAULT '',
 html_body TEXT NOT NULL DEFAULT '', message_id TEXT, received_at TEXT NOT NULL,
 read_at TEXT, size_bytes INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS messages_mailbox_received ON messages(mailbox_id, received_at DESC);
CREATE TABLE IF NOT EXISTS attachments (
 id TEXT PRIMARY KEY, message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
 mailbox_id TEXT NOT NULL REFERENCES mailboxes(id) ON DELETE CASCADE,
 filename TEXT NOT NULL, content_type TEXT NOT NULL, size_bytes INTEGER NOT NULL, object_key TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sso_nonces (nonce TEXT PRIMARY KEY, expires_at INTEGER NOT NULL, used_at INTEGER);
CREATE TABLE IF NOT EXISTS web_sessions (
 id_hash TEXT PRIMARY KEY, mailbox_id TEXT NOT NULL REFERENCES mailboxes(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL, created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS delivery_probes (id TEXT PRIMARY KEY, recipient TEXT NOT NULL, sent_at TEXT, received_at TEXT, send_message_id TEXT);