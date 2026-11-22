'use client';

import type { LucideIcon } from 'lucide-react';
import { Users, QrCode, Send, TrendingUp } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  accentClass: string;
  iconBgClass: string;
  barClass: string;
  sparkData?: number[];
  sparkColor?: string;
  delay?: number;
}

function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const width = 80;
  const height = 24;
  const step = width / (data.length - 1);
  const points = data
    .map((v, i) => `${i * step},${height - ((v - min) / range) * height}`)
    .join(' ');
  return (
    <svg width={width} height={height} className="opacity-60">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  accentClass,
  iconBgClass,
  barClass,
  sparkData,
  sparkColor,
  delay = 0,
}: StatCardProps) {
  return (
    <Card
      className="group relative overflow-hidden border-border/60 shadow-sm transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 animate-fade-in-up"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className={cn('absolute inset-x-0 top-0 h-1 transition-opacity duration-300 group-hover:opacity-80', barClass)} />
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <p className="truncate text-xs font-medium text-muted-foreground sm:text-sm">
              {label}
            </p>
            <p className="text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
              {value}
            </p>
            {sublabel && (
              <p className="truncate text-[11px] text-muted-foreground sm:text-xs">
                {sublabel}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <div
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 sm:h-11 sm:w-11',
                iconBgClass
              )}
            >
              <Icon className={cn('h-4 w-4 sm:h-5 sm:w-5', accentClass)} />
            </div>
            {sparkData && sparkColor && (
              <div className="hidden sm:block">
                <Sparkline data={sparkData} color={sparkColor} />
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export interface DashboardStats {
  total: number;
  qrCodes: number;
  emailsSent: number;
  conversion: number;
  confirmed: number;
  attended: number;
}

interface StatsOverviewProps {
  stats: DashboardStats;
  sparkData?: {
    total?: number[];
    qrCodes?: number[];
    emailsSent?: number[];
    conversion?: number[];
  };
}

export function StatsOverview({ stats, sparkData }: StatsOverviewProps) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <StatCard
        label="Total Leads"
        value={stats.total}
        sublabel={`${stats.confirmed} confirmed`}
        icon={Users}
        accentClass="text-foreground"
        iconBgClass="bg-foreground/10"
        barClass="bg-foreground"
        sparkData={sparkData?.total}
        sparkColor="hsl(var(--foreground))"
        delay={0}
      />
      <StatCard
        label="QR Codes Generated"
        value={stats.qrCodes}
        sublabel={`${stats.total - stats.qrCodes} pending`}
        icon={QrCode}
        accentClass="text-info"
        iconBgClass="bg-info/10"
        barClass="bg-info"
        sparkData={sparkData?.qrCodes}
        sparkColor="hsl(var(--info))"
        delay={60}
      />
      <StatCard
        label="Emails Sent"
        value={stats.emailsSent}
        sublabel="Delivered"
        icon={Send}
        accentClass="text-warning"
        iconBgClass="bg-warning/10"
        barClass="bg-warning"
        sparkData={sparkData?.emailsSent}
        sparkColor="hsl(var(--warning))"
        delay={120}
      />
      <StatCard
        label="Attendance Rate"
        value={`${stats.conversion}%`}
        sublabel={`${stats.attended} attended`}
        icon={TrendingUp}
        accentClass="text-success"
        iconBgClass="bg-success/10"
        barClass="bg-success"
        sparkData={sparkData?.conversion}
        sparkColor="hsl(var(--success))"
        delay={180}
      />
    </div>
  );
}
