'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './supabase-client';
import type {
  BulkDispatch,
  CommunicationLogEntry,
  EmailStatus,
  Lead,
  LeadStatus,
} from './types';

let idCounter = 1000;
const nextId = (prefix: string) => `${prefix}-${++idCounter}`;

export function useLeadStore() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [logs, setLogs] = useState<CommunicationLogEntry[]>([]);
  const [dispatches, setDispatches] = useState<BulkDispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const dispatchesRef = useRef<BulkDispatch[]>([]);
  dispatchesRef.current = dispatches;

  useEffect(() => {
    let mounted = true;

    const loadInitial = async () => {
      const [leadsRes, logsRes] = await Promise.all([
        supabase.from('leads').select('*').order('created_at', { ascending: false }),
        supabase.from('communications').select('*').order('sent_at', { ascending: false }),
      ]);

      if (!mounted) return;

      if (leadsRes.data) setLeads(leadsRes.data as Lead[]);
      if (logsRes.data) setLogs(logsRes.data as CommunicationLogEntry[]);
      setLoading(false);
    };

    loadInitial();

    const leadsChannel = supabase
      .channel('leads-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'leads' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          setLeads((prev) => {
            if (prev.some((l) => l.id === (payload.new as Lead).id)) return prev;
            return [payload.new as Lead, ...prev];
          });
        } else if (payload.eventType === 'UPDATE') {
          setLeads((prev) =>
            prev.map((l) => (l.id === (payload.new as Lead).id ? (payload.new as Lead) : l))
          );
        } else if (payload.eventType === 'DELETE') {
          setLeads((prev) => prev.filter((l) => l.id !== (payload.old as Lead).id));
        }
      })
      .subscribe();

    const commsChannel = supabase
      .channel('comms-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'communications' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          setLogs((prev) => {
            if (prev.some((l) => l.id === (payload.new as CommunicationLogEntry).id)) return prev;
            return [payload.new as CommunicationLogEntry, ...prev];
          });
        } else if (payload.eventType === 'UPDATE') {
          setLogs((prev) =>
            prev.map((l) =>
              l.id === (payload.new as CommunicationLogEntry).id
                ? (payload.new as CommunicationLogEntry)
                : l
            )
          );
        } else if (payload.eventType === 'DELETE') {
          setLogs((prev) => prev.filter((l) => l.id !== (payload.old as CommunicationLogEntry).id));
        }
      })
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(leadsChannel);
      supabase.removeChannel(commsChannel);
    };
  }, []);

  const addLead = useCallback(
    async (data: { name: string; email: string; company: string; status?: LeadStatus }) => {
      const { data: row, error } = await supabase
        .from('leads')
        .insert({
          name: data.name,
          email: data.email,
          company: data.company,
          status: data.status ?? 'Pending',
          qr_generated: false,
        })
        .select()
        .single();
      if (error) throw error;
      return row as Lead;
    },
    []
  );

  const cycleStatus = useCallback(async (leadId: string) => {
    setLeads((prev) => {
      const lead = prev.find((l) => l.id === leadId);
      if (!lead) return prev;
      const next: LeadStatus = {
        Pending: 'Confirmed',
        Confirmed: 'Attended',
        Attended: 'Pending',
      }[lead.status] as LeadStatus;
      supabase.from('leads').update({ status: next }).eq('id', leadId).then();
      return prev.map((l) => (l.id === leadId ? { ...l, status: next } : l));
    });
  }, []);

  const setStatus = useCallback(async (leadId: string, status: LeadStatus) => {
    await supabase.from('leads').update({ status }).eq('id', leadId);
  }, []);

  const markQrGenerated = useCallback(async (leadId: string) => {
    await supabase
      .from('leads')
      .update({ qr_generated: true, qr_generated_at: new Date().toISOString() })
      .eq('id', leadId);
  }, []);

  const updateLead = useCallback(
    async (
      leadId: string,
      patch: Partial<Pick<Lead, 'follow_up_note' | 'follow_up_date' | 'status'>>
    ) => {
      const { error } = await supabase.from('leads').update(patch).eq('id', leadId);
      if (error) throw error;
    },
    []
  );

  const sendBulkEmail = useCallback(
    async (leadIds: string[], subject: string) => {
      if (leadIds.length === 0) return;
      const dispatchId = nextId('dispatch');
      const startedAt = new Date().toISOString();
      const targets = leads.filter((l) => leadIds.includes(l.id));

      const rows = targets.map((t) => ({
        lead_id: t.id,
        lead_name: t.name,
        subject,
        status: 'Queued' as const,
        sent_at: startedAt,
      }));

      const { data: inserted, error } = await supabase
        .from('communications')
        .insert(rows)
        .select();

      if (error || !inserted) return;

      setDispatches((prev) => [
        {
          id: dispatchId,
          subject,
          total: targets.length,
          delivered: 0,
          failed: 0,
          inProgress: true,
          startedAt,
        },
        ...prev,
      ]);

      (inserted as CommunicationLogEntry[]).forEach((log, idx) => {
        const delay = 600 + idx * 500;
        setTimeout(async () => {
          const failed = idx % 7 === 5;
          const status: EmailStatus = failed ? 'Failed' : 'Delivered';
          await supabase.from('communications').update({ status }).eq('id', log.id);

          setDispatches((prev) =>
            prev.map((d) =>
              d.id === dispatchId
                ? {
                    ...d,
                    delivered: failed ? d.delivered : d.delivered + 1,
                    failed: failed ? d.failed + 1 : d.failed,
                    inProgress: d.delivered + d.failed + 1 < d.total,
                  }
                : d
            )
          );
        }, delay);
      });

      return dispatchId;
    },
    [leads]
  );

  const importLeads = useCallback(
    async (rows: { name: string; email: string; company: string; status?: LeadStatus }[]) => {
      if (rows.length === 0) return 0;
      const insertRows = rows.map((r) => ({
        name: r.name,
        email: r.email,
        company: r.company,
        status: r.status ?? 'Pending',
        qr_generated: false,
      }));
      const { data, error } = await supabase.from('leads').insert(insertRows).select();
      if (error) return 0;
      return data?.length ?? 0;
    },
    []
  );

  const deleteLead = useCallback(async (leadId: string) => {
    const { error } = await supabase.from('leads').delete().eq('id', leadId);
    if (error) throw error;
  }, []);

  const stats = useMemo(() => {
    const total = leads.length;
    const qrCodes = leads.filter((l) => l.qr_generated).length;
    const attended = leads.filter((l) => l.status === 'Attended').length;
    const confirmed = leads.filter((l) => l.status === 'Confirmed').length;
    const conversion = total > 0 ? Math.round((attended / total) * 100) : 0;
    const emailsSent = logs.filter((l) => l.status === 'Delivered').length;
    return { total, qrCodes, emailsSent, attended, confirmed, conversion };
  }, [leads, logs]);

    return {
    leads,
    logs,
    dispatches,
    stats,
    loading,
    addLead,
    cycleStatus,
    setStatus,
    markQrGenerated,
    updateLead,
    sendBulkEmail,
    importLeads,
    deleteLead,
  };
}

export type LeadStore = ReturnType<typeof useLeadStore>;
