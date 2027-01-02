// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const sentMessages: { from: string; to: string; raw: string }[] = [];

vi.mock('cloudflare:email', () => ({
  EmailMessage: class {
    constructor(
      public readonly from: string,
      public readonly to: string,
      public readonly raw: string,
    ) {
      sentMessages.push({ from, to, raw });
    }
  },
}));

import worker from './index';

function makeEnv(overrides: Record<string, unknown> = {}) {
  return {
    ALLOWED_ORIGIN: 'https://www.zorphdark.com',
    TURNSTILE_HOSTNAMES: 'www.zorphdark.com',
    DESTINATION_EMAIL: 'hola@zorphdark.com',
    TURNSTILE_SECRET: 'secret-key',
    CONTACT_MAIL: {
      send: vi.fn().mockResolvedValue(undefined),
    },
    ...overrides,
  };
}

function makeRequest(body: unknown, origin = 'https://www.zorphdark.com', method = 'POST') {
  return new Request('https://www.zorphdark.com/api/contact', {
    method,
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      'CF-Connecting-IP': '203.0.113.10',
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('zorphdark contact worker', () => {
  beforeEach(() => {
    sentMessages.length = 0;
    vi.restoreAllMocks();
  });

  it('responds 204 to OPTIONS preflight with CORS headers', async () => {
    const req = new Request('https://www.zorphdark.com/api/contact', { method: 'OPTIONS' });
    const res = await worker.fetch(req, makeEnv());
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://www.zorphdark.com');
  });

  it('rejects non-POST or disallowed Origin with 403', async () => {
    const env = makeEnv();
    const wrongOrigin = await worker.fetch(makeRequest({}, 'https://evil.example'), env);
    expect(wrongOrigin.status).toBe(403);

    const getReq = new Request('https://www.zorphdark.com/api/contact', {
      method: 'GET',
      headers: { Origin: 'https://www.zorphdark.com' },
    });
    const wrongMethod = await worker.fetch(getReq, env);
    expect(wrongMethod.status).toBe(403);
  });

  it('rejects payloads over 16KB with 413 and invalid JSON with 400', async () => {
    const env = makeEnv();
    const large = await worker.fetch(makeRequest('x'.repeat(17 * 1024)), env);
    expect(large.status).toBe(413);

    const badJson = await worker.fetch(makeRequest('{bad-json'), env);
    expect(badJson.status).toBe(400);
  });

  it('returns 200 silently for honeypot submissions without sending email', async () => {
    const env = makeEnv();
    const res = await worker.fetch(
      makeRequest({ website: 'https://spam.example' }),
      env,
    );
    expect(res.status).toBe(200);
    expect(env.CONTACT_MAIL.send).not.toHaveBeenCalled();
  });

  it('fails closed when DESTINATION_EMAIL, TURNSTILE_SECRET, or TURNSTILE_HOSTNAMES is missing', async () => {
    const payload = {
      name: 'Ada',
      email: 'ada@example.com',
      message: 'Hola',
      'cf-turnstile-response': 'tok',
    };

    const noDest = await worker.fetch(makeRequest(payload), makeEnv({ DESTINATION_EMAIL: '' }));
    expect(noDest.status).toBe(500);

    const noSecret = await worker.fetch(makeRequest(payload), makeEnv({ TURNSTILE_SECRET: '' }));
    expect(noSecret.status).toBe(500);

    const noHosts = await worker.fetch(makeRequest(payload), makeEnv({ TURNSTILE_HOSTNAMES: '  , ' }));
    expect(noHosts.status).toBe(500);
  });

  it('rejects non-string field values with 400', async () => {
    const env = makeEnv();
    const res = await worker.fetch(
      makeRequest({
        name: ['Ada'],
        email: 'ada@example.com',
        message: { text: 'Hola' },
        'cf-turnstile-response': 'tok',
      }),
      env,
    );
    expect(res.status).toBe(400);
    expect(env.CONTACT_MAIL.send).not.toHaveBeenCalled();
  });

  it('handles Turnstile unavailable (503) and action/hostname mismatch (403)', async () => {
    const payload = {
      name: 'Ada',
      email: 'ada@example.com',
      message: 'Hola',
      'cf-turnstile-response': 'tok',
    };

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    const down = await worker.fetch(makeRequest(payload), makeEnv());
    expect(down.status).toBe(503);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          action: 'wrong-action',
          hostname: 'www.zorphdark.com',
        }),
      }),
    );
    const wrongAction = await worker.fetch(makeRequest(payload), makeEnv());
    expect(wrongAction.status).toBe(403);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          action: 'contact',
          hostname: 'other.example',
        }),
      }),
    );
    const wrongHost = await worker.fetch(makeRequest(payload), makeEnv());
    expect(wrongHost.status).toBe(403);
  });

  it('sanitizes CRLF headers and sends email to hola@zorphdark.com', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          action: 'contact',
          hostname: 'www.zorphdark.com',
        }),
      }),
    );

    const env = makeEnv();
    const res = await worker.fetch(
      makeRequest({
        name: 'Ada\r\nBcc: evil@example.com',
        email: 'ada@example.com',
        message: 'Mensaje de prueba',
        'cf-turnstile-response': 'valid-token',
      }),
      env,
    );

    expect(res.status).toBe(200);
    expect(env.CONTACT_MAIL.send).toHaveBeenCalledTimes(1);
    expect(sentMessages).toHaveLength(1);
    expect(sentMessages[0].to).toBe('hola@zorphdark.com');
    const subjectLine = sentMessages[0].raw.split('\r\n').find((l) => l.startsWith('Subject:'));
    expect(subjectLine).toBeDefined();
    expect(subjectLine).not.toMatch(/[\r\n]/);
    expect(subjectLine).toContain('Ada Bcc: evil@example.com');
  });

  it('returns 502 when CONTACT_MAIL.send throws', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          action: 'contact',
          hostname: 'www.zorphdark.com',
        }),
      }),
    );

    const env = makeEnv({
      CONTACT_MAIL: {
        send: vi.fn().mockRejectedValue(new Error('smtp fail')),
      },
    });
    const res = await worker.fetch(
      makeRequest({
        name: 'Ada',
        email: 'ada@example.com',
        message: 'Hola',
        'cf-turnstile-response': 'valid-token',
      }),
      env,
    );
    expect(res.status).toBe(502);
  });
});
