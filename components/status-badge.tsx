'use client';

import { Clock, CheckCircle2, UserCheck } from 'lucide-react';
import type { LeadStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

const STATUS_STYLES: Record<LeadStatus, string> = {
  Pending:
    'bg-warning/15 text-warning border-warning/30',
  Confirmed:
    'bg-info/15 text-info border-info/30',
  Attended:
    'bg-success/15 text-success border-success/30',
};

const STATUS_DOT: Record<LeadStatus, string> = {
  Pending: 'bg-warning',
  Confirmed: 'bg-info',
  Attended: 'bg-success',
};

const STATUS_ICON: Record<LeadStatus, typeof Clock> = {
  Pending: Clock,
  Confirmed: UserCheck,
  Attended: CheckCircle2,
};

export function StatusBadge({
  status,
  className,
  showIcon = true,
}: {
  status: LeadStatus;
  className?: string;
  showIcon?: boolean;
}) {
  const Icon = STATUS_ICON[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
        STATUS_STYLES[status],
        status === 'Pending' && 'animate-badge-pulse',
        className
      )}
    >
      {showIcon ? (
        <Icon className="h-3 w-3" />
      ) : (
        <span className={cn('h-1.5 w-1.5 rounded-full', STATUS_DOT[status])} />
      )}
      {status}
    </span>
  );
}
