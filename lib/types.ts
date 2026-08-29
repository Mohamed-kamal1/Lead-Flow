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
