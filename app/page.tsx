'use client';

import { useState, useMemo } from 'react';
import { Workflow, Zap, ScanLine, LayoutDashboard, Table2, Mail } from 'lucide-react';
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
import { useLeadStore } from '@/lib/use-lead-store';
import { exportLeadsToCsv, parseLeadsCsv } from '@/lib/csv-utils';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { Lead } from '@/lib/types';

type Tab = 'overview' | 'leads' | 'communications';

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

  const selectedLeads = store.leads.filter((l) => selectedIds.includes(l.id));

  const sparkData = useMemo(() => {
    const sorted = [...store.leads].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    const byDay = new Map<string, number>();
    for (const l of sorted) {
      const d = new Date(l.created_at);
      const key = `${d.getMonth()}-${d.getDate()}`;
      byDay.set(key, (byDay.get(key) ?? 0) + 1);
    }
    const dailyCounts = Array.from(byDay.values());
    const last7 = dailyCounts.slice(-7);
    while (last7.length < 7) last7.unshift(0);

    let cum = 0;
    const cumulative = last7.map((c) => {
      cum += c;
      return cum;
    });

    return {
      total: cumulative,
      qrCodes: last7.map((_, i) => Math.floor(cumulative[i] * 0.6)),
      emailsSent: last7.map((_, i) => Math.floor(cumulative[i] * 0.4)),
      conversion: last7.map((_, i) => Math.floor((cumulative[i] / Math.max(cum, 1)) * 100)),
    };
  }, [store.leads]);

  const handleExportCsv = () => {
    if (store.leads.length === 0) {
      toast.error('No leads to export');
      return;
    }
    exportLeadsToCsv(store.leads);
    toast.success(`Exported ${store.leads.length} leads to CSV`);
  };

  const handleImportCsv = (file: File) => {
    parseLeadsCsv(file, async (rows, errors) => {
      if (errors.length > 0) {
        toast.error(`${errors.length} row(s) had errors`, {
          description: errors.slice(0, 3).join('\n'),
        });
      }
      if (rows.length === 0) {
        toast.error('No valid rows found in CSV');
        return;
      }
      const count = await store.importLeads(rows);
      toast.success(`Imported ${count} new lead${count === 1 ? '' : 's'}`);
    });
  };

  const tabs: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'leads', label: 'Leads', icon: Table2 },
    { id: 'communications', label: 'Communications', icon: Mail },
  ];

  return (
    <div className="relative min-h-screen bg-background">
      {/* Decorative background */}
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
        {/* Tabs */}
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

        {/* Overview tab */}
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
                    <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-foreground" />
                        Loading leads...
                      </div>
                    </div>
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
                    />
                  )}
                </div>
              </div>
              <div className="lg:col-span-1">
                <CommunicationLog
                  logs={store.logs}
                  dispatches={store.dispatches}
                  leads={store.leads}
                />
              </div>
            </div>
          </div>
        )}

        {/* Leads tab */}
        {activeTab === 'leads' && (
          <div className="animate-fade-in">
            <div className="rounded-xl border border-border/60 bg-card p-5 shadow-sm">
              <div className="mb-4">
                <h3 className="text-lg font-semibold">Lead Management</h3>
                <p className="text-sm text-muted-foreground">
                  Click a row for details. Click a status badge to advance it.
                  Select rows to send bulk emails.
                </p>
              </div>
              {store.loading ? (
                <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-foreground" />
                    Loading leads...
                  </div>
                </div>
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
                />
              )}
            </div>
          </div>
        )}

        {/* Communications tab */}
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
        onSent={() => {
          setSelectedIds([]);
        }}
      />
      <LeadDetailDrawer
        lead={drawerLead}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        logs={store.logs}
        onCycleStatus={store.cycleStatus}
        onSetStatus={store.setStatus}
        onGenerateQr={handleGenerateQr}
        onDeleteLead={handleDeleteLead}
      />
    </div>
  );
}
