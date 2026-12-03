-- Run once in Supabase SQL Editor (or via MCP migration) to lock down direct PostgREST access.
-- The Lokara backend connects via PostgreSQL DSN (bypassing RLS) and enforces RBAC/privacy at the API layer.

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE revoked_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE follow_ups ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

-- Ensure private evidence bucket is not publicly readable directly from Supabase Storage URLs
INSERT INTO storage.buckets (id, name, public)
VALUES ('lokara-evidence', 'lokara-evidence', false)
ON CONFLICT (id) DO UPDATE SET public = false;
