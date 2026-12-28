ALTER TABLE conversations ADD COLUMN access_mode TEXT NOT NULL DEFAULT 'all' CHECK(access_mode IN ('all','restricted'));

CREATE TABLE IF NOT EXISTS conversation_access (
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  subject_type TEXT NOT NULL CHECK(subject_type IN ('team','user')),
  subject_id INTEGER NOT NULL,
  can_view INTEGER NOT NULL DEFAULT 1 CHECK(can_view IN (0,1)),
  can_send INTEGER NOT NULL DEFAULT 1 CHECK(can_send IN (0,1)),
  PRIMARY KEY(conversation_id,subject_type,subject_id)
);

CREATE INDEX IF NOT EXISTS conversation_access_subject_idx ON conversation_access(subject_type,subject_id,conversation_id);
