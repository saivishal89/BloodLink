import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const VALID_BLOOD_GROUPS = new Set(['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-']);
const MAX_JSON_BYTES = 7.5 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

const SYSTEM_PROMPT = `You are a medical blood-request extraction assistant.
Extract structured JSON from the provided blood requirement screenshot or text.
STRICT RULES:
1. NEVER invent missing information. Leave unknown fields as "" (or 1 if units not explicitly mentioned, and add "units_required" to uncertain_fields).
2. NEVER guess a blood group. If the message says "any blood group", "all groups", or does not specify one exact ABO/Rh group, leave "blood_group" as "" and add "blood_group" to "missing_fields".
3. Extract hospital_name, hospital_address, city, contact_name, contact_number, patient_name, reason, required_date, required_time, and urgency accurately from what is written.
4. Return ONLY valid JSON matching:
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
  "missing_fields": [],
  "uncertain_fields": [],
  "confidence": 0
}`;

function sanitizeText(val, maxLen = 200) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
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
      buf[0] === 0x52 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x46 &&
      buf[8] === 0x57 &&
      buf[9] === 0x45 &&
      buf[10] === 0x42 &&
      buf[11] === 0x50
    );
  }
  return false;
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_JSON_BYTES) {
        reject(new Error('Payload exceeds maximum 5 MB image limit.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(raw || '{}'));
      } catch {
        reject(new Error('Invalid JSON request body.'));
      }
    });
    req.on('error', reject);
  });
}

function groqScanPlugin(env) {
  return {
    name: 'bloodlink-groq-scan-middleware',
    configureServer(server) {
      server.middlewares.use('/api/ai/scan-request', async (req, res, next) => {
        if (req.method !== 'POST') {
          if (req.method === 'OPTIONS') {
            res.statusCode = 204;
            res.end();
            return;
          }
          next();
          return;
        }

        const groqApiKey = env.GROQ_API_KEY;
        if (!groqApiKey) {
          sendJson(res, 503, { error: 'GROQ_API_KEY is not configured in server .env.' });
          return;
        }

        try {
          const body = await readJsonBody(req);
          const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';
          const rawText = sanitizeText(body.text, 4000);

          let model = env.GROQ_TEXT_MODEL || 'openai/gpt-oss-120b';
          let messages = [];

          if (imageDataUrl) {
            const match = imageDataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
            if (!match) {
              sendJson(res, 400, {
                error: 'Unsupported image format. Upload a valid PNG, JPG, or WEBP screenshot.',
              });
              return;
            }
            const mimeType = match[1];
            const bytes = Buffer.from(match[2], 'base64');
            if (!ALLOWED_IMAGE_MIMES.has(mimeType) || bytes.length === 0 || bytes.length > 5 * 1024 * 1024) {
              sendJson(res, 400, { error: 'Image size must be between 1 byte and 5 MB.' });
              return;
            }
            if (!hasValidMagicBytes(bytes, mimeType)) {
              sendJson(res, 400, { error: 'Uploaded image file signature is invalid.' });
              return;
            }

            const configuredVision = String(env.GROQ_VISION_MODEL || '').trim();
            model =
              !configuredVision || /llama-4-maverick|llama-4-scout|llama-3\.2-.*-vision/i.test(configuredVision)
                ? 'qwen/qwen3.8-27b'
                : configuredVision;
            messages = [
              { role: 'system', content: SYSTEM_PROMPT },
              {
                role: 'user',
                content: [
                  {
                    type: 'text',
                    text: 'Read all text visible in this blood request screenshot and extract the exact JSON without guessing missing fields.',
                  },
                  { type: 'image_url', image_url: { url: imageDataUrl } },
                ],
              },
            ];
          } else if (rawText) {
            messages = [
              { role: 'system', content: SYSTEM_PROMPT },
              {
                role: 'user',
                content: `Extract the blood requirement details as JSON from this message without guessing missing fields:\n\n${rawText}`,
              },
            ];
          } else {
            sendJson(res, 400, { error: 'Provide an image screenshot or blood request text.' });
            return;
          }

          const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            signal: AbortSignal.timeout(25_000),
            headers: {
              Authorization: `Bearer ${groqApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model,
              temperature: 0,
              response_format: { type: 'json_object' },
              messages,
            }),
          });

          if (!groqRes.ok) {
            const errText = await groqRes.text().catch(() => '');
            sendJson(res, 502, {
              error: `Groq API returned HTTP ${groqRes.status}${errText ? `: ${errText.slice(0, 140)}` : ''
                }`,
            });
            return;
          }

          const groqData = await groqRes.json();
          const rawContent = groqData?.choices?.[0]?.message?.content || '{}';
          const parsed = JSON.parse(rawContent);

          const rawBg = sanitizeText(parsed.blood_group, 5).toUpperCase();
          const validBg = VALID_BLOOD_GROUPS.has(rawBg) ? rawBg : '';
          const missingFields = Array.isArray(parsed.missing_fields)
            ? parsed.missing_fields.map((f) => sanitizeText(f, 40)).filter(Boolean)
            : [];
          const uncertainFields = Array.isArray(parsed.uncertain_fields)
            ? parsed.uncertain_fields.map((f) => sanitizeText(f, 40)).filter(Boolean)
            : [];

          if (!validBg && !missingFields.includes('blood_group')) {
            missingFields.push('blood_group');
          }

          const safeUrgency = ['critical', 'urgent', 'normal'].includes(
            sanitizeText(parsed.urgency, 16).toLowerCase()
          )
            ? sanitizeText(parsed.urgency, 16).toLowerCase()
            : 'urgent';

          const parsedUnits = Number(parsed.units_required);
          const safeUnits = Number.isFinite(parsedUnits)
            ? Math.min(10, Math.max(1, Math.round(parsedUnits)))
            : 1;

          const parsedConfidence = Number(parsed.confidence);
          const safeConfidence = Number.isFinite(parsedConfidence)
            ? Math.min(100, Math.max(0, Math.round(parsedConfidence)))
            : 75;

          sendJson(res, 200, {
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
            missing_fields: missingFields,
            uncertain_fields: uncertainFields,
            confidence: safeConfidence,
            mode: 'groq_live',
            model_used: model,
            notice: `Extracted live via Groq (${model}). Review any highlighted fields before sending.`,
          });
        } catch (err) {
          sendJson(res, 500, {
            error: err instanceof Error ? err.message : 'Groq AI extraction failed.',
          });
        }
      });
    },
  };
}

function localSyncPlugin() {
  const storePath = path.resolve(process.cwd(), '.bloodlink-sync-store.json');
  const emptyStore = () => ({
    donors: [],
    requests: [],
    requestUnits: [],
    donations: [],
    statusHistory: [],
    locationSessions: [],
    notifications: [],
    verifications: [],
    certificates: [],
  });

  const loadStore = () => {
    try {
      if (!fs.existsSync(storePath)) return emptyStore();
      const raw = fs.readFileSync(storePath, 'utf8');
      return { ...emptyStore(), ...JSON.parse(raw || '{}') };
    } catch {
      return emptyStore();
    }
  };

  const saveStore = (store) => {
    try {
      fs.writeFileSync(storePath, JSON.stringify(store), 'utf8');
    } catch {
      // ignore disk persistence failures
    }
  };

  const upsertById = (arr, items) => {
    const map = new Map((arr || []).map((x) => [x.id, x]));
    for (const item of items || []) {
      if (item && item.id) {
        map.set(item.id, { ...(map.get(item.id) || {}), ...item });
      }
    }
    return Array.from(map.values());
  };

  return {
    name: 'bloodlink-local-sync-middleware',
    configureServer(server) {
      server.middlewares.use('/api/sync', async (req, res, next) => {
        if (req.method === 'GET') {
          sendJson(res, 200, loadStore());
          return;
        }
        if (req.method === 'POST') {
          try {
            const body = await readJsonBody(req);
            const store = loadStore();
            const keys = [
              'donors',
              'requests',
              'requestUnits',
              'donations',
              'statusHistory',
              'locationSessions',
              'notifications',
              'verifications',
              'certificates',
            ];
            for (const key of keys) {
              if (Array.isArray(body[key])) {
                store[key] = upsertById(store[key], body[key]);
              }
            }
            saveStore(store);
            sendJson(res, 200, store);
          } catch (err) {
            sendJson(res, 400, {
              error: err instanceof Error ? err.message : 'Invalid sync payload.',
            });
          }
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  console.info('[BloodLink Build] Firebase env present:', {
    apiKey: Boolean((env.VITE_FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || '').trim()),
    projectId: Boolean((env.VITE_FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || '').trim()),
    appId: Boolean((env.VITE_FIREBASE_APP_ID || process.env.VITE_FIREBASE_APP_ID || '').trim()),
  });
  return {
    plugins: [react(), groqScanPlugin(env), localSyncPlugin()],
  };
});
