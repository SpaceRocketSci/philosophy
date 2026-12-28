CREATE TABLE IF NOT EXISTS team_sections (
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  section_id INTEGER NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  can_view INTEGER NOT NULL DEFAULT 1,
  can_edit INTEGER NOT NULL DEFAULT 1,
  can_comment INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(team_id,section_id)
);

CREATE INDEX IF NOT EXISTS team_sections_section_id_idx ON team_sections(section_id);
