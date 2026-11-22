export type LeadStatus = 'Pending' | 'Confirmed' | 'Attended';

export type EmailStatus = 'Queued' | 'Sending' | 'Delivered' | 'Failed';

export interface Lead {
  id: string;
  name: string;
  email: string;
  company: string;
  status: LeadStatus;
  qr_generated: boolean;
  created_at: string;
  /** Set when a QR ticket is generated or emailed. Optional for existing rows. */
  qr_generated_at?: string | null;
  /** Set when the attendee is checked in at the door. */
  checked_in_at?: string | null;
  /** Post-event follow-up context. */
  follow_up_note?: string | null;
  follow_up_date?: string | null;
}

export interface CommunicationLogEntry {
  id: string;
  lead_id: string;
  lead_name: string;
  subject: string;
  status: EmailStatus;
  sent_at: string;
}

export interface BulkDispatch {
  id: string;
  subject: string;
  total: number;
  delivered: number;
  failed: number;
  inProgress: boolean;
  startedAt: string;
}

export const NEXT_STATUS: Record<LeadStatus, LeadStatus> = {
  Pending: 'Confirmed',
  Confirmed: 'Attended',
  Attended: 'Pending',
};
