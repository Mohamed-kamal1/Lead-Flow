'use client';

import { useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, Ticket, Copy, Printer, BadgeCheck, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { getTicketUrl } from '@/lib/ticket';
import type { Lead } from '@/lib/types';

interface QrTicketDialogProps {
  lead: Lead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGenerated: (leadId: string) => void;
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function QrTicketDialog({
  lead,
  open,
  onOpenChange,
  onGenerated,
}: QrTicketDialogProps) {
  const canvasRef = useRef<HTMLDivElement>(null);

  if (!lead) return null;

  const payload = getTicketUrl(lead);

  const handleDownload = () => {
    const canvas = canvasRef.current?.querySelector('canvas');
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = url;
    link.download = `qr-ticket-${lead.id}.png`;
    link.click();
    onGenerated(lead.id);
    toast.success('QR ticket downloaded as PNG');
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(payload);
    toast.success('Ticket link copied to clipboard');
  };

  const handlePrint = () => {
    onGenerated(lead.id);
    window.print();
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Ticket className="h-5 w-5" />
              QR Ticket
            </DialogTitle>
            <DialogDescription>
              A unique check-in link encoded as a QR code for {lead.name}.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col items-center gap-5 py-2">
            <div className="relative rounded-2xl border-2 border-dashed border-border/70 bg-card p-6">
              <div ref={canvasRef} className="rounded-xl bg-white p-3 shadow-sm">
                <QRCodeCanvas
                  value={payload}
                  size={200}
                  level="M"
                  includeMargin={false}
                  fgColor="#0f172a"
                  bgColor="#ffffff"
                />
              </div>
              <div className="absolute -right-2 -top-2 rounded-full bg-foreground px-2.5 py-1 text-xs font-semibold text-background shadow">
                {lead.id.slice(0, 8)}
              </div>
            </div>

            <div className="w-full space-y-3">
              <div className="rounded-lg border border-border/60 bg-muted/30 p-3">
                <p className="text-xs font-medium text-muted-foreground">Recipient</p>
                <p className="text-sm font-medium">{lead.name}</p>
                <p className="text-sm text-muted-foreground">{lead.email}</p>
                <p className="mt-1 text-sm text-muted-foreground">{lead.company}</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/30 p-3">
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  Encoded payload
                </p>
                <p className="break-all text-xs text-muted-foreground">{payload}</p>
              </div>
            </div>

            <div className="grid w-full grid-cols-2 gap-2">
              <Button variant="outline" className="h-10" onClick={handleCopy}>
                <Copy className="mr-1.5 h-4 w-4" />
                Copy link
              </Button>
              <Button variant="outline" className="h-10" onClick={handlePrint}>
                <Printer className="mr-1.5 h-4 w-4" />
                Print badge
              </Button>
              <Button className="col-span-2 h-10" onClick={handleDownload}>
                <Download className="mr-1.5 h-4 w-4" />
                Download PNG
              </Button>
              <a
                href={payload}
                target="_blank"
                rel="noreferrer"
                className="col-span-2 inline-flex h-10 items-center justify-center rounded-md text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
              >
                <ExternalLink className="mr-1.5 h-4 w-4" />
                Open attendee ticket page
              </a>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Print-only badge layout */}
      <div className="print-badge">
        <div className="badge-card">
          <div className="badge-header">
            <div className="badge-logo">
              <BadgeCheck className="badge-logo-icon" />
            </div>
            <span className="badge-event">LEADFLOW SUMMIT 2026</span>
          </div>
          <div className="badge-qr">
            <QRCodeCanvas
              value={payload}
              size={180}
              level="M"
              fgColor="#0f172a"
              bgColor="#ffffff"
            />
          </div>
          <div className="badge-info">
            <div className="badge-avatar">{initials(lead.name)}</div>
            <p className="badge-name">{lead.name}</p>
            <p className="badge-company">{lead.company}</p>
            <p className="badge-id">ID: {lead.id.slice(0, 12)}</p>
          </div>
        </div>
      </div>
    </>
  );
}
