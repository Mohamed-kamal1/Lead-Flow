/*
# Add event workflow fields

## Purpose
Extends LeadFlow with the data needed for a complete event workflow:
- QR ticket delivery tracking
- Accurate check-in times and statistics
- Post-event follow-up notes and due dates

## Changes
### leads
- `qr_generated_at` (timestamptz) — when a QR ticket was last generated/sent
- `checked_in_at` (timestamptz) — when the lead was scanned at the door
- `follow_up_note` (text) — short note for post-event follow-up
- `follow_up_date` (date) — when the follow-up is due

All columns are nullable so existing rows keep working without a backfill.
*/

ALTER TABLE leads
  ADD COLUMN IF NOT EXISTS qr_generated_at timestamptz,
  ADD COLUMN IF NOT EXISTS checked_in_at timestamptz,
  ADD COLUMN IF NOT EXISTS follow_up_note text,
  ADD COLUMN IF NOT EXISTS follow_up_date date;

CREATE INDEX IF NOT EXISTS idx_leads_checked_in_at ON leads(checked_in_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_follow_up_date ON leads(follow_up_date) WHERE follow_up_date IS NOT NULL;
