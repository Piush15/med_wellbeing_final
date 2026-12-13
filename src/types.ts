export type UserRole = 'student' | 'advisor' | 'counsellor';

export interface StudentCredentials {
  rollNo: string;
  name: string;
  lastLoginAt?: string;
}

export interface AdvisorCredentials {
  employeeId: string;
  name: string;
  lastLoginAt?: string;
}

export interface ActiveSession {
  role: UserRole;
  id: string; // Student Roll No. or Advisor Employee ID
  name: string;
}

export type TicketStatus = 'open' | 'in_progress' | 'reopened' | 'resolved';
export type TicketUrgency = 'standard' | 'urgent';
export type RiskTier = 'high' | 'moderate' | 'low';
export type EarlyWarningCategory = 'High' | 'Medium' | 'Low';

export interface SyntheticActivityMetric {
  label: string;
  value: number;
  unit: string;
}

export interface ModelContribution {
  indicator: string;
  label: string;
  value: number;
  unit: string;
  standardized_value: number;
  coefficient: number;
  contribution_log_odds: number;
  direction: 'increases' | 'decreases' | 'does not change';
}

export interface EarlyWarningPrediction {
  student_id: string;
  risk_probability: number;
  risk_category: EarlyWarningCategory;
  activity_metrics: Record<string, SyntheticActivityMetric>;
  top_contributing_indicators: ModelContribution[];
  explanation: string;
  explanation_method: string;
  model_version: string;
  data_notice: string;
}

export interface EarlyWarningExport {
  schema_version: string;
  data_notice: string;
  model_version: string;
  risk_category_thresholds: Record<string, string>;
  explanation_method: string;
  predictions: EarlyWarningPrediction[];
}

export interface DemoFollowUp {
  id: string;
  studentId: string;
  advisor: string;
  date: string;
  status: 'Open' | 'Completed';
  selectedAction: string;
}

export type SupportSpecialisation =
  | 'Academic Counselling'
  | 'Medical Assistance'
  | 'Mental Health and Wellbeing'
  | 'Career Counselling'
  | 'Financial Assistance'
  | 'Personal Counselling';

export interface CounsellorSlot {
  date: string;
  time: string;
}

export interface DemoCounsellor {
  id: string;
  name: string;
  specialisation: SupportSpecialisation;
  description: string;
  availabilityStatus: 'Available' | 'Limited availability';
  availableSlots: CounsellorSlot[];
}

export type SupportInvitationStatus = 'Pending' | 'Accepted' | 'Booked' | 'Declined';

export interface SupportInvitation {
  id: string;
  studentId: string;
  studentName: string;
  counsellorId: string;
  specialisation: SupportSpecialisation;
  referralNote: string;
  sentAt: string;
  status: SupportInvitationStatus;
  advisorId: string;
  advisorName: string;
  priority: EarlyWarningCategory;
}

export interface SupportAppointment {
  id: string;
  studentId: string;
  studentName: string;
  counsellorId: string;
  counsellorName: string;
  specialisation: SupportSpecialisation;
  date: string;
  time: string;
  status: 'Pending' | 'Confirmed' | 'Declined' | 'Reschedule Requested' | 'Rescheduled' | 'Completed' | 'Cancelled';
  priority: EarlyWarningCategory;
  advisorReference: string;
  invitationId: string;
  createdAt: string;
}

export interface SupportNotification {
  id: string;
  recipientRole: 'student' | 'counsellor' | 'advisor';
  recipientId: string;
  title: string;
  message: string;
  createdAt: string;
  relatedId: string;
}

export interface SupportData {
  invitations: SupportInvitation[];
  appointments: SupportAppointment[];
  notifications: SupportNotification[];
}

export interface ProblemCategory {
  id: string;
  label: string;
  baseWeight: number; // Contributes directly to dynamic Risk Summary score
  defaultSeverityLabel: 'Critical' | 'High' | 'Medium' | 'Low';
  guidanceHint: string;
}

export interface TicketMessage {
  id: string;
  senderRole: 'student' | 'advisor' | 'system';
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
  action?: 'reopened' | 'resolved';
}

export interface Ticket {
  id: string;
  studentRollNo: string;
  studentName: string;
  problemCategoryId: string;
  problemLabel: string;
  courseOrRef: string;
  urgency: TicketUrgency;
  status: TicketStatus;
  reopenCount: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  resolvedBy: {
    employeeId: string;
    name: string;
  } | null;
  messages: TicketMessage[];
}

export interface StudentRiskProfile {
  rollNo: string;
  studentName: string;
  totalTickets: number;
  openCount: number;
  inProgressCount: number;
  reopenedCount: number;
  resolvedCount: number;
  unresolvedCount: number;
  riskScore: number; // 0 to 100
  riskTier: RiskTier;
  primaryIssue: string;
  lastUpdatedAt: string;
}

export interface CategoryRiskMetric {
  categoryId: string;
  label: string;
  baseWeight: number;
  totalCount: number;
  activeCount: number;
  reopenedCount: number;
  resolvedCount: number;
  totalRiskPoints: number;
}

export interface RiskSummaryMetrics {
  campusRiskIndex: number;
  totalTickets: number;
  openTickets: number;
  inProgressTickets: number;
  reopenedTickets: number;
  resolvedTickets: number;
  unresolvedTickets: number;
  resolutionRate: number;
  totalStudents: number;
  highRiskStudents: number;
  moderateRiskStudents: number;
  lowRiskStudents: number;
  categoryBreakdown: CategoryRiskMetric[];
  studentProfiles: StudentRiskProfile[];
}
