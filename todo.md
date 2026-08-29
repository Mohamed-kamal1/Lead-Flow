# Automated Lead Management & QR Ticket Generator - Development Roadmap

This task list outlines the implementation steps to upgrade the Automated Lead Management & QR Ticket Generator application into a fully persistent, production-ready system based on the recent prompt updates.

## 1. Backend & Database Integration (Supabase)
- [ ] Set up Supabase project and establish client configuration (`utils/supabase/client.ts` or similar).
- [ ] Create SQL migration for the `leads` table (`id`, `name`, `email`, `company`, `status`, `created_at`).
- [ ] Create SQL migration for the `communications` table (`id`, `lead_id`, `type`, `status`, `sent_at`).
- [ ] Replace local mock state in the Leads table with real-time Supabase queries (`SELECT`, `INSERT`, `UPDATE`, `DELETE`).
- [ ] Implement error handling and loading skeletons for database synchronization.

## 2. Mobile-Friendly Check-In Scanner (`/scan`)
- [ ] Create a new route / page component for the scanner (`app/scan/page.tsx`).
- [ ] Integrate a camera scanning library (e.g., `html5-qrcode` or `jsQR`).
- [ ] Add camera permission handling and viewfinder UI.
- [ ] Implement QR data decoding logic to parse lead identifiers or tokens.
- [ ] Build instant verification feedback (Success / Already Checked-In / Invalid Ticket) and automatically update the lead status to "Attended" in Supabase.

## 3. CSV Import & Export Engine
- [ ] Install and configure `papaparse` for parsing and generating CSV files.
- [ ] Build a CSV Import Modal allowing users to upload spreadsheets with automatic column mapping.
- [ ] Implement batch insertion of imported leads into Supabase with validation.
- [ ] Add an Export to CSV button to download filtered lead views from the data grid.

## 4. Transactional Email Integration (Resend)
- [ ] Set up Resend API credentials and server action handlers (`app/actions/email.ts`).
- [ ] Design an HTML email template featuring attendee details and the embedded QR code ticket.
- [ ] Update the bulk email action panel to trigger server-side email dispatches via Resend.
- [ ] Record communication logs in the `communications` table upon successful email delivery.

## 5. Print-Ready Badge Generator & UI Polish
- [ ] Enhance the QR Ticket component with a dedicated printable badge layout.
- [ ] Apply CSS print media rules (`@media print`) to format event badges correctly for standard badge dimensions.
- [ ] Add print preview modal or direct browser print trigger.
- [ ] Conduct end-to-end testing of the updated workflow (Import -> Generate QR -> Send Email -> Scan Badge).