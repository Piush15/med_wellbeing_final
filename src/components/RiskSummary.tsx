import { useMemo, useState } from 'react';
import { ArrowRight, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { RiskSummaryMetrics, RiskTier } from '../types';
import { getRiskTier } from '../lib/riskEngine';
import { formatRelativeTime } from '../lib/storage';
import { RiskTierLabel } from './StatusText';

interface RiskSummaryProps {
  metrics: RiskSummaryMetrics;
  onInspectStudentTickets: (rollNo: string) => void;
  onResetDemoData: () => void;
  onClearAllTickets: () => void;
}

export function RiskSummary({
  metrics,
  onInspectStudentTickets,
  onResetDemoData,
  onClearAllTickets,
}: RiskSummaryProps) {
  const [tierFilter, setTierFilter] = useState<'all' | RiskTier>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return metrics.studentProfiles.filter((student) => {
      if (tierFilter !== 'all' && student.riskTier !== tierFilter) return false;
      if (!q) return true;
      return (
        student.studentName.toLowerCase().includes(q) ||
        student.rollNo.toLowerCase().includes(q) ||
        student.primaryIssue.toLowerCase().includes(q)
      );
    });
  }, [metrics.studentProfiles, tierFilter, searchQuery]);

  const maxCategoryPoints = useMemo(() => {
    const maxVal = Math.max(
      ...metrics.categoryBreakdown.map((c) => c.totalRiskPoints),
      1
    );
    return maxVal;
  }, [metrics.categoryBreakdown]);

  const campusTier = getRiskTier(metrics.campusRiskIndex);

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      {/* Page Title */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Academic Risk Summary
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Dynamically calculated from all live student tickets, active priorities, advisor resolutions, and reopened threads.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="tabular-nums">
            {metrics.totalStudents} tracked {metrics.totalStudents === 1 ? 'student' : 'students'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {metrics.totalTickets} total {metrics.totalTickets === 1 ? 'ticket' : 'tickets'}
          </span>
        </div>
      </div>

      {/* Top 4-Column KPI Strip (Flat Single Elevation with Hairline Dividers) */}
      <section
        aria-label="Key risk indicators"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Campus Risk Index</p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {metrics.campusRiskIndex}
            </span>
            <span className="font-mono text-xs text-slate-400">/ 100</span>
          </div>
          <div className="mt-2.5">
            {metrics.totalTickets > 0 ? (
              <RiskTierLabel tier={campusTier} />
            ) : (
              <span className="text-xs text-slate-500">No active tickets</span>
            )}
          </div>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">High-Risk Students</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`font-mono text-3xl font-semibold tabular-nums ${
                metrics.highRiskStudents > 0 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {metrics.highRiskStudents}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              of {metrics.totalStudents}
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-600 tabular-nums">
            {metrics.moderateRiskStudents} Moderate · {metrics.lowRiskStudents} Low
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Unresolved Tickets</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {metrics.unresolvedTickets}
            </span>
            <span className="text-xs text-slate-500">active</span>
          </div>
          <p className="mt-2.5 text-xs text-slate-600 tabular-nums">
            {metrics.openTickets} Open ·{' '}
            <span className={metrics.reopenedTickets > 0 ? 'font-semibold text-red-700' : ''}>
              {metrics.reopenedTickets} Reopened
            </span>{' '}
            · {metrics.inProgressTickets} In Progress
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-slate-500">Resolution Rate</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold text-emerald-700 tabular-nums">
              {metrics.resolutionRate}%
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-600 tabular-nums">
            {metrics.resolvedTickets} of {metrics.totalTickets} tickets resolved
          </p>
        </div>
      </section>

      {/* Main Content Split: Student Risk Table + Category Risk Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Student Risk Directory Table */}
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Student Risk Standing
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ranked by live weighted ticket score. Resolving or reopening a ticket updates this table immediately.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter student..."
                  aria-label="Filter students"
                  className="h-8 w-44 pl-8 pr-7 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                {(
                  [
                    { key: 'all', label: 'All' },
                    { key: 'high', label: 'High' },
                    { key: 'moderate', label: 'Moderate' },
                    { key: 'low', label: 'Low' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTierFilter(item.key)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      tierFilter === item.key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredStudents.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">No student risk records found</p>
              <p className="text-xs text-slate-500">
                {metrics.totalTickets === 0
                  ? 'Once students submit problems from the Student Portal, their live risk profiles will calculate automatically.'
                  : 'Try clearing the current search or risk tier filter.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5 whitespace-nowrap">Student</th>
                    <th className="py-3 px-4 whitespace-nowrap">Primary Issue</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Tickets</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Risk Score</th>
                    <th className="py-3 px-4 whitespace-nowrap">Standing</th>
                    <th className="py-3 px-5 text-right whitespace-nowrap">Threads</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredStudents.map((student) => {
                    const barColor =
                      student.riskTier === 'high'
                        ? 'bg-red-600'
                        : student.riskTier === 'moderate'
                          ? 'bg-amber-500'
                          : 'bg-emerald-600';

                    return (
                      <tr
                        key={student.rollNo}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3.5 px-5 align-middle">
                          <div className="font-medium text-slate-900 whitespace-nowrap">
                            {student.studentName}
                          </div>
                          <div className="font-mono text-xs text-slate-500 mt-0.5">
                            {student.rollNo} · {formatRelativeTime(student.lastUpdatedAt)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-middle max-w-[220px]">
                          <div className="text-xs font-medium text-slate-800 truncate">
                            {student.primaryIssue}
                          </div>
                          {student.reopenedCount > 0 && (
                            <div className="text-xs text-red-700 font-medium mt-0.5 tabular-nums">
                              {student.reopenedCount} reopened{' '}
                              {student.reopenedCount === 1 ? 'thread' : 'threads'}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                            {student.unresolvedCount} active / {student.totalTickets}
                          </div>
                          <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                            {student.resolvedCount} resolved
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2.5">
                            <div className="w-16 h-1.5 bg-slate-200 rounded-full overflow-hidden hidden sm:block">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                                style={{ width: `${student.riskScore}%` }}
                              />
                            </div>
                            <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums w-8 text-right">
                              {student.riskScore}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                          <RiskTierLabel tier={student.riskTier} />
                        </td>
                        <td className="py-3.5 px-5 text-right align-middle whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onInspectStudentTickets(student.rollNo)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 hover:underline whitespace-nowrap"
                          >
                            <span>Review</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Category Risk Breakdown */}
        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Risk by Problem Category
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live ticket counts and active weighted points across problem types.
            </p>
          </div>

          <div className="p-6 space-y-4">
            {metrics.categoryBreakdown.map((cat) => {
              const widthPct =
                cat.totalRiskPoints > 0
                  ? Math.max(4, Math.round((cat.totalRiskPoints / maxCategoryPoints) * 100))
                  : 0;
              const barColor =
                cat.reopenedCount > 0 || cat.totalRiskPoints >= 70
                  ? 'bg-red-600'
                  : cat.activeCount > 0
                    ? 'bg-blue-700'
                    : 'bg-slate-300';

              return (
                <div key={cat.categoryId} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-xs font-medium text-slate-800 truncate">
                      {cat.label}
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums shrink-0">
                      {cat.totalRiskPoints} pts
                    </span>
                  </div>

                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                    <span>
                      {cat.totalCount} {cat.totalCount === 1 ? 'ticket' : 'tickets'} ·{' '}
                      {cat.activeCount} active · {cat.resolvedCount} resolved
                    </span>
                    <span>Base {cat.baseWeight}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Scoring Formula Documentation & Local Storage Controls */}
      <footer className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
        <p className="max-w-3xl leading-relaxed">
          <span className="font-semibold text-slate-700">Live scoring formula:</span>{' '}
          (Category base weight + 15 if Urgent) × Status weight (Open 100%, Reopened 100% + 20 per reopen, In Progress 65%, Resolved 15%), summed per student and capped at 100.
        </p>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onResetDemoData();
              setConfirmClear(false);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Restore Sample Tickets</span>
          </button>

          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-900 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear All Tickets</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-2">
              <span className="text-red-700 font-medium">Clear all?</span>
              <button
                type="button"
                onClick={() => {
                  onClearAllTickets();
                  setConfirmClear(false);
                }}
                className="font-semibold text-red-700 hover:underline whitespace-nowrap"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="font-medium text-slate-600 hover:underline whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
