import {
  ActiveSession,
  AdvisorCredentials,
  StudentCredentials,
  Ticket,
  TicketUrgency,
} from '../types';
import { getCategoryById } from './riskEngine';

const KEYS = {
  INITIALIZED: 'meridian_v1_initialized',
  SESSION: 'meridian_v1_active_session',
  LAST_STUDENT: 'meridian_v1_last_student',
  LAST_ADVISOR: 'meridian_v1_last_advisor',
  SAVED_STUDENTS: 'meridian_v1_saved_students',
  SAVED_ADVISORS: 'meridian_v1_saved_advisors',
  TICKETS: 'meridian_v1_tickets',
  TICKET_SEQ: 'meridian_v1_ticket_seq',
} as const;

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function createSeedTickets(): Ticket[] {
  const now = Date.now();
  const hrs = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

  return [
    {
      id: 'TKT-1001',
      studentRollNo: 'CS2024-042',
      studentName: 'Aarav Sharma',
      problemCategoryId: 'attendance_shortage',
      problemLabel: 'Attendance Shortage (< 75%)',
      courseOrRef: 'CS304 · Operating Systems',
      urgency: 'urgent',
      status: 'reopened',
      reopenCount: 1,
      createdAt: hrs(26),
      updatedAt: hrs(1.5),
      resolvedAt: null,
      resolvedBy: null,
      messages: [
        {
          id: 'msg-1001-1',
          senderRole: 'student',
          senderId: 'CS2024-042',
          senderName: 'Aarav Sharma',
          text: 'My attendance in CS304 dropped to 68% after I was hospitalized for five days last month. I submitted my discharge note to the department office, but the portal still flags me as ineligible for midterms.',
          timestamp: hrs(26),
        },
        {
          id: 'msg-1001-2',
          senderRole: 'advisor',
          senderId: 'FAC-1084',
          senderName: 'Dr. Meera Nair',
          text: 'I checked with the registrar and your medical condonation request was logged. The attendance ledger normally updates within 24 hours. Marking this resolved for now.',
          timestamp: hrs(12),
          action: 'resolved',
        },
        {
          id: 'msg-1001-3',
          senderRole: 'student',
          senderId: 'CS2024-042',
          senderName: 'Aarav Sharma',
          text: 'Thank you, Dr. Nair, but it has been over 24 hours and the exam portal still shows a hold on my hall ticket. Could you please verify whether Prof. Menon signed off on the lab sessions too?',
          timestamp: hrs(1.5),
          action: 'reopened',
        },
      ],
    },
    {
      id: 'TKT-1002',
      studentRollNo: 'EC2024-118',
      studentName: 'Priya Verma',
      problemCategoryId: 'academic_probation',
      problemLabel: 'Academic Probation & Failing Grades',
      courseOrRef: 'EC208 · Signals & Systems',
      urgency: 'urgent',
      status: 'open',
      reopenCount: 0,
      createdAt: hrs(5),
      updatedAt: hrs(5),
      resolvedAt: null,
      resolvedBy: null,
      messages: [
        {
          id: 'msg-1002-1',
          senderRole: 'student',
          senderId: 'EC2024-118',
          senderName: 'Priya Verma',
          text: 'I received an academic warning notice after scoring 34% on Quiz 2 and Lab Assessment 1. I need help setting up a structured recovery plan before the withdrawal deadline next Friday.',
          timestamp: hrs(5),
        },
      ],
    },
    {
      id: 'TKT-1003',
      studentRollNo: 'EC2024-118',
      studentName: 'Priya Verma',
      problemCategoryId: 'financial_aid_hold',
      problemLabel: 'Financial Aid & Fee Hold',
      courseOrRef: 'Semester IV Scholarship Disbursement',
      urgency: 'standard',
      status: 'in_progress',
      reopenCount: 0,
      createdAt: hrs(42),
      updatedAt: hrs(8),
      resolvedAt: null,
      resolvedBy: null,
      messages: [
        {
          id: 'msg-1003-1',
          senderRole: 'student',
          senderId: 'EC2024-118',
          senderName: 'Priya Verma',
          text: 'My merit scholarship credit has not reflected in the fee ledger yet, and the late-fee timer expires in four days.',
          timestamp: hrs(42),
        },
        {
          id: 'msg-1003-2',
          senderRole: 'advisor',
          senderId: 'FAC-1084',
          senderName: 'Dr. Meera Nair',
          text: 'I have placed a temporary 14-day fee extension on your account while Finance confirms the state scholarship batch reference. I will follow up once they clear the ledger.',
          timestamp: hrs(8),
        },
      ],
    },
    {
      id: 'TKT-1004',
      studentRollNo: 'ME2024-076',
      studentName: 'Rohan Kulkarni',
      problemCategoryId: 'course_registration',
      problemLabel: 'Course Registration & Credit Conflict',
      courseOrRef: 'ME312 · Thermodynamics Lab',
      urgency: 'standard',
      status: 'resolved',
      reopenCount: 0,
      createdAt: hrs(72),
      updatedAt: hrs(30),
      resolvedAt: hrs(30),
      resolvedBy: {
        employeeId: 'FAC-1084',
        name: 'Dr. Meera Nair',
      },
      messages: [
        {
          id: 'msg-1004-1',
          senderRole: 'student',
          senderId: 'ME2024-076',
          senderName: 'Rohan Kulkarni',
          text: 'Section B of Thermodynamics Lab overlaps with my mandatory Humanities seminar on Tuesday afternoon. Can I be moved to Section C?',
          timestamp: hrs(72),
        },
        {
          id: 'msg-1004-2',
          senderRole: 'advisor',
          senderId: 'FAC-1084',
          senderName: 'Dr. Meera Nair',
          text: 'Approved and updated. You are now enrolled in ME312 Section C (Thursday 14:00–16:00). Please confirm it reflects on your timetable.',
          timestamp: hrs(30),
          action: 'resolved',
        },
      ],
    },
  ];
}

export function initializeStorageIfNeeded(): void {
  if (typeof window === 'undefined') return;
  if (!localStorage.getItem(KEYS.INITIALIZED)) {
    const seedTickets = createSeedTickets();
    localStorage.setItem(KEYS.TICKETS, JSON.stringify(seedTickets));
    localStorage.setItem(KEYS.TICKET_SEQ, '1004');
    localStorage.setItem(
      KEYS.SAVED_STUDENTS,
      JSON.stringify([
        { rollNo: 'CS2024-042', name: 'Aarav Sharma', lastLoginAt: new Date().toISOString() },
        { rollNo: 'EC2024-118', name: 'Priya Verma', lastLoginAt: new Date().toISOString() },
        { rollNo: 'ME2024-076', name: 'Rohan Kulkarni', lastLoginAt: new Date().toISOString() },
      ] satisfies StudentCredentials[])
    );
    localStorage.setItem(
      KEYS.SAVED_ADVISORS,
      JSON.stringify([
        { employeeId: 'FAC-1084', name: 'Dr. Meera Nair', lastLoginAt: new Date().toISOString() },
      ] satisfies AdvisorCredentials[])
    );
    localStorage.setItem(KEYS.INITIALIZED, 'true');
  }
}

export function getActiveSession(): ActiveSession | null {
  return safeParse<ActiveSession | null>(localStorage.getItem(KEYS.SESSION), null);
}

export function setActiveSession(session: ActiveSession | null): void {
  if (!session) {
    localStorage.removeItem(KEYS.SESSION);
  } else {
    localStorage.setItem(KEYS.SESSION, JSON.stringify(session));
  }
}

export function getLastStudentCredentials(): StudentCredentials | null {
  return safeParse<StudentCredentials | null>(localStorage.getItem(KEYS.LAST_STUDENT), null);
}

export function getLastAdvisorCredentials(): AdvisorCredentials | null {
  return safeParse<AdvisorCredentials | null>(localStorage.getItem(KEYS.LAST_ADVISOR), null);
}

export function getSavedStudents(): StudentCredentials[] {
  return safeParse<StudentCredentials[]>(localStorage.getItem(KEYS.SAVED_STUDENTS), []);
}

export function getSavedAdvisors(): AdvisorCredentials[] {
  return safeParse<AdvisorCredentials[]>(localStorage.getItem(KEYS.SAVED_ADVISORS), []);
}

export function saveStudentLogin(rollNoRaw: string, nameRaw: string): ActiveSession {
  const rollNo = rollNoRaw.trim().toUpperCase();
  const name = nameRaw.trim();
  const now = new Date().toISOString();
  const creds: StudentCredentials = { rollNo, name, lastLoginAt: now };

  localStorage.setItem(KEYS.LAST_STUDENT, JSON.stringify(creds));

  const existing = getSavedStudents().filter((s) => s.rollNo.toUpperCase() !== rollNo);
  localStorage.setItem(KEYS.SAVED_STUDENTS, JSON.stringify([creds, ...existing].slice(0, 8)));

  const session: ActiveSession = { role: 'student', id: rollNo, name };
  setActiveSession(session);
  return session;
}

export function saveAdvisorLogin(employeeIdRaw: string, nameRaw: string): ActiveSession {
  const employeeId = employeeIdRaw.trim().toUpperCase();
  const name = nameRaw.trim();
  const now = new Date().toISOString();
  const creds: AdvisorCredentials = { employeeId, name, lastLoginAt: now };

  localStorage.setItem(KEYS.LAST_ADVISOR, JSON.stringify(creds));

  const existing = getSavedAdvisors().filter((a) => a.employeeId.toUpperCase() !== employeeId);
  localStorage.setItem(KEYS.SAVED_ADVISORS, JSON.stringify([creds, ...existing].slice(0, 8)));

  const session: ActiveSession = { role: 'advisor', id: employeeId, name };
  setActiveSession(session);
  return session;
}

export function saveCounsellorLogin(counsellorId: string, name: string): ActiveSession {
  const session: ActiveSession = { role: 'counsellor', id: counsellorId, name };
  setActiveSession(session);
  return session;
}

export function getTickets(): Ticket[] {
  initializeStorageIfNeeded();
  const list = safeParse<Ticket[]>(localStorage.getItem(KEYS.TICKETS), []);
  return list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

function persistTickets(tickets: Ticket[]): Ticket[] {
  const sorted = [...tickets].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  localStorage.setItem(KEYS.TICKETS, JSON.stringify(sorted));
  return sorted;
}

function nextTicketId(): string {
  const current = parseInt(localStorage.getItem(KEYS.TICKET_SEQ) || '1004', 10);
  const next = Number.isFinite(current) ? current + 1 : 1005;
  localStorage.setItem(KEYS.TICKET_SEQ, String(next));
  return `TKT-${next}`;
}

export interface CreateTicketInput {
  studentRollNo: string;
  studentName: string;
  problemCategoryId: string;
  courseOrRef: string;
  urgency: TicketUrgency;
  description: string;
}

export function createStudentTicket(input: CreateTicketInput): { ticket: Ticket; tickets: Ticket[] } {
  const tickets = getTickets();
  const category = getCategoryById(input.problemCategoryId);
  const now = new Date().toISOString();
  const ticketId = nextTicketId();

  const newTicket: Ticket = {
    id: ticketId,
    studentRollNo: input.studentRollNo.trim().toUpperCase(),
    studentName: input.studentName.trim(),
    problemCategoryId: category.id,
    problemLabel: category.label,
    courseOrRef: input.courseOrRef.trim() || 'General Advising',
    urgency: input.urgency,
    status: 'open',
    reopenCount: 0,
    createdAt: now,
    updatedAt: now,
    resolvedAt: null,
    resolvedBy: null,
    messages: [
      {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderRole: 'student',
        senderId: input.studentRollNo.trim().toUpperCase(),
        senderName: input.studentName.trim(),
        text: input.description.trim(),
        timestamp: now,
      },
    ],
  };

  const updated = persistTickets([newTicket, ...tickets]);
  return { ticket: newTicket, tickets: updated };
}

export function addAdvisorReply(
  ticketId: string,
  advisorId: string,
  advisorName: string,
  replyText: string,
  markResolved: boolean
): Ticket[] {
  const tickets = getTickets();
  const now = new Date().toISOString();
  const trimmed = replyText.trim();

  const updated = tickets.map((ticket) => {
    if (ticket.id !== ticketId) return ticket;

    const newMessages = [...ticket.messages];
    if (trimmed.length > 0) {
      newMessages.push({
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderRole: 'advisor',
        senderId: advisorId,
        senderName: advisorName,
        text: trimmed,
        timestamp: now,
        action: markResolved ? 'resolved' : undefined,
      });
    } else if (markResolved) {
      newMessages.push({
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderRole: 'advisor',
        senderId: advisorId,
        senderName: advisorName,
        text: 'Marked this ticket as resolved. Please reply directly to this thread if you still need assistance.',
        timestamp: now,
        action: 'resolved',
      });
    }

    return {
      ...ticket,
      status: markResolved ? ('resolved' as const) : ('in_progress' as const),
      updatedAt: now,
      resolvedAt: markResolved ? now : null,
      resolvedBy: markResolved ? { employeeId: advisorId, name: advisorName } : null,
      messages: newMessages,
    };
  });

  return persistTickets(updated);
}

export function addStudentReply(
  ticketId: string,
  studentRollNo: string,
  studentName: string,
  replyText: string
): Ticket[] {
  const tickets = getTickets();
  const now = new Date().toISOString();
  const trimmed = replyText.trim();
  if (!trimmed) return tickets;

  const updated = tickets.map((ticket) => {
    if (ticket.id !== ticketId) return ticket;

    const wasResolved = ticket.status === 'resolved';
    const nextStatus = wasResolved ? ('reopened' as const) : ticket.status;
    const nextReopenCount = wasResolved ? ticket.reopenCount + 1 : ticket.reopenCount;

    const newMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderRole: 'student' as const,
      senderId: studentRollNo,
      senderName: studentName,
      text: trimmed,
      timestamp: now,
      action: wasResolved ? ('reopened' as const) : undefined,
    };

    return {
      ...ticket,
      status: nextStatus,
      reopenCount: nextReopenCount,
      updatedAt: now,
      resolvedAt: wasResolved ? null : ticket.resolvedAt,
      resolvedBy: wasResolved ? null : ticket.resolvedBy,
      messages: [...ticket.messages, newMessage],
    };
  });

  return persistTickets(updated);
}

export function resetToDemoData(): Ticket[] {
  const seedTickets = createSeedTickets();
  localStorage.setItem(KEYS.TICKET_SEQ, '1004');
  return persistTickets(seedTickets);
}

export function clearAllTickets(): Ticket[] {
  return persistTickets([]);
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
