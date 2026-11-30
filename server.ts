import 'dotenv/config';
import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');

interface AggregatedInsightPayload {
  studentCount: number;
  overallMean: number;
  overallMedian: number;
  overallPopVariance: number;
  overallPopStdDev: number;
  overallMin: number;
  overallMax: number;
  attendanceMean: number;
  attendanceStdDev: number;
  attendanceSummary?: {
    theoryMean: number;
    theoryPresent: number;
    theoryAbsent: number;
    theoryTotal: number;
    labMean: number;
    labPresent: number;
    labAbsent: number;
    labTotal: number;
    trendMeans: {
      cie1: number;
      cie2: number;
      see: number;
      delta12: number;
      delta23: number;
      delta13: number;
    };
  };
  subjects: Record<string, { mean: number; median: number; stdDev: number; attendanceMean?: number }>;
  trajectory: {
    cie1Mean: number;
    cie2Mean: number;
    seeMean: number;
    deltaCie1Cie2: number;
    deltaCie2See: number;
    deltaCie1See: number;
    improvingCount: number;
    steadyCount: number;
    decliningCount: number;
  };
  labs?: {
    overallMean: number;
    overallMedian: number;
    overallStdDev: number;
    markingPattern: string;
    supportThresholdPct: number;
    labAttendanceThresholdPct?: number;
    supportFlaggedCount: number;
    byLab: Record<string, { mean: number; median: number; stdDev: number; attendanceMean?: number }>;
  };
  correlations: Array<{ pair: string; r: number }>;
  regression: {
    slope: number;
    intercept: number;
    rSquared: number;
    equation: string;
  };
  supportSummary: {
    marksThreshold: number;
    attendanceThreshold: number;
    declineThreshold?: number;
    totalFlagged: number;
    higherPriorityCount: number;
    academicOnlyCount: number;
    attendanceOnlyCount: number;
    decliningCount?: number;
    labSupportCount?: number;
  };
}

function validateInsightPayload(body: unknown): body is AggregatedInsightPayload {
  if (!body || typeof body !== 'object') return false;
  const p = body as Record<string, unknown>;
  return (
    typeof p.studentCount === 'number' &&
    Number.isFinite(p.studentCount) &&
    p.studentCount > 0 &&
    typeof p.overallMean === 'number' &&
    typeof p.attendanceMean === 'number' &&
    typeof p.subjects === 'object' &&
    p.subjects !== null &&
    Object.keys(p.subjects as object).length > 0 &&
    typeof p.trajectory === 'object' &&
    p.trajectory !== null &&
    Array.isArray(p.correlations) &&
    typeof p.regression === 'object' &&
    p.regression !== null &&
    typeof p.supportSummary === 'object' &&
    p.supportSummary !== null
  );
}

function validateAiResponseJson(obj: unknown): obj is {
  classOverview: string;
  performancePatterns: string;
  subjectAnalysis: string;
  labPerformanceAnalysis: string;
  attendancePatterns: string;
  assessmentTrajectory: string;
  academicSupportObservations: string;
  recommendations: string[];
  suggestedInterventions: string[];
} {
  if (!obj || typeof obj !== 'object') return false;
  const r = obj as Record<string, unknown>;
  const strFields = [
    'classOverview',
    'performancePatterns',
    'subjectAnalysis',
    'labPerformanceAnalysis',
    'attendancePatterns',
    'assessmentTrajectory',
    'academicSupportObservations',
  ];
  for (const field of strFields) {
    if (typeof r[field] !== 'string' || (r[field] as string).trim().length < 10) {
      return false;
    }
  }
  if (!Array.isArray(r.recommendations) || r.recommendations.length === 0) return false;
  if (!Array.isArray(r.suggestedInterventions) || r.suggestedInterventions.length === 0) return false;
  return true;
}

function extractCleanErrorInfo(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : 'Unknown error calling Gemini API';
  let status =
    typeof (err as { status?: number })?.status === 'number'
      ? (err as { status: number }).status
      : 502;
  let cleanMessage = rawMessage;

  try {
    const parsed = JSON.parse(rawMessage) as {
      error?: { code?: number; message?: string; status?: string };
    };
    if (parsed?.error) {
      if (typeof parsed.error.code === 'number') {
        status = parsed.error.code;
      }
      if (typeof parsed.error.message === 'string') {
        cleanMessage = parsed.error.message;
      }
    }
  } catch {
    // rawMessage is already plain text
  }

  return { status, message: cleanMessage };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callGeminiWithRetry(ai: GoogleGenAI, prompt: string) {
  const candidateModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
  let lastError: unknown = null;

  for (const model of candidateModels) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction:
              'Provide a concise, authoritative, supportive academic analytics interpretation grounded strictly in the provided aggregated theory (CIE 1, CIE 2, SEE) and separate practical lab statistics.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                classOverview: {
                  type: Type.STRING,
                  description: '2-3 sentences interpreting overall class theory performance across the 7 subjects and attendance.',
                },
                performancePatterns: {
                  type: Type.STRING,
                  description: '2-3 sentences interpreting dispersion, variance, and performance tiers.',
                },
                subjectAnalysis: {
                  type: Type.STRING,
                  description: '2-3 sentences comparing all 7 theory subjects provided in the statistics.',
                },
                labPerformanceAnalysis: {
                  type: Type.STRING,
                  description: '2-3 sentences interpreting Python Lab, DSA Lab, and DSD Lab separately from theory marks.',
                },
                attendancePatterns: {
                  type: Type.STRING,
                  description:
                    '2-3 sentences interpreting the correlation and descriptive linear regression between attendance and marks without implying causation.',
                },
                assessmentTrajectory: {
                  type: Type.STRING,
                  description:
                    '2-3 sentences interpreting historical progression across CIE 1 -> CIE 2 (internal) and CIE 2 -> SEE (final exam) without making predictions.',
                },
                academicSupportObservations: {
                  type: Type.STRING,
                  description:
                    '2-3 sentences interpreting theory/attendance support and practical lab support counts respectfully.',
                },
                recommendations: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '3 concrete, supportive classroom recommendations covering theory and practical labs.',
                },
                suggestedInterventions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: '3 practical academic intervention strategies.',
                },
              },
              required: [
                'classOverview',
                'performancePatterns',
                'subjectAnalysis',
                'labPerformanceAnalysis',
                'attendancePatterns',
                'assessmentTrajectory',
                'academicSupportObservations',
                'recommendations',
                'suggestedInterventions',
              ],
            },
          },
        });
        return { response, modelName: model };
      } catch (err) {
        lastError = err;
        const { status } = extractCleanErrorInfo(err);
        const isTransient = status === 503 || status === 429 || status === 500;
        if (!isTransient && status !== 404) {
          throw err;
        }
        if (attempt === 0 && isTransient) {
          await sleep(450);
          continue;
        }
        break;
      }
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/default-dataset', async (_req, res) => {
    try {
      const targetPath = path.resolve(DATA_DIR, 'student_performance.csv');
      if (!targetPath.startsWith(DATA_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid dataset path' });
        return;
      }
      const csv = await fs.readFile(targetPath, 'utf-8');
      res.json({ csv });
    } catch (err) {
      console.error('Failed to read default dataset:', err);
      res.status(500).json({ error: 'Could not load default synthetic dataset.' });
    }
  });

  app.post('/api/insights', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        errorCode: 'MISSING_API_KEY',
        error:
          'GEMINI_API_KEY is not configured in Settings > Secrets. Displaying the local data-driven analytical summary instead.',
      });
      return;
    }

    if (!validateInsightPayload(req.body)) {
      res.status(400).json({
        errorCode: 'INVALID_PAYLOAD',
        error: 'Invalid aggregated statistics payload.',
      });
      return;
    }

    const stats = req.body;

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = [
        'You are an educational data scientist writing an interpretive cohort brief for Attendance MAX.',
        'Strict guidelines:',
        '- Use ONLY the aggregated statistics provided below. Never invent new numbers or extrapolate beyond the dataset.',
        '- Theory marks follow the examination sequence CIE 1 -> CIE 2 -> SEE across 7 subjects.',
        '- Practical labs (Python Lab, DSA Lab, DSD Lab) and lab attendance are a SEPARATE academic category from theory exams and theory attendance; interpret them distinctly.',
        '- Cover theory & lab attendance patterns (including present/absent totals and term attendance trends) without implying causation from correlation or linear regression.',
        '- Never label students as failures or make clinical/diagnostic claims. Address all 5 support dimensions (combined marks+attendance, low marks, low attendance, declining CIE 1 -> SEE progression, and practical lab support) respectfully.',
        '- Explain CIE 1 -> CIE 2 (internal progression), CIE 2 -> SEE (final examination progression), and CIE 1 -> SEE (overall progression) clearly.',
        '',
        'Aggregated Cohort Statistics (No student PII):',
        JSON.stringify(stats, null, 2),
      ].join('\n');

      const { response, modelName } = await callGeminiWithRetry(ai, prompt);

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({
          errorCode: 'EMPTY_AI_RESPONSE',
          error: 'Gemini returned an empty response. Displaying local analytical summary.',
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          errorCode: 'INVALID_AI_JSON',
          error: 'Gemini response could not be parsed as JSON. Displaying local analytical summary.',
        });
        return;
      }

      if (!validateAiResponseJson(parsed)) {
        res.status(502).json({
          errorCode: 'INVALID_AI_SCHEMA',
          error:
            'Gemini response failed structured schema validation. Displaying local analytical summary.',
        });
        return;
      }

      res.json({
        source: 'gemini',
        modelName,
        generatedAt: new Date().toISOString(),
        ...parsed,
      });
    } catch (err: unknown) {
      const { status, message } = extractCleanErrorInfo(err);
      const friendlyPrefix =
        status === 400 || status === 403
          ? 'API key check failed — verify GEMINI_API_KEY in Settings > Secrets'
          : status === 429
            ? 'Gemini quota limit reached'
            : status === 503
              ? 'Gemini service temporarily busy'
              : 'Gemini API unavailable';

      res.status(status >= 400 && status < 600 ? status : 502).json({
        errorCode: status === 429 ? 'RATE_LIMITED' : 'GEMINI_API_ERROR',
        error: `${friendlyPrefix} (${message}). Showing data-driven local analytical summary.`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Attendance MAX server running on http://localhost:${PORT}`);
  });
}

startServer();
