import React, { useEffect, useState } from 'react';
import { ArrowRight, GraduationCap, ShieldCheck, UserCheck } from 'lucide-react';
import {
  AdvisorCredentials,
  StudentCredentials,
  UserRole,
} from '../types';
import {
  getLastAdvisorCredentials,
  getLastStudentCredentials,
  getSavedAdvisors,
  getSavedStudents,
} from '../lib/storage';
import { DEMO_COUNSELLORS } from '../lib/counsellors';

const CAMPUS_IMAGE_PATH = '/src/assets/images/campus_advising_library_1797064010734.jpg';

interface LoginScreenProps {
  initialRole?: UserRole;
  onStudentLogin: (rollNo: string, name: string) => void;
  onAdvisorLogin: (employeeId: string, name: string) => void;
  onCounsellorLogin: (counsellorId: string, name: string) => void;
}

export function LoginScreen({
  initialRole = 'student',
  onStudentLogin,
  onAdvisorLogin,
  onCounsellorLogin,
}: LoginScreenProps) {
  const [role, setRole] = useState<UserRole>(initialRole);
  const [imageError, setImageError] = useState(false);

  // Student form fields (pre-filled from remembered localStorage credentials)
  const [studentRollNo, setStudentRollNo] = useState('');
  const [studentName, setStudentName] = useState('');
  const [studentRestored, setStudentRestored] = useState(false);
  const [savedStudents, setSavedStudents] = useState<StudentCredentials[]>([]);

  // Advisor form fields (pre-filled from remembered localStorage credentials)
  const [advisorId, setAdvisorId] = useState('');
  const [advisorName, setAdvisorName] = useState('');
  const [advisorRestored, setAdvisorRestored] = useState(false);
  const [counsellorId, setCounsellorId] = useState(DEMO_COUNSELLORS[0]?.id ?? '');
  const [savedAdvisors, setSavedAdvisors] = useState<AdvisorCredentials[]>([]);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRole(initialRole);
  }, [initialRole]);

  useEffect(() => {
    const lastStudent = getLastStudentCredentials();
    if (lastStudent) {
      setStudentRollNo(lastStudent.rollNo);
      setStudentName(lastStudent.name);
      setStudentRestored(true);
    }
    const lastAdvisor = getLastAdvisorCredentials();
    if (lastAdvisor) {
      setAdvisorId(lastAdvisor.employeeId);
      setAdvisorName(lastAdvisor.name);
      setAdvisorRestored(true);
    }
    setSavedStudents(getSavedStudents());
    setSavedAdvisors(getSavedAdvisors());
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (role === 'student') {
      if (!studentRollNo.trim() || !studentName.trim()) {
        setError('Please enter both your Student Roll No. and Full Name.');
        return;
      }
      onStudentLogin(studentRollNo, studentName);
    } else if (role === 'advisor') {
      if (!advisorId.trim() || !advisorName.trim()) {
        setError('Please enter both your Advisor Employee ID and Full Name.');
        return;
      }
      onAdvisorLogin(advisorId, advisorName);
    } else {
      const counsellor = DEMO_COUNSELLORS.find((item) => item.id === counsellorId);
      if (!counsellor) { setError('Select a counsellor demo profile.'); return; }
      onCounsellorLogin(counsellor.id, counsellor.name);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left Architectural Editorial Column */}
      <div className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-slate-900">
        {!imageError ? (
          <img
            src={CAMPUS_IMAGE_PATH}
            alt="Meridian university academic advising atrium"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/15" />

        <div className="absolute inset-0 p-10 flex flex-col justify-between text-white">
          <div className="flex items-center gap-2.5">
            <GraduationCap className="w-6 h-6 text-blue-300 shrink-0" aria-hidden="true" />
            <span className="font-display text-lg font-semibold tracking-tight whitespace-nowrap">
              Meridian Advisement
            </span>
          </div>

          <div className="max-w-md space-y-4">
            <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-balance">
              Direct student support and academic risk tracking in one connected ledger.
            </h1>
            <p className="text-sm leading-relaxed text-slate-200">
              Students log academic, attendance, or wellbeing issues directly to advisors. Every reply, resolution, and reopened thread updates the live Risk Summary automatically.
            </p>
            <div className="pt-4 border-t border-white/15 flex items-center gap-6 text-xs text-slate-300">
              <span>Saved local login</span>
              <span aria-hidden="true">·</span>
              <span>Live ticket threads</span>
              <span aria-hidden="true">·</span>
              <span>Dynamic risk scoring</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Sign-In Form Workspace */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16">
        <div className="w-full max-w-lg mx-auto">
          {/* Mobile brand mark */}
          <div className="flex lg:hidden items-center gap-2.5 mb-8">
            <GraduationCap className="w-6 h-6 text-blue-700 shrink-0" aria-hidden="true" />
            <span className="font-display text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap">
              Meridian Advisement
            </span>
          </div>

          <div className="mb-8">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 text-balance">
              Sign in to your portal
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Your credentials are remembered on this device for your next login.
            </p>
          </div>

          {/* Interactive Role Segmented Control */}
          <div
            role="tablist"
            aria-label="Select portal role"
            className="grid grid-cols-3 gap-1 p-1 bg-slate-200/75 rounded-lg mb-7"
          >
            <button
              type="button"
              role="tab"
              aria-selected={role === 'student'}
              onClick={() => {
                setRole('student');
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                role === 'student'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Student Portal</span>
            </button>
            <button type="button" role="tab" aria-selected={role === 'counsellor'} onClick={() => { setRole('counsellor'); setError(null); }} className={`flex items-center justify-center gap-2 py-2.5 px-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${role === 'counsellor' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}>
              <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" /><span>Counsellor</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={role === 'advisor'}
              onClick={() => {
                setRole('advisor');
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                role === 'advisor'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Advisor Portal</span>
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5"
          >
            {role === 'student' ? (
              <>
                <div className="flex items-center justify-between gap-4">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Student Identification
                  </h3>
                  {studentRestored && (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
                      <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Remembered from last login</span>
                    </span>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="student-roll-no"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Student Roll No.
                  </label>
                  <input
                    id="student-roll-no"
                    type="text"
                    value={studentRollNo}
                    onChange={(e) => {
                      setStudentRollNo(e.target.value);
                      setStudentRestored(false);
                    }}
                    placeholder="e.g. CS2024-042"
                    autoComplete="username"
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="student-name"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Student Full Name
                  </label>
                  <input
                    id="student-name"
                    type="text"
                    value={studentName}
                    onChange={(e) => {
                      setStudentName(e.target.value);
                      setStudentRestored(false);
                    }}
                    placeholder="e.g. Aarav Sharma"
                    autoComplete="name"
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                  />
                </div>
              </>
            ) : role === 'advisor' ? (
              <>
                <div className="flex items-center justify-between gap-4">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Advisor Identification
                  </h3>
                  {advisorRestored && (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
                      <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Remembered from last login</span>
                    </span>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="advisor-emp-id"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Employee ID
                  </label>
                  <input
                    id="advisor-emp-id"
                    type="text"
                    value={advisorId}
                    onChange={(e) => {
                      setAdvisorId(e.target.value);
                      setAdvisorRestored(false);
                    }}
                    placeholder="e.g. FAC-1084"
                    autoComplete="username"
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="advisor-name"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Advisor Full Name
                  </label>
                  <input
                    id="advisor-name"
                    type="text"
                    value={advisorName}
                    onChange={(e) => {
                      setAdvisorName(e.target.value);
                      setAdvisorRestored(false);
                    }}
                    placeholder="e.g. Dr. Meera Nair"
                    autoComplete="name"
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                  />
                </div>
              </>
            ) : (
              <>
                <div><h3 className="font-display text-base font-semibold text-slate-900">Counsellor Demo Access</h3><p className="mt-1 text-xs text-slate-500">Prototype-only role selection; this is not production authentication.</p></div>
                <div><label htmlFor="counsellor-profile" className="block text-sm font-medium text-slate-700 mb-1.5">Synthetic counsellor profile</label><select id="counsellor-profile" value={counsellorId} onChange={(event) => setCounsellorId(event.target.value)} className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900">{DEMO_COUNSELLORS.map((counsellor) => <option key={counsellor.id} value={counsellor.id}>{counsellor.name} · {counsellor.specialisation} ({counsellor.id})</option>)}</select></div>
              </>
            )}

            {error && (
              <p role="alert" className="text-sm text-red-700 font-medium">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full h-11 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 active:bg-blue-900 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <span>
                {role === 'student' ? 'Continue to Student Portal' : role === 'advisor' ? 'Continue to Advisor Portal' : 'Continue to Counsellor Portal'}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </form>

          {/* Saved Quick-Select Profiles */}
          {role === 'student' && savedStudents.length > 0 && (
            <div className="mt-6">
              <p className="text-xs font-medium text-slate-500 mb-2.5">
                Saved student logins (click to fill)
              </p>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white overflow-hidden">
                {savedStudents.slice(0, 4).map((student) => (
                  <button
                    key={student.rollNo}
                    type="button"
                    onClick={() => {
                      setStudentRollNo(student.rollNo);
                      setStudentName(student.name);
                      setStudentRestored(true);
                      setError(null);
                    }}
                    className="w-full px-4 py-2.5 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                  >
                    <span className="text-sm font-medium text-slate-900 truncate">
                      {student.name}
                    </span>
                    <span className="font-mono text-xs text-slate-500 shrink-0">
                      {student.rollNo}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {role === 'advisor' && savedAdvisors.length > 0 && (
            <div className="mt-6">
              <p className="text-xs font-medium text-slate-500 mb-2.5">
                Saved advisor logins (click to fill)
              </p>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-white overflow-hidden">
                {savedAdvisors.slice(0, 4).map((advisor) => (
                  <button
                    key={advisor.employeeId}
                    type="button"
                    onClick={() => {
                      setAdvisorId(advisor.employeeId);
                      setAdvisorName(advisor.name);
                      setAdvisorRestored(true);
                      setError(null);
                    }}
                    className="w-full px-4 py-2.5 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                  >
                    <span className="text-sm font-medium text-slate-900 truncate">
                      {advisor.name}
                    </span>
                    <span className="font-mono text-xs text-slate-500 shrink-0">
                      {advisor.employeeId}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
