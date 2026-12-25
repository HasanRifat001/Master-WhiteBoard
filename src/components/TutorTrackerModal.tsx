import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { buildScannableQr } from '../lib/shareUrl';
import { jsPDF } from 'jspdf';
import {
  AlertCircle,
  Bell,
  BookOpen,
  CalendarCheck,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  LogIn,
  LogOut,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { StudentReportCardModal } from './StudentReportCardModal';
import {
  buildMailtoUrl,
  buildMonthlyAttendanceCsv,
  buildWhatsAppUrl,
  clampFee,
  clampStr,
  cloudDeleteBatch,
  cloudDeletePayment,
  cloudDeleteStudent,
  cloudUpsertBatch,
  cloudUpsertPayment,
  cloudUpsertSession,
  cloudUpsertStudent,
  currentMonthIso,
  downloadTextFile,
  formatMonthLabel,
  getPaymentId,
  getSessionId,
  getStudentPendingMonths,
  loadLocalTutorData,
  makeSafeId,
  normalizeBdPhone,
  prevMonthIso,
  purgeExpiredTrash,
  saveLocalTutorData,
  SEVEN_DAYS_MS,
  syncLocalAndCloud,
  todayIso,
  type TutorBatch,
  type TutorDataset,
  type TutorPayment,
  type TutorSession,
  type TutorStudent,
} from '../lib/tutorStore';

export interface TutorTrackerModalProps {
  open: boolean;
  onClose: () => void;
  activeMcqUrl?: string;
  activeMcqQuestion?: string;
  initialTab?: TutorTab;
  selectedBatchIdOverride?: string;
  autoOpenAddStudent?: boolean;
  onActiveBatchChange?: (batchId: string, batchName: string) => void;
  onDataChanged?: () => void;
  onOpenMcq?: () => void;
  onNotifyToast?: (msg: string) => void;
}

type TutorTab = 'students' | 'attendance' | 'fees' | 'reports' | 'mcq' | 'trash';

interface NotifyQueueItem {
  studentId: string;
  name: string;
  parentPhone: string;
  recipientLabel?: string;
  email: string;
  subject: string;
  message: string;
  eventType: 'absent' | 'fee_reminder' | 'monthly_csv' | 'mcq_link';
  status?: 'sent' | 'failed' | 'manual' | 'skipped';
}

interface NotifyConfigStatus {
  whatsappAuto: boolean;
  emailAuto: boolean;
  webhookAuto: boolean;
}

function daysLeftInTrash(deletedAt: number): string {
  const remaining = Math.max(0, deletedAt + SEVEN_DAYS_MS - Date.now());
  const days = Math.floor(remaining / (24 * 60 * 60 * 1000));
  const hours = Math.floor((remaining % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  if (days > 0) return `${days}d ${hours}h left`;
  return `${hours}h left`;
}

export const TutorTrackerModal: React.FC<TutorTrackerModalProps> = ({
  open,
  onClose,
  activeMcqUrl = '',
  activeMcqQuestion = '',
  initialTab,
  selectedBatchIdOverride,
  autoOpenAddStudent,
  onActiveBatchChange,
  onDataChanged,
  onOpenMcq,
  onNotifyToast,
}) => {
  const [data, setData] = useState<TutorDataset>(() => loadLocalTutorData());
  const [tab, setTab] = useState<TutorTab>('students');
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [notifyCfg, setNotifyCfg] = useState<NotifyConfigStatus>({
    whatsappAuto: false,
    emailAuto: false,
    webhookAuto: false,
  });

  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');

  // Batch form
  const [showBatchForm, setShowBatchForm] = useState(false);
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [batchName, setBatchName] = useState('');
  const [batchSubject, setBatchSubject] = useState('Physics');
  const [batchSchedule, setBatchSchedule] = useState('');
  const [batchFee, setBatchFee] = useState('1500');

  // Student form
  const [showStudentForm, setShowStudentForm] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [stName, setStName] = useState('');
  const [stSchool, setStSchool] = useState('');
  const [stAddress, setStAddress] = useState('');
  const [stEmail, setStEmail] = useState('');
  const [stPhone, setStPhone] = useState('');
  const [stParentPhone, setStParentPhone] = useState('');
  const [stFee, setStFee] = useState('1500');
  const [stBatchId, setStBatchId] = useState('');
  const [stJoinedAt, setStJoinedAt] = useState(todayIso());
  const [confirmTrashId, setConfirmTrashId] = useState<string | null>(null);
  const [confirmPurgeId, setConfirmPurgeId] = useState<string | null>(null);

  // Attendance tab
  const [attDate, setAttDate] = useState(todayIso());
  const [attHeld, setAttHeld] = useState(true);
  const [attTopic, setAttTopic] = useState('');
  const [attMarks, setAttMarks] = useState<Record<string, 'present' | 'absent'>>({});

  // Fees tab
  const [feeMonth, setFeeMonth] = useState(currentMonthIso());
  const [editingFeeStudentId, setEditingFeeStudentId] = useState<string | null>(null);
  const [draftFeeTotal, setDraftFeeTotal] = useState('');
  const [draftFeePaid, setDraftFeePaid] = useState('');
  const [draftFeeDate, setDraftFeeDate] = useState('');
  const [draftFeeNote, setDraftFeeNote] = useState('');

  // Reports tab
  const [reportMonth, setReportMonth] = useState(currentMonthIso());
  const [reportStudent, setReportStudent] = useState<TutorStudent | null>(null);

  // MCQ Share tab
  const [mcqUrlInput, setMcqUrlInput] = useState(activeMcqUrl);
  const [mcqQrDataUrl, setMcqQrDataUrl] = useState('');
  const [mcqCustomMsg, setMcqCustomMsg] = useState('');
  const [mcqTargetMode, setMcqTargetMode] = useState<'present' | 'all'>('present');
  const [lastSavedPresentCount, setLastSavedPresentCount] = useState<number>(0);

  // Notification queue drawer / result
  const [notifyQueue, setNotifyQueue] = useState<NotifyQueueItem[]>([]);
  const [notifyTitle, setNotifyTitle] = useState('');
  const [dispatching, setDispatching] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
  const [inlineMsg, setInlineMsg] = useState('');

  const importRef = useRef<HTMLInputElement | null>(null);

  const toast = (msg: string) => {
    setInlineMsg(msg);
    onNotifyToast?.(msg);
    setTimeout(() => setInlineMsg((prev) => (prev === msg ? '' : prev)), 4000);
  };

  // Sync external MCQ URL when updated
  useEffect(() => {
    if (activeMcqUrl) setMcqUrlInput(activeMcqUrl);
  }, [activeMcqUrl]);

  // Honor external open intents (e.g. jump directly to Add Student or Live MCQ Share)
  useEffect(() => {
    if (!open) return;
    if (initialTab) setTab(initialTab);
    if (selectedBatchIdOverride && data.batches.some((b) => b.id === selectedBatchIdOverride)) {
      setSelectedBatchId(selectedBatchIdOverride);
    }
    if (autoOpenAddStudent) {
      setTab('students');
      if (data.batches.length > 0) {
        const b = data.batches.find((x) => x.id === (selectedBatchIdOverride || selectedBatchId)) || data.batches[0];
        setEditingStudentId(null);
        setStName('');
        setStSchool('');
        setStAddress('');
        setStEmail('');
        setStPhone('');
        setStParentPhone('');
        setStBatchId(b.id);
        setStFee(String(b.defaultFee));
        setStJoinedAt(todayIso());
        setShowStudentForm(true);
      } else {
        setShowBatchForm(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTab, selectedBatchIdOverride, autoOpenAddStudent]);

  // Inform parent of selected batch changes
  useEffect(() => {
    const found = data.batches.find((b) => b.id === selectedBatchId);
    if (found) onActiveBatchChange?.(found.id, found.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBatchId, data.batches]);

  // Generate QR for MCQ link
  useEffect(() => {
    const clean = mcqUrlInput.trim();
    if (!clean) {
      setMcqQrDataUrl('');
      return;
    }
    let cancelled = false;
    buildScannableQr(clean, 260)
      .then((url) => {
        if (!cancelled) setMcqQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setMcqQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [mcqUrlInput]);

  // Check server notification capability status
  useEffect(() => {
    if (!open) return;
    fetch('/api/tutor/notify/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: NotifyConfigStatus | null) => {
        if (d) setNotifyCfg(d);
      })
      .catch(() => {});
  }, [open]);

  // Auth listener & initial sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return unsub;
  }, []);

  // Keep selectedBatchId valid
  useEffect(() => {
    if (!selectedBatchId && data.batches.length > 0) {
      setSelectedBatchId(data.batches[0].id);
    } else if (selectedBatchId && !data.batches.some((b) => b.id === selectedBatchId)) {
      setSelectedBatchId(data.batches[0]?.id || '');
    }
  }, [data.batches, selectedBatchId]);

  // Load attendance state whenever batch or date changes
  useEffect(() => {
    if (!selectedBatchId || !attDate) return;
    const sess = data.sessions.find((s) => s.batchId === selectedBatchId && s.date === attDate);
    const activeStudents = data.students.filter(
      (s) => s.batchId === selectedBatchId && s.deletedAt === 0
    );
    if (sess) {
      setAttHeld(sess.held);
      setAttTopic(sess.topic);
      const next: Record<string, 'present' | 'absent'> = {};
      for (const st of activeStudents) {
        if (sess.absentIds.includes(st.id)) next[st.id] = 'absent';
        else next[st.id] = 'present';
      }
      setAttMarks(next);
    } else {
      setAttHeld(true);
      setAttTopic('');
      const next: Record<string, 'present' | 'absent'> = {};
      for (const st of activeStudents) next[st.id] = 'present';
      setAttMarks(next);
    }
  }, [selectedBatchId, attDate, data.sessions, data.students]);

  const persistLocal = (next: TutorDataset) => {
    const { data: clean } = purgeExpiredTrash(next);
    setData(clean);
    saveLocalTutorData(clean);
    onDataChanged?.();
  };

  const handleCloudSync = async (silent = false) => {
    if (!auth.currentUser) return;
    setSyncing(true);
    setSyncError('');
    try {
      const merged = await syncLocalAndCloud(data);
      setData(merged);
      if (!silent) toast('Cloud & local data synced!');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Cloud sync failed.';
      setSyncError(msg.slice(0, 140));
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    if (open && user?.emailVerified) {
      void handleCloudSync(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user?.uid]);

  const handleGoogleSignIn = async () => {
    setSyncError('');
    try {
      await signInWithPopup(auth, googleProvider);
      toast('Signed in! Syncing cloud records...');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      const host = typeof window !== 'undefined' ? window.location.hostname : 'master-whiteboard-1.onrender.com';
      if (code === 'auth/unauthorized-domain') {
        setSyncError(
          `এই ডোমেইন (${host}) Firebase-এ অনুমোদিত নয়। Firebase Console → Authentication → Settings → Authorized domains-এ "${host}" যোগ করুন। (নোট: Firebase ছাড়াই manual WhatsApp মেসেজ কাজ করবে।)`
        );
      } else if (code === 'auth/popup-blocked') {
        setSyncError('ব্রাউজার Google Login popup ব্লক করেছে। Popup allow করে আবার চেষ্টা করুন। (Manual WhatsApp লগইন ছাড়াই কাজ করবে।)');
      } else if (code === 'auth/popup-closed-by-user') {
        setSyncError('Sign-In বাতিল করা হয়েছে। Local storage ও manual WhatsApp চালু আছে।');
      } else {
        setSyncError(`Google Sign-In হয়নি (${code || 'unknown'}). Local storage ও manual WhatsApp চালু আছে।`);
      }
    }
  };

  const handleSignOut = async () => {
    await signOut(auth).catch(() => {});
    toast('Signed out. Local device backup stays safe.');
  };

  const activeStudents = useMemo(
    () => data.students.filter((s) => s.deletedAt === 0),
    [data.students]
  );
  const trashedStudents = useMemo(
    () => data.students.filter((s) => s.deletedAt > 0).sort((a, b) => b.deletedAt - a.deletedAt),
    [data.students]
  );

  const selectedBatch = useMemo(
    () => data.batches.find((b) => b.id === selectedBatchId) || null,
    [data.batches, selectedBatchId]
  );

  const batchActiveStudents = useMemo(
    () => activeStudents.filter((s) => !selectedBatchId || s.batchId === selectedBatchId),
    [activeStudents, selectedBatchId]
  );

  // Saved session for currently selected batch + attendance date
  const selectedSession = useMemo(
    () =>
      selectedBatchId
        ? data.sessions.find((s) => s.batchId === selectedBatchId && s.date === attDate && s.held) || null
        : null,
    [data.sessions, selectedBatchId, attDate]
  );

  // Present students for the selected batch & date (uses saved attendance when present)
  const presentStudentsForMcq = useMemo(() => {
    if (selectedSession) {
      return batchActiveStudents.filter((s) => selectedSession.presentIds.includes(s.id));
    }
    return batchActiveStudents.filter((s) => attMarks[s.id] !== 'absent');
  }, [batchActiveStudents, selectedSession, attMarks]);

  const mcqRecipients = useMemo(
    () => (mcqTargetMode === 'present' && selectedSession ? presentStudentsForMcq : batchActiveStudents),
    [mcqTargetMode, selectedSession, presentStudentsForMcq, batchActiveStudents]
  );

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return batchActiveStudents.filter((s) => {
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.school.toLowerCase().includes(q) ||
        s.parentPhone.includes(q) ||
        s.studentPhone.includes(q) ||
        s.email.toLowerCase().includes(q)
      );
    });
  }, [batchActiveStudents, searchTerm]);

  // 10th-of-month due check
  const todayDay = new Date().getDate();
  const currentYm = currentMonthIso();
  const prevYm = prevMonthIso(currentYm);
  const unpaidCurrentMonth = useMemo(() => {
    return activeStudents
      .map((st) => {
        const pending = getStudentPendingMonths(st, data.payments, currentYm);
        const totalDue = pending.reduce((sum, x) => sum + x.due, 0);
        return { student: st, pending, totalDue };
      })
      .filter((x) => x.totalDue > 0);
  }, [activeStudents, data.payments, currentYm]);

  const prevMonthHeldCount = useMemo(
    () => data.sessions.filter((s) => s.held && s.date.startsWith(prevYm)).length,
    [data.sessions, prevYm]
  );

  // Batch CRUD
  const openNewBatch = () => {
    setEditingBatchId(null);
    setBatchName('');
    setBatchSubject('Physics');
    setBatchSchedule('');
    setBatchFee('1500');
    setShowBatchForm(true);
  };

  const openEditBatch = (b: TutorBatch) => {
    setEditingBatchId(b.id);
    setBatchName(b.name);
    setBatchSubject(b.subject);
    setBatchSchedule(b.schedule);
    setBatchFee(String(b.defaultFee));
    setShowBatchForm(true);
  };

  const saveBatch = async () => {
    if (!batchName.trim()) {
      toast('Enter a batch name first.');
      return;
    }
    const batch: TutorBatch = {
      id: editingBatchId || makeSafeId('batch'),
      name: clampStr(batchName, 80),
      subject: clampStr(batchSubject, 40) || 'General',
      schedule: clampStr(batchSchedule, 120),
      defaultFee: clampFee(Number(batchFee)),
      active: true,
    };
    const nextBatches = editingBatchId
      ? data.batches.map((b) => (b.id === batch.id ? batch : b))
      : [...data.batches, batch];
    persistLocal({ ...data, batches: nextBatches });
    setSelectedBatchId(batch.id);
    setShowBatchForm(false);
    toast(editingBatchId ? 'Batch updated!' : 'Batch created!');
    if (user?.emailVerified) {
      cloudUpsertBatch(batch).catch(() => setSyncError('Batch saved locally; cloud sync pending.'));
    }
  };

  const toggleBatchActive = (b: TutorBatch) => {
    const updated = { ...b, active: !b.active };
    persistLocal({
      ...data,
      batches: data.batches.map((x) => (x.id === b.id ? updated : x)),
    });
    if (user?.emailVerified) {
      cloudUpsertBatch(updated).catch(() => {});
    }
    toast(`${b.name} marked ${updated.active ? 'Active' : 'Inactive'}.`);
  };

  const deleteBatch = (batchId: string) => {
    const hasStudents = activeStudents.some((s) => s.batchId === batchId);
    if (hasStudents) {
      toast('Move or remove active students from this batch first.');
      return;
    }
    persistLocal({
      ...data,
      batches: data.batches.filter((b) => b.id !== batchId),
    });
    if (user?.emailVerified) {
      cloudDeleteBatch(batchId).catch(() => {});
    }
    toast('Batch deleted.');
  };

  // Student CRUD + 7-Day Trash
  const openNewStudent = () => {
    if (!data.batches.length) {
      openNewBatch();
      toast('Create your first batch before adding a student.');
      return;
    }
    setEditingStudentId(null);
    setStName('');
    setStSchool('');
    setStAddress('');
    setStEmail('');
    setStPhone('');
    setStParentPhone('');
    const targetBatch = data.batches.find((b) => b.id === selectedBatchId) || data.batches[0];
    setStBatchId(targetBatch.id);
    setStFee(String(targetBatch.defaultFee));
    setStJoinedAt(todayIso());
    setShowStudentForm(true);
  };

  const openEditStudent = (s: TutorStudent) => {
    setEditingStudentId(s.id);
    setStName(s.name);
    setStSchool(s.school);
    setStAddress(s.address);
    setStEmail(s.email);
    setStPhone(s.studentPhone);
    setStParentPhone(s.parentPhone);
    setStFee(String(s.monthlyFee));
    setStBatchId(s.batchId);
    setStJoinedAt(s.joinedAt || todayIso());
    setShowStudentForm(true);
  };

  const saveStudent = () => {
    if (!stName.trim()) {
      toast('Student name is required.');
      return;
    }
    if (!stParentPhone.trim()) {
      toast("Parent's WhatsApp number is required.");
      return;
    }
    if (!stBatchId) {
      toast('Select a batch.');
      return;
    }
    const student: TutorStudent = {
      id: editingStudentId || makeSafeId('stu'),
      batchId: stBatchId,
      name: clampStr(stName, 100),
      address: clampStr(stAddress, 240),
      school: clampStr(stSchool, 140),
      email: clampStr(stEmail, 140),
      studentPhone: clampStr(stPhone, 30),
      parentPhone: clampStr(stParentPhone, 30),
      monthlyFee: clampFee(Number(stFee)),
      joinedAt: /^\d{4}-\d{2}-\d{2}$/.test(stJoinedAt) ? stJoinedAt : todayIso(),
      deletedAt: 0,
    };
    const nextStudents = editingStudentId
      ? data.students.map((s) => (s.id === student.id ? student : s))
      : [...data.students, student];
    persistLocal({ ...data, students: nextStudents });
    setShowStudentForm(false);
    toast(editingStudentId ? 'Student profile updated!' : 'Student added!');
    if (user?.emailVerified) {
      cloudUpsertStudent(student).catch(() =>
        setSyncError('Saved locally; cloud sync pending.')
      );
    }
  };

  const moveStudentToTrash = (st: TutorStudent) => {
    const updated = { ...st, deletedAt: Date.now() };
    persistLocal({
      ...data,
      students: data.students.map((s) => (s.id === st.id ? updated : s)),
    });
    setConfirmTrashId(null);
    toast(`${st.name} moved to 7-day backup trash.`);
    if (user?.emailVerified) {
      cloudUpsertStudent(updated).catch(() => {});
    }
  };

  const restoreStudent = (st: TutorStudent) => {
    const updated = { ...st, deletedAt: 0 };
    persistLocal({
      ...data,
      students: data.students.map((s) => (s.id === st.id ? updated : s)),
    });
    toast(`${st.name} restored!`);
    if (user?.emailVerified) {
      cloudUpsertStudent(updated).catch(() => {});
    }
  };

  const purgeStudentForever = (st: TutorStudent) => {
    const deadPayments = data.payments.filter((p) => p.studentId === st.id);
    persistLocal({
      ...data,
      students: data.students.filter((s) => s.id !== st.id),
      payments: data.payments.filter((p) => p.studentId !== st.id),
    });
    setConfirmPurgeId(null);
    toast(`${st.name} permanently deleted.`);
    if (user?.emailVerified) {
      cloudDeleteStudent(st.id).catch(() => {});
      for (const p of deadPayments) {
        cloudDeletePayment(p.id).catch(() => {});
      }
    }
  };

  // Notification Dispatch helper (Server Auto + 1-Click Manual fallback)
  const dispatchNotifications = async (
    title: string,
    items: NotifyQueueItem[],
    channel: 'whatsapp' | 'email' | 'both' = 'both'
  ) => {
    if (!items.length) {
      toast('No recipients to notify.');
      return;
    }
    setNotifyTitle(title);
    setNotifyQueue(items);
    setDispatching(true);
    try {
      const resp = await fetch('/api/tutor/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel, items }),
      });
      const json = (await resp.json()) as {
        ok?: boolean;
        fallback?: string;
        summary?: { sent: number; failed: number; manualFallback: number };
        results?: Array<{ studentId: string; whatsapp: string; email: string }>;
      };
      if (resp.ok && json.results) {
        setNotifyQueue((prev) =>
          prev.map((q) => {
            const match = json.results?.find((r) => r.studentId === q.studentId);
            if (!match) return q;
            const st =
              match.whatsapp === 'sent' || match.email === 'sent'
                ? 'sent'
                : match.whatsapp === 'failed' || match.email === 'failed'
                ? 'failed'
                : 'manual';
            return { ...q, status: st };
          })
        );
        if (json.summary && json.summary.sent > 0) {
          toast(`Auto-sent ${json.summary.sent} message(s)! Check any manual links below.`);
        } else {
          toast('Ready for 1-click WhatsApp & Email dispatch below!');
        }
      } else {
        setNotifyQueue((prev) => prev.map((q) => ({ ...q, status: 'manual' })));
        toast('Use the 1-click WhatsApp & Email buttons below.');
      }
    } catch {
      setNotifyQueue((prev) => prev.map((q) => ({ ...q, status: 'manual' })));
      toast('Auto dispatch unavailable — use 1-click WhatsApp/Email links below.');
    } finally {
      setDispatching(false);
    }
  };

  // Save Attendance & Alert Absent Parents
  const handleSaveAttendance = async (sendAlerts: boolean) => {
    if (!selectedBatch) {
      toast('Select a batch first.');
      return;
    }
    const presentIds: string[] = [];
    const absentIds: string[] = [];
    for (const st of batchActiveStudents) {
      if (attMarks[st.id] === 'absent') absentIds.push(st.id);
      else presentIds.push(st.id);
    }
    const sessId = getSessionId(selectedBatch.id, attDate);
    const prev = data.sessions.find((s) => s.id === sessId);
    const session: TutorSession = {
      id: sessId,
      batchId: selectedBatch.id,
      date: attDate,
      held: attHeld,
      topic: clampStr(attTopic, 200),
      mcqRoomUrl: prev?.mcqRoomUrl || '',
      presentIds: attHeld ? presentIds : [],
      absentIds: attHeld ? absentIds : [],
      notifiedAt: sendAlerts && absentIds.length > 0 ? Date.now() : prev?.notifiedAt || 0,
    };
    const nextSessions = prev
      ? data.sessions.map((s) => (s.id === sessId ? session : s))
      : [...data.sessions, session];
    persistLocal({ ...data, sessions: nextSessions });
    if (user?.emailVerified) {
      cloudUpsertSession(session).catch(() =>
        setSyncError('Attendance saved locally; cloud sync pending.')
      );
    }

    if (!attHeld) {
      toast(`Marked "${attDate}" as No Class Held (excluded from CSV).`);
      return;
    }

    setLastSavedPresentCount(presentIds.length);
    if (sendAlerts) {
      const absentStudents = batchActiveStudents.filter((s) => absentIds.includes(s.id));
      if (!absentStudents.length) {
        toast(`Saved! All ${presentIds.length} student(s) present — no absent parent alerts needed.`);
        return;
      }
      toast(`Saved! Present: ${presentIds.length}, Alerting ${absentStudents.length} absent parent(s)…`);
      const items: NotifyQueueItem[] = absentStudents.map((st) => ({
        studentId: st.id,
        name: st.name,
        parentPhone: st.parentPhone,
        email: st.email,
        subject: `Absence Notice: ${st.name} (${attDate})`,
        eventType: 'absent',
        message:
          `আসসালামু আলাইকুম / Dear Guardian,\n` +
          `${st.name} আজ (${attDate}) "${selectedBatch.name}" ক্লাসে অনুপস্থিত ছিল।\n` +
          (attTopic.trim() ? `আজকের টপিক: ${attTopic.trim()}\n` : '') +
          `অনুগ্রহ করে কারণ জানাবেন ও পরবর্তী ক্লাসে উপস্থিত নিশ্চিত করবেন।\n— Teacher`,
      }));
      await dispatchNotifications(`Absent Alerts (${attDate})`, items, 'both');
    }
  };

  // Fees CRUD
  const startEditPayment = (st: TutorStudent) => {
    const rec = data.payments.find((p) => p.studentId === st.id && p.month === feeMonth);
    setEditingFeeStudentId(st.id);
    setDraftFeeTotal(String(rec ? rec.totalFee : st.monthlyFee));
    setDraftFeePaid(String(rec ? rec.paidAmount : 0));
    setDraftFeeDate(rec?.paidDate || todayIso());
    setDraftFeeNote(rec?.note || '');
  };

  const savePaymentRow = (st: TutorStudent) => {
    const payId = getPaymentId(st.id, feeMonth);
    const existing = data.payments.find((p) => p.id === payId);
    const totalFee = clampFee(Number(draftFeeTotal));
    const paidAmount = clampFee(Number(draftFeePaid));
    const rec: TutorPayment = {
      id: payId,
      studentId: st.id,
      month: feeMonth,
      totalFee,
      paidAmount,
      paidDate: paidAmount > 0 ? clampStr(draftFeeDate || todayIso(), 20) : '',
      note: clampStr(draftFeeNote, 200),
      lastRemindedAt: existing?.lastRemindedAt || 0,
    };
    const nextPayments = existing
      ? data.payments.map((p) => (p.id === payId ? rec : p))
      : [...data.payments, rec];
    persistLocal({ ...data, payments: nextPayments });
    setEditingFeeStudentId(null);
    toast(`Payment saved for ${st.name}!`);
    if (user?.emailVerified) {
      cloudUpsertPayment(rec).catch(() => {});
    }
  };

  const sendFeeReminders = async (targets: TutorStudent[]) => {
    const items: NotifyQueueItem[] = [];
    for (const st of targets) {
      const pending = getStudentPendingMonths(st, data.payments, feeMonth);
      const totalDue = pending.reduce((sum, x) => sum + x.due, 0);
      if (totalDue <= 0) continue;
      const monthList = pending.map((x) => `${formatMonthLabel(x.month)}: ৳${x.due}`).join(', ');
      const bName = data.batches.find((b) => b.id === st.batchId)?.name || 'Class';
      items.push({
        studentId: st.id,
        name: st.name,
        parentPhone: st.parentPhone,
        email: st.email,
        subject: `Fee Reminder: ${st.name} (${formatMonthLabel(feeMonth)})`,
        eventType: 'fee_reminder',
        message:
          `আসসালামু আলাইকুম / Dear Guardian,\n` +
          `${st.name} (${bName}) এর বকেয়া বেতনের তালিকা:\n` +
          `${monthList}\n` +
          `মোট বকেয়া: ৳${totalDue}\n` +
          `অনুগ্রহ করে সুবিধামতো সময়ে পরিশোধ করবেন। ধন্যবাদ!\n— Teacher`,
      });
    }
    if (!items.length) {
      toast('No pending fees for the selected student(s)!');
      return;
    }
    await dispatchNotifications(`Fee Reminders (${formatMonthLabel(feeMonth)})`, items, 'both');
  };

  // Monthly Attendance CSV & PDF
  const reportPreview = useMemo(() => {
    if (!selectedBatch) return null;
    return buildMonthlyAttendanceCsv(
      selectedBatch,
      data.students,
      data.sessions,
      data.payments,
      reportMonth
    );
  }, [selectedBatch, data.students, data.sessions, data.payments, reportMonth]);

  const handleDownloadMonthlyCsv = (batchOverride?: TutorBatch, monthOverride?: string) => {
    const b = batchOverride || selectedBatch;
    const m = monthOverride || reportMonth;
    if (!b) {
      toast('Select a batch first.');
      return;
    }
    const { csv, filename, heldDates } = buildMonthlyAttendanceCsv(
      b,
      data.students,
      data.sessions,
      data.payments,
      m
    );
    downloadTextFile(filename, csv);
    toast(`Downloaded CSV (${heldDates.length} held class day(s) in ${m}).`);
  };

  const handleDownloadMonthlyPdf = () => {
    if (!selectedBatch) return;
    const heldSessions = data.sessions
      .filter((s) => s.batchId === selectedBatch.id && s.held && s.date.startsWith(reportMonth))
      .sort((a, b) => a.date.localeCompare(b.date));
    const docPdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    docPdf.setFontSize(16);
    docPdf.text(`${selectedBatch.name} — Attendance & Fee Report (${reportMonth})`, 40, 44);
    docPdf.setFontSize(10);
    docPdf.text(
      `Subject: ${selectedBatch.subject}  |  Actual Classes Held: ${heldSessions.length}  |  Generated: ${todayIso()}`,
      40,
      62
    );
    let y = 92;
    docPdf.setFontSize(9);
    docPdf.text('Student', 40, y);
    docPdf.text('Parent Phone', 200, y);
    docPdf.text('Held', 310, y);
    docPdf.text('Present', 360, y);
    docPdf.text('Absent', 415, y);
    docPdf.text('%', 470, y);
    docPdf.text('Fee', 520, y);
    docPdf.text('Paid', 580, y);
    docPdf.text('Due', 640, y);
    docPdf.text('Dates Absent', 700, y);
    y += 14;
    for (const st of batchActiveStudents) {
      let present = 0;
      const absentDates: string[] = [];
      for (const s of heldSessions) {
        if (s.presentIds.includes(st.id)) present += 1;
        else if (s.absentIds.includes(st.id)) absentDates.push(s.date.slice(5));
      }
      const absent = absentDates.length;
      const pct = heldSessions.length > 0 ? `${Math.round((present / heldSessions.length) * 100)}%` : 'N/A';
      const rec = data.payments.find((p) => p.studentId === st.id && p.month === reportMonth);
      const fee = rec ? rec.totalFee : st.monthlyFee;
      const paid = rec ? rec.paidAmount : 0;
      const due = Math.max(0, fee - paid);

      docPdf.text(st.name.slice(0, 24), 40, y);
      docPdf.text(normalizeBdPhone(st.parentPhone) || st.parentPhone, 200, y);
      docPdf.text(String(heldSessions.length), 310, y);
      docPdf.text(String(present), 360, y);
      docPdf.text(String(absent), 415, y);
      docPdf.text(pct, 470, y);
      docPdf.text(`Tk ${fee}`, 520, y);
      docPdf.text(`Tk ${paid}`, 580, y);
      docPdf.text(`Tk ${due}`, 640, y);
      docPdf.text(absentDates.join(', ').slice(0, 22) || '-', 700, y);
      y += 18;
      if (y > 550) {
        docPdf.addPage();
        y = 50;
      }
    }
    docPdf.save(`${selectedBatch.name.replace(/[^a-zA-Z0-9_-]+/g, '_')}_${reportMonth}.pdf`);
    toast('PDF report downloaded!');
  };

  // Send Live MCQ link directly to STUDENTS' WhatsApp numbers (fallback to parent only if student phone is empty)
  const handleSendMcqToBatch = async () => {
    if (!selectedBatch) {
      toast('Select a batch first.');
      return;
    }
    const link = mcqUrlInput.trim();
    if (!link) {
      toast('Paste or launch a Live MCQ link first!');
      return;
    }
    const targets = mcqTargetMode === 'present' && selectedSession ? presentStudentsForMcq : batchActiveStudents;
    if (!targets.length) {
      toast(
        mcqTargetMode === 'present'
          ? 'No students marked Present for this date. Switch to Whole Batch or take attendance first.'
          : 'No students in this batch yet.'
      );
      return;
    }
    const baseMsg =
      mcqCustomMsg.trim() ||
      `লাইভ MCQ কুইজ শুরু হয়েছে!\n` +
        `ব্যাচ: ${selectedBatch.name}\n` +
        (activeMcqQuestion ? `প্রশ্ন: ${activeMcqQuestion.slice(0, 80)}\n` : '') +
        `নিচের লিংকে ক্লিক করে অপশন বেছে উত্তর দাও:\n${link}`;
    const items: NotifyQueueItem[] = targets.map((st) => {
      const hasStudentNum = Boolean(st.studentPhone && st.studentPhone.trim());
      const targetPhone = hasStudentNum ? st.studentPhone.trim() : st.parentPhone;
      return {
        studentId: st.id,
        name: st.name,
        parentPhone: targetPhone,
        recipientLabel: hasStudentNum ? 'Student WA' : 'Parent WA (no student #)',
        email: '',
        subject: `Live MCQ Quiz: ${selectedBatch.name}`,
        eventType: 'mcq_link',
        message: `হ্যালো ${st.name},\n${baseMsg}`,
      };
    });
    const modeLabel = mcqTargetMode === 'present' && selectedSession ? 'Present Students' : 'All Students';
    await dispatchNotifications(`Live MCQ → ${modeLabel} (${selectedBatch.name})`, items, 'whatsapp');
  };

  // Local JSON Backup & Restore
  const handleExportJson = () => {
    downloadTextFile(
      `tutors_tracker_backup_${todayIso()}.json`,
      JSON.stringify(data, null, 2),
      'application/json'
    );
    toast('Tutor backup JSON exported!');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as Partial<TutorDataset>;
        const imported: TutorDataset = {
          batches: Array.isArray(parsed.batches) ? parsed.batches : [],
          students: Array.isArray(parsed.students) ? parsed.students : [],
          sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
          payments: Array.isArray(parsed.payments) ? parsed.payments : [],
        };
        persistLocal(imported);
        toast('Backup restored to local device!');
        if (user?.emailVerified) {
          await handleCloudSync(false);
        }
      } catch {
        toast('Invalid backup JSON file.');
      } finally {
        if (importRef.current) importRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1500);
  };

  if (!open) return null;

  const feeSummary = batchActiveStudents.reduce(
    (acc, st) => {
      const rec = data.payments.find((p) => p.studentId === st.id && p.month === feeMonth);
      const fee = rec ? rec.totalFee : st.monthlyFee;
      const paid = rec ? rec.paidAmount : 0;
      const due = Math.max(0, fee - paid);
      acc.expected += fee;
      acc.collected += paid;
      acc.due += due;
      if (due > 0) acc.unpaidCount += 1;
      return acc;
    },
    { expected: 0, collected: 0, due: 0, unpaidCount: 0 }
  );

  const anyAutoConfigured = notifyCfg.whatsappAuto || notifyCfg.emailAuto || notifyCfg.webhookAuto;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2 backdrop-blur-xs sm:p-4">
      <div className="flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-2xl dark:border-emerald-900/60 dark:bg-slate-900">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 px-4 py-3 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight sm:text-base">
                Tutor&apos;s Tracker — Batches, Attendance & Fees
              </h2>
              <p className="text-[11px] text-emerald-100">
                Dual Storage (Firebase Cloud + Local Device) • Parent WhatsApp & Email Alerts • 7-Day Trash Backup
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                anyAutoConfigured ? 'bg-white/20 text-white' : 'bg-amber-400/20 text-amber-100'
              }`}
              title={
                anyAutoConfigured
                  ? 'Server auto-dispatch configured'
                  : '1-click manual WhatsApp (wa.me) & Email (mailto:) active'
              }
            >
              <Bell className="h-3 w-3" />
              {anyAutoConfigured ? 'Auto + Manual' : '1-Click WhatsApp/Email'}
            </span>

            {user ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void handleCloudSync(false)}
                  disabled={syncing}
                  className="flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-white/25 disabled:opacity-60"
                  title={`Synced as ${user.email}`}
                >
                  <Cloud className={`h-3.5 w-3.5 ${syncing ? 'animate-pulse' : ''}`} />
                  {syncing ? 'Syncing...' : 'Sync'}
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20"
                  title="Sign out of Cloud Sync"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-50"
              >
                <LogIn className="h-3.5 w-3.5" />
                Cloud Sign-In
              </button>
            )}

            <button
              type="button"
              onClick={handleExportJson}
              className="rounded-lg bg-white/15 p-1.5 hover:bg-white/25"
              title="Export Tutor Backup (.json)"
            >
              <Download className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="rounded-lg bg-white/15 p-1.5 hover:bg-white/25"
              title="Import Tutor Backup (.json)"
            >
              <Upload className="h-4 w-4" />
            </button>
            <input ref={importRef} type="file" accept=".json" className="hidden" onChange={handleImportJson} />
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-white/15 p-1.5 hover:bg-white/30"
              title="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Smart Auto-Date Banners & Messages */}
        <div className="space-y-1.5 border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/70">
          {!user && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              <span className="flex items-center gap-1.5">
                <CloudOff className="h-3.5 w-3.5 text-amber-500" />
                Saving on <strong>this device</strong> right now. Sign in with Google to mirror records to <strong>Firebase Cloud</strong> across PC &amp; phone.
              </span>
            </div>
          )}
          {syncError && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{syncError}</span>
            </div>
          )}
          {todayDay >= 10 && unpaidCurrentMonth.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
              <span>
                <strong>10th-of-Month Fee Reminder:</strong> {unpaidCurrentMonth.length} student(s) have unpaid dues for {formatMonthLabel(currentYm)}.
              </span>
              <button
                type="button"
                onClick={() => {
                  setFeeMonth(currentYm);
                  setTab('fees');
                }}
                className="rounded-md bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700"
              >
                Open Dues &amp; Remind
              </button>
            </div>
          )}
          {(todayDay === 1 || prevMonthHeldCount > 0) && todayDay <= 3 && prevMonthHeldCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[11px] text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
              <span>
                <strong>1st-of-Month Report Ready:</strong> {formatMonthLabel(prevYm)} has {prevMonthHeldCount} conducted class day(s).
              </span>
              <button
                type="button"
                onClick={() => {
                  setReportMonth(prevYm);
                  setTab('reports');
                }}
                className="rounded-md bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700"
              >
                Export {prevYm} CSV
              </button>
            </div>
          )}
          {inlineMsg && (
            <div className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {inlineMsg}
            </div>
          )}

          {/* Navigation Tabs + Batch Picker */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ['students', 'Students & Batches', Users, activeStudents.length],
                  ['attendance', 'Attendance', CalendarCheck, 0],
                  ['fees', 'Fees & Dues', Wallet, unpaidCurrentMonth.length],
                  ['reports', 'Monthly CSV', FileSpreadsheet, 0],
                  ['mcq', 'Live MCQ Share', QrCode, 0],
                  ['trash', 'Trash (7d)', Trash2, trashedStudents.length],
                ] as const
              ).map(([id, label, Icon, badge]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    tab === id
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                  {badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 text-[10px] font-bold ${
                        tab === id ? 'bg-white/25 text-white' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-200'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {data.batches.length > 0 && tab !== 'trash' && (
              <div className="flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs dark:border-emerald-700 dark:bg-emerald-950/50">
                <span className="font-bold text-emerald-800 dark:text-emerald-200">Teaching Batch:</span>
                <select
                  value={selectedBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  className="rounded-md border border-emerald-300 bg-white px-2 py-0.5 text-xs font-bold text-slate-900 outline-none dark:border-emerald-700 dark:bg-slate-900 dark:text-white"
                >
                  {data.batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} {b.active ? '' : '(Inactive)'} ({activeStudents.filter((s) => s.batchId === b.id).length})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Main Content Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {/* TAB 1: STUDENTS & BATCHES */}
          {tab === 'students' && (
            <div className="space-y-4">
              {/* Batch Strip */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/40">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <BookOpen className="h-4 w-4 text-emerald-600" />
                    Coaching Batches ({data.batches.length})
                  </div>
                  <button
                    type="button"
                    onClick={openNewBatch}
                    className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Batch
                  </button>
                </div>

                {showBatchForm && (
                  <div className="mb-3 grid grid-cols-1 gap-2 rounded-xl border border-emerald-200 bg-white p-3 sm:grid-cols-4 dark:border-emerald-800 dark:bg-slate-900">
                    <input
                      value={batchName}
                      onChange={(e) => setBatchName(e.target.value)}
                      placeholder="Batch Name (e.g., HSC-26 Physics)"
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-800"
                    />
                    <input
                      value={batchSubject}
                      onChange={(e) => setBatchSubject(e.target.value)}
                      placeholder="Subject"
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-800"
                    />
                    <input
                      value={batchSchedule}
                      onChange={(e) => setBatchSchedule(e.target.value)}
                      placeholder="Schedule (e.g., Sat/Mon/Wed 4PM)"
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-800"
                    />
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        min={0}
                        value={batchFee}
                        onChange={(e) => setBatchFee(e.target.value)}
                        placeholder="Monthly Fee"
                        className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-800"
                      />
                      <button
                        type="button"
                        onClick={saveBatch}
                        className="flex-1 rounded-lg bg-emerald-600 px-2 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowBatchForm(false)}
                        className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs dark:border-slate-600"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {data.batches.length === 0 ? (
                  <p className="py-3 text-center text-xs text-slate-500">
                    No batches yet. Click <strong>New Batch</strong> to create your first coaching batch.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {data.batches.map((b) => {
                      const count = activeStudents.filter((s) => s.batchId === b.id).length;
                      const selected = b.id === selectedBatchId;
                      return (
                        <div
                          key={b.id}
                          onClick={() => setSelectedBatchId(b.id)}
                          className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                            selected
                              ? 'border-emerald-500 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950/40'
                              : 'border-slate-200 bg-white hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-900'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-white">
                              <span>{b.name}</span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] ${
                                  b.active
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-200'
                                    : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {b.active ? 'Active' : 'Off'}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {b.subject} • {b.schedule || 'Flexible'} • ৳{b.defaultFee}/mo • {count} student(s)
                            </div>
                          </div>
                          <div className="flex items-center gap-1 pl-1" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => toggleBatchActive(b)}
                              className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                              title="Toggle Batch Active"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditBatch(b)}
                              className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                              title="Edit Batch"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteBatch(b.id)}
                              className="rounded p-1 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-900/40"
                              title="Delete Empty Batch"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Student Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search student name, school, parent WhatsApp, email..."
                    className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs dark:border-slate-600 dark:bg-slate-800"
                  />
                </div>
                <button
                  type="button"
                  onClick={openNewStudent}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Add Student Profile
                </button>
              </div>

              {/* Student Add/Edit Form */}
              {showStudentForm && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/40 p-3 dark:border-emerald-800 dark:bg-emerald-950/20">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                      {editingStudentId ? 'Edit Student Profile' : 'New Student Profile'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowStudentForm(false)}
                      className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <label className="text-[11px] font-semibold">
                      Student Name *
                      <input
                        value={stName}
                        onChange={(e) => setStName(e.target.value)}
                        placeholder="Full name"
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-normal dark:border-slate-600 dark:bg-slate-900"
                      />
                    </label>
                    <label className="text-[11px] font-semibold">
                      Parent WhatsApp (ALL msgs go here) *
                      <input
                        value={stParentPhone}
                        onChange={(e) => setStParentPhone(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className="mt-0.5 w-full rounded-lg border border-emerald-400 bg-white px-2.5 py-1.5 text-xs font-normal dark:border-emerald-700 dark:bg-slate-900"
                      />
                    </label>
                    <label className="text-[11px] font-semibold">
                      Student Phone
                      <input
                        value={stPhone}
                        onChange={(e) => setStPhone(e.target.value)}
                        placeholder="01XXXXXXXXX (optional)"
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-normal dark:border-slate-600 dark:bg-slate-900"
                      />
                    </label>
                    <label className="text-[11px] font-semibold">
                      School / College
                      <input
                        value={stSchool}
                        onChange={(e) => setStSchool(e.target.value)}
                        placeholder="e.g., Notre Dame College"
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-normal dark:border-slate-600 dark:bg-slate-900"
                      />
                    </label>
                    <label className="text-[11px] font-semibold">
                      Email (for absent/fee alerts)
                      <input
                        type="email"
                        value={stEmail}
                        onChange={(e) => setStEmail(e.target.value)}
                        placeholder="parent@example.com"
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-normal dark:border-slate-600 dark:bg-slate-900"
                      />
                    </label>
                    <label className="text-[11px] font-semibold">
                      Address
                      <input
                        value={stAddress}
                        onChange={(e) => setStAddress(e.target.value)}
                        placeholder="Area / road / house"
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-normal dark:border-slate-600 dark:bg-slate-900"
                      />
                    </label>
                    <label className="text-[11px] font-semibold">
                      Batch *
                      <select
                        value={stBatchId}
                        onChange={(e) => setStBatchId(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-normal dark:border-slate-600 dark:bg-slate-900"
                      >
                        {data.batches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-[11px] font-semibold">
                      Monthly Fee (৳)
                      <input
                        type="number"
                        min={0}
                        value={stFee}
                        onChange={(e) => setStFee(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-normal dark:border-slate-600 dark:bg-slate-900"
                      />
                    </label>
                    <label className="text-[11px] font-semibold">
                      Joined Date
                      <input
                        type="date"
                        value={stJoinedAt}
                        onChange={(e) => setStJoinedAt(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-normal dark:border-slate-600 dark:bg-slate-900"
                      />
                    </label>
                  </div>
                  <div className="mt-3 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowStudentForm(false)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold dark:border-slate-600 dark:bg-slate-900"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={saveStudent}
                      className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      {editingStudentId ? 'Update Student' : 'Save Student'}
                    </button>
                  </div>
                </div>
              )}

              {/* Students Table */}
              {filteredStudents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-xs text-slate-500 dark:border-slate-700">
                  No students in this batch yet. Click <strong>Add Student Profile</strong> to get started.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full min-w-[700px] text-left text-xs">
                    <thead className="bg-slate-100 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2">Student</th>
                        <th className="px-3 py-2">School / Address</th>
                        <th className="px-3 py-2">Parent WhatsApp</th>
                        <th className="px-3 py-2">Student Phone / Email</th>
                        <th className="px-3 py-2">Fee</th>
                        <th className="px-3 py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {filteredStudents.map((st) => (
                        <tr key={st.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <td className="px-3 py-2">
                            <div className="font-bold text-slate-800 dark:text-white">{st.name}</div>
                            <div className="text-[10px] text-slate-500">Joined {st.joinedAt}</div>
                          </td>
                          <td className="px-3 py-2 text-[11px]">
                            <div>{st.school || '-'}</div>
                            <div className="text-slate-400">{st.address || '-'}</div>
                          </td>
                          <td className="px-3 py-2">
                            <a
                              href={buildWhatsAppUrl(st.parentPhone, `Assalamu Alaikum, message regarding ${st.name}.`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300"
                            >
                              <MessageCircle className="h-3 w-3" />
                              {normalizeBdPhone(st.parentPhone) || st.parentPhone}
                            </a>
                          </td>
                          <td className="px-3 py-2 text-[11px]">
                            <div>{st.studentPhone || '-'}</div>
                            {st.email ? (
                              <a
                                href={buildMailtoUrl(st.email, `Regarding ${st.name}`, '')}
                                className="text-blue-600 hover:underline dark:text-blue-400"
                              >
                                {st.email}
                              </a>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2 font-semibold">৳{st.monthlyFee}</td>
                          <td className="px-3 py-2 text-right">
                            {confirmTrashId === st.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => moveStudentToTrash(st)}
                                  className="rounded bg-rose-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-700"
                                >
                                  Move to 7d Trash
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmTrashId(null)}
                                  className="rounded border border-slate-300 px-1.5 py-1 text-[10px]"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setReportStudent(st)}
                                  className="rounded p-1.5 text-[#7c1627] hover:bg-[#fcf3f5] dark:text-[#f1a7b3] dark:hover:bg-[#3a1a20]"
                                  title="Monthly Report Card (Attendance + MCQ + Fee → PDF / Parent WA)"
                                >
                                  <FileText className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditStudent(st)}
                                  className="rounded p-1.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                                  title="Edit"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmTrashId(st.id)}
                                  className="rounded p-1.5 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-900/40"
                                  title="Remove (keeps 7-day backup in Trash)"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: ATTENDANCE (ACTUAL CLASS DAYS ONLY) */}
          {tab === 'attendance' && (
            <div className="space-y-4">
              {!selectedBatch ? (
                <div className="py-10 text-center text-xs text-slate-500">Create a batch first.</div>
              ) : (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                    <div className="flex flex-wrap items-end gap-3">
                      <label className="text-[11px] font-semibold">
                        Class Date
                        <input
                          type="date"
                          value={attDate}
                          onChange={(e) => setAttDate(e.target.value)}
                          className="mt-0.5 block rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900"
                        />
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 dark:border-emerald-700 dark:bg-slate-900 dark:text-emerald-200">
                        <input
                          type="checkbox"
                          checked={attHeld}
                          onChange={(e) => setAttHeld(e.target.checked)}
                          className="h-4 w-4 accent-emerald-600"
                        />
                        Class Held / Conducted Today
                      </label>
                      <label className="min-w-[200px] flex-1 text-[11px] font-semibold">
                        Topic Taught (Optional)
                        <input
                          value={attTopic}
                          onChange={(e) => setAttTopic(e.target.value)}
                          placeholder="e.g., Newton's 2nd Law"
                          className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-normal dark:border-slate-600 dark:bg-slate-900"
                        />
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const all: Record<string, 'present' | 'absent'> = {};
                          for (const s of batchActiveStudents) all[s.id] = 'present';
                          setAttMarks(all);
                        }}
                        className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-700 dark:bg-slate-900 dark:text-emerald-300"
                      >
                        All Present
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const all: Record<string, 'present' | 'absent'> = {};
                          for (const s of batchActiveStudents) all[s.id] = 'absent';
                          setAttMarks(all);
                        }}
                        className="rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-700 dark:bg-slate-900 dark:text-rose-300"
                      >
                        All Absent
                      </button>
                    </div>
                  </div>

                  {!attHeld && (
                    <div className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      Unchecked: This date will <strong>NOT</strong> be counted in monthly CSV reports or attendance percentages.
                    </div>
                  )}

                  {batchActiveStudents.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-500">No students in this batch.</div>
                  ) : (
                    <div className={`grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 ${!attHeld ? 'opacity-50' : ''}`}>
                      {batchActiveStudents.map((st) => {
                        const isAbsent = attMarks[st.id] === 'absent';
                        return (
                          <button
                            key={st.id}
                            type="button"
                            disabled={!attHeld}
                            onClick={() =>
                              setAttMarks((prev) => ({
                                ...prev,
                                [st.id]: isAbsent ? 'present' : 'absent',
                              }))
                            }
                            className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                              isAbsent
                                ? 'border-rose-400 bg-rose-50 dark:border-rose-700 dark:bg-rose-950/40'
                                : 'border-emerald-400 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/30'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                                {st.name}
                              </div>
                              <div className="truncate text-[10px] text-slate-500">
                                Parent WA: {normalizeBdPhone(st.parentPhone) || st.parentPhone}
                              </div>
                              {!isAbsent && !st.studentPhone.trim() && (
                                <div className="text-[9px] font-semibold text-amber-600 dark:text-amber-400">
                                  No student # (MCQ will fall back to parent)
                                </div>
                              )}
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold text-white ${
                                isAbsent ? 'bg-rose-600' : 'bg-emerald-600'
                              }`}
                            >
                              {isAbsent ? '✗ Absent' : '✓ Present'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span className="rounded-md bg-emerald-100 px-2 py-1 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                        Present: {batchActiveStudents.filter((s) => attMarks[s.id] !== 'absent').length}
                      </span>
                      <span className="rounded-md bg-rose-100 px-2 py-1 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
                        Absent: {batchActiveStudents.filter((s) => attMarks[s.id] === 'absent').length}
                      </span>
                      {(selectedSession || lastSavedPresentCount > 0) && (
                        <button
                          type="button"
                          onClick={() => {
                            setMcqTargetMode('present');
                            setTab('mcq');
                          }}
                          className="flex items-center gap-1 rounded-md border border-emerald-400 bg-emerald-50 px-2 py-1 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200"
                        >
                          <QrCode className="h-3 w-3" />
                          Send MCQ to Present Students
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSaveAttendance(false)}
                        className="rounded-lg border border-emerald-500 bg-white px-4 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 dark:bg-slate-900 dark:text-emerald-300"
                      >
                        Save Attendance Only
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveAttendance(true)}
                        disabled={dispatching}
                        className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Save &amp; Alert Absent Parents (WA + Email)
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: FEES & DUES */}
          {tab === 'fees' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold">Month:</label>
                  <input
                    type="month"
                    value={feeMonth}
                    onChange={(e) => setFeeMonth(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-slate-600 dark:bg-slate-800"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void sendFeeReminders(batchActiveStudents)}
                  disabled={dispatching}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  <Bell className="h-3.5 w-3.5" />
                  Send Due Reminders to All Unpaid Parents
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ['Expected', `৳${feeSummary.expected}`, 'text-slate-800 dark:text-white'],
                  ['Collected', `৳${feeSummary.collected}`, 'text-emerald-600'],
                  ['Total Due', `৳${feeSummary.due}`, 'text-rose-600'],
                  ['Unpaid Students', String(feeSummary.unpaidCount), 'text-amber-600'],
                ].map(([lbl, val, cls]) => (
                  <div key={lbl} className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{lbl}</div>
                    <div className={`mt-0.5 text-lg font-extrabold ${cls}`}>{val}</div>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="bg-slate-100 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <tr>
                      <th className="px-3 py-2">Student</th>
                      <th className="px-3 py-2">Fee</th>
                      <th className="px-3 py-2">Paid</th>
                      <th className="px-3 py-2">Due</th>
                      <th className="px-3 py-2">Paid Date / Note</th>
                      <th className="px-3 py-2">Pending Months</th>
                      <th className="px-3 py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {batchActiveStudents.map((st) => {
                      const rec = data.payments.find((p) => p.studentId === st.id && p.month === feeMonth);
                      const fee = rec ? rec.totalFee : st.monthlyFee;
                      const paid = rec ? rec.paidAmount : 0;
                      const due = Math.max(0, fee - paid);
                      const pending = getStudentPendingMonths(st, data.payments, feeMonth);
                      const editing = editingFeeStudentId === st.id;

                      return (
                        <tr key={st.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="px-3 py-2 font-bold text-slate-800 dark:text-white">
                            {st.name}
                            <div className="text-[10px] font-normal text-slate-500">
                              {normalizeBdPhone(st.parentPhone) || st.parentPhone}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            {editing ? (
                              <input
                                type="number"
                                min={0}
                                value={draftFeeTotal}
                                onChange={(e) => setDraftFeeTotal(e.target.value)}
                                className="w-20 rounded border border-slate-300 px-1.5 py-1 text-xs dark:border-slate-600 dark:bg-slate-900"
                              />
                            ) : (
                              `৳${fee}`
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {editing ? (
                              <input
                                type="number"
                                min={0}
                                value={draftFeePaid}
                                onChange={(e) => setDraftFeePaid(e.target.value)}
                                className="w-20 rounded border border-emerald-400 px-1.5 py-1 text-xs dark:border-emerald-600 dark:bg-slate-900"
                              />
                            ) : (
                              <span className="font-semibold text-emerald-700 dark:text-emerald-300">৳{paid}</span>
                            )}
                          </td>
                          <td className="px-3 py-2 font-bold">
                            {due > 0 ? (
                              <span className="text-rose-600">৳{due}</span>
                            ) : (
                              <span className="text-emerald-600">Paid ✓</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {editing ? (
                              <div className="flex gap-1">
                                <input
                                  type="date"
                                  value={draftFeeDate}
                                  onChange={(e) => setDraftFeeDate(e.target.value)}
                                  className="rounded border border-slate-300 px-1.5 py-1 text-[11px] dark:border-slate-600 dark:bg-slate-900"
                                />
                                <input
                                  value={draftFeeNote}
                                  onChange={(e) => setDraftFeeNote(e.target.value)}
                                  placeholder="Note/TrxID"
                                  className="w-24 rounded border border-slate-300 px-1.5 py-1 text-[11px] dark:border-slate-600 dark:bg-slate-900"
                                />
                              </div>
                            ) : (
                              <div className="text-[11px]">
                                <div>{rec?.paidDate || '-'}</div>
                                {rec?.note && <div className="text-slate-400">{rec.note}</div>}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {pending.length === 0 ? (
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-200">
                                Clear
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {pending.map((p) => (
                                  <span
                                    key={p.month}
                                    className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-900/40 dark:text-rose-200"
                                  >
                                    {p.month} (৳{p.due})
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {editing ? (
                              <div className="inline-flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => savePaymentRow(st)}
                                  className="rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-700"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingFeeStudentId(null)}
                                  className="rounded border border-slate-300 px-1.5 py-1 text-[10px]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => startEditPayment(st)}
                                  className="rounded border border-slate-300 px-2 py-1 text-[10px] font-semibold hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
                                >
                                  Edit Pay
                                </button>
                                {pending.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => void sendFeeReminders([st])}
                                    className="rounded bg-amber-500 px-2 py-1 text-[10px] font-bold text-white hover:bg-amber-600"
                                  >
                                    Remind
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: MONTHLY CSV / PDF REPORT */}
          {tab === 'reports' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold">Report Month:</label>
                  <input
                    type="month"
                    value={reportMonth}
                    onChange={(e) => setReportMonth(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-slate-600 dark:bg-slate-900"
                  />
                  <span className="text-xs text-slate-500">
                    Actual classes held: <strong>{reportPreview?.heldDates.length || 0}</strong> (only conducted days included)
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadMonthlyCsv()}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Download CSV (Excel/Bangla)
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMonthlyPdf}
                    className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-900 dark:bg-slate-700"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Download PDF
                  </button>
                </div>
              </div>

              {selectedBatch && reportPreview && (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full min-w-[600px] text-left text-xs">
                    <thead className="bg-slate-100 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2">Student</th>
                        {reportPreview.heldDates.map((d) => (
                          <th key={d} className="px-2 py-2 text-center font-mono text-[10px]">
                            {d.slice(5)}
                          </th>
                        ))}
                        <th className="px-2 py-2 text-center">P / A</th>
                        <th className="px-2 py-2 text-center">%</th>
                        <th className="px-3 py-2 text-right">Due</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {batchActiveStudents.map((st) => {
                        let p = 0;
                        let a = 0;
                        const cells = reportPreview.heldDates.map((d) => {
                          const s = data.sessions.find((x) => x.batchId === selectedBatch.id && x.date === d);
                          if (s?.presentIds.includes(st.id)) {
                            p += 1;
                            return '✓';
                          }
                          if (s?.absentIds.includes(st.id)) {
                            a += 1;
                            return '✗';
                          }
                          return '-';
                        });
                        const rec = data.payments.find((x) => x.studentId === st.id && x.month === reportMonth);
                        const due = Math.max(0, (rec ? rec.totalFee : st.monthlyFee) - (rec ? rec.paidAmount : 0));
                        return (
                          <tr key={st.id}>
                            <td className="px-3 py-2 font-bold">{st.name}</td>
                            {cells.map((mark, idx) => (
                              <td
                                key={idx}
                                className={`px-2 py-2 text-center font-bold ${
                                  mark === '✓' ? 'text-emerald-600' : mark === '✗' ? 'text-rose-600' : 'text-slate-400'
                                }`}
                              >
                                {mark}
                              </td>
                            ))}
                            <td className="px-2 py-2 text-center">
                              {p} / {a}
                            </td>
                            <td className="px-2 py-2 text-center font-semibold">
                              {reportPreview.heldDates.length > 0
                                ? `${Math.round((p / reportPreview.heldDates.length) * 100)}%`
                                : 'N/A'}
                            </td>
                            <td className={`px-3 py-2 text-right font-bold ${due > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                              {due > 0 ? `৳${due}` : 'Clear'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {selectedBatch && reportPreview && batchActiveStudents.length > 0 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const items: NotifyQueueItem[] = batchActiveStudents.map((st) => {
                        const heldSessions = data.sessions.filter(
                          (s) => s.batchId === selectedBatch.id && s.held && s.date.startsWith(reportMonth)
                        );
                        const present = heldSessions.filter((s) => s.presentIds.includes(st.id)).length;
                        const absentDates = heldSessions
                          .filter((s) => s.absentIds.includes(st.id))
                          .map((s) => s.date.slice(5));
                        const pending = getStudentPendingMonths(st, data.payments, reportMonth);
                        const totalDue = pending.reduce((sum, x) => sum + x.due, 0);
                        return {
                          studentId: st.id,
                          name: st.name,
                          parentPhone: st.parentPhone,
                          email: st.email,
                          subject: `Monthly Report: ${st.name} (${reportMonth})`,
                          eventType: 'monthly_csv',
                          message:
                            `আসসালামু আলাইকুম / Dear Guardian,\n` +
                            `${st.name} — ${selectedBatch.name} (${formatMonthLabel(reportMonth)}) রিপোর্ট:\n` +
                            `• মোট ক্লাস হয়েছে: ${heldSessions.length} দিন\n` +
                            `• উপস্থিত: ${present} দিন | অনুপস্থিত: ${absentDates.length} দিন\n` +
                            (absentDates.length ? `• অনুপস্থিত তারিখ: ${absentDates.join(', ')}\n` : '') +
                            `• মোট বকেয়া বেতন: ${totalDue > 0 ? `৳${totalDue}` : 'পরিশোধিত ✓'}\n— Teacher`,
                        };
                      });
                      void dispatchNotifications(`Monthly Reports (${reportMonth})`, items, 'both');
                    }}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send Monthly Attendance Summary to All Parents
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: LIVE BATCH MCQ WHATSAPP SHARE */}
          {tab === 'mcq' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:col-span-2 dark:border-slate-700 dark:bg-slate-800/50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                    Share Live MCQ Link &amp; QR with Active Batch
                  </h3>
                  {onOpenMcq && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenMcq();
                      }}
                      className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-900"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      Open Live MCQ Board
                    </button>
                  )}
                </div>

                <label className="block text-[11px] font-semibold">
                  Live MCQ Room URL
                  <div className="mt-1 flex gap-1.5">
                    <input
                      value={mcqUrlInput}
                      onChange={(e) => setMcqUrlInput(e.target.value)}
                      placeholder="https://.../?mcq=ABC123 (auto-fills when you launch Live MCQ)"
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-normal dark:border-slate-600 dark:bg-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => copyText('mcqUrl', mcqUrlInput)}
                      disabled={!mcqUrlInput}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-900"
                    >
                      {copiedKey === 'mcqUrl' ? 'Copied!' : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </label>

                <label className="block text-[11px] font-semibold">
                  Custom WhatsApp Message (Optional)
                  <textarea
                    rows={3}
                    value={mcqCustomMsg}
                    onChange={(e) => setMcqCustomMsg(e.target.value)}
                    placeholder={`লাইভ MCQ কুইজ শুরু হয়েছে!\nব্যাচ: ${selectedBatch?.name || 'Class'}\nলিংকে ক্লিক করে উত্তর দিন: ${mcqUrlInput || '<link>'}`}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs font-normal dark:border-slate-600 dark:bg-slate-900"
                  />
                </label>

                {/* Recipient Filter: Present Students Only vs Whole Batch */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white p-2 text-[11px] dark:border-emerald-800 dark:bg-slate-900">
                  <div className="font-semibold text-slate-700 dark:text-slate-200">
                    Send MCQ to ({attDate}):
                  </div>
                  <div className="flex gap-1 rounded-md bg-slate-100 p-0.5 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setMcqTargetMode('present')}
                      className={`rounded px-2.5 py-1 font-bold transition ${
                        mcqTargetMode === 'present'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 hover:bg-slate-200 dark:text-slate-300'
                      }`}
                    >
                      Present Only ({selectedSession ? presentStudentsForMcq.length : batchActiveStudents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setMcqTargetMode('all')}
                      className={`rounded px-2.5 py-1 font-bold transition ${
                        mcqTargetMode === 'all'
                          ? 'bg-slate-800 text-white shadow-xs dark:bg-slate-200 dark:text-slate-900'
                          : 'text-slate-600 hover:bg-slate-200 dark:text-slate-300'
                      }`}
                    >
                      Whole Batch ({batchActiveStudents.length})
                    </button>
                  </div>
                </div>
                {mcqTargetMode === 'present' && !selectedSession && (
                  <p className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                    Tip: Save attendance for {attDate} first so absent students are excluded automatically.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => void handleSendMcqToBatch()}
                  disabled={!mcqUrlInput.trim() || !mcqRecipients.length || dispatching}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <MessageCircle className="h-4 w-4" />
                  Send Live MCQ Link to{' '}
                  {mcqTargetMode === 'present' && selectedSession ? 'Present Students' : selectedBatch?.name || 'Batch'}{' '}
                  ({mcqRecipients.length} on Student WhatsApp)
                </button>
                <p className="text-[10px] text-emerald-700 dark:text-emerald-300">
                  Sends directly to each <strong>present student&apos;s WhatsApp number</strong> (falls back to parent number only if student number is blank). Absent alerts, fees &amp; CSV always go to <strong>parents</strong>.
                </p>
              </div>

              <div className="flex flex-col items-center justify-center rounded-xl border border-emerald-200 bg-white p-4 text-center dark:border-emerald-800 dark:bg-slate-900">
                {mcqQrDataUrl ? (
                  <>
                    <img src={mcqQrDataUrl} alt="Live MCQ QR Code" className="h-44 w-44 rounded-lg border border-slate-200 p-1" />
                    <p className="mt-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      Scan to Answer Live MCQ
                    </p>
                    <a
                      href={mcqQrDataUrl}
                      download="live_mcq_qr.png"
                      className="mt-2 inline-flex items-center gap-1 rounded-lg border border-emerald-400 px-3 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download QR PNG
                    </a>
                  </>
                ) : (
                  <div className="py-8 text-xs text-slate-400">
                    <QrCode className="mx-auto mb-2 h-10 w-10 opacity-40" />
                    Launch Live MCQ or paste a room link to generate a scannable QR code.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: 7-DAY BACKUP TRASH & RESTORE */}
          {tab === 'trash' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
                <span>
                  Deleted students stay safely backed up here for <strong>7 days</strong>. Restore them anytime, or they will auto-delete permanently after 1 week.
                </span>
              </div>

              {trashedStudents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-xs text-slate-500 dark:border-slate-700">
                  Trash bin is empty.
                </div>
              ) : (
                <div className="space-y-2">
                  {trashedStudents.map((st) => {
                    const bName = data.batches.find((b) => b.id === st.batchId)?.name || 'Deleted Batch';
                    return (
                      <div
                        key={st.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800/50"
                      >
                        <div>
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-white">
                            <span>{st.name}</span>
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                              {daysLeftInTrash(st.deletedAt)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {bName} • Parent: {normalizeBdPhone(st.parentPhone) || st.parentPhone} • Removed {new Date(st.deletedAt).toLocaleDateString()}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => restoreStudent(st)}
                            className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Restore
                          </button>
                          {confirmPurgeId === st.id ? (
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => purgeStudentForever(st)}
                                className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                              >
                                Delete Forever
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmPurgeId(null)}
                                className="rounded-lg border border-slate-300 px-2 py-1.5 text-[11px]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmPurgeId(st.id)}
                              className="rounded-lg border border-rose-300 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:hover:bg-rose-950/40"
                            >
                              Delete Now
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* NOTIFICATION DISPATCH / 1-CLICK MANUAL QUEUE */}
          {notifyQueue.length > 0 && (
            <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50/60 p-3 dark:border-emerald-800 dark:bg-emerald-950/30">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  <RefreshCw className={`h-3.5 w-3.5 ${dispatching ? 'animate-spin' : ''}`} />
                  {notifyTitle} — {notifyQueue.length} recipient(s)
                </div>
                <button
                  type="button"
                  onClick={() => setNotifyQueue([])}
                  className="rounded p-1 hover:bg-emerald-200/60 dark:hover:bg-emerald-900"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {notifyQueue.map((item) => (
                  <div
                    key={item.studentId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-[11px] dark:border-emerald-800 dark:bg-slate-900"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-bold text-slate-800 dark:text-white">
                        {item.name}
                        {item.status === 'sent' && (
                          <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] text-emerald-700">
                            Auto-Sent ✓
                          </span>
                        )}
                        {item.status === 'manual' && (
                          <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] text-amber-800">
                            1-Click Ready
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[10px] text-slate-500">
                        {item.recipientLabel || 'Parent WA'}: {normalizeBdPhone(item.parentPhone) || item.parentPhone}
                        {item.email ? ` • ${item.email}` : ''}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <a
                        href={buildWhatsAppUrl(item.parentPhone, item.message)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 font-bold text-white hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-3 w-3" />
                        WA
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                      {item.email && (
                        <a
                          href={buildMailtoUrl(item.email, item.subject, item.message)}
                          className="inline-flex items-center gap-1 rounded bg-blue-600 px-2 py-1 font-bold text-white hover:bg-blue-700"
                        >
                          <Mail className="h-3 w-3" />
                          Email
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => copyText(`q_${item.studentId}`, item.message)}
                        className="rounded border border-slate-300 px-1.5 py-1 hover:bg-slate-100 dark:border-slate-600"
                        title="Copy message"
                      >
                        {copiedKey === `q_${item.studentId}` ? '✓' : <Copy className="h-3 w-3" />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {reportStudent && (
        <StudentReportCardModal
          student={reportStudent}
          batch={data.batches.find((b) => b.id === reportStudent.batchId)}
          month={reportMonth}
          sessions={data.sessions}
          payment={data.payments.find(
            (p) => p.studentId === reportStudent.id && p.month === reportMonth
          )}
          onClose={() => setReportStudent(null)}
        />
      )}
    </div>
  );
};
