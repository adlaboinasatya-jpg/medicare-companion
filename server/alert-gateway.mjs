/**
 * MediCare Companion — Multi-Server Automatic Alert Gateway
 *
 * Automatically sends REAL SMS, REAL WhatsApp messages, and optional automated
 * Voice Phone Calls to the registered family member contact when a patient does
 * not press TAKEN within 5 minutes — with ZERO button presses by the patient.
 *
 * Deploy to 2+ independent server regions (e.g. Render + Railway / Fly.io) for
 * zero-crash multi-server failover.
 *
 * Security controls:
 *  - Strong 256-bit API key verification using crypto.timingSafeEqual
 *  - Zero-downtime dual API key rotation (PRIMARY + SECONDARY)
 *  - Optional HMAC-SHA256 request signing + replay window check
 *  - Per-IP sliding-window rate limiting
 *  - Strict CORS origin allowlist & security response headers
 *  - Strict E.164 phone validation & bounded JSON payload size
 */

import http from 'node:http';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT || 8787);
const SERVER_REGION = process.env.SERVER_REGION || 'primary-in-1';
const ALLOWED_ORIGINS = (
  process.env.ALLOWED_ORIGINS || 'https://adlaboinasatya-jpg.github.io'
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const API_KEYS = [
  process.env.ALERT_API_KEY,
  process.env.ALERT_API_KEY_SECONDARY,
].filter((k) => typeof k === 'string' && k.length >= 32);

const HMAC_SECRET = process.env.ALERT_HMAC_SECRET || '';
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 30);
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
const MAX_BODY_BYTES = 8 * 1024;

const ipBuckets = new Map();

function timingSafeMatch(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string') return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isAuthorizedApiKey(keyHeader) {
  if (API_KEYS.length === 0 || !keyHeader) return false;
  return API_KEYS.some((validKey) => timingSafeMatch(keyHeader, validKey));
}

function verifyHmacSignature(rawBody, timestampHeader, signatureHeader) {
  if (!HMAC_SECRET) return true;
  if (!timestampHeader || !signatureHeader) return false;
  const ts = Number(timestampHeader);
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > 5 * 60_000) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', HMAC_SECRET)
    .update(`${timestampHeader}.${rawBody}`)
    .digest('hex');
  return timingSafeMatch(signatureHeader, expected);
}

function checkRateLimit(ip) {
  const now = Date.now();
  const list = (ipBuckets.get(ip) || []).filter(
    (t) => now - t < RATE_LIMIT_WINDOW_MS
  );
  if (list.length >= RATE_LIMIT_MAX) {
    ipBuckets.set(ip, list);
    return false;
  }
  list.push(now);
  ipBuckets.set(ip, list);
  return true;
}

function setSecurityHeaders(res, origin) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader(
    'Strict-Transport-Security',
    'max-age=63072000; includeSubDomains; preload'
  );
  res.setHeader('X-Server-Region', SERVER_REGION);

  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, X-API-Key, X-Timestamp, X-Signature'
  );
}

function sendJson(res, statusCode, payload, origin) {
  setSecurityHeaders(res, origin);
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function isValidE164(phone) {
  return typeof phone === 'string' && /^\+[1-9]\d{6,14}$/.test(phone.trim());
}

function escapeXml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function dispatchTwilioMessage(channel, toPhone, message) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const fromSms = process.env.TWILIO_SMS_FROM;
  const fromWa = process.env.TWILIO_WHATSAPP_FROM;

  if (!sid || !token) {
    return { delivered: false, reason: 'twilio_not_configured' };
  }

  const from = channel === 'whatsapp' ? fromWa : fromSms;
  const to = channel === 'whatsapp' ? `whatsapp:${toPhone}` : toPhone;
  if (!from) {
    return { delivered: false, reason: `${channel}_sender_missing` };
  }

  const form = new URLSearchParams({ From: from, To: to, Body: message });
  const auth = Buffer.from(`${sid}:${token}`).toString('base64');

  const resp = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    }
  );

  return { delivered: resp.ok, status: resp.status };
}

async function dispatchMetaWhatsApp(toPhone, message) {
  const token = process.env.META_WHATSAPP_TOKEN;
  const phoneNumberId = process.env.META_WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    return { delivered: false, reason: 'meta_whatsapp_not_configured' };
  }

  const toDigits = toPhone.replace(/\D/g, '');
  const resp = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: toDigits,
        type: 'text',
        text: { body: message },
      }),
    }
  );

  return { delivered: resp.ok, status: resp.status };
}

async function dispatchTwilioVoiceCall(toPhone, message) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const fromVoice = process.env.TWILIO_VOICE_FROM || process.env.TWILIO_SMS_FROM;

  if (!sid || !token || !fromVoice) {
    return { delivered: false, reason: 'voice_not_configured' };
  }

  const twiml = `<Response><Say voice="Polly.Aditi" language="en-IN">${escapeXml(
    message
  )}</Say><Pause length="1"/><Say voice="Polly.Aditi" language="en-IN">Repeating alert. ${escapeXml(
    message
  )}</Say></Response>`;

  const form = new URLSearchParams({
    From: fromVoice,
    To: toPhone,
    Twiml: twiml,
  });
  const auth = Buffer.from(`${sid}:${token}`).toString('base64');

  const resp = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Calls.json`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    }
  );

  return { delivered: resp.ok, status: resp.status };
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  const ip =
    (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim() ||
    req.socket.remoteAddress ||
    'unknown';

  if (req.method === 'OPTIONS') {
    setSecurityHeaders(res, origin);
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    sendJson(
      res,
      200,
      {
        status: 'ok',
        region: SERVER_REGION,
        uptimeSeconds: Math.floor(process.uptime()),
      },
      origin
    );
    return;
  }

  if (req.method !== 'POST' || req.url !== '/api/v1/alerts/missed-dose') {
    sendJson(res, 404, { error: 'Not found' }, origin);
    return;
  }

  if (!checkRateLimit(ip)) {
    sendJson(res, 429, { error: 'Rate limit exceeded. Try again shortly.' }, origin);
    return;
  }

  const apiKey = req.headers['x-api-key'];
  if (!isAuthorizedApiKey(typeof apiKey === 'string' ? apiKey : '')) {
    sendJson(res, 401, { error: 'Unauthorized API key' }, origin);
    return;
  }

  let rawBody = '';
  let byteCount = 0;
  try {
    for await (const chunk of req) {
      byteCount += chunk.length;
      if (byteCount > MAX_BODY_BYTES) {
        sendJson(res, 413, { error: 'Payload too large' }, origin);
        return;
      }
      rawBody += chunk.toString('utf8');
    }
  } catch {
    sendJson(res, 400, { error: 'Malformed request stream' }, origin);
    return;
  }

  if (
    !verifyHmacSignature(
      rawBody,
      req.headers['x-timestamp']?.toString(),
      req.headers['x-signature']?.toString()
    )
  ) {
    sendJson(res, 401, { error: 'Invalid request signature' }, origin);
    return;
  }

  let body;
  try {
    body = JSON.parse(rawBody);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON body' }, origin);
    return;
  }

  const familyPhone = typeof body.familyPhone === 'string' ? body.familyPhone.trim() : '';
  const message =
    typeof body.message === 'string'
      ? body.message.replace(/[<>]/g, '').trim().slice(0, 320)
      : '';
  const includeVoiceCall = Boolean(body.includeVoiceCall);

  if (!isValidE164(familyPhone) || message.length < 10) {
    sendJson(
      res,
      422,
      { error: 'Valid E.164 familyPhone (+countrycode...) and message are required.' },
      origin
    );
    return;
  }

  // Automatic parallel delivery: SMS + WhatsApp (Twilio or Meta fallback) + optional Phone Call
  const [smsResult, twilioWa, voiceResult] = await Promise.all([
    dispatchTwilioMessage('sms', familyPhone, message),
    dispatchTwilioMessage('whatsapp', familyPhone, message),
    includeVoiceCall
      ? dispatchTwilioVoiceCall(familyPhone, message)
      : Promise.resolve({ delivered: false, reason: 'disabled' }),
  ]);

  let whatsappResult = twilioWa;
  if (!whatsappResult.delivered) {
    const metaWa = await dispatchMetaWhatsApp(familyPhone, message);
    if (metaWa.delivered) {
      whatsappResult = metaWa;
    }
  }

  sendJson(
    res,
    200,
    {
      ok: true,
      region: SERVER_REGION,
      channels: {
        sms: smsResult,
        whatsapp: whatsappResult,
        voiceCall: voiceResult,
      },
    },
    origin
  );
});

server.listen(PORT, () => {
  console.log(
    `[MediCare Alert Gateway] Region=${SERVER_REGION} listening on port ${PORT}`
  );
});
