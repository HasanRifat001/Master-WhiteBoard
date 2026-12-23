import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { getPublicShareOrigin } from './shareUrl';

export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
export const TUTOR_LOCAL_KEY = 'master_whiteboard_tutor_v1';

export interface TutorBatch {
  id: string;
  name: string;
  subject: string;
  schedule: string;
  defaultFee: number;
  active: boolean;
}

export interface TutorStudent {
  id: string;
  batchId: string;
  name: string;
  address: string;
  school: string;
  email: string;
  studentPhone: string;
  parentPhone: string;
  monthlyFee: number;
  joinedAt: string; // YYYY-MM-DD
  deletedAt: number; // 0 = active, >0 = epoch ms soft-deleted
}

export interface TutorSession {
  id: string;
  batchId: string;
  date: string; // YYYY-MM-DD
  held: boolean;
  topic: string;
  mcqRoomUrl: string;
  presentIds: string[];
  absentIds: string[];
  notifiedAt: number; // 0 = never
}

export interface TutorPayment {
  id: string;
  studentId: string;
  month: string; // YYYY-MM
  totalFee: number;
  paidAmount: number;
  paidDate: string; // YYYY-MM-DD or ''
  note: string;
  lastRemindedAt: number; // 0 = never
}

export interface TutorDataset {
  batches: TutorBatch[];
  students: TutorStudent[];
  sessions: TutorSession[];
  payments: TutorPayment[];
  lastSyncedAt?: number;
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function currentMonthIso(): string {
  return todayIso().slice(0, 7);
}

export function prevMonthIso(ym: string): string {
  const [yStr, mStr] = ym.split('-');
  let y = Number(yStr) || new Date().getFullYear();
  let m = (Number(mStr) || 1) - 1;
  if (m < 1) {
    m = 12;
    y -= 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

export function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function normalizeBdPhone(raw: string): string {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('880') && digits.length >= 12) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `88${digits}`;
  if (digits.startsWith('1') && digits.length === 10) return `880${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const num = normalizeBdPhone(phone);
  const q = encodeURIComponent(text);
  return num ? `https://wa.me/${num}?text=${q}` : `https://wa.me/?text=${q}`;
}

export function buildMailtoUrl(email: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function makeSafeShareOrigin(): string {
  return getPublicShareOrigin();
}

export function clampStr(val: string, max: number): string {
  return String(val ?? '').trim().slice(0, max);
}

export function clampFee(val: number): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(1000000, Math.round(n));
}

export function purgeExpiredTrash(data: TutorDataset): { data: TutorDataset; purgedIds: string[] } {
  const now = Date.now();
  const purgedIds: string[] = [];
  const students = data.students.filter((s) => {
    if (s.deletedAt > 0 && now - s.deletedAt >= SEVEN_DAYS_MS) {
      purgedIds.push(s.id);
      return false;
    }
    return true;
  });
  if (!purgedIds.length) return { data, purgedIds };
  const dead = new Set(purgedIds);
  const payments = data.payments.filter((p) => !dead.has(p.studentId));
  return {
    data: { ...data, students, payments },
    purgedIds,
  };
}

export function loadLocalTutorData(): TutorDataset {
  try {
    const raw = localStorage.getItem(TUTOR_LOCAL_KEY);
    if (!raw) return { batches: [], students: [], sessions: [], payments: [] };
    const parsed = JSON.parse(raw) as Partial<TutorDataset>;
    const clean: TutorDataset = {
      batches: Array.isArray(parsed.batches) ? parsed.batches : [],
      students: Array.isArray(parsed.students) ? parsed.students : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : undefined,
    };
    const { data, purgedIds } = purgeExpiredTrash(clean);
    if (purgedIds.length) saveLocalTutorData(data);
    return data;
  } catch {
    return { batches: [], students: [], sessions: [], payments: [] };
  }
}

export function saveLocalTutorData(data: TutorDataset): void {
  try {
    localStorage.setItem(TUTOR_LOCAL_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function getSessionId(batchId: string, date: string): string {
  return `sess_${batchId}_${date}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
}

export function getPaymentId(studentId: string, month: string): string {
  return `pay_${studentId}_${month}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
}

export function monthsBetweenInclusive(startYm: string, endYm: string): string[] {
  const [sy, sm] = startYm.split('-').map(Number);
  const [ey, em] = endYm.split('-').map(Number);
  if (!sy || !sm || !ey || !em) return [endYm];
  const out: string[] = [];
  let y = sy;
  let m = sm;
  let guard = 0;
  while ((y < ey || (y === ey && m <= em)) && guard < 36) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    guard += 1;
  }
  return out;
}

export function getStudentPendingMonths(
  student: TutorStudent,
  payments: TutorPayment[],
  upToMonth: string
): Array<{ month: string; totalFee: number; paidAmount: number; due: number }> {
  const joinYm = /^\d{4}-\d{2}/.test(student.joinedAt) ? student.joinedAt.slice(0, 7) : upToMonth;
  const startYm = joinYm > upToMonth ? upToMonth : joinYm;
  const months = monthsBetweenInclusive(startYm, upToMonth);
  const payMap = new Map(payments.filter((p) => p.studentId === student.id).map((p) => [p.month, p]));
  const pending: Array<{ month: string; totalFee: number; paidAmount: number; due: number }> = [];
  for (const mo of months) {
    const rec = payMap.get(mo);
    const totalFee = rec ? rec.totalFee : student.monthlyFee;
    const paidAmount = rec ? rec.paidAmount : 0;
    const due = Math.max(0, totalFee - paidAmount);
    if (due > 0) pending.push({ month: mo, totalFee, paidAmount, due });
  }
  return pending;
}

function csvCell(v: string | number): string {
  const s = String(v ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export function buildMonthlyAttendanceCsv(
  batch: TutorBatch,
  students: TutorStudent[],
  sessions: TutorSession[],
  payments: TutorPayment[],
  month: string
): { csv: string; filename: string; heldDates: string[] } {
  const heldSessions = sessions
    .filter((s) => s.batchId === batch.id && s.held && s.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date));
  const heldDates = heldSessions.map((s) => s.date);
  const activeStudents = students.filter((s) => s.batchId === batch.id && s.deletedAt === 0);

  const header = [
    'Student Name',
    'School/College',
    'Parent WhatsApp',
    ...heldDates.map((d) => d.slice(5)), // MM-DD (only actual conducted class days!)
    'Total Classes Held',
    'Present',
    'Absent',
    'Attendance %',
    `Fee (${month})`,
    'Paid',
    'Due',
    'Unpaid Months',
  ];

  const rows: string[] = [header.map(csvCell).join(',')];

  for (const st of activeStudents) {
    let present = 0;
    let absent = 0;
    const dayMarks = heldSessions.map((sess) => {
      if (sess.presentIds.includes(st.id)) {
        present += 1;
        return '✓';
      }
      if (sess.absentIds.includes(st.id)) {
        absent += 1;
        return '✗';
      }
      return '-';
    });
    const totalHeld = heldSessions.length;
    const pct = totalHeld > 0 ? `${Math.round((present / totalHeld) * 100)}%` : 'N/A';
    const rec = payments.find((p) => p.studentId === st.id && p.month === month);
    const fee = rec ? rec.totalFee : st.monthlyFee;
    const paid = rec ? rec.paidAmount : 0;
    const due = Math.max(0, fee - paid);
    const pendingList = getStudentPendingMonths(st, payments, month)
      .map((x) => `${x.month}(${x.due})`)
      .join('; ');

    rows.push(
      [
        st.name,
        st.school,
        normalizeBdPhone(st.parentPhone) || st.parentPhone,
        ...dayMarks,
        totalHeld,
        present,
        absent,
        pct,
        fee,
        paid,
        due,
        pendingList || 'Clear',
      ]
        .map(csvCell)
        .join(',')
    );
  }

  // UTF-8 BOM ensures Excel opens Bangla names & ✓/✗ cleanly
  const csv = `\uFEFF${rows.join('\r\n')}`;
  const safeName = batch.name.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40) || 'Batch';
  return { csv, filename: `${safeName}_Attendance_${month}.csv`, heldDates };
}

export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// =========================================================================
// FIRESTORE DUAL-SYNC OPERATIONS (strictly owner-scoped, validated payloads)
// =========================================================================

function getUid(): string | null {
  const u = auth.currentUser;
  if (!u || !u.emailVerified) return null;
  return u.uid;
}

export async function cloudUpsertBatch(b: TutorBatch): Promise<void> {
  const uid = getUid();
  if (!uid) return;
  const ref = doc(db, 'tutor_batches', b.id);
  const payload = {
    ownerId: uid,
    name: clampStr(b.name, 80) || 'Untitled Batch',
    subject: clampStr(b.subject, 40) || 'General',
    schedule: clampStr(b.schedule, 120),
    defaultFee: clampFee(b.defaultFee),
    active: Boolean(b.active),
  };
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name: payload.name,
        subject: payload.subject,
        schedule: payload.schedule,
        defaultFee: payload.defaultFee,
        active: payload.active,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tutor_batches/${b.id}`);
  }
}

export async function cloudDeleteBatch(batchId: string): Promise<void> {
  const uid = getUid();
  if (!uid) return;
  try {
    await deleteDoc(doc(db, 'tutor_batches', batchId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tutor_batches/${batchId}`);
  }
}

export async function cloudUpsertStudent(s: TutorStudent): Promise<void> {
  const uid = getUid();
  if (!uid) return;
  const ref = doc(db, 'tutor_students', s.id);
  const joinedAt = /^\d{4}-\d{2}-\d{2}$/.test(s.joinedAt) ? s.joinedAt : todayIso();
  const payload = {
    ownerId: uid,
    batchId: s.batchId,
    name: clampStr(s.name, 100) || 'Student',
    address: clampStr(s.address, 240),
    school: clampStr(s.school, 140),
    email: clampStr(s.email, 140),
    studentPhone: clampStr(s.studentPhone, 30),
    parentPhone: clampStr(s.parentPhone, 30) || '01000000000',
    monthlyFee: clampFee(s.monthlyFee),
    joinedAt,
    deletedAt: s.deletedAt > 0 ? Math.floor(s.deletedAt) : 0,
  };
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        batchId: payload.batchId,
        name: payload.name,
        address: payload.address,
        school: payload.school,
        email: payload.email,
        studentPhone: payload.studentPhone,
        parentPhone: payload.parentPhone,
        monthlyFee: payload.monthlyFee,
        joinedAt: payload.joinedAt,
        deletedAt: payload.deletedAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tutor_students/${s.id}`);
  }
}

export async function cloudDeleteStudent(studentId: string): Promise<void> {
  const uid = getUid();
  if (!uid) return;
  try {
    await deleteDoc(doc(db, 'tutor_students', studentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tutor_students/${studentId}`);
  }
}

export async function cloudUpsertSession(s: TutorSession): Promise<void> {
  const uid = getUid();
  if (!uid) return;
  const ref = doc(db, 'tutor_sessions', s.id);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(s.date) ? s.date : todayIso();
  const safeIds = (arr: string[]) =>
    [...new Set(arr.filter((x) => /^[a-zA-Z0-9_-]{1,128}$/.test(x)))].slice(0, 200);
  const payload = {
    ownerId: uid,
    batchId: s.batchId,
    date,
    held: Boolean(s.held),
    topic: clampStr(s.topic, 200),
    mcqRoomUrl: clampStr(s.mcqRoomUrl, 300),
    presentIds: safeIds(s.presentIds),
    absentIds: safeIds(s.absentIds),
    notifiedAt: s.notifiedAt > 0 ? Math.floor(s.notifiedAt) : 0,
  };
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        held: payload.held,
        topic: payload.topic,
        mcqRoomUrl: payload.mcqRoomUrl,
        presentIds: payload.presentIds,
        absentIds: payload.absentIds,
        notifiedAt: payload.notifiedAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tutor_sessions/${s.id}`);
  }
}

export async function cloudUpsertPayment(p: TutorPayment): Promise<void> {
  const uid = getUid();
  if (!uid) return;
  const ref = doc(db, 'tutor_payments', p.id);
  const month = /^\d{4}-\d{2}$/.test(p.month) ? p.month : currentMonthIso();
  const payload = {
    ownerId: uid,
    studentId: p.studentId,
    month,
    totalFee: clampFee(p.totalFee),
    paidAmount: clampFee(p.paidAmount),
    paidDate: clampStr(p.paidDate, 20),
    note: clampStr(p.note, 200),
    lastRemindedAt: p.lastRemindedAt > 0 ? Math.floor(p.lastRemindedAt) : 0,
  };
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        totalFee: payload.totalFee,
        paidAmount: payload.paidAmount,
        paidDate: payload.paidDate,
        note: payload.note,
        lastRemindedAt: payload.lastRemindedAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tutor_payments/${p.id}`);
  }
}

export async function cloudDeletePayment(paymentId: string): Promise<void> {
  const uid = getUid();
  if (!uid) return;
  try {
    await deleteDoc(doc(db, 'tutor_payments', paymentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tutor_payments/${paymentId}`);
  }
}

export async function pullCloudTutorData(): Promise<TutorDataset | null> {
  const uid = getUid();
  if (!uid) return null;
  try {
    const [bSnap, stSnap, seSnap, pSnap] = await Promise.all([
      getDocs(query(collection(db, 'tutor_batches'), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'tutor_students'), where('ownerId', '==', uid), limit(500))),
      getDocs(query(collection(db, 'tutor_sessions'), where('ownerId', '==', uid), limit(500))),
      getDocs(query(collection(db, 'tutor_payments'), where('ownerId', '==', uid), limit(500))),
    ]);

    const batches: TutorBatch[] = bSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        name: String(x.name || ''),
        subject: String(x.subject || ''),
        schedule: String(x.schedule || ''),
        defaultFee: Number(x.defaultFee || 0),
        active: Boolean(x.active),
      };
    });

    const students: TutorStudent[] = stSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        batchId: String(x.batchId || ''),
        name: String(x.name || ''),
        address: String(x.address || ''),
        school: String(x.school || ''),
        email: String(x.email || ''),
        studentPhone: String(x.studentPhone || ''),
        parentPhone: String(x.parentPhone || ''),
        monthlyFee: Number(x.monthlyFee || 0),
        joinedAt: String(x.joinedAt || todayIso()),
        deletedAt: Number(x.deletedAt || 0),
      };
    });

    const sessions: TutorSession[] = seSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        batchId: String(x.batchId || ''),
        date: String(x.date || todayIso()),
        held: Boolean(x.held),
        topic: String(x.topic || ''),
        mcqRoomUrl: String(x.mcqRoomUrl || ''),
        presentIds: Array.isArray(x.presentIds) ? x.presentIds.map(String) : [],
        absentIds: Array.isArray(x.absentIds) ? x.absentIds.map(String) : [],
        notifiedAt: Number(x.notifiedAt || 0),
      };
    });

    const payments: TutorPayment[] = pSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        studentId: String(x.studentId || ''),
        month: String(x.month || currentMonthIso()),
        totalFee: Number(x.totalFee || 0),
        paidAmount: Number(x.paidAmount || 0),
        paidDate: String(x.paidDate || ''),
        note: String(x.note || ''),
        lastRemindedAt: Number(x.lastRemindedAt || 0),
      };
    });

    return { batches, students, sessions, payments, lastSyncedAt: Date.now() };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'tutor_batches');
  }
}

export async function syncLocalAndCloud(localData: TutorDataset): Promise<TutorDataset> {
  const uid = getUid();
  if (!uid) return localData;

  const cloudData = await pullCloudTutorData();
  if (!cloudData) return localData;

  // Merge by ID (cloud wins for already-existing records, local-only records get pushed up in dependency order)
  const batchMap = new Map<string, TutorBatch>();
  for (const b of localData.batches) batchMap.set(b.id, b);
  for (const b of cloudData.batches) batchMap.set(b.id, b);

  const cloudBatchIds = new Set(cloudData.batches.map((b) => b.id));
  for (const b of localData.batches) {
    if (!cloudBatchIds.has(b.id)) await cloudUpsertBatch(b);
  }

  const studentMap = new Map<string, TutorStudent>();
  for (const s of localData.students) studentMap.set(s.id, s);
  for (const s of cloudData.students) studentMap.set(s.id, s);

  const cloudStudentIds = new Set(cloudData.students.map((s) => s.id));
  for (const s of localData.students) {
    if (!cloudStudentIds.has(s.id) && batchMap.has(s.batchId)) {
      await cloudUpsertStudent(s);
    }
  }

  const sessionMap = new Map<string, TutorSession>();
  for (const se of localData.sessions) sessionMap.set(se.id, se);
  for (const se of cloudData.sessions) sessionMap.set(se.id, se);

  const cloudSessionIds = new Set(cloudData.sessions.map((se) => se.id));
  for (const se of localData.sessions) {
    if (!cloudSessionIds.has(se.id) && batchMap.has(se.batchId)) {
      await cloudUpsertSession(se);
    }
  }

  const paymentMap = new Map<string, TutorPayment>();
  for (const p of localData.payments) paymentMap.set(p.id, p);
  for (const p of cloudData.payments) paymentMap.set(p.id, p);

  const cloudPaymentIds = new Set(cloudData.payments.map((p) => p.id));
  for (const p of localData.payments) {
    if (!cloudPaymentIds.has(p.id) && studentMap.has(p.studentId)) {
      await cloudUpsertPayment(p);
    }
  }

  const mergedRaw: TutorDataset = {
    batches: [...batchMap.values()],
    students: [...studentMap.values()],
    sessions: [...sessionMap.values()],
    payments: [...paymentMap.values()],
    lastSyncedAt: Date.now(),
  };

  // Auto-purge expired 7-day trash from both cloud and local
  const { data: purged, purgedIds } = purgeExpiredTrash(mergedRaw);
  for (const id of purgedIds) {
    await cloudDeleteStudent(id).catch(() => {});
  }
  saveLocalTutorData(purged);
  return purged;
}
