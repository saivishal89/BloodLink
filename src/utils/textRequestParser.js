import { isValidBloodGroup } from './compatibility';

const WORD_BLOOD_PATTERNS = [
  [/\bAB\s*\+/i, 'AB+'],
  [/\bAB\s*-/i, 'AB-'],
  [/\bAB\s*(?:positive|pos|\+ve)\b/i, 'AB+'],
  [/\bAB\s*(?:negative|neg|-ve)\b/i, 'AB-'],
  [/\b(O|A|B)\s*(?:positive|pos|\+ve)\b/i, (m) => `${m[1].toUpperCase()}+`],
  [/\b(O|A|B)\s*(?:negative|neg|-ve)\b/i, (m) => `${m[1].toUpperCase()}-`],
  [/\b(O|A|B)\s*([+-])(?=\s|$|[,.;:)])/i, (m) => `${m[1].toUpperCase()}${m[2]}`],
];

function extractBloodGroup(text) {
  if (/any\s+blood\s+group/i.test(text)) {
    return '';
  }
  for (const [regex, resolver] of WORD_BLOOD_PATTERNS) {
    const match = text.match(regex);
    if (match) {
      const candidate = typeof resolver === 'function' ? resolver(match) : resolver;
      if (isValidBloodGroup(candidate)) return candidate;
    }
  }
  return '';
}

function cleanLine(val) {
  return String(val || '')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Deterministic parser for real blood request WhatsApp/SMS text.
 * Never invents missing fields or guesses an unspecified blood group.
 */
export function parseBloodRequestText(rawText, mode = 'text_parsed') {
  const text = String(rawText || '').replace(/\r/g, '');
  const lines = text
    .split('\n')
    .map((l) => cleanLine(l))
    .filter(Boolean);

  let patientName = '';
  let hospitalName = '';
  let hospitalAddress = '';
  let city = '';
  let reason = '';
  let contactName = '';
  let contactNumber = '';
  let requiredDate = '';
  let requiredTime = '';

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const nextLine = lines[i + 1] && !lines[i + 1].includes(':') ? lines[i + 1] : '';

    if (/^patient(?:\s*name)?\s*:/i.test(line)) {
      patientName = cleanLine(line.split(':').slice(1).join(':')) || nextLine;
    } else if (/^(?:location|hospital(?:\s*name)?)\s*:/i.test(line)) {
      const val = cleanLine(line.split(':').slice(1).join(':')) || nextLine;
      const parts = val.split(',').map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        hospitalName = parts[0];
        hospitalAddress = parts.slice(1).join(', ');
        city = parts[parts.length - 1];
      } else {
        hospitalName = val;
      }
    } else if (/^(?:address|hospital\s*address)\s*:/i.test(line)) {
      hospitalAddress = cleanLine(line.split(':').slice(1).join(':')) || nextLine;
    } else if (/^(?:contact\s*person|contact\s*name)\s*:/i.test(line)) {
      contactName = cleanLine(line.split(':').slice(1).join(':')) || nextLine;
    } else if (/^(?:contact\s*number|phone|mobile|call)\s*:/i.test(line)) {
      contactNumber = cleanLine(line.split(':').slice(1).join(':')) || nextLine;
    } else if (/^(?:reason|diagnosis|condition)\s*:/i.test(line)) {
      reason = cleanLine(line.split(':').slice(1).join(':')) || nextLine;
    } else if (/^(?:required\s*by|date)\s*:/i.test(line)) {
      requiredDate = cleanLine(line.split(':').slice(1).join(':')) || nextLine;
    }
  }

  if (!contactNumber) {
    const phoneMatch = text.match(/(?:\+91[\s-]?)?[6-9]\d{9}\b/);
    if (phoneMatch) contactNumber = phoneMatch[0].trim();
  }

  const bloodGroup = extractBloodGroup(text);

  let unitsRequired = 1;
  const uncertainFields = [];
  const unitsMatch = text.match(/(\d+)\s*(?:unit|units|bag|bags|pint|pints)\b/i);
  if (unitsMatch) {
    unitsRequired = Math.min(10, Math.max(1, Number(unitsMatch[1]) || 1));
  } else {
    uncertainFields.push('units_required');
  }

  const urgency = /critical|immediate|icu|emergency/i.test(text)
    ? 'critical'
    : /urgent|today|asap/i.test(text)
    ? 'urgent'
    : 'normal';

  const missingFields = [];
  if (!patientName) missingFields.push('patient_name');
  if (!bloodGroup) missingFields.push('blood_group');
  if (!hospitalName) missingFields.push('hospital_name');
  if (!hospitalAddress) missingFields.push('hospital_address');
  if (!contactName) missingFields.push('contact_name');
  if (!contactNumber) missingFields.push('contact_number');

  const presentCount = 6 - missingFields.length;
  const confidence = Math.round((presentCount / 6) * 100);

  return {
    patient_name: patientName,
    blood_group: bloodGroup,
    units_required: unitsRequired,
    hospital_name: hospitalName,
    hospital_address: hospitalAddress,
    city,
    reason,
    required_date: requiredDate,
    required_time: requiredTime,
    urgency,
    contact_name: contactName,
    contact_number: contactNumber,
    missing_fields: missingFields,
    uncertain_fields: uncertainFields,
    confidence,
    mode,
  };
}
