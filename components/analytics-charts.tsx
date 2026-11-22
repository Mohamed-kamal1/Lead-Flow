'use client';

import { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LabelList,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TrendingUp, Filter, BarChart3, Building2, Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Lead } from '@/lib/types';

const COMPANY_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--muted-foreground)',
];

interface AnalyticsChartsProps {
  leads: Lead[];
}

export function AnalyticsCharts({ leads }: AnalyticsChartsProps) {
  const [timeRange, setTimeRange] = useState<'all' | '7d'>('all');

  const leadsOverTime = useMemo(() => {
    const map = new Map<string, { date: string; count: number; cumulative: number }>();
    let cumulative = 0;
    const sorted = [...leads].sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    for (const lead of sorted) {
      const d = new Date(lead.created_at);
      const key = `${d.getMonth() + 1}/${d.getDate()}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { date: key, count: 1, cumulative: 0 });
      }
    }
    const entries = Array.from(map.values());
    for (const entry of entries) {
      cumulative += entry.count;
      entry.cumulative = cumulative;
    }
    if (timeRange === '7d') {
      return entries.slice(-7);
    }
    return entries;
  }, [leads, timeRange]);

  const statusFunnel = useMemo(() => {
    const pending = leads.filter((l) => l.status === 'Pending').length;
    const confirmed = leads.filter((l) => l.status === 'Confirmed').length;
    const attended = leads.filter((l) => l.status === 'Attended').length;
    const total = leads.length || 1;
    return [
      { stage: 'Pending', count: pending, fill: 'var(--warning)', pct: Math.round((pending / total) * 100) },
      { stage: 'Confirmed', count: confirmed, fill: 'var(--info)', pct: Math.round((confirmed / total) * 100) },
      { stage: 'Attended', count: attended, fill: 'var(--success)', pct: Math.round((attended / total) * 100) },
    ];
  }, [leads]);

  const companyDist = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of leads) {
      map.set(l.company, (map.get(l.company) ?? 0) + 1);
    }
    const sorted = Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
    const top5 = sorted.slice(0, 5);
    const rest = sorted.slice(5);
    if (rest.length > 0) {
      top5.push({ name: 'Other', value: rest.reduce((s, r) => s + r.value, 0) });
    }
    return top5;
  }, [leads]);

  const newThisWeek = useMemo(() => {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return leads.filter((l) => new Date(l.created_at).getTime() > weekAgo).length;
  }, [leads]);

  const conversionRate = useMemo(() => {
    if (leads.length === 0) return 0;
    return Math.round(
      (leads.filter((l) => l.status === 'Attended').length / leads.length) * 100
    );
  }, [leads]);

  const hasData = leads.length > 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Leads Over Time */}
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="px-4 pb-2 pt-4 sm:px-6 sm:pt-6">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-info/10">
                  <TrendingUp className="h-3.5 w-3.5 text-info" />
                </div>
                Leads Over Time
              </CardTitle>
              <div className="flex items-center gap-1 rounded-full bg-muted/50 p-0.5">
                <Button
                  variant={timeRange === 'all' ? 'secondary' : 'ghost'}
                  size="sm"
                  className="h-8 px-2.5 text-xs"
                  onClick={() => setTimeRange('all')}
                >
                  All
                </Button>
                <Button
                  variant={timeRange === '7d' ? 'secondary' : 'ghost'}
                  size="sm"
                  className="h-8 px-2.5 text-xs"
                  onClick={() => setTimeRange('7d')}
                >
                  7d
                </Button>
              </div>
            </div>
            {hasData && (
              <p className="mt-1 text-xs text-muted-foreground">
                <span className="font-medium text-info">+{newThisWeek}</span> new this week
              </p>
            )}
          </CardHeader>
          <CardContent className="px-3 pb-4 pt-0 sm:px-6 sm:pb-6">
            {hasData && leadsOverTime.length > 0 ? (
              <div className="h-[180px] sm:h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={leadsOverTime} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="leadsGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--info)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--info)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="dailyGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--warning)" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="var(--warning)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--card)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      fontSize: '12px',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                    }}
                    labelStyle={{ color: 'var(--foreground)' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="cumulative"
                    stroke="var(--info)"
                    strokeWidth={2}
                    fill="url(#leadsGradient)"
                    name="Total leads"
                    dot={{ r: 3, fill: 'var(--info)', strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: 'var(--info)', strokeWidth: 2, stroke: 'var(--card)' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    stroke="var(--warning)"
                    strokeWidth={1.5}
                    fill="url(#dailyGradient)"
                    name="New per day"
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-[180px] flex-col items-center justify-center gap-3 text-muted-foreground sm:h-[200px]">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <TrendingUp className="h-6 w-6 text-muted-foreground/40" />
                </div>
                <p className="text-sm">No lead data yet</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Status Funnel */}
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="px-4 pb-2 pt-4 sm:px-6 sm:pt-6">
            <CardTitle className="flex items-center gap-2 text-base">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-success/10">
                <Filter className="h-3.5 w-3.5 text-success" />
              </div>
              Status Funnel
            </CardTitle>
            {hasData && (
              <p className="mt-1 text-xs text-muted-foreground">
                <span className="font-medium text-success">{conversionRate}%</span> overall conversion
              </p>
            )}
          </CardHeader>
          <CardContent className="px-3 pb-4 pt-0 sm:px-6 sm:pb-6">
            {hasData ? (
              <div className="h-[180px] sm:h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusFunnel} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="stage"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--card)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      fontSize: '12px',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                    }}
                    cursor={{ fill: 'var(--muted)', fillOpacity: 0.3 }}
                    formatter={(value: number) => [`${value} leads`, '']}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {statusFunnel.map((entry, idx) => (
                      <Cell key={idx} fill={entry.fill} />
                    ))}
                    <LabelList
                      dataKey="pct"
                      position="top"
                      formatter={(v: number) => `${v}%`}
                      style={{ fontSize: '11px', fill: 'var(--muted-foreground)', fontWeight: 600 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-[180px] flex-col items-center justify-center gap-3 text-muted-foreground sm:h-[200px]">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <BarChart3 className="h-6 w-6 text-muted-foreground/40" />
                </div>
                <p className="text-sm">No lead data yet</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Company Distribution */}
      {hasData && companyDist.length > 0 && (
        <Card className="border-border/60 shadow-sm">
          <CardHeader className="px-4 pb-2 pt-4 sm:px-6 sm:pt-6">
            <CardTitle className="flex items-center gap-2 text-base">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-chart-1/10">
                <Building2 className="h-3.5 w-3.5" style={{ color: 'var(--chart-1)' }} />
              </div>
              Company Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="px-3 pb-4 pt-0 sm:px-6 sm:pb-6">
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="h-[168px] w-full sm:h-[180px] sm:max-w-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={companyDist}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={2}
                    stroke="var(--card)"
                    strokeWidth={2}
                  >
                    {companyDist.map((_, idx) => (
                      <Cell key={idx} fill={COMPANY_COLORS[idx % COMPANY_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--card)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      fontSize: '12px',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                {companyDist.map((c, idx) => (
                  <div key={c.name} className="flex items-center gap-2.5">
                    <div
                      className="h-3 w-3 shrink-0 rounded-sm"
                      style={{ backgroundColor: COMPANY_COLORS[idx % COMPANY_COLORS.length] }}
                    />
                    <span className="flex-1 truncate text-sm font-medium">{c.name}</span>
                    <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                      {c.value}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      {Math.round((c.value / leads.length) * 100)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
