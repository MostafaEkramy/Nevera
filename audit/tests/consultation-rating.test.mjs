import assert from 'node:assert/strict';
import test from 'node:test';
import { canRateConsultation, isStarRating, summarizeRatings } from '../../src/utils/consultationRating.ts';

const session = { status: 'ended', customerId: 'patient', pharmacistId: 'pharmacist' };

test('one optional integer score per completed session for the patient only', () => {
  for (const score of [1, 2, 3, 4, 5]) assert.equal(isStarRating(score), true);
  for (const score of [0, 6, -1, 4.5, '5', null, NaN]) assert.equal(isStarRating(score), false);
  assert.equal(canRateConsultation(session, 'patient'), true);
  assert.equal(canRateConsultation(session, 'other'), false);
  for (const change of [{ patientRating: 4 }, { pharmacistId: 'patient' }, { pharmacistId: '' },
    { status: 'waiting' }, { status: 'cancelled' }, { status: 'inCall' }]) {
    assert.equal(canRateConsultation({ ...session, ...change }, 'patient'), false);
  }
});

test('ratings exclude unscored, incomplete, malformed and unrelated sessions', () => {
  assert.deepEqual(summarizeRatings([session], 'pharmacist'), { count: 0, average: null });
  const rated = { ...session, patientRating: 5 };
  const rows = [session, rated, { ...session, patientRating: 2 }, { ...session, patientRating: 7 },
    { ...rated, status: 'cancelled' }, { ...rated, pharmacistId: 'another' }];
  assert.deepEqual(summarizeRatings(rows, 'pharmacist'), { count: 2, average: 3.5 });
});
