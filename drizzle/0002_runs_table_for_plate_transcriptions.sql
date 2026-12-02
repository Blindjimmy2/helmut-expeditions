DROP TABLE entries;
--> statement-breakpoint
CREATE TABLE runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  note TEXT NOT NULL DEFAULT '',
  image_blob_key TEXT NOT NULL,
  image_mime TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'transcribed',
  transcription TEXT NOT NULL,
  research TEXT,
  created_at INTEGER NOT NULL,
  researched_at INTEGER
);
