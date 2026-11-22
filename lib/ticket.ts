import type { Lead } from './types';

export const EVENT_NAME = 'LeadFlow Summit 2026';
export const EVENT_TAGLINE = 'Lead management, tickets, and check-in';

/**
 * Canonical, privacy-friendly ticket URL. It only contains the lead UUID, so
 * scanning a badge never leaks a name or email into a third-party QR service.
 */
export function getTicketUrl(lead: Pick<Lead, 'id'>): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  const origin =
    configured ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://leadflow.event');
  return `${origin}/ticket/${lead.id}`;
}

/**
 * Accepts both the new /ticket/<id> URLs and legacy ?id=<id> QR payloads so
 * already-printed badges keep working.
 */
export function extractLeadIdFromQr(decodedText: string): string | null {
  try {
    const url = new URL(decodedText);
    const pathMatch = url.pathname.match(/\/ticket\/([0-9a-f-]{36})/i);
    if (pathMatch) return pathMatch[1];

    const legacyId = url.searchParams.get('id');
    return legacyId && /^[0-9a-f-]{36}$/i.test(legacyId) ? legacyId : null;
  } catch {
    return null;
  }
}

export function isTicketDue(lead: Lead): boolean {
  return !lead.qr_generated && lead.status !== 'Attended';
}
