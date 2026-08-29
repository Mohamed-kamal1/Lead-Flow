/*
# Create leads and communications tables

## Purpose
Replaces client-side mock arrays with a real Supabase backend for the LeadFlow
lead management app. Two tables store all lead data and email communication logs.

## New Tables

### leads
- `id` (uuid, primary key, auto-generated)
- `name` (text, not null) — lead's full name
- `email` (text, not null) — lead's email address
- `company` (text, not null) — lead's company
- `status` (text, not null, default 'Pending') — one of 'Pending', 'Confirmed', 'Attended'
- `qr_generated` (boolean, not null, default false) — whether a QR ticket has been generated
- `created_at` (timestamptz, default now()) — registration date

### communications
- `id` (uuid, primary key, auto-generated)
- `lead_id` (uuid, foreign key to leads.id, on delete cascade)
- `lead_name` (text, not null) — denormalized for log display
- `subject` (text, not null) — email subject line
- `status` (text, not null, default 'Queued') — one of 'Queued', 'Sending', 'Delivered', 'Failed'
- `sent_at` (timestamptz, default now()) — when the communication was initiated

## Security
- RLS enabled on both tables.
- This is a single-tenant app with no sign-in screen, so policies allow
  anon + authenticated full CRUD (data is intentionally shared/public).

## Notes
1. Indexes added on leads.status and communications.lead_id for query performance.
2. A CHECK constraint on leads.status ensures only valid status values.
3. A CHECK constraint on communications.status ensures only valid email statuses.
*/

CREATE TABLE IF NOT EXISTS leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  company text NOT NULL,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Confirmed', 'Attended')),
  qr_generated boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at DESC);

CREATE TABLE IF NOT EXISTS communications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  lead_name text NOT NULL,
  subject text NOT NULL,
  status text NOT NULL DEFAULT 'Queued' CHECK (status IN ('Queued', 'Sending', 'Delivered', 'Failed')),
  sent_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_communications_lead_id ON communications(lead_id);
CREATE INDEX IF NOT EXISTS idx_communications_sent_at ON communications(sent_at DESC);

ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE communications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_leads" ON leads;
CREATE POLICY "anon_select_leads" ON leads FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_leads" ON leads;
CREATE POLICY "anon_insert_leads" ON leads FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_leads" ON leads;
CREATE POLICY "anon_update_leads" ON leads FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_leads" ON leads;
CREATE POLICY "anon_delete_leads" ON leads FOR DELETE
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_communications" ON communications;
CREATE POLICY "anon_select_communications" ON communications FOR SELECT
  TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_communications" ON communications;
CREATE POLICY "anon_insert_communications" ON communications FOR INSERT
  TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_communications" ON communications;
CREATE POLICY "anon_update_communications" ON communications FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_communications" ON communications;
CREATE POLICY "anon_delete_communications" ON communications FOR DELETE
  TO anon, authenticated USING (true);
