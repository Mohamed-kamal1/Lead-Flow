'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { StatusBadge } from '@/components/status-badge';
import {
  Mail,
  Building2,
  Calendar,
  QrCode,
  Trash2,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  Send,
  CalendarClock,
  Save,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type {
  Lead,
  LeadStatus,
  CommunicationLogEntry,
  EmailStatus,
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

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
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

interface LeadDetailDrawerProps {
  lead: Lead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  logs: CommunicationLogEntry[];
  onCycleStatus: (leadId: string) => void;
  onSetStatus: (leadId: string, status: LeadStatus) => void;
  onGenerateQr: (lead: Lead) => void;
  onDeleteLead: (leadId: string) => void;
  onUpdateFollowUp: (leadId: string, note: string, date: string | null) => void;
}

export function LeadDetailDrawer({
  lead,
  open,
  onOpenChange,
  logs,
  onCycleStatus,
  onSetStatus,
  onGenerateQr,
  onDeleteLead,
  onUpdateFollowUp,
}: LeadDetailDrawerProps) {
  const leadLogs = useMemo(() => {
    if (!lead) return [];
    return logs.filter((l) => l.lead_id === lead.id);
  }, [lead, logs]);

  const [followUpNote, setFollowUpNote] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');

  useEffect(() => {
    setFollowUpNote(lead?.follow_up_note ?? '');
    setFollowUpDate(lead?.follow_up_date ?? '');
  }, [lead?.id, lead?.follow_up_note, lead?.follow_up_date]);

  if (!lead) return null;

  const statusOrder: LeadStatus[] = ['Pending', 'Confirmed', 'Attended'];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="sticky top-0 z-10 -mx-4 -mt-4 border-b border-border/40 bg-background/95 px-4 py-3 pr-12 backdrop-blur sm:-mx-6 sm:-mt-6 sm:px-6 sm:py-4">
          <SheetTitle className="flex items-center gap-3">
            <div
              className={cn(
                'flex h-12 w-12 items-center justify-center rounded-xl text-sm font-semibold',
                avatarColor(lead.name)
              )}
            >
              {initials(lead.name)}
            </div>
            <div>
              <p className="text-lg font-semibold leading-none">{lead.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                ID: {lead.id.slice(0, 12)}
              </p>
            </div>
          </SheetTitle>
          <SheetDescription className="sr-only">
            Lead details for {lead.name}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 pb-8 pt-5 sm:space-y-6">
          {/* Status section */}
          <div className="space-y-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Status
            </p>
            <div className="flex items-center gap-2">
              <StatusBadge status={lead.status} />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onCycleStatus(lead.id)}
                className="h-10 px-2 text-xs sm:h-7"
              >
                Advance
                <ArrowRight className="ml-1 h-3 w-3" />
              </Button>
            </div>
            <div className="flex gap-2">
              {statusOrder.map((s) => (
                <Button
                  key={s}
                  variant={s === lead.status ? 'default' : 'outline'}
                  size="sm"
                  className="h-10 flex-1 text-xs sm:h-8"
                  onClick={() => onSetStatus(lead.id, s)}
                >
                  {s}
                </Button>
              ))}
            </div>
          </div>

          {/* Contact info */}
          <div className="space-y-3 rounded-xl border border-border/60 bg-muted/30 p-4">
            <div className="flex items-center gap-2.5 text-sm">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">{lead.email}</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">{lead.company}</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">
                Registered {formatDate(lead.created_at)}
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-sm">
              <QrCode className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">
                QR {lead.qr_generated ? 'generated' : 'not generated'}
              </span>
            </div>
          </div>

          {/* Follow-up */}
          <div className="space-y-3 rounded-xl border border-border/60 bg-muted/30 p-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-warning" />
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Follow-up
              </p>
            </div>
            <Textarea
              value={followUpNote}
              onChange={(e) => setFollowUpNote(e.target.value)}
              placeholder="e.g. Send pricing deck and schedule a call"
              rows={2}
              className="text-base sm:text-sm"
            />
            <div className="flex gap-2">
              <Input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="h-11 min-w-0 flex-1 text-base sm:h-9 sm:text-sm"
              />
              <Button
                size="sm"
                className="h-10 shrink-0 sm:h-9"
                onClick={() =>
                  onUpdateFollowUp(lead.id, followUpNote, followUpDate || null)
                }
              >
                <Save className="mr-1.5 h-4 w-4" />
                Save
              </Button>
            </div>
          </div>

          {/* Quick actions */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-11 sm:h-9"
              onClick={() => onGenerateQr(lead)}
            >
              <QrCode className="mr-1.5 h-4 w-4" />
              QR Ticket
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-11 sm:h-9"
              onClick={() => {
                if (
                  confirm(
                    `Delete ${lead.name}? This action cannot be undone.`
                  )
                ) {
                  onDeleteLead(lead.id);
                  onOpenChange(false);
                }
              }}
            >
              <Trash2 className="mr-1.5 h-4 w-4" />
              Delete
            </Button>
          </div>

          {/* Communication history */}
          <div className="space-y-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Communication History ({leadLogs.length})
            </p>
            {leadLogs.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-border/60 bg-muted/20 py-8 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                  <Send className="h-5 w-5 text-muted-foreground/40" />
                </div>
                <p className="text-sm text-muted-foreground">
                  No emails sent to this lead yet
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {leadLogs.map((log) => {
                  const meta = STATUS_META[log.status];
                  const Icon = meta.icon;
                  return (
                    <div
                      key={log.id}
                      className="flex items-start gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/40"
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
                        <p className="truncate text-sm font-medium">
                          {log.subject}
                        </p>
                        <div className="flex items-center gap-2 text-xs">
                          <span className={cn('font-medium', meta.className)}>
                            {meta.label}
                          </span>
                          <span className="text-muted-foreground">
                            {formatDate(log.sent_at)} · {formatTime(log.sent_at)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
