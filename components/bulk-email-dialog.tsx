'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Mail, Send, Loader2, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase-client';
import { makeQrDataUrl } from '@/lib/qr-data-url';
import { getTicketUrl } from '@/lib/ticket';
import { cn } from '@/lib/utils';
import type { Lead } from '@/lib/types';

interface BulkEmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedLeads: Lead[];
  onSent: () => void;
  onTicketSent: (leadId: string) => void;
}

interface EmailPreset {
  id: string;
  label: string;
  subject: string;
  body: string;
}

const PRESETS: EmailPreset[] = [
  {
    id: 'confirmation',
    label: 'Registration Confirmation',
    subject: 'Your registration is confirmed',
    body: 'Hi {{name}},\n\nThank you for registering for LeadFlow Summit 2026. Your registration is now confirmed. Your QR ticket is below — save it to your phone and bring it to check-in.\n\nSee you there!\n\n— The LeadFlow Team',
  },
  {
    id: 'ticket',
    label: 'QR Ticket Delivery',
    subject: 'Your check-in QR ticket is ready',
    body: 'Hi {{name}},\n\nYour QR ticket for LeadFlow Summit 2026 is below. Scan it at the door for a fast check-in.\n\n— The LeadFlow Team',
  },
  {
    id: 'reminder',
    label: 'Event Reminder',
    subject: 'Reminder: LeadFlow Summit 2026 is coming up',
    body: 'Hi {{name}},\n\nQuick reminder that LeadFlow Summit 2026 is approaching. Your QR ticket is below — bring it with you for express check-in.\n\nSee you soon!\n\n— The LeadFlow Team',
  },
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function bodyToHtml(body: string, lead: Lead): string {
  return escapeHtml(body)
    .replace(/{{name}}/g, escapeHtml(lead.name))
    .replace(/{{company}}/g, escapeHtml(lead.company))
    .replace(/{{email}}/g, escapeHtml(lead.email))
    .replace(/\n/g, '<br/>');
}

const SEND_CONCURRENCY = 5;

export function BulkEmailDialog({
  open,
  onOpenChange,
  selectedLeads,
  onSent,
  onTicketSent,
}: BulkEmailDialogProps) {
  const [subject, setSubject] = useState('Your event registration update');
  const [body, setBody] = useState(
    'Hi {{name}},\n\nYour QR ticket for LeadFlow Summit 2026 is below. Scan it at the door for a fast check-in.\n\n— The LeadFlow Team'
  );
  const [sending, setSending] = useState(false);
  const [activePreset, setActivePreset] = useState<string | null>(null);

  const applyPreset = (preset: EmailPreset) => {
    setSubject(preset.subject);
    setBody(preset.body);
    setActivePreset(preset.id);
  };

  const handleSend = async () => {
    if (!subject.trim()) {
      toast.error('Please enter a subject line');
      return;
    }
    if (selectedLeads.length === 0) return;

    setSending(true);
    let successCount = 0;
    let failCount = 0;

    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;

    const sendOne = async (lead: Lead): Promise<boolean> => {
      try {
        const html = bodyToHtml(body, lead);
        const ticketUrl = getTicketUrl(lead);
        const qrDataUrl = makeQrDataUrl(ticketUrl, 240);

        const { data: inserted } = await supabase
          .from('communications')
          .insert({
            lead_id: lead.id,
            lead_name: lead.name,
            subject: subject.trim(),
            status: 'Sending',
            sent_at: new Date().toISOString(),
          })
          .select()
          .single();

        const response = await fetch(
          `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/send-email`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${
                accessToken ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
              }`,
              apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            },
            body: JSON.stringify({
              to: lead.email,
              subject: subject.trim(),
              html,
              leadId: lead.id,
              leadName: lead.name,
              ticketUrl,
              qrDataUrl,
              communicationId: inserted?.id,
            }),
          }
        );

        if (response.ok) {
          if (inserted) {
            await supabase
              .from('communications')
              .update({ status: 'Delivered' })
              .eq('id', inserted.id);
          }
          onTicketSent(lead.id);
          return true;
        }

        if (inserted) {
          await supabase
            .from('communications')
            .update({ status: 'Failed' })
            .eq('id', inserted.id);
        }
        return false;
      } catch {
        return false;
      }
    };

    for (let i = 0; i < selectedLeads.length; i += SEND_CONCURRENCY) {
      const batch = selectedLeads.slice(i, i + SEND_CONCURRENCY);
      const outcomes = await Promise.all(batch.map(sendOne));
      successCount += outcomes.filter(Boolean).length;
      failCount += outcomes.length - outcomes.filter(Boolean).length;
    }

    setSending(false);
    onSent();
    onOpenChange(false);

    if (failCount === 0) {
      toast.success(`Sent ${successCount} ticket email${successCount === 1 ? '' : 's'}`);
    } else {
      toast.error(`${successCount} sent, ${failCount} failed`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Bulk email dispatch
          </DialogTitle>
          <DialogDescription>
            Send a personalized email with an embedded QR ticket to{' '}
            {selectedLeads.length} selected{' '}
            {selectedLeads.length === 1 ? 'lead' : 'leads'}. Use{' '}
            <code className="rounded bg-muted px-1 text-xs">{'{{name}}'}</code>{' '}
            for personalization.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="flex items-center gap-1.5 text-xs">
              <FileText className="h-3.5 w-3.5" />
              Quick templates
            </Label>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => applyPreset(preset)}
                  className={cn(
                    'rounded-full border px-3 py-2 text-xs font-medium transition-colors sm:py-1',
                    activePreset === preset.id
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background hover:bg-accent'
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bulk-subject">Subject</Label>
            <Input
              id="bulk-subject"
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setActivePreset(null);
              }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="bulk-body">Message body</Label>
            <Textarea
              id="bulk-body"
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                setActivePreset(null);
              }}
              rows={5}
            />
          </div>

          <div className="rounded-lg border border-info/30 bg-info/5 p-3 text-xs text-muted-foreground">
            Each email includes a scannable QR code and a direct “View ticket”
            link. The QR contains only an opaque ticket ID.
          </div>

          <div className="rounded-lg border border-border/60 bg-muted/30 p-3">
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              Recipients ({selectedLeads.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {selectedLeads.slice(0, 8).map((l) => (
                <span
                  key={l.id}
                  className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground"
                >
                  {l.name}
                </span>
              ))}
              {selectedLeads.length > 8 && (
                <span className="rounded-full bg-secondary px-1.5 py-0.5 text-xs text-muted-foreground">
                  +{selectedLeads.length - 8} more
                </span>
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            className="h-10"
            onClick={() => onOpenChange(false)}
            disabled={sending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="h-10"
            onClick={() => void handleSend()}
            disabled={selectedLeads.length === 0 || sending}
          >
            {sending ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Send className="mr-1.5 h-4 w-4" />
            )}
            {sending
              ? 'Sending...'
              : `Send to ${selectedLeads.length} ${
                  selectedLeads.length === 1 ? 'lead' : 'leads'
                }`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
