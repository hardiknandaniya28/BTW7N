import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { handleJoinRequest, RateLimiter } from '../server/joinHandler.ts';
import joinDefaultHandler from '../api/join.mjs';
import { retryWelcomeEmails } from '../server/retryEmails.ts';
import {
  buildWelcomeEmailContent,
  classifyDiscipline,
} from '../server/welcomeEmail.ts';

function createMockReq(method, bodyObj, ip = '127.0.0.1') {
  const req = new EventEmitter();
  req.method = method;
  req.headers = { 'x-forwarded-for': ip, 'content-type': 'application/json' };
  req.socket = { remoteAddress: ip };
  req.destroy = () => {};
  process.nextTick(() => {
    if (bodyObj !== undefined) {
      req.emit('data', Buffer.from(JSON.stringify(bodyObj), 'utf8'));
    }
    req.emit('end');
  });
  return req;
}

function createMockRes() {
  const headers = {};
  let rawBody = '';
  return {
    statusCode: 200,
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    end(chunk) {
      rawBody += chunk || '';
    },
    json() {
      return JSON.parse(rawBody || '{}');
    },
    headers,
  };
}

const VALID_ENV = {
  AIRTABLE_ACCESS_TOKEN: 'patTestToken123456',
  AIRTABLE_BASE_ID: 'appTestBase12345678',
  AIRTABLE_PEOPLE_TABLE: 'PEOPLE',
  AIRTABLE_ACTIVITIES_TABLE: 'ACTIVITIES',
  RESEND_API_KEY: 're_test_key_12345',
  EMAIL_FROM: 'btw7n <hello@example.com>',
  EMAIL_REPLY_TO: 'reply@example.com',
  STUDIO_WEBSITE_URL: 'https://example.com',
};

test('Test 1: Valid submission creates PEOPLE record, sends personalized Resend email, and logs Sent tracking', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    const parsedBody = init.body ? JSON.parse(init.body) : null;
    calls.push({ url, method: init.method, headers: init.headers, body: parsedBody });

    if (url.startsWith('https://api.resend.com/emails')) {
      return new Response(JSON.stringify({ id: 're_msg_001' }), { status: 200 });
    }
    if (init.method === 'GET') {
      return new Response(JSON.stringify({ records: [] }), { status: 200 });
    }
    if (init.method === 'POST' && url.includes('/PEOPLE')) {
      return new Response(JSON.stringify({ id: 'recPerson001', fields: {} }), { status: 200 });
    }
    if (init.method === 'PATCH' && url.includes('/PEOPLE/recPerson001')) {
      return new Response(JSON.stringify({ id: 'recPerson001', fields: parsedBody.fields }), {
        status: 200,
      });
    }
    return new Response(JSON.stringify({ id: 'recAct001', fields: {} }), { status: 200 });
  };

  const req = createMockReq('POST', {
    name: 'Ada Lovelace',
    email: 'Ada@Example.com',
    practice: 'creative technology & systems',
    explore: 'cross-disciplinary human tools',
    consent: true,
    company: '',
  });
  const res = createMockRes();

  await handleJoinRequest(req, res, {
    env: VALID_ENV,
    fetchImpl: mockFetch,
    rateLimiter: new RateLimiter(5, 60_000),
    now: () => Date.UTC(2026, 11, 3, 10, 0, 0),
  });

  assert.equal(res.statusCode, 201);
  const body = res.json();
  assert.equal(body.ok, true);
  assert.equal(body.id, 'recPerson001');
  assert.equal(body.duplicateDetected, false);
  assert.equal(body.welcomeEmailStatus, 'Sent');

  // Verify Airtable PEOPLE creation came BEFORE Resend email send
  const createIdx = calls.findIndex((c) => c.method === 'POST' && c.url.includes('/PEOPLE'));
  const resendIdx = calls.findIndex((c) => c.url === 'https://api.resend.com/emails');
  const patchIdx = calls.findIndex((c) => c.method === 'PATCH' && c.url.includes('/PEOPLE/recPerson001'));
  assert.ok(createIdx !== -1 && resendIdx !== -1 && patchIdx !== -1);
  assert.ok(createIdx < resendIdx);
  assert.ok(resendIdx < patchIdx);

  // Check Pending initially, then Sent on PATCH
  assert.equal(calls[createIdx].body.fields['Welcome Email Status'], 'Pending');
  assert.equal(calls[resendIdx].headers['Idempotency-Key'], 'welcome-recPerson001');
  assert.deepEqual(calls[resendIdx].body.to, ['ada@example.com']);
  assert.equal(calls[resendIdx].body.reply_to, 'reply@example.com');
  assert.match(calls[resendIdx].body.html, /hello ada,/);
  assert.match(calls[resendIdx].body.text, /hello ada,/);

  assert.equal(calls[patchIdx].body.fields['Welcome Email Status'], 'Sent');
  assert.equal(calls[patchIdx].body.fields['Resend Email ID'], 're_msg_001');
  assert.equal(calls[patchIdx].body.fields['Email Error'], '');
  assert.ok(calls[patchIdx].body.fields['Welcome Email Sent At']);
  assert.ok(calls[patchIdx].body.fields['Last Email Attempt']);
});

test('Test 2: Missing required fields fail validation without calling Airtable or Resend', async () => {
  let called = false;
  const mockFetch = async () => {
    called = true;
    return new Response('{}', { status: 200 });
  };

  const req = createMockReq('POST', {
    name: 'Ada',
    email: 'not-an-email',
    practice: 'design',
    explore: 'curiosity',
    consent: true,
  });
  const res = createMockRes();

  await handleJoinRequest(req, res, {
    env: VALID_ENV,
    fetchImpl: mockFetch,
    rateLimiter: new RateLimiter(5, 60_000),
  });

  assert.equal(res.statusCode, 400);
  assert.equal(res.json().ok, false);
  assert.equal(called, false);
});

test('Test 3: Airtable failure returns 502 and never calls Resend', async () => {
  let resendCalled = false;
  const mockFetch = async (url) => {
    if (url.startsWith('https://api.resend.com')) {
      resendCalled = true;
    }
    return new Response(JSON.stringify({ error: { type: 'SERVER_ERROR', message: 'Upstream down' } }), {
      status: 500,
    });
  };

  const req = createMockReq('POST', {
    name: 'Ada',
    email: 'ada@example.com',
    practice: 'art',
    explore: 'something new',
    consent: true,
  });
  const res = createMockRes();

  await handleJoinRequest(req, res, {
    env: VALID_ENV,
    fetchImpl: mockFetch,
    rateLimiter: new RateLimiter(5, 60_000),
  });

  assert.equal(res.statusCode, 502);
  assert.equal(res.json().ok, false);
  assert.equal(resendCalled, false);
});

test('Test 4: Resend failure preserves Airtable record, logs Failed status + Email Error, and still returns 201', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    const parsedBody = init.body ? JSON.parse(init.body) : null;
    calls.push({ url, method: init.method, body: parsedBody });

    if (url.startsWith('https://api.resend.com/emails')) {
      return new Response(JSON.stringify({ message: 'Domain not verified' }), { status: 403 });
    }
    if (init.method === 'GET') {
      return new Response(JSON.stringify({ records: [] }), { status: 200 });
    }
    if (init.method === 'POST' && url.includes('/PEOPLE')) {
      return new Response(JSON.stringify({ id: 'recPersonFail1', fields: {} }), { status: 200 });
    }
    return new Response(JSON.stringify({ id: 'recOk', fields: {} }), { status: 200 });
  };

  const req = createMockReq('POST', {
    name: 'Mina Tan',
    email: 'mina@example.com',
    practice: 'contemporary dance & movement research',
    explore: 'human capability',
    consent: true,
  });
  const res = createMockRes();

  await handleJoinRequest(req, res, {
    env: VALID_ENV,
    fetchImpl: mockFetch,
    rateLimiter: new RateLimiter(5, 60_000),
    now: () => Date.UTC(2026, 11, 3, 11, 0, 0),
  });

  assert.equal(res.statusCode, 201);
  assert.equal(res.json().ok, true);
  assert.equal(res.json().id, 'recPersonFail1');
  assert.equal(res.json().welcomeEmailStatus, 'Failed');

  const resendCall = calls.find((c) => c.url === 'https://api.resend.com/emails');
  assert.deepEqual(resendCall.body.to, ['mina@example.com']);

  const patchCall = calls.find((c) => c.method === 'PATCH' && c.url.includes('recPersonFail1'));
  assert.ok(patchCall);
  assert.equal(patchCall.body.fields['Welcome Email Status'], 'Failed');
  assert.match(patchCall.body.fields['Email Error'], /Verify a custom sending domain in Resend/);
  assert.ok(patchCall.body.fields['Last Email Attempt']);

  const activityFailCall = calls.find(
    (c) =>
      c.method === 'POST' &&
      c.url.includes('/ACTIVITIES') &&
      String(c.body.fields['Activity Description']).includes('403 domain restriction'),
  );
  assert.ok(activityFailCall);
});

test('Test 4b: Development test mode routes preview to RESEND_TEST_ACCOUNT_EMAIL without altering applicant email in Airtable, and is ignored in production', async () => {
  const devCalls = [];
  const mockDevFetch = async (url, init) => {
    const parsedBody = init.body ? JSON.parse(init.body) : null;
    devCalls.push({ url, method: init.method, body: parsedBody });
    if (url.startsWith('https://api.resend.com/emails')) {
      return new Response(JSON.stringify({ id: 're_dev_preview_1' }), { status: 200 });
    }
    if (init.method === 'GET') {
      return new Response(JSON.stringify({ records: [] }), { status: 200 });
    }
    if (init.method === 'POST' && url.includes('/PEOPLE')) {
      return new Response(JSON.stringify({ id: 'recDev1', fields: {} }), { status: 200 });
    }
    return new Response(JSON.stringify({ id: 'recOk', fields: {} }), { status: 200 });
  };

  const reqDev = createMockReq('POST', {
    name: 'Clara Sato',
    email: 'clara@applicant.org',
    practice: 'sculpture',
    explore: 'spatial form',
    consent: true,
  });
  const resDev = createMockRes();

  await handleJoinRequest(reqDev, resDev, {
    env: {
      ...VALID_ENV,
      NODE_ENV: 'development',
      RESEND_DEV_TEST_MODE: 'true',
      RESEND_TEST_ACCOUNT_EMAIL: 'owner@resend-account.com',
    },
    fetchImpl: mockDevFetch,
    rateLimiter: new RateLimiter(5, 60_000),
  });

  assert.equal(resDev.statusCode, 201);
  assert.equal(resDev.json().welcomeEmailStatus, 'Pending');

  const createPeople = devCalls.find((c) => c.method === 'POST' && c.url.includes('/PEOPLE'));
  assert.equal(createPeople.body.fields['Email'], 'clara@applicant.org');

  const resendDev = devCalls.find((c) => c.url === 'https://api.resend.com/emails');
  assert.deepEqual(resendDev.body.to, ['owner@resend-account.com']);
  assert.match(resendDev.body.subject, /DEV TEST MODE — for clara@applicant\.org/);
  assert.match(resendDev.body.html, /DEV TEST MODE:/);

  const patchDev = devCalls.find((c) => c.method === 'PATCH' && c.url.includes('recDev1'));
  assert.equal(patchDev.body.fields['Welcome Email Status'], 'Pending');
  assert.match(patchDev.body.fields['Email Error'], /\[DEV TEST MODE\]/);

  // In production, RESEND_DEV_TEST_MODE must be ignored and send directly to applicant
  const prodCalls = [];
  const mockProdFetch = async (url, init) => {
    const parsedBody = init.body ? JSON.parse(init.body) : null;
    prodCalls.push({ url, method: init.method, body: parsedBody });
    if (url.startsWith('https://api.resend.com/emails')) {
      return new Response(JSON.stringify({ id: 're_prod_1' }), { status: 200 });
    }
    if (init.method === 'GET') {
      return new Response(JSON.stringify({ records: [] }), { status: 200 });
    }
    if (init.method === 'POST' && url.includes('/PEOPLE')) {
      return new Response(JSON.stringify({ id: 'recProd1', fields: {} }), { status: 200 });
    }
    return new Response(JSON.stringify({ id: 'recOk', fields: {} }), { status: 200 });
  };

  const reqProd = createMockReq('POST', {
    name: 'Clara Sato',
    email: 'clara@applicant.org',
    practice: 'sculpture',
    explore: 'spatial form',
    consent: true,
  });
  const resProd = createMockRes();

  await handleJoinRequest(reqProd, resProd, {
    env: {
      ...VALID_ENV,
      NODE_ENV: 'production',
      RESEND_DEV_TEST_MODE: 'true',
      RESEND_TEST_ACCOUNT_EMAIL: 'owner@resend-account.com',
    },
    fetchImpl: mockProdFetch,
    rateLimiter: new RateLimiter(5, 60_000),
  });

  assert.equal(resProd.statusCode, 201);
  assert.equal(resProd.json().welcomeEmailStatus, 'Sent');
  const resendProd = prodCalls.find((c) => c.url === 'https://api.resend.com/emails');
  assert.deepEqual(resendProd.body.to, ['clara@applicant.org']);
});

test('Test 5: Duplicate submission where welcome email was already sent skips Resend without overwriting profile', async () => {
  let resendCalled = false;
  const calls = [];
  const mockFetch = async (url, init) => {
    const parsedBody = init.body ? JSON.parse(init.body) : null;
    calls.push({ url, method: init.method, body: parsedBody });

    if (url.startsWith('https://api.resend.com')) {
      resendCalled = true;
      return new Response(JSON.stringify({ id: 'should_not_send' }), { status: 200 });
    }
    if (init.method === 'GET') {
      return new Response(
        JSON.stringify({
          records: [
            {
              id: 'recExisting99',
              fields: {
                Email: 'ada@example.com',
                'Welcome Email Status': 'Sent',
                'Resend Email ID': 're_prev_123',
              },
            },
          ],
        }),
        { status: 200 },
      );
    }
    if (init.method === 'POST' && url.includes('/PEOPLE')) {
      return new Response(JSON.stringify({ id: 'recPerson002', fields: {} }), { status: 200 });
    }
    return new Response(JSON.stringify({ id: 'recAct002', fields: {} }), { status: 200 });
  };

  const req = createMockReq('POST', {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    practice: 'sound & computation',
    explore: 'second note',
    consent: true,
  });
  const res = createMockRes();

  await handleJoinRequest(req, res, {
    env: VALID_ENV,
    fetchImpl: mockFetch,
    rateLimiter: new RateLimiter(5, 60_000),
    now: () => Date.UTC(2026, 11, 3, 12, 0, 0),
  });

  assert.equal(res.statusCode, 201);
  assert.equal(res.json().duplicateDetected, true);
  assert.equal(res.json().welcomeEmailStatus, 'SkippedDuplicate');
  assert.equal(resendCalled, false);
  const createCall = calls.find((c) => c.method === 'POST' && c.url.includes('/PEOPLE'));
  assert.match(String(createCall.body.fields['Internal Notes']), /Welcome email was skipped/);
});

test('Test 6: Manual retry sends Failed welcome email without duplicating person record and skips Sent records', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    const parsedBody = init.body ? JSON.parse(init.body) : null;
    calls.push({ url, method: init.method, body: parsedBody });

    if (url.includes('filterByFormula=%7BWelcome+Email+Status%7D')) {
      return new Response(
        JSON.stringify({
          records: [
            {
              id: 'recRetry1',
              fields: {
                'Full Name': 'Elena Vance',
                Email: 'elena@example.com',
                'Primary Discipline': 'experimental film',
                'Welcome Email Status': 'Failed',
              },
            },
            {
              id: 'recAlreadySent',
              fields: {
                'Full Name': 'Already Welcomed',
                Email: 'done@example.com',
                'Welcome Email Status': 'Sent',
                'Resend Email ID': 're_done_9',
              },
            },
          ],
        }),
        { status: 200 },
      );
    }
    if (url.includes('filterByFormula=LOWER')) {
      return new Response(JSON.stringify({ records: [{ id: 'recRetry1', fields: {} }] }), {
        status: 200,
      });
    }
    if (url.startsWith('https://api.resend.com/emails')) {
      return new Response(JSON.stringify({ id: 're_retry_77' }), { status: 200 });
    }
    return new Response(JSON.stringify({ id: 'recOk', fields: {} }), { status: 200 });
  };

  const results = await retryWelcomeEmails(
    {
      accessToken: VALID_ENV.AIRTABLE_ACCESS_TOKEN,
      baseId: VALID_ENV.AIRTABLE_BASE_ID,
      peopleTable: 'PEOPLE',
      activitiesTable: 'ACTIVITIES',
      fetchImpl: mockFetch,
    },
    {
      apiKey: VALID_ENV.RESEND_API_KEY,
      from: VALID_ENV.EMAIL_FROM,
      replyTo: VALID_ENV.EMAIL_REPLY_TO,
      websiteUrl: VALID_ENV.STUDIO_WEBSITE_URL,
      fetchImpl: mockFetch,
    },
    { now: () => Date.UTC(2026, 11, 3, 13, 0, 0) },
  );

  assert.equal(results.length, 2);
  assert.equal(results[0].outcome, 'sent');
  assert.equal(results[0].resendEmailId, 're_retry_77');
  assert.equal(results[1].outcome, 'skipped_already_sent');

  // Ensure no POST to /PEOPLE (never duplicates person record)
  const createdPeople = calls.filter((c) => c.method === 'POST' && c.url.includes('/PEOPLE'));
  assert.equal(createdPeople.length, 0);
});

test('Test 7: Personalization covers all disciplines, escapes HTML, and includes plain-text & responsive markup', () => {
  assert.equal(classifyDiscipline('oil painting and sculpture'), 'artist');
  assert.equal(classifyDiscipline('creative technology & AI systems'), 'technologist');
  assert.equal(classifyDiscipline('cognitive neuroscience researcher'), 'researcher');
  assert.equal(classifyDiscipline('marathon runner & movement coach'), 'athlete');
  assert.equal(classifyDiscipline('urban foraging & carpentry'), 'open');

  const email = buildWelcomeEmailContent(
    {
      recordId: 'recX',
      fullName: 'Sora <script>alert(1)</script>',
      email: 'sora@example.com',
      practice: 'sound design & architecture',
    },
    { replyTo: 'hello@btw7n.com', websiteUrl: 'https://btw7n.com' },
  );

  assert.equal(email.category, 'artist');
  assert.doesNotMatch(email.html, /<script>/);
  assert.match(email.html, /max-width:540px/);
  assert.match(email.html, /btw7n/);
  assert.match(email.html, /sound design &amp; architecture/);
  assert.match(email.text, /sound design & architecture/);
  assert.match(email.text, /https:\/\/btw7n\.com/);
});

test('Security: Rejects placeholder AIRTABLE_BASE_ID, honeypot bots, and rate limits', async () => {
  const limiter = new RateLimiter(1, 60_000);

  const reqPlaceholder = createMockReq(
    'POST',
    {
      name: 'Ada',
      email: 'ada@example.com',
      practice: 'art',
      explore: 'test',
      consent: true,
    },
    '10.0.0.1',
  );
  const resPlaceholder = createMockRes();
  await handleJoinRequest(reqPlaceholder, resPlaceholder, {
    env: { AIRTABLE_ACCESS_TOKEN: 'pat123', AIRTABLE_BASE_ID: 'STUDIO_HQ_WEBSITE_INTEGRATION' },
    rateLimiter: limiter,
  });
  assert.equal(resPlaceholder.statusCode, 503);

  const reqRateLimited = createMockReq(
    'POST',
    {
      name: 'Ada',
      email: 'ada@example.com',
      practice: 'art',
      explore: 'test',
      consent: true,
    },
    '10.0.0.1',
  );
  const resRateLimited = createMockRes();
  await handleJoinRequest(reqRateLimited, resRateLimited, {
    env: VALID_ENV,
    rateLimiter: limiter,
  });
  assert.equal(resRateLimited.statusCode, 429);
  assert.ok(resRateLimited.headers['retry-after']);

  const reqBot = createMockReq(
    'POST',
    {
      name: 'Bot',
      email: 'bot@example.com',
      practice: 'spam',
      explore: 'spam',
      consent: true,
      company: 'Spam Corp',
    },
    '10.0.0.2',
  );
  const resBot = createMockRes();
  await handleJoinRequest(reqBot, resBot, {
    env: VALID_ENV,
    rateLimiter: limiter,
  });
  assert.equal(resBot.statusCode, 400);
});

test('Vercel bundled api/join.mjs executes cleanly without missing imports and returns JSON errors safely', async () => {
  const reqBuffer = new EventEmitter();
  reqBuffer.method = 'POST';
  reqBuffer.headers = { 'x-forwarded-for': '10.0.0.99', 'content-type': 'application/json' };
  reqBuffer.socket = { remoteAddress: '10.0.0.99' };
  reqBuffer.body = Buffer.from(
    JSON.stringify({ name: '', email: 'ada@example.com', practice: 'art', explore: 'ok', consent: true }),
    'utf8',
  );
  const resBuffer = createMockRes();
  await joinDefaultHandler(reqBuffer, resBuffer);
  assert.equal(resBuffer.statusCode, 400);
  assert.equal(resBuffer.json().error, 'please share your name.');

  const reqGet = createMockReq('GET', undefined, '10.0.0.100');
  const resGet = createMockRes();
  await joinDefaultHandler(reqGet, resGet);
  assert.equal(resGet.statusCode, 405);
  assert.equal(resGet.json().ok, false);
  assert.equal(resGet.json().error, 'method not allowed.');
});
