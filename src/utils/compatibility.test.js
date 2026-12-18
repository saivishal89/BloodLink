import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLOOD_GROUPS,
  getCompatibleDonorGroups,
  isDonorCompatible,
  isValidBloodGroup,
} from './compatibility.js';
import { sanitizePhone, sanitizeText } from './sanitize.js';
import { estimateEtaMinutes, haversineDistanceKm } from './geo.js';

test('validates all 8 ABO/Rh blood groups and rejects invalid groups', () => {
  assert.equal(BLOOD_GROUPS.length, 8);
  for (const bg of BLOOD_GROUPS) {
    assert.equal(isValidBloodGroup(bg), true);
  }
  assert.equal(isValidBloodGroup('X+'), false);
  assert.equal(isValidBloodGroup(''), false);
});

test('enforces medically validated ABO/Rh donor compatibility', () => {
  assert.equal(isDonorCompatible('O-', 'AB+'), true);
  assert.equal(isDonorCompatible('AB+', 'O-'), false);
  assert.equal(isDonorCompatible('O+', 'O-'), false);
  assert.equal(isDonorCompatible('A-', 'A+'), true);
  assert.equal(isDonorCompatible('B+', 'A+'), false);

  assert.deepEqual(getCompatibleDonorGroups('INVALID'), []);
  assert.equal(isDonorCompatible('INVALID', 'INVALID'), false);
});

test('sanitizes control characters and bounds text/phone length', () => {
  assert.equal(sanitizeText('  Hello\nWorld\u0007  ', 20), 'Hello World');
  assert.equal(sanitizeText('abcdef', 3), 'abc');
  assert.equal(sanitizePhone('+91 98490<script>45120'), '+91 9849045120');
});

test('computes bounded haversine distance and ETA', () => {
  const dist = haversineDistanceKm(17.4156, 78.4092, 17.4486, 78.3908);
  assert.ok(typeof dist === 'number' && dist > 0 && dist < 10);
  assert.equal(haversineDistanceKm(null, 78.4, 17.4, 78.4), null);
  assert.equal(estimateEtaMinutes(1), 4);
  assert.equal(estimateEtaMinutes(10), 35);
});
