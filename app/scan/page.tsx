'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  ScanLine,
  CheckCircle2,
  XCircle,
  Loader2,
  Camera,
  ArrowLeft,
  Building2,
  Mail,
  Calendar,
  Users,
  Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { StatusBadge } from '@/components/status-badge';
import { supabase } from '@/lib/supabase-client';
import type { Lead } from '@/lib/types';
import Link from 'next/link';

type Html5QrcodeType = InstanceType<typeof import('html5-qrcode').Html5Qrcode>;

interface ScanResult {
  status: 'idle' | 'scanning' | 'success' | 'error';
  lead?: Lead;
  message?: string;
}

interface RecentScan {
  id: string;
  name: string;
  company: string;
  time: string;
  alreadyCheckedIn: boolean;
}

function playBeep(success: boolean) {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = success ? 880 : 220;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      ctx.currentTime + (success ? 0.15 : 0.3)
    );
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.15 : 0.3));
    if (navigator.vibrate) navigator.vibrate(success ? 100 : 200);
  } catch {
    // audio not available
  }
}

export default function ScanPage() {
  const scannerRef = useRef<Html5QrcodeType | null>(null);
  const [result, setResult] = useState<ScanResult>({ status: 'idle' });
  const [cameraStarted, setCameraStarted] = useState(false);
  const [recentScans, setRecentScans] = useState<RecentScan[]>([]);
  const [checkedInToday, setCheckedInToday] = useState(0);
  const containerId = 'qr-reader';

  const fetchCheckedInCount = useCallback(async () => {
    const { count } = await supabase
      .from('leads')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'Attended');
    setCheckedInToday(count ?? 0);
  }, []);

  useEffect(() => {
    fetchCheckedInCount();
  }, [fetchCheckedInCount]);

  const handleScanSuccess = useCallback(
    async (decodedText: string) => {
      try {
        const url = new URL(decodedText);
        const leadId = url.searchParams.get('id');
        if (!leadId) {
          setResult({
            status: 'error',
            message: 'Invalid QR code: no lead ID found',
          });
          playBeep(false);
          return;
        }

        const { data: lead, error } = await supabase
          .from('leads')
          .select('*')
          .eq('id', leadId)
          .maybeSingle();

        if (error || !lead) {
          setResult({ status: 'error', message: 'Lead not found in database' });
          playBeep(false);
          return;
        }

        const typedLead = lead as Lead;

        if (typedLead.status === 'Attended') {
          setResult({
            status: 'success',
            lead: typedLead,
            message: 'Already checked in',
          });
          playBeep(true);
          setRecentScans((prev) => [
            {
              id: typedLead.id,
              name: typedLead.name,
              company: typedLead.company,
              time: new Date().toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
              }),
              alreadyCheckedIn: true,
            },
            ...prev.slice(0, 9),
          ]);
          return;
        }

        const { error: updateError } = await supabase
          .from('leads')
          .update({ status: 'Attended' })
          .eq('id', leadId);

        if (updateError) {
          setResult({ status: 'error', message: 'Failed to update status' });
          playBeep(false);
          return;
        }

        setResult({
          status: 'success',
          lead: { ...typedLead, status: 'Attended' },
          message: 'Checked in successfully',
        });
        playBeep(true);
        setCheckedInToday((prev) => prev + 1);
        setRecentScans((prev) => [
          {
            id: typedLead.id,
            name: typedLead.name,
            company: typedLead.company,
            time: new Date().toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
            }),
            alreadyCheckedIn: false,
          },
          ...prev.slice(0, 9),
        ]);
      } catch {
        setResult({ status: 'error', message: 'Invalid QR code format' });
        playBeep(false);
      }
    },
    []
  );

  const startCamera = useCallback(async () => {
    setResult({ status: 'scanning' });
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const scanner = new Html5Qrcode(containerId);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => {
          scanner.stop();
          handleScanSuccess(decodedText);
        },
        () => {}
      );
      setCameraStarted(true);
    } catch (err) {
      setResult({
        status: 'error',
        message: `Camera access failed: ${(err as Error).message}`,
      });
    }
  }, [handleScanSuccess]);

  const stopCamera = useCallback(async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        await scannerRef.current.clear();
      } catch {
        // ignore
      }
      scannerRef.current = null;
    }
    setCameraStarted(false);
  }, []);

  const handleRescan = useCallback(async () => {
    await stopCamera();
    setResult({ status: 'idle' });
    setTimeout(() => startCamera(), 100);
  }, [stopCamera, startCamera]);

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().then(() => scannerRef.current?.clear()).catch(() => {});
      }
    };
  }, []);

  return (
    <div className="relative min-h-screen bg-background">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-96 w-[600px] -translate-x-1/2 rounded-full bg-info/5 blur-3xl" />
      </div>

      <header className="sticky top-0 z-40 border-b border-border/40 glass">
        <div className="mx-auto flex h-16 max-w-2xl items-center gap-3 px-4">
          <Link href="/">
            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-base font-semibold leading-none tracking-tight">
              Check-In Scanner
            </h1>
            <p className="text-xs text-muted-foreground">
              Scan QR tickets to check in attendees
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-6 px-4 py-6">
        {/* Stats bar */}
        <div className="grid grid-cols-2 gap-4">
          <Card className="border-border/60 shadow-sm transition-all duration-300 hover:shadow-md hover:-translate-y-0.5">
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/10">
                <CheckCircle2 className="h-5 w-5 text-success" />
              </div>
              <div>
                <p className="text-2xl font-semibold tabular-nums">
                  {checkedInToday}
                </p>
                <p className="text-xs text-muted-foreground">Checked in</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border/60 shadow-sm transition-all duration-300 hover:shadow-md hover:-translate-y-0.5">
            <CardContent className="flex items-center gap-3 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-info/10">
                <Users className="h-5 w-5 text-info" />
              </div>
              <div>
                <p className="text-2xl font-semibold tabular-nums">
                  {recentScans.length}
                </p>
                <p className="text-xs text-muted-foreground">This session</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {result.status === 'idle' && (
          <Card className="border-border/60 shadow-sm animate-scale-in">
            <CardContent className="flex flex-col items-center gap-6 p-8 text-center">
              <div className="relative">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-info/10">
                  <ScanLine className="h-10 w-10 text-info" />
                </div>
                <div className="absolute inset-0 rounded-full border-2 border-info/20 pulse-ring" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-semibold">Ready to scan</h2>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Tap the button below to activate your device camera. Point it
                  at a printed QR ticket to instantly check in a lead.
                </p>
              </div>
              <Button size="lg" onClick={startCamera} className="w-full max-w-xs">
                <Camera className="mr-2 h-5 w-5" />
                Start scanning
              </Button>
            </CardContent>
          </Card>
        )}

        {(result.status === 'scanning' ||
          cameraStarted) &&
          result.status !== 'success' &&
          result.status !== 'error' && (
            <Card className="border-border/60 shadow-sm">
              <CardContent className="flex flex-col items-center gap-4 p-6">
                <div className="w-full overflow-hidden rounded-xl">
                  <div id={containerId} className="w-full" />
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Scanning for QR codes...
                </div>
                <Button variant="outline" onClick={stopCamera}>
                  Cancel
                </Button>
              </CardContent>
            </Card>
          )}

        {result.status === 'success' && result.lead && (
          <Card className="border-success/40 shadow-sm animate-scale-in">
            <CardContent className="p-6">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success/15">
                  <CheckCircle2 className="h-6 w-6 text-success" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-success">
                    {result.message}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Lead status updated to Attended
                  </p>
                </div>
              </div>

              <div className="space-y-3 rounded-lg border border-border/60 bg-muted/30 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-foreground text-sm font-semibold text-background">
                    {result.lead.name
                      .split(' ')
                      .map((p) => p[0])
                      .slice(0, 2)
                      .join('')}
                  </div>
                  <div>
                    <p className="font-medium">{result.lead.name}</p>
                    <StatusBadge status={result.lead.status} />
                  </div>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Mail className="h-4 w-4" />
                    {result.lead.email}
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Building2 className="h-4 w-4" />
                    {result.lead.company}
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    {new Date(result.lead.created_at).toLocaleDateString(
                      'en-US',
                      { month: 'short', day: 'numeric', year: 'numeric' }
                    )}
                  </div>
                </div>
              </div>

              <Button className="mt-4 w-full" onClick={handleRescan}>
                <ScanLine className="mr-2 h-4 w-4" />
                Scan next ticket
              </Button>
            </CardContent>
          </Card>
        )}

        {result.status === 'error' && (
          <Card className="border-destructive/40 shadow-sm animate-scale-in">
            <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/15">
                <XCircle className="h-6 w-6 text-destructive" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-destructive">
                  Scan failed
                </h2>
                <p className="text-sm text-muted-foreground">{result.message}</p>
              </div>
              <Button onClick={handleRescan}>
                <ScanLine className="mr-2 h-4 w-4" />
                Try again
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Recent scans */}
        {recentScans.length > 0 && (
          <Card className="border-border/60 shadow-sm">
            <CardContent className="p-4">
              <div className="mb-3 flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <p className="text-sm font-medium">Recent Scans</p>
              </div>
              <div className="space-y-1">
                {recentScans.map((scan) => (
                  <div
                    key={scan.id + scan.time}
                    className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/40 animate-slide-in-right"
                  >
                    <div
                      className={
                        scan.alreadyCheckedIn
                          ? 'flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-warning/15'
                          : 'flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-success/15'
                      }
                    >
                      {scan.alreadyCheckedIn ? (
                        <Clock className="h-3.5 w-3.5 text-warning" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{scan.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {scan.company}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {scan.time}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
