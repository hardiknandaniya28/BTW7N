import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { handleJoinRequest, RateLimiter } from '../server/joinHandler.ts';
import joinDefaultHandler from '../api/join.mjs';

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
};

test('Test 1: Valid submission creates PEOPLE and ACTIVITIES records and returns 201', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    const parsedBody = init.body ? JSON.parse(init.body) : null;
    calls.push({ url, method: init.method, headers: init.headers, body: parsedBody });

    if (init.method === 'GET') {
      return new Response(JSON.stringify({ records: [] }), { status: 200 });
    }
    if (init.method === 'POST' && url.includes('/PEOPLE')) {
      return new Response(JSON.stringify({ id: 'recPerson001', fields: {} }), { status: 200 });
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
  assert.equal(body.activityLogged, true);

  assert.equal(calls.length, 3);
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[1].method, 'POST');
  assert.ok(calls[1].url.includes('/PEOPLE'));
  assert.equal(calls[1].body.fields.Email, 'ada@example.com');
  assert.equal(calls[2].method, 'POST');
  assert.ok(calls[2].url.includes('/ACTIVITIES'));
  assert.equal(calls[2].body.fields['Activity Type'], 'Website Submission');
});

test('Test 2: Missing required fields fail validation without calling Airtable', async () => {
  let fetchCalled = false;
  const mockFetch = async () => {
    fetchCalled = true;
    return new Response('{}', { status: 200 });
  };

  const req = createMockReq('POST', {
    name: 'Ada',
    email: 'not-an-email',
    practice: '',
    explore: 'hello',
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
  assert.equal(fetchCalled, false);
});

test('Test 3: Airtable failure returns 502 with preserved-note error message', async () => {
  const mockFetch = async () => {
    return new Response(
      JSON.stringify({ error: { type: 'SERVER_ERROR', message: 'Upstream down' } }),
      { status: 500 },
    );
  };

  const req = createMockReq('POST', {
    name: 'Ada',
    email: 'ada@example.com',
    practice: 'film & design',
    explore: 'building tools',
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
  assert.match(res.json().error, /your text is still here/i);
});

test('Test 4: Duplicate email submission flags duplicateDetected and notes earlier profile', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    const parsedBody = init.body ? JSON.parse(init.body) : null;
    calls.push({ url, method: init.method, body: parsedBody });

    if (init.method === 'GET') {
      return new Response(
        JSON.stringify({
          records: [
            {
              id: 'recExisting1',
              fields: {
                Email: 'ada@example.com',
              },
            },
          ],
        }),
        { status: 200 },
      );
    }
    if (init.method === 'POST' && url.includes('/PEOPLE')) {
      return new Response(JSON.stringify({ id: 'recPersonDup2', fields: {} }), { status: 200 });
    }
    return new Response(JSON.stringify({ id: 'recActDup2', fields: {} }), { status: 200 });
  };

  const req = createMockReq('POST', {
    name: 'Ada',
    email: 'ada@example.com',
    practice: 'design',
    explore: 'second submission',
    consent: true,
  });
  const res = createMockRes();

  await handleJoinRequest(req, res, {
    env: VALID_ENV,
    fetchImpl: mockFetch,
    rateLimiter: new RateLimiter(5, 60_000),
    now: () => Date.UTC(2026, 11, 3, 14, 0, 0),
  });

  assert.equal(res.statusCode, 201);
  assert.equal(res.json().duplicateDetected, true);
  assert.equal(res.json().activityLogged, true);

  const createCall = calls.find((c) => c.method === 'POST' && c.url.includes('/PEOPLE'));
  assert.match(String(createCall.body.fields['Internal Notes']), /Potential duplicate email detected/);
  const activityCall = calls.find((c) => c.method === 'POST' && c.url.includes('/ACTIVITIES'));
  assert.equal(activityCall.body.fields['Activity Type'], 'Duplicate Email Submission');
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
