# LeadFlow — Lead Management & QR Tickets

A full-featured lead management dashboard for events and conferences. Track leads through a customizable pipeline, generate QR ticket badges, send bulk emails, and visualize your conversion funnel with real-time analytics.

## Features

### Lead Management
- **Pipeline tracking** — Move leads through three stages: Pending → Confirmed → Attended. Click any status badge in the table to advance it, or use the detail drawer for direct status selection.
- **Smart filtering** — Status filter chips with live counts, company dropdown, and full-text search across name, email, and company.
- **Sortable columns** — Click any column header to sort by name, company, status, or registration date.
- **Pagination** — Automatic pagination for large datasets with selectable page sizes (25 / 50 / 100).
- **Bulk selection** — Select multiple leads to send targeted bulk emails.
- **CSV import / export** — Preview rows before import, skip duplicates and invalid emails, download an issues report, or export your entire database with one click.

### QR Ticket Generation
- Generate printable QR code badges for each lead.
- Badges include the lead's name, company, and a unique ID.
- Print-ready layout optimized for standard badge sizes.

### Bulk Email & Attendee Tickets
- Send emails to selected leads in a single dispatch with an embedded, scannable QR ticket.
- Each email includes a mobile-friendly “View my ticket” link (`/ticket/<id>`) and no personal data in the QR payload.
- Real-time progress tracking showing delivered, failed, and in-flight messages.
- Communication log records every email once, with its final delivery status.

### Analytics Dashboard
- **Leads Over Time** — Area chart showing cumulative growth and daily new leads, with an All / Last 7 Days toggle.
- **Status Funnel** — Bar chart with percentage labels showing conversion through each pipeline stage.
- **Company Distribution** — Donut chart showing your top companies by lead count.
- **Stat Cards** — Total leads, QR codes generated, emails sent, and attendance rate, each with a 7-day trend sparkline.

### Communication Log
- Searchable, filterable timeline of every email sent.
- Entries grouped by day (Today, Yesterday, date headers).
- Shows recipient name, company, subject, and delivery status.
- Retry button for failed emails.

### QR Scanner
- Dedicated scan page (`/scan`) for checking in attendees by scanning their QR badge.
- Uses the device camera via the `html5-qrcode` library.
- Auto-restarts after each scan to keep the line moving; manual name/email/company lookup handles forgotten tickets.
- Records an exact `checked_in_at` timestamp and shows today’s check-in count.

### Action Center & Follow-ups
- Overview highlights tickets still to send, failed emails, and follow-ups due.
- Clicking an action filters the lead table to the relevant people.
- Lead details store a follow-up note and due date; the Follow-ups tab groups work into Overdue, This week, and Later.

### Design
- **Dark mode** — Full dark theme with carefully tuned contrast and color ramps.
- **Responsive** — Optimized from mobile to desktop with progressive disclosure of columns and controls.
- **Animations** — Subtle fade-in, scale, and pulse animations throughout for a polished feel.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 14 (App Router) |
| UI Library | React 18 + Tailwind CSS + shadcn/ui |
| Icons | lucide-react |
| Charts | Recharts |
| Database | Supabase (PostgreSQL + Row Level Security) |
| Email | Supabase Edge Function (Deno runtime) |
| QR Codes | qrcode.react (generation) + html5-qrcode (scanning) |
| CSV | PapaParse |
| Notifications | Sonner |

## Getting Started

The dev server runs automatically — no startup commands needed.

### Environment

Supabase credentials (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) are pre-configured in `.env`.

Apply the migrations in `supabase/migrations` (for example, `supabase db push`) before using ticket delivery, check-in timestamps, or follow-ups.

Optional: set `NEXT_PUBLIC_SITE_URL` to the deployed origin so ticket links in emails use your production domain. The Edge function also accepts `EMAIL_FROM` to override the Resend sender address.

## Project Structure

```
app/
  layout.tsx          # Root layout with theme provider
  page.tsx            # Main dashboard with tabbed layout
  scan/page.tsx       # QR scanner with auto-resume and manual lookup
  ticket/[id]/page.tsx # Public, mobile-friendly attendee ticket
components/
  lead-table.tsx      # Sortable, paginated lead table with focus filters
  analytics-charts.tsx # Area, bar, and donut charts
  stats-overview.tsx  # Stat cards with real 7-day sparklines
  communication-log.tsx # Searchable, grouped email log
  action-center.tsx   # Tickets, failed emails, and due follow-up shortcuts
  csv-import-dialog.tsx # CSV preview and duplicate detection
  follow-up-list.tsx  # Post-event follow-up task list
  lead-detail-drawer.tsx # Side drawer with lead details and follow-up fields
  add-lead-dialog.tsx  # Dialog for adding new leads
  bulk-email-dialog.tsx # Dialog for sending ticket emails with embedded QR codes
  qr-ticket-dialog.tsx # Dialog for generating/printing QR badges
  status-badge.tsx     # Status badge with icons and pulse animation
  theme-toggle.tsx     # Light/dark mode toggle
  ui/                  # shadcn/ui component library
lib/
  use-lead-store.ts   # React hook managing all lead/log state via Supabase
  supabase-client.ts  # Supabase client initialization
  types.ts            # TypeScript types (Lead, LeadStatus, etc.)
  ticket.ts           # Canonical ticket URL and QR parsing helpers
  qr-data-url.ts      # Browser-side QR PNG generation for emails
  csv-utils.ts        # CSV parse, preview, export, and issue reporting
  utils.ts            # Shared utilities (cn, etc.)
supabase/
  migrations/         # SQL migrations (tables, RLS policies)
  functions/send-email/ # Edge function for sending emails
```

## Database Schema

### `leads`
| Column | Type | Description |
|--------|------|-------------|
| id | uuid (PK) | Unique identifier |
| name | text | Lead's full name |
| email | text | Email address |
| company | text | Company name |
| status | enum | `Pending` \| `Confirmed` \| `Attended` |
| qr_generated | boolean | Whether a QR badge has been generated |
| qr_generated_at | timestamptz | When a ticket was generated or emailed |
| checked_in_at | timestamptz | When the attendee was checked in |
| follow_up_note | text | Post-event follow-up context |
| follow_up_date | date | When the follow-up is due |
| created_at | timestamptz | Registration timestamp |

### `communications`
| Column | Type | Description |
|--------|------|-------------|
| id | uuid (PK) | Unique identifier |
| lead_id | uuid (FK) | Reference to leads table |
| subject | text | Email subject line |
| status | enum | `Queued` \| `Sending` \| `Delivered` \| `Failed` |
| sent_at | timestamptz | Send timestamp |

All tables have Row Level Security enabled with per-user ownership policies.

## Build

```bash
npm run build
```

## License

This project is proprietary. All rights reserved.
