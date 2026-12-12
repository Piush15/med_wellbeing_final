import {
  CategoryRiskMetric,
  ProblemCategory,
  RiskSummaryMetrics,
  RiskTier,
  StudentRiskProfile,
  Ticket,
} from '../types';

export const PROBLEM_CATEGORIES: ProblemCategory[] = [
  {
    id: 'mental_health_stress',
    label: 'Mental Health & Stress Support',
    baseWeight: 45,
    defaultSeverityLabel: 'Critical',
    guidanceHint: 'Priority counseling outreach, academic leave guidance, or deadline flexibility.',
  },
  {
    id: 'academic_probation',
    label: 'Academic Probation & Failing Grades',
    baseWeight: 38,
    defaultSeverityLabel: 'High',
    guidanceHint: 'Course recovery planning, tutoring referrals, and GPA standing review.',
  },
  {
    id: 'attendance_shortage',
    label: 'Attendance Shortage (< 75%)',
    baseWeight: 32,
    defaultSeverityLabel: 'High',
    guidanceHint: 'Medical condonation requests, faculty sign-off, or detention risk review.',
  },
  {
    id: 'financial_aid_hold',
    label: 'Financial Aid & Fee Hold',
    baseWeight: 30,
    defaultSeverityLabel: 'High',
    guidanceHint: 'Scholarship disbursement delays, tuition installment extensions, or exam hall holds.',
  },
  {
    id: 'faculty_grievance',
    label: 'Faculty or Classroom Grievance',
    baseWeight: 28,
    defaultSeverityLabel: 'High',
    guidanceHint: 'Assessment disputes, classroom concerns, or confidential mediation.',
  },
  {
    id: 'course_registration',
    label: 'Course Registration & Credit Conflict',
    baseWeight: 20,
    defaultSeverityLabel: 'Medium',
    guidanceHint: 'Prerequisite overrides, timetable clashes, or elective add/drop adjustments.',
  },
  {
    id: 'exam_accommodation',
    label: 'Exam Schedule & Accommodation',
    baseWeight: 18,
    defaultSeverityLabel: 'Medium',
    guidanceHint: 'Rescheduled assessments, extra-time documentation, or medical deferrals.',
  },
  {
    id: 'campus_facilities',
    label: 'Hostel, Lab, or Campus Facilities',
    baseWeight: 12,
    defaultSeverityLabel: 'Low',
    guidanceHint: 'Lab equipment access, hostel maintenance escalations, or ID card issues.',
  },
];

export function getCategoryById(id: string): ProblemCategory {
  return (
    PROBLEM_CATEGORIES.find((cat) => cat.id === id) ?? {
      id,
      label: 'General Academic Issue',
      baseWeight: 20,
      defaultSeverityLabel: 'Medium',
      guidanceHint: 'General academic advising support.',
    }
  );
}

/**
 * Dynamically calculates an individual ticket's active risk points (0–100).
 * - Base weight is determined by the selected problem category.
 * - Urgent flag adds +15 risk points.
 * - Open tickets carry 100% weight.
 * - Reopened tickets (student unsatisfied & replied back) carry 100% weight + 20 per reopen.
 * - In Progress tickets (advisor replied) drop to 65% weight while actively managed.
 * - Resolved tickets drop to 15% residual monitoring weight.
 */
export function calculateTicketRiskPoints(ticket: Ticket): number {
  const category = getCategoryById(ticket.problemCategoryId);
  const urgencyBonus = ticket.urgency === 'urgent' ? 15 : 0;
  const rawScore = category.baseWeight + urgencyBonus;

  let weighted = rawScore;
  if (ticket.status === 'open') {
    weighted = rawScore * 1.0;
  } else if (ticket.status === 'reopened') {
    weighted = rawScore * 1.0 + Math.max(1, ticket.reopenCount) * 20;
  } else if (ticket.status === 'in_progress') {
    weighted = rawScore * 0.65;
  } else if (ticket.status === 'resolved') {
    weighted = rawScore * 0.15;
  }

  return Math.min(100, Math.round(weighted));
}

export function getRiskTier(score: number): RiskTier {
  if (score >= 70) return 'high';
  if (score >= 35) return 'moderate';
  return 'low';
}

export function getRiskTierLabel(tier: RiskTier): string {
  switch (tier) {
    case 'high':
      return 'High Risk';
    case 'moderate':
      return 'Moderate Risk';
    case 'low':
      return 'Low Risk';
  }
}

export function calculateRiskSummary(tickets: Ticket[]): RiskSummaryMetrics {
  const openTickets = tickets.filter((t) => t.status === 'open').length;
  const inProgressTickets = tickets.filter((t) => t.status === 'in_progress').length;
  const reopenedTickets = tickets.filter((t) => t.status === 'reopened').length;
  const resolvedTickets = tickets.filter((t) => t.status === 'resolved').length;
  const totalTickets = tickets.length;
  const unresolvedTickets = openTickets + inProgressTickets + reopenedTickets;
  const resolutionRate = totalTickets > 0 ? Math.round((resolvedTickets / totalTickets) * 100) : 0;

  // Group tickets by student Roll No. (normalized uppercase)
  const studentMap = new Map<string, Ticket[]>();
  for (const ticket of tickets) {
    const key = ticket.studentRollNo.trim().toUpperCase();
    const list = studentMap.get(key) ?? [];
    list.push(ticket);
    studentMap.set(key, list);
  }

  const studentProfiles: StudentRiskProfile[] = [];
  for (const [, studentTickets] of studentMap.entries()) {
    // Sort student's tickets by most recently updated first
    const sorted = [...studentTickets].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );

    const latest = sorted[0];
    let cumulativeScore = 0;
    let highestTicketPoints = -1;
    let primaryIssue = latest.problemLabel;

    let openCount = 0;
    let inProgressCount = 0;
    let reopenedCount = 0;
    let resolvedCount = 0;

    for (const t of sorted) {
      const pts = calculateTicketRiskPoints(t);
      cumulativeScore += pts;
      if (pts > highestTicketPoints) {
        highestTicketPoints = pts;
        primaryIssue = t.problemLabel;
      }
      if (t.status === 'open') openCount++;
      else if (t.status === 'in_progress') inProgressCount++;
      else if (t.status === 'reopened') reopenedCount++;
      else if (t.status === 'resolved') resolvedCount++;
    }

    const riskScore = Math.min(100, Math.round(cumulativeScore));
    const riskTier = getRiskTier(riskScore);

    studentProfiles.push({
      rollNo: latest.studentRollNo,
      studentName: latest.studentName,
      totalTickets: sorted.length,
      openCount,
      inProgressCount,
      reopenedCount,
      resolvedCount,
      unresolvedCount: openCount + inProgressCount + reopenedCount,
      riskScore,
      riskTier,
      primaryIssue,
      lastUpdatedAt: latest.updatedAt,
    });
  }

  // Sort students by highest risk score first, then unresolved count, then recency
  studentProfiles.sort((a, b) => {
    if (b.riskScore !== a.riskScore) return b.riskScore - a.riskScore;
    if (b.unresolvedCount !== a.unresolvedCount) return b.unresolvedCount - a.unresolvedCount;
    return new Date(b.lastUpdatedAt).getTime() - new Date(a.lastUpdatedAt).getTime();
  });

  const highRiskStudents = studentProfiles.filter((s) => s.riskTier === 'high').length;
  const moderateRiskStudents = studentProfiles.filter((s) => s.riskTier === 'moderate').length;
  const lowRiskStudents = studentProfiles.filter((s) => s.riskTier === 'low').length;

  const campusRiskIndex =
    studentProfiles.length > 0
      ? Math.round(
          studentProfiles.reduce((acc, s) => acc + s.riskScore, 0) / studentProfiles.length
        )
      : 0;

  // Build category breakdown dynamically from tickets
  const categoryBreakdown: CategoryRiskMetric[] = PROBLEM_CATEGORIES.map((cat) => {
    const matching = tickets.filter((t) => t.problemCategoryId === cat.id);
    const activeCount = matching.filter((t) => t.status !== 'resolved').length;
    const reopenedCount = matching.filter((t) => t.status === 'reopened').length;
    const resolvedCount = matching.filter((t) => t.status === 'resolved').length;
    const totalRiskPoints = matching.reduce((sum, t) => sum + calculateTicketRiskPoints(t), 0);

    return {
      categoryId: cat.id,
      label: cat.label,
      baseWeight: cat.baseWeight,
      totalCount: matching.length,
      activeCount,
      reopenedCount,
      resolvedCount,
      totalRiskPoints,
    };
  }).sort((a, b) => {
    if (b.totalRiskPoints !== a.totalRiskPoints) return b.totalRiskPoints - a.totalRiskPoints;
    return b.totalCount - a.totalCount;
  });

  return {
    campusRiskIndex,
    totalTickets,
    openTickets,
    inProgressTickets,
    reopenedTickets,
    resolvedTickets,
    unresolvedTickets,
    resolutionRate,
    totalStudents: studentProfiles.length,
    highRiskStudents,
    moderateRiskStudents,
    lowRiskStudents,
    categoryBreakdown,
    studentProfiles,
  };
}
