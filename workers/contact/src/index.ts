import { EmailMessage } from 'cloudflare:email';

interface Env {
  ALLOWED_ORIGIN: string;
  TURNSTILE_HOSTNAMES: string;
  CONTACT_MAIL: SendEmail;
  DESTINATION_EMAIL: string;
  TURNSTILE_SECRET?: string;
}

const FROM_ADDRESS = 'noreply@zorphdark.com';
const EXPECTED_ACTION = 'contact';
const MAX_BODY_BYTES = 16 * 1024;
const EMAIL_PATTERN = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

function logError(event: string, detail: Record<string, unknown>): void {
  console.error(JSON.stringify({ level: 'error', event, ...detail }));
}

function corsHeaders(allowedOrigin: string): HeadersInit {
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

function buildRawEmail(
  from: string,
  to: string,
  replyTo: string,
  subject: string,
  body: string,
): string {
  const safeSubject = subject.replace(/[\r\n]+/g, ' ').slice(0, 140);
  const safeReply = replyTo.replace(/[\r\n]+/g, '');
  return [
    `From: ZorphDark Web <${from}>`,
    `To: <${to}>`,
    `Reply-To: <${safeReply}>`,
    `Subject: ${safeSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    '',
    body,
  ].join('\r\n');
}

async function readJsonWithLimit(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; status: 400 | 413 }> {
  const contentLength = Number(request.headers.get('Content-Length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return { ok: false, status: 413 };
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    return { ok: false, status: 413 };
  }
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, status: 400 };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400 };
  }
}

async function verifyTurnstile(
  token: string,
  secret: string,
  expectedAction: string,
  allowedHostnames: Set<string>,
  remoteIp: string,
): Promise<'ok' | 'invalid' | 'unavailable'> {
  if (!token || token.length > 2048) return 'invalid';
  const params = new URLSearchParams({ secret, response: token });
  if (remoteIp) params.set('remoteip', remoteIp);

  let response: Response;
  try {
    response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(10_000),
      body: params,
    });
  } catch (err) {
    logError('turnstile_fetch_failed', { error: err instanceof Error ? err.message : String(err) });
    return 'unavailable';
  }
  if (!response.ok) {
    logError('turnstile_http_error', { status: response.status });
    return 'unavailable';
  }

  let result: { success?: boolean; action?: string; hostname?: string };
  try {
    result = (await response.json()) as { success?: boolean; action?: string; hostname?: string };
  } catch {
    logError('turnstile_invalid_json', {});
    return 'unavailable';
  }

  if (!result.success) return 'invalid';
  if (result.action !== expectedAction) return 'invalid';
  if (allowedHostnames.size === 0 || !allowedHostnames.has(result.hostname ?? '')) {
    return 'invalid';
  }
  return 'ok';
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin') ?? '';
    const headers = corsHeaders(env.ALLOWED_ORIGIN);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'POST' || origin !== env.ALLOWED_ORIGIN) {
      return Response.json({ error: 'Forbidden' }, { status: 403, headers });
    }

    const parsed = await readJsonWithLimit(request, MAX_BODY_BYTES);
    if (!parsed.ok) {
      return Response.json(
        { error: parsed.status === 413 ? 'Payload too large' : 'Invalid JSON' },
        { status: parsed.status, headers },
      );
    }
    const data = parsed.data;

    if (typeof data.website === 'string' && data.website.trim().length > 0) {
      return Response.json({ ok: true }, { status: 200, headers });
    }

    const recipient = env.DESTINATION_EMAIL?.trim();
    if (
      typeof data.name !== 'string' ||
      typeof data.email !== 'string' ||
      typeof data.message !== 'string' ||
      typeof data['cf-turnstile-response'] !== 'string'
    ) {
      return Response.json({ error: 'Missing required fields' }, { status: 400, headers });
    }
    const name = data.name.trim();
    const email = data.email.trim();
    const message = data.message.trim();

    if (!name || !EMAIL_PATTERN.test(email) || !message) {
      return Response.json({ error: 'Missing required fields' }, { status: 400, headers });
    }
    if (!recipient) {
      logError('missing_destination_email', {});
      return Response.json({ error: 'Destination email not configured' }, { status: 500, headers });
    }
    if (!env.TURNSTILE_SECRET?.trim()) {
      logError('missing_turnstile_secret', {});
      return Response.json({ error: 'Turnstile not configured' }, { status: 500, headers });
    }
    const allowedHostnames = new Set(
      (env.TURNSTILE_HOSTNAMES ?? '')
        .split(',')
        .map((h) => h.trim())
        .filter(Boolean),
    );
    if (allowedHostnames.size === 0) {
      logError('missing_turnstile_hostnames', {});
      return Response.json({ error: 'Turnstile hostnames not configured' }, { status: 500, headers });
    }
    if (name.length > 120 || email.length > 254 || message.length > 4000) {
      return Response.json({ error: 'Payload too large' }, { status: 400, headers });
    }

    const token = data['cf-turnstile-response'];
    const clientIp = request.headers.get('CF-Connecting-IP') ?? '';
    const turnstileStatus = await verifyTurnstile(
      token,
      env.TURNSTILE_SECRET,
      EXPECTED_ACTION,
      allowedHostnames,
      clientIp,
    );
    if (turnstileStatus === 'unavailable') {
      return Response.json(
        { error: 'Turnstile verification unavailable' },
        { status: 503, headers },
      );
    }
    if (turnstileStatus !== 'ok') {
      return Response.json({ error: 'Turnstile verification failed' }, { status: 403, headers });
    }

    const raw = buildRawEmail(
      FROM_ADDRESS,
      recipient,
      email,
      `[ZorphDark · Contacto] ${name}`,
      `Para: ${recipient}\nNombre: ${name}\nCorreo: ${email}\n\n${message}`,
    );

    try {
      await env.CONTACT_MAIL.send(new EmailMessage(FROM_ADDRESS, recipient, raw));
    } catch (err) {
      logError('email_send_failed', { error: err instanceof Error ? err.message : String(err) });
      return Response.json({ error: 'Email send failed' }, { status: 502, headers });
    }
    return Response.json({ ok: true }, { status: 200, headers });
  },
};
