import { useMemo, useState } from 'react';
import { CalendarCheck2, CalendarClock, UserRound } from 'lucide-react';
import { ActiveSession } from '../types';
import { findCounsellor } from '../lib/counsellors';
import { acceptSupportInvitation, bookSupportAppointment, useSupportData } from '../lib/support';

const dateLabel = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

export function SupportInvitations({ session }: { session: ActiveSession }) {
  const data = useSupportData();
  const [selectedSlots, setSelectedSlots] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [confirmedId, setConfirmedId] = useState<string | null>(null);
  const invitations = useMemo(
    () => data.invitations.filter((invitation) => invitation.studentId.toUpperCase() === session.id.toUpperCase()),
    [data.invitations, session.id]
  );
  const notifications = data.notifications.filter((notification) => notification.recipientRole === 'student' && notification.recipientId.toUpperCase() === session.id.toUpperCase());
  const appointments = data.appointments.filter((appointment) => appointment.studentId.toUpperCase() === session.id.toUpperCase());

  const handleBook = (invitationId: string) => {
    setError(null);
    const [date, time] = (selectedSlots[invitationId] ?? '').split('|');
    if (!date || !time) {
      setError('Choose an available appointment time first.');
      return;
    }
    try {
      bookSupportAppointment(invitationId, session.id, { date, time });
      setConfirmedId(invitationId);
    } catch (bookingError) {
      setError(bookingError instanceof Error ? bookingError.message : 'The appointment could not be booked.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-6 py-8">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">Recommended Support</h1>
        <p className="mt-1.5 text-sm text-slate-600">Support invitations and appointment details for your synthetic demonstration account.</p>
      </div>
      <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-xs leading-relaxed text-sky-950">
        Synthetic demonstration data only. These invitations are optional and do not represent a diagnosis or real university service.
      </div>
      {notifications.length > 0 && <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-display text-base font-semibold text-slate-900">In-app notifications</h2>
        <ul className="mt-3 space-y-2">{notifications.slice(0, 5).map((notification) => <li key={notification.id} className="rounded-lg bg-slate-50 p-3 text-sm"><p className="font-medium text-slate-800">{notification.title}</p><p className="mt-0.5 text-xs text-slate-600">{notification.message}</p></li>)}</ul>
      </div>}
      {invitations.length === 0 ? <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">There are no support invitations for synthetic student ID <span className="font-mono">{session.id}</span>.</div> : (
        <div className="space-y-4">
          {invitations.map((invitation) => {
            const counsellor = findCounsellor(invitation.counsellorId);
            const busy = new Set(data.appointments.filter((appointment) => appointment.counsellorId === invitation.counsellorId && !['Cancelled', 'Declined'].includes(appointment.status)).map((appointment) => `${appointment.date}|${appointment.time}`));
            const availableSlots = counsellor?.availableSlots.filter((slot) => !busy.has(`${slot.date}|${slot.time}`)) ?? [];
            const appointment = appointments.find((item) => item.invitationId === invitation.id);
            return <section key={invitation.id} className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{invitation.status === 'Booked' ? 'Appointment invitation' : 'Support invitation'} · synthetic</p><h2 className="mt-1 font-display text-lg font-semibold text-slate-900">{invitation.specialisation}</h2><p className="mt-1 text-xs text-slate-500">Sent by {invitation.advisorName} · {new Date(invitation.sentAt).toLocaleString()}</p></div>
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">{invitation.status}</span>
              </div>
              <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">{invitation.referralNote}</p>
              {counsellor && <div className="mt-4 rounded-lg border border-slate-200 p-4">
                <div className="flex items-start gap-3"><div className="rounded-full bg-blue-50 p-2 text-blue-700"><UserRound className="h-4 w-4" /></div><div><h3 className="text-sm font-semibold text-slate-900">{counsellor.name} <span className="font-mono text-xs font-normal text-slate-500">{counsellor.id}</span></h3><p className="mt-0.5 text-xs text-blue-800">{counsellor.specialisation} · {counsellor.availabilityStatus}</p><p className="mt-2 text-sm leading-relaxed text-slate-600">{counsellor.description}</p><p className="mt-3 text-xs font-medium text-slate-700">Available demo slots</p><p className="mt-1 text-xs text-slate-500">{(counsellor.availableSlots.filter((slot) => !busy.has(`${slot.date}|${slot.time}`)).slice(0, 4).map((slot) => `${dateLabel(slot.date)} · ${slot.time}`).join('  /  ')) || 'No slots currently available'}</p></div></div>
              </div>}
              {invitation.status === 'Pending' && <button type="button" onClick={() => acceptSupportInvitation(invitation.id, session.id)} className="mt-4 h-10 rounded-lg bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800">Accept invitation</button>}
              {invitation.status === 'Accepted' && <div className="mt-4">
                <label htmlFor={`slot-${invitation.id}`} className="block text-sm font-medium text-slate-800">Choose an available appointment slot</label>
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-500"><CalendarClock className="h-4 w-4" />Availability updates when another student books.</div>
                {availableSlots.length === 0 ? <p className="mt-3 text-sm text-slate-600">No times are currently available. Please contact your advisor for another invitation.</p> : <>
                  <select id={`slot-${invitation.id}`} value={selectedSlots[invitation.id] ?? ''} onChange={(event) => setSelectedSlots((current) => ({ ...current, [invitation.id]: event.target.value }))} className="mt-3 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900">
                    <option value="">Select a date and time</option>
                    {availableSlots.map((slot) => <option key={`${slot.date}|${slot.time}`} value={`${slot.date}|${slot.time}`}>{dateLabel(slot.date)} · {slot.time}</option>)}
                  </select>
                  <button type="button" onClick={() => handleBook(invitation.id)} className="mt-3 h-10 rounded-lg bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800">Confirm appointment</button>
                </>}
              </div>}
              {appointment && <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950" role="status"><div className="flex items-center gap-2 font-semibold"><CalendarCheck2 className="h-4 w-4" />Appointment status</div><p className="mt-1 text-xs">{counsellor?.name} · {dateLabel(appointment.date)} · {appointment.time} · {appointment.status}</p></div>}
              {confirmedId === invitation.id && !appointment && <p className="mt-3 text-xs text-emerald-800" role="status">Appointment booked and local notifications sent.</p>}
            </section>;
          })}
        </div>
      )}
      {appointments.length > 0 && <section className="rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-display text-base font-semibold text-slate-900">My appointments</h2><ul className="mt-3 space-y-2">{appointments.map((appointment) => <li key={appointment.id} className="text-sm text-slate-700">{appointment.counsellorName} · {dateLabel(appointment.date)} · {appointment.time} · {appointment.status}</li>)}</ul></section>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </div>
  );
}
