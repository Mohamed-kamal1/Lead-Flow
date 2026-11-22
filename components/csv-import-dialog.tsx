'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from 'lucide-react';
import {
  analyzeLeadsImport,
  downloadCsvTemplate,
  downloadImportIssues,
  readLeadsCsv,
  type CsvParseError,
  type ParsedLeadRow,
} from '@/lib/csv-utils';
import type { Lead } from '@/lib/types';
import { cn } from '@/lib/utils';

interface CsvImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  file: File | null;
  leads: Lead[];
  onImport: (rows: ParsedLeadRow[]) => Promise<number>;
  onImported: (count: number, skipped: number) => void;
}

export function CsvImportDialog({
  open,
  onOpenChange,
  file,
  leads,
  onImport,
  onImported,
}: CsvImportDialogProps) {
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [rows, setRows] = useState<ParsedLeadRow[]>([]);
  const [errors, setErrors] = useState<CsvParseError[]>([]);

  useEffect(() => {
    if (!open || !file) return;
    let active = true;
    setParsing(true);
    setRows([]);
    setErrors([]);

    readLeadsCsv(file).then((result) => {
      if (!active) return;
      setRows(result.rows);
      setErrors(result.errors);
      setParsing(false);
    });

    return () => {
      active = false;
    };
  }, [file, open]);

  const analysis = useMemo(
    () => analyzeLeadsImport(rows, leads),
    [rows, leads]
  );

  const handleConfirm = async () => {
    if (analysis.ready.length === 0) return;
    setImporting(true);
    const count = await onImport(analysis.ready);
    setImporting(false);
    onImported(count, analysis.duplicates.length + errors.length);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[680px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-info" />
            Preview CSV import
          </DialogTitle>
          <DialogDescription>
            Check the rows before adding them. Duplicate emails and invalid rows
            are skipped automatically.
          </DialogDescription>
        </DialogHeader>

        {!file ? (
          <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border py-10 text-center">
            <Upload className="h-8 w-8 text-muted-foreground/50" />
            <div>
              <p className="text-sm font-medium">Choose a CSV file to get started</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Columns: Name, Email, Company, and optional Status
              </p>
            </div>
            <Button variant="outline" size="sm" className="h-10 sm:h-9" onClick={downloadCsvTemplate}>
              <Download className="mr-1.5 h-4 w-4" />
              Download template
            </Button>
          </div>
        ) : parsing ? (
          <div className="flex h-48 flex-col items-center justify-center gap-3 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
            <p className="text-sm">Reading {file.name}...</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <SummaryChip
                icon={CheckCircle2}
                label="Ready to import"
                value={analysis.ready.length}
                tone="success"
              />
              <SummaryChip
                icon={AlertTriangle}
                label="Duplicates"
                value={analysis.duplicates.length}
                tone="warning"
              />
              <SummaryChip
                icon={AlertTriangle}
                label="Issues"
                value={errors.length}
                tone="destructive"
              />
            </div>

            {(errors.length > 0 || analysis.duplicates.length > 0) && (
              <div className="space-y-2 rounded-xl border border-warning/30 bg-warning/5 p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-medium text-warning">
                    {errors.length + analysis.duplicates.length} row(s) will be skipped
                  </p>
                  {errors.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs sm:h-7"
                      onClick={() => downloadImportIssues(errors)}
                    >
                      <Download className="mr-1 h-3.5 w-3.5" />
                      Download issues CSV
                    </Button>
                  )}
                </div>
                <ul className="max-h-24 space-y-1 overflow-y-auto text-xs text-muted-foreground">
                  {errors.slice(0, 3).map((e, i) => (
                    <li key={`error-${i}`}>
                      {e.row ? `Row ${e.row}: ` : ''}
                      {e.message}
                    </li>
                  ))}
                  {analysis.duplicates.slice(0, 3).map(({ row, reason }, i) => (
                    <li key={`dup-${i}`}>
                      Row {row.sourceRow}: {row.email} — {reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {analysis.ready.length > 0 ? (
              <div className="overflow-hidden rounded-xl border border-border/60">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead className="hidden sm:table-cell">Company</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {analysis.ready.slice(0, 8).map((row) => (
                      <TableRow key={row.sourceRow}>
                        <TableCell className="text-xs text-muted-foreground">
                          {row.sourceRow}
                        </TableCell>
                        <TableCell className="font-medium">{row.name}</TableCell>
                        <TableCell className="text-muted-foreground">{row.email}</TableCell>
                        <TableCell className="hidden sm:table-cell text-muted-foreground">
                          {row.company}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {analysis.ready.length > 8 && (
                  <p className="border-t border-border/60 px-3 py-2 text-xs text-muted-foreground">
                    +{analysis.ready.length - 8} more rows
                  </p>
                )}
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No new leads to import from this file.
              </p>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            className="h-10"
            onClick={() => onOpenChange(false)}
            disabled={importing}
          >
            Cancel
          </Button>
          {!file && (
            <Button variant="outline" className="h-10" onClick={downloadCsvTemplate}>
              <Download className="mr-1.5 h-4 w-4" />
              Template
            </Button>
          )}
          {file && !parsing && (
            <Button
              className="h-10"
              onClick={handleConfirm}
              disabled={analysis.ready.length === 0 || importing}
            >
              {importing ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-1.5 h-4 w-4" />
              )}
              Import {analysis.ready.length} lead
              {analysis.ready.length === 1 ? '' : 's'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SummaryChip({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof CheckCircle2;
  label: string;
  value: number;
  tone: 'success' | 'warning' | 'destructive';
}) {
  const toneClass = {
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/10 text-warning',
    destructive: 'bg-destructive/10 text-destructive',
  }[tone];

  return (
    <div className="rounded-xl border border-border/60 bg-card p-3">
      <div className={cn('mb-2 flex h-8 w-8 items-center justify-center rounded-lg', toneClass)}>
        <Icon className="h-4 w-4" />
      </div>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}
