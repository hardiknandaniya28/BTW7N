export interface AirtableConfig {
  accessToken: string;
  baseId: string;
  peopleTable: string;
  activitiesTable: string;
  fetchImpl?: typeof fetch;
}

export interface PersonSubmissionPayload {
  fullName: string;
  email: string;
  practice: string;
  introduction: string;
  submissionDate: string;
}

export interface AirtableRecord {
  id: string;
  createdTime?: string;
  fields: Record<string, unknown>;
}

export type WelcomeEmailStatus = 'Pending' | 'Sent' | 'Failed';

export interface EmailTrackingUpdate {
  status: WelcomeEmailStatus;
  lastAttemptIso: string;
  sentAtIso?: string;
  resendEmailId?: string;
  errorMessage?: string;
}

export class AirtableError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'AirtableError';
    this.status = status;
    this.code = code;
  }
}

const AIRTABLE_API_ROOT = 'https://api.airtable.com/v0';

export function isValidAirtableBaseId(baseId: string): boolean {
  return /^app[a-zA-Z0-9]{14,}$/.test(baseId.trim());
}

/**
 * Escapes backslashes and single quotes for Airtable formula string literals.
 */
export function escapeFormulaValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function airtableRequest<T>(
  config: AirtableConfig,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const fetchFn = config.fetchImpl ?? fetch;
  const url = `${AIRTABLE_API_ROOT}/${encodeURIComponent(config.baseId)}/${path}`;

  const response = await fetchFn(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });

  const text = await response.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = { raw: text };
    }
  }

  if (!response.ok) {
    const errObj = parsed.error as { type?: string; message?: string } | undefined;
    const message =
      errObj?.message ||
      (typeof parsed.error === 'string' ? parsed.error : undefined) ||
      `Airtable request failed with status ${response.status}`;
    throw new AirtableError(message, response.status, errObj?.type);
  }

  return parsed as T;
}

export async function findPeopleByEmail(
  config: AirtableConfig,
  email: string,
): Promise<AirtableRecord[]> {
  const safeEmail = escapeFormulaValue(email.trim().toLowerCase());
  const formula = `LOWER(TRIM({Email}))='${safeEmail}'`;
  const params = new URLSearchParams();
  params.set('filterByFormula', formula);
  params.set('maxRecords', '10');
  params.append('fields[]', 'Email');
  params.append('fields[]', 'Welcome Email Status');
  params.append('fields[]', 'Resend Email ID');

  const data = await airtableRequest<{ records?: AirtableRecord[] }>(
    config,
    `${encodeURIComponent(config.peopleTable)}?${params.toString()}`,
    { method: 'GET' },
  );

  return data.records ?? [];
}

export async function createPersonRecord(
  config: AirtableConfig,
  payload: PersonSubmissionPayload,
  existingRecords: AirtableRecord[],
  skipWelcomeEmail: boolean,
): Promise<{ person: AirtableRecord; activityLogged: boolean }> {
  const primaryDiscipline = payload.practice.slice(0, 120);
  const existingMatchCount = existingRecords.length;

  const fields: Record<string, unknown> = {
    'Full Name': payload.fullName,
    Email: payload.email,
    'Primary Discipline': primaryDiscipline,
    Skills: payload.practice,
    'Personal Introduction': payload.introduction,
    'Submission Date': payload.submissionDate,
    'Relationship Status': 'New Submission',
  };

  if (!skipWelcomeEmail) {
    fields['Welcome Email Status'] = 'Pending';
  }

  if (existingMatchCount > 0) {
    const duplicateNote = `[System] Potential duplicate email detected (${existingMatchCount} earlier profile${existingMatchCount > 1 ? 's' : ''} matched ${payload.email} on ${payload.submissionDate}). Created as a separate record so existing notes remain untouched.`;
    fields['Internal Notes'] = skipWelcomeEmail
      ? `${duplicateNote} Welcome email was skipped because a welcome letter was already sent to this email address.`
      : duplicateNote;
  }

  const person = await airtableRequest<AirtableRecord>(
    config,
    encodeURIComponent(config.peopleTable),
    {
      method: 'POST',
      body: JSON.stringify({
        fields,
        typecast: true,
      }),
    },
  );

  let activityLogged = false;
  if (config.activitiesTable) {
    try {
      await airtableRequest<AirtableRecord>(
        config,
        encodeURIComponent(config.activitiesTable),
        {
          method: 'POST',
          body: JSON.stringify({
            fields: {
              'Activity Type':
                existingMatchCount > 0
                  ? 'Duplicate Email Submission'
                  : 'Website Submission',
              'Related Person': [person.id],
              'Activity Description':
                existingMatchCount > 0
                  ? `New Join Us submission from ${payload.fullName} (${payload.email}) — potential duplicate email flagged.`
                  : `New Join Us submission from ${payload.fullName} (${payload.email}).`,
              Date: payload.submissionDate,
              'Created By': 'Website Join Us Form',
            },
            typecast: true,
          }),
        },
      );
      activityLogged = true;
    } catch (err) {
      console.warn('[airtable] Failed to log activity record:', err);
    }
  }

  return { person, activityLogged };
}

export async function updatePersonEmailTracking(
  config: AirtableConfig,
  recordId: string,
  update: EmailTrackingUpdate,
): Promise<void> {
  const fields: Record<string, unknown> = {
    'Welcome Email Status': update.status,
    'Last Email Attempt': update.lastAttemptIso,
    'Email Error': update.errorMessage ?? '',
  };

  if (update.sentAtIso) {
    fields['Welcome Email Sent At'] = update.sentAtIso;
  }
  if (update.resendEmailId) {
    fields['Resend Email ID'] = update.resendEmailId;
  }

  await airtableRequest<AirtableRecord>(
    config,
    `${encodeURIComponent(config.peopleTable)}/${encodeURIComponent(recordId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        fields,
        typecast: true,
      }),
    },
  );
}

export async function logEmailActivity(
  config: AirtableConfig,
  personId: string,
  description: string,
  dateIso: string,
): Promise<void> {
  if (!config.activitiesTable) return;
  try {
    await airtableRequest<AirtableRecord>(
      config,
      encodeURIComponent(config.activitiesTable),
      {
        method: 'POST',
        body: JSON.stringify({
          fields: {
            'Activity Type': 'Outreach',
            'Related Person': [personId],
            'Activity Description': description,
            Date: dateIso,
            'Created By': 'Welcome Email System',
          },
          typecast: true,
        }),
      },
    );
  } catch (err) {
    console.warn('[airtable] Failed to log welcome email activity:', err);
  }
}

export async function findPeopleNeedingEmailRetry(
  config: AirtableConfig,
  specificRecordId?: string,
): Promise<AirtableRecord[]> {
  if (specificRecordId) {
    const rec = await airtableRequest<AirtableRecord>(
      config,
      `${encodeURIComponent(config.peopleTable)}/${encodeURIComponent(specificRecordId)}`,
      { method: 'GET' },
    );
    return [rec];
  }

  const params = new URLSearchParams({
    filterByFormula: `{Welcome Email Status}='Failed'`,
    maxRecords: '50',
  });

  const data = await airtableRequest<{ records?: AirtableRecord[] }>(
    config,
    `${encodeURIComponent(config.peopleTable)}?${params.toString()}`,
    { method: 'GET' },
  );

  return data.records ?? [];
}
