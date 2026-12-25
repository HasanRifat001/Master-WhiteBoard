import React, { useMemo, useState } from 'react';
import { Download, FileText, Printer, X } from 'lucide-react';
import { downloadHtmlDocument, escapeHtml, printHtmlDocument } from '../lib/printableExport';

type OptKey = 'A' | 'B' | 'C' | 'D';
const BN_MAP: Record<OptKey, string> = { A: 'ক', B: 'খ', C: 'গ', D: 'ঘ' };

export interface ExportableMcqItem {
  question: string;
  options: Record<OptKey, string>;
  correct: OptKey | '';
}

interface McqPaperExportModalProps {
  open: boolean;
  defaultTitle?: string;
  questions: ExportableMcqItem[];
  defaultNegativeMark?: number;
  onClose: () => void;
}

export const McqPaperExportModal: React.FC<McqPaperExportModalProps> = ({
  open,
  defaultTitle = 'MCQ Model Test',
  questions,
  defaultNegativeMark = 0,
  onClose,
}) => {
  const [title, setTitle] = useState(defaultTitle);
  const [batchName, setBatchName] = useState('HSC / SSC Batch');
  const [durationText, setDurationText] = useState(`${Math.max(10, questions.length)} মিনিট`);
  const [negativeMark, setNegativeMark] = useState<number>(defaultNegativeMark);
  const [twoColumns, setTwoColumns] = useState(true);
  const [includeOmr, setIncludeOmr] = useState(true);
  const [includeAnswerKey, setIncludeAnswerKey] = useState(true);
  const [banglaLabels, setBanglaLabels] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const fullMarks = questions.length;

  const htmlDoc = useMemo(() => {
    const optLabel = (k: OptKey) => (banglaLabels ? BN_MAP[k] : k);
    const qHtml = questions
      .map(
        (q, i) => `
      <div class="q-item">
        <div class="q-title"><span class="q-num">${i + 1}.</span> ${escapeHtml(q.question)}</div>
        <div class="opts">
          ${(['A', 'B', 'C', 'D'] as OptKey[])
            .map((k) => `<div class="opt"><strong>${optLabel(k)})</strong> ${escapeHtml(q.options[k] || '—')}</div>`)
            .join('')}
        </div>
      </div>`
      )
      .join('');

    const omrRows = questions
      .map(
        (_, i) => `
      <div class="omr-row">
        <span class="omr-num">${String(i + 1).padStart(2, '0')}</span>
        ${(['A', 'B', 'C', 'D'] as OptKey[])
          .map((k) => `<span class="bubble">${optLabel(k)}</span>`)
          .join('')}
      </div>`
      )
      .join('');

    const answerCells = questions
      .map(
        (q, i) =>
          `<div class="ans-cell"><span class="ans-num">${i + 1}.</span> <strong class="ans-key">${q.correct ? `${q.correct} (${BN_MAP[q.correct]})` : '?'}</strong></div>`
      )
      .join('');

    return `<!doctype html>
<html lang="bn">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      font-family: 'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif;
      color: #0f172a;
      background: #fff;
      font-size: 12px;
      line-height: 1.45;
    }
    .paper-header {
      border-bottom: 2px solid #7c1627;
      padding-bottom: 10px;
      margin-bottom: 14px;
      text-align: center;
    }
    .paper-header h1 { margin: 0; font-size: 20px; color: #7c1627; }
    .paper-header .sub { font-size: 12px; font-weight: 600; color: #334155; margin-top: 2px; }
    .meta-bar {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
      font-size: 11px;
      font-weight: 700;
      color: #1e293b;
    }
    .student-line {
      display: grid;
      grid-template-columns: 2fr 1fr 1fr;
      gap: 10px;
      margin-bottom: 14px;
      padding: 8px 10px;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 600;
    }
    .questions {
      column-count: ${twoColumns ? 2 : 1};
      column-gap: 24px;
      column-rule: 1px solid #e2e8f0;
    }
    .q-item {
      break-inside: avoid;
      margin-bottom: 11px;
      padding-bottom: 6px;
      border-bottom: 1px dashed #e2e8f0;
    }
    .q-title { font-weight: 700; margin-bottom: 4px; color: #0f172a; }
    .q-num { color: #7c1627; font-weight: 800; }
    .opts {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 2px 10px;
      padding-left: 14px;
      font-size: 11.5px;
    }
    .opt strong { color: #334155; }
    .page-break { page-break-before: always; margin-top: 24px; padding-top: 16px; border-top: 2px solid #cbd5e1; }
    .section-title {
      font-size: 15px;
      font-weight: 800;
      color: #7c1627;
      border-bottom: 2px solid #7c1627;
      padding-bottom: 6px;
      margin: 0 0 12px;
      text-align: center;
    }
    .omr-meta {
      display: grid;
      grid-template-columns: 2fr 1fr 1fr;
      gap: 10px;
      border: 1.5px solid #0f172a;
      border-radius: 6px;
      padding: 8px 10px;
      margin-bottom: 14px;
      font-weight: 700;
      font-size: 11px;
    }
    .omr-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px 12px;
    }
    .omr-row {
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 3px 6px;
      border: 1px solid #cbd5e1;
      border-radius: 5px;
      break-inside: avoid;
    }
    .omr-num {
      font-family: monospace;
      font-weight: 800;
      width: 20px;
      font-size: 11px;
    }
    .bubble {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 19px;
      height: 19px;
      border: 1.4px solid #334155;
      border-radius: 999px;
      font-size: 9px;
      font-weight: 700;
      color: #334155;
    }
    .ans-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 6px;
    }
    .ans-cell {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 6px 8px;
      font-size: 11px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      break-inside: avoid;
    }
    .ans-num { color: #64748b; font-weight: 700; }
    .ans-key { color: #15803d; font-weight: 800; }
    @media print {
      body { padding: 8px; }
      .page-break { border-top: 0; margin-top: 0; padding-top: 0; }
    }
  </style>
</head>
<body>
  <div class="paper-header">
    <h1>${escapeHtml(title)}</h1>
    <div class="sub">${escapeHtml(batchName)}</div>
    <div class="meta-bar">
      <span>সময়: ${escapeHtml(durationText)}</span>
      <span>মোট প্রশ্ন: ${questions.length} টি</span>
      <span>পূর্ণমান: ${fullMarks}</span>
      ${negativeMark > 0 ? `<span style="color:#b91c1c;">নেগেটিভ মার্কিং: প্রতিটি ভুলে -${negativeMark}</span>` : `<span>নেগেটিভ মার্কিং: নেই</span>`}
    </div>
  </div>
  <div class="student-line">
    <div>নাম: _______________________________</div>
    <div>রোল / ID: ______________</div>
    <div>তারিখ: ____________</div>
  </div>
  <div class="questions">${qHtml}</div>

  ${
    includeOmr
      ? `<div class="page-break">
    <h2 class="section-title">OMR ANSWER SHEET — ${escapeHtml(title)}</h2>
    <div class="omr-meta">
      <div>Student Name: _________________________</div>
      <div>Roll / ID: ___________</div>
      <div>Score: _____ / ${fullMarks}</div>
    </div>
    <p style="font-size:10.5px;color:#475569;margin:0 0 10px;text-align:center;">
      সঠিক উত্তরের বৃত্তটি কালো বা নীল বলপেন দিয়ে সম্পূর্ণ ভরাট করো।${negativeMark > 0 ? ` প্রতিটি ভুল উত্তরে -${negativeMark} কাটা যাবে।` : ''}
    </p>
    <div class="omr-grid">${omrRows}</div>
  </div>`
      : ''
  }

  ${
    includeAnswerKey
      ? `<div class="page-break">
    <h2 class="section-title">TEACHER ANSWER KEY (উত্তরমালা) — ${escapeHtml(title)}</h2>
    <div class="ans-grid">${answerCells}</div>
  </div>`
      : ''
  }
</body>
</html>`;
  }, [title, batchName, durationText, negativeMark, twoColumns, includeOmr, includeAnswerKey, banglaLabels, questions, fullMarks]);

  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px]">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#7c1627] dark:text-[#f1a7b3]" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Question Paper, OMR &amp; Answer Sheet (PDF)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="font-semibold text-slate-700 dark:text-slate-200">
              Exam Title
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="font-semibold text-slate-700 dark:text-slate-200">
              Batch / Subject
              <input
                type="text"
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="font-semibold text-slate-700 dark:text-slate-200">
              Time Allowed
              <input
                type="text"
                value={durationText}
                onChange={(e) => setDurationText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="font-semibold text-slate-700 dark:text-slate-200">
              Negative Marking (Optional)
              <select
                value={negativeMark}
                onChange={(e) => setNegativeMark(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
              >
                <option value={0}>OFF (নেই)</option>
                <option value={0.25}>-0.25 per wrong</option>
                <option value={0.5}>-0.50 per wrong</option>
                <option value={1}>-1.00 per wrong</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-950">
            <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={twoColumns}
                onChange={(e) => setTwoColumns(e.target.checked)}
                className="accent-[#7c1627]"
              />
              2-Column Board Layout
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={banglaLabels}
                onChange={(e) => setBanglaLabels(e.target.checked)}
                className="accent-[#7c1627]"
              />
              Bangla Labels (ক/খ/গ/ঘ)
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={includeOmr}
                onChange={(e) => setIncludeOmr(e.target.checked)}
                className="accent-[#7c1627]"
              />
              Include OMR Bubble Sheet
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={includeAnswerKey}
                onChange={(e) => setIncludeAnswerKey(e.target.checked)}
                className="accent-[#7c1627]"
              />
              Separate Answer Key Page
            </label>
          </div>

          <p className="text-[11px] text-slate-500">
            মোট <strong>{questions.length}</strong> টি প্রশ্ন তৈরি আছে। Print dialog-এ <strong>Save as PDF</strong> সিলেক্ট করলেই বাংলা ফন্ট একদম পরিষ্কার আসবে!
          </p>

          {statusMsg && (
            <div className="rounded-lg bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
              {statusMsg}
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                const ok = printHtmlDocument(htmlDoc);
                setStatusMsg(ok ? 'Print / Save as PDF window opened!' : 'Use Download HTML below.');
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#7c1627] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#61111e]"
            >
              <Printer className="h-4 w-4" />
              Print / Save as PDF
            </button>
            <button
              type="button"
              onClick={() => {
                downloadHtmlDocument(htmlDoc, `${title.replace(/\s+/g, '-').toLowerCase()}-omr`);
                setStatusMsg('Printable HTML downloaded — open in browser to print PDF!');
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-4 w-4" />
              Download
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
