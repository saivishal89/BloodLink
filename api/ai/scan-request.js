// Root Vercel Serverless fallback for POST /api/ai/scan-request (ESM).
// Ensures standalone Vite deployments also return valid JSON instead of index.html.
const VALID_BLOOD_GROUPS = new Set(['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

function sanitizeText(val, maxLen = 200) {
  if (typeof val !== 'string') return '';
  const cleaned = val.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  if (/^(null|undefined|n\/a|none)$/i.test(cleaned)) return '';
  return cleaned.slice(0, maxLen);
}

function normalizeBloodGroup(raw) {
  const s = sanitizeText(raw, 24)
    .toUpperCase()
    .replace(/POSITIVE|\+?VE|POS/g, '+')
    .replace(/NEGATIVE|-VE|NEG/g, '-')
    .replace(/\s+/g, '');
  const m = s.match(/^(AB|A|B|O)([+-])$/);
  return m ? `${m[1]}${m[2]}` : '';
}

function hasValidMagicBytes(buf, mimeType) {
  if (!buf || buf.length < 12) return false;
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
      buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
    );
  }
  return false;
}

const SYSTEM_PROMPT = `You are a high-precision medical blood-request extraction assistant.
Read EVERY line of the uploaded WhatsApp screenshot, hospital slip, poster, or text message and return accurate structured JSON.
STRICT RULES:
1. NEVER invent missing information. Leave unknown fields as "" (never output null).
2. Normalize blood group aliases (e.g. "B+ve", "B positive") to exactly one of: O+, O-, A+, A-, B+, B-, AB+, AB-. Otherwise leave "" and include "blood_group" in missing_fields.
3. Extract hospital_name separately from hospital_address and city.
4. Return ONLY valid JSON matching:
{"patient_name":"","blood_group":"","units_required":1,"hospital_name":"","hospital_address":"","city":"","reason":"","required_date":"","required_time":"","urgency":"normal","contact_name":"","contact_number":"","additional_instructions":"","missing_fields":[],"uncertain_fields":[],"confidence":0}`;

function jsonResponse(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.end(JSON.stringify(payload));
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'POST') {
    jsonResponse(res, 405, { error: 'Method not allowed. Use POST.', status: 'error' });
    return;
  }

  const groqApiKey = process.env.GROQ_API_KEY;
  if (!groqApiKey) {
    jsonResponse(res, 503, { error: 'GROQ_API_KEY is not configured in server environment.' });
    return;
  }

  if (process.env.NODE_ENV === 'production') {
    const authHeader = String(req.headers.authorization || '');
    if (!authHeader.startsWith('Bearer ')) {
      jsonResponse(res, 401, { error: 'Authentication required for live AI scanning.' });
      return;
    }
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';
    const rawText = sanitizeText(body.text, 4000);

    let model = process.env.GROQ_TEXT_MODEL || 'openai/gpt-oss-120b';
    let messages;

    if (imageDataUrl) {
      const match = imageDataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        jsonResponse(res, 400, { error: 'Unsupported image format. Upload PNG, JPG, or WEBP.' });
        return;
      }
      const mimeType = match[1];
      const bytes = Buffer.from(match[2], 'base64');
      if (!ALLOWED_MIMES.has(mimeType) || bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
        jsonResponse(res, 400, { error: 'Image size must be between 1 byte and 5 MB.' });
        return;
      }
      if (!hasValidMagicBytes(bytes, mimeType)) {
        jsonResponse(res, 400, { error: 'Uploaded file signature does not match declared MIME type.' });
        return;
      }
      const DEFAULT_VISION_MODEL = 'qwen/qwen3.8-27b';
      const DEPRECATED_VISION_RE = /llama-4-maverick|llama-4-scout|llama-3\.2-.*-vision/i;
      const configuredVision = String(process.env.GROQ_VISION_MODEL || '').trim();
      model =
        !configuredVision || DEPRECATED_VISION_RE.test(configuredVision)
          ? DEFAULT_VISION_MODEL
          : configuredVision;
      messages = [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Extract all visible blood requirement details as JSON without guessing missing fields.' },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ],
        },
      ];
    } else if (rawText) {
      messages = [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `Extract blood requirement details as JSON without guessing missing fields:\n\n${rawText}` },
      ];
    } else {
      jsonResponse(res, 400, { error: 'Provide an image screenshot or blood request text.' });
      return;
    }

    const callGroq = (targetModel) =>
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
      const fallbackModel = imageDataUrl ? 'qwen/qwen3.8-27b' : 'openai/gpt-oss-120b';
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
              : 'AI extraction provider returned an error. Please retry or use manual entry.';
      jsonResponse(res, 502, { error: friendlyError });
      return;
    }

    const groqData = await groqRes.json();
    const rawContent = String(groqData?.choices?.[0]?.message?.content || '{}')
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/^```(?:json)?\s*|\s*```$/gi, '')
      .trim();
    const parsed = JSON.parse(rawContent);
    const validBg = VALID_BLOOD_GROUPS.has(normalizeBloodGroup(parsed.blood_group))
      ? normalizeBloodGroup(parsed.blood_group)
      : '';
    const missingFields = Array.isArray(parsed.missing_fields)
      ? parsed.missing_fields.map((f) => sanitizeText(f, 40)).filter(Boolean)
      : [];
    const uncertainFields = Array.isArray(parsed.uncertain_fields)
      ? parsed.uncertain_fields.map((f) => sanitizeText(f, 40)).filter(Boolean)
      : [];
    if (!validBg && !missingFields.includes('blood_group')) missingFields.push('blood_group');

    const safeUrgency = ['critical', 'urgent', 'normal'].includes(
      sanitizeText(parsed.urgency, 16).toLowerCase()
    )
      ? sanitizeText(parsed.urgency, 16).toLowerCase()
      : 'normal';
    const unitsNum = Number(parsed.units_required);
    const confNum = Number(parsed.confidence);

    jsonResponse(res, 200, {
      patient_name: sanitizeText(parsed.patient_name, 120),
      blood_group: validBg,
      units_required: Number.isFinite(unitsNum) ? Math.min(10, Math.max(1, Math.round(unitsNum))) : 1,
      hospital_name: sanitizeText(parsed.hospital_name, 180),
      hospital_address: sanitizeText(parsed.hospital_address, 240),
      city: sanitizeText(parsed.city, 80),
      reason: sanitizeText(parsed.reason, 240),
      required_date: sanitizeText(parsed.required_date, 20),
      required_time: sanitizeText(parsed.required_time, 20),
      urgency: safeUrgency,
      contact_name: sanitizeText(parsed.contact_name, 120),
      contact_number: sanitizeText(parsed.contact_number, 32),
      additional_instructions: sanitizeText(parsed.additional_instructions, 240),
      missing_fields: missingFields,
      uncertain_fields: uncertainFields,
      confidence: Number.isFinite(confNum) ? Math.min(100, Math.max(0, Math.round(confNum))) : 0,
      extractionStatus: validBg && (parsed.hospital_name || parsed.patient_name) ? 'success' : 'partial',
      mode: 'groq_live',
    });
  } catch (err) {
    console.error('OCR scan error:', err instanceof Error ? err.message : 'unknown');
    jsonResponse(res, 500, { error: 'Unable to process uploaded request. Please retry or use manual entry.' });
  }
}
