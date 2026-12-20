import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

dotenv.config({ path: '.env' });
dotenv.config({ path: '.env.local', override: false });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const BOX_COLORS = ['blue', 'amber', 'emerald', 'violet'] as const;
type BoxColor = (typeof BOX_COLORS)[number];

interface RawDetectedObject {
  label?: string;
  confidence?: number;
  category?: string;
  description?: string;
  box_2d?: number[];
}

interface NormalizedDetectedObject {
  id: string;
  label: string;
  confidence: number;
  category?: string;
  description?: string;
  color: BoxColor;
  box: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
}

interface ApiErrorLike {
  status?: number;
  statusCode?: number;
  code?: number | string;
  message?: string;
  body?: string;
}

const DETECTION_MODELS = ['gemini-3.5-flash-lite', 'gemini-helium'] as const;
const MAX_CACHE_ENTRIES = 32;
const detectionCache = new Map<string, NormalizedDetectedObject[]>();

function getCacheKey(base64: string, mimeType: string): string {
  return crypto.createHash('sha256').update(mimeType).update(':').update(base64).digest('hex');
}

function setCachedDetection(key: string, objects: NormalizedDetectedObject[]): void {
  if (detectionCache.has(key)) {
    detectionCache.delete(key);
  } else if (detectionCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = detectionCache.keys().next().value;
    if (oldestKey) detectionCache.delete(oldestKey);
  }
  detectionCache.set(key, objects);
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'image/bmp',
  'image/tiff',
]);

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function normalizeObjects(raw: RawDetectedObject[]): NormalizedDetectedObject[] {
  const valid = raw
    .filter(
      (
        item
      ): item is {
        label: string;
        confidence: number;
        category?: string;
        description?: string;
        box_2d: number[];
      } =>
        typeof item?.label === 'string' &&
        item.label.trim().length > 0 &&
        typeof item?.confidence === 'number' &&
        Number.isFinite(item.confidence) &&
        Array.isArray(item?.box_2d) &&
        item.box_2d.length === 4 &&
        item.box_2d.every((n) => typeof n === 'number' && Number.isFinite(n))
    )
    .map((item) => {
      const [rawY1, rawX1, rawY2, rawX2] = item.box_2d;
      const maxCoord = Math.max(
        Math.abs(rawY1),
        Math.abs(rawX1),
        Math.abs(rawY2),
        Math.abs(rawX2)
      );
      // Standard Gemini boxes are 0..1000; handle accidental 0..1 or 0..100 scales cleanly.
      const scaleFactor = maxCoord <= 1.01 ? 100 : maxCoord <= 100.01 ? 1 : 0.1;

      const yMin = clampPercent(Math.min(rawY1, rawY2) * scaleFactor);
      const yMax = clampPercent(Math.max(rawY1, rawY2) * scaleFactor);
      const xMin = clampPercent(Math.min(rawX1, rawX2) * scaleFactor);
      const xMax = clampPercent(Math.max(rawX1, rawX2) * scaleFactor);

      const width = Math.max(2, xMax - xMin);
      const height = Math.max(2, yMax - yMin);
      const left = Math.min(xMin, 100 - width);
      const top = Math.min(yMin, 100 - height);

      const rawConf = item.confidence <= 1 ? item.confidence * 100 : item.confidence;
      const confidence = Math.round(Math.max(0, Math.min(100, rawConf)) * 10) / 10;

      const category =
        typeof item.category === 'string' && item.category.trim().length > 0
          ? item.category.trim().slice(0, 32)
          : undefined;
      const description =
        typeof item.description === 'string' && item.description.trim().length > 0
          ? item.description.trim().slice(0, 140)
          : undefined;

      return {
        label: item.label.trim().slice(0, 40),
        confidence,
        ...(category ? { category } : {}),
        ...(description ? { description } : {}),
        box: {
          left: Math.round(left * 10) / 10,
          top: Math.round(top * 10) / 10,
          width: Math.round(Math.min(width, 100 - left) * 10) / 10,
          height: Math.round(Math.min(height, 100 - top) * 10) / 10,
        },
      };
    })
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 8);

  return valid.map((item, idx) => ({
    id: `obj-${idx}-${item.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    label: item.label,
    confidence: item.confidence,
    ...(item.category ? { category: item.category } : {}),
    ...(item.description ? { description: item.description } : {}),
    color: BOX_COLORS[idx % BOX_COLORS.length],
    box: item.box,
  }));
}

function extractResponseText(interaction: {
  output_text?: string;
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
}): string {
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim().length > 0) {
    return interaction.output_text.trim();
  }
  if (Array.isArray(interaction.steps)) {
    const parts: string[] = [];
    for (const step of interaction.steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const block of step.content) {
          if (block?.type === 'text' && typeof block.text === 'string') {
            parts.push(block.text);
          }
        }
      }
    }
    if (parts.length > 0) {
      return parts.join('').trim();
    }
  }
  return '';
}

function parseDetectionJson(rawText: string): RawDetectedObject[] {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    } else {
      throw new Error('The detection service returned an unreadable response.');
    }
  }

  if (Array.isArray(parsed)) {
    return parsed as RawDetectedObject[];
  }
  if (
    parsed &&
    typeof parsed === 'object' &&
    'objects' in parsed &&
    Array.isArray((parsed as { objects?: unknown }).objects)
  ) {
    return (parsed as { objects: RawDetectedObject[] }).objects;
  }
  return [];
}

function extractApiError(err: unknown): { status: number; message: string } {
  const errObj = (err && typeof err === 'object' ? err : {}) as ApiErrorLike;
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof errObj.message === 'string'
        ? errObj.message
        : 'Object detection failed.';
  const rawBody = typeof errObj.body === 'string' ? errObj.body : '';
  const combined = `${rawMessage} ${rawBody}`;
  const lowerCombined = combined.toLowerCase();
  const numericStatus =
    typeof errObj.status === 'number'
      ? errObj.status
      : typeof errObj.statusCode === 'number'
        ? errObj.statusCode
        : 0;

  if (
    numericStatus === 400 ||
    combined.includes('API_KEY_INVALID') ||
    lowerCombined.includes('api key not valid')
  ) {
    return {
      status: 400,
      message: 'API key is invalid. Please check your key in Settings > Secrets.',
    };
  }
  if (numericStatus === 403 || combined.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Permission denied by the detection API. Check your key in Settings > Secrets.',
    };
  }
  if (
    numericStatus === 429 ||
    combined.includes('RESOURCE_EXHAUSTED') ||
    combined.includes('too_many_requests') ||
    lowerCombined.includes('rate limit')
  ) {
    const retryMatch = combined.match(/retry in\s+([0-9a-zA-Z\s]+?)(?:\s+or\b|\.|")/i);
    const retryHint = retryMatch ? ` Retry in ${retryMatch[1].trim()}` : ' Please try again later';
    return {
      status: 429,
      message: `API quota or rate limit exceeded.${retryHint} or select a billing-enabled API key in Settings > Secrets.`,
    };
  }
  if (numericStatus >= 400 && numericStatus < 600) {
    return { status: numericStatus, message: rawMessage };
  }
  return { status: 500, message: rawMessage };
}

function parseImagePayload(imageBase64: string, mimeType: unknown): {
  base64: string;
  mimeType: string;
} | null {
  const trimmed = imageBase64.trim();
  const dataUrlMatch = trimmed.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/s);
  const detectedMime = dataUrlMatch ? dataUrlMatch[1].toLowerCase() : '';
  const body = dataUrlMatch ? dataUrlMatch[2] : trimmed;
  const cleaned = body.replace(/\s+/g, '');

  if (cleaned.length < 32) {
    return null;
  }

  const candidateMime =
    typeof mimeType === 'string' && mimeType.trim().length > 0
      ? mimeType.toLowerCase().trim()
      : detectedMime;

  const safeMime = ALLOWED_MIME_TYPES.has(candidateMime)
    ? candidateMime
    : ALLOWED_MIME_TYPES.has(detectedMime)
      ? detectedMime
      : 'image/jpeg';

  return { base64: cleaned, mimeType: safeMime };
}

async function callDetectionModel(
  ai: GoogleGenAI,
  model: string,
  base64: string,
  mimeType: string
) {
  return ai.interactions.create({
    model,
    store: false,
    generation_config: {
      thinking_level: 'minimal',
    },
    system_instruction:
      'You are a precise object detection engine. Identify the most prominent distinct physical objects visible in the image (up to 8). For each object return a concise title-case label (1-2 words), a short category (1-2 words in Title Case, such as Electronics, Drinkware, Furniture, Plant, Accessory), a brief 1-sentence visual description (under 15 words), an honest confidence percentage from 0 to 100, and tight normalized bounding box coordinates [ymin, xmin, ymax, xmax] scaled from 0 to 1000.',
    input: [
      {
        type: 'image',
        mime_type: mimeType,
        data: base64,
      },
      {
        type: 'text',
        text: 'Detect the prominent objects in this image and return their bounding boxes, confidence percentages, categories, and brief descriptions.',
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          objects: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: {
                  type: 'string',
                  description: 'Concise 1-2 word object label in Title Case.',
                },
                category: {
                  type: 'string',
                  description: 'Short 1-2 word category in Title Case.',
                },
                description: {
                  type: 'string',
                  description: 'Brief 1-sentence visual description under 15 words.',
                },
                confidence: {
                  type: 'number',
                  description: 'Confidence score from 0 to 100.',
                },
                box_2d: {
                  type: 'array',
                  items: { type: 'number' },
                  description:
                    'Bounding box coordinates [ymin, xmin, ymax, xmax] scaled 0 to 1000.',
                },
              },
              required: ['label', 'category', 'description', 'confidence', 'box_2d'],
            },
          },
        },
        required: ['objects'],
      },
    },
  });
}

async function detectWithFallback(ai: GoogleGenAI, base64: string, mimeType: string) {
  let lastError: unknown;
  for (let i = 0; i < DETECTION_MODELS.length; i++) {
    const model = DETECTION_MODELS[i];
    try {
      return await callDetectionModel(ai, model, base64, mimeType);
    } catch (err) {
      lastError = err;
      const { status } = extractApiError(err);
      const hasFallback = i < DETECTION_MODELS.length - 1;

      // Never auto-retry 429 on the same model to avoid draining daily quota.
      if (status === 404 && hasFallback) {
        continue;
      }
      if (status >= 500 && status < 600) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        return await callDetectionModel(ai, model, base64, mimeType);
      }
      throw err;
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    const bodyErr = err as { type?: string; status?: number };
    if (bodyErr?.type === 'entity.too.large' || bodyErr?.status === 413) {
      res.status(413).json({ error: 'The uploaded image is too large. Please try a smaller photo.' });
      return;
    }
    if (err instanceof SyntaxError && 'body' in (err as object)) {
      res.status(400).json({ error: 'Invalid JSON payload.' });
      return;
    }
    next(err);
  });

  app.post('/api/detect', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType } = req.body ?? {};

      if (typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'A valid base64-encoded image is required.' });
        return;
      }

      const parsedImage = parseImagePayload(imageBase64, mimeType);
      if (!parsedImage) {
        res.status(400).json({ error: 'The provided image data is empty or invalid.' });
        return;
      }

      const cacheKey = getCacheKey(parsedImage.base64, parsedImage.mimeType);
      const cached = detectionCache.get(cacheKey);
      if (cached) {
        res.json({ objects: cached });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.',
        });
        return;
      }

      const interaction = await detectWithFallback(ai, parsedImage.base64, parsedImage.mimeType);
      const rawText = extractResponseText(interaction);
      const rawObjects = parseDetectionJson(rawText);
      const objects = normalizeObjects(rawObjects);

      if (objects.length > 0) {
        setCachedDetection(cacheKey, objects);
      }

      res.json({ objects });
    } catch (err: unknown) {
      console.error('Error in /api/detect:', err);
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (!IS_PROD) {
    process.env.DISABLE_HMR = process.env.DISABLE_HMR ?? 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code.replace(
          'await wsTransport.connect(handlers);',
          'return;'
        );
        res.type('application/javascript').send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Optic server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Optic server:', err);
  process.exit(1);
});
