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
  const data = await airtableRequest(
    config,
    `${encodeURIComponent(config.peopleTable)}?${params.toString()}`,
    { method: "GET" }
  );
  return data.records ?? [];
}
async function createPersonRecord(config, payload, existingRecords) {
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
  if (existingMatchCount > 0) {
    fields["Internal Notes"] = `[System] Potential duplicate email detected (${existingMatchCount} earlier profile${existingMatchCount > 1 ? "s" : ""} matched ${payload.email} on ${payload.submissionDate}). Created as a separate record so existing notes remain untouched.`;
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
  let activityLogged = false;
  const submissionDate = new Date(nowFn()).toISOString().slice(0, 10);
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
        submissionDate
      },
      existing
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
  sendJson(res, 201, {
    ok: true,
    id: createdPersonId,
    duplicateDetected,
    activityLogged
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
