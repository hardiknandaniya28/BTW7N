import {
  type AirtableConfig,
  findPeopleByEmail,
  findPeopleNeedingEmailRetry,
  logEmailActivity,
  updatePersonEmailTracking,
} from './airtableClient.ts';
import {
  type ResendEmailConfig,
  ResendEmailError,
  sendWelcomeEmailWithResend,
} from './welcomeEmail.ts';

export interface RetrySummaryItem {
  recordId: string;
  email: string;
  outcome: 'sent' | 'skipped_already_sent' | 'skipped_invalid_email' | 'failed';
  resendEmailId?: string;
  error?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Safely retries Failed (or Pending when targeting a specific recordId) welcome emails
 * without creating duplicate person records or sending duplicate emails.
 */
export async function retryWelcomeEmails(
  airtableCfg: AirtableConfig,
  resendCfg: ResendEmailConfig,
  options: { recordId?: string; now?: () => number } = {},
): Promise<RetrySummaryItem[]> {
  const nowFn = options.now ?? Date.now;
  const records = await findPeopleNeedingEmailRetry(airtableCfg, options.recordId);
  const results: RetrySummaryItem[] = [];

  for (const record of records) {
    const email = String(record.fields['Email'] ?? '').trim().toLowerCase();
    const fullName = String(record.fields['Full Name'] ?? '').trim() || 'friend';
    const practice = String(
      record.fields['Skills'] ?? record.fields['Primary Discipline'] ?? '',
    ).trim();
    const introduction = String(record.fields['Personal Introduction'] ?? '').trim();
    const currentStatus = String(record.fields['Welcome Email Status'] ?? '');
    const existingEmailId = String(record.fields['Resend Email ID'] ?? '').trim();

    if (currentStatus === 'Sent' || existingEmailId) {
      results.push({
        recordId: record.id,
        email,
        outcome: 'skipped_already_sent',
        resendEmailId: existingEmailId || undefined,
      });
      continue;
    }

    if (!email || !EMAIL_REGEX.test(email)) {
      const errMsg = 'Invalid or missing email address on Airtable record.';
      await updatePersonEmailTracking(airtableCfg, record.id, {
        status: 'Failed',
        lastAttemptIso: new Date(nowFn()).toISOString(),
        errorMessage: errMsg,
      });
      results.push({
        recordId: record.id,
        email,
        outcome: 'skipped_invalid_email',
        error: errMsg,
      });
      continue;
    }

    // Check across all records with this email so a retry never sends a duplicate welcome email
    const matchingProfiles = await findPeopleByEmail(airtableCfg, email);
    const alreadyWelcomedElsewhere = matchingProfiles.some(
      (p) =>
        p.id !== record.id &&
        (p.fields['Welcome Email Status'] === 'Sent' ||
          Boolean(p.fields['Resend Email ID'])),
    );
    if (alreadyWelcomedElsewhere) {
      results.push({
        recordId: record.id,
        email,
        outcome: 'skipped_already_sent',
      });
      continue;
    }

    const attemptIso = new Date(nowFn()).toISOString();
    try {
      const { result, content } = await sendWelcomeEmailWithResend(resendCfg, {
        recordId: record.id,
        fullName,
        email,
        practice,
        introduction,
      });

      await updatePersonEmailTracking(airtableCfg, record.id, {
        status: 'Sent',
        sentAtIso: attemptIso,
        lastAttemptIso: attemptIso,
        resendEmailId: result.id,
        errorMessage: '',
      });
      await logEmailActivity(
        airtableCfg,
        record.id,
        `Manual retry: welcome email sent (${content.category}) via Resend (${result.id || 'no-id'}).`,
        attemptIso.slice(0, 10),
      );

      results.push({
        recordId: record.id,
        email,
        outcome: 'sent',
        resendEmailId: result.id,
      });
    } catch (err) {
      const errMsg =
        err instanceof ResendEmailError
          ? `Resend error (${err.status}): ${err.message}`
          : err instanceof Error
            ? err.message
            : String(err);

      await updatePersonEmailTracking(airtableCfg, record.id, {
        status: 'Failed',
        lastAttemptIso: attemptIso,
        errorMessage: errMsg.slice(0, 1000),
      });

      results.push({
        recordId: record.id,
        email,
        outcome: 'failed',
        error: errMsg,
      });
    }
  }

  return results;
}
