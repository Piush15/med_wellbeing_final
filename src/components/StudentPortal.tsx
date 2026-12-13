import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CalendarCheck2,
  MessageSquarePlus,
  RotateCcw,
  Send,
} from 'lucide-react';
import { ActiveSession, Ticket, TicketUrgency } from '../types';
import { PROBLEM_CATEGORIES, getCategoryById } from '../lib/riskEngine';
import { formatRelativeTime, formatTimestamp } from '../lib/storage';
import { TicketStatusLabel } from './StatusText';
import { SupportInvitations } from './SupportInvitations';

export type StudentTab = 'report' | 'threads' | 'support';

interface StudentPortalProps {
  session: ActiveSession;
  activeTab: StudentTab;
  onChangeTab: (tab: StudentTab) => void;
  tickets: Ticket[];
  selectedTicketId: string | null;
  onSelectTicket: (ticketId: string | null) => void;
  onCreateTicket: (data: {
    problemCategoryId: string;
    courseOrRef: string;
    urgency: TicketUrgency;
    description: string;
  }) => void;
  onReplyToTicket: (ticketId: string, replyText: string) => void;
}

export function StudentPortal({
  session,
  activeTab,
  onChangeTab,
  tickets,
  selectedTicketId,
  onSelectTicket,
  onCreateTicket,
  onReplyToTicket,
}: StudentPortalProps) {
  // Filter tickets strictly for the logged-in Student Roll No.
  const myTickets = useMemo(
    () =>
      tickets.filter(
        (t) => t.studentRollNo.toUpperCase() === session.id.toUpperCase()
      ),
    [tickets, session.id]
  );

  // Report Problem form state
  const [problemCategoryId, setProblemCategoryId] = useState<string>(
    PROBLEM_CATEGORIES[0].id
  );
  const [courseOrRef, setCourseOrRef] = useState('');
  const [urgency, setUrgency] = useState<TicketUrgency>('standard');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);

  // Threads view state
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'resolved'>('all');
  const [replyText, setReplyText] = useState('');

  const filteredTickets = useMemo(() => {
    if (statusFilter === 'active') {
      return myTickets.filter((t) => t.status !== 'resolved');
    }
    if (statusFilter === 'resolved') {
      return myTickets.filter((t) => t.status === 'resolved');
    }
    return myTickets;
  }, [myTickets, statusFilter]);
  const activeTicket = useMemo(() => {
    if (selectedTicketId) {
      const exact = myTickets.find((t) => t.id === selectedTicketId);
      if (exact) return exact;
    }
    return filteredTickets[0] ?? myTickets[0] ?? null;
  }, [selectedTicketId, myTickets, filteredTickets]);

  useEffect(() => {
    if (activeTab === 'threads' && !selectedTicketId && activeTicket) {
      onSelectTicket(activeTicket.id);
    }
  }, [activeTab, selectedTicketId, activeTicket, onSelectTicket]);

  const selectedCategory = getCategoryById(problemCategoryId);

  if (activeTab === 'support') return <SupportInvitations session={session} />;

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!description.trim() || description.trim().length < 10) {
      setFormError('Please describe your issue in at least a short sentence so your advisor can act on it.');
      return;
    }

    onCreateTicket({
      problemCategoryId,
      courseOrRef,
      urgency,
      description,
    });

    setCourseOrRef('');
    setUrgency('standard');
    setDescription('');
    setSubmitBanner('Your ticket is live in the Advisor Queue and visible in your thread below.');
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    onReplyToTicket(activeTicket.id, replyText);
    setReplyText('');
  };

  if (activeTab === 'report') {
    return (
      <div className="max-w-3xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Report an Academic or Support Problem
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Select a problem category below. Submitting creates a live ticket on the Advisor Queue immediately under{' '}
            <span className="font-medium text-slate-900">{session.name}</span>{' '}
            (<span className="font-mono text-xs text-slate-700">{session.id}</span>).
          </p>
        </div>

        <form
          onSubmit={handleSubmitTicket}
          className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
        >
          {/* Problem Category Dropdown */}
          <div>
            <label
              htmlFor="problem-category"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Select Problem Category
            </label>
            <select
              id="problem-category"
              value={problemCategoryId}
              onChange={(e) => setProblemCategoryId(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
            >
              {PROBLEM_CATEGORIES.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.label}
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-slate-500 leading-relaxed">
              {selectedCategory.guidanceHint}
            </p>
          </div>

          {/* Course / Reference & Priority Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="course-ref"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Course Code or Subject (Optional)
              </label>
              <input
                id="course-ref"
                type="text"
                value={courseOrRef}
                onChange={(e) => setCourseOrRef(e.target.value)}
                placeholder="e.g. CS304 · Operating Systems"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
              />
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-800 mb-1.5">
                Urgency Level
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg h-11">
                <button
                  type="button"
                  onClick={() => setUrgency('standard')}
                  className={`text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                    urgency === 'standard'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Standard
                </button>
                <button
                  type="button"
                  onClick={() => setUrgency('urgent')}
                  className={`text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                    urgency === 'urgent'
                      ? 'bg-white text-red-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Urgent
                </button>
              </div>
            </div>
          </div>

          {/* Problem Description */}
          <div>
            <label
              htmlFor="problem-description"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Describe What Happened
            </label>
            <textarea
              id="problem-description"
              rows={5}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="Share specific dates, course details, or actions you have already taken so your advisor can respond accurately."
              className="w-full p-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors resize-y"
            />
          </div>

          {formError && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {formError}
            </p>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100">
            <span className="text-xs text-slate-500">
              Risk weight: <span className="font-mono tabular-nums text-slate-700">{selectedCategory.baseWeight + (urgency === 'urgent' ? 15 : 0)} pts</span> · Directly reflected in Advisor Risk Summary
            </span>

            <button
              type="submit"
              className="h-10 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Submit Support Ticket</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Threads Master-Detail View
  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col">
      {submitBanner && (
        <div className="px-6 py-2.5 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between gap-4 text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>{submitBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSubmitBanner(null)}
            className="text-emerald-800 hover:text-emerald-950 font-medium whitespace-nowrap"
          >
            Dismiss
          </button>
        </div>
      )}

      {myTickets.length === 0 ? (
        <div className="flex-1 flex items-center justify-center px-6 py-12">
          <div className="max-w-md text-center space-y-4">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              No support threads yet
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              You have not submitted any advising tickets under Roll No.{' '}
              <span className="font-mono text-slate-900">{session.id}</span>. Once you submit a problem, your live conversation with your advisor will appear here.
            </p>
            <button
              type="button"
              onClick={() => onChangeTab('report')}
              className="h-10 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <MessageSquarePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Report Your First Problem</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          {/* Left Thread List */}
          <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white flex flex-col min-h-0">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { key: 'all', label: `All (${myTickets.length})` },
                    {
                      key: 'active',
                      label: `Active (${myTickets.filter((t) => t.status !== 'resolved').length})`,
                    },
                    {
                      key: 'resolved',
                      label: `Resolved (${myTickets.filter((t) => t.status === 'resolved').length})`,
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setStatusFilter(item.key)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                      statusFilter === item.key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
              {filteredTickets.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No tickets match this filter.
                </div>
              ) : (
                filteredTickets.map((ticket) => {
                  const isSelected = activeTicket?.id === ticket.id;
                  const lastMsg = ticket.messages[ticket.messages.length - 1];
                  return (
                    <button
                      key={ticket.id}
                      type="button"
                      onClick={() => onSelectTicket(ticket.id)}
                      className={`w-full text-left p-4 transition-colors ${
                        isSelected
                          ? 'bg-blue-50/70'
                          : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-mono text-xs font-medium text-slate-600">
                          {ticket.id}
                        </span>
                        <TicketStatusLabel status={ticket.status} />
                      </div>
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {ticket.problemLabel}
                      </p>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {lastMsg?.senderRole === 'advisor'
                          ? `${lastMsg.senderName}: ${lastMsg.text}`
                          : lastMsg?.text}
                      </p>
                      <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                        <span className="truncate">{ticket.courseOrRef}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums shrink-0">
                          {formatRelativeTime(ticket.updatedAt)}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Live Conversation Thread */}
          <section className="lg:col-span-8 flex flex-col min-h-0 bg-slate-50">
            {activeTicket ? (
              <>
                {/* Thread Header */}
                <div className="px-6 py-4 bg-white border-b border-slate-200">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <h2 className="font-display text-lg font-semibold text-slate-900">
                      {activeTicket.problemLabel}
                    </h2>
                    <TicketStatusLabel status={activeTicket.status} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                    <span className="font-mono font-medium text-slate-700">
                      {activeTicket.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeTicket.courseOrRef}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        activeTicket.urgency === 'urgent'
                          ? 'font-semibold text-red-700'
                          : 'text-slate-600'
                      }
                    >
                      {activeTicket.urgency === 'urgent' ? 'Urgent Priority' : 'Standard Priority'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Opened {formatTimestamp(activeTicket.createdAt)}
                    </span>
                    {activeTicket.reopenCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-red-700 font-medium tabular-nums">
                          Reopened {activeTicket.reopenCount}×
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Messages Stream */}
                <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
                  {activeTicket.messages.map((msg) => {
                    const isStudent = msg.senderRole === 'student';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isStudent ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-2xl w-full sm:w-auto rounded-xl px-4 py-3.5 border ${
                            isStudent
                              ? 'bg-white border-slate-200 text-slate-900'
                              : 'bg-blue-50/60 border-blue-200 text-slate-900'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-4 mb-1.5 text-xs">
                            <span className="font-semibold text-slate-900">
                              {isStudent
                                ? `${msg.senderName} (You)`
                                : `${msg.senderName} · Advisor`}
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
                              Reopened thread for further assistance
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Resolution Banner & Student Reply / Reopen Composer */}
                <form
                  onSubmit={handleSendReply}
                  className="bg-white border-t border-slate-200 px-6 py-4 space-y-3"
                >
                  {activeTicket.status === 'resolved' ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 pb-1">
                      <div className="flex items-center gap-2">
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-700 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          Resolved by{' '}
                          <span className="font-semibold text-slate-900">
                            {activeTicket.resolvedBy?.name ?? 'Advisor'}
                          </span>
                          {activeTicket.resolvedBy?.employeeId && (
                            <span className="font-mono text-slate-500">
                              {' '}
                              ({activeTicket.resolvedBy.employeeId})
                            </span>
                          )}
                          . Unsatisfied with the outcome? Reply below to reopen this thread.
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Reply directly to this thread to send an immediate update to your advisor.
                    </p>
                  )}

                  <div className="flex flex-col sm:flex-row gap-3">
                    <textarea
                      rows={2}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={
                        activeTicket.status === 'resolved'
                          ? 'Explain why the issue is still unresolved to reopen this ticket...'
                          : 'Write a follow-up message to your advisor...'
                      }
                      className="flex-1 p-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors resize-none"
                    />
                    <button
                      type="submit"
                      disabled={!replyText.trim()}
                      className={`h-11 sm:h-auto px-5 rounded-lg text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
                        activeTicket.status === 'resolved'
                          ? 'bg-red-700 hover:bg-red-800 text-white'
                          : 'bg-blue-700 hover:bg-blue-800 text-white'
                      }`}
                    >
                      {activeTicket.status === 'resolved' ? (
                        <>
                          <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Reply &amp; Reopen Thread</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Send Reply</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
                Select a ticket on the left to view its live thread.
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
