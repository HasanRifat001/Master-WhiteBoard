import React, { useMemo, useState } from 'react';
import { Download, MessageCircle, Plus, Printer, Trash2, X } from 'lucide-react';
import { downloadHtmlDocument, escapeHtml, printHtmlDocument } from '../lib/printableExport';
import {
  buildWhatsAppUrl,
  formatMonthLabel,
  type TutorBatch,
  type TutorPayment,
  type TutorSession,
  type TutorStudent,
} from '../lib/tutorStore';

interface McqScoreEntry {
  id: string;
  label: string;
  score: number;
  total: number;
}

const SCORES_STORE_KEY = 'mw_student_report_scores_v1';

function loadSavedScores(studentId: string, month: string): McqScoreEntry[] {
  try {
    const raw = localStorage.getItem(SCORES_STORE_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, McqScoreEntry[]>;
    return map[`${studentId}__${month}`] || [];
  } catch {
    return [];
  }
}

function saveScores(studentId: string, month: string, list: McqScoreEntry[]) {
  try {
    const raw = localStorage.getItem(SCORES_STORE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, McqScoreEntry[]>) : {};
    map[`${studentId}__${month}`] = list;
    localStorage.setItem(SCORES_STORE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function importLatestMcqMatches(studentName: string): McqScoreEntry[] {
  try {
    const raw = localStorage.getItem('mw_last_mcq_results');
    if (!raw) return [];
    const rec = JSON.parse(raw) as {
      title?: string;
      rows?: Array<{ name: string; right: number; netScore?: number; totalQuestions: number }>;
    };
    if (!rec.rows || !Array.isArray(rec.rows)) return [];
    const needle = studentName.trim().toLowerCase();
    const hit = rec.rows.find(
      (r) =>
        r.name.trim().toLowerCase() === needle ||
        r.name.trim().toLowerCase().includes(needle) ||
        needle.includes(r.name.trim().toLowerCase())
    );
    if (!hit) return [];
    return [
      {
        id: `auto_${Date.now()}`,
        label: rec.title || 'Live MCQ Test',
        score: typeof hit.netScore === 'number' ? hit.netScore : hit.right,
        total: hit.totalQuestions || 1,
      },
    ];
  } catch {
    return [];
  }
}

interface StudentReportCardModalProps {
  student: TutorStudent;
  batch?: TutorBatch;
  month: string;
  sessions: TutorSession[];
  payment?: TutorPayment;
  onClose: () => void;
}

export const StudentReportCardModal: React.FC<StudentReportCardModalProps> = ({
  student,
  batch,
  month,
  sessions,
  payment,
  onClose,
}) => {
  const [scores, setScores] = useState<McqScoreEntry[]>(() => {
    const saved = loadSavedScores(student.id, month);
    if (saved.length > 0) return saved;
    return importLatestMcqMatches(student.name);
  });
  const [newLabel, setNewLabel] = useState('');
  const [newScore, setNewScore] = useState('');
  const [newTotal, setNewTotal] = useState('25');
  const [remark, setRemark] = useState('ভালো অগ্রগতি হচ্ছে — নিয়মিত চর্চা চালিয়ে যাও!');
  const [statusMsg, setStatusMsg] = useState('');

  const monthLabel = formatMonthLabel(month);

  const attendance = useMemo(() => {
    const relevant = sessions.filter(
      (s) => s.batchId === student.batchId && s.held && s.date.startsWith(month)
    );
    let present = 0;
    let absent = 0;
    for (const s of relevant) {
      if (s.presentIds.includes(student.id)) present += 1;
      else if (s.absentIds.includes(student.id)) absent += 1;
    }
    const conducted = present + absent;
    const pct = conducted > 0 ? Math.round((present / conducted) * 100) : 0;
    return { totalHeld: relevant.length, present, absent, pct };
  }, [sessions, student.batchId, student.id, month]);

  const feeInfo = useMemo(() => {
    const total = payment?.totalFee ?? student.monthlyFee;
    const paid = payment?.paidAmount ?? 0;
    const due = Math.max(0, total - paid);
    const status = due === 0 && total > 0 ? 'পরিশোধিত (Paid)' : paid > 0 ? 'আংশিক (Partial)' : 'বাকি (Due)';
    return { total, paid, due, status, paidDate: payment?.paidDate || '' };
  }, [payment, student.monthlyFee]);

  const scoreSummary = useMemo(() => {
    if (!scores.length) return { got: 0, max: 0, pct: 0 };
    const got = scores.reduce((a, s) => a + s.score, 0);
    const max = scores.reduce((a, s) => a + s.total, 0);
    return { got: Number(got.toFixed(2)), max, pct: max > 0 ? Math.round((got / max) * 100) : 0 };
  }, [scores]);

  const updateScores = (next: McqScoreEntry[]) => {
    setScores(next);
    saveScores(student.id, month, next);
  };

  const addScore = () => {
    const label = newLabel.trim() || `MCQ Test #${scores.length + 1}`;
    const sc = Number(newScore);
    const tot = Number(newTotal);
    if (!Number.isFinite(sc) || !Number.isFinite(tot) || tot <= 0) return;
    updateScores([
      ...scores,
      { id: `sc_${Date.now().toString(36)}`, label, score: sc, total: tot },
    ]);
    setNewLabel('');
    setNewScore('');
  };

  const waMessage = useMemo(() => {
    const examLines = scores.length
      ? scores.map((s) => `• ${s.label}: ${s.score}/${s.total}`).join('\n')
      : '• এই মাসে কোনো MCQ নম্বর যোগ করা হয়নি';
    return [
      `আসসালামু আলাইকুম!`,
      `📋 মাসিক প্রগ্রেস রিপোর্ট কার্ড — ${monthLabel}`,
      `👤 শিক্ষার্থী: ${student.name}`,
      batch ? `📚 ব্যাচ: ${batch.name} (${batch.subject})` : '',
      ``,
      `📅 উপস্থিতি: ${attendance.present}/${attendance.present + attendance.absent} দিন (${attendance.pct}%)`,
      `❌ অনুপস্থিত: ${attendance.absent} দিন`,
      ``,
      `📝 পরীক্ষা / MCQ নম্বর:`,
      examLines,
      scores.length ? `মোট: ${scoreSummary.got}/${scoreSummary.max} (${scoreSummary.pct}%)` : '',
      ``,
      `💰 বেতন স্ট্যাটাস: ${feeInfo.status}`,
      `মোট: ৳${feeInfo.total} | পরিশোধিত: ৳${feeInfo.paid} | বাকি: ৳${feeInfo.due}`,
      remark ? `\n💬 শিক্ষকের মন্তব্য: ${remark}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }, [monthLabel, student.name, batch, attendance, scores, scoreSummary, feeInfo, remark]);

  const htmlDoc = useMemo(() => {
    const rows = scores
      .map(
        (s) =>
          `<tr><td>${escapeHtml(s.label)}</td><td style="text-align:center;font-weight:700;">${s.score} / ${s.total}</td><td style="text-align:right;font-weight:700;color:#15803d;">${Math.round((s.score / s.total) * 100)}%</td></tr>`
      )
      .join('');
    return `<!doctype html>
<html lang="bn">
<head>
  <meta charset="utf-8" />
  <title>Report Card - ${escapeHtml(student.name)} (${escapeHtml(monthLabel)})</title>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif; color: #0f172a; margin: 0; padding: 28px; background: #fff; }
    .card { max-width: 720px; margin: 0 auto; border: 2px solid #7c1627; border-radius: 14px; overflow: hidden; }
    .head { background: #7c1627; color: #fff; padding: 18px 22px; display: flex; justify-content: space-between; align-items: center; }
    .head h1 { margin: 0; font-size: 20px; }
    .head p { margin: 3px 0 0; font-size: 12px; opacity: .9; }
    .body { padding: 20px 22px; }
    .info { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; font-size: 12.5px; margin-bottom: 16px; }
    .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 16px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px; text-align: center; }
    .kpi .val { font-size: 20px; font-weight: 800; color: #7c1627; }
    .kpi .lbl { font-size: 11px; color: #475569; font-weight: 600; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #fcf3f5; color: #7c1627; }
    .remark { border-left: 4px solid #7c1627; background: #fcf3f5; padding: 10px 14px; border-radius: 6px; font-size: 12.5px; margin-bottom: 24px; }
    .sign { display: flex; justify-content: space-between; margin-top: 34px; font-size: 12px; font-weight: 700; color: #334155; }
    .sign div { border-top: 1px solid #334155; padding-top: 6px; width: 180px; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="head">
      <div>
        <h1>মাসিক প্রগ্রেস রিপোর্ট কার্ড</h1>
        <p>${escapeHtml(batch?.name || 'Coaching Batch')} · ${escapeHtml(batch?.subject || '')}</p>
      </div>
      <div style="text-align:right;font-size:12px;font-weight:700;">${escapeHtml(monthLabel)}</div>
    </div>
    <div class="body">
      <div class="info">
        <div><strong>শিক্ষার্থী:</strong> ${escapeHtml(student.name)}</div>
        <div><strong>স্কুল/কলেজ:</strong> ${escapeHtml(student.school || '—')}</div>
        <div><strong>অভিভাবক WhatsApp:</strong> ${escapeHtml(student.parentPhone || '—')}</div>
        <div><strong>মাসিক ফি:</strong> ৳${feeInfo.total} (${escapeHtml(feeInfo.status)})</div>
      </div>
      <div class="kpis">
        <div class="kpi"><div class="val">${attendance.pct}%</div><div class="lbl">উপস্থিতি (${attendance.present} Present / ${attendance.absent} Absent)</div></div>
        <div class="kpi"><div class="val">${scores.length ? `${scoreSummary.pct}%` : '—'}</div><div class="lbl">পরীক্ষার গড় (${scoreSummary.got}/${scoreSummary.max})</div></div>
        <div class="kpi"><div class="val" style="color:${feeInfo.due === 0 ? '#15803d' : '#b91c1c'};">৳${feeInfo.due}</div><div class="lbl">বাকি ফি (Paid: ৳${feeInfo.paid})</div></div>
      </div>
      <table>
        <thead><tr><th>পরীক্ষা / MCQ</th><th style="text-align:center;">প্রাপ্ত নম্বর</th><th style="text-align:right;">শতকরা (%)</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="3" style="text-align:center;color:#64748b;">এই মাসে কোনো MCQ নম্বর যোগ করা হয়নি</td></tr>'}</tbody>
      </table>
      ${remark ? `<div class="remark"><strong>শিক্ষকের মন্তব্য:</strong> ${escapeHtml(remark)}</div>` : ''}
      <div class="sign">
        <div>অভিভাবকের স্বাক্ষর</div>
        <div>শিক্ষকের স্বাক্ষর</div>
      </div>
    </div>
  </div>
</body>
</html>`;
  }, [student, batch, monthLabel, attendance, feeInfo, scores, scoreSummary, remark]);

  return (
    <div className="no-print fixed inset-0 z-[95] flex items-center justify-center bg-black/60 p-3 backdrop-blur-[2px]">
      <div className="thin-scroll max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Monthly Report Card — {student.name}
            </h3>
            <p className="text-[11px] text-slate-500">
              {monthLabel} · {batch?.name || 'Batch'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Summary KPIs */}
        <div className="mb-3 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2 dark:border-emerald-900 dark:bg-emerald-950/40">
            <div className="font-mono text-base font-extrabold text-emerald-700 dark:text-emerald-300">
              {attendance.pct}%
            </div>
            <div className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-200">
              {attendance.present}P / {attendance.absent}A
            </div>
          </div>
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-2 dark:border-indigo-900 dark:bg-indigo-950/40">
            <div className="font-mono text-base font-extrabold text-indigo-700 dark:text-indigo-300">
              {scores.length ? `${scoreSummary.pct}%` : '—'}
            </div>
            <div className="text-[10px] font-semibold text-indigo-800 dark:text-indigo-200">
              MCQ Avg ({scoreSummary.got}/{scoreSummary.max})
            </div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-2 dark:border-amber-900 dark:bg-amber-950/40">
            <div className={`font-mono text-base font-extrabold ${feeInfo.due === 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
              ৳{feeInfo.due}
            </div>
            <div className="text-[10px] font-semibold text-amber-900 dark:text-amber-200">
              Due (Paid ৳{feeInfo.paid})
            </div>
          </div>
        </div>

        {/* MCQ / Exam Scores Editor */}
        <div className="mb-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-950">
          <div className="font-bold text-slate-700 dark:text-slate-200">MCQ / Exam Scores (saved automatically)</div>
          {scores.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900">
              <span className="truncate font-semibold">{s.label}</span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-extrabold text-emerald-700 dark:text-emerald-300">
                  {s.score}/{s.total}
                </span>
                <button
                  type="button"
                  onClick={() => updateScores(scores.filter((x) => x.id !== s.id))}
                  className="text-rose-500 hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
          <div className="flex flex-wrap gap-1.5 pt-1">
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Exam name (e.g. Ch-3 MCQ)"
              className="min-w-[140px] flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="number"
              step="0.25"
              value={newScore}
              onChange={(e) => setNewScore(e.target.value)}
              placeholder="Got"
              className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="number"
              value={newTotal}
              onChange={(e) => setNewTotal(e.target.value)}
              placeholder="Out of"
              className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
            />
            <button
              type="button"
              onClick={addScore}
              className="flex items-center gap-1 rounded-lg bg-[#7c1627] px-2.5 py-1 text-[11px] font-bold text-white"
            >
              <Plus className="h-3 w-3" /> Add
            </button>
          </div>
        </div>

        <label className="mb-3 block text-xs font-semibold text-slate-700 dark:text-slate-200">
          Teacher&apos;s Remark (Bangla / English)
          <input
            type="text"
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
          />
        </label>

        {statusMsg && (
          <div className="mb-3 rounded-lg bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
            {statusMsg}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <a
            href={buildWhatsAppUrl(student.parentPhone, waMessage)}
            target="_blank"
            rel="noreferrer"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            Send Parent WhatsApp
          </a>
          <button
            type="button"
            onClick={() => {
              const ok = printHtmlDocument(htmlDoc);
              setStatusMsg(ok ? 'Report Card PDF print dialog opened!' : 'Use Download button.');
            }}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#7c1627] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#61111e]"
          >
            <Printer className="h-4 w-4" />
            Print / PDF
          </button>
          <button
            type="button"
            onClick={() => downloadHtmlDocument(htmlDoc, `report-card-${student.name}-${month}`)}
            className="flex items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            title="Download Report Card HTML"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
