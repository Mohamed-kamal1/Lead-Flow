'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Loader2,
  Printer,
  Ticket,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { StatusBadge } from '@/components/status-badge';
import { supabase } from '@/lib/supabase-client';
import { EVENT_NAME, EVENT_TAGLINE, getTicketUrl } from '@/lib/ticket';
import type { Lead } from '@/lib/types';

interface TicketPageProps {
  params: { id: string };
}

export default function TicketPage({ params }: TicketPageProps) {
  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadLead = async () => {
      try {
        const { data } = await supabase
          .from('leads')
          .select('*')
          .eq('id', params.id)
          .maybeSingle();
        if (active) setLead((data as Lead) ?? null);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadLead();
    return () => {
      active = false;
    };
  }, [params.id]);

  const ticketUrl = lead ? getTicketUrl(lead) : '';

  return (
    <div className="relative min-h-screen bg-background">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-96 w-[600px] -translate-x-1/2 rounded-full bg-info/5 blur-3xl" />
      </div>

      <header className="sticky top-0 z-40 border-b border-border/40 glass">
        <div className="mx-auto flex h-16 max-w-2xl items-center gap-3 px-3 sm:px-4">
          <Link href="/" aria-label="Back to LeadFlow">
            <Button variant="ghost" size="icon" className="h-10 w-10 rounded-full">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <Ticket className="h-5 w-5 text-info" />
            <div>
              <h1 className="text-base font-semibold leading-none tracking-tight">
                Your event ticket
              </h1>
              <p className="mt-1 text-xs text-muted-foreground">{EVENT_NAME}</p>
            </div>
          </div>
          {lead && (
            <Button
              variant="outline"
              size="sm"
              className="ml-auto hidden sm:inline-flex"
              onClick={() => window.print()}
            >
              <Printer className="mr-1.5 h-4 w-4" />
              Print
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-md px-3 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-5 sm:px-4 sm:py-8">
        {loading ? (
          <div className="flex h-64 flex-col items-center justify-center gap-3 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
            <p className="text-sm">Loading your ticket...</p>
          </div>
        ) : !lead ? (
          <Card className="border-border/60 shadow-sm">
            <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <Ticket className="h-6 w-6 text-muted-foreground/50" />
              </div>
              <p className="font-medium">Ticket not found</p>
              <p className="text-sm text-muted-foreground">
                Check the link you received and try again, or contact event staff.
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card className="overflow-hidden border-border/60 shadow-lg animate-fade-in-up">
            <div className="bg-foreground px-5 py-4 text-background">
              <p className="text-[10px] font-medium uppercase tracking-[0.2em] opacity-70">
                Admit one
              </p>
              <p className="mt-1 text-xl font-semibold">{EVENT_NAME}</p>
              <p className="mt-0.5 text-xs opacity-70">{EVENT_TAGLINE}</p>
            </div>

            <CardContent className="space-y-5 p-4 sm:space-y-6 sm:p-6">
              <div className="text-center">
                <p className="text-2xl font-semibold tracking-tight">{lead.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">{lead.company}</p>
                <div className="mt-3 flex justify-center">
                  <StatusBadge status={lead.status} />
                </div>
              </div>

              <div className="flex flex-col items-center gap-3 rounded-2xl border border-border/60 bg-muted/20 p-6">
                <div className="rounded-xl bg-white p-3 shadow-sm">
                  <QRCodeSVG
                    value={ticketUrl}
                    size={208}
                    level="M"
                    includeMargin={false}
                    className="h-[180px] w-[180px] sm:h-[208px] sm:w-[208px]"
                  />
                </div>
                <p className="text-center text-sm font-medium">
                  Show this code at check-in
                </p>
                <p className="max-w-[260px] text-center text-xs text-muted-foreground">
                  The scanner reads this code directly. Keep your screen brightness up
                  for a faster scan.
                </p>
              </div>

              <div className="grid gap-2 text-sm">
                <InfoRow icon={Users} label="Attendee" value={lead.name} />
                <InfoRow icon={Building2} label="Company" value={lead.company} />
                <InfoRow
                  icon={Calendar}
                  label="Registered"
                  value={new Date(lead.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                />
                {lead.checked_in_at && (
                  <div className="flex items-center gap-2 rounded-lg bg-success/10 px-3 py-2 text-success">
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="text-xs font-medium">
                      Checked in{' '}
                      {new Date(lead.checked_in_at).toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                )}
              </div>

              <Button
                variant="outline"
                className="h-11 w-full sm:hidden"
                onClick={() => window.print()}
              >
                <Printer className="mr-1.5 h-4 w-4" />
                Print ticket
              </Button>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Users;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg px-1 py-1.5">
      <Icon className="h-4 w-4 text-muted-foreground" />
      <span className="text-muted-foreground">{label}</span>
      <span className="ml-auto font-medium">{value}</span>
    </div>
  );
}
