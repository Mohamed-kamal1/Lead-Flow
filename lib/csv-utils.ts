import Papa from 'papaparse';
import type { Lead, LeadStatus } from './types';

export function exportLeadsToCsv(leads: Lead[], filename = 'leads-export.csv') {
  const rows = leads.map((l) => ({
    Name: l.name,
    Email: l.email,
    Company: l.company,
    Status: l.status,
    QRGenerated: l.qr_generated ? 'Yes' : 'No',
    RegisteredAt: new Date(l.created_at).toISOString(),
  }));
  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export interface ParsedLeadRow {
  name: string;
  email: string;
  company: string;
  status?: LeadStatus;
}

export function parseLeadsCsv(
  file: File,
  onComplete: (rows: ParsedLeadRow[], errors: string[]) => void
) {
  Papa.parse<Record<string, string>>(file, {
    header: true,
    skipEmptyLines: true,
    complete: (results) => {
      const errors: string[] = [];
      const validStatuses: LeadStatus[] = ['Pending', 'Confirmed', 'Attended'];
      const rows: ParsedLeadRow[] = [];

      results.data.forEach((row, idx) => {
        const name = (row.Name || row.name || '').trim();
        const email = (row.Email || row.email || '').trim();
        const company = (row.Company || row.company || '').trim();
        const statusRaw = (row.Status || row.status || '').trim();

        if (!name || !email || !company) {
          errors.push(`Row ${idx + 2}: missing required field (name, email, or company)`);
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          errors.push(`Row ${idx + 2}: invalid email "${email}"`);
          return;
        }

        const status = validStatuses.includes(statusRaw as LeadStatus)
          ? (statusRaw as LeadStatus)
          : undefined;

        rows.push({ name, email, company, status });
      });

      onComplete(rows, errors);
    },
    error: (err) => {
      onComplete([], [`CSV parse error: ${err.message}`]);
    },
  });
}
