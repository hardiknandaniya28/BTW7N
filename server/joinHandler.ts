import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  type AirtableConfig,
  AirtableError,
  createPersonRecord,
  findPeopleByEmail,
  isValidAirtableBaseId,
} from './airtableClient.ts';

export interface JoinEnv {
  NODE_ENV?: string;
  AIRTABLE_ACCESS_TOKEN?: string;
  AIRTABLE_BASE_ID?: string;
  AIRTABLE_PEOPLE_TABLE?: string;
  AIRTABLE_ACTIVITIES_TABLE?: string;
}

export interface JoinHandlerDeps {
  env?: JoinEnv;
  fetchImpl?: typeof fetch;
  rateLimiter?: RateLimiter;
  now?: () => number;
}

interface RateLimitBucket {
  timestamps: number[];
}

export class RateLimiter {
  private readonly buckets = new Map<string, RateLimitBucket>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests = 5, windowMs = 15 * 60 * 1000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(key: string, nowMs = Date.now()): { allowed: boolean; retryAfterSec: number } {
    const cutoff = nowMs - this.windowMs;
    const existing = this.buckets.get(key);
    const recent = existing ? existing.timestamps.filter((t) => t > cutoff) : [];

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      this.buckets.set(key, { timestamps: recent });
      return { allowed: false, retryAfterSec };
    }

    recent.push(nowMs);
    this.buckets.set(key, { timestamps: recent });
    return { allowed: true, retryAfterSec: 0 };
  }
}

const defaultRateLimiter = new RateLimiter();

const MAX_BODY_BYTES = 16 * 1024;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

function getClientIp(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return forwarded[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function sendJson(
  res: ServerResponse,
  statusCode: number,
  body: Record<string, unknown>,
  extraHeaders: Record<string, string> = {},
): void {
  const payload = JSON.stringify(body);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [key, value] of Object.entries(extraHeaders)) {
    res.setHeader(key, value);
  }
  res.end(payload);
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const existingBody = (req as IncomingMessage & { body?: unknown }).body;
  if (Buffer.isBuffer(existingBody)) {
    const raw = existingBody.toString('utf8').trim();
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw Object.assign(new Error('Invalid JSON object'), { statusCode: 400 });
    }
    return parsed as Record<string, unknown>;
  }
  if (existingBody && typeof existingBody === 'object' && !Array.isArray(existingBody)) {
    return existingBody as Record<string, unknown>;
  }
  if (Array.isArray(existingBody)) {
    throw Object.assign(new Error('Invalid JSON object'), { statusCode: 400 });
  }
  if (typeof existingBody === 'string') {
    const trimmed = existingBody.trim();
    if (!trimmed) return {};
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw Object.assign(new Error('Invalid JSON object'), { statusCode: 400 });
    }
    return parsed as Record<string, unknown>;
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(Object.assign(new Error('Invalid JSON object'), { statusCode: 400 }));
          return;
        }
        resolve(parsed as Record<string, unknown>);
      } catch {
        reject(Object.assign(new Error('Malformed JSON payload'), { statusCode: 400 }));
      }
    });

    req.on('error', (err) => reject(err));
  });
}

export async function handleJoinRequest(
  req: IncomingMessage,
  res: ServerResponse,
  deps: JoinHandlerDeps = {},
): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(
      res,
      405,
      { ok: false, error: 'method not allowed.' },
      { Allow: 'POST' },
    );
    return;
  }

  const limiter = deps.rateLimiter ?? defaultRateLimiter;
  const nowFn = deps.now ?? Date.now;
  const clientIp = getClientIp(req);
  const rateCheck = limiter.check(clientIp, nowFn());

  if (!rateCheck.allowed) {
    sendJson(
      res,
      429,
      {
        ok: false,
        error: 'too many notes sent recently. please wait a few minutes before trying again.',
      },
      { 'Retry-After': String(rateCheck.retryAfterSec) },
    );
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    const statusCode =
      typeof err === 'object' && err !== null && 'statusCode' in err
        ? Number((err as { statusCode: number }).statusCode)
        : 400;
    sendJson(res, statusCode, {
      ok: false,
      error:
        statusCode === 413
          ? 'your note is too long. please keep it concise.'
          : 'invalid submission format.',
    });
    return;
  }

  const honeypot = sanitizeText(body.company, 100);
  if (honeypot.length > 0) {
    sendJson(res, 400, { ok: false, error: 'submission could not be accepted.' });
    return;
  }

  const fullName = sanitizeText(body.name, 120);
  const email = sanitizeText(body.email, 254).toLowerCase();
  const practice = sanitizeText(body.practice, 500);
  const introduction = sanitizeText(body.explore, 2000);
  const consent = body.consent === true;

  if (!fullName) {
    sendJson(res, 400, { ok: false, error: 'please share your name.' });
    return;
  }
  if (!email || !EMAIL_REGEX.test(email)) {
    sendJson(res, 400, { ok: false, error: 'a valid email address helps us reply.' });
    return;
  }
  if (!practice) {
    sendJson(res, 400, {
      ok: false,
      error: 'share briefly what you do, know, make, or study.',
    });
    return;
  }
  if (!introduction) {
    sendJson(res, 400, {
      ok: false,
      error: 'tell us what you want to explore or why you want to connect.',
    });
    return;
  }
  if (!consent) {
    sendJson(res, 400, {
      ok: false,
      error: 'please confirm that we may store your note privately to reply.',
    });
    return;
  }

  const env = deps.env ?? process.env;
  const accessToken = (env.AIRTABLE_ACCESS_TOKEN ?? '').trim();
  const baseId = (env.AIRTABLE_BASE_ID ?? '').trim();
  const peopleTable = (env.AIRTABLE_PEOPLE_TABLE ?? 'PEOPLE').trim() || 'PEOPLE';
  const activitiesTable = (env.AIRTABLE_ACTIVITIES_TABLE ?? 'ACTIVITIES').trim() || 'ACTIVITIES';

  if (!accessToken || !isValidAirtableBaseId(baseId)) {
    console.error(
      '[join-api] Missing or invalid Airtable configuration. Expected valid AIRTABLE_ACCESS_TOKEN and AIRTABLE_BASE_ID (app...).',
    );
    sendJson(res, 503, {
      ok: false,
      error:
        'the studio workspace connection is not fully configured yet. your note has not been lost — please try again shortly or write directly.',
    });
    return;
  }

  const config: AirtableConfig = {
    accessToken,
    baseId,
    peopleTable,
    activitiesTable,
    fetchImpl: deps.fetchImpl,
  };

  let createdPersonId = '';
  let duplicateDetected = false;
  let activityLogged = false;

  const submissionDate = new Date(nowFn()).toISOString().slice(0, 10);

  // Create the Airtable PEOPLE record and flag potential duplicate emails
  try {
    const existing = await findPeopleByEmail(config, email);
    duplicateDetected = existing.length > 0;

    const created = await createPersonRecord(
      config,
      {
        fullName,
        email,
        practice,
        introduction,
        submissionDate,
      },
      existing,
    );

    createdPersonId = created.person.id;
    activityLogged = created.activityLogged;
  } catch (err) {
    const message =
      err instanceof AirtableError
        ? `Airtable error (${err.status}): ${err.message}`
        : String(err);
    console.error('[join-api] Submission failed:', message);

    sendJson(res, 502, {
      ok: false,
      error:
        'could not save your note right now. your text is still here — please try again in a moment.',
    });
    return;
  }

  sendJson(res, 201, {
    ok: true,
    id: createdPersonId,
    duplicateDetected,
    activityLogged,
  });
}
