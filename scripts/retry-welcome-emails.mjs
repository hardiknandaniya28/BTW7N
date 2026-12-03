import fs from 'node:fs';
import path from 'node:path';
import { retryWelcomeEmails } from '../server/retryEmails.ts';

/**
 * Manual Welcome Email Retry CLI
 *
 * Retries all PEOPLE records where Welcome Email Status = "Failed",
 * or a single record ID passed as an argument:
 *
 *   node scripts/retry-welcome-emails.mjs
 *   node scripts/retry-welcome-emails.mjs recXXXXXXXXXXXXXX
 */

function loadLocalEnv() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadLocalEnv();

const accessToken = (process.env.AIRTABLE_ACCESS_TOKEN || '').trim();
const baseId = (process.env.AIRTABLE_BASE_ID || '').trim();
const peopleTable = (process.env.AIRTABLE_PEOPLE_TABLE || 'PEOPLE').trim();
const activitiesTable = (process.env.AIRTABLE_ACTIVITIES_TABLE || 'ACTIVITIES').trim();
const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
const emailFrom = (process.env.EMAIL_FROM || '').trim();
const emailReplyTo = (process.env.EMAIL_REPLY_TO || '').trim() || undefined;
const websiteUrl = (process.env.STUDIO_WEBSITE_URL || '').trim() || undefined;

if (!accessToken || !baseId) {
  console.error('Missing AIRTABLE_ACCESS_TOKEN or AIRTABLE_BASE_ID.');
  process.exit(1);
}
if (!resendApiKey || !emailFrom) {
  console.error('Missing RESEND_API_KEY or EMAIL_FROM.');
  process.exit(1);
}

const specificRecordId = process.argv[2]?.trim() || undefined;

const summary = await retryWelcomeEmails(
  { accessToken, baseId, peopleTable, activitiesTable },
  { apiKey: resendApiKey, from: emailFrom, replyTo: emailReplyTo, websiteUrl },
  { recordId: specificRecordId },
);

if (summary.length === 0) {
  console.log('No failed welcome emails found to retry.');
} else {
  console.log(JSON.stringify(summary, null, 2));
}
