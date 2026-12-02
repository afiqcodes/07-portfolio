import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../server/app.js';
import {
  createContactLimiter,
  createContactMailer,
  validateContactInquiry,
} from '../server/contact.js';

const inquiry = {
  fullName: 'Test Visitor',
  email: 'visitor@example.com',
  organization: 'Personal',
  topic: 'Project inquiry',
  message: 'I would like to discuss a website project.',
};

async function serve(t, options = {}) {
  const server = createApp({
    sendContactEmail: async () => {},
    appOrigin: '',
    trustedProxyIps: '',
    ...options,
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  );
  const origin = `http://127.0.0.1:${server.address().port}`;
  const post = (body = inquiry, headers = {}) =>
    fetch(`${origin}/api/public/contact`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  return { origin, post };
}

test('validates and normalizes inquiries; rejects malformed and injected fields', () => {
  assert.deepEqual(
    validateContactInquiry({ ...inquiry, fullName: '  Test Visitor ' }).value,
    inquiry,
  );
  for (const invalid of [
    null,
    [],
    { ...inquiry, fullName: 'A' },
    { ...inquiry, fullName: 'Name\r\nInjected' },
    { ...inquiry, email: 'visitor@example.com\r\nBcc: bad@example.com' },
    { ...inquiry, organization: 'x'.repeat(161) },
    { ...inquiry, topic: 'Unknown' },
    { ...inquiry, message: 'short' },
    { ...inquiry, message: 'x'.repeat(4001) },
    { ...inquiry, email: ['visitor@example.com'] },
  ])
    assert.ok(validateContactInquiry(invalid).error);
});

test('mailer fixes the recipient and sender and keeps visitor input in plain text', async () => {
  let envelope;
  const send = createContactMailer({
    smtpUser: 'sender@gmail.com',
    smtpAppPassword: 'test-password',
    recipient: 'owner@example.com',
    transport: {
      sendMail: async (mail) => {
        envelope = mail;
        return { accepted: [mail.to] };
      },
    },
  });
  await send({ ...inquiry, to: 'attacker@example.com', replyTo: 'attacker@example.com' });
  assert.equal(envelope.to, 'owner@example.com');
  assert.equal(envelope.from.address, 'sender@gmail.com');
  assert.equal(envelope.subject, 'Portfolio inquiry: Project inquiry');
  assert.ok(envelope.text.includes('Submitted email (unverified): visitor@example.com'));
  assert.ok(envelope.text.includes(inquiry.message));
  assert.equal(envelope.replyTo, undefined);
  assert.equal(envelope.html, undefined);
  assert.equal(createContactMailer({ smtpAppPassword: '' }), null);
});

test('mailer rejects unaccepted recipients and releases the send slot after errors', async () => {
  let attempts = 0;
  const send = createContactMailer({
    smtpUser: 'sender@gmail.com',
    smtpAppPassword: 'test-password',
    recipient: 'owner@example.com',
    transport: {
      sendMail: async () => {
        if (++attempts === 1) throw new Error('SMTP failure');
        return { accepted: [] };
      },
    },
  });
  await assert.rejects(send(inquiry), /SMTP failure/);
  for (let count = 0; count < 3; count++) {
    await assert.rejects(send(inquiry), /recipient was rejected/);
  }
});

test('mailer permits only two concurrent deliveries and recovers when they finish', async () => {
  const waiting = [];
  const send = createContactMailer({
    smtpUser: 'sender@gmail.com',
    smtpAppPassword: 'test-password',
    recipient: 'owner@example.com',
    transport: { sendMail: () => new Promise((resolve) => waiting.push(resolve)) },
  });
  const first = send(inquiry);
  const second = send(inquiry);
  await assert.rejects(send(inquiry), { code: 'CONTACT_BUSY' });
  waiting.splice(0).forEach((resolve) => resolve({ accepted: ['owner@example.com'] }));
  await Promise.all([first, second]);
  const third = send(inquiry);
  waiting.shift()({ accepted: ['owner@example.com'] });
  await third;
});

test('contact endpoint accepts valid same-origin requests and serves only public files', async (t) => {
  const delivered = [];
  const { origin, post } = await serve(t, {
    sendContactEmail: async (value) => delivered.push(value),
  });
  const response = await post();
  assert.equal(response.status, 200);
  assert.match((await response.json()).message, /sent/);
  assert.deepEqual(delivered, [inquiry]);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal((await fetch(origin)).status, 200);
  for (const pathname of ['/.env', '/server/contact.js', '/package.json', '/api/unknown']) {
    assert.equal((await fetch(`${origin}${pathname}`)).status, 404, pathname);
  }
});

test('rejects foreign/missing origins, invalid JSON, oversized bodies, and invalid inquiries', async (t) => {
  let delivered = 0;
  const { origin, post } = await serve(t, { sendContactEmail: async () => delivered++ });
  assert.equal((await post(inquiry, { Origin: 'https://foreign.example' })).status, 403);
  assert.equal((await post(inquiry, { Origin: 'null' })).status, 403);
  assert.equal(
    (
      await fetch(`${origin}/api/public/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(inquiry),
      })
    ).status,
    403,
  );
  assert.equal((await post(inquiry, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await post('{broken')).status, 400);
  assert.equal((await post({ ...inquiry, message: 'x'.repeat(17000) })).status, 413);
  assert.equal((await post({ ...inquiry, topic: 'Fake topic' })).status, 400);
  assert.equal(delivered, 0);
});

test('supports a configured HTTPS origin behind a reverse proxy', async (t) => {
  const { post } = await serve(t, { appOrigin: 'https://portfolio.example.com' });
  assert.equal((await post()).status, 403);
  assert.equal((await post(inquiry, { Origin: 'https://portfolio.example.com' })).status, 200);
});

test('reports missing configuration, SMTP rejection, and capacity errors without exposing secrets', async (t) => {
  t.mock.method(console, 'error', () => {});
  for (const sender of [
    null,
    async () => {
      throw new Error('private SMTP details');
    },
  ]) {
    const { post } = await serve(t, { sendContactEmail: sender });
    const response = await post();
    assert.equal(response.status, 503);
    assert.doesNotMatch(await response.text(), /private SMTP details/);
  }
  const { post } = await serve(t, {
    sendContactEmail: async () => {
      const error = new Error('busy');
      error.code = 'CONTACT_BUSY';
      throw error;
    },
  });
  const busy = await post();
  assert.equal(busy.status, 429);
  assert.equal(busy.headers.get('retry-after'), '15');
});

test('IP limits cannot be bypassed with untrusted forwarding headers and expire after 15 minutes', async (t) => {
  let time = 1;
  const { post } = await serve(t, { contactLimiter: createContactLimiter({ now: () => time }) });
  for (let count = 0; count < 5; count++) {
    assert.equal((await post(inquiry, { 'X-Forwarded-For': `192.0.2.${count}` })).status, 200);
  }
  const limited = await post();
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '900');
  time += 15 * 60 * 1000;
  assert.equal((await post()).status, 200);
});

test('sitewide limit bounds submissions across trusted visitor IPs', async (t) => {
  const { post } = await serve(t, { trustedProxyIps: 'loopback' });
  for (let count = 0; count < 50; count++) {
    assert.equal((await post(inquiry, { 'X-Forwarded-For': `192.0.2.${count}` })).status, 200);
  }
  assert.equal((await post(inquiry, { 'X-Forwarded-For': '192.0.2.200' })).status, 429);
});
