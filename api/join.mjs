// Generated from server/vercelJoin.ts via "npm run build:api" — do not edit directly.

// server/airtableClient.ts
var AirtableError = class extends Error {
  status;
  code;
  constructor(message, status, code) {
    super(message);
    this.name = "AirtableError";
    this.status = status;
    this.code = code;
  }
};
var AIRTABLE_API_ROOT = "https://api.airtable.com/v0";
function isValidAirtableBaseId(baseId) {
  return /^app[a-zA-Z0-9]{14,}$/.test(baseId.trim());
}
function escapeFormulaValue(value) {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}
async function airtableRequest(config, path, init = {}) {
  const fetchFn = config.fetchImpl ?? fetch;
  const url = `${AIRTABLE_API_ROOT}/${encodeURIComponent(config.baseId)}/${path}`;
  const response = await fetchFn(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      "Content-Type": "application/json",
      ...init.headers ?? {}
    }
  });
  const text = await response.text();
  let parsed = {};
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { raw: text };
    }
  }
  if (!response.ok) {
    const errObj = parsed.error;
    const message = errObj?.message || (typeof parsed.error === "string" ? parsed.error : void 0) || `Airtable request failed with status ${response.status}`;
    throw new AirtableError(message, response.status, errObj?.type);
  }
  return parsed;
}
async function findPeopleByEmail(config, email) {
  const safeEmail = escapeFormulaValue(email.trim().toLowerCase());
  const formula = `LOWER(TRIM({Email}))='${safeEmail}'`;
  const params = new URLSearchParams();
  params.set("filterByFormula", formula);
  params.set("maxRecords", "10");
  params.append("fields[]", "Email");
  params.append("fields[]", "Welcome Email Status");
  params.append("fields[]", "Resend Email ID");
  const data = await airtableRequest(
    config,
    `${encodeURIComponent(config.peopleTable)}?${params.toString()}`,
    { method: "GET" }
  );
  return data.records ?? [];
}
async function createPersonRecord(config, payload, existingRecords, skipWelcomeEmail) {
  const primaryDiscipline = payload.practice.slice(0, 120);
  const existingMatchCount = existingRecords.length;
  const fields = {
    "Full Name": payload.fullName,
    Email: payload.email,
    "Primary Discipline": primaryDiscipline,
    Skills: payload.practice,
    "Personal Introduction": payload.introduction,
    "Submission Date": payload.submissionDate,
    "Relationship Status": "New Submission"
  };
  if (!skipWelcomeEmail) {
    fields["Welcome Email Status"] = "Pending";
  }
  if (existingMatchCount > 0) {
    const duplicateNote = `[System] Potential duplicate email detected (${existingMatchCount} earlier profile${existingMatchCount > 1 ? "s" : ""} matched ${payload.email} on ${payload.submissionDate}). Created as a separate record so existing notes remain untouched.`;
    fields["Internal Notes"] = skipWelcomeEmail ? `${duplicateNote} Welcome email was skipped because a welcome letter was already sent to this email address.` : duplicateNote;
  }
  const person = await airtableRequest(
    config,
    encodeURIComponent(config.peopleTable),
    {
      method: "POST",
      body: JSON.stringify({
        fields,
        typecast: true
      })
    }
  );
  let activityLogged = false;
  if (config.activitiesTable) {
    try {
      await airtableRequest(
        config,
        encodeURIComponent(config.activitiesTable),
        {
          method: "POST",
          body: JSON.stringify({
            fields: {
              "Activity Type": existingMatchCount > 0 ? "Duplicate Email Submission" : "Website Submission",
              "Related Person": [person.id],
              "Activity Description": existingMatchCount > 0 ? `New Join Us submission from ${payload.fullName} (${payload.email}) \u2014 potential duplicate email flagged.` : `New Join Us submission from ${payload.fullName} (${payload.email}).`,
              Date: payload.submissionDate,
              "Created By": "Website Join Us Form"
            },
            typecast: true
          })
        }
      );
      activityLogged = true;
    } catch (err) {
      console.warn("[airtable] Failed to log activity record:", err);
    }
  }
  return { person, activityLogged };
}
async function updatePersonEmailTracking(config, recordId, update) {
  const fields = {
    "Welcome Email Status": update.status,
    "Last Email Attempt": update.lastAttemptIso,
    "Email Error": update.errorMessage ?? ""
  };
  if (update.sentAtIso) {
    fields["Welcome Email Sent At"] = update.sentAtIso;
  }
  if (update.resendEmailId) {
    fields["Resend Email ID"] = update.resendEmailId;
  }
  await airtableRequest(
    config,
    `${encodeURIComponent(config.peopleTable)}/${encodeURIComponent(recordId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({
        fields,
        typecast: true
      })
    }
  );
}
async function logEmailActivity(config, personId, description, dateIso) {
  if (!config.activitiesTable) return;
  try {
    await airtableRequest(
      config,
      encodeURIComponent(config.activitiesTable),
      {
        method: "POST",
        body: JSON.stringify({
          fields: {
            "Activity Type": "Outreach",
            "Related Person": [personId],
            "Activity Description": description,
            Date: dateIso,
            "Created By": "Welcome Email System"
          },
          typecast: true
        })
      }
    );
  } catch (err) {
    console.warn("[airtable] Failed to log welcome email activity:", err);
  }
}

// server/welcomeEmail.ts
var ResendEmailError = class extends Error {
  status;
  constructor(message, status) {
    super(message);
    this.name = "ResendEmailError";
    this.status = status;
  }
};
var RESEND_API_URL = "https://api.resend.com/emails";
function escapeHtml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function extractFirstName(fullName) {
  const cleaned = fullName.trim().replace(/\s+/g, " ");
  if (!cleaned) return "friend";
  return cleaned.split(" ")[0];
}
function sanitizePracticePhrase(practice) {
  return practice.trim().replace(/\s+/g, " ").replace(/[.]+$/, "").slice(0, 140);
}
function classifyDiscipline(practice, introduction = "") {
  const combined = `${practice} ${introduction}`.toLowerCase();
  if (/\b(sport|sports|athlete|athletic|run|runner|running|climb|climbing|swim|coach|coaching|training|performance|movement|dance|dancer|choreograph\w*|physical|kinesiolog\w*|martial)\b/.test(
    combined
  )) {
    return "athlete";
  }
  if (/\b(research\w*|scien\w*|physic\w*|biolog\w*|neuro\w*|psycholog\w*|philosoph\w*|scholar\w*|academic|study|studying|theor\w*|anthropolog\w*|sociolog\w*|math\w*)\b/.test(
    combined
  )) {
    return "researcher";
  }
  if (/\b(tech\w*|software|code|coding|program\w*|develop\w*|engineer\w*|ai|machine learning|ml|data|hardware|robotic\w*|comput\w*|system\w*|cyber|creative tech\w*|interactive)\b/.test(
    combined
  )) {
    return "technologist";
  }
  if (/\b(art|artist\w*|paint\w*|sculpt\w*|design\w*|film\w*|cinema|photo\w*|music\w*|sound|compos\w*|writ\w*|poet\w*|architect\w*|illustrat\w*|visual|maker|craft\w*)\b/.test(
    combined
  )) {
    return "artist";
  }
  return "open";
}
function buildPersonalisedParagraph(category, practicePhrase) {
  const practiceRef = practicePhrase ? `you shared that your work moves around ${practicePhrase}. ` : "";
  switch (category) {
    case "artist":
      return `${practiceRef}we pay close attention to people who think through form, image, sound, or language \u2014 especially where a creative practice resists sitting inside a single medium.`;
    case "technologist":
      return `${practiceRef}we are drawn to technologists and builders who treat tools as open questions \u2014 curious about what emerges when technical systems meet human expression.`;
    case "researcher":
      return `${practiceRef}we believe inquiry belongs outside isolated rooms, and that patient research opens unexpected territory when it collides with other ways of making.`;
    case "athlete":
      return `${practiceRef}human capability is not a fixed thing \u2014 movement, discipline, and physical intelligence carry questions that most creative rooms rarely think to ask.`;
    case "open":
    default:
      return `${practiceRef}we do not look for neat categories or familiar titles \u2014 some of the most interesting possibilities begin when an unfamiliar perspective enters the room.`;
  }
}
function buildWelcomeEmailContent(recipient, options = {}) {
  const firstName = extractFirstName(recipient.fullName);
  const practicePhrase = sanitizePracticePhrase(recipient.practice);
  const category = classifyDiscipline(
    recipient.practice,
    recipient.introduction ?? ""
  );
  const greeting = `hello ${firstName.toLowerCase()},`;
  const mainThankYou = "thank you for reaching out and sharing a glimpse of how you think and work.";
  const personalisedParagraph = buildPersonalisedParagraph(
    category,
    practicePhrase.toLowerCase()
  );
  const philosophyParagraph = "btw7n is an open environment for exploring what happens between disciplines \u2014 where different forms of intelligence, craft, and human curiosity can meet without predetermined edges.";
  const closingParagraph = "every note is read personally. when there is a moment to continue the conversation, we will write back.";
  const safeWebsiteUrl = options.websiteUrl && /^https?:\/\//i.test(options.websiteUrl.trim()) ? options.websiteUrl.trim() : "";
  const safeReplyTo = options.replyTo?.trim() || "";
  const subject = `${firstName.toLowerCase()}, thank you for reaching out \u2014 btw7n`;
  const contactLinesHtml = [];
  if (safeWebsiteUrl) {
    const cleanDisplayUrl = safeWebsiteUrl.replace(/^https?:\/\//i, "").replace(/\/$/, "");
    contactLinesHtml.push(
      `<a href="${escapeHtml(safeWebsiteUrl)}" style="color:#686868;text-decoration:none;border-bottom:1px solid #d4d4d4;">${escapeHtml(cleanDisplayUrl)}</a>`
    );
  }
  if (safeReplyTo) {
    contactLinesHtml.push(
      `<a href="mailto:${escapeHtml(safeReplyTo)}" style="color:#8e8e8e;text-decoration:none;">${escapeHtml(safeReplyTo)}</a>`
    );
  }
  const footerBlockHtml = contactLinesHtml.length > 0 ? `<tr>
          <td style="padding-top:32px;border-top:1px solid #ececec;font-size:12px;line-height:1.7;letter-spacing:-0.01em;color:#8e8e8e;">
            ${contactLinesHtml.join(" &nbsp;\xB7&nbsp; ")}
          </td>
        </tr>` : "";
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
                \u2014 btw7n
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
    "btw7n \u2014 note received",
    "",
    greeting,
    "",
    mainThankYou,
    "",
    personalisedParagraph,
    "",
    philosophyParagraph,
    "",
    closingParagraph,
    "",
    "\u2014 btw7n"
  ];
  if (safeWebsiteUrl || safeReplyTo) {
    textLines.push("", "---");
    if (safeWebsiteUrl) textLines.push(safeWebsiteUrl);
    if (safeReplyTo) textLines.push(`reply: ${safeReplyTo}`);
  }
  return {
    category,
    subject,
    html,
    text: textLines.join("\n")
  };
}
async function sendWelcomeEmailWithResend(config, recipient) {
  const fetchFn = config.fetchImpl ?? fetch;
  const applicantEmail = recipient.email.trim().toLowerCase();
  if (!applicantEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(applicantEmail)) {
    throw new ResendEmailError("Invalid applicant email address.", 400);
  }
  const content = buildWelcomeEmailContent(recipient, {
    replyTo: config.replyTo,
    websiteUrl: config.websiteUrl
  });
  const devTarget = config.devTestAccountEmail?.trim().toLowerCase() || "";
  const usedDevTestRedirect = Boolean(devTarget && devTarget !== applicantEmail);
  const deliveredTo = devTarget || applicantEmail;
  const subject = usedDevTestRedirect ? `[DEV TEST MODE \u2014 for ${applicantEmail}] ${content.subject}` : content.subject;
  const devBannerHtml = usedDevTestRedirect ? `<div style="margin-bottom:24px;padding:12px 14px;border:1px solid #d4d4d4;font-size:12px;line-height:1.5;color:#525252;"><strong>DEV TEST MODE:</strong> Routed to ${escapeHtml(deliveredTo)} because sending domain is unverified. Stored applicant email in Airtable: ${escapeHtml(applicantEmail)}.</div>` : "";
  const html = usedDevTestRedirect ? content.html.replace(
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;text-align:left;">',
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;text-align:left;"><tr><td>${devBannerHtml}</td></tr>`
  ) : content.html;
  const text = usedDevTestRedirect ? `[DEV TEST MODE: routed to ${deliveredTo} because sending domain is unverified. Stored applicant email in Airtable: ${applicantEmail}]

${content.text}` : content.text;
  const payload = {
    from: config.from,
    to: [deliveredTo],
    subject,
    html,
    text
  };
  if (config.replyTo) {
    payload.reply_to = config.replyTo;
  }
  const idempotencySuffix = usedDevTestRedirect ? "-devtest" : "";
  const response = await fetchFn(RESEND_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `welcome-${recipient.recordId}${idempotencySuffix}`
    },
    body: JSON.stringify(payload)
  });
  const rawText = await response.text();
  let parsed = {};
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { message: rawText };
    }
  }
  if (!response.ok) {
    const message = typeof parsed.message === "string" && parsed.message || typeof parsed.error === "string" && parsed.error || `Resend request failed with status ${response.status}`;
    throw new ResendEmailError(message, response.status);
  }
  const emailId = typeof parsed.id === "string" ? parsed.id : "";
  return {
    result: { id: emailId },
    content: { ...content, subject, html, text },
    deliveredTo,
    usedDevTestRedirect
  };
}

// server/joinHandler.ts
var RateLimiter = class {
  buckets = /* @__PURE__ */ new Map();
  maxRequests;
  windowMs;
  constructor(maxRequests = 5, windowMs = 15 * 60 * 1e3) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }
  check(key, nowMs = Date.now()) {
    const cutoff = nowMs - this.windowMs;
    const existing = this.buckets.get(key);
    const recent = existing ? existing.timestamps.filter((t) => t > cutoff) : [];
    if (recent.length >= this.maxRequests) {
      const oldest = recent[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1e3));
      this.buckets.set(key, { timestamps: recent });
      return { allowed: false, retryAfterSec };
    }
    recent.push(nowMs);
    this.buckets.set(key, { timestamps: recent });
    return { allowed: true, retryAfterSec: 0 };
  }
};
var defaultRateLimiter = new RateLimiter();
var MAX_BODY_BYTES = 16 * 1024;
var EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function sanitizeText(value, maxLength) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, maxLength);
}
function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return forwarded[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}
function sendJson(res, statusCode, body, extraHeaders = {}) {
  const payload = JSON.stringify(body);
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [key, value] of Object.entries(extraHeaders)) {
    res.setHeader(key, value);
  }
  res.end(payload);
}
async function readJsonBody(req) {
  const existingBody = req.body;
  if (Buffer.isBuffer(existingBody)) {
    const raw = existingBody.toString("utf8").trim();
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw Object.assign(new Error("Invalid JSON object"), { statusCode: 400 });
    }
    return parsed;
  }
  if (existingBody && typeof existingBody === "object" && !Array.isArray(existingBody)) {
    return existingBody;
  }
  if (Array.isArray(existingBody)) {
    throw Object.assign(new Error("Invalid JSON object"), { statusCode: 400 });
  }
  if (typeof existingBody === "string") {
    const trimmed = existingBody.trim();
    if (!trimmed) return {};
    const parsed = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw Object.assign(new Error("Invalid JSON object"), { statusCode: 400 });
    }
    return parsed;
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    req.on("data", (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("Payload too large"), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          reject(Object.assign(new Error("Invalid JSON object"), { statusCode: 400 }));
          return;
        }
        resolve(parsed);
      } catch {
        reject(Object.assign(new Error("Malformed JSON payload"), { statusCode: 400 }));
      }
    });
    req.on("error", (err) => reject(err));
  });
}
async function handleJoinRequest(req, res, deps = {}) {
  if (req.method !== "POST") {
    sendJson(
      res,
      405,
      { ok: false, error: "method not allowed." },
      { Allow: "POST" }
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
        error: "too many notes sent recently. please wait a few minutes before trying again."
      },
      { "Retry-After": String(rateCheck.retryAfterSec) }
    );
    return;
  }
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    const statusCode = typeof err === "object" && err !== null && "statusCode" in err ? Number(err.statusCode) : 400;
    sendJson(res, statusCode, {
      ok: false,
      error: statusCode === 413 ? "your note is too long. please keep it concise." : "invalid submission format."
    });
    return;
  }
  const honeypot = sanitizeText(body.company, 100);
  if (honeypot.length > 0) {
    sendJson(res, 400, { ok: false, error: "submission could not be accepted." });
    return;
  }
  const fullName = sanitizeText(body.name, 120);
  const email = sanitizeText(body.email, 254).toLowerCase();
  const practice = sanitizeText(body.practice, 500);
  const introduction = sanitizeText(body.explore, 2e3);
  const consent = body.consent === true;
  if (!fullName) {
    sendJson(res, 400, { ok: false, error: "please share your name." });
    return;
  }
  if (!email || !EMAIL_REGEX.test(email)) {
    sendJson(res, 400, { ok: false, error: "a valid email address helps us reply." });
    return;
  }
  if (!practice) {
    sendJson(res, 400, {
      ok: false,
      error: "share briefly what you do, know, make, or study."
    });
    return;
  }
  if (!introduction) {
    sendJson(res, 400, {
      ok: false,
      error: "tell us what you want to explore or why you want to connect."
    });
    return;
  }
  if (!consent) {
    sendJson(res, 400, {
      ok: false,
      error: "please confirm that we may store your note privately to reply."
    });
    return;
  }
  const env = deps.env ?? process.env;
  const accessToken = (env.AIRTABLE_ACCESS_TOKEN ?? "").trim();
  const baseId = (env.AIRTABLE_BASE_ID ?? "").trim();
  const peopleTable = (env.AIRTABLE_PEOPLE_TABLE ?? "PEOPLE").trim() || "PEOPLE";
  const activitiesTable = (env.AIRTABLE_ACTIVITIES_TABLE ?? "ACTIVITIES").trim() || "ACTIVITIES";
  if (!accessToken || !isValidAirtableBaseId(baseId)) {
    console.error(
      "[join-api] Missing or invalid Airtable configuration. Expected valid AIRTABLE_ACCESS_TOKEN and AIRTABLE_BASE_ID (app...)."
    );
    sendJson(res, 503, {
      ok: false,
      error: "the studio workspace connection is not fully configured yet. your note has not been lost \u2014 please try again shortly or write directly."
    });
    return;
  }
  const config = {
    accessToken,
    baseId,
    peopleTable,
    activitiesTable,
    fetchImpl: deps.fetchImpl
  };
  let createdPersonId = "";
  let duplicateDetected = false;
  let alreadyWelcomed = false;
  let activityLogged = false;
  const attemptTimestamp = new Date(nowFn()).toISOString();
  const submissionDate = attemptTimestamp.slice(0, 10);
  try {
    const existing = await findPeopleByEmail(config, email);
    duplicateDetected = existing.length > 0;
    alreadyWelcomed = existing.some(
      (rec) => rec.fields["Welcome Email Status"] === "Sent" || Boolean(rec.fields["Resend Email ID"])
    );
    const created = await createPersonRecord(
      config,
      {
        fullName,
        email,
        practice,
        introduction,
        submissionDate
      },
      existing,
      alreadyWelcomed
    );
    createdPersonId = created.person.id;
    activityLogged = created.activityLogged;
  } catch (err) {
    const message = err instanceof AirtableError ? `Airtable error (${err.status}): ${err.message}` : String(err);
    console.error("[join-api] Submission failed:", message);
    sendJson(res, 502, {
      ok: false,
      error: "could not save your note right now. your text is still here \u2014 please try again in a moment."
    });
    return;
  }
  let welcomeEmailStatus = "Failed";
  if (alreadyWelcomed) {
    welcomeEmailStatus = "SkippedDuplicate";
  } else {
    const resendApiKey = (env.RESEND_API_KEY ?? "").trim();
    const emailFrom = (env.EMAIL_FROM ?? "").trim();
    const emailReplyTo = (env.EMAIL_REPLY_TO ?? "").trim() || void 0;
    const websiteUrl = (env.STUDIO_WEBSITE_URL ?? "").trim() || void 0;
    const isProduction = (env.NODE_ENV ?? "").trim().toLowerCase() === "production";
    const devTestModeEnabled = !isProduction && (env.RESEND_DEV_TEST_MODE ?? "").trim().toLowerCase() === "true";
    const devTestAccountEmail = devTestModeEnabled ? (env.RESEND_TEST_ACCOUNT_EMAIL ?? "").trim().toLowerCase() : "";
    const validDevTestTarget = devTestAccountEmail && EMAIL_REGEX.test(devTestAccountEmail) ? devTestAccountEmail : void 0;
    if (!resendApiKey || !emailFrom) {
      const configMsg = "Welcome email skipped: RESEND_API_KEY or EMAIL_FROM is not configured.";
      console.warn("[join-api]", configMsg);
      try {
        await updatePersonEmailTracking(config, createdPersonId, {
          status: "Failed",
          lastAttemptIso: attemptTimestamp,
          errorMessage: configMsg
        });
      } catch (trackErr) {
        console.warn("[join-api] Failed to update email error tracking:", trackErr);
      }
    } else if (devTestModeEnabled && !validDevTestTarget) {
      const missingTestEmailMsg = "RESEND_DEV_TEST_MODE is enabled, but RESEND_TEST_ACCOUNT_EMAIL is missing or invalid.";
      console.warn("[join-api]", missingTestEmailMsg);
      try {
        await updatePersonEmailTracking(config, createdPersonId, {
          status: "Failed",
          lastAttemptIso: attemptTimestamp,
          errorMessage: missingTestEmailMsg
        });
      } catch (trackErr) {
        console.warn("[join-api] Failed to update email error tracking:", trackErr);
      }
    } else {
      try {
        const { result, content, deliveredTo, usedDevTestRedirect } = await sendWelcomeEmailWithResend(
          {
            apiKey: resendApiKey,
            from: emailFrom,
            replyTo: emailReplyTo,
            websiteUrl,
            devTestAccountEmail: validDevTestTarget,
            fetchImpl: deps.fetchImpl
          },
          {
            recordId: createdPersonId,
            fullName,
            email,
            practice,
            introduction
          }
        );
        const sentAtIso = new Date(nowFn()).toISOString();
        if (usedDevTestRedirect) {
          welcomeEmailStatus = "Pending";
          try {
            await updatePersonEmailTracking(config, createdPersonId, {
              status: "Pending",
              lastAttemptIso: sentAtIso,
              resendEmailId: result.id,
              errorMessage: `[DEV TEST MODE] Preview routed to ${deliveredTo} while domain is unverified. Real applicant (${email}) has not been emailed yet.`
            });
            await logEmailActivity(
              config,
              createdPersonId,
              `[DEV TEST MODE] Welcome email preview (${content.category}) routed to ${deliveredTo}; applicant email (${email}) preserved.`,
              sentAtIso.slice(0, 10)
            );
          } catch (trackErr) {
            console.warn("[join-api] Dev preview sent, but failed to log status in Airtable:", trackErr);
          }
        } else {
          welcomeEmailStatus = "Sent";
          try {
            await updatePersonEmailTracking(config, createdPersonId, {
              status: "Sent",
              sentAtIso,
              lastAttemptIso: sentAtIso,
              resendEmailId: result.id,
              errorMessage: ""
            });
            await logEmailActivity(
              config,
              createdPersonId,
              `Personalized welcome email sent to ${deliveredTo} (${content.category}) via Resend (${result.id || "no-id"}).`,
              sentAtIso.slice(0, 10)
            );
          } catch (trackErr) {
            console.warn("[join-api] Email sent, but failed to log status in Airtable:", trackErr);
          }
        }
      } catch (err) {
        const rawError = err instanceof ResendEmailError ? `Resend error (${err.status}): ${err.message}` : err instanceof Error ? err.message : String(err);
        const isDomainRestriction = err instanceof ResendEmailError && err.status === 403;
        const errorMessage = isDomainRestriction ? `${rawError} \u2014 Verify a custom sending domain in Resend to deliver directly to ${email}, or enable RESEND_DEV_TEST_MODE locally.` : rawError;
        console.error("[join-api] Welcome email delivery failed:", errorMessage);
        welcomeEmailStatus = "Failed";
        const failIso = new Date(nowFn()).toISOString();
        try {
          await updatePersonEmailTracking(config, createdPersonId, {
            status: "Failed",
            lastAttemptIso: failIso,
            errorMessage: errorMessage.slice(0, 1e3)
          });
          if (isDomainRestriction) {
            await logEmailActivity(
              config,
              createdPersonId,
              `Welcome email to ${email} rejected by Resend (403 domain restriction). Airtable profile preserved for retry.`,
              failIso.slice(0, 10)
            );
          }
        } catch (trackErr) {
          console.warn("[join-api] Failed to record email error in Airtable:", trackErr);
        }
      }
    }
  }
  sendJson(res, 201, {
    ok: true,
    id: createdPersonId,
    duplicateDetected,
    activityLogged,
    welcomeEmailStatus
  });
}

// server/vercelJoin.ts
async function handler(req, res) {
  try {
    await handleJoinRequest(req, res);
  } catch (err) {
    console.error("[join-api] Unhandled server error:", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.end(
        JSON.stringify({
          ok: false,
          error: "could not send right now. your note is still here \u2014 please try again in a moment."
        })
      );
    } else if (!res.writableEnded) {
      res.end();
    }
  }
}
export {
  handler as default
};
