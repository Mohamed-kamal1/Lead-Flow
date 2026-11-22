import Papa from 'papaparse';
import type { Lead, LeadStatus } from './types';

function downloadCsv(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportLeadsToCsv(leads: Lead[], filename = 'leads-export.csv') {
  const rows = leads.map((l) => ({
    Name: l.name,
    Email: l.email,
    Company: l.company,
    Status: l.status,
    QRGenerated: l.qr_generated ? 'Yes' : 'No',
    RegisteredAt: new Date(l.created_at).toISOString(),
  }));
  downloadCsv(Papa.unparse(rows), filename);
}

export interface ParsedLeadRow {
  name: string;
  email: string;
  company: string;
  status?: LeadStatus;
  /** 1-based row number in the spreadsheet, including the header row. */
  sourceRow: number;
}

export interface CsvParseError {
  row?: number;
  message: string;
}

export interface CsvReadResult {
  rows: ParsedLeadRow[];
  errors: CsvParseError[];
}

const VALID_STATUSES: LeadStatus[] = ['Pending', 'Confirmed', 'Attended'];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function readLeadsCsv(file: File): Promise<CsvReadResult> {
  return new Promise((resolve) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const errors: CsvParseError[] = results.errors.map((e) => ({
          row: e.row == null ? undefined : e.row + 2,
          message: e.message,
        }));
        const rows: ParsedLeadRow[] = [];

        results.data.forEach((row, idx) => {
          const sourceRow = idx + 2;
          const name = (row.Name || row.name || '').trim();
          const email = (row.Email || row.email || '').trim();
          const company = (row.Company || row.company || '').trim();
          const statusRaw = (row.Status || row.status || '').trim();

          if (!name || !email || !company) {
            errors.push({
              row: sourceRow,
              message: 'Missing required field (name, email, or company)',
            });
            return;
          }
          if (!EMAIL_PATTERN.test(email)) {
            errors.push({ row: sourceRow, message: `Invalid email "${email}"` });
            return;
          }

          const status = VALID_STATUSES.includes(statusRaw as LeadStatus)
            ? (statusRaw as LeadStatus)
            : undefined;

          rows.push({ name, email, company, status, sourceRow });
        });

        resolve({ rows, errors });
      },
      error: (err) => resolve({ rows: [], errors: [{ message: `CSV parse error: ${err.message}` }] }),
    });
  });
}

/** Kept for callers that still use the callback API. */
export function parseLeadsCsv(
  file: File,
  onComplete: (rows: ParsedLeadRow[], errors: string[]) => void
) {
  readLeadsCsv(file).then(({ rows, errors }) => {
    onComplete(
      rows,
      errors.map((e) => (e.row ? `Row ${e.row}: ${e.message}` : e.message))
    );
  });
}

export interface ImportAnalysis {
  ready: ParsedLeadRow[];
  duplicates: Array<{ row: ParsedLeadRow; reason: string }>;
}

/** Classifies parsed rows before anything is written to the database. */
export function analyzeLeadsImport(rows: ParsedLeadRow[], existingLeads: Lead[]): ImportAnalysis {
  const existingEmails = new Set(existingLeads.map((l) => l.email.trim().toLowerCase()));
  const seenEmails = new Set<string>();
  const ready: ParsedLeadRow[] = [];
  const duplicates: Array<{ row: ParsedLeadRow; reason: string }> = [];

  for (const row of rows) {
    const email = row.email.trim().toLowerCase();
    if (existingEmails.has(email)) {
      duplicates.push({ row, reason: 'Already in your leads' });
    } else if (seenEmails.has(email)) {
      duplicates.push({ row, reason: 'Duplicate email in this file' });
    } else {
      seenEmails.add(email);
      ready.push(row);
    }
  }

  return { ready, duplicates };
}

export function downloadImportIssues(errors: CsvParseError[]) {
  const rows = errors.map((e) => ({
    Row: e.row ?? '',
    Issue: e.message,
  }));
  downloadCsv(Papa.unparse(rows), 'leadflow-import-issues.csv');
}

export function downloadCsvTemplate() {
  downloadCsv(
    Papa.unparse([{ Name: 'Ada Lovelace', Email: 'ada@example.com', Company: 'Analytical Engines', Status: 'Pending' }]),
    'leadflow-import-template.csv'
  );
}
