-- Private events and per-event guest allowlists.
ALTER TABLE events
  ADD COLUMN is_private INTEGER NOT NULL DEFAULT 0
  CHECK (is_private IN (0, 1));

CREATE TABLE event_guests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (event_id, email)
);

CREATE INDEX idx_event_guests_event ON event_guests(event_id);

CREATE TABLE event_invites (
  event_id INTEGER PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
