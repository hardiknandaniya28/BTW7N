export type DisciplineCategory =
  | 'artist'
  | 'technologist'
  | 'researcher'
  | 'athlete'
  | 'open';

export interface WelcomeEmailRecipient {
  recordId: string;
  fullName: string;
  email: string;
  practice: string;
  introduction?: string;
}

export interface ResendEmailConfig {
  apiKey: string;
  from: string;
  replyTo?: string;
  websiteUrl?: string;
  devTestAccountEmail?: string;
  fetchImpl?: typeof fetch;
}

export interface WelcomeEmailContent {
  category: DisciplineCategory;
  subject: string;
  html: string;
  text: string;
}

export interface ResendSendResult {
  id: string;
}

export class ResendEmailError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ResendEmailError';
    this.status = status;
  }
}

const RESEND_API_URL = 'https://api.resend.com/emails';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractFirstName(fullName: string): string {
  const cleaned = fullName.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'friend';
  return cleaned.split(' ')[0];
}

function sanitizePracticePhrase(practice: string): string {
  return practice
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.]+$/, '')
    .slice(0, 140);
}

/**
 * Classifies the visitor's submitted discipline/practice into broad creative territory
 * without making assumptions about seniority, identity, or achievements.
 */
export function classifyDiscipline(
  practice: string,
  introduction = '',
): DisciplineCategory {
  const combined = `${practice} ${introduction}`.toLowerCase();

  if (
    /\b(sport|sports|athlete|athletic|run|runner|running|climb|climbing|swim|coach|coaching|training|performance|movement|dance|dancer|choreograph\w*|physical|kinesiolog\w*|martial)\b/.test(
      combined,
    )
  ) {
    return 'athlete';
  }

  if (
    /\b(research\w*|scien\w*|physic\w*|biolog\w*|neuro\w*|psycholog\w*|philosoph\w*|scholar\w*|academic|study|studying|theor\w*|anthropolog\w*|sociolog\w*|math\w*)\b/.test(
      combined,
    )
  ) {
    return 'researcher';
  }

  if (
    /\b(tech\w*|software|code|coding|program\w*|develop\w*|engineer\w*|ai|machine learning|ml|data|hardware|robotic\w*|comput\w*|system\w*|cyber|creative tech\w*|interactive)\b/.test(
      combined,
    )
  ) {
    return 'technologist';
  }

  if (
    /\b(art|artist\w*|paint\w*|sculpt\w*|design\w*|film\w*|cinema|photo\w*|music\w*|sound|compos\w*|writ\w*|poet\w*|architect\w*|illustrat\w*|visual|maker|craft\w*)\b/.test(
      combined,
    )
  ) {
    return 'artist';
  }

  return 'open';
}

function buildPersonalisedParagraph(
  category: DisciplineCategory,
  practicePhrase: string,
): string {
  const practiceRef = practicePhrase
    ? `you shared that your work moves around ${practicePhrase}. `
    : '';

  switch (category) {
    case 'artist':
      return `${practiceRef}we pay close attention to people who think through form, image, sound, or language — especially where a creative practice resists sitting inside a single medium.`;
    case 'technologist':
      return `${practiceRef}we are drawn to technologists and builders who treat tools as open questions — curious about what emerges when technical systems meet human expression.`;
    case 'researcher':
      return `${practiceRef}we believe inquiry belongs outside isolated rooms, and that patient research opens unexpected territory when it collides with other ways of making.`;
    case 'athlete':
      return `${practiceRef}human capability is not a fixed thing — movement, discipline, and physical intelligence carry questions that most creative rooms rarely think to ask.`;
    case 'open':
    default:
      return `${practiceRef}we do not look for neat categories or familiar titles — some of the most interesting possibilities begin when an unfamiliar perspective enters the room.`;
  }
}

export function buildWelcomeEmailContent(
  recipient: WelcomeEmailRecipient,
  options: { replyTo?: string; websiteUrl?: string } = {},
): WelcomeEmailContent {
  const firstName = extractFirstName(recipient.fullName);
  const practicePhrase = sanitizePracticePhrase(recipient.practice);
  const category = classifyDiscipline(
    recipient.practice,
    recipient.introduction ?? '',
  );

  const greeting = `hello ${firstName.toLowerCase()},`;
  const mainThankYou =
    'thank you for reaching out and sharing a glimpse of how you think and work.';
  const personalisedParagraph = buildPersonalisedParagraph(
    category,
    practicePhrase.toLowerCase(),
  );
  const philosophyParagraph =
    'btw7n is an open environment for exploring what happens between disciplines — where different forms of intelligence, craft, and human curiosity can meet without predetermined edges.';
  const closingParagraph =
    'every note is read personally. when there is a moment to continue the conversation, we will write back.';

  const safeWebsiteUrl =
    options.websiteUrl && /^https?:\/\//i.test(options.websiteUrl.trim())
      ? options.websiteUrl.trim()
      : '';
  const safeReplyTo = options.replyTo?.trim() || '';

  const subject = `${firstName.toLowerCase()}, thank you for reaching out — btw7n`;

  const contactLinesHtml: string[] = [];
  if (safeWebsiteUrl) {
    const cleanDisplayUrl = safeWebsiteUrl.replace(/^https?:\/\//i, '').replace(/\/$/, '');
    contactLinesHtml.push(
      `<a href="${escapeHtml(safeWebsiteUrl)}" style="color:#686868;text-decoration:none;border-bottom:1px solid #d4d4d4;">${escapeHtml(cleanDisplayUrl)}</a>`,
    );
  }
  if (safeReplyTo) {
    contactLinesHtml.push(
      `<a href="mailto:${escapeHtml(safeReplyTo)}" style="color:#8e8e8e;text-decoration:none;">${escapeHtml(safeReplyTo)}</a>`,
    );
  }

  const footerBlockHtml =
    contactLinesHtml.length > 0
      ? `<tr>
          <td style="padding-top:32px;border-top:1px solid #ececec;font-size:12px;line-height:1.7;letter-spacing:-0.01em;color:#8e8e8e;">
            ${contactLinesHtml.join(' &nbsp;·&nbsp; ')}
          </td>
        </tr>`
      : '';

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#ffffff;color:#0a0a0a;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#ffffff;">
      <tr>
        <td align="center" style="padding:48px 20px 56px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;text-align:left;">
            <tr>
              <td style="padding-bottom:44px;">
                <span style="display:block;font-size:13px;letter-spacing:-0.02em;color:#0a0a0a;opacity:0.78;">btw7n</span>
                <span style="display:block;margin-top:3px;font-size:11px;letter-spacing:-0.01em;color:#8e8e8e;">note received</span>
              </td>
            </tr>
            <tr>
              <td style="padding-bottom:22px;font-size:20px;line-height:1.25;letter-spacing:-0.03em;font-weight:400;color:#0a0a0a;">
                ${escapeHtml(greeting)}
              </td>
            </tr>
            <tr>
              <td style="padding-bottom:18px;font-size:15px;line-height:1.65;letter-spacing:-0.015em;color:#0a0a0a;">
                ${escapeHtml(mainThankYou)}
              </td>
            </tr>
            <tr>
              <td style="padding-bottom:18px;font-size:15px;line-height:1.65;letter-spacing:-0.015em;color:#3a3a3a;">
                ${escapeHtml(personalisedParagraph)}
              </td>
            </tr>
            <tr>
              <td style="padding-bottom:18px;font-size:15px;line-height:1.65;letter-spacing:-0.015em;color:#686868;">
                ${escapeHtml(philosophyParagraph)}
              </td>
            </tr>
            <tr>
              <td style="padding-bottom:36px;font-size:15px;line-height:1.65;letter-spacing:-0.015em;color:#0a0a0a;">
                ${escapeHtml(closingParagraph)}
              </td>
            </tr>
            <tr>
              <td style="padding-bottom:36px;font-size:14px;line-height:1.5;letter-spacing:-0.02em;color:#0a0a0a;">
                — btw7n
              </td>
            </tr>
            ${footerBlockHtml}
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const textLines = [
    'btw7n — note received',
    '',
    greeting,
    '',
    mainThankYou,
    '',
    personalisedParagraph,
    '',
    philosophyParagraph,
    '',
    closingParagraph,
    '',
    '— btw7n',
  ];

  if (safeWebsiteUrl || safeReplyTo) {
    textLines.push('', '---');
    if (safeWebsiteUrl) textLines.push(safeWebsiteUrl);
    if (safeReplyTo) textLines.push(`reply: ${safeReplyTo}`);
  }

  return {
    category,
    subject,
    html,
    text: textLines.join('\n'),
  };
}

export async function sendWelcomeEmailWithResend(
  config: ResendEmailConfig,
  recipient: WelcomeEmailRecipient,
): Promise<{
  result: ResendSendResult;
  content: WelcomeEmailContent;
  deliveredTo: string;
  usedDevTestRedirect: boolean;
}> {
  const fetchFn = config.fetchImpl ?? fetch;
  const applicantEmail = recipient.email.trim().toLowerCase();
  if (!applicantEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(applicantEmail)) {
    throw new ResendEmailError('Invalid applicant email address.', 400);
  }

  const content = buildWelcomeEmailContent(recipient, {
    replyTo: config.replyTo,
    websiteUrl: config.websiteUrl,
  });

  const devTarget = config.devTestAccountEmail?.trim().toLowerCase() || '';
  const usedDevTestRedirect = Boolean(devTarget && devTarget !== applicantEmail);
  const deliveredTo = devTarget || applicantEmail;

  const subject = usedDevTestRedirect
    ? `[DEV TEST MODE — for ${applicantEmail}] ${content.subject}`
    : content.subject;

  const devBannerHtml = usedDevTestRedirect
    ? `<div style="margin-bottom:24px;padding:12px 14px;border:1px solid #d4d4d4;font-size:12px;line-height:1.5;color:#525252;"><strong>DEV TEST MODE:</strong> Routed to ${escapeHtml(deliveredTo)} because sending domain is unverified. Stored applicant email in Airtable: ${escapeHtml(applicantEmail)}.</div>`
    : '';

  const html = usedDevTestRedirect
    ? content.html.replace(
        '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;text-align:left;">',
        `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;text-align:left;"><tr><td>${devBannerHtml}</td></tr>`,
      )
    : content.html;

  const text = usedDevTestRedirect
    ? `[DEV TEST MODE: routed to ${deliveredTo} because sending domain is unverified. Stored applicant email in Airtable: ${applicantEmail}]\n\n${content.text}`
    : content.text;

  const payload: Record<string, unknown> = {
    from: config.from,
    to: [deliveredTo],
    subject,
    html,
    text,
  };

  if (config.replyTo) {
    payload.reply_to = config.replyTo;
  }

  const idempotencySuffix = usedDevTestRedirect ? '-devtest' : '';
  const response = await fetchFn(RESEND_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': `welcome-${recipient.recordId}${idempotencySuffix}`,
    },
    body: JSON.stringify(payload),
  });

  const rawText = await response.text();
  let parsed: Record<string, unknown> = {};
  if (rawText) {
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = { message: rawText };
    }
  }

  if (!response.ok) {
    const message =
      (typeof parsed.message === 'string' && parsed.message) ||
      (typeof parsed.error === 'string' && parsed.error) ||
      `Resend request failed with status ${response.status}`;
    throw new ResendEmailError(message, response.status);
  }

  const emailId = typeof parsed.id === 'string' ? parsed.id : '';
  return {
    result: { id: emailId },
    content: { ...content, subject, html, text },
    deliveredTo,
    usedDevTestRedirect,
  };
}
