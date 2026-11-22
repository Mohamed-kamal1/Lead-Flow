'use client';

import { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  QrCode,
  Send,
  Download,
  Upload,
  CheckCircle2,
  ArrowRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Users,
  ChevronLeft,
  ChevronRight,
  Mail,
  X,
  Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { StatusBadge } from '@/components/status-badge';
import { cn } from '@/lib/utils';
import type { Lead, LeadStatus, CommunicationLogEntry } from '@/lib/types';
import type { FocusFilter } from '@/components/action-center';

type SortKey = 'name' | 'company' | 'status' | 'created_at';
type SortDir = 'asc' | 'desc';

interface LeadTableProps {
  leads: Lead[];
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
  onCycleStatus: (leadId: string) => void;
  onGenerateQr: (lead: Lead) => void;
  onOpenAddLead: () => void;
  onOpenBulkEmail: () => void;
  onExportCsv: () => void;
  onImportCsv: (file: File) => void;
  onRowClick: (lead: Lead) => void;
  logs?: CommunicationLogEntry[];
  focus?: FocusFilter | null;
  onClearFocus?: () => void;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function relativeDate(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

const AVATAR_COLORS = [
  'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
  'bg-violet-500/10 text-violet-600 dark:text-violet-400',
  'bg-teal-500/10 text-teal-600 dark:text-teal-400',
  'bg-orange-500/10 text-orange-600 dark:text-orange-400',
];

function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

const STATUS_CHIP_STYLES: Record<LeadStatus | 'All', string> = {
  All: 'border-border bg-card hover:bg-muted',
  Pending: 'border-warning/30 bg-warning/10 text-warning hover:bg-warning/15',
  Confirmed: 'border-info/30 bg-info/10 text-info hover:bg-info/15',
  Attended: 'border-success/30 bg-success/10 text-success hover:bg-success/15',
};

const PAGE_SIZES = [25, 50, 100];

export function LeadTable({
  leads,
  selectedIds,
  onSelectionChange,
  onCycleStatus,
  onGenerateQr,
  onOpenAddLead,
  onOpenBulkEmail,
  onExportCsv,
  onImportCsv,
  onRowClick,
  logs = [],
  focus = null,
  onClearFocus,
}: LeadTableProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<LeadStatus | 'All'>('All');
  const [companyFilter, setCompanyFilter] = useState<string>('All');
  const [sortKey, setSortKey] = useState<SortKey>('created_at');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  const lastContactedMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const log of logs) {
      const existing = map.get(log.lead_id);
      if (!existing || new Date(log.sent_at) > new Date(existing)) {
        map.set(log.lead_id, log.sent_at);
      }
    }
    return map;
  }, [logs]);

  const statusCounts = useMemo(() => {
    return {
      All: leads.length,
      Pending: leads.filter((l) => l.status === 'Pending').length,
      Confirmed: leads.filter((l) => l.status === 'Confirmed').length,
      Attended: leads.filter((l) => l.status === 'Attended').length,
    };
  }, [leads]);

  const companies = useMemo(() => {
    const set = new Set(leads.map((l) => l.company));
    return Array.from(set).sort();
  }, [leads]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const result = leads.filter((l) => {
      const matchesQuery =
        !q ||
        l.name.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.company.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'All' || l.status === statusFilter;
      const matchesCompany =
        companyFilter === 'All' || l.company === companyFilter;
      const matchesFocus = !focus || focus.ids.includes(l.id);
      return matchesQuery && matchesStatus && matchesCompany && matchesFocus;
    });

    result.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortKey === 'company') cmp = a.company.localeCompare(b.company);
      else if (sortKey === 'status') cmp = a.status.localeCompare(b.status);
      else if (sortKey === 'created_at')
        cmp =
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return result;
  }, [leads, query, statusFilter, companyFilter, sortKey, sortDir, focus]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages - 1);
  const paginated = filtered.slice(
    currentPage * pageSize,
    currentPage * pageSize + pageSize
  );

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((l) => selectedIds.includes(l.id));

  const toggleAll = () => {
    if (allFilteredSelected) {
      onSelectionChange(
        selectedIds.filter((id) => !filtered.some((l) => l.id === id))
      );
    } else {
      const merged = new Set([...selectedIds, ...filtered.map((l) => l.id)]);
      onSelectionChange(Array.from(merged));
    }
  };

  const toggleOne = (id: string) => {
    onSelectionChange(
      selectedIds.includes(id)
        ? selectedIds.filter((x) => x !== id)
        : [...selectedIds, id]
    );
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const SortIcon = ({ column }: { column: SortKey }) => {
    if (sortKey !== column)
      return <ArrowUpDown className="ml-1 inline h-3 w-3 opacity-30" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="ml-1 inline h-3 w-3" />
    ) : (
      <ArrowDown className="ml-1 inline h-3 w-3" />
    );
  };

  const statusChips: (LeadStatus | 'All')[] = ['All', 'Pending', 'Confirmed', 'Attended'];

  return (
    <div className="space-y-4">
      {focus && (
        <div className="flex items-center gap-2 rounded-lg border border-info/30 bg-info/5 px-3 py-2 text-xs text-info">
          <span className="font-medium">Focused: {focus.label}</span>
          <span className="text-muted-foreground">
            {focus.ids.length} lead{focus.ids.length === 1 ? '' : 's'}
          </span>
          {onClearFocus && (
            <button
              onClick={onClearFocus}
              className="ml-auto flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:bg-info/10"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>
      )}

      {/* Status filter chips */}
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        {statusChips.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all sm:py-1',
              STATUS_CHIP_STYLES[s],
              statusFilter === s
                ? 'ring-2 ring-offset-2 ring-offset-background ring-foreground/20'
                : 'opacity-70 hover:opacity-100'
            )}
          >
            {s === 'All' ? 'All Leads' : s}
            <span className={cn(
              'rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
              statusFilter === s ? 'bg-foreground/10' : 'bg-muted'
            )}>
              {statusCounts[s]}
            </span>
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search leads..."
              className="h-11 pl-9 sm:h-10"
            />
          </div>
          <Select
            value={companyFilter}
            onValueChange={setCompanyFilter}
          >
            <SelectTrigger className="h-11 w-full sm:h-10 sm:w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All companies</SelectItem>
              {companies.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-4 gap-2 sm:flex sm:items-center">
          <Button variant="outline" size="sm" className="h-11 px-0 sm:h-9 sm:px-3" onClick={onExportCsv} title="Export CSV">
            <Download className="h-4 w-4 sm:mr-1.5" />
            <span className="hidden sm:inline">Export</span>
          </Button>
          <label className="inline-flex">
            <input
              type="file"
              accept=".csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportCsv(f);
                e.target.value = '';
              }}
            />
            <span className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-md border border-input bg-background text-sm font-medium ring-offset-background transition-colors hover:bg-accent hover:text-accent-foreground sm:h-9 sm:w-auto sm:px-3">
              <Upload className="h-4 w-4 sm:mr-1.5" />
              <span className="hidden sm:inline">Import</span>
            </span>
          </label>
          <Button
            variant="outline"
            size="sm"
            className="h-11 px-0 sm:h-9 sm:px-3"
            onClick={onOpenBulkEmail}
            disabled={selectedIds.length === 0}
            title="Bulk email"
          >
            <Send className="h-4 w-4 sm:mr-1.5" />
            <span className="hidden sm:inline">Bulk email</span>
            {selectedIds.length > 0 && (
              <span className="ml-1 rounded-full bg-primary px-1.5 py-0.5 text-xs text-primary-foreground">
                {selectedIds.length}
              </span>
            )}
          </Button>
          <Button size="sm" className="h-11 px-0 sm:h-9 sm:px-3" onClick={onOpenAddLead} title="Add lead">
            <Plus className="h-4 w-4 sm:mr-1.5" />
            <span className="hidden sm:inline">Add lead</span>
          </Button>
        </div>
      </div>

      {/* Mobile lead cards */}
      <div className="space-y-2 sm:hidden">
        {paginated.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border/60 py-12 text-center text-muted-foreground">
            <Users className="h-8 w-8 opacity-40" />
            <p className="text-sm">No leads match your filters</p>
          </div>
        ) : (
          paginated.map((lead) => {
            const selected = selectedIds.includes(lead.id);
            const lastContacted = lastContactedMap.get(lead.id);
            return (
              <div
                key={lead.id}
                className={cn(
                  'rounded-xl border border-border/60 bg-card transition-colors',
                  selected && 'border-info/50 bg-info/5'
                )}
              >
                <div className="flex items-start gap-2 p-3">
                  <div className="pt-0.5">
                    <Checkbox
                      checked={selected}
                      onCheckedChange={() => toggleOne(lead.id)}
                      aria-label={`Select ${lead.name}`}
                      className="h-5 w-5"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onRowClick(lead)}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  >
                    <div
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                        avatarColor(lead.name)
                      )}
                    >
                      {initials(lead.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{lead.name}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {lead.company}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {lead.email}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onCycleStatus(lead.id)}
                    className="shrink-0 rounded-full p-1"
                    title="Tap to advance status"
                  >
                    <StatusBadge status={lead.status} />
                  </button>
                </div>
                <div className="flex items-center gap-2 border-t border-border/60 px-3 py-2">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {relativeDate(lead.created_at)}
                    </span>
                    {lead.qr_generated ? (
                      <span className="inline-flex items-center gap-1 text-success">
                        <CheckCircle2 className="h-3 w-3" />
                        Ticket ready
                      </span>
                    ) : (
                      <span>Ticket pending</span>
                    )}
                    {lastContacted && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3 w-3" />
                        Contacted {relativeDate(lastContacted)}
                      </span>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 shrink-0 px-2 text-xs"
                    onClick={() => onGenerateQr(lead)}
                  >
                    <QrCode className="mr-1 h-4 w-4" />
                    Ticket
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Table */}
      <div className="hidden overflow-hidden rounded-xl border border-border/60 sm:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[44px] pl-4">
                <Checkbox
                  checked={allFilteredSelected}
                  onCheckedChange={toggleAll}
                  aria-label="Select all"
                />
              </TableHead>
              <TableHead>
                <button
                  onClick={() => toggleSort('name')}
                  className="inline-flex items-center font-medium transition-colors hover:text-foreground"
                >
                  Name
                  <SortIcon column="name" />
                </button>
              </TableHead>
              <TableHead className="hidden md:table-cell">Email</TableHead>
              <TableHead className="hidden lg:table-cell">
                <button
                  onClick={() => toggleSort('company')}
                  className="inline-flex items-center font-medium transition-colors hover:text-foreground"
                >
                  Company
                  <SortIcon column="company" />
                </button>
              </TableHead>
              <TableHead>
                <button
                  onClick={() => toggleSort('status')}
                  className="inline-flex items-center font-medium transition-colors hover:text-foreground"
                >
                  Status
                  <SortIcon column="status" />
                </button>
              </TableHead>
              <TableHead className="hidden sm:table-cell">
                <button
                  onClick={() => toggleSort('created_at')}
                  className="inline-flex items-center font-medium transition-colors hover:text-foreground"
                >
                  Registered
                  <SortIcon column="created_at" />
                </button>
              </TableHead>
              <TableHead className="hidden md:table-cell">Contacted</TableHead>
              <TableHead className="hidden sm:table-cell text-center">QR</TableHead>
              <TableHead className="text-right pr-4">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginated.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-32 text-center">
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <Users className="h-8 w-8 opacity-40" />
                    <p className="text-sm">No leads match your filters</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              paginated.map((lead, idx) => {
                const selected = selectedIds.includes(lead.id);
                const lastContacted = lastContactedMap.get(lead.id);
                return (
                  <TableRow
                    key={lead.id}
                    data-state={selected ? 'selected' : undefined}
                    className={cn(
                      selected && 'bg-muted/30',
                      !selected && idx % 2 === 1 && 'bg-muted/10',
                      'cursor-pointer transition-colors hover:bg-muted/20'
                    )}
                    onClick={() => onRowClick(lead)}
                  >
                    <TableCell
                      className="pl-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Checkbox
                        checked={selected}
                        onCheckedChange={() => toggleOne(lead.id)}
                        aria-label={`Select ${lead.name}`}
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={cn(
                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                            avatarColor(lead.name)
                          )}
                        >
                          {initials(lead.name)}
                        </div>
                        <span>{lead.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        {lead.email}
                        {lastContacted && (
                          <Mail className="h-3 w-3 text-info/50" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-muted-foreground">
                      {lead.company}
                    </TableCell>
                    <TableCell
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => onCycleStatus(lead.id)}
                        className="group inline-flex items-center gap-1.5 rounded-full transition-transform hover:scale-105"
                        title="Click to advance status"
                      >
                        <StatusBadge status={lead.status} />
                        <ArrowRight className="h-3 w-3 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                      </button>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-muted-foreground text-sm" title={formatDate(lead.created_at)}>
                      {relativeDate(lead.created_at)}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-muted-foreground text-sm" title={lastContacted ? formatDate(lastContacted) : undefined}>
                      {lastContacted ? relativeDate(lastContacted) : '—'}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-center">
                      {lead.qr_generated ? (
                        <CheckCircle2 className="mx-auto h-4 w-4 text-success" />
                      ) : (
                        <span className="text-muted-foreground/40">—</span>
                      )}
                    </TableCell>
                    <TableCell
                      className="text-right pr-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onGenerateQr(lead)}
                      >
                        <QrCode className="mr-1.5 h-4 w-4" />
                        QR
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Footer with pagination */}
      <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
        <p className="text-xs text-muted-foreground">
          Showing {paginated.length} of {filtered.length} leads
          {selectedIds.length > 0 && ` · ${selectedIds.length} selected`}
        </p>
        {filtered.length > pageSize && (
          <div className="flex items-center gap-2">
            <Select
              value={String(pageSize)}
              onValueChange={(v) => {
                setPageSize(Number(v));
                setPage(0);
              }}
            >
              <SelectTrigger className="h-8 w-[80px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZES.map((s) => (
                  <SelectItem key={s} value={String(s)}>
                    {s} / page
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => setPage(Math.max(0, currentPage - 1))}
                disabled={currentPage === 0}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-xs text-muted-foreground tabular-nums">
                {currentPage + 1} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => setPage(Math.min(totalPages - 1, currentPage + 1))}
                disabled={currentPage >= totalPages - 1}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
