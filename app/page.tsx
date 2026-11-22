'use client';

import { useMemo, useState } from 'react';
import {
  Workflow,
  ScanLine,
  LayoutDashboard,
  Table2,
  Mail,
  ClipboardList,
} from 'lucide-react';
import Link from 'next/link';
import { ThemeToggle } from '@/components/theme-toggle';
import { StatsOverview } from '@/components/stats-overview';
import { LeadTable } from '@/components/lead-table';
import { AddLeadDialog } from '@/components/add-lead-dialog';
import { QrTicketDialog } from '@/components/qr-ticket-dialog';
import { BulkEmailDialog } from '@/components/bulk-email-dialog';
import { CommunicationLog } from '@/components/communication-log';
import { LeadDetailDrawer } from '@/components/lead-detail-drawer';
import { AnalyticsCharts } from '@/components/analytics-charts';
import { ActionCenter, type FocusFilter } from '@/components/action-center';
import { CsvImportDialog } from '@/components/csv-import-dialog';
import { FollowUpList } from '@/components/follow-up-list';
import { useLeadStore } from '@/lib/use-lead-store';
import { exportLeadsToCsv, type ParsedLeadRow } from '@/lib/csv-utils';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { Lead } from '@/lib/types';

type Tab = 'overview' | 'leads' | 'communications' | 'followups';

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

function cumulative(values: number[]): number[] {
  let total = 0;
  return values.map((value) => {
    total += value;
    return total;
  });
}

export default function Home() {
  const store = useLeadStore();
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [addLeadOpen, setAddLeadOpen] = useState(false);
  const [qrLead, setQrLead] = useState<Lead | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [drawerLead, setDrawerLead] = useState<Lead | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [focus, setFocus] = useState<FocusFilter | null>(null);

  const handleGenerateQr = (lead: Lead) => {
    setQrLead(lead);
    setQrOpen(true);
  };

  const handleRowClick = (lead: Lead) => {
    setDrawerLead(lead);
    setDrawerOpen(true);
  };

  const handleDeleteLead = async (leadId: string) => {
    try {
      await store.deleteLead(leadId);
      setSelectedIds((prev) => prev.filter((id) => id !== leadId));
      toast.success('Lead deleted');
    } catch {
      toast.error('Failed to delete lead');
    }
  };

  const handleFocus = (nextFocus: FocusFilter) => {
    setFocus(nextFocus);
    setActiveTab('leads');
  };

  const handleClearFollowUp = async (leadId: string) => {
    try {
      await store.updateLead(leadId, {
        follow_up_date: null,
        follow_up_note: null,
      });
      toast.success('Follow-up completed');
    } catch {
      toast.error('Could not complete follow-up');
    }
  };

  const handleUpdateFollowUp = async (
    leadId: string,
    note: string,
    date: string | null
  ) => {
    try {
      await store.updateLead(leadId, {
        follow_up_note: note,
        follow_up_date: date,
      });
      setDrawerLead((prev) =>
        prev && prev.id === leadId
          ? { ...prev, follow_up_note: note, follow_up_date: date }
          : prev
      );
      toast.success('Follow-up saved');
    } catch {
      toast.error('Could not save follow-up');
    }
  };

  const selectedLeads = store.leads.filter((l) => selectedIds.includes(l.id));

  const sparkData = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (6 - i));
      return d;
    });
    const keyToIndex = new Map(days.map((d, i) => [dayKey(d), i]));
    const created = Array<number>(7).fill(0);
    const qrCodes = Array<number>(7).fill(0);
    const emails = Array<number>(7).fill(0);
    const attended = Array<number>(7).fill(0);

    const addByDate = (buckets: number[], value: string | null | undefined) => {
      if (!value) return;
      const index = keyToIndex.get(dayKey(new Date(value)));
      if (index != null) buckets[index] += 1;
    };

    for (const lead of store.leads) {
      addByDate(created, lead.created_at);
      addByDate(qrCodes, lead.qr_generated_at || (lead.qr_generated ? lead.created_at : null));
      addByDate(attended, lead.checked_in_at);
    }
    for (const log of store.logs) {
      if (log.status === 'Delivered') addByDate(emails, log.sent_at);
    }

    const totalCreated = cumulative(created);
    const totalAttended = cumulative(attended);

    return {
      total: totalCreated,
      qrCodes: cumulative(qrCodes),
      emailsSent: cumulative(emails),
      conversion: totalCreated.map((value, i) =>
        value > 0 ? Math.round((totalAttended[i] / value) * 100) : 0
      ),
    };
  }, [store.leads, store.logs]);

  const handleExportCsv = () => {
    if (store.leads.length === 0) {
      toast.error('No leads to export');
      return;
    }
    exportLeadsToCsv(store.leads);
    toast.success(`Exported ${store.leads.length} leads to CSV`);
  };

  const handleImportCsv = (file: File) => {
    setCsvFile(file);
    setCsvOpen(true);
  };

  const handleCsvImport = (rows: ParsedLeadRow[]) => store.importLeads(rows);

  const handleCsvImported = (count: number, skipped: number) => {
    if (count === 0) {
      toast.error('No new leads were imported');
    } else {
      toast.success(
        `Imported ${count} new lead${count === 1 ? '' : 's'}`,
        skipped > 0
          ? { description: `${skipped} duplicate or invalid row(s) skipped` }
          : undefined
      );
    }
    setCsvFile(null);
  };

  const tabs: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'leads', label: 'Leads', icon: Table2 },
    { id: 'communications', label: 'Communications', icon: Mail },
    { id: 'followups', label: 'Follow-ups', icon: ClipboardList },
  ];

  return (
    <div className="relative min-h-screen bg-background">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-96 w-[800px] -translate-x-1/2 rounded-full bg-info/5 blur-3xl" />
        <div className="absolute top-1/2 -right-40 h-64 w-64 rounded-full bg-success/5 blur-3xl" />
        <div className="absolute bottom-0 left-0 h-64 w-64 rounded-full bg-warning/5 blur-3xl" />
      </div>

      <header className="sticky top-0 z-40 border-b border-border/40 glass">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-foreground text-background shadow-sm">
              <Workflow className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold leading-none tracking-tight">
                LeadFlow
              </h1>
              <p className="text-xs text-muted-foreground">
                Lead Management & QR Tickets
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/scan">
              <button className="group inline-flex h-9 items-center gap-1.5 rounded-full border border-input bg-background px-3 text-sm font-medium transition-all hover:border-info/40 hover:bg-info/5 hover:text-info">
                <ScanLine className="h-4 w-4 text-info transition-transform group-hover:scale-110" />
                <span className="hidden sm:inline">Scanner</span>
              </button>
            </Link>
            <span className="hidden items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-xs font-medium text-success sm:flex">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
              </span>
              Live
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center gap-1 rounded-xl bg-muted/40 p-1 w-fit">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all',
                  activeTab === tab.id
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'overview' && (
          <div className="space-y-6 animate-fade-in">
            <StatsOverview stats={store.stats} sparkData={sparkData} />
            <AnalyticsCharts leads={store.leads} />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <div className="rounded-xl border border-border/60 bg-card p-5 shadow-sm">
                  <div className="mb-4">
                    <h3 className="text-lg font-semibold">Lead Management</h3>
                    <p className="text-sm text-muted-foreground">
                      Click a row for details. Click a status badge to advance it.
                    </p>
                  </div>
                  {store.loading ? (
                    <LoadingLeads />
                  ) : (
                    <LeadTable
                      leads={store.leads}
                      selectedIds={selectedIds}
                      onSelectionChange={setSelectedIds}
                      onCycleStatus={store.cycleStatus}
                      onGenerateQr={handleGenerateQr}
                      onOpenAddLead={() => setAddLeadOpen(true)}
                      onOpenBulkEmail={() => setBulkOpen(true)}
                      onExportCsv={handleExportCsv}
                      onImportCsv={handleImportCsv}
                      onRowClick={handleRowClick}
                      logs={store.logs}
                      focus={focus}
                      onClearFocus={() => setFocus(null)}
                    />
                  )}
                </div>
              </div>
              <div className="space-y-6 lg:col-span-1">
                <ActionCenter
                  leads={store.leads}
                  logs={store.logs}
                  onFocus={handleFocus}
                  onOpenLead={handleRowClick}
                  onClearFollowUp={(id) => void handleClearFollowUp(id)}
                />
                <CommunicationLog
                  logs={store.logs}
                  dispatches={store.dispatches}
                  leads={store.leads}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'leads' && (
          <div className="animate-fade-in">
            <div className="rounded-xl border border-border/60 bg-card p-5 shadow-sm">
              <div className="mb-4">
                <h3 className="text-lg font-semibold">Lead Management</h3>
                <p className="text-sm text-muted-foreground">
                  Click a row for details. Click a status badge to advance it.
                  Select rows to send ticket emails.
                </p>
              </div>
              {store.loading ? (
                <LoadingLeads />
              ) : (
                <LeadTable
                  leads={store.leads}
                  selectedIds={selectedIds}
                  onSelectionChange={setSelectedIds}
                  onCycleStatus={store.cycleStatus}
                  onGenerateQr={handleGenerateQr}
                  onOpenAddLead={() => setAddLeadOpen(true)}
                  onOpenBulkEmail={() => setBulkOpen(true)}
                  onExportCsv={handleExportCsv}
                  onImportCsv={handleImportCsv}
                  onRowClick={handleRowClick}
                  logs={store.logs}
                  focus={focus}
                  onClearFocus={() => setFocus(null)}
                />
              )}
            </div>
          </div>
        )}

        {activeTab === 'communications' && (
          <div className="animate-fade-in">
            <div className="max-w-2xl">
              <CommunicationLog
                logs={store.logs}
                dispatches={store.dispatches}
                leads={store.leads}
              />
            </div>
          </div>
        )}

        {activeTab === 'followups' && (
          <div className="max-w-3xl animate-fade-in">
            <div className="mb-5">
              <h3 className="text-lg font-semibold">Post-event follow-ups</h3>
              <p className="text-sm text-muted-foreground">
                Notes and due dates captured while talking to leads at the event.
              </p>
            </div>
            <FollowUpList
              leads={store.leads}
              onOpenLead={handleRowClick}
              onClearFollowUp={(id) => void handleClearFollowUp(id)}
            />
          </div>
        )}
      </main>

      <AddLeadDialog
        open={addLeadOpen}
        onOpenChange={setAddLeadOpen}
        onAdd={store.addLead}
      />
      <QrTicketDialog
        lead={qrLead}
        open={qrOpen}
        onOpenChange={setQrOpen}
        onGenerated={store.markQrGenerated}
      />
      <BulkEmailDialog
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        selectedLeads={selectedLeads}
        onSent={() => setSelectedIds([])}
        onTicketSent={(id) => void store.markQrGenerated(id)}
      />
      <LeadDetailDrawer
        lead={drawerLead}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        logs={store.logs}
        onCycleStatus={store.cycleStatus}
        onSetStatus={store.setStatus}
        onGenerateQr={handleGenerateQr}
        onDeleteLead={(id) => void handleDeleteLead(id)}
        onUpdateFollowUp={handleUpdateFollowUp}
      />
      <CsvImportDialog
        open={csvOpen}
        onOpenChange={setCsvOpen}
        file={csvFile}
        leads={store.leads}
        onImport={handleCsvImport}
        onImported={handleCsvImported}
      />
    </div>
  );
}

function LoadingLeads() {
  return (
    <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
      <div className="flex items-center gap-2">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-foreground" />
        Loading leads...
      </div>
    </div>
  );
}
