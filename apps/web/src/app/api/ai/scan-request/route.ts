import { NextRequest, NextResponse } from 'next/server';
import { isValidBloodGroup } from '@/lib/compatibility';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { AiExtractionResult } from '@/types/bloodlink';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const JSON_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'Content-Type': 'application/json; charset=utf-8',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

export async function GET() {
  return NextResponse.json(
    {
      error: 'Method not allowed. Send a POST request with imageDataUrl or text.',
      status: 'error',
    },
    { status: 405, headers: JSON_HEADERS }
  );
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

function hasValidMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 12) return false;
  if (mimeType === 'image/png') {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  if (mimeType === 'application/pdf') {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
  }
  return false;
}

function sanitizeText(val: unknown, maxLen = 200): string {
  if (typeof val !== 'string') return '';
  const cleaned = val.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  if (/^(null|undefined|n\/a|none)$/i.test(cleaned)) return '';
  return cleaned.slice(0, maxLen);
}

function normalizeBloodGroup(raw: unknown): string {
  const s = sanitizeText(raw, 24)
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .replace(/POSITIVE|\+?VE/g, '+')
    .replace(/NEGATIVE|-VE|NEG/g, '-')
    .replace(/POS/g, '+')
    .replace(/\s+/g, '');
  const m = s.match(/^(AB|A|B|O)([+-])$/);
  return m ? `${m[1]}${m[2]}` : '';
}

function isOriginAllowed(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  const host = req.headers.get('host');
  const allowedEnv = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim())
    : [];
  try {
    const parsedOrigin = new URL(origin);
    if (host && parsedOrigin.host === host) return true;
    return allowedEnv.includes(origin);
  } catch {
    return false;
  }
}

const SYSTEM_PROMPT = `You are a high-precision medical blood-request extraction assistant.
Carefully read EVERY line of the uploaded WhatsApp screenshot, hospital slip, poster, or text message and return accurate structured JSON.
STRICT RULES:
1. NEVER invent missing information. Leave unknown fields as "" (never output null). Only set units_required to 1 if not explicitly stated, and add "units_required" to uncertain_fields.
2. NEVER guess a blood group. If text says "B+ve", "B positive", "B+", "O negative", "O-ve", "AB pos", etc., normalize it to exactly one of: O+, O-, A+, A-, B+, B-, AB+, AB-. If it says "any blood group" or does not specify one exact ABO/Rh group, leave "" and add "blood_group" to missing_fields.
3. Extract hospital_name separately from hospital_address and city. Put any ward/bed/platelets/PRBC/attender details into reason or additional_instructions.
4. Keep contact_number digits clean (10 digits for Indian mobile numbers, or full number if international).
5. Convert urgency hints ("urgent", "asap", "emergency", "immediately", "critical", "life threatening", "icu") accurately to "critical" or "urgent", else "normal".
6. Return ONLY valid JSON matching:
{
  "patient_name": "",
  "blood_group": "",
  "units_required": 1,
  "hospital_name": "",
  "hospital_address": "",
  "city": "",
  "reason": "",
  "required_date": "",
  "required_time": "",
  "urgency": "normal",
  "contact_name": "",
  "contact_number": "",
  "additional_instructions": "",
  "missing_fields": [],
  "uncertain_fields": [],
  "confidence": 0
}`;

export async function POST(req: NextRequest) {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  try {
    if (!isOriginAllowed(req)) {
      return NextResponse.json(
        { error: 'Cross-origin request blocked.' },
        { status: 403, headers: noStoreHeaders }
      );
    }

    const clientIp = getClientIp(req.headers);
    const rate = checkRateLimit(`ai-scan:${clientIp}`, 12, 60_000);
    if (!rate.allowed) {
      const retryAfter = Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000));
      return NextResponse.json(
        { error: 'Too many scan requests. Please wait before retrying.' },
        {
          status: 429,
          headers: {
            ...noStoreHeaders,
            'Retry-After': String(retryAfter),
          },
        }
      );
    }

    const groqApiKey = process.env.GROQ_API_KEY;
    const enforceAuth =
      process.env.NODE_ENV === 'production' || process.env.REQUIRE_API_AUTH === 'true';

    if (enforceAuth && groqApiKey) {
      const authHeader = req.headers.get('authorization');
      const hasSessionCookie =
        req.cookies.has('sb-access-token') ||
        req.cookies.getAll().some((c) => c.name.includes('auth-token'));
      if (!authHeader?.startsWith('Bearer ') && !hasSessionCookie) {
        return NextResponse.json(
          { error: 'Authentication required for live AI scanning.' },
          { status: 401, headers: noStoreHeaders }
        );
      }
    }

    if (!groqApiKey) {
      return NextResponse.json(
        { error: 'GROQ_API_KEY is not configured in server environment.' },
        { status: 503, headers: noStoreHeaders }
      );
    }

    const contentType = req.headers.get('content-type') || '';
    let dataUri = '';
    let rawTextInput = '';

    if (contentType.includes('application/json')) {
      const jsonBody = await req.json();
      const imageDataUrl =
        typeof jsonBody?.imageDataUrl === 'string' ? jsonBody.imageDataUrl : '';
      rawTextInput = sanitizeText(jsonBody?.text, 4000);

      if (imageDataUrl) {
        const match = imageDataUrl.match(
          /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/
        );
        if (!match) {
          return NextResponse.json(
            { error: 'Unsupported image format. Upload PNG, JPG, or WEBP.' },
            { status: 400, headers: noStoreHeaders }
          );
        }
        const mimeType = match[1];
        const fileBytes = new Uint8Array(Buffer.from(match[2], 'base64'));
        if (fileBytes.length <= 0 || fileBytes.length > MAX_FILE_BYTES) {
          return NextResponse.json(
            { error: 'Invalid file size. Allowed range is 1 byte to 5 MB.' },
            { status: 400, headers: noStoreHeaders }
          );
        }
        if (!hasValidMagicBytes(fileBytes, mimeType)) {
          return NextResponse.json(
            { error: 'Uploaded file signature does not match declared MIME type.' },
            { status: 400, headers: noStoreHeaders }
          );
        }
        dataUri = imageDataUrl;
      }
    } else {
      const formData = await req.formData();
      const file = formData.get('file');
      rawTextInput = sanitizeText(formData.get('text'), 4000);

      if (file && file instanceof File) {
        if (!ALLOWED_MIME_TYPES.has(file.type)) {
          return NextResponse.json(
            { error: 'Unsupported file type. Upload PNG, JPG, WEBP, or PDF.' },
            { status: 400, headers: noStoreHeaders }
          );
        }
        if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
          return NextResponse.json(
            { error: 'Invalid file size. Allowed range is 1 byte to 5 MB.' },
            { status: 400, headers: noStoreHeaders }
          );
        }
        const buffer = await file.arrayBuffer();
        const fileBytes = new Uint8Array(buffer);
        if (!hasValidMagicBytes(fileBytes, file.type)) {
          return NextResponse.json(
            { error: 'Uploaded file signature does not match declared MIME type.' },
            { status: 400, headers: noStoreHeaders }
          );
        }
        if (file.type.startsWith('image/')) {
          const base64 = Buffer.from(fileBytes).toString('base64');
          dataUri = `data:${file.type};base64,${base64}`;
        }
      }
    }

    if (dataUri || rawTextInput) {
      const DEFAULT_VISION_MODEL = 'qwen/qwen3.8-27b';
      const DEFAULT_TEXT_MODEL = 'openai/gpt-oss-120b';
      const DEPRECATED_VISION_RE = /llama-4-maverick|llama-4-scout|llama-3\.2-.*-vision/i;
      const configuredVision = (process.env.GROQ_VISION_MODEL || '').trim();
      const model = dataUri
        ? !configuredVision || DEPRECATED_VISION_RE.test(configuredVision)
          ? DEFAULT_VISION_MODEL
          : configuredVision
        : (process.env.GROQ_TEXT_MODEL || DEFAULT_TEXT_MODEL).trim() || DEFAULT_TEXT_MODEL;

      const messages = dataUri
        ? [
            { role: 'system', content: SYSTEM_PROMPT },
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: 'Extract all visible blood requirement details as JSON without guessing missing fields.',
                },
                { type: 'image_url', image_url: { url: dataUri } },
              ],
            },
          ]
        : [
            { role: 'system', content: SYSTEM_PROMPT },
            {
              role: 'user',
              content: `Extract the blood requirement details as JSON without guessing missing fields:\n\n${rawTextInput}`,
            },
          ];

      const callGroq = (targetModel: string) =>
        fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          signal: AbortSignal.timeout(25_000),
          headers: {
            Authorization: `Bearer ${groqApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: targetModel,
            temperature: 0,
            response_format: { type: 'json_object' },
            messages,
          }),
        });

      let groqRes = await callGroq(model);
      let groqErrText = '';
      if (!groqRes.ok) {
        groqErrText = await groqRes.text().catch(() => '');
        const fallbackModel = dataUri ? DEFAULT_VISION_MODEL : DEFAULT_TEXT_MODEL;
        if (
          model !== fallbackModel &&
          (groqRes.status === 404 || /model_decommissioned|model_not_found|decommissioned/i.test(groqErrText))
        ) {
          groqRes = await callGroq(fallbackModel);
          groqErrText = groqRes.ok ? '' : await groqRes.text().catch(() => '');
        }
      }

      if (!groqRes.ok) {
        console.error('Groq API error:', groqRes.status, model, groqErrText.slice(0, 300));
        const friendlyError =
          groqRes.status === 401
            ? 'AI scanner service authentication failed. Please contact the administrator or use manual entry.'
            : groqRes.status === 429
              ? 'AI scanner is busy (rate limit reached). Please wait a few seconds and retry.'
              : groqRes.status === 400
                ? 'AI scanner could not read this image format. Try a clearer JPG/PNG or use manual entry.'
                : 'AI scanner provider returned an error. Please retry or use manual entry.';
        return NextResponse.json(
          { error: friendlyError },
          { status: 502, headers: noStoreHeaders }
        );
      }

      const groqData = await groqRes.json();
      const rawContent = String(groqData?.choices?.[0]?.message?.content || '{}')
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/^```(?:json)?\s*|\s*```$/gi, '')
        .trim();
      let parsed: Partial<AiExtractionResult>;
      try {
        parsed = JSON.parse(rawContent) as Partial<AiExtractionResult>;
      } catch {
        return NextResponse.json(
          { error: 'AI response was not valid JSON. Please retry or use manual entry.' },
          { status: 502, headers: noStoreHeaders }
        );
      }

      const rawGroup = normalizeBloodGroup(parsed.blood_group);
      const validBg = isValidBloodGroup(rawGroup) ? rawGroup : '';
      const uncertainFields = Array.isArray(parsed.uncertain_fields)
        ? parsed.uncertain_fields.map((f) => sanitizeText(f, 40)).filter(Boolean)
        : [];
      const missingFields = Array.isArray(parsed.missing_fields)
        ? parsed.missing_fields.map((f) => sanitizeText(f, 40)).filter(Boolean)
        : [];
      if (!validBg) {
        if (!uncertainFields.includes('blood_group')) uncertainFields.push('blood_group');
        if (!missingFields.includes('blood_group')) missingFields.push('blood_group');
      }

      const allowedUrgency = new Set(['critical', 'urgent', 'normal']);
      const rawUrgency = sanitizeText(parsed.urgency, 16).toLowerCase();
      const safeUrgency = allowedUrgency.has(rawUrgency)
        ? (rawUrgency as AiExtractionResult['urgency'])
        : 'normal';

      const parsedUnits = Number(parsed.units_required);
      const safeUnits = Number.isFinite(parsedUnits)
        ? Math.min(10, Math.max(1, Math.round(parsedUnits)))
        : 1;

      const parsedConfidence = Number(parsed.confidence);
      const safeConfidence = Number.isFinite(parsedConfidence)
        ? Math.min(100, Math.max(0, Math.round(parsedConfidence)))
        : 0;

      const extractedPayload = {
        patient_name: sanitizeText(parsed.patient_name, 120),
        blood_group: validBg,
        units_required: safeUnits,
        hospital_name: sanitizeText(parsed.hospital_name, 180),
        hospital_address: sanitizeText(parsed.hospital_address, 240),
        city: sanitizeText(parsed.city, 80),
        reason: sanitizeText(parsed.reason, 240),
        required_date: sanitizeText(parsed.required_date, 20),
        required_time: sanitizeText(parsed.required_time, 20),
        urgency: safeUrgency,
        contact_name: sanitizeText(parsed.contact_name, 120),
        contact_number: sanitizeText(parsed.contact_number, 32),
        additional_instructions: sanitizeText(
          (parsed as Record<string, unknown>).additional_instructions,
          240
        ),
        missing_fields: missingFields,
        uncertain_fields: uncertainFields,
        confidence: safeConfidence,
        extractionStatus:
          validBg && (parsed.hospital_name || parsed.patient_name) ? 'success' : 'partial',
        mode: 'groq_live',
      };

      return NextResponse.json(extractedPayload, { status: 200, headers: JSON_HEADERS });
    }

    return NextResponse.json(
      { error: 'Provide an image screenshot or blood request text.' },
      { status: 400, headers: noStoreHeaders }
    );
  } catch (err) {
    console.error('AI scan-request error:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { error: 'Unable to process uploaded request. Please retry or use manual entry.' },
      { status: 500, headers: noStoreHeaders }
    );
  }
}
