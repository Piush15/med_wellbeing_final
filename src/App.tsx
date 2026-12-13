import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  CalendarCheck2,
  GraduationCap,
  Inbox,
  LogOut,
  Menu,
  MessageSquarePlus,
  MessageSquareText,
  X,
} from 'lucide-react';
import { ActiveSession, Ticket, TicketUrgency, UserRole } from './types';
import { calculateRiskSummary } from './lib/riskEngine';
import {
  addAdvisorReply,
  addStudentReply,
  clearAllTickets,
  createStudentTicket,
  getActiveSession,
  getTickets,
  initializeStorageIfNeeded,
  resetToDemoData,
  saveAdvisorLogin,
  saveCounsellorLogin,
  saveStudentLogin,
  setActiveSession,
} from './lib/storage';
import { LoginScreen } from './components/LoginScreen';
import { StudentPortal, StudentTab } from './components/StudentPortal';
import { AdvisorQueue } from './components/AdvisorQueue';
import { RiskSummary } from './components/RiskSummary';
import { EarlyWarningRadar } from './components/EarlyWarningRadar';
import { CounsellorDashboard } from './components/CounsellorDashboard';

type AdvisorTab = 'queue' | 'risk' | 'early-warning';

export default function App() {
  const [session, setSession] = useState<ActiveSession | null>(() => {
    initializeStorageIfNeeded();
    return getActiveSession();
  });
  const [loginRolePreference, setLoginRolePreference] = useState<UserRole>('student');
  const [tickets, setTickets] = useState<Ticket[]>(() => getTickets());

  // Navigation state for Student and Advisor portals
  const [studentTab, setStudentTab] = useState<StudentTab>('report');
  const [advisorTab, setAdvisorTab] = useState<AdvisorTab>('queue');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [advisorStudentFilter, setAdvisorStudentFilter] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live cross-tab localStorage synchronization
  useEffect(() => {
    const handleStorageChange = () => {
      setTickets(getTickets());
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const riskSummary = useMemo(() => calculateRiskSummary(tickets), [tickets]);

  const studentOwnTickets = useMemo(() => {
    if (!session || session.role !== 'student') return [];
    return tickets.filter(
      (t) => t.studentRollNo.toUpperCase() === session.id.toUpperCase()
    );
  }, [tickets, session]);

  const handleStudentLogin = useCallback((rollNo: string, name: string) => {
    const nextSession = saveStudentLogin(rollNo, name);
    const latestTickets = getTickets();
    setTickets(latestTickets);
    setSession(nextSession);

    // If this returning student already has tickets, show their threads; otherwise start on Report a Problem
    const existingForStudent = latestTickets.filter(
      (t) => t.studentRollNo.toUpperCase() === nextSession.id.toUpperCase()
    );
    if (existingForStudent.length > 0) {
      setStudentTab('threads');
      setSelectedTicketId(existingForStudent[0].id);
    } else {
      setStudentTab('report');
      setSelectedTicketId(null);
    }
    setMobileMenuOpen(false);
  }, []);

  const handleAdvisorLogin = useCallback((employeeId: string, name: string) => {
    const nextSession = saveAdvisorLogin(employeeId, name);
    const latestTickets = getTickets();
    setTickets(latestTickets);
    setSession(nextSession);
    setAdvisorTab('queue');
    setAdvisorStudentFilter(null);
    setSelectedTicketId(latestTickets[0]?.id ?? null);
    setMobileMenuOpen(false);
  }, []);

  const handleCounsellorLogin = useCallback((counsellorId: string, name: string) => {
    const nextSession = saveCounsellorLogin(counsellorId, name);
    setSession(nextSession);
    setMobileMenuOpen(false);
  }, []);

  const handleSignOut = useCallback(
    (targetRole?: UserRole) => {
      const nextLoginRole = targetRole ?? session?.role ?? 'student';
      setLoginRolePreference(nextLoginRole);
      setActiveSession(null);
      setSession(null);
      setMobileMenuOpen(false);
    },
    [session?.role]
  );

  const handleCreateTicket = useCallback(
    (data: {
      problemCategoryId: string;
      courseOrRef: string;
      urgency: TicketUrgency;
      description: string;
    }) => {
      if (!session || session.role !== 'student') return;
      const result = createStudentTicket({
        studentRollNo: session.id,
        studentName: session.name,
        ...data,
      });
      setTickets(result.tickets);
      setSelectedTicketId(result.ticket.id);
      setStudentTab('threads');
    },
    [session]
  );

  const handleStudentReply = useCallback(
    (ticketId: string, replyText: string) => {
      if (!session || session.role !== 'student') return;
      const updated = addStudentReply(ticketId, session.id, session.name, replyText);
      setTickets(updated);
    },
    [session]
  );

  const handleAdvisorRespond = useCallback(
    (ticketId: string, replyText: string, markResolved: boolean) => {
      if (!session || session.role !== 'advisor') return;
      const updated = addAdvisorReply(
        ticketId,
        session.id,
        session.name,
        replyText,
        markResolved
      );
      setTickets(updated);
    },
    [session]
  );

  const handleInspectStudentTickets = useCallback(
    (rollNo: string) => {
      setAdvisorStudentFilter(rollNo);
      const match = tickets.find(
        (t) => t.studentRollNo.toUpperCase() === rollNo.toUpperCase()
      );
      setSelectedTicketId(match?.id ?? null);
      setAdvisorTab('queue');
    },
    [tickets]
  );

  const handleResetDemo = useCallback(() => {
    const fresh = resetToDemoData();
    setTickets(fresh);
    setSelectedTicketId(fresh[0]?.id ?? null);
  }, []);

  const handleClearTickets = useCallback(() => {
    const empty = clearAllTickets();
    setTickets(empty);
    setSelectedTicketId(null);
  }, []);

  if (!session) {
    return (
      <LoginScreen
        initialRole={loginRolePreference}
        onStudentLogin={handleStudentLogin}
        onAdvisorLogin={handleAdvisorLogin}
        onCounsellorLogin={handleCounsellorLogin}
      />
    );
  }

  const isStudent = session.role === 'student';
  const isCounsellor = session.role === 'counsellor';
  const breadcrumbSection = isStudent
    ? studentTab === 'report'
      ? 'Report a Problem'
      : studentTab === 'threads'
        ? 'My Support Threads'
        : 'Recommended Support'
    : isCounsellor ? 'Assigned Appointments' : advisorTab === 'queue'
      ? 'Live Ticket Queue'
      : advisorTab === 'risk'
        ? 'Risk Summary'
        : 'Early Warning Radar';

  const sidebarContent = (
    <div className="h-full flex flex-col bg-white border-r border-slate-200">
      {/* Brand Wordmark */}
      <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <GraduationCap className="w-5 h-5 text-blue-700 shrink-0" aria-hidden="true" />
          <span className="font-display text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap truncate">
            Meridian Advisement
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Role Workspace Navigation */}
      <nav aria-label="Portal navigation" className="flex-1 p-3 space-y-1">
        <p className="px-3 pt-2 pb-1.5 text-xs font-medium text-slate-400">
          {isStudent ? 'Student Workspace' : isCounsellor ? 'Counsellor Workspace' : 'Advisor Workspace'}
        </p>

        {isStudent ? (
          <>
            <button
              type="button"
              onClick={() => {
                setStudentTab('report');
                setMobileMenuOpen(false);
              }}
              className={`w-full px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between gap-3 transition-colors ${
                studentTab === 'report'
                  ? 'bg-blue-50 text-blue-800'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <MessageSquarePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">Report a Problem</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStudentTab('threads');
                setMobileMenuOpen(false);
              }}
              className={`w-full px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between gap-3 transition-colors ${
                studentTab === 'threads'
                  ? 'bg-blue-50 text-blue-800'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <MessageSquareText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">My Support Threads</span>
              </span>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {studentOwnTickets.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStudentTab('support');
                setMobileMenuOpen(false);
              }}
              className={`w-full px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between gap-3 transition-colors ${
                studentTab === 'support'
                  ? 'bg-blue-50 text-blue-800'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <CalendarCheck2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">Recommended Support</span>
              </span>
            </button>
          </>
        ) : isCounsellor ? (
          <div className="px-3 py-2.5 rounded-lg bg-blue-50 text-sm font-medium text-blue-800 flex items-center gap-2.5"><CalendarCheck2 className="h-4 w-4"/>Assigned Appointments</div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                setAdvisorTab('queue');
                setMobileMenuOpen(false);
              }}
              className={`w-full px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between gap-3 transition-colors ${
                advisorTab === 'queue'
                  ? 'bg-blue-50 text-blue-800'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Inbox className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">Live Ticket Queue</span>
              </span>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {riskSummary.unresolvedTickets}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAdvisorTab('risk');
                setMobileMenuOpen(false);
              }}
              className={`w-full px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between gap-3 transition-colors ${
                advisorTab === 'risk'
                  ? 'bg-blue-50 text-blue-800'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">Risk Summary</span>
              </span>
              <span
                className={`font-mono text-xs tabular-nums ${
                  riskSummary.highRiskStudents > 0
                    ? 'font-semibold text-red-700'
                    : 'text-slate-500'
                }`}
              >
                {riskSummary.campusRiskIndex}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAdvisorTab('early-warning');
                setMobileMenuOpen(false);
              }}
              className={`w-full px-3 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between gap-3 transition-colors ${
                advisorTab === 'early-warning'
                  ? 'bg-blue-50 text-blue-800'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Activity className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">Early Warning Radar</span>
              </span>
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">SIM</span>
            </button>
          </>
        )}
      </nav>

      {/* Signed-in Profile & Portal Switcher */}
      <div className="p-4 border-t border-slate-200 space-y-3">
        <div className="px-2">
          <p className="text-sm font-semibold text-slate-900 truncate">{session.name}</p>
          <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
            <span>{isStudent ? 'Roll No.' : isCounsellor ? 'Counsellor ID' : 'Employee ID'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-700">{session.id}</span>
          </p>
        </div>

        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => handleSignOut(isStudent ? 'advisor' : isCounsellor ? 'student' : 'counsellor')}
            className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-800 flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{isStudent ? 'Switch to Advisor Portal' : isCounsellor ? 'Switch to Student Portal' : 'Switch to Counsellor Portal'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSignOut(session.role)}
            className="w-full h-9 px-3 rounded-lg hover:bg-slate-100 text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left + 1 contextual action on right */}
        <header className="h-16 px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-6 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 whitespace-nowrap hidden sm:inline">
                {isStudent ? 'Student Portal' : isCounsellor ? 'Counsellor Portal' : 'Advisor Portal'}
              </span>
              <span aria-hidden="true" className="text-slate-300 hidden sm:inline">
                /
              </span>
              <span className="font-display font-semibold text-slate-900 truncate">
                {breadcrumbSection}
              </span>
            </div>
          </div>

          <div className="shrink-0">
            {isStudent ? (
              studentTab === 'threads' ? (
                <button
                  type="button"
                  onClick={() => setStudentTab('report')}
                  className="h-9 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>New Ticket</span>
                </button>
              ) : studentTab === 'report' ? (
                <button
                  type="button"
                  onClick={() => setStudentTab('threads')}
                  className="h-9 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageSquareText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>My Threads ({studentOwnTickets.length})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStudentTab('threads')}
                  className="h-9 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageSquareText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>My Support Threads</span>
                </button>
              )
            ) : isCounsellor ? null : advisorTab === 'queue' ? (
              <button
                type="button"
                onClick={() => setAdvisorTab('risk')}
                className="h-9 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <BarChart3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Risk Summary</span>
              </button>
            ) : advisorTab === 'risk' ? (
              <button
                type="button"
                onClick={() => setAdvisorTab('early-warning')}
                className="h-9 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Activity className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Early Warning Radar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAdvisorTab('queue')}
                className="h-9 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Inbox className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Live Ticket Queue</span>
              </button>
            )}
          </div>
        </header>

        {/* Active Screen Viewport */}
        <main className="flex-1 min-w-0">
          {isStudent ? (
            <StudentPortal
              session={session}
              activeTab={studentTab}
              onChangeTab={setStudentTab}
              tickets={tickets}
              selectedTicketId={selectedTicketId}
              onSelectTicket={setSelectedTicketId}
              onCreateTicket={handleCreateTicket}
              onReplyToTicket={handleStudentReply}
            />
          ) : isCounsellor ? (
            <CounsellorDashboard session={session} />
          ) : advisorTab === 'queue' ? (
            <AdvisorQueue
              session={session}
              tickets={tickets}
              riskSummary={riskSummary}
              selectedTicketId={selectedTicketId}
              onSelectTicket={setSelectedTicketId}
              studentFilterRollNo={advisorStudentFilter}
              onClearStudentFilter={() => setAdvisorStudentFilter(null)}
              onAdvisorRespond={handleAdvisorRespond}
            />
          ) : advisorTab === 'risk' ? (
            <RiskSummary
              metrics={riskSummary}
              onInspectStudentTickets={handleInspectStudentTickets}
              onResetDemoData={handleResetDemo}
              onClearAllTickets={handleClearTickets}
            />
          ) : (
            <EarlyWarningRadar session={session} />
          )}
        </main>
      </div>
    </div>
  );
}
