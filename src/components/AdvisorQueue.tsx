import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  Search,
  Send,
  X,
} from 'lucide-react';
import { ActiveSession, RiskSummaryMetrics, Ticket, TicketStatus } from '../types';
import { calculateTicketRiskPoints } from '../lib/riskEngine';
import { formatRelativeTime, formatTimestamp } from '../lib/storage';
import { RiskTierLabel, TicketStatusLabel } from './StatusText';

type QueueFilter = 'all' | 'needs_action' | TicketStatus;

const QUICK_REPLIES = [
  {
    label: 'Office Hours',
    text: 'I have reviewed your request. Please stop by my office hours tomorrow between 14:00 and 16:00, or reply here with a time that works for a 15-minute call.',
  },
  {
    label: 'Request Docs',
    text: 'To process this override with the registrar, please reply with the supporting reference number or faculty approval note.',
  },
  {
    label: 'Action Completed',
    text: 'Your academic record has been updated and the hold has been cleared with the department office. Please verify on your student portal and reply here if anything still looks incorrect.',
  },
];

interface AdvisorQueueProps {
  session: ActiveSession;
  tickets: Ticket[];
  riskSummary: RiskSummaryMetrics;
  selectedTicketId: string | null;
  onSelectTicket: (ticketId: string | null) => void;
  studentFilterRollNo: string | null;
  onClearStudentFilter: () => void;
  onAdvisorRespond: (ticketId: string, replyText: string, markResolved: boolean) => void;
}

export function AdvisorQueue({
  session,
  tickets,
  riskSummary,
  selectedTicketId,
  onSelectTicket,
  studentFilterRollNo,
  onClearStudentFilter,
  onAdvisorRespond,
}: AdvisorQueueProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<QueueFilter>('all');
  const [replyText, setReplyText] = useState('');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (studentFilterRollNo) {
      setSearchQuery(studentFilterRollNo);
      setStatusFilter('all');
    }
  }, [studentFilterRollNo]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((ticket) => {
      if (statusFilter === 'needs_action') {
        if (ticket.status !== 'open' && ticket.status !== 'reopened') return false;
      } else if (statusFilter !== 'all' && ticket.status !== statusFilter) {
        return false;
      }

      if (!q) return true;
      return (
        ticket.id.toLowerCase().includes(q) ||
        ticket.studentName.toLowerCase().includes(q) ||
        ticket.studentRollNo.toLowerCase().includes(q) ||
        ticket.problemLabel.toLowerCase().includes(q) ||
        ticket.courseOrRef.toLowerCase().includes(q)
      );
    });
  }, [tickets, searchQuery, statusFilter]);

  const activeTicket = useMemo(() => {
    if (selectedTicketId) {
      const found = filteredTickets.find((t) => t.id === selectedTicketId);
      if (found) return found;
      const inAll = tickets.find((t) => t.id === selectedTicketId);
      if (inAll && !searchQuery && statusFilter === 'all') return inAll;
    }
    return filteredTickets[0] ?? null;
  }, [selectedTicketId, filteredTickets, tickets, searchQuery, statusFilter]);

  useEffect(() => {
    setActionFeedback(null);
  }, [activeTicket?.id]);

  const studentRiskProfile = useMemo(() => {
    if (!activeTicket) return null;
    return (
      riskSummary.studentProfiles.find(
        (s) => s.rollNo.toUpperCase() === activeTicket.studentRollNo.toUpperCase()
      ) ?? null
    );
  }, [activeTicket, riskSummary.studentProfiles]);

  const needsActionCount = useMemo(
    () => tickets.filter((t) => t.status === 'open' || t.status === 'reopened').length,
    [tickets]
  );

  const handleSendReply = (markResolved: boolean) => {
    if (!activeTicket) return;
    if (!markResolved && !replyText.trim()) return;

    onAdvisorRespond(activeTicket.id, replyText, markResolved);
    setReplyText('');
    setActionFeedback(
      markResolved
        ? `Marked ${activeTicket.id} as resolved. The student's thread and Risk Summary have been updated.`
        : `Reply sent to ${activeTicket.studentName}. Their thread is updated immediately.`
    );
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col">
      {/* Top Filter & Search Strip */}
      <div className="px-6 py-3.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (studentFilterRollNo) onClearStudentFilter();
              }}
              placeholder="Search roll no., student, ticket ID, or issue..."
              aria-label="Search tickets"
              className="w-full h-9 pl-9 pr-8 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  onClearStudentFilter();
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(
              [
                { key: 'all', label: `All (${tickets.length})` },
                { key: 'needs_action', label: `Needs Action (${needsActionCount})` },
                {
                  key: 'reopened',
                  label: `Reopened (${riskSummary.reopenedTickets})`,
                },
                {
                  key: 'in_progress',
                  label: `In Progress (${riskSummary.inProgressTickets})`,
                },
                {
                  key: 'resolved',
                  label: `Resolved (${riskSummary.resolvedTickets})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  statusFilter === tab.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split Queue + Thread Panel */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
        {/* Left Live Queue List */}
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white overflow-y-auto divide-y divide-slate-200">
          {filteredTickets.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">No tickets in this view</p>
              <p className="text-xs text-slate-500">
                New tickets submitted by students appear here automatically.
              </p>
            </div>
          ) : (
            filteredTickets.map((ticket) => {
              const isSelected = activeTicket?.id === ticket.id;
              const ticketRisk = calculateTicketRiskPoints(ticket);
              const lastMsg = ticket.messages[ticket.messages.length - 1];

              return (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => onSelectTicket(ticket.id)}
                  className={`w-full text-left p-4 transition-colors ${
                    isSelected ? 'bg-blue-50/75' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-xs font-medium text-slate-600 shrink-0">
                        {ticket.id}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-mono text-xs text-slate-500 truncate">
                        {ticket.studentRollNo}
                      </span>
                    </div>
                    <TicketStatusLabel status={ticket.status} />
                  </div>

                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {ticket.studentName}
                  </p>
                  <p className="text-xs font-medium text-slate-700 truncate mt-0.5">
                    {ticket.problemLabel}
                  </p>

                  {lastMsg && (
                    <p className="mt-1.5 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {lastMsg.text}
                    </p>
                  )}

                  <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex items-center gap-2 min-w-0">
                      {ticket.urgency === 'urgent' && (
                        <>
                          <span className="font-semibold text-red-700 shrink-0">Urgent</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span className="font-mono tabular-nums text-slate-700 shrink-0">
                        Risk +{ticketRisk}
                      </span>
                    </div>
                    <span className="tabular-nums shrink-0">
                      {formatRelativeTime(ticket.updatedAt)}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </aside>

        {/* Right Advisor Thread & Resolution Workspace */}
        <section className="lg:col-span-8 flex flex-col min-h-0 bg-slate-50">
          {activeTicket ? (
            <>
              {/* Ticket & Student Risk Header */}
              <div className="px-6 py-4 bg-white border-b border-slate-200 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-display text-lg font-semibold text-slate-900">
                        {activeTicket.problemLabel}
                      </h2>
                      <TicketStatusLabel status={activeTicket.status} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
                      <span className="font-semibold text-slate-900">
                        {activeTicket.studentName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-700">
                        {activeTicket.studentRollNo}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-600">{activeTicket.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeTicket.courseOrRef}</span>
                      {activeTicket.urgency === 'urgent' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-red-700">Urgent Priority</span>
                        </>
                      )}
                    </div>
                  </div>

                  {studentRiskProfile && (
                    <div className="text-left sm:text-right shrink-0">
                      <div className="flex sm:justify-end items-center gap-2">
                        <span className="text-xs text-slate-500">Student Risk Score</span>
                        <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {studentRiskProfile.riskScore}/100
                        </span>
                      </div>
                      <div className="mt-0.5 flex sm:justify-end items-center gap-2">
                        <RiskTierLabel tier={studentRiskProfile.riskTier} />
                        <span aria-hidden="true" className="text-slate-300 text-xs">
                          ·
                        </span>
                        <span className="text-xs text-slate-500 tabular-nums">
                          Ticket weight +{calculateTicketRiskPoints(activeTicket)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {activeTicket.status === 'reopened' && (
                  <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-xs font-medium text-red-700">
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Student replied back after resolution ({activeTicket.reopenCount}× reopened). Prioritized for follow-up.
                    </span>
                  </div>
                )}
              </div>

              {actionFeedback && (
                <div className="px-6 py-2.5 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between gap-4 text-xs text-emerald-900">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                    <span>{actionFeedback}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActionFeedback(null)}
                    className="font-medium text-emerald-800 hover:text-emerald-950 whitespace-nowrap"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Conversation Thread */}
              <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
                {activeTicket.messages.map((msg) => {
                  const isAdvisor = msg.senderRole === 'advisor';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isAdvisor ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-2xl w-full sm:w-auto rounded-xl px-4 py-3.5 border ${
                          isAdvisor
                            ? 'bg-blue-50/70 border-blue-200 text-slate-900'
                            : 'bg-white border-slate-200 text-slate-900'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-4 mb-1.5 text-xs">
                          <span className="font-semibold text-slate-900">
                            {isAdvisor
                              ? `${msg.senderName} · Advisor`
                              : `${msg.senderName} · Student`}
                          </span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {msg.senderId} · {formatTimestamp(msg.timestamp)}
                          </span>
                        </div>
                        <p className="text-sm leading-relaxed text-slate-800 whitespace-pre-wrap">
                          {msg.text}
                        </p>
                        {msg.action === 'resolved' && (
                          <p className="mt-2 pt-2 border-t border-blue-200/80 text-xs font-medium text-emerald-700">
                            Marked ticket as resolved
                          </p>
                        )}
                        {msg.action === 'reopened' && (
                          <p className="mt-2 pt-2 border-t border-slate-200 text-xs font-medium text-red-700">
                            Student reopened this resolved thread
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Advisor Reply & Resolve Composer */}
              <div className="bg-white border-t border-slate-200 px-6 py-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">
                    Responding as{' '}
                    <span className="font-medium text-slate-800">{session.name}</span>{' '}
                    (<span className="font-mono text-slate-600">{session.id}</span>)
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-400">Insert note:</span>
                    {QUICK_REPLIES.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => setReplyText(tpl.text)}
                        className="text-xs font-medium text-blue-700 hover:text-blue-900 hover:underline whitespace-nowrap"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Type your response to the student... Sending updates their thread immediately."
                  className="w-full p-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors resize-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    {activeTicket.status === 'resolved'
                      ? 'Ticket is currently resolved. Sending a reply moves it to In Progress.'
                      : 'Resolving reduces this ticket’s risk weight to 15% in Risk Summary.'}
                  </span>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      disabled={!replyText.trim()}
                      onClick={() => handleSendReply(false)}
                      className="h-10 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Send Reply</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSendReply(true)}
                      className="h-10 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {replyText.trim() ? 'Reply & Mark Resolved' : 'Mark as Resolved'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
              Select a ticket from the live queue to review details and reply.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
