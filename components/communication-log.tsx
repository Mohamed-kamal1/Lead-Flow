'use client';

import { useMemo, useState } from 'react';
import {
  Mail,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  Send,
  Inbox,
  Search,
  RotateCw,
  Building2,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type {
  BulkDispatch,
  CommunicationLogEntry,
  EmailStatus,
  Lead,
} from '@/lib/types';

const STATUS_META: Record<
  EmailStatus,
  { icon: typeof CheckCircle2; className: string; label: string }
> = {
  Queued: { icon: Clock, className: 'text-muted-foreground', label: 'Queued' },
  Sending: { icon: Loader2, className: 'text-info', label: 'Sending' },
  Delivered: { icon: CheckCircle2, className: 'text-success', label: 'Delivered' },
  Failed: { icon: XCircle, className: 'text-destructive', label: 'Failed' },
};

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (d >= today) return 'Today';
  if (d >= yesterday) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

interface CommunicationLogProps {
  logs: CommunicationLogEntry[];
  dispatches: BulkDispatch[];
  leads: Lead[];
  onRetry?: (log: CommunicationLogEntry) => void;
}

export function CommunicationLog({
  logs,
  dispatches,
  leads,
  onRetry,
}: CommunicationLogProps) {
  const [filter, setFilter] = useState<EmailStatus | 'All'>('All');
  const [search, setSearch] = useState('');

  const leadCompanyMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of leads) map.set(l.id, l.company);
    return map;
  }, [leads]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      const matchesFilter = filter === 'All' || l.status === filter;
      const matchesSearch =
        !q ||
        l.subject.toLowerCase().includes(q) ||
        l.lead_name.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [logs, filter, search]);

  const grouped = useMemo(() => {
    const groups = new Map<string, { label: string; entries: CommunicationLogEntry[] }>();
    for (const log of filtered) {
      const key = dayKey(log.sent_at);
      const label = dayLabel(log.sent_at);
      const existing = groups.get(key);
      if (existing) {
        existing.entries.push(log);
      } else {
        groups.set(key, { label, entries: [log] });
      }
    }
    return Array.from(groups.values());
  }, [filtered]);

  const activeDispatches = dispatches.slice(0, 3);

  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-info/10">
            <Mail className="h-4 w-4 text-info" />
          </div>
          Communication Log
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {activeDispatches.length > 0 && (
          <div className="space-y-3">
            {activeDispatches.map((d) => {
              const progress =
                d.total > 0
                  ? Math.round(((d.delivered + d.failed) / d.total) * 100)
                  : 0;
              return (
                <div
                  key={d.id}
                  className="rounded-lg border border-border/60 bg-muted/30 p-3 animate-scale-in"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Send className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-sm font-medium">{d.subject}</span>
                    </div>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {d.delivered + d.failed} / {d.total}
                    </span>
                  </div>
                  <Progress value={progress} className="h-2" />
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-success">
                      {d.delivered} delivered
                    </span>
                    {d.failed > 0 && (
                      <span className="text-destructive">
                        {d.failed} failed
                      </span>
                    )}
                    {d.inProgress ? (
                      <span className="flex items-center gap-1 text-info">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        In progress
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Complete</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Filters */}
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search emails..."
              className="h-11 pl-9 sm:h-9"
            />
          </div>
          <Select
            value={filter}
            onValueChange={(v) => setFilter(v as EmailStatus | 'All')}
          >
            <SelectTrigger className="h-11 w-[118px] sm:h-9 sm:w-[130px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All statuses</SelectItem>
              <SelectItem value="Delivered">Delivered</SelectItem>
              <SelectItem value="Failed">Failed</SelectItem>
              <SelectItem value="Sending">Sending</SelectItem>
              <SelectItem value="Queued">Queued</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Grouped timeline */}
        <div className="max-h-[340px] space-y-3 overflow-y-auto scrollbar-thin pr-1">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <Inbox className="h-6 w-6 text-muted-foreground/50" />
              </div>
              <p className="text-sm text-muted-foreground">
                {search || filter !== 'All'
                  ? 'No emails match your filters'
                  : 'No communications sent yet'}
              </p>
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.label} className="space-y-1">
                <p className="sticky top-0 z-10 bg-card py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {group.label}
                </p>
                {group.entries.map((log, idx) => {
                  const meta = STATUS_META[log.status];
                  const Icon = meta.icon;
                  const company = leadCompanyMap.get(log.lead_id);
                  return (
                    <div
                      key={log.id}
                      className="flex items-start gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/40 animate-fade-in-up"
                      style={{ animationDelay: `${Math.min(idx * 30, 300)}ms` }}
                    >
                      <div
                        className={cn(
                          'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted',
                          meta.className
                        )}
                      >
                        <Icon
                          className={cn(
                            'h-3.5 w-3.5',
                            log.status === 'Sending' && 'animate-spin'
                          )}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate text-sm font-medium">
                            {log.lead_name}
                          </p>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {formatTime(log.sent_at)}
                          </span>
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {log.subject}
                        </p>
                        <div className="flex items-center gap-2">
                          <p
                            className={cn(
                              'text-xs font-medium',
                              meta.className
                            )}
                          >
                            {meta.label}
                          </p>
                          {company && (
                            <span className="flex items-center gap-0.5 text-xs text-muted-foreground/70">
                              <Building2 className="h-2.5 w-2.5" />
                              {company}
                            </span>
                          )}
                          {log.status === 'Failed' && onRetry && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-9 px-2 text-xs text-destructive hover:text-destructive sm:h-6"
                              onClick={() => onRetry(log)}
                            >
                              <RotateCw className="mr-1 h-3 w-3" />
                              Retry
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
