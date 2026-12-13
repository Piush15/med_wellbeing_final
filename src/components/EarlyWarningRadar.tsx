import { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowDownRight, ArrowUpRight, CalendarCheck2, CalendarDays, Search, Send, Users } from 'lucide-react';
import { ActiveSession, DemoFollowUp, EarlyWarningCategory, EarlyWarningExport, EarlyWarningPrediction, SupportSpecialisation } from '../types';
import {
  createDemoFollowUp,
  getDemoFollowUps,
  loadSyntheticPredictionExport,
} from '../lib/earlyWarning';
import { DEMO_COUNSELLORS, findCounsellor } from '../lib/counsellors';
import { createSupportInvitation, useSupportData } from '../lib/support';

const categoryOrder: EarlyWarningCategory[] = ['High', 'Medium', 'Low'];
const categoryColors: Record<EarlyWarningCategory, string> = {
  High: '#b91c1c',
  Medium: '#d97706',
  Low: '#047857',
};
const activityKeys = [
  'attendance_percentage',
  'attendance_change',
  'lms_login_count',
  'days_since_last_lms_login',
  'missed_assignments',
  'grade_change',
  'missed_support_appointments',
] as const;

type ActivityKey = (typeof activityKeys)[number];

function metric(student: EarlyWarningPrediction, key: ActivityKey) {
  return student.activity_metrics[key];
}

function DistributionChart({ counts, total }: { counts: Record<EarlyWarningCategory, number>; total: number }) {
  let cumulative = 0;
  const stops = categoryOrder.map((category) => {
    const start = total ? (cumulative / total) * 100 : 0;
    cumulative += counts[category];
    const end = total ? (cumulative / total) * 100 : 0;
    return `${categoryColors[category]} ${start}% ${end}%`;
  });

  return (
    <div className="flex items-center gap-6">
      <div
        className="h-32 w-32 shrink-0 rounded-full"
        style={{ background: `conic-gradient(${stops.join(', ')})` }}
        role="img"
        aria-label={`Synthetic risk distribution: ${counts.High} high, ${counts.Medium} medium, ${counts.Low} low`}
      >
        <div className="m-5 flex h-22 w-22 flex-col items-center justify-center rounded-full bg-white">
          <span className="font-mono text-2xl font-semibold text-slate-900">{total.toLocaleString()}</span>
          <span className="text-[10px] text-slate-500">students</span>
        </div>
      </div>
      <div className="space-y-3">
        {categoryOrder.map((category) => (
          <div key={category} className="flex items-center gap-2.5 text-sm">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: categoryColors[category] }} />
            <span className="w-16 text-slate-600">{category}</span>
            <span className="font-mono font-semibold text-slate-900">{counts[category].toLocaleString()}</span>
            <span className="text-xs text-slate-500">({total ? Math.round((counts[category] / total) * 100) : 0}%)</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ScatterChart({
  students,
  xKey,
  yKey,
  xLabel,
  yLabel,
}: {
  students: EarlyWarningPrediction[];
  xKey: ActivityKey;
  yKey: ActivityKey;
  xLabel: string;
  yLabel: string;
}) {
  const width = 520;
  const height = 220;
  const left = 44;
  const right = 18;
  const top = 14;
  const bottom = 36;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const xValues = students.map((student) => metric(student, xKey).value);
  const yValues = students.map((student) => metric(student, yKey).value);
  const xMin = Math.min(...xValues);
  const xMax = Math.max(...xValues);
  const yMin = Math.min(...yValues);
  const yMax = Math.max(...yValues);
  const xRange = xMax - xMin || 1;
  const yRange = yMax - yMin || 1;
  // Sampling keeps the small SVG chart light while still showing the full cohort spread.
  const sampled = students.filter((_, index) => index % Math.max(1, Math.ceil(students.length / 700)) === 0);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label={`${yLabel} by ${xLabel} for synthetic student profiles`}>
      {[0, 0.5, 1].map((fraction) => {
        const y = top + fraction * plotHeight;
        return <line key={fraction} x1={left} x2={width - right} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="3 4" />;
      })}
      <line x1={left} x2={left} y1={top} y2={top + plotHeight} stroke="#94a3b8" />
      <line x1={left} x2={width - right} y1={top + plotHeight} y2={top + plotHeight} stroke="#94a3b8" />
      {sampled.map((student) => {
        const xValue = metric(student, xKey).value;
        const yValue = metric(student, yKey).value;
        const x = left + ((xValue - xMin) / xRange) * plotWidth;
        const y = top + plotHeight - ((yValue - yMin) / yRange) * plotHeight;
        return (
          <circle key={student.student_id} cx={x} cy={y} r="2.7" fill={categoryColors[student.risk_category]} fillOpacity="0.62">
            <title>{`${student.student_id}: ${xLabel} ${xValue}, ${yLabel} ${yValue}, ${student.risk_category} simulated risk`}</title>
          </circle>
        );
      })}
      <text x={left} y={height - 8} fontSize="10" fill="#64748b">{xLabel}</text>
      <text x={left} y={top + 10} fontSize="10" fill="#64748b">{yLabel} ↑</text>
    </svg>
  );
}

function FollowUpConfirmation({ record }: { record: DemoFollowUp }) {
  return (
    <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950" role="status">
      <div className="flex items-center gap-2 font-semibold"><CalendarCheck2 className="h-4 w-4" />Local check-in record created</div>
      <p className="mt-1 text-xs">{record.studentId} · {record.advisor} · {new Date(record.date).toLocaleString()} · {record.status} · {record.selectedAction}</p>
      <p className="mt-1 text-xs">No message was sent to the student.</p>
    </div>
  );
}

export function EarlyWarningRadar({ session }: { session: ActiveSession }) {
  const [predictionExport, setPredictionExport] = useState<EarlyWarningExport | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    loadSyntheticPredictionExport()
      .then((data) => {
        if (!current) return;
        setPredictionExport(data);
        setSelectedId(data.predictions[0]?.student_id ?? null);
      })
      .catch((error: unknown) => {
        if (current) setLoadError(error instanceof Error ? error.message : 'Prediction data could not be loaded.');
      });
    return () => { current = false; };
  }, []);

  const students = useMemo(
    () => [...(predictionExport?.predictions ?? [])].sort((a, b) => b.risk_probability - a.risk_probability || a.student_id.localeCompare(b.student_id)),
    [predictionExport]
  );
  const counts = useMemo(() => students.reduce<Record<EarlyWarningCategory, number>>(
    (result, student) => ({ ...result, [student.risk_category]: result[student.risk_category] + 1 }),
    { High: 0, Medium: 0, Low: 0 }
  ), [students]);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | EarlyWarningCategory>('All');
  const [capacity, setCapacity] = useState(5);
  const [selectedAction, setSelectedAction] = useState('Wellbeing check-in');
  const [followUps, setFollowUps] = useState<DemoFollowUp[]>(() => getDemoFollowUps());
  const [createdRecord, setCreatedRecord] = useState<DemoFollowUp | null>(null);
  const supportData = useSupportData();
  const [specialisation, setSpecialisation] = useState<SupportSpecialisation | ''>('');
  const [counsellorId, setCounsellorId] = useState('');
  const [referralNote, setReferralNote] = useState('');
  const [supportMessage, setSupportMessage] = useState<string | null>(null);
  const [supportError, setSupportError] = useState<string | null>(null);

  const filteredStudents = useMemo(() => {
    const search = query.trim().toLowerCase();
    return students.filter((student) =>
      (categoryFilter === 'All' || student.risk_category === categoryFilter) &&
      (!search || student.student_id.toLowerCase().includes(search))
    );
  }, [students, query, categoryFilter]);
  const selectedStudent = students.find((student) => student.student_id === selectedId) ?? null;
  const priorityIds = new Set(students.slice(0, capacity).map((student) => student.student_id));

  const initiateCheckIn = () => {
    if (!selectedStudent) return;
    const record = createDemoFollowUp(selectedStudent.student_id, session.name, selectedAction);
    setFollowUps((current) => [record, ...current]);
    setCreatedRecord(record);
  };

  const matchingCounsellors = DEMO_COUNSELLORS.filter((counsellor) => counsellor.specialisation === specialisation);
  const selectedCounsellor = findCounsellor(counsellorId);
  const sendSupportInvitation = () => {
    setSupportError(null);
    setSupportMessage(null);
    if (!selectedStudent || !specialisation || !counsellorId || referralNote.trim().length < 8) {
      setSupportError('Choose a support specialisation and counsellor, and add a short referral note.');
      return;
    }
    try {
      createSupportInvitation({
        studentId: selectedStudent.student_id,
        counsellorId,
        specialisation,
        referralNote,
        advisor: session,
        priority: selectedStudent.risk_category,
      });
      setReferralNote('');
      setSupportMessage(`Local invitation sent for synthetic student ${selectedStudent.student_id}. It is now visible in that student portal; no external message was sent.`);
    } catch (error) {
      setSupportError(error instanceof Error ? error.message : 'The support invitation could not be created.');
    }
  };

  const riskNotice = 'Synthetic simulation only. These model outputs are advisory and for human review; they are not mental-health diagnoses or real-world risk assessments.';

  if (!predictionExport) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-12">
        <section className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h1 className="font-display text-xl font-semibold text-slate-900">Early Warning Radar</h1>
          <p className="mt-2 text-sm text-slate-600">{loadError ?? 'Loading synthetic prediction data…'}</p>
          <p className="mt-3 text-xs text-slate-500">The model export is advisory simulation data. It is separate from the ticket-based risk summary.</p>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-blue-700"><Activity className="h-5 w-5" /><span className="text-xs font-semibold uppercase tracking-wide">Advisor workspace</span></div>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-900">Early Warning Radar</h1>
          <p className="mt-1.5 max-w-3xl text-sm text-slate-600">Prioritise synthetic activity profiles for a supportive human review using coefficient-based Logistic Regression predictions.</p>
        </div>
        <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">SYNTHETIC · SIMULATED</span>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950">
        <strong>Synthetic simulation only.</strong> {riskNotice} Model: {predictionExport.model_version}.
      </div>

      <section aria-label="Synthetic prediction overview" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {([
          ['Total Students Analysed', students.length, 'text-slate-900'],
          ['High Risk · Simulated', counts.High, 'text-red-700'],
          ['Medium Risk · Simulated', counts.Medium, 'text-amber-700'],
          ['Low Risk · Simulated', counts.Low, 'text-emerald-700'],
        ] as const).map(([label, value, color]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${color}`}>{value.toLocaleString()}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">Simulated Risk Distribution</h2>
          <p className="mb-5 mt-1 text-xs text-slate-500">Predicted category counts from the generated JSON export.</p>
          <DistributionChart counts={counts} total={students.length} />
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">Attendance Trend Across Profiles</h2>
          <p className="mb-3 mt-1 text-xs text-slate-500">Attendance change vs. current attendance. Each point is a synthetic student; colour indicates predicted category.</p>
          <ScatterChart students={students} xKey="attendance_change" yKey="attendance_percentage" xLabel="Attendance change (pp)" yLabel="Attendance (%)" />
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-2">
          <h2 className="font-display text-base font-semibold text-slate-900">Student Activity Trend</h2>
          <p className="mb-3 mt-1 text-xs text-slate-500">LMS login count vs. days since the last login across synthetic profiles. This is an activity snapshot, not a time-series history.</p>
          <div className="max-w-3xl">
            <ScatterChart students={students} xKey="days_since_last_lms_login" yKey="lms_login_count" xLabel="Days since last LMS login" yLabel="LMS logins" />
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">Student Prioritisation</h2>
            <p className="mt-1 text-xs text-slate-500">Highest predicted probabilities are prioritised first. Priority is for review, not an automated decision.</p>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            Review capacity this week
            <select aria-label="Review capacity this week" value={capacity} onChange={(event) => setCapacity(Number(event.target.value))} className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20">
              {[5, 10, 15, 20, 25].map((value) => <option key={value} value={value}>{value} students</option>)}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="relative min-w-56 flex-1 sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input aria-label="Search synthetic students" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search student ID..." className="h-9 w-full rounded-lg border border-slate-300 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20" />
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1" aria-label="Risk category filter">
            {(['All', ...categoryOrder] as const).map((category) => (
              <button key={category} type="button" onClick={() => setCategoryFilter(category)} aria-pressed={categoryFilter === category} className={`rounded-md px-3 py-1.5 text-xs font-medium ${categoryFilter === category ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>{category}</button>
            ))}
          </div>
        </div>
        <p className="px-6 py-3 text-xs text-slate-500">Showing {filteredStudents.length.toLocaleString()} students · top {capacity} marked for this week’s review.</p>
        <div className="max-h-[34rem] overflow-auto">
          <table className="w-full min-w-[900px] border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-medium text-slate-500">
              <tr className="border-y border-slate-200"><th className="px-5 py-3">Student ID</th><th className="px-4 py-3">Risk Probability</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Top model indicators</th><th className="px-5 py-3 text-right">Details</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredStudents.map((student) => (
                <tr key={student.student_id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-mono text-xs font-medium text-slate-800">{student.student_id}{priorityIds.has(student.student_id) && <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 font-sans text-[10px] font-semibold text-blue-800">Priority</span>}</td>
                  <td className="px-4 py-3.5 font-mono font-semibold tabular-nums text-slate-900">{(student.risk_probability * 100).toFixed(1)}%</td>
                  <td className="px-4 py-3.5"><span className="rounded-full px-2.5 py-1 text-xs font-semibold" style={{ color: categoryColors[student.risk_category], backgroundColor: `${categoryColors[student.risk_category]}14` }}>{student.risk_category} · simulated</span></td>
                  <td className="px-4 py-3.5"><div className="flex flex-wrap gap-1.5">{student.top_contributing_indicators.map((factor) => <span key={factor.indicator} className={`rounded-md px-2 py-1 text-[11px] ${factor.direction === 'increases' ? 'bg-red-50 text-red-800' : factor.direction === 'decreases' ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>{factor.label} {factor.direction === 'increases' ? '↑' : factor.direction === 'decreases' ? '↓' : '–'}</span>)}</div></td>
                  <td className="px-5 py-3.5 text-right"><button type="button" onClick={() => { setSelectedId(student.student_id); setCreatedRecord(null); }} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50">View Details</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredStudents.length === 0 && <p className="px-6 py-10 text-center text-sm text-slate-500">No synthetic students match this search and risk filter.</p>}
        </div>
      </section>

      {selectedStudent && (
        <section className="rounded-xl border border-slate-200 bg-white p-6" aria-label={`Details for ${selectedStudent.student_id}`}>
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Synthetic student profile</p>
              <h2 className="mt-1 font-display text-xl font-semibold text-slate-900">{selectedStudent.student_id}</h2>
            </div>
            <div className="text-right">
              <p className="font-mono text-2xl font-semibold text-slate-900">{(selectedStudent.risk_probability * 100).toFixed(1)}%</p>
              <p className="text-xs font-semibold" style={{ color: categoryColors[selectedStudent.risk_category] }}>{selectedStudent.risk_category} simulated risk</p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {activityKeys.map((key) => {
              const value = metric(selectedStudent, key);
              return <div key={key} className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"><p className="text-xs text-slate-500">{value.label}</p><p className="mt-1 font-mono text-lg font-semibold text-slate-900">{value.value}<span className="ml-1 text-xs font-normal text-slate-500">{value.unit}</span></p></div>;
            })}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_300px]">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">Top three model contribution explanations</h3>
              <p className="mt-1 text-xs text-slate-500">These are the actual additive Logistic Regression contributions from the prediction export. Direction reflects contribution to model log-odds relative to the training-set mean.</p>
              <div className="mt-3 space-y-3">
                {selectedStudent.top_contributing_indicators.map((factor) => {
                  const increases = factor.direction === 'increases';
                  return (
                    <div key={factor.indicator} className={`rounded-lg border p-4 ${increases ? 'border-red-200 bg-red-50/70' : 'border-emerald-200 bg-emerald-50/70'}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-semibold text-slate-900">{increases ? <ArrowUpRight className="h-4 w-4 text-red-700" /> : <ArrowDownRight className="h-4 w-4 text-emerald-700" />}{factor.label}</div>
                        <span className={`text-xs font-semibold ${increases ? 'text-red-800' : 'text-emerald-800'}`}>{increases ? 'Increases simulated risk' : 'Reduces simulated risk'}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">Value: {factor.value} {factor.unit} · coefficient: {factor.coefficient.toFixed(4)} · contribution: {factor.contribution_log_odds > 0 ? '+' : ''}{factor.contribution_log_odds.toFixed(4)} log-odds</p>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">{selectedStudent.explanation}</p>
            </div>

            <aside className="rounded-xl border border-slate-200 p-4">
              <h3 className="font-display text-sm font-semibold text-slate-900">Initiate Check-in</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">Create a local demo follow-up record. This action does not send a message.</p>
              <label className="mt-4 block text-xs font-medium text-slate-600" htmlFor="check-in-action">Selected action</label>
              <select id="check-in-action" value={selectedAction} onChange={(event) => setSelectedAction(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900">
                <option>Wellbeing check-in</option>
                <option>Academic support review</option>
                <option>Offer appointment information</option>
              </select>
              <button type="button" onClick={initiateCheckIn} className="mt-3 h-10 w-full rounded-lg bg-blue-700 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-800">Initiate Check-in</button>
              {createdRecord && <FollowUpConfirmation record={createdRecord} />}
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold text-slate-700">Local demo follow-ups</p>
                {followUps.filter((record) => record.studentId === selectedStudent.student_id).length === 0 ? <p className="mt-2 text-xs text-slate-500">No follow-up records for this synthetic profile.</p> : (
                  <ul className="mt-2 space-y-2">
                    {followUps.filter((record) => record.studentId === selectedStudent.student_id).slice(0, 5).map((record) => <li key={record.id} className="rounded-md bg-slate-50 p-2 text-xs text-slate-700"><span className="font-medium">{record.status} · {record.selectedAction}</span><br />{new Date(record.date).toLocaleString()} · {record.advisor}</li>)}
                  </ul>
                )}
              </div>
            </aside>
          </div>

          <section className="mt-6 border-t border-slate-200 pt-6">
            <div className="flex items-center gap-2"><Users className="h-4 w-4 text-blue-700" /><h3 className="font-display text-base font-semibold text-slate-900">Initiate Support</h3><span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-800">Synthetic counsellor directory</span></div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">Select a support area based on advisor review. The simulated risk score does not choose a specialisation. Invitations are stored locally and displayed in the matching synthetic student portal.</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="support-specialisation" className="block text-xs font-medium text-slate-700">Support specialisation</label>
                <select id="support-specialisation" value={specialisation} onChange={(event) => { setSpecialisation(event.target.value as SupportSpecialisation | ''); setCounsellorId(''); setSupportError(null); }} className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900">
                  <option value="">Choose a specialisation</option>
                  {['Academic Counselling', 'Medical Assistance', 'Mental Health and Wellbeing', 'Career Counselling', 'Financial Assistance', 'Personal Counselling'].map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="support-counsellor" className="block text-xs font-medium text-slate-700">Counsellor in selected specialisation</label>
                <select id="support-counsellor" value={counsellorId} onChange={(event) => setCounsellorId(event.target.value)} disabled={!specialisation} className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-100">
                  <option value="">Choose a counsellor</option>
                  {matchingCounsellors.map((counsellor) => <option key={counsellor.id} value={counsellor.id}>{counsellor.name} · {counsellor.availabilityStatus}</option>)}
                </select>
              </div>
            </div>
            {selectedCounsellor && <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-4"><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-semibold text-slate-900">{selectedCounsellor.name} <span className="font-mono text-xs font-normal text-slate-500">{selectedCounsellor.id}</span></p><span className="text-xs font-medium text-emerald-800">{selectedCounsellor.availabilityStatus}</span></div><p className="mt-1 text-xs text-slate-600">{selectedCounsellor.description}</p><p className="mt-2 text-xs text-slate-500">{selectedCounsellor.availableSlots.length} demo appointment slots offered · synthetic records</p></div>}
            <label htmlFor="support-referral-note" className="mt-4 block text-xs font-medium text-slate-700">Short referral note</label>
            <textarea id="support-referral-note" value={referralNote} onChange={(event) => setReferralNote(event.target.value)} rows={3} maxLength={300} placeholder="Add the reason for this referral, based on your conversation or review." className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400" />
            <p className="mt-1 text-[11px] text-slate-500">Appointment priority shown to the support team: {selectedStudent.risk_category} simulated band. This does not determine the support area.</p>
            <button type="button" onClick={sendSupportInvitation} className="mt-3 inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800"><Send className="h-4 w-4" />Send invitation to student</button>
            {supportError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{supportError}</p>}
            {supportMessage && <p role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{supportMessage}</p>}
            {supportData.invitations.filter((invitation) => invitation.studentId === selectedStudent.student_id).length > 0 && <div className="mt-4"><p className="text-xs font-semibold text-slate-700">Local support invitations for {selectedStudent.student_id}</p><ul className="mt-2 space-y-2">{supportData.invitations.filter((invitation) => invitation.studentId === selectedStudent.student_id).map((invitation) => <li key={invitation.id} className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700"><span className="font-medium">{invitation.specialisation} · {invitation.status}</span> · {findCounsellor(invitation.counsellorId)?.name}<p className="mt-1">{invitation.referralNote}</p></li>)}</ul></div>}
          </section>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-blue-700" /><h2 className="font-display text-base font-semibold text-slate-900">Appointments and local notifications</h2><span className="text-[10px] font-semibold uppercase tracking-wide text-sky-800">Synthetic demo</span></div>
        {supportData.appointments.filter((appointment) => appointment.advisorReference === session.id).length === 0 ? <p className="mt-3 text-sm text-slate-500">No appointments have been confirmed from your referrals.</p> : <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[680px] text-left text-xs"><thead><tr className="border-b border-slate-200 text-slate-500"><th className="py-2 pr-3 font-medium">Student</th><th className="py-2 pr-3 font-medium">Counsellor / support</th><th className="py-2 pr-3 font-medium">Date and time</th><th className="py-2 pr-3 font-medium">Status</th><th className="py-2 font-medium">Priority</th></tr></thead><tbody>{supportData.appointments.filter((appointment) => appointment.advisorReference === session.id).map((appointment) => <tr key={appointment.id} className="border-b border-slate-100 text-slate-700"><td className="py-2 pr-3 font-mono">{appointment.studentId}</td><td className="py-2 pr-3">{appointment.counsellorName}<br /><span className="text-slate-500">{appointment.specialisation}</span></td><td className="py-2 pr-3">{appointment.date} · {appointment.time}</td><td className="py-2 pr-3">{appointment.status}</td><td className="py-2">{appointment.priority} simulated</td></tr>)}</tbody></table></div>}
        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-2">
          <div><h3 className="text-xs font-semibold text-slate-800">Advisor notifications</h3>{supportData.notifications.filter((notification) => notification.recipientRole === 'advisor' && notification.recipientId === session.id).length === 0 ? <p className="mt-2 text-xs text-slate-500">No appointment confirmations yet.</p> : <ul className="mt-2 space-y-2">{supportData.notifications.filter((notification) => notification.recipientRole === 'advisor' && notification.recipientId === session.id).slice(0, 5).map((notification) => <li key={notification.id} className="rounded-lg bg-slate-50 p-2 text-xs text-slate-700"><span className="font-medium">{notification.title}</span> · {notification.message}</li>)}</ul>}</div>
          <div><h3 className="text-xs font-semibold text-slate-800">Counsellor notification inbox (demo)</h3>{supportData.notifications.filter((notification) => notification.recipientRole === 'counsellor').length === 0 ? <p className="mt-2 text-xs text-slate-500">No counsellor booking notifications yet.</p> : <ul className="mt-2 space-y-2">{supportData.notifications.filter((notification) => notification.recipientRole === 'counsellor').slice(0, 5).map((notification) => <li key={notification.id} className="rounded-lg bg-slate-50 p-2 text-xs text-slate-700"><span className="font-medium">{findCounsellor(notification.recipientId)?.name}: {notification.title}</span><br />{notification.message}</li>)}</ul>}</div>
        </div>
      </section>

      <p className="text-[11px] leading-relaxed text-slate-500">{predictionExport.data_notice} Model outputs are separate from the existing ticket-based risk calculations and do not change ticket status or priority.</p>
    </div>
  );
}
