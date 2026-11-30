import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const STUDENTS_FILE = path.join(DATA_DIR, 'students.json');

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STUDENTS_FILE)) {
    fs.writeFileSync(STUDENTS_FILE, JSON.stringify({}, null, 2), 'utf-8');
  }
}

function readStudentsStore(): Record<string, unknown> {
  ensureDataFile();
  try {
    const raw = fs.readFileSync(STUDENTS_FILE, 'utf-8');
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
}

function writeStudentsStore(store: Record<string, unknown>) {
  ensureDataFile();
  fs.writeFileSync(STUDENTS_FILE, JSON.stringify(store, null, 2), 'utf-8');
}

function getGenAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 400,
      message: 'Gemini API key is missing or invalid. Please check your key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API quota reached temporarily. Please wait a moment and try again.',
    };
  }
  return { status: 500, message: raw || 'Unexpected server error.' };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Save student profile & study progress keyed by normalized email
  app.post('/api/student/save', (req, res) => {
    try {
      const profile = req.body?.profile;
      if (!profile || typeof profile.email !== 'string' || !profile.email.trim()) {
        return res.status(400).json({ error: 'Valid student email is required.' });
      }
      const key = profile.email.trim().toLowerCase();
      const store = readStudentsStore();
      store[key] = {
        ...profile,
        lastSavedAt: new Date().toISOString(),
      };
      writeStudentsStore(store);
      return res.json({ ok: true, savedAt: (store[key] as { lastSavedAt: string }).lastSavedAt });
    } catch (err) {
      const { status, message } = formatErrorMessage(err);
      return res.status(status).json({ error: message });
    }
  });

  // Load student profile by email
  app.get('/api/student/load', (req, res) => {
    try {
      const email = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
      if (!email) {
        return res.status(400).json({ error: 'Email query parameter is required.' });
      }
      const store = readStudentsStore();
      const found = store[email] ?? null;
      return res.json({ profile: found });
    } catch (err) {
      const { status, message } = formatErrorMessage(err);
      return res.status(status).json({ error: message });
    }
  });

  // Fetch PapaCambridge past paper breakdown (using Google Search Grounding)
  app.post('/api/papacambridge/papers', async (req, res) => {
    try {
      const { subjectName, syllabusCode, grade, level, year, series } = req.body ?? {};
      if (!subjectName || !year) {
        return res.status(400).json({ error: 'subjectName and year are required.' });
      }

      const ai = getGenAI();
      const levelGuidance =
        level === 'bad'
          ? 'Keep explanations super simple, beginner-friendly, and highlight easy marks to target first.'
          : level === 'good'
          ? 'Focus on A/A* examiner expectations, high-mark evaluation tricks, and common pitfalls in mark schemes.'
          : 'Provide balanced guidance on command words, structured answers, and core mark-scheme points.';

      const prompt = `Search PapaCambridge and official Cambridge past paper archives for:
Subject: ${subjectName} (Cambridge codes: ${syllabusCode || 'IGCSE / O Level / A Level'})
Year: ${year}
Exam Series: ${series || 'May / June & Oct / Nov'}
Student Context: Grade ${grade || 10}, Proficiency Level: ${level || 'intermediate'}.

Provide a well-structured study brief based on PapaCambridge past papers for ${subjectName} ${year} (${series || 'All series'}):
1. **Paper Structure & Variants Available on PapaCambridge** (Paper 1, Paper 2, Paper 3/4 codes and formats for ${year}).
2. **High-Frequency Topics & Question Themes** tested in ${year} ${series || ''} papers.
3. **2 Sample Past-Paper Style Questions** (with Mark Scheme Points) inspired by ${year} papers, calibrated to Grade ${grade || 10}.
4. **Examiner Tips for ${level || 'intermediate'} Level**: ${levelGuidance}

Be factual, specific to Cambridge past papers, and clearly formatted with Markdown headings and tables where helpful.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: Array<{ title: string; uri: string }> = [];
      for (const chunk of chunks) {
        const web = (chunk as { web?: { uri?: string; title?: string } }).web;
        if (web?.uri) {
          sources.push({
            title: web.title || web.uri,
            uri: web.uri,
          });
        }
      }

      return res.json({
        markdown: response.text ?? 'No paper details returned.',
        sources,
      });
    } catch (err) {
      const { status, message } = formatErrorMessage(err);
      return res.status(status).json({ error: message });
    }
  });

  // ChatGPT-style AI Chapter Tutor
  app.post('/api/tutor/explain', async (req, res) => {
    try {
      const {
        studentName,
        subjectName,
        syllabusCode,
        grade,
        level,
        chapterNumber,
        chapterTitle,
        chapterSummary,
        history,
        userMessage,
      } = req.body ?? {};

      if (!subjectName || !chapterTitle || !userMessage) {
        return res.status(400).json({ error: 'subjectName, chapterTitle, and userMessage are required.' });
      }

      const ai = getGenAI();

      const levelTone =
        level === 'bad'
          ? 'The student currently rates their level as BAD (needs strong foundation). Use super clear everyday analogies, short steps, zero jargon without explaining it first, and reassuring, encouraging teaching.'
          : level === 'good'
          ? 'The student currently rates their level as GOOD (aiming for top A/A* grades). Teach with deep analytical precision, examiner report nuances, evaluation frameworks (Ao3/Ao4), and mark-scheme differentiators.'
          : 'The student currently rates their level as INTERMEDIATE. Bridge core concepts into exam application, explain Cambridge command words (Identify, Explain, Analyse, Evaluate), and include worked past-paper examples.';

      const systemInstruction = `You are an expert Cambridge International tutor (Grades 6-12) helping ${studentName || 'a student'} understand a chapter they struggled with in past papers.
Subject: ${subjectName} (${syllabusCode || 'Cambridge'})
Grade: Grade ${grade || 10}
Chapter: ${chapterNumber ? `${chapterNumber}: ` : ''}${chapterTitle}
Syllabus Overview: ${chapterSummary || 'Core Cambridge syllabus chapter'}
${levelTone}

Guidelines:
- Teach interactively like a world-class ChatGPT tutor.
- When giving a first explanation of a chapter, structure it clearly:
  1. Simple Core Idea (in plain English)
  2. Key Definitions & Formulas/Concepts (what examiners expect)
  3. Real-World Example (relatable to students)
  4. How It Appears in Past Papers (PapaCambridge style 2-mark / 4-mark / 6-mark breakdown)
  5. Quick 1-Question Check to test understanding
- Keep formatting clean with Markdown headings, bold key terms, and tables where useful.
- Do not invent fake citations; stay faithful to Cambridge syllabi and past paper conventions.`;

      const formattedHistory = Array.isArray(history)
        ? history
            .filter((m: { role?: string; content?: string }) => m?.content && (m.role === 'user' || m.role === 'assistant'))
            .slice(-12)
            .map((m: { role: string; content: string }) => ({
              role: m.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: m.content }],
            }))
        : [];

      const contents = [
        ...formattedHistory,
        { role: 'user', parts: [{ text: userMessage }] },
      ];

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
        },
      });

      return res.json({
        reply: response.text ?? 'I could not generate an explanation right now. Please try again.',
      });
    } catch (err) {
      const { status, message } = formatErrorMessage(err);
      return res.status(status).json({ error: message });
    }
  });

  // Generate Daily 5 Questions based on Grade & Level
  app.post('/api/daily-questions/generate', async (req, res) => {
    try {
      const { subjectId, subjectName, syllabusCode, grade, level, chapters, dateKey } = req.body ?? {};
      if (!subjectName || !grade || !level) {
        return res.status(400).json({ error: 'subjectName, grade, and level are required.' });
      }

      const ai = getGenAI();

      const difficultyDesc =
        level === 'bad'
          ? 'FOUNDATION level (accessible definitions, basic comprehension, straightforward calculations, 1-2 mark short questions and simple MCQs to build confidence).'
          : level === 'good'
          ? 'EXAM MASTERY level (challenging multi-step application, data analysis, tricky distractor MCQs, and 4-6 mark evaluation/analysis questions).'
          : 'INTERMEDIATE level (standard Cambridge Paper 1 MCQs and Paper 2 structured 2-4 mark application questions).';

      const chapterHint =
        Array.isArray(chapters) && chapters.length > 0
          ? `Cover diverse chapters from: ${chapters.slice(0, 8).join(', ')}.`
          : 'Cover a broad mix of core syllabus chapters.';

      const prompt = `Generate exactly 5 Cambridge past-paper style practice questions for Date: ${dateKey || new Date().toISOString().slice(0, 10)}.
Subject: ${subjectName} (${syllabusCode || 'Cambridge'})
Grade: Grade ${grade}
Target Level: ${difficultyDesc}
${chapterHint}

Requirements:
- Return exactly 5 questions numbered 1 to 5.
- Include 3 "mcq" questions (with exactly 4 clear options labeled A, B, C, D) and 2 "structured" questions (requiring a written 2-4 sentence or worked answer).
- Reference realistic PapaCambridge past-paper styles (e.g. "0450/12 May/June 2023 Q1" style inspiration).
- Include clear markScheme points, a helpful hint, and exact correctAnswer.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    number: { type: Type.INTEGER },
                    chapterTitle: { type: Type.STRING },
                    paperReference: { type: Type.STRING },
                    type: { type: Type.STRING },
                    marks: { type: Type.INTEGER },
                    questionText: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctAnswer: { type: Type.STRING },
                    markScheme: { type: Type.STRING },
                    hint: { type: Type.STRING },
                  },
                  required: [
                    'number',
                    'chapterTitle',
                    'paperReference',
                    'type',
                    'marks',
                    'questionText',
                    'correctAnswer',
                    'markScheme',
                    'hint',
                  ],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{"questions":[]}');
      const normalized = (parsed.questions || []).slice(0, 5).map((q: Record<string, unknown>, idx: number) => ({
        id: `${dateKey || 'today'}-${subjectId || 'sub'}-q${idx + 1}`,
        number: Number(q.number) || idx + 1,
        subjectId: subjectId || 'bst',
        subjectName,
        chapterTitle: String(q.chapterTitle || 'Core Syllabus'),
        paperReference: String(q.paperReference || 'Cambridge Past Paper Practice'),
        type: q.type === 'mcq' && Array.isArray(q.options) && q.options.length >= 2 ? 'mcq' : 'structured',
        marks: Number(q.marks) || (q.type === 'mcq' ? 1 : 4),
        questionText: String(q.questionText || ''),
        options: Array.isArray(q.options) ? q.options.map(String) : undefined,
        correctAnswer: String(q.correctAnswer || ''),
        markScheme: String(q.markScheme || ''),
        hint: String(q.hint || ''),
      }));

      return res.json({ questions: normalized });
    } catch (err) {
      const { status, message } = formatErrorMessage(err);
      return res.status(status).json({ error: message });
    }
  });

  // Grade a student's structured written answer against Cambridge mark scheme
  app.post('/api/daily-questions/grade', async (req, res) => {
    try {
      const { questionText, markScheme, correctAnswer, marks, userAnswer, grade, level } = req.body ?? {};
      if (!questionText || !userAnswer) {
        return res.status(400).json({ error: 'questionText and userAnswer are required.' });
      }

      const ai = getGenAI();
      const maxMarks = Number(marks) || 4;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `You are a Cambridge examiner grading a Grade ${grade || 10} (${level || 'intermediate'} level) student's answer.
Question (${maxMarks} marks): ${questionText}
Official Mark Scheme: ${markScheme}
Model Answer: ${correctAnswer}
Student's Answer: ${userAnswer}

Grade fairly out of ${maxMarks} marks and give specific, encouraging feedback explaining what earned marks and what was missing.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              marksAwarded: { type: Type.INTEGER },
              isCorrect: { type: Type.BOOLEAN },
              feedback: { type: Type.STRING },
            },
            required: ['marksAwarded', 'isCorrect', 'feedback'],
          },
        },
      });

      const graded = JSON.parse(response.text || '{}');
      return res.json({
        marksAwarded: Math.min(maxMarks, Math.max(0, Number(graded.marksAwarded) || 0)),
        isCorrect: Boolean(graded.isCorrect),
        feedback: String(graded.feedback || 'Answer reviewed.'),
      });
    } catch (err) {
      const { status, message } = formatErrorMessage(err);
      return res.status(status).json({ error: message });
    }
  });

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PaperVault server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
