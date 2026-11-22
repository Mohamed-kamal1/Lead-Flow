'use client';

import { useMemo } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ListChecks,
  QrCode,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { isTicketDue } from '@/lib/ticket';
import type { CommunicationLogEntry, Lead } from '@/lib/types';

export interface FocusFilter {
  label: string;
  ids: string[];
}

interface ActionCenterProps {
  leads: Lead[];
  logs: CommunicationLogEntry[];
  onFocus: (focus: FocusFilter) => void;
  onOpenLead: (lead: Lead) => void;
  onClearFollowUp: (leadId: string) => void;
}

export function ActionCenter({
  leads,
  logs,
  onFocus,
  onOpenLead,
  onClearFollowUp,
}: ActionCenterProps) {
  const actions = useMemo(() => {
    const tickets = leads.filter(isTicketDue);

    const failedIds = new Set(
      logs.filter((l) => l.status === 'Failed').map((l) => l.lead_id)
    );
    const failed = leads.filter((l) => failedIds.has(l.id));

    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);
    const followUps = leads
      .filter((l) => {
        if (!l.follow_up_date) return false;
        return new Date(`${l.follow_up_date}T23:59:59`).getTime() <= todayEnd.getTime();
      })
      .sort((a, b) =>
        (a.follow_up_date ?? '').localeCompare(b.follow_up_date ?? '')
      );

    return { tickets, failed, followUps };
  }, [leads, logs]);

  const total = actions.tickets.length + actions.failed.length + actions.followUps.length;

  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning/10">
            <ListChecks className="h-4 w-4 text-warning" />
          </div>
          Action center
          <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
            {total}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {total === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <CheckCircle2 className="h-8 w-8 text-success/60" />
            <p className="text-sm font-medium">You&apos;re all caught up</p>
            <p className="text-xs text-muted-foreground">
              No tickets, failed emails, or follow-ups need attention.
            </p>
          </div>
        ) : (
          <>
            <ActionRow
              icon={QrCode}
              tone="info"
              title="Tickets to send"
              count={actions.tickets.length}
              leads={actions.tickets}
              onFocus={onFocus}
              onOpenLead={onOpenLead}
            />
            <ActionRow
              icon={AlertCircle}
              tone="destructive"
              title="Failed emails"
              count={actions.failed.length}
              leads={actions.failed}
              onFocus={onFocus}
              onOpenLead={onOpenLead}
            />
            {actions.followUps.length > 0 && (
              <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                <div className="mb-2 flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-warning/10">
                    <CalendarClock className="h-3.5 w-3.5 text-warning" />
                  </div>
                  <p className="text-sm font-medium">Follow-ups due</p>
                  <span className="ml-auto text-xs font-semibold tabular-nums text-muted-foreground">
                    {actions.followUps.length}
                  </span>
                </div>
                <div className="space-y-1">
                  {actions.followUps.slice(0, 3).map((lead) => (
                    <div key={lead.id} className="flex items-center gap-2 px-1 py-1">
                      <button
                        onClick={() => onOpenLead(lead)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-xs font-medium">{lead.name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {lead.follow_up_date} · {lead.follow_up_note || 'No note'}
                        </p>
                      </button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-10 px-2 text-xs sm:h-7"
                        onClick={() => onClearFollowUp(lead.id)}
                      >
                        Done
                      </Button>
                    </div>
                  ))}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2 h-10 w-full justify-between text-xs"
                  onClick={() =>
                    onFocus({
                      label: 'Follow-ups due',
                      ids: actions.followUps.map((l) => l.id),
                    })
                  }
                >
                  View all follow-ups
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function ActionRow({
  icon: Icon,
  tone,
  title,
  count,
  leads,
  onFocus,
  onOpenLead,
}: {
  icon: typeof QrCode;
  tone: 'info' | 'destructive';
  title: string;
  count: number;
  leads: Lead[];
  onFocus: (focus: FocusFilter) => void;
  onOpenLead: (lead: Lead) => void;
}) {
  if (count === 0) return null;
  const toneClass =
    tone === 'info' ? 'bg-info/10 text-info' : 'bg-destructive/10 text-destructive';

  return (
    <div className="rounded-xl border border-border/60 p-3">
      <div className="mb-2 flex items-center gap-2">
        <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${toneClass}`}>
          <Icon className="h-3.5 w-3.5" />
        </div>
        <p className="text-sm font-medium">{title}</p>
        <span className="ml-auto text-xs font-semibold tabular-nums text-muted-foreground">
          {count}
        </span>
      </div>
      <div className="mb-2 space-y-0.5">
        {leads.slice(0, 2).map((lead) => (
          <button
            key={lead.id}
            onClick={() => onOpenLead(lead)}
            className="block w-full truncate px-1 py-1 text-left text-xs text-muted-foreground transition-colors hover:text-foreground sm:py-0.5"
          >
            {lead.name} · {lead.company}
          </button>
        ))}
        {count > 2 && (
          <p className="px-1 text-[11px] text-muted-foreground">+{count - 2} more</p>
        )}
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="h-10 w-full justify-between text-xs"
        onClick={() => onFocus({ label: title, ids: leads.map((l) => l.id) })}
      >
        View leads
        <ChevronRight className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
