'use client';

import { useMemo } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { Lead } from '@/lib/types';

interface FollowUpListProps {
  leads: Lead[];
  onOpenLead: (lead: Lead) => void;
  onClearFollowUp: (leadId: string) => void;
}

function dayBoundary(daysAhead = 0) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + daysAhead);
  return d.getTime();
}

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function FollowUpList({
  leads,
  onOpenLead,
  onClearFollowUp,
}: FollowUpListProps) {
  const groups = useMemo(() => {
    const scheduled = leads
      .filter((lead) => Boolean(lead.follow_up_date))
      .sort((a, b) => (a.follow_up_date ?? '').localeCompare(b.follow_up_date ?? ''));

    const today = dayBoundary(0);
    const weekEnd = dayBoundary(7);

    return {
      overdue: scheduled.filter(
        (l) => new Date(`${l.follow_up_date}T00:00:00`).getTime() < today
      ),
      thisWeek: scheduled.filter((l) => {
        const time = new Date(`${l.follow_up_date}T00:00:00`).getTime();
        return time >= today && time <= weekEnd;
      }),
      later: scheduled.filter(
        (l) => new Date(`${l.follow_up_date}T00:00:00`).getTime() > weekEnd
      ),
    };
  }, [leads]);

  const total = groups.overdue.length + groups.thisWeek.length + groups.later.length;

  if (total === 0) {
    return (
      <Card className="border-border/60 shadow-sm">
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <ClipboardList className="h-6 w-6 text-muted-foreground/50" />
          </div>
          <p className="font-medium">No follow-ups scheduled</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Open any lead and add a note plus a due date to turn a conversation
            into a task you can come back to.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Section
        title="Overdue"
        icon={AlertCircle}
        tone="destructive"
        leads={groups.overdue}
        onOpenLead={onOpenLead}
        onClearFollowUp={onClearFollowUp}
      />
      <Section
        title="This week"
        icon={CalendarClock}
        tone="warning"
        leads={groups.thisWeek}
        onOpenLead={onOpenLead}
        onClearFollowUp={onClearFollowUp}
      />
      <Section
        title="Later"
        icon={ClipboardList}
        tone="info"
        leads={groups.later}
        onOpenLead={onOpenLead}
        onClearFollowUp={onClearFollowUp}
      />
    </div>
  );
}

function Section({
  title,
  icon: Icon,
  tone,
  leads,
  onOpenLead,
  onClearFollowUp,
}: {
  title: string;
  icon: typeof AlertCircle;
  tone: 'destructive' | 'warning' | 'info';
  leads: Lead[];
  onOpenLead: (lead: Lead) => void;
  onClearFollowUp: (leadId: string) => void;
}) {
  if (leads.length === 0) return null;
  const toneClass = {
    destructive: 'bg-destructive/10 text-destructive',
    warning: 'bg-warning/10 text-warning',
    info: 'bg-info/10 text-info',
  }[tone];

  return (
    <Card className="border-border/60 shadow-sm">
      <CardContent className="p-4">
        <div className="mb-3 flex items-center gap-2">
          <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${toneClass}`}>
            <Icon className="h-3.5 w-3.5" />
          </div>
          <p className="text-sm font-medium">{title}</p>
          <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
            {leads.length}
          </span>
        </div>
        <div className="space-y-2">
          {leads.map((lead) => (
            <div
              key={lead.id}
              className="flex items-center gap-3 rounded-lg border border-border/60 bg-muted/20 p-3 transition-colors hover:bg-muted/40"
            >
              <div className="min-w-0 flex-1">
                <button
                  onClick={() => onOpenLead(lead)}
                  className="flex items-center gap-1 text-left text-sm font-medium hover:underline"
                >
                  <span className="truncate">{lead.name}</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                </button>
                <p className="truncate text-xs text-muted-foreground">
                  {lead.company} · Due {formatDate(lead.follow_up_date!)}
                </p>
                {lead.follow_up_note && (
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    “{lead.follow_up_note}”
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-10 shrink-0 sm:h-9"
                onClick={() => onClearFollowUp(lead.id)}
                title="Mark follow-up complete"
              >
                <CheckCircle2 className="h-4 w-4 text-success" />
                <span className="ml-1.5 hidden sm:inline">Done</span>
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
