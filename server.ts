import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

const app = express();
app.use(express.json({ limit: '14mb' }));

// Lightweight sliding-window IP rate limiter (no external dependency)
function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const prev = (buckets.get(ip) || []).filter((ts) => now - ts < windowMs);
    if (prev.length >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests in a short time. Please wait a minute and try again.',
      });
      return;
    }
    prev.push(now);
    buckets.set(ip, prev);
    // Periodically prevent unbounded memory growth
    if (buckets.size > 500) {
      for (const [k, list] of buckets.entries()) {
        if (!list.length || now - list[list.length - 1] > windowMs) buckets.delete(k);
      }
    }
    next();
  };
}

const aiLimiter = createRateLimiter(30, 10 * 60 * 1000);
const imageSearchLimiter = createRateLimiter(60, 10 * 60 * 1000);
app.use(
  [
    '/api/ai-check',
    '/api/ai-translate',
    '/api/ai-question-diagram',
    '/api/ai-ocr',
    '/api/ai-math-solve',
    '/api/ai-summary-quiz',
    '/api/ai-parse-mcq',
    '/api/ai-extract-mcq-image',
    '/api/ai-transcribe-audio',
    '/api/ai-formula-search',
    '/api/google-search',
  ],
  aiLimiter
);

const imageSearchCache = new Map<string, { ts: number; payload: unknown }>();
const IMAGE_CACHE_TTL_MS = 10 * 60 * 1000;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function handleGeminiError(err: unknown, res: Response, fallbackMsg: string) {
  const message = err instanceof Error ? err.message : fallbackMsg;
  if (message.includes('API_KEY') || message.includes('403') || message.includes('PERMISSION_DENIED')) {
    res.status(403).json({
      error: 'Gemini API key rejected or missing. Please check Settings > Secrets.',
    });
    return;
  }
  if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
    res.status(429).json({
      error: 'AI quota reached temporarily. Please wait a moment and try again.',
    });
    return;
  }
  res.status(500).json({ error: fallbackMsg });
}

function sanitizeSvg(raw: string): string {
  const trimmed = raw.trim();
  const match = /<svg[\s\S]*?<\/svg>/i.exec(trimmed);
  if (!match) return '';
  let svg = match[0];
  // Remove active scripting, animation, style injection, and external embedding vectors
  svg = svg.replace(/<script[\s\S]*?<\/script>/gi, '');
  svg = svg.replace(/<style[\s\S]*?<\/style>/gi, '');
  svg = svg.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '');
  svg = svg.replace(/<iframe[\s\S]*?<\/iframe>/gi, '');
  svg = svg.replace(/<object[\s\S]*?<\/object>/gi, '');
  svg = svg.replace(/<embed[\s\S]*?>/gi, '');
  svg = svg.replace(/<(?:animate|animateTransform|set|use)\b[^>]*>/gi, '');
  svg = svg.replace(/<\/(?:animate|animateTransform|set|use)>/gi, '');
  svg = svg.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  svg = svg.replace(/(?:href|xlink:href)\s*=\s*(?:"\s*(?:javascript|data|https?):[^"]*"|'\s*(?:javascript|data|https?):[^']*')/gi, '');
  svg = svg.replace(/url\(\s*['"]?(?:javascript|data|https?):[^)]*\)/gi, 'none');
  svg = svg.replace(/expression\s*\([^)]*\)/gi, '');
  if (!/xmlns\s*=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return svg;
}

interface AiOcrRequestBody {
  imageBase64?: string;
  mimeType?: string;
  subject?: string;
  lang?: 'auto' | 'en' | 'bn';
  mode?: 'text' | 'math';
}

app.post('/api/ai-ocr', async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as AiOcrRequestBody;
    const rawImage = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const mimeType = body.mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    const subject = typeof body.subject === 'string' ? body.subject.slice(0, 40) : 'General';
    const lang = body.lang === 'bn' ? 'bn' : body.lang === 'en' ? 'en' : 'auto';
    const mode = body.mode === 'math' ? 'math' : 'text';

    if (!rawImage) {
      res.status(400).json({ error: 'No handwriting image provided.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Check Settings > Secrets.',
      });
      return;
    }

    const langHint =
      lang === 'bn'
        ? 'Bangla (বাংলা Unicode only, do not translate).'
        : lang === 'en'
        ? 'English (keep words verbatim).'
        : 'Bangla in বাংলা Unicode, English in English. Do not translate.';

    const prompt =
      mode === 'math'
        ? `Transcribe handwritten text/equations (${subject}). ${langHint} Use Unicode math symbols. Output ONLY the transcription.`
        : `Read the handwritten text verbatim. ${langHint} Do NOT solve, format as formula, explain, or translate. Output ONLY the exact text.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: rawImage,
        },
        {
          type: 'text',
          text: prompt,
        },
      ],
      system_instruction: 'Fast verbatim OCR. Return only the exact handwritten words with line breaks.',
      generation_config: {
        temperature: 0,
        max_output_tokens: 320,
        thinking_level: 'minimal',
      },
      store: false,
    });

    const text = (interaction.output_text || '').trim();
    if (!text) {
      res.status(422).json({
        error: 'Could not read clear handwriting in this area. Try writing slightly larger or zooming in.',
      });
      return;
    }

    res.json({ text });
  } catch (err) {
    handleGeminiError(err, res, 'Could not recognize handwriting right now.');
  }
});

interface AiMathSolveBody {
  text?: string;
  imageBase64?: string;
  mimeType?: string;
  lang?: 'en' | 'bn';
}

app.post('/api/ai-math-solve', async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as AiMathSolveBody;
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, 2000) : '';
    const rawImage = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const mimeType = body.mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    const lang = body.lang === 'bn' ? 'bn' : 'en';

    if (!text && !rawImage) {
      res.status(400).json({ error: 'Provide a math problem or select handwriting on the board.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured. Check Settings > Secrets.' });
      return;
    }

    const parts: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
    > = [];
    if (rawImage) {
      parts.push({ type: 'image', mime_type: mimeType, data: rawImage });
    }
    const langRule =
      lang === 'bn'
        ? 'Write explanations in simple Bengali (বাংলা), keeping math symbols standard.'
        : 'Write explanations in clear, concise English.';
    parts.push({
      type: 'text',
      text: text
        ? `Solve this math/physics problem step by step: ${text}\n${langRule}`
        : `Read the handwritten math/physics problem from the image and solve it step by step.\n${langRule}`,
    });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a precise Math and Physics tutor. Solve step by step using clean Unicode math notation (², ³, √, π, ÷, ×, ≤, ≥, →). If the problem involves a single-variable function in x that can be plotted (like y = x^2 - 4), set graphExpr to just the expression in x (e.g. "x^2 - 4"), otherwise empty string "".',
      input: parts,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            problem: { type: 'string' },
            steps: { type: 'array', items: { type: 'string' } },
            finalAnswer: { type: 'string' },
            graphExpr: { type: 'string' },
            tip: { type: 'string' },
          },
          required: ['problem', 'steps', 'finalAnswer', 'graphExpr', 'tip'],
        },
      },
    });

    const out = interaction.output_text?.trim();
    if (!out) {
      res.status(502).json({ error: 'Empty response from AI Math Solver.' });
      return;
    }
    res.json(JSON.parse(out));
  } catch (err) {
    handleGeminiError(err, res, 'Could not solve this problem right now.');
  }
});

interface AiSummaryQuizBody {
  text?: string;
  subject?: string;
  lang?: 'en' | 'bn';
  count?: number;
}

app.post('/api/ai-summary-quiz', async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as AiSummaryQuizBody;
    const rawText = typeof body.text === 'string' ? body.text.trim().slice(0, 12000) : '';
    const subject = typeof body.subject === 'string' ? body.subject.slice(0, 40) : 'General';
    const lang = body.lang === 'bn' ? 'bn' : 'en';
    const count = Math.max(3, Math.min(8, Number(body.count) || 5));

    if (!rawText) {
      res.status(400).json({ error: 'Write or OCR some notes on the page first.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured. Check Settings > Secrets.' });
      return;
    }

    const langRule =
      lang === 'bn'
        ? 'Write summary bullets, questions, options, and explanations in clear Bengali (বাংলা), keeping formulas/symbols standard.'
        : 'Write summary bullets, questions, options, and explanations in clear English.';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        `You are an expert ${subject} teacher creating a concise student revision pack from classroom notes. ${langRule} Generate exactly ${count} high-quality MCQ questions with 4 options each and one correct answer letter ("A", "B", "C", or "D").`,
      input: `Subject: ${subject}\n\nClassroom Notes:\n${rawText}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            summaryBullets: { type: 'array', items: { type: 'string' } },
            keyFormulas: { type: 'array', items: { type: 'string' } },
            mcqs: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  optionA: { type: 'string' },
                  optionB: { type: 'string' },
                  optionC: { type: 'string' },
                  optionD: { type: 'string' },
                  correct: { type: 'string' },
                  explanation: { type: 'string' },
                },
                required: ['question', 'optionA', 'optionB', 'optionC', 'optionD', 'correct', 'explanation'],
              },
            },
          },
          required: ['title', 'summaryBullets', 'keyFormulas', 'mcqs'],
        },
      },
    });

    const out = interaction.output_text?.trim();
    if (!out) {
      res.status(502).json({ error: 'Empty response from AI Summary & Quiz generator.' });
      return;
    }
    res.json(JSON.parse(out));
  } catch (err) {
    handleGeminiError(err, res, 'Could not generate summary & quiz right now.');
  }
});

interface AiCheckRequestBody {
  text?: string;
  subject?: string;
  lang?: 'en' | 'bn';
}

app.post('/api/ai-check', async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as AiCheckRequestBody;
    const rawText = typeof body.text === 'string' ? body.text.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject.slice(0, 40) : 'General';
    const lang = body.lang === 'bn' ? 'bn' : 'en';

    if (!rawText) {
      res.status(400).json({ error: 'Page text is empty. Type some notes, formulas, or code first.' });
      return;
    }
    if (rawText.length > 12000) {
      res.status(400).json({ error: 'Text is too long to check in one pass (max 12,000 characters).' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to enable AI Check.',
      });
      return;
    }

    const langInstruction =
      lang === 'bn'
        ? 'Write summary and reason explanations in clear, simple Bengali (বাংলা). Keep mathematical symbols, formulas, chemical equations, and code exact.'
        : 'Write summary and reason explanations in clear, concise English.';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        `You are an expert ${subject} teacher reviewing a classroom whiteboard note for mistakes. ` +
        `Check carefully for: spelling/grammar errors, incorrect mathematical equations or calculations, ` +
        `wrong physics formulas/units, unbalanced/incorrect chemistry equations, and syntax/logic errors in C or Python code. ` +
        `${langInstruction} ` +
        `If there are no mistakes, return an empty issues array and state that the note looks correct. ` +
        `Always set correctedText to the complete improved version of the original text.`,
      input: `Subject: ${subject}\n\nWhiteboard Note:\n${rawText}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string', description: 'Short overall verdict of the note.' },
            correctedText: { type: 'string', description: 'The full corrected note text.' },
            issues: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  original: { type: 'string', description: 'Exact wrong snippet from the text.' },
                  correction: { type: 'string', description: 'Suggested replacement.' },
                  reason: { type: 'string', description: 'Brief explanation of why it is wrong.' },
                  severity: { type: 'string', description: 'error, warning, or suggestion' },
                },
                required: ['original', 'correction', 'reason', 'severity'],
              },
            },
          },
          required: ['summary', 'correctedText', 'issues'],
        },
      },
    });

    const output = interaction.output_text?.trim();
    if (!output) {
      res.status(502).json({ error: 'Empty response from AI service.' });
      return;
    }

    const parsed = JSON.parse(output);
    res.json(parsed);
  } catch (err: unknown) {
    handleGeminiError(err, res, 'Could not complete AI check right now. Please try again.');
  }
});

interface AiTranslateRequestBody {
  text?: string;
  target?: 'auto' | 'en' | 'bn';
}

app.post('/api/ai-translate', async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as AiTranslateRequestBody;
    const rawText = typeof body.text === 'string' ? body.text.trim() : '';
    const target = body.target === 'en' || body.target === 'bn' ? body.target : 'auto';

    if (!rawText) {
      res.status(400).json({ error: 'Please enter or load a question/text to translate.' });
      return;
    }
    if (rawText.length > 12000) {
      res.status(400).json({ error: 'Text is too long (max 12,000 characters).' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
      });
      return;
    }

    const targetRule =
      target === 'en'
        ? 'Translate the text accurately into clear, natural academic English.'
        : target === 'bn'
        ? 'Translate the text accurately into clear, natural academic Bengali (বাংলা).'
        : 'Detect the primary language. If it is mostly Bengali (বাংলা), translate to clear academic English. If it is mostly English (or another language), translate to clear academic Bengali (বাংলা).';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        `You are an expert bilingual English-Bengali classroom teacher. ${targetRule} ` +
        `Preserve all math symbols, variables, numbers, chemical formulas, units, MCQ option labels (A/B/C/D or ক/খ/গ/ঘ adapted cleanly), and code blocks accurately.`,
      input: rawText,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            detectedLang: { type: 'string', description: 'Source language detected (en or bn).' },
            targetLang: { type: 'string', description: 'Output language (en or bn).' },
            translatedText: { type: 'string', description: 'Clean translated text.' },
          },
          required: ['detectedLang', 'targetLang', 'translatedText'],
        },
      },
    });

    const output = interaction.output_text?.trim();
    if (!output) {
      res.status(502).json({ error: 'Empty response from translation service.' });
      return;
    }
    res.json(JSON.parse(output));
  } catch (err: unknown) {
    handleGeminiError(err, res, 'Could not translate text right now. Please try again.');
  }
});

interface AiDiagramRequestBody {
  question?: string;
  subject?: string;
  lang?: 'en' | 'bn';
}

app.post('/api/ai-question-diagram', async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as AiDiagramRequestBody;
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject.slice(0, 40) : 'Physics';
    const lang = body.lang === 'bn' ? 'bn' : 'en';

    if (!question) {
      res.status(400).json({ error: 'Please type a Physics, Chemistry, or Math question first.' });
      return;
    }
    if (question.length > 6000) {
      res.status(400).json({ error: 'Question is too long (max 6,000 characters).' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
      });
      return;
    }

    const langRule =
      lang === 'bn'
        ? 'Write title, given, formula, steps, and answer in simple Bengali (বাংলা). Keep math/chemistry symbols in standard notation.'
        : 'Write title, given, formula, steps, and answer in clear, concise English.';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        `You are a master ${subject} teacher who converts textbook questions into clear step-by-step analyses AND crisp educational vector diagrams for a classroom smart board. ` +
        `${langRule} ` +
        `For the "svg" field, produce a SINGLE self-contained, textbook-quality SVG diagram strictly sized viewBox="0 0 640 380" width="640" height="380" with a clean white rounded background (<rect width="640" height="380" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>). ` +
        `Use crisp lines, arrows (SVG marker or polygon arrowheads), clear sans-serif labels (font-size 13-16), and high-contrast classroom colors (#14213d navy, #7c1627 burgundy, #c92a2a red, #1d4ed8 blue, #15803d green, #d97706 amber). ` +
        `Do NOT include <script>, <foreignObject>, external links, or event handlers. Draw the real diagram matching the question: e.g. inclined plane/free-body forces/circuit/optics rays for Physics; molecular structure/reaction setup/apparatus/energy diagram for Chemistry; labeled triangle/circle/coordinate graph/geometry figure for Math.`,
      input: `Subject: ${subject}\nQuestion:\n${question}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Short descriptive title for the diagram.' },
            given: { type: 'string', description: 'Given data / parameters extracted from the question.' },
            formula: { type: 'string', description: 'Key formula(s) used.' },
            steps: {
              type: 'array',
              items: { type: 'string' },
              description: 'Concise numbered solution steps.',
            },
            answer: { type: 'string', description: 'Final result or key takeaway.' },
            svg: { type: 'string', description: 'Valid self-contained SVG markup (640x380).' },
          },
          required: ['title', 'given', 'formula', 'steps', 'answer', 'svg'],
        },
      },
    });

    const output = interaction.output_text?.trim();
    if (!output) {
      res.status(502).json({ error: 'Empty response from AI diagram generator.' });
      return;
    }

    const parsed = JSON.parse(output) as {
      title: string;
      given: string;
      formula: string;
      steps: string[];
      answer: string;
      svg: string;
    };
    const safeSvg = sanitizeSvg(parsed.svg || '');
    if (!safeSvg) {
      res.status(502).json({ error: 'Could not construct a valid diagram for this question. Try adding more detail.' });
      return;
    }
    res.json({ ...parsed, svg: safeSvg });
  } catch (err: unknown) {
    handleGeminiError(err, res, 'Could not analyze question into a diagram right now.');
  }
});

interface OpenverseImage {
  id?: string;
  title?: string;
  url?: string;
  thumbnail?: string;
  width?: number;
  height?: number;
  foreign_landing_url?: string;
  license?: string;
  license_version?: string;
}

interface WikiArticlePage {
  pageid?: number;
  title?: string;
  fullurl?: string;
  thumbnail?: {
    source?: string;
    width?: number;
    height?: number;
  };
}

interface SearchImageItem {
  id: string;
  title: string;
  thumbUrl: string;
  fullUrl: string;
  width: number;
  height: number;
  sourceUrl: string;
  license: string;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'MasterWhiteboard/1.0 (Classroom Educational Tool)' },
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    return (await resp.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

app.get('/api/image-search', imageSearchLimiter, async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q || q.length > 120) {
      res.status(400).json({ error: 'Enter a search term (1–120 characters).' });
      return;
    }
    const cacheKey = q.toLowerCase();
    const cached = imageSearchCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < IMAGE_CACHE_TTL_MS) {
      res.json(cached.payload);
      return;
    }

    const wikiUrl = new URL('https://en.wikipedia.org/w/api.php');
    wikiUrl.searchParams.set('action', 'query');
    wikiUrl.searchParams.set('generator', 'search');
    wikiUrl.searchParams.set('gsrsearch', q);
    wikiUrl.searchParams.set('gsrlimit', '12');
    wikiUrl.searchParams.set('prop', 'pageimages|info');
    wikiUrl.searchParams.set('piprop', 'thumbnail');
    wikiUrl.searchParams.set('pithumbsize', '520');
    wikiUrl.searchParams.set('inprop', 'url');
    wikiUrl.searchParams.set('format', 'json');

    const openverseUrl = new URL('https://api.openverse.org/v1/images/');
    openverseUrl.searchParams.set('q', q);
    openverseUrl.searchParams.set('page_size', '12');

    const [wikiData, ovData] = await Promise.all([
      fetchJsonWithTimeout<{ query?: { pages?: Record<string, WikiArticlePage> } }>(wikiUrl.toString(), 7000),
      fetchJsonWithTimeout<{ results?: OpenverseImage[] }>(openverseUrl.toString(), 7000),
    ]);

    const seen = new Set<string>();
    const results: SearchImageItem[] = [];

    // Prefer Wikipedia educational diagrams & images first
    const wikiPages = Object.values(wikiData?.query?.pages || {});
    for (const p of wikiPages) {
      const src = p.thumbnail?.source;
      if (!src || seen.has(src)) continue;
      seen.add(src);
      results.push({
        id: `wiki-${p.pageid || src}`,
        title: p.title || q,
        thumbUrl: src,
        fullUrl: src,
        width: p.thumbnail?.width || 520,
        height: p.thumbnail?.height || 390,
        sourceUrl: p.fullurl || '',
        license: 'Wikipedia',
      });
    }

    // Supplement with Openverse CC-licensed photos & illustrations
    for (const img of ovData?.results || []) {
      const fullUrl = img.url;
      if (!fullUrl || seen.has(fullUrl)) continue;
      seen.add(fullUrl);
      const thumbUrl = img.thumbnail || fullUrl;
      const licenseLabel = img.license
        ? `CC ${img.license.toUpperCase()}${img.license_version ? ` ${img.license_version}` : ''}`
        : 'Openverse';
      results.push({
        id: `ov-${img.id || fullUrl}`,
        title: img.title || q,
        thumbUrl,
        fullUrl,
        width: img.width || 600,
        height: img.height || 400,
        sourceUrl: img.foreign_landing_url || '',
        license: licenseLabel,
      });
      if (results.length >= 16) break;
    }

    const payload = { query: q, results: results.slice(0, 16) };
    imageSearchCache.set(cacheKey, { ts: Date.now(), payload });
    res.json(payload);
  } catch {
    res.status(500).json({ error: 'Image search failed or timed out. Please try another keyword.' });
  }
});

// =========================================================================
// LIVE CLASSROOM STUDENT MCQ POLLING (QR Code + SSE Real-Time Analysis)
// =========================================================================
type McqChoice = 'A' | 'B' | 'C' | 'D';
type McqMode = 'live' | 'self';

interface McqResponseRecord {
  deviceId: string;
  name: string;
  roll: string;
  choice: McqChoice;
  ts: number;
}

interface McqParticipant {
  deviceId: string;
  name: string;
  roll: string;
  phone?: string;
  joinedAt: number;
}

interface McqQuestionItem {
  question: string;
  options: Record<McqChoice, string>;
  correct: McqChoice;
}

interface McqSession {
  code: string;
  title?: string;
  mode?: McqMode;
  resultsPublished?: boolean;
  showResultOnSubmit?: boolean;
  negativeMark?: number;
  durationMinutes?: number;
  timerStartedAt?: number;
  submittedBy?: Record<string, number>;
  question: string;
  options: Record<McqChoice, string>;
  correct: McqChoice;
  quiz: McqQuestionItem[];
  currentIndex: number;
  // Map of questionIndex -> deviceId -> choice
  quizAnswers: Record<number, Record<string, { choice: McqChoice; name: string; roll: string; ts: number }>>;
  revealed: boolean;
  participants: McqParticipant[];
  responses: McqResponseRecord[];
  createdAt: number;
  clients: Set<Response>;
}

const mcqSessions = new Map<string, McqSession>();
const MCQ_STORE_PATH = '/tmp/mw_mcq_rooms.json';
let mcqSaveTimer: ReturnType<typeof setTimeout> | null = null;

function saveMcqRoomsNow() {
  try {
    const serialized: Array<Omit<McqSession, 'clients'>> = [];
    for (const s of mcqSessions.values()) {
      const { clients: _clients, ...rest } = s;
      serialized.push(rest);
    }
    fs.writeFileSync(MCQ_STORE_PATH, JSON.stringify(serialized), 'utf8');
  } catch {
    // ignore disk errors
  }
}

function scheduleSaveMcqRooms() {
  if (mcqSaveTimer) clearTimeout(mcqSaveTimer);
  mcqSaveTimer = setTimeout(() => {
    mcqSaveTimer = null;
    saveMcqRoomsNow();
  }, 300);
}

function loadMcqRoomsFromDisk() {
  try {
    if (!fs.existsSync(MCQ_STORE_PATH)) return;
    const raw = fs.readFileSync(MCQ_STORE_PATH, 'utf8');
    const arr = JSON.parse(raw) as Array<Omit<McqSession, 'clients'>>;
    if (!Array.isArray(arr)) return;
    const now = Date.now();
    for (const item of arr) {
      if (!item?.code || now - (item.createdAt || 0) > 24 * 60 * 60 * 1000) continue;
      if (!mcqSessions.has(item.code)) {
        mcqSessions.set(item.code, { ...item, clients: new Set() });
      }
    }
  } catch {
    // ignore corrupt disk snapshot
  }
}

loadMcqRoomsFromDisk();

function makeRoomCode(len = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function sanitizeMcqPhone(raw: unknown): string {
  return String(raw || '').replace(/[^\d+]/g, '').slice(0, 18);
}

function buildStudentAnswersMap(s: McqSession, deviceId: string): Record<number, McqChoice> {
  const out: Record<number, McqChoice> = {};
  if (!deviceId) return out;
  for (const [qIdxStr, ansMap] of Object.entries(s.quizAnswers)) {
    const rec = ansMap?.[deviceId];
    if (rec && (rec.choice === 'A' || rec.choice === 'B' || rec.choice === 'C' || rec.choice === 'D')) {
      out[Number(qIdxStr)] = rec.choice;
    }
  }
  return out;
}

function buildStudentResult(s: McqSession, deviceId: string) {
  const totalQuestions = Math.max(1, s.quiz.length);
  const myAnswers = buildStudentAnswersMap(s, deviceId);
  let right = 0;
  let wrong = 0;
  const wrongItems: Array<{ qNum: number; picked: McqChoice; correct: McqChoice }> = [];
  for (let i = 0; i < s.quiz.length; i++) {
    const pick = myAnswers[i];
    if (!pick) continue;
    if (pick === s.quiz[i].correct) {
      right += 1;
    } else {
      wrong += 1;
      wrongItems.push({ qNum: i + 1, picked: pick, correct: s.quiz[i].correct });
    }
  }
  const answered = right + wrong;
  const skipped = Math.max(0, totalQuestions - answered);
  const negRate = typeof s.negativeMark === 'number' && s.negativeMark > 0 ? s.negativeMark : 0;
  const deducted = Number((wrong * negRate).toFixed(2));
  const netScore = Number((right - deducted).toFixed(2));
  const accuracyPct = totalQuestions > 0 ? Math.round((right / totalQuestions) * 100) : 0;
  return {
    right,
    wrong,
    skipped,
    answered,
    negativeMark: negRate,
    deducted,
    netScore,
    totalQuestions,
    accuracyPct,
    wrongItems,
    submittedAt: s.submittedBy?.[deviceId] || 0,
  };
}

function buildLeaderboard(s: McqSession) {
  const totalQ = Math.max(1, s.quiz.length);
  const stats = new Map<
    string,
    {
      deviceId: string;
      name: string;
      roll: string;
      phone: string;
      score: number;
      wrong: number;
      answered: number;
      submittedAt: number;
      answers: Record<number, McqChoice>;
      wrongItems: Array<{ qNum: number; picked: McqChoice; correct: McqChoice }>;
    }
  >();
  for (const p of s.participants) {
    stats.set(p.deviceId, {
      deviceId: p.deviceId,
      name: p.name,
      roll: p.roll,
      phone: p.phone || '',
      score: 0,
      wrong: 0,
      answered: 0,
      submittedAt: s.submittedBy?.[p.deviceId] || 0,
      answers: {},
      wrongItems: [],
    });
  }
  for (const [qIdxStr, ansMap] of Object.entries(s.quizAnswers)) {
    const qIdx = Number(qIdxStr);
    const qObj = s.quiz[qIdx];
    if (!qObj) continue;
    for (const [devId, rec] of Object.entries(ansMap)) {
      let row = stats.get(devId);
      if (!row) {
        row = {
          deviceId: devId,
          name: rec.name,
          roll: rec.roll,
          phone: '',
          score: 0,
          wrong: 0,
          answered: 0,
          submittedAt: s.submittedBy?.[devId] || 0,
          answers: {},
          wrongItems: [],
        };
        stats.set(devId, row);
      }
      row.answered += 1;
      row.answers[qIdx] = rec.choice;
      if (rec.choice === qObj.correct) {
        row.score += 1;
      } else {
        row.wrong += 1;
        row.wrongItems.push({ qNum: qIdx + 1, picked: rec.choice, correct: qObj.correct });
      }
    }
  }
  const negRate = typeof s.negativeMark === 'number' && s.negativeMark > 0 ? s.negativeMark : 0;
  return [...stats.values()]
    .map((r) => {
      const skipped = Math.max(0, totalQ - r.answered);
      const deducted = Number((r.wrong * negRate).toFixed(2));
      const netScore = Number((r.score - deducted).toFixed(2));
      return {
        ...r,
        wrongItems: r.wrongItems.sort((a, b) => a.qNum - b.qNum),
        right: r.score,
        skipped,
        negativeMark: negRate,
        deducted,
        netScore,
        totalQuestions: totalQ,
        accuracyPct: totalQ > 0 ? Math.round((r.score / totalQ) * 100) : 0,
      };
    })
    .sort((a, b) => b.netScore - a.netScore || b.score - a.score || b.answered - a.answered || a.name.localeCompare(b.name))
    .map((r, i) => ({ rank: i + 1, ...r }));
}

function buildMcqPayload(s: McqSession, isTeacher: boolean, viewerDeviceId = '') {
  const counts: Record<McqChoice, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const r of s.responses) counts[r.choice] += 1;
  const total = s.responses.length;
  const percentages: Record<McqChoice, number> = {
    A: total ? Math.round((counts.A / total) * 100) : 0,
    B: total ? Math.round((counts.B / total) * 100) : 0,
    C: total ? Math.round((counts.C / total) * 100) : 0,
    D: total ? Math.round((counts.D / total) * 100) : 0,
  };
  const showCorrect = isTeacher || s.revealed || Boolean(s.resultsPublished);
  const viewerSubmitted = Boolean(viewerDeviceId && s.submittedBy?.[viewerDeviceId]);
  const revealAllAnswers = isTeacher || Boolean(s.resultsPublished) || (Boolean(s.showResultOnSubmit) && viewerSubmitted);
  const correctCount = showCorrect ? counts[s.correct] : null;
  const wrongCount = showCorrect ? total - counts[s.correct] : null;
  const accuracyPct =
    total && showCorrect ? Math.round((counts[s.correct] / total) * 100) : null;
  const topChoice: McqChoice | null =
    total > 0
      ? (['A', 'B', 'C', 'D'] as McqChoice[]).reduce((best, k) =>
          counts[k] > counts[best] ? k : best
        )
      : null;
  const joinedCount = s.participants.length;
  const pendingCount = Math.max(0, joinedCount - total);
  const submittedCount = Object.keys(s.submittedBy || {}).length;
  const answerKey: McqChoice[] | undefined = revealAllAnswers
    ? s.quiz.map((q) => q.correct)
    : undefined;

  return {
    code: s.code,
    title: s.title || 'MCQ Test',
    mode: s.mode || 'live',
    resultsPublished: Boolean(s.resultsPublished),
    showResultOnSubmit: Boolean(s.showResultOnSubmit),
    negativeMark: typeof s.negativeMark === 'number' && s.negativeMark > 0 ? s.negativeMark : 0,
    durationMinutes: typeof s.durationMinutes === 'number' && s.durationMinutes > 0 ? s.durationMinutes : 0,
    timerStartedAt: typeof s.timerStartedAt === 'number' && s.timerStartedAt > 0 ? s.timerStartedAt : 0,
    timerEndsAt:
      s.durationMinutes && s.durationMinutes > 0 && s.timerStartedAt && s.timerStartedAt > 0
        ? s.timerStartedAt + s.durationMinutes * 60 * 1000
        : 0,
    submittedCount,
    question: s.question,
    options: s.options,
    revealed: s.revealed,
    correct: showCorrect ? s.correct : undefined,
    counts,
    percentages,
    total,
    joinedCount,
    pendingCount,
    correctCount,
    wrongCount,
    topChoice,
    accuracyPct,
    quizIndex: s.currentIndex,
    quizTotal: s.quiz.length,
    studentQuiz: s.quiz.map((q) => ({
      question: q.question,
      options: q.options,
      ...(revealAllAnswers ? { correct: q.correct } : {}),
    })),
    answerKey,
    myAnswers: viewerDeviceId ? buildStudentAnswersMap(s, viewerDeviceId) : undefined,
    mySubmitted: viewerSubmitted,
    myResult: viewerDeviceId && revealAllAnswers ? buildStudentResult(s, viewerDeviceId) : undefined,
    leaderboard: isTeacher || s.revealed || s.resultsPublished ? buildLeaderboard(s) : undefined,
    participants: isTeacher ? [...s.participants].sort((a, b) => b.joinedAt - a.joinedAt) : undefined,
    responses: isTeacher || s.revealed ? [...s.responses].sort((a, b) => b.ts - a.ts) : undefined,
  };
}

function broadcastMcq(s: McqSession) {
  scheduleSaveMcqRooms();
  const teacherChunk = `data: ${JSON.stringify(buildMcqPayload(s, true))}\n\n`;
  const studentChunk = `data: ${JSON.stringify(buildMcqPayload(s, false))}\n\n`;
  for (const client of s.clients) {
    try {
      const isTeacher = Boolean((client as unknown as { __isTeacher?: boolean }).__isTeacher);
      client.write(isTeacher ? teacherChunk : studentChunk);
    } catch {
      s.clients.delete(client);
    }
  }
}

function pruneOldRooms() {
  const now = Date.now();
  const maxAge = 6 * 60 * 60 * 1000;
  for (const [k, s] of mcqSessions.entries()) {
    if (now - s.createdAt > maxAge && s.clients.size === 0) mcqSessions.delete(k);
  }
  for (const [k, r] of remoteSessions.entries()) {
    if (now - r.createdAt > maxAge && r.clients.size === 0) remoteSessions.delete(k);
  }
  for (const [k, l] of liveBoardSessions.entries()) {
    if (now - l.createdAt > maxAge && l.clients.size === 0) liveBoardSessions.delete(k);
  }
}

app.post('/api/mcq/session', (req: Request, res: Response) => {
  pruneOldRooms();
  const body = (req.body || {}) as {
    code?: string;
    title?: string;
    question?: string;
    options?: Partial<Record<McqChoice, string>>;
    correct?: string;
    resetVotes?: boolean;
  };
  const requestedCode = typeof body.code === 'string' ? body.code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) : '';
  const code = requestedCode && mcqSessions.has(requestedCode) ? requestedCode : makeRoomCode(6);
  const existing = mcqSessions.get(code);
  const validChoice = (v: unknown): McqChoice =>
    v === 'A' || v === 'B' || v === 'C' || v === 'D' ? v : 'A';

  const options: Record<McqChoice, string> = {
    A: String(body.options?.A ?? existing?.options.A ?? '').slice(0, 220),
    B: String(body.options?.B ?? existing?.options.B ?? '').slice(0, 220),
    C: String(body.options?.C ?? existing?.options.C ?? '').slice(0, 220),
    D: String(body.options?.D ?? existing?.options.D ?? '').slice(0, 220),
  };

  if (existing) {
    if (body.title) existing.title = String(body.title).trim().slice(0, 100);
    existing.question = String(body.question ?? existing.question).slice(0, 600);
    existing.options = options;
    existing.correct = validChoice(body.correct ?? existing.correct);
    existing.quiz[existing.currentIndex] = {
      question: existing.question,
      options: existing.options,
      correct: existing.correct,
    };
    if (body.resetVotes) {
      existing.responses = [];
      existing.quizAnswers[existing.currentIndex] = {};
      existing.revealed = false;
    }
    broadcastMcq(existing);
    res.json(buildMcqPayload(existing, true));
    return;
  }

  const firstQ: McqQuestionItem = {
    question: String(body.question || 'Choose the correct option').slice(0, 600),
    options,
    correct: validChoice(body.correct),
  };

  const session: McqSession = {
    code,
    title: String(body.title || 'Live MCQ Quiz').trim().slice(0, 100),
    mode: 'live',
    resultsPublished: false,
    showResultOnSubmit: false,
    submittedBy: {},
    question: firstQ.question,
    options: firstQ.options,
    correct: firstQ.correct,
    quiz: [firstQ],
    currentIndex: 0,
    quizAnswers: { 0: {} },
    revealed: false,
    participants: [],
    responses: [],
    createdAt: Date.now(),
    clients: new Set(),
  };
  mcqSessions.set(code, session);
  scheduleSaveMcqRooms();
  res.json(buildMcqPayload(session, true));
});

app.get('/api/mcq/session/:code', (req: Request, res: Response) => {
  const code = String(req.params.code || '').toUpperCase();
  const s = mcqSessions.get(code);
  if (!s) {
    res.status(404).json({ error: 'MCQ room not found or expired.' });
    return;
  }
  const isTeacher = req.query.teacher === '1';
  const deviceId = typeof req.query.deviceId === 'string' ? req.query.deviceId.slice(0, 64) : '';
  res.json(buildMcqPayload(s, isTeacher, deviceId));
});

app.get('/api/mcq/session/:code/stream', (req: Request, res: Response) => {
  const code = String(req.params.code || '').toUpperCase();
  const s = mcqSessions.get(code);
  if (!s) {
    res.status(404).json({ error: 'MCQ room not found.' });
    return;
  }
  const isTeacher = req.query.teacher === '1';
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  (res as unknown as { __isTeacher?: boolean }).__isTeacher = isTeacher;
  s.clients.add(res);
  res.write(`data: ${JSON.stringify(buildMcqPayload(s, isTeacher))}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    s.clients.delete(res);
  });
});

app.post('/api/mcq/session/:code/join', (req: Request, res: Response) => {
  const code = String(req.params.code || '').toUpperCase();
  const s = mcqSessions.get(code);
  if (!s) {
    res.status(404).json({ error: 'MCQ room not found or expired.' });
    return;
  }
  const body = (req.body || {}) as {
    name?: string;
    roll?: string;
    phone?: string;
    deviceId?: string;
  };
  const name = String(body.name || '').trim().slice(0, 48);
  const roll = String(body.roll || '').trim().slice(0, 24);
  const phone = sanitizeMcqPhone(body.phone);
  if (!name || !roll) {
    res.status(400).json({ error: 'Name and Student ID / Roll are required.' });
    return;
  }
  const deviceId = String(body.deviceId || `${name}-${roll}`).slice(0, 64);
  const idx = s.participants.findIndex((p) => p.deviceId === deviceId);
  const prevPhone = idx >= 0 ? s.participants[idx].phone || '' : '';
  const rec: McqParticipant = {
    deviceId,
    name,
    roll,
    phone: phone || prevPhone,
    joinedAt: Date.now(),
  };
  if (idx >= 0) s.participants[idx] = rec;
  else s.participants.push(rec);

  broadcastMcq(s);
  res.json({ ok: true, participant: rec, state: buildMcqPayload(s, false, deviceId) });
});

app.post('/api/mcq/session/:code/answer', (req: Request, res: Response) => {
  const code = String(req.params.code || '').toUpperCase();
  const s = mcqSessions.get(code);
  if (!s) {
    res.status(404).json({ error: 'MCQ room not found or expired.' });
    return;
  }
  const body = (req.body || {}) as {
    name?: string;
    roll?: string;
    phone?: string;
    choice?: string;
    deviceId?: string;
    qIndex?: number;
  };
  const choice = body.choice;
  if (choice !== 'A' && choice !== 'B' && choice !== 'C' && choice !== 'D') {
    res.status(400).json({ error: 'Invalid option. Pick A, B, C, or D.' });
    return;
  }
  const name = String(body.name || 'Student').trim().slice(0, 48) || 'Student';
  const roll = String(body.roll || '').trim().slice(0, 24);
  const phone = sanitizeMcqPhone(body.phone);
  const deviceId = String(body.deviceId || `${name}-${roll}`).slice(0, 64);

  const targetIdx =
    typeof body.qIndex === 'number' && Number.isFinite(body.qIndex)
      ? Math.max(0, Math.min(s.quiz.length - 1, Math.floor(body.qIndex)))
      : s.currentIndex;

  // Ensure participant record exists
  const pIdx = s.participants.findIndex((p) => p.deviceId === deviceId);
  if (pIdx >= 0) {
    s.participants[pIdx] = {
      ...s.participants[pIdx],
      name,
      roll,
      phone: phone || s.participants[pIdx].phone || '',
    };
  } else {
    s.participants.push({ deviceId, name, roll, phone, joinedAt: Date.now() });
  }

  const ts = Date.now();
  if (!s.quizAnswers[targetIdx]) s.quizAnswers[targetIdx] = {};
  s.quizAnswers[targetIdx][deviceId] = { choice, name, roll, ts };

  if (targetIdx === s.currentIndex) {
    const idx = s.responses.findIndex((r) => r.deviceId === deviceId);
    const record: McqResponseRecord = { deviceId, name, roll, choice, ts };
    if (idx >= 0) s.responses[idx] = record;
    else s.responses.push(record);
  }

  broadcastMcq(s);
  res.json({ ok: true, qIndex: targetIdx, choice, state: buildMcqPayload(s, false, deviceId) });
});

app.post('/api/mcq/session/:code/submit', (req: Request, res: Response) => {
  const code = String(req.params.code || '').toUpperCase();
  const s = mcqSessions.get(code);
  if (!s) {
    res.status(404).json({ error: 'MCQ room not found or expired.' });
    return;
  }
  const body = (req.body || {}) as {
    deviceId?: string;
    name?: string;
    roll?: string;
    phone?: string;
    answers?: Record<string, string>;
  };
  const name = String(body.name || 'Student').trim().slice(0, 48) || 'Student';
  const roll = String(body.roll || '').trim().slice(0, 24);
  const phone = sanitizeMcqPhone(body.phone);
  const deviceId = String(body.deviceId || `${name}-${roll}`).slice(0, 64);

  const pIdx = s.participants.findIndex((p) => p.deviceId === deviceId);
  if (pIdx >= 0) {
    s.participants[pIdx] = {
      ...s.participants[pIdx],
      name,
      roll,
      phone: phone || s.participants[pIdx].phone || '',
    };
  } else {
    s.participants.push({ deviceId, name, roll, phone, joinedAt: Date.now() });
  }

  const ts = Date.now();
  if (body.answers && typeof body.answers === 'object') {
    for (const [k, v] of Object.entries(body.answers)) {
      const qIdx = Number(k);
      if (!Number.isInteger(qIdx) || qIdx < 0 || qIdx >= s.quiz.length) continue;
      if (v !== 'A' && v !== 'B' && v !== 'C' && v !== 'D') continue;
      if (!s.quizAnswers[qIdx]) s.quizAnswers[qIdx] = {};
      s.quizAnswers[qIdx][deviceId] = { choice: v, name, roll, ts };
    }
    const curAns = s.quizAnswers[s.currentIndex]?.[deviceId];
    if (curAns) {
      const rIdx = s.responses.findIndex((r) => r.deviceId === deviceId);
      const record: McqResponseRecord = { deviceId, name, roll, choice: curAns.choice, ts: curAns.ts };
      if (rIdx >= 0) s.responses[rIdx] = record;
      else s.responses.push(record);
    }
  }

  if (!s.submittedBy) s.submittedBy = {};
  s.submittedBy[deviceId] = ts;

  broadcastMcq(s);
  res.json({ ok: true, state: buildMcqPayload(s, false, deviceId) });
});

app.post('/api/mcq/session/:code/answer-key', (req: Request, res: Response) => {
  const code = String(req.params.code || '').toUpperCase();
  const s = mcqSessions.get(code);
  if (!s) {
    res.status(404).json({ error: 'MCQ room not found.' });
    return;
  }
  const body = (req.body || {}) as {
    answers?: Record<string, string> | string[];
    publish?: boolean;
  };
  const validChoice = (v: unknown): McqChoice | null =>
    v === 'A' || v === 'B' || v === 'C' || v === 'D' ? v : null;

  if (Array.isArray(body.answers)) {
    body.answers.forEach((v, idx) => {
      const c = validChoice(typeof v === 'string' ? v.toUpperCase() : v);
      if (c && s.quiz[idx]) s.quiz[idx].correct = c;
    });
  } else if (body.answers && typeof body.answers === 'object') {
    for (const [k, v] of Object.entries(body.answers)) {
      const idx = Number(k);
      const c = validChoice(typeof v === 'string' ? v.toUpperCase() : v);
      if (c && Number.isInteger(idx) && s.quiz[idx]) {
        s.quiz[idx].correct = c;
      }
    }
  }

  if (s.quiz[s.currentIndex]) {
    s.correct = s.quiz[s.currentIndex].correct;
  }
  if (typeof body.publish === 'boolean') {
    s.resultsPublished = body.publish;
    if (body.publish) s.revealed = true;
  }

  broadcastMcq(s);
  res.json(buildMcqPayload(s, true));
});

app.post('/api/mcq/session/:code/quiz', (req: Request, res: Response) => {
  const code = String(req.params.code || '').toUpperCase();
  const s = mcqSessions.get(code);
  if (!s) {
    res.status(404).json({ error: 'MCQ room not found.' });
    return;
  }
  const body = (req.body || {}) as {
    action?: 'load' | 'next' | 'prev' | 'goto';
    index?: number;
    title?: string;
    mode?: McqMode;
    showResultOnSubmit?: boolean;
    questions?: Array<{
      question?: string;
      options?: Partial<Record<McqChoice, string>>;
      correct?: string;
    }>;
  };
  const validChoice = (v: unknown): McqChoice =>
    v === 'A' || v === 'B' || v === 'C' || v === 'D' ? v : 'A';

  if (body.action === 'load' && Array.isArray(body.questions) && body.questions.length > 0) {
    s.quiz = body.questions.slice(0, 100).map((q) => ({
      question: String(q.question || 'Choose the correct option').slice(0, 600),
      options: {
        A: String(q.options?.A || '').slice(0, 220),
        B: String(q.options?.B || '').slice(0, 220),
        C: String(q.options?.C || '').slice(0, 220),
        D: String(q.options?.D || '').slice(0, 220),
      },
      correct: validChoice(q.correct),
    }));
    s.title = String(body.title || s.title || 'MCQ Test').trim().slice(0, 100);
    s.mode = body.mode === 'live' ? 'live' : s.quiz.length > 1 ? 'self' : 'live';
    s.showResultOnSubmit = Boolean(body.showResultOnSubmit);
    s.resultsPublished = false;
    s.submittedBy = {};
    s.currentIndex = 0;
    s.quizAnswers = {};
  } else if (body.action === 'next') {
    s.currentIndex = Math.min(s.quiz.length - 1, s.currentIndex + 1);
  } else if (body.action === 'prev') {
    s.currentIndex = Math.max(0, s.currentIndex - 1);
  } else if (body.action === 'goto' && typeof body.index === 'number') {
    s.currentIndex = Math.max(0, Math.min(s.quiz.length - 1, Math.floor(body.index)));
  }

  const active = s.quiz[s.currentIndex];
  if (active) {
    s.question = active.question;
    s.options = active.options;
    s.correct = active.correct;
  }
  if (body.action === 'load') s.revealed = false;
  else if (!s.resultsPublished) s.revealed = false;
  const saved = s.quizAnswers[s.currentIndex] || {};
  s.responses = Object.entries(saved).map(([deviceId, rec]) => ({
    deviceId,
    name: rec.name,
    roll: rec.roll,
    choice: rec.choice,
    ts: rec.ts,
  }));

  broadcastMcq(s);
  res.json(buildMcqPayload(s, true));
});

app.post('/api/ai-parse-mcq', async (req: Request, res: Response) => {
  try {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'Paste your questions or topic text first.' });
      return;
    }
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Use formatted bulk paste (A/B/C/D or ক/খ/গ/ঘ).',
      });
      return;
    }
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'Convert the user-provided questions, notes, or raw text (English or Bengali) into a clean array of multiple-choice questions (MCQ). ' +
        'Keep original language (if Bangla, keep Bangla; if English, keep English). Always provide 4 options A, B, C, D and mark the best correct option letter (A, B, C, or D). ' +
        'If the user only gives a topic or plain questions without options, generate accurate academic options.',
      input: rawText.slice(0, 12000),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  optionA: { type: 'string' },
                  optionB: { type: 'string' },
                  optionC: { type: 'string' },
                  optionD: { type: 'string' },
                  correct: { type: 'string', description: 'A, B, C, or D' },
                },
                required: ['question', 'optionA', 'optionB', 'optionC', 'optionD', 'correct'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });
    const out = interaction.output_text?.trim();
    if (!out) {
      res.status(502).json({ error: 'Empty AI response.' });
      return;
    }
    const parsed = JSON.parse(out) as {
      questions?: Array<{
        question: string;
        optionA: string;
        optionB: string;
        optionC: string;
        optionD: string;
        correct: string;
      }>;
    };
    const bnAnsMap: Record<string, 'A' | 'B' | 'C' | 'D'> = {
      A: 'A', B: 'B', C: 'C', D: 'D',
      ক: 'A', খ: 'B', গ: 'C', ঘ: 'D',
    };
    const questions = (parsed.questions || []).map((q) => {
      const rawAns = String(q.correct || '').trim().toUpperCase();
      return {
        question: q.question,
        options: {
          A: q.optionA,
          B: q.optionB,
          C: q.optionC,
          D: q.optionD,
        },
        correct: bnAnsMap[rawAns] || '',
      };
    });
    res.json({ questions });
  } catch (err) {
    handleGeminiError(err, res, 'Could not convert text to MCQ quiz right now.');
  }
});

app.post('/api/ai-extract-mcq-image', async (req: Request, res: Response) => {
  try {
    const rawImage = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const mimeRaw = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'image/jpeg';
    const mimeType =
      mimeRaw === 'image/png' || mimeRaw === 'image/webp' || mimeRaw === 'image/jpeg'
        ? mimeRaw
        : 'image/jpeg';

    if (!rawImage) {
      res.status(400).json({ error: 'No image data provided.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.',
      });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are an accurate MCQ exam paper OCR extractor for English and Bengali (বাংলা) images/photos. ' +
        'Extract EVERY single multiple-choice question visible on the image in exact order without skipping any. ' +
        'Keep the original language (Bangla stays Bangla, English stays English). Preserve math symbols cleanly (², ³, √, π, θ, ≤, ≥, ≠, →, ×, ÷). ' +
        'If an answer key/tick/circle is visible, set correct to that letter (A, B, C, or D; map ক=A, খ=B, গ=C, ঘ=D). Otherwise infer the most accurate academic answer.',
      input: [
        { type: 'image', mime_type: mimeType, data: rawImage },
        {
          type: 'text',
          text: 'Extract ALL MCQs from this image as structured JSON with 4 options (A, B, C, D) and the correct answer letter.',
        },
      ],
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  optionA: { type: 'string' },
                  optionB: { type: 'string' },
                  optionC: { type: 'string' },
                  optionD: { type: 'string' },
                  correct: { type: 'string', description: 'A, B, C, or D' },
                },
                required: ['question', 'optionA', 'optionB', 'optionC', 'optionD', 'correct'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const out = interaction.output_text?.trim();
    if (!out) {
      res.status(422).json({ error: 'Could not read MCQs from this image. Try a clearer photo.' });
      return;
    }

    const parsed = JSON.parse(out) as {
      questions?: Array<{
        question: string;
        optionA: string;
        optionB: string;
        optionC: string;
        optionD: string;
        correct: string;
      }>;
    };
    const bnAnsMap: Record<string, 'A' | 'B' | 'C' | 'D'> = {
      A: 'A', B: 'B', C: 'C', D: 'D',
      ক: 'A', খ: 'B', গ: 'C', ঘ: 'D',
    };
    const questions = (parsed.questions || [])
      .filter((q) => q && q.question && q.optionA && q.optionB)
      .map((q) => {
        const rawAns = String(q.correct || '').trim().toUpperCase();
        return {
          question: String(q.question).trim(),
          options: {
            A: String(q.optionA || '').trim(),
            B: String(q.optionB || '').trim(),
            C: String(q.optionC || '—').trim(),
            D: String(q.optionD || '—').trim(),
          },
          correct: bnAnsMap[rawAns] || '',
        };
      });

    res.json({ questions });
  } catch (err) {
    handleGeminiError(err, res, 'Could not extract MCQs from this image right now.');
  }
});

app.post('/api/ai-transcribe-audio', async (req: Request, res: Response) => {
  try {
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'audio/webm';
    const mimeType = rawMime.split(';')[0] || 'audio/webm';
    const lang = req.body?.lang === 'en' ? 'en' : 'bn';

    if (!audioBase64) {
      res.status(400).json({ error: 'No audio recording received.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.',
      });
      return;
    }

    const promptText =
      lang === 'bn'
        ? 'Transcribe this spoken audio accurately in Bengali (বাংলা) or English as spoken. Output ONLY the clean transcript text with punctuation, no commentary.'
        : 'Transcribe this spoken audio accurately into clean text with punctuation. Output ONLY the transcript text, no commentary.';

    let transcript = '';
    try {
      const tr = await ai.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          { type: 'audio', mime_type: mimeType, data: audioBase64 },
          { type: 'text', text: promptText },
        ],
        store: false,
      });
      transcript = (tr.output_text || '').trim();
    } catch {
      const fallback = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          { type: 'audio', mime_type: mimeType, data: audioBase64 },
          { type: 'text', text: promptText },
        ],
        system_instruction: 'You are a precise speech-to-text transcriber supporting Bangla and English.',
        store: false,
      });
      transcript = (fallback.output_text || '').trim();
    }

    if (!transcript) {
      res.status(422).json({ error: 'No clear speech detected in the recording.' });
      return;
    }
    res.json({ text: transcript });
  } catch (err) {
    handleGeminiError(err, res, 'Could not transcribe voice recording right now.');
  }
});

app.post('/api/ai-formula-search', async (req: Request, res: Response) => {
  try {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 200) : '';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim().slice(0, 40) : 'Science';
    if (!query) {
      res.status(400).json({ error: 'Please enter a formula name or topic to search.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.',
      });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      tools: [{ type: 'google_search' }],
      system_instruction:
        'You are a concise Physics, Chemistry, and Mathematics formula reference. Use Google Search when needed to verify exact equations, constants, and SI units. Respond ONLY with clean labeled lines (no markdown tables, no intro fluff):\nTITLE: <short formula name>\nSUBJECT: <Physics | Chemistry | Math>\nFORMULA: <exact formula using Unicode superscripts/subscripts and math symbols like √, π, Δ, θ, →>\nVARIABLES: <brief comma-separated meaning of symbols & SI units>\nNOTE: <one short classroom tip, constant value, or condition>',
      input: `Find the accurate ${subject} formula for: "${query}". If the user writes in Bangla/Banglish, interpret it accurately and return the formula with a short clear English/Bangla note.`,
      store: false,
    });

    const rawText = (interaction.output_text || '').trim();
    const sources: Array<{ url: string; title: string }> = [];
    const seenUrls = new Set<string>();
    const steps = (interaction as unknown as { steps?: Array<{ type?: string; content?: Array<{ type?: string; annotations?: Array<{ type?: string; url?: string; title?: string }> }> }> }).steps || [];
    for (const step of steps) {
      if (step.type !== 'model_output' || !Array.isArray(step.content)) continue;
      for (const block of step.content) {
        if (block.type !== 'text' || !Array.isArray(block.annotations)) continue;
        for (const ann of block.annotations) {
          if (ann.type === 'url_citation' && typeof ann.url === 'string' && ann.url.startsWith('http') && !seenUrls.has(ann.url)) {
            seenUrls.add(ann.url);
            sources.push({
              url: ann.url,
              title: typeof ann.title === 'string' && ann.title.trim() ? ann.title.trim() : ann.url,
            });
          }
        }
      }
    }

    const cleanedLines = rawText
      .replace(/\r/g, '')
      .split('\n')
      .map((l) => l.replace(/^\s*(?:[-*•>#]+\s*)/, '').replace(/\*\*/g, '').replace(/__/g, '').trim())
      .filter(Boolean);
    const grab = (label: string) => {
      const re = new RegExp(`^${label}\\s*[:\\-–]\\s*(.*)$`, 'i');
      for (let i = 0; i < cleanedLines.length; i++) {
        const m = cleanedLines[i].match(re);
        if (m) {
          const inline = (m[1] || '').trim();
          if (inline) return inline;
          if (cleanedLines[i + 1] && !/^[A-Z]{3,12}\s*[:\-–]/i.test(cleanedLines[i + 1])) {
            return cleanedLines[i + 1].trim();
          }
        }
      }
      return '';
    };

    const title = grab('TITLE') || query;
    const rawSubj = grab('SUBJECT');
    const normSubj: 'Physics' | 'Chemistry' | 'Math' = /chem/i.test(rawSubj)
      ? 'Chemistry'
      : /math/i.test(rawSubj)
      ? 'Math'
      : /phys/i.test(rawSubj)
      ? 'Physics'
      : subject === 'Chemistry' || subject === 'Math'
      ? subject
      : 'Physics';
    const formula =
      grab('FORMULA') ||
      cleanedLines.find((l) => l.includes('=') && !/^(TITLE|SUBJECT|VARIABLES|NOTE)\s*:/i.test(l)) ||
      cleanedLines[0]?.slice(0, 160) ||
      '';
    const variables = grab('VARIABLES');
    const note = grab('NOTE') || (!grab('FORMULA') && cleanedLines.length > 1 ? cleanedLines.slice(1, 3).join(' · ') : '');

    res.json({
      title,
      subj: normSubj,
      formula,
      variables,
      note,
      raw: rawText,
      sources: sources.slice(0, 5),
    });
  } catch (err) {
    handleGeminiError(err, res, 'Could not search Google for this formula right now.');
  }
});

app.post('/api/google-search', async (req: Request, res: Response) => {
  try {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 240) : '';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim().slice(0, 60) : '';
    if (!query) {
      res.status(400).json({ error: 'Please enter a topic or question to search.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Check Settings > Secrets.',
      });
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      tools: [{ type: 'google_search' }],
      system_instruction:
        'You are a concise classroom research assistant for teachers and students. Use Google Search to verify facts, definitions, formulas, dates, and diagrams. Respond cleanly using ONLY these labeled lines (no markdown tables):\nTITLE: <short clear title>\nSUMMARY: <2-3 clear sentences ready to paste onto a whiteboard>\nPOINTS:\n- <bullet 1>\n- <bullet 2>\n- <bullet 3>',
      input: `${subject ? `[Subject: ${subject}] ` : ''}Search and summarize clearly: "${query}". If written in Bangla or Banglish, answer clearly matching the user's language.`,
      store: false,
    });

    const rawText = (interaction.output_text || '').trim();
    const sources: Array<{ url: string; title: string }> = [];
    const seenUrls = new Set<string>();
    const steps = (interaction as unknown as {
      steps?: Array<{
        type?: string;
        content?: Array<{
          type?: string;
          annotations?: Array<{ type?: string; url?: string; title?: string }>;
        }>;
      }>;
    }).steps || [];
    for (const step of steps) {
      if (step.type !== 'model_output' || !Array.isArray(step.content)) continue;
      for (const block of step.content) {
        if (block.type !== 'text' || !Array.isArray(block.annotations)) continue;
        for (const ann of block.annotations) {
          if (
            ann.type === 'url_citation' &&
            typeof ann.url === 'string' &&
            ann.url.startsWith('http') &&
            !seenUrls.has(ann.url)
          ) {
            seenUrls.add(ann.url);
            sources.push({
              url: ann.url,
              title: typeof ann.title === 'string' && ann.title.trim() ? ann.title.trim() : ann.url,
            });
          }
        }
      }
    }

    const lines = rawText
      .replace(/\r/g, '')
      .split('\n')
      .map((l) => l.replace(/\*\*/g, '').replace(/__/g, '').trim())
      .filter(Boolean);

    const titleLine = lines.find((l) => /^TITLE\s*[:\-–]/i.test(l));
    const summaryLine = lines.find((l) => /^SUMMARY\s*[:\-–]/i.test(l));
    const bullets = lines
      .filter((l) => /^[-*•]\s+/.test(l))
      .map((l) => l.replace(/^[-*•]\s+/, '').trim())
      .filter(Boolean)
      .slice(0, 6);

    const title = titleLine ? titleLine.replace(/^TITLE\s*[:\-–]\s*/i, '').trim() : query;
    const summary = summaryLine
      ? summaryLine.replace(/^SUMMARY\s*[:\-–]\s*/i, '').trim()
      : lines.filter((l) => !/^(TITLE|SUMMARY|POINTS)\s*[:\-–]?$/i.test(l) && !/^[-*•]\s+/.test(l)).slice(0, 3).join(' ');

    res.json({
      query,
      title: title || query,
      answer: summary || rawText,
      bullets,
      sources: sources.slice(0, 6),
    });
  } catch (err) {
    handleGeminiError(err, res, 'Could not complete Google search right now.');
  }
});

app.post('/api/mcq/session/:code/control', (req: Request, res: Response) => {
  const code = String(req.params.code || '').toUpperCase();
  const s = mcqSessions.get(code);
  if (!s) {
    res.status(404).json({ error: 'MCQ room not found.' });
    return;
  }
  const body = (req.body || {}) as {
    action?:
      | 'reveal'
      | 'hide'
      | 'reset'
      | 'publishResults'
      | 'hideResults'
      | 'modeSelf'
      | 'modeLive'
      | 'instantResultOn'
      | 'instantResultOff'
      | 'setNegative'
      | 'setTimer'
      | 'startTimer'
      | 'stopTimer';
    negativeMark?: number;
    durationMinutes?: number;
  };
  if (body.action === 'reveal') s.revealed = true;
  else if (body.action === 'hide') s.revealed = false;
  else if (body.action === 'publishResults') {
    s.resultsPublished = true;
    s.revealed = true;
  } else if (body.action === 'hideResults') {
    s.resultsPublished = false;
    s.revealed = false;
  } else if (body.action === 'modeSelf') {
    s.mode = 'self';
  } else if (body.action === 'modeLive') {
    s.mode = 'live';
  } else if (body.action === 'instantResultOn') {
    s.showResultOnSubmit = true;
  } else if (body.action === 'instantResultOff') {
    s.showResultOnSubmit = false;
  } else if (body.action === 'setNegative') {
    const allowed = [0, 0.25, 0.5, 1];
    const n = Number(body.negativeMark);
    s.negativeMark = allowed.includes(n) ? n : 0;
  } else if (body.action === 'setTimer') {
    const m = Math.max(0, Math.min(180, Math.round(Number(body.durationMinutes) || 0)));
    s.durationMinutes = m;
    if (m === 0) s.timerStartedAt = 0;
  } else if (body.action === 'startTimer') {
    const m = Number(body.durationMinutes);
    if (Number.isFinite(m) && m > 0) {
      s.durationMinutes = Math.max(1, Math.min(180, Math.round(m)));
    }
    if ((s.durationMinutes || 0) > 0) {
      s.timerStartedAt = Date.now();
    }
  } else if (body.action === 'stopTimer') {
    s.timerStartedAt = 0;
  } else if (body.action === 'reset') {
    s.responses = [];
    s.quizAnswers[s.currentIndex] = {};
    s.revealed = false;
  }
  broadcastMcq(s);
  res.json(buildMcqPayload(s, true));
});

app.post('/api/mcq/session/restore', (req: Request, res: Response) => {
  const body = (req.body || {}) as {
    code?: string;
    title?: string;
    mode?: McqMode;
    negativeMark?: number;
    durationMinutes?: number;
    questions?: Array<{
      question?: string;
      options?: Partial<Record<McqChoice, string>>;
      correct?: string;
    }>;
  };
  const validChoice = (v: unknown): McqChoice =>
    v === 'A' || v === 'B' || v === 'C' || v === 'D' ? v : 'A';
  const rawList = Array.isArray(body.questions) ? body.questions.slice(0, 100) : [];
  if (!rawList.length) {
    res.status(400).json({ error: 'No saved questions provided to restore.' });
    return;
  }
  const cleanCode = String(body.code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
  const code = cleanCode.length >= 4 ? cleanCode : makeRoomCode(6);
  const quiz: McqQuestionItem[] = rawList.map((q) => ({
    question: String(q.question || 'Choose the correct option').slice(0, 600),
    options: {
      A: String(q.options?.A || '').slice(0, 220),
      B: String(q.options?.B || '').slice(0, 220),
      C: String(q.options?.C || '').slice(0, 220),
      D: String(q.options?.D || '').slice(0, 220),
    },
    correct: validChoice(q.correct),
  }));
  const neg = [0, 0.25, 0.5, 1].includes(Number(body.negativeMark)) ? Number(body.negativeMark) : 0;
  const dur = Math.max(0, Math.min(180, Math.round(Number(body.durationMinutes) || 0)));
  const session: McqSession = {
    code,
    title: String(body.title || 'MCQ Test').trim().slice(0, 100),
    mode: body.mode === 'live' ? 'live' : quiz.length > 1 ? 'self' : 'live',
    resultsPublished: false,
    showResultOnSubmit: false,
    negativeMark: neg,
    durationMinutes: dur,
    timerStartedAt: 0,
    submittedBy: {},
    question: quiz[0].question,
    options: quiz[0].options,
    correct: quiz[0].correct,
    quiz,
    currentIndex: 0,
    quizAnswers: {},
    revealed: false,
    participants: [],
    responses: [],
    createdAt: Date.now(),
    clients: new Set(),
  };
  mcqSessions.set(code, session);
  scheduleSaveMcqRooms();
  res.json(buildMcqPayload(session, true));
});

// =========================================================================
// PHONE-TO-BOARD REMOTE KEYBOARD / ICT CODE INPUT (QR Code + SSE Live Stream)
// =========================================================================
interface RemoteSession {
  code: string;
  connectedPhones: number;
  createdAt: number;
  clients: Set<Response>;
}

const remoteSessions = new Map<string, RemoteSession>();

function broadcastRemote(r: RemoteSession, payload: Record<string, unknown>) {
  const chunk = `data: ${JSON.stringify(payload)}\n\n`;
  for (const c of r.clients) {
    try {
      c.write(chunk);
    } catch {
      r.clients.delete(c);
    }
  }
}

app.post('/api/remote/session', (_req: Request, res: Response) => {
  pruneOldRooms();
  const code = makeRoomCode(6);
  const r: RemoteSession = { code, connectedPhones: 0, createdAt: Date.now(), clients: new Set() };
  remoteSessions.set(code, r);
  res.json({ code });
});

app.get('/api/remote/:code/stream', (req: Request, res: Response) => {
  const code = String(req.params.code || '').toUpperCase();
  let r = remoteSessions.get(code);
  if (!r) {
    r = { code, connectedPhones: 0, createdAt: Date.now(), clients: new Set() };
    remoteSessions.set(code, r);
  }
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  r.clients.add(res);
  res.write(`data: ${JSON.stringify({ type: 'ready', connectedPhones: r.connectedPhones })}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    r?.clients.delete(res);
  });
});

app.get('/api/remote/:code/ping', (req: Request, res: Response) => {
  const code = String(req.params.code || '').toUpperCase();
  const r = remoteSessions.get(code);
  if (!r) {
    res.status(404).json({ error: 'Pairing code expired or invalid.' });
    return;
  }
  r.connectedPhones = Math.min(20, r.connectedPhones + 1);
  broadcastRemote(r, { type: 'phone_connected', connectedPhones: r.connectedPhones, ts: Date.now() });
  res.json({ ok: true, code });
});

app.post('/api/remote/:code/send', (req: Request, res: Response) => {
  const code = String(req.params.code || '').toUpperCase();
  const r = remoteSessions.get(code);
  if (!r) {
    res.status(404).json({ error: 'Pairing session not found.' });
    return;
  }
  const body = (req.body || {}) as {
    type?: 'insert' | 'key' | 'replace' | 'laser' | 'nav' | 'tool' | 'color' | 'size' | 'action' | 'subject' | 'toggle';
    text?: string;
    delCount?: number;
    key?: 'enter' | 'backspace' | 'space';
    active?: boolean;
    x?: number;
    y?: number;
    dir?: 'prev' | 'next' | 'new';
    tool?: string;
    eraserMode?: 'stroke' | 'pixel' | 'area';
    color?: string;
    size?: number;
    action?: 'undo' | 'redo' | 'clearInk' | 'clearAll' | 'clearText' | 'clearShapes' | 'resetPan' | 'ocr' | 'zoomIn' | 'zoomOut' | 'zoomReset';
    subject?: 'Physics' | 'Chemistry' | 'Math' | 'English' | 'ICT';
    toggle?: 'present' | 'curtain' | 'spotlight' | 'timer' | 'calc' | 'circleGame' | 'formulas' | 'figure3d' | 'mathSolve' | 'summaryQuiz' | 'liveBoard' | 'dark' | 'memo';
  };
  if (body.type === 'laser') {
    broadcastRemote(r, {
      type: 'laser',
      active: Boolean(body.active),
      x: Math.max(0, Math.min(1, Number(body.x) || 0.5)),
      y: Math.max(0, Math.min(1, Number(body.y) || 0.5)),
      ts: Date.now(),
    });
    res.json({ ok: true });
    return;
  }
  if (body.type === 'nav' && (body.dir === 'prev' || body.dir === 'next' || body.dir === 'new')) {
    broadcastRemote(r, { type: 'nav', dir: body.dir, ts: Date.now() });
    res.json({ ok: true });
    return;
  }
  if (body.type === 'tool' && typeof body.tool === 'string' && body.tool.length <= 24) {
    const allowedTools = new Set([
      'type', 'select', 'lasso', 'pan', 'pen', 'soft', 'calligraphy', 'brush',
      'highlighter', 'glow', 'stamp', 'shape', 'eraser', 'laser',
    ]);
    if (!allowedTools.has(body.tool)) {
      res.status(400).json({ error: 'Unknown tool.' });
      return;
    }
    const eraserMode =
      body.eraserMode === 'pixel' || body.eraserMode === 'area' || body.eraserMode === 'stroke'
        ? body.eraserMode
        : undefined;
    broadcastRemote(r, { type: 'tool', tool: body.tool, eraserMode, ts: Date.now() });
    res.json({ ok: true });
    return;
  }
  if (body.type === 'color' && typeof body.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(body.color)) {
    broadcastRemote(r, { type: 'color', color: body.color, ts: Date.now() });
    res.json({ ok: true });
    return;
  }
  if (body.type === 'size') {
    const size = Math.max(1, Math.min(40, Math.round(Number(body.size) || 3)));
    broadcastRemote(r, { type: 'size', size, ts: Date.now() });
    res.json({ ok: true });
    return;
  }
  if (body.type === 'action' && typeof body.action === 'string') {
    const allowedActions = new Set([
      'undo', 'redo', 'clearInk', 'clearAll', 'clearText', 'clearShapes',
      'resetPan', 'ocr', 'zoomIn', 'zoomOut', 'zoomReset',
    ]);
    if (!allowedActions.has(body.action)) {
      res.status(400).json({ error: 'Unknown action.' });
      return;
    }
    broadcastRemote(r, { type: 'action', action: body.action, ts: Date.now() });
    res.json({ ok: true });
    return;
  }
  if (body.type === 'subject' && typeof body.subject === 'string') {
    const allowedSubj = new Set(['Physics', 'Chemistry', 'Math', 'English', 'ICT']);
    if (!allowedSubj.has(body.subject)) {
      res.status(400).json({ error: 'Unknown subject.' });
      return;
    }
    broadcastRemote(r, { type: 'subject', subject: body.subject, ts: Date.now() });
    res.json({ ok: true });
    return;
  }
  if (body.type === 'toggle' && typeof body.toggle === 'string') {
    const allowedToggles = new Set([
      'present', 'curtain', 'spotlight', 'timer', 'calc', 'circleGame',
      'formulas', 'figure3d', 'mathSolve', 'summaryQuiz', 'liveBoard', 'dark', 'memo',
    ]);
    if (!allowedToggles.has(body.toggle)) {
      res.status(400).json({ error: 'Unknown toggle.' });
      return;
    }
    broadcastRemote(r, { type: 'toggle', toggle: body.toggle, ts: Date.now() });
    res.json({ ok: true });
    return;
  }
  if (body.type === 'key' && (body.key === 'enter' || body.key === 'backspace' || body.key === 'space')) {
    broadcastRemote(r, { type: 'key', key: body.key, ts: Date.now() });
    res.json({ ok: true });
    return;
  }
  if (body.type === 'replace') {
    const delCount = Math.max(0, Math.min(6000, Math.floor(Number(body.delCount) || 0)));
    const text = typeof body.text === 'string' ? body.text.slice(0, 6000) : '';
    if (delCount === 0 && !text) {
      res.status(400).json({ error: 'No change.' });
      return;
    }
    broadcastRemote(r, { type: 'replace', delCount, text, ts: Date.now() });
    res.json({ ok: true });
    return;
  }
  const text = typeof body.text === 'string' ? body.text.slice(0, 6000) : '';
  if (!text) {
    res.status(400).json({ error: 'Empty text.' });
    return;
  }
  broadcastRemote(r, { type: 'insert', text, ts: Date.now() });
  res.json({ ok: true });
});

// =========================================================================
// LIVE READ-ONLY STUDENT BOARD (QR Code + SSE Real-Time Board & Quick Poll)
// =========================================================================
interface LivePollState {
  active: boolean;
  question: string;
  revealed: boolean;
  correct?: McqChoice;
  votes: Record<string, McqChoice>; // deviceId -> choice
}

interface LiveBoardSession {
  code: string;
  title: string;
  pageLabel: string;
  imageDataUrl: string;
  updatedAt: number;
  createdAt: number;
  poll: LivePollState;
  clients: Set<Response>;
}

const liveBoardSessions = new Map<string, LiveBoardSession>();

function buildLivePayload(l: LiveBoardSession) {
  const counts: Record<McqChoice, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const choice of Object.values(l.poll.votes)) {
    counts[choice] += 1;
  }
  const totalVotes = counts.A + counts.B + counts.C + counts.D;
  return {
    code: l.code,
    title: l.title,
    pageLabel: l.pageLabel,
    imageDataUrl: l.imageDataUrl,
    updatedAt: l.updatedAt,
    viewerCount: Math.max(0, l.clients.size - 1),
    poll: {
      active: l.poll.active,
      question: l.poll.question,
      revealed: l.poll.revealed,
      correct: l.poll.revealed ? l.poll.correct : undefined,
      counts,
      totalVotes,
    },
  };
}

function broadcastLiveBoard(l: LiveBoardSession) {
  const chunk = `data: ${JSON.stringify(buildLivePayload(l))}\n\n`;
  for (const c of l.clients) {
    try {
      c.write(chunk);
    } catch {
      l.clients.delete(c);
    }
  }
}

app.post('/api/live/session', (_req: Request, res: Response) => {
  pruneOldRooms();
  const code = makeRoomCode(6);
  const s: LiveBoardSession = {
    code,
    title: 'Live Classroom Board',
    pageLabel: 'Page 1',
    imageDataUrl: '',
    updatedAt: Date.now(),
    createdAt: Date.now(),
    poll: { active: false, question: '', revealed: false, votes: {} },
    clients: new Set(),
  };
  liveBoardSessions.set(code, s);
  res.json(buildLivePayload(s));
});

app.get('/api/live/:code/stream', (req: Request, res: Response) => {
  const code = String(req.params.code || '').toUpperCase();
  let l = liveBoardSessions.get(code);
  if (!l) {
    res.status(404).json({ error: 'Live session not found or expired.' });
    return;
  }
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  l.clients.add(res);
  broadcastLiveBoard(l);

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    if (l) {
      l.clients.delete(res);
      broadcastLiveBoard(l);
    }
  });
});

app.post('/api/live/:code/board', (req: Request, res: Response) => {
  const code = String(req.params.code || '').toUpperCase();
  const l = liveBoardSessions.get(code);
  if (!l) {
    res.status(404).json({ error: 'Live session not found.' });
    return;
  }
  const body = (req.body || {}) as {
    title?: string;
    pageLabel?: string;
    imageDataUrl?: string;
  };
  if (typeof body.title === 'string') l.title = body.title.slice(0, 120);
  if (typeof body.pageLabel === 'string') l.pageLabel = body.pageLabel.slice(0, 60);
  if (typeof body.imageDataUrl === 'string' && body.imageDataUrl.startsWith('data:image/')) {
    l.imageDataUrl = body.imageDataUrl.slice(0, 4_500_000);
  }
  l.updatedAt = Date.now();
  broadcastLiveBoard(l);
  res.json({ ok: true, viewerCount: Math.max(0, l.clients.size - 1), updatedAt: l.updatedAt });
});

app.post('/api/live/:code/poll', (req: Request, res: Response) => {
  const code = String(req.params.code || '').toUpperCase();
  const l = liveBoardSessions.get(code);
  if (!l) {
    res.status(404).json({ error: 'Live session not found.' });
    return;
  }
  const body = (req.body || {}) as {
    action?: 'start' | 'reveal' | 'stop';
    question?: string;
    correct?: McqChoice;
  };
  if (body.action === 'start') {
    l.poll = {
      active: true,
      question: String(body.question || 'Quick Poll: Choose A, B, C, or D').slice(0, 240),
      revealed: false,
      correct:
        body.correct === 'A' || body.correct === 'B' || body.correct === 'C' || body.correct === 'D'
          ? body.correct
          : undefined,
      votes: {},
    };
  } else if (body.action === 'reveal') {
    l.poll.revealed = true;
  } else if (body.action === 'stop') {
    l.poll.active = false;
    l.poll.revealed = false;
    l.poll.votes = {};
  }
  broadcastLiveBoard(l);
  res.json(buildLivePayload(l));
});

app.post('/api/live/:code/vote', (req: Request, res: Response) => {
  const code = String(req.params.code || '').toUpperCase();
  const l = liveBoardSessions.get(code);
  if (!l) {
    res.status(404).json({ error: 'Live session not found.' });
    return;
  }
  const body = (req.body || {}) as { deviceId?: string; choice?: string };
  const c = body.choice;
  if (c !== 'A' && c !== 'B' && c !== 'C' && c !== 'D') {
    res.status(400).json({ error: 'Choose A, B, C, or D.' });
    return;
  }
  const deviceId = String(body.deviceId || 'anon').slice(0, 64);
  l.poll.votes[deviceId] = c;
  broadcastLiveBoard(l);
  res.json({ ok: true, choice: c });
});

// =========================================================================
// TUTOR'S TRACKER — SERVER-SIDE AUTO WHATSAPP / EMAIL NOTIFICATION DISPATCH
// =========================================================================
const tutorNotifyLimiter = createRateLimiter(25, 10 * 60 * 1000);

function normalizeBdPhone(raw: string): string {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('880') && digits.length >= 12) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `88${digits}`;
  if (digits.startsWith('1') && digits.length === 10) return `880${digits}`;
  return digits;
}

function getNotifyConfigStatus() {
  const whatsappAuto = Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);
  const emailAuto = Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  const webhookAuto = Boolean(process.env.NOTIFY_WEBHOOK_URL);
  return { whatsappAuto, emailAuto, webhookAuto };
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

app.get('/api/tutor/notify/status', (_req: Request, res: Response) => {
  res.json(getNotifyConfigStatus());
});

interface TutorNotifyItem {
  studentId?: string;
  name?: string;
  parentPhone?: string;
  email?: string;
  subject?: string;
  message?: string;
  eventType?: 'absent' | 'fee_reminder' | 'monthly_csv' | 'mcq_link';
}

app.post('/api/tutor/notify', tutorNotifyLimiter, async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as {
      channel?: 'whatsapp' | 'email' | 'both';
      items?: TutorNotifyItem[];
    };
    const channel =
      body.channel === 'whatsapp' || body.channel === 'email' || body.channel === 'both'
        ? body.channel
        : 'both';
    const items = Array.isArray(body.items) ? body.items.slice(0, 80) : [];
    if (!items.length) {
      res.status(400).json({ error: 'No recipients provided.' });
      return;
    }

    const cfg = getNotifyConfigStatus();
    const wantWa = channel === 'whatsapp' || channel === 'both';
    const wantEmail = channel === 'email' || channel === 'both';
    const canWaAuto = cfg.whatsappAuto || cfg.webhookAuto;
    const canEmailAuto = cfg.emailAuto || cfg.webhookAuto;

    const waNeedsManual = wantWa && !canWaAuto;
    const emailNeedsManual = wantEmail && !canEmailAuto;
    if ((wantWa || wantEmail) && (!wantWa || waNeedsManual) && (!wantEmail || emailNeedsManual)) {
      res.json({
        ok: false,
        fallback: 'manual',
        configured: cfg,
        reason:
          'Auto WhatsApp/Email keys are not configured on the server yet. Use the 1-click WhatsApp & Email buttons below.',
        summary: { sent: 0, failed: 0, manualFallback: items.length },
        results: items.map((it) => ({
          studentId: it.studentId || '',
          name: String(it.name || '').slice(0, 100),
          whatsapp: wantWa ? 'manual' : 'skipped',
          email: wantEmail ? 'manual' : 'skipped',
        })),
      });
      return;
    }

    const results: Array<{
      studentId: string;
      name: string;
      whatsapp: 'sent' | 'failed' | 'manual' | 'skipped';
      email: 'sent' | 'failed' | 'manual' | 'skipped';
      error?: string;
    }> = [];

    let sent = 0;
    let failed = 0;
    let manualFallback = 0;

    for (const raw of items) {
      const name = String(raw.name || 'Student').slice(0, 100);
      const phone = normalizeBdPhone(String(raw.parentPhone || ''));
      const email = String(raw.email || '').trim().slice(0, 140);
      const subject = String(raw.subject || "Tutor's Tracker Notice").slice(0, 160);
      const message = String(raw.message || '').trim().slice(0, 2000);
      const eventType = raw.eventType || 'absent';

      let waStatus: 'sent' | 'failed' | 'manual' | 'skipped' = 'skipped';
      let emailStatus: 'sent' | 'failed' | 'manual' | 'skipped' = 'skipped';
      let itemError = '';

      if (!message) {
        results.push({ studentId: String(raw.studentId || ''), name, whatsapp: 'skipped', email: 'skipped', error: 'Empty message' });
        continue;
      }

      if (wantWa && phone) {
        if (cfg.whatsappAuto) {
          try {
            const waResp = await fetch(
              `https://graph.facebook.com/v20.0/${encodeURIComponent(process.env.WHATSAPP_PHONE_ID || '')}/messages`,
              {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  messaging_product: 'whatsapp',
                  to: phone,
                  type: 'text',
                  text: { preview_url: true, body: message },
                }),
              }
            );
            if (waResp.ok) {
              waStatus = 'sent';
              sent += 1;
            } else {
              waStatus = 'failed';
              failed += 1;
              itemError = `WhatsApp HTTP ${waResp.status}`;
            }
          } catch {
            waStatus = 'failed';
            failed += 1;
            itemError = 'WhatsApp network error';
          }
        } else if (cfg.webhookAuto) {
          try {
            const whResp = await fetch(process.env.NOTIFY_WEBHOOK_URL || '', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ channel: 'whatsapp', to: phone, name, subject, message, eventType }),
            });
            if (whResp.ok) {
              waStatus = 'sent';
              sent += 1;
            } else {
              waStatus = 'failed';
              failed += 1;
              itemError = `Webhook HTTP ${whResp.status}`;
            }
          } catch {
            waStatus = 'failed';
            failed += 1;
            itemError = 'Webhook network error';
          }
        } else {
          waStatus = 'manual';
          manualFallback += 1;
        }
      }

      if (wantEmail && isValidEmail(email)) {
        if (cfg.emailAuto) {
          try {
            const mailResp = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                from: process.env.EMAIL_FROM,
                to: [email],
                subject,
                text: message,
              }),
            });
            if (mailResp.ok) {
              emailStatus = 'sent';
              sent += 1;
            } else {
              emailStatus = 'failed';
              failed += 1;
              itemError = itemError ? `${itemError}; Email HTTP ${mailResp.status}` : `Email HTTP ${mailResp.status}`;
            }
          } catch {
            emailStatus = 'failed';
            failed += 1;
            itemError = itemError ? `${itemError}; Email error` : 'Email network error';
          }
        } else if (cfg.webhookAuto) {
          try {
            const whResp = await fetch(process.env.NOTIFY_WEBHOOK_URL || '', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ channel: 'email', to: email, name, subject, message, eventType }),
            });
            if (whResp.ok) {
              emailStatus = 'sent';
              sent += 1;
            } else {
              emailStatus = 'failed';
              failed += 1;
              itemError = itemError ? `${itemError}; Webhook HTTP ${whResp.status}` : `Webhook HTTP ${whResp.status}`;
            }
          } catch {
            emailStatus = 'failed';
            failed += 1;
            itemError = itemError ? `${itemError}; Webhook error` : 'Webhook network error';
          }
        } else {
          emailStatus = 'manual';
          manualFallback += 1;
        }
      }

      results.push({
        studentId: String(raw.studentId || ''),
        name,
        whatsapp: waStatus,
        email: emailStatus,
        ...(itemError ? { error: itemError } : {}),
      });
    }

    res.json({
      ok: sent > 0,
      fallback: manualFallback > 0 || failed > 0 ? 'manual' : 'none',
      configured: cfg,
      summary: { sent, failed, manualFallback },
      results,
    });
  } catch {
    res.status(500).json({ error: 'Notification dispatch failed.' });
  }
});

async function start() {
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);

  // Real-time Whiteboard Collaboration WebSocket Server (/ws/collab)
  interface CollabRoom {
    clients: Map<WebSocket, { clientId: string; name: string; color: string; role: string }>;
    strokesByPage: Map<string, Map<string, Record<string, unknown>>>;
    lastActive: number;
  }
  const MAX_ROOMS = 50;
  const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
  const collabRooms = new Map<string, CollabRoom>();

  const pruneCollabRooms = () => {
    const now = Date.now();
    for (const [id, room] of collabRooms.entries()) {
      if (room.clients.size === 0 && now - room.lastActive > ROOM_TTL_MS) {
        collabRooms.delete(id);
      }
    }
    if (collabRooms.size > MAX_ROOMS) {
      const oldest = Array.from(collabRooms.entries()).sort((a, b) => a[1].lastActive - b[1].lastActive);
      for (const [id, room] of oldest) {
        if (collabRooms.size <= MAX_ROOMS) break;
        if (room.clients.size === 0) collabRooms.delete(id);
      }
    }
  };

  const wss = new WebSocketServer({ server, path: '/ws/collab', maxPayload: 1024 * 1024 });
  const broadcast = (room: CollabRoom, data: unknown, except?: WebSocket) => {
    const raw = JSON.stringify(data);
    for (const ws of room.clients.keys()) {
      if (ws !== except && ws.readyState === WebSocket.OPEN) {
        ws.send(raw);
      }
    }
  };

  wss.on('connection', (ws, req) => {
    let roomId = 'default';
    try {
      const url = new URL(req.url || '/ws/collab', 'http://localhost');
      const rawRoom = url.searchParams.get('room') || 'default';
      roomId = rawRoom.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128) || 'default';
    } catch {
      roomId = 'default';
    }
    pruneCollabRooms();
    let room = collabRooms.get(roomId);
    if (!room) {
      if (collabRooms.size >= MAX_ROOMS) {
        ws.close(1013, 'Room limit reached');
        return;
      }
      room = { clients: new Map(), strokesByPage: new Map(), lastActive: Date.now() };
      collabRooms.set(roomId, room);
    }
    room.lastActive = Date.now();

    ws.on('message', (rawBuf) => {
      if (!room) return;
      room.lastActive = Date.now();
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(rawBuf));
      } catch {
        return;
      }
      const type = String(msg.type || '');
      if (type === 'user:join') {
        const user = {
          clientId: String(msg.clientId || '').slice(0, 64),
          name: String(msg.name || 'Teacher').slice(0, 40),
          color: String(msg.color || '#7c1627').slice(0, 20),
          role: String(msg.role || 'editor').slice(0, 16),
        };
        if (!user.clientId) return;
        room.clients.set(ws, user);
        const strokesObj: Record<string, unknown[]> = {};
        for (const [pageId, pageMap] of room.strokesByPage.entries()) {
          strokesObj[pageId] = Array.from(pageMap.values());
        }
        ws.send(JSON.stringify({
          type: 'room:state',
          participants: Array.from(room.clients.values()),
          strokesByPage: strokesObj,
        }));
        broadcast(room, { type: 'user:joined', user }, ws);
      } else if (type === 'cursor:move') {
        broadcast(room, {
          type: 'cursor:moved',
          clientId: String(msg.clientId || ''),
          name: String(msg.name || ''),
          color: String(msg.color || '#7c1627'),
          pageId: String(msg.pageId || ''),
          x: Number(msg.x) || 0,
          y: Number(msg.y) || 0,
        }, ws);
      } else if (type === 'object:create' || type === 'object:update') {
        const pageId = String(msg.pageId || '').slice(0, 128);
        const stroke = msg.stroke as Record<string, unknown> | undefined;
        const strokeId = stroke?.id ? String(stroke.id) : '';
        if (!pageId || !stroke || !strokeId) return;
        let pageMap = room.strokesByPage.get(pageId);
        if (!pageMap) {
          pageMap = new Map();
          room.strokesByPage.set(pageId, pageMap);
        }
        if (pageMap.size < 2000 || pageMap.has(strokeId)) {
          pageMap.set(strokeId, stroke);
        }
        broadcast(room, {
          type: type === 'object:create' ? 'object:created' : 'object:updated',
          pageId,
          stroke,
          actorId: String(msg.actorId || ''),
        }, ws);
      } else if (type === 'object:delete') {
        const pageId = String(msg.pageId || '').slice(0, 128);
        const strokeId = String(msg.strokeId || '').slice(0, 128);
        room.strokesByPage.get(pageId)?.delete(strokeId);
        broadcast(room, {
          type: 'object:deleted',
          pageId,
          strokeId,
          actorId: String(msg.actorId || ''),
        }, ws);
      } else if (type === 'page:clear') {
        const pageId = String(msg.pageId || '').slice(0, 128);
        room.strokesByPage.delete(pageId);
        broadcast(room, {
          type: 'page:cleared',
          pageId,
          actorId: String(msg.actorId || ''),
        }, ws);
      }
    });

    ws.on('close', () => {
      if (!room) return;
      const user = room.clients.get(ws);
      room.clients.delete(ws);
      room.lastActive = Date.now();
      if (user) {
        broadcast(room, { type: 'user:left', clientId: user.clientId });
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Master Whiteboard running on http://localhost:${PORT}`);
  });
}

start();
