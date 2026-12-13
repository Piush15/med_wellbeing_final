import { useEffect, useState } from 'react';
import {
  ActiveSession,
  EarlyWarningCategory,
  SupportAppointment,
  SupportData,
  SupportInvitation,
  SupportNotification,
} from '../types';
import { findCounsellor } from './counsellors';

const storageKey = 'meridian_v1_demo_support';
const changeEvent = 'meridian:support-data-changed';
const emptyData: SupportData = { invitations: [], appointments: [], notifications: [] };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const hasStrings = (value: Record<string, unknown>, keys: string[]) => keys.every((key) => typeof value[key] === 'string');

function readArray<T>(value: unknown, isValid: (item: Record<string, unknown>) => boolean): T[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is T => isRecord(item) && isValid(item));
}

export function getSupportData(): SupportData {
  try {
    const stored = localStorage.getItem(storageKey);
    if (!stored) return emptyData;
    const parsed = JSON.parse(stored) as Partial<SupportData>;
    return {
      invitations: readArray<SupportInvitation>(parsed.invitations, (item) => hasStrings(item, ['id', 'studentId', 'studentName', 'counsellorId', 'specialisation', 'referralNote', 'sentAt', 'status', 'advisorId', 'advisorName'])),
      appointments: readArray<SupportAppointment>(parsed.appointments, (item) => hasStrings(item, ['id', 'studentId', 'studentName', 'counsellorId', 'counsellorName', 'specialisation', 'date', 'time', 'status', 'advisorReference', 'invitationId', 'createdAt'])),
      notifications: readArray<SupportNotification>(parsed.notifications, (item) => hasStrings(item, ['id', 'recipientRole', 'recipientId', 'title', 'message', 'createdAt', 'relatedId']) && ['student', 'advisor', 'counsellor'].includes(String(item.recipientRole))),
    };
  } catch {
    return emptyData;
  }
}

function saveSupportData(data: SupportData): void {
  localStorage.setItem(storageKey, JSON.stringify(data));
  window.dispatchEvent(new Event(changeEvent));
}

export function useSupportData(): SupportData {
  const [data, setData] = useState<SupportData>(() => getSupportData());
  useEffect(() => {
    const refresh = () => setData(getSupportData());
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) refresh();
    };
    window.addEventListener(changeEvent, refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(changeEvent, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  return data;
}

function makeNotification(
  recipientRole: SupportNotification['recipientRole'],
  recipientId: string,
  title: string,
  message: string,
  relatedId: string
): SupportNotification {
  return {
    id: `N-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    recipientRole,
    recipientId,
    title,
    message,
    createdAt: new Date().toISOString(),
    relatedId,
  };
}

export function createSupportInvitation(input: {
  studentId: string;
  counsellorId: string;
  specialisation: SupportInvitation['specialisation'];
  referralNote: string;
  advisor: ActiveSession;
  priority: EarlyWarningCategory;
}): SupportInvitation {
  const counsellor = findCounsellor(input.counsellorId);
  if (!counsellor || counsellor.specialisation !== input.specialisation) {
    throw new Error('Choose a counsellor from the selected specialisation.');
  }
  const current = getSupportData();
  const invitation: SupportInvitation = {
    id: `INV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    studentId: input.studentId,
    studentName: `Synthetic Student ${input.studentId}`,
    counsellorId: counsellor.id,
    specialisation: input.specialisation,
    referralNote: input.referralNote.trim(),
    sentAt: new Date().toISOString(),
    status: 'Pending',
    advisorId: input.advisor.id,
    advisorName: input.advisor.name,
    priority: input.priority,
  };
  saveSupportData({
    ...current,
    invitations: [invitation, ...current.invitations],
    notifications: [
      makeNotification('student', input.studentId, 'New support invitation', `${counsellor.specialisation} invitation from ${input.advisor.name}.`, invitation.id),
      makeNotification('counsellor', counsellor.id, 'New referral', `${invitation.studentName} has a new ${counsellor.specialisation} referral.`, invitation.id),
      ...current.notifications,
    ],
  });
  return invitation;
}

export function acceptSupportInvitation(invitationId: string, studentId: string): void {
  const current = getSupportData();
  const invitation = current.invitations.find((item) => item.id === invitationId && item.studentId.toUpperCase() === studentId.toUpperCase());
  if (!invitation || invitation.status !== 'Pending') return;
  saveSupportData({
    ...current,
    invitations: current.invitations.map((item) => item.id === invitationId ? { ...item, status: 'Accepted' } : item),
  });
}

export function bookSupportAppointment(invitationId: string, studentId: string, slot: { date: string; time: string }): SupportAppointment {
  const current = getSupportData();
  const invitation = current.invitations.find((item) => item.id === invitationId && item.studentId.toUpperCase() === studentId.toUpperCase());
  if (!invitation || invitation.status !== 'Accepted') throw new Error('Accept this invitation before choosing a slot.');
  const counsellor = findCounsellor(invitation.counsellorId);
  if (!counsellor || !counsellor.availableSlots.some((available) => available.date === slot.date && available.time === slot.time)) {
    throw new Error('That appointment slot is not available. Choose one of the listed times.');
  }
  if (current.appointments.some((appointment) => appointment.counsellorId === counsellor.id && appointment.date === slot.date && appointment.time === slot.time && !['Cancelled', 'Declined'].includes(appointment.status))) {
    throw new Error('That counsellor and time slot has just been booked. Choose another slot.');
  }
  const appointment: SupportAppointment = {
    id: `APT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    studentId: invitation.studentId,
    studentName: `Synthetic Student ${invitation.studentId}`,
    counsellorId: counsellor.id,
    counsellorName: counsellor.name,
    specialisation: invitation.specialisation,
    date: slot.date,
    time: slot.time,
    status: 'Pending',
    priority: invitation.priority,
    advisorReference: invitation.advisorId,
    invitationId: invitation.id,
    createdAt: new Date().toISOString(),
  };
  saveSupportData({
    invitations: current.invitations.map((item) => item.id === invitationId ? { ...item, status: 'Booked' } : item),
    appointments: [appointment, ...current.appointments],
    notifications: [
      makeNotification('counsellor', counsellor.id, 'Appointment booked', `${appointment.studentName} booked ${appointment.date} at ${appointment.time}.`, appointment.id),
      makeNotification('advisor', invitation.advisorId, 'Appointment booked', `${appointment.studentName} requested ${counsellor.name} for ${appointment.date} at ${appointment.time}.`, appointment.id),
      ...current.notifications,
    ],
  });
  return appointment;
}

const reserved = (appointment: SupportAppointment) => !['Cancelled', 'Declined'].includes(appointment.status);

function updateAppointment(appointmentId: string, counsellorId: string, update: (appointment: SupportAppointment) => SupportAppointment, title: string, message: string): void {
  const current = getSupportData();
  const appointment = current.appointments.find((item) => item.id === appointmentId && item.counsellorId === counsellorId);
  if (!appointment) throw new Error('Appointment not found in this counsellor demo account.');
  const updated = update(appointment);
  const invitation = current.invitations.find((item) => item.id === appointment.invitationId);
  const notices = [
    makeNotification('student', appointment.studentId, title, message, appointment.id),
    makeNotification('advisor', invitation?.advisorId ?? appointment.advisorReference, title, message, appointment.id),
    makeNotification('counsellor', counsellorId, title, message, appointment.id),
  ];
  saveSupportData({
    ...current,
    appointments: current.appointments.map((item) => item.id === appointmentId ? updated : item),
    invitations: current.invitations.map((item) => item.id === appointment.invitationId && updated.status === 'Declined' ? { ...item, status: 'Declined' } : item),
    notifications: [...notices, ...current.notifications],
  });
}

export function updateSupportAppointmentStatus(appointmentId: string, counsellorId: string, status: 'Confirmed' | 'Declined' | 'Completed' | 'Cancelled'): void {
  const titles = { Confirmed: 'Appointment accepted', Declined: 'Appointment declined', Completed: 'Appointment completed', Cancelled: 'Appointment cancelled' };
  updateAppointment(appointmentId, counsellorId, (appointment) => ({ ...appointment, status }), titles[status], `Appointment ${appointmentId} is now ${status.toLowerCase()}.`);
}

export function rescheduleSupportAppointment(appointmentId: string, counsellorId: string, slot: { date: string; time: string }): void {
  const current = getSupportData();
  const appointment = current.appointments.find((item) => item.id === appointmentId && item.counsellorId === counsellorId);
  const counsellor = findCounsellor(counsellorId);
  if (!appointment || !counsellor?.availableSlots.some((item) => item.date === slot.date && item.time === slot.time)) throw new Error('Choose an available slot for this counsellor.');
  if (current.appointments.some((item) => item.id !== appointmentId && item.counsellorId === counsellorId && item.date === slot.date && item.time === slot.time && reserved(item))) throw new Error('That slot is already reserved. Choose another time.');
  updateAppointment(appointmentId, counsellorId, (item) => ({ ...item, ...slot, status: 'Rescheduled' }), 'Appointment rescheduled', `Appointment ${appointmentId} was rescheduled to ${slot.date} at ${slot.time}.`);
}

export function requestStudentFollowUp(appointmentId: string, counsellorId: string, note: string): void {
  const current = getSupportData();
  const appointment = current.appointments.find((item) => item.id === appointmentId && item.counsellorId === counsellorId);
  if (!appointment) throw new Error('Appointment not found in this counsellor demo account.');
  const invitation = current.invitations.find((item) => item.id === appointment.invitationId);
  saveSupportData({ ...current, notifications: [
    makeNotification('student', appointment.studentId, 'Counsellor follow-up requested', note || `${appointment.counsellorName} has requested a follow-up.`, appointment.id),
    makeNotification('advisor', invitation?.advisorId ?? appointment.advisorReference, 'Follow-up requested', `A follow-up was requested for ${appointment.studentName}.`, appointment.id),
    makeNotification('counsellor', counsellorId, 'Follow-up request sent', `Follow-up request sent for ${appointment.studentName}.`, appointment.id),
    ...current.notifications,
  ] });
}
