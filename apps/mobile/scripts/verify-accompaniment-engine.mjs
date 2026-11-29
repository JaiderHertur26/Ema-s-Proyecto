import assert from 'node:assert/strict';

const {
  calculateDaySinceLoss,
  decideAccompaniment,
  getJourneyWindow,
} = await import('../src/domain/accompaniment-engine.ts');

function localIsoDaysAgo(days) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const windowCases = [
  [0, 'first_72_hours'],
  [3, 'first_72_hours'],
  [4, 'days_4_9'],
  [9, 'days_4_9'],
  [10, 'days_10_30'],
  [30, 'days_10_30'],
  [31, 'months_2_6'],
  [183, 'months_2_6'],
  [184, 'months_6_12'],
  [365, 'months_6_12'],
  [366, 'first_anniversary'],
  [395, 'first_anniversary'],
  [396, 'after_first_year'],
];

for (const [day, expected] of windowCases) {
  assert.equal(getJourneyWindow(day), expected, `window for day ${day}`);
}
assert.equal(getJourneyWindow(null), null, 'unknown date has no journey window');

assert.equal(
  calculateDaySinceLoss(null, 'exact'),
  null,
  'missing date must remain unknown'
);
assert.equal(
  calculateDaySinceLoss(localIsoDaysAgo(8), 'unknown'),
  null,
  'non-exact date must not invent a day count'
);
assert.equal(
  calculateDaySinceLoss(localIsoDaysAgo(8), 'exact'),
  8,
  'exact date must calculate elapsed days'
);
for (const invalid of ['2025-02-30', '2026-13-01', 'no-es-fecha', '2026-2-8']) {
  assert.equal(calculateDaySinceLoss(invalid, 'exact'), null,
    'invalid dates must not pretend that death happened today: ' + invalid);
}
assert.equal(
  calculateDaySinceLoss(localIsoDaysAgo(-2), 'exact'),
  null,
  'future loss date must not be described as today'
);

const base = {
  relationship: 'family',
};

let result = decideAccompaniment({
  ...base,
  deathDate: localIsoDaysAgo(5),
  deathDatePrecision: 'exact',
  emotion: 'anxiety',
});
assert.equal(result.focus, 'emotion');
assert.equal(result.contentKey, 'emotion:anxiety');
assert.equal(result.journeyWindow, 'days_4_9');

result = decideAccompaniment({
  ...base,
  deathDate: localIsoDaysAgo(5),
  deathDatePrecision: 'exact',
  emotion: 'sadness',
});
assert.equal(result.focus, 'time');
assert.equal(result.contentKey, 'day:5');

result = decideAccompaniment({
  ...base,
  deathDate: localIsoDaysAgo(40),
  deathDatePrecision: 'exact',
  emotion: 'sadness',
});
assert.equal(result.focus, 'emotion');
assert.equal(result.contentKey, 'emotion:sadness');

result = decideAccompaniment({
  ...base,
  deathDate: localIsoDaysAgo(5),
  deathDatePrecision: 'exact',
  emotion: 'hope',
});
assert.equal(result.focus, 'emotion');
assert.equal(result.contentKey, 'emotion:hope');

result = decideAccompaniment({
  ...base,
  deathDate: null,
  deathDatePrecision: 'unknown',
  emotion: null,
});
assert.equal(result.focus, 'general');
assert.equal(result.daySinceLoss, null);
assert.equal(result.journeyWindow, null);
assert.equal(result.contentKey, 'general:today');

console.log('ACCOMPANIMENT_ENGINE: PASS');
console.log(`WINDOW_CASES: ${windowCases.length}`);
console.log('UNKNOWN_DATE_NO_INVENTION: PASS');
console.log('EMOTION_PRIORITY: PASS');
console.log('TIME_PRIORITY_FIRST_30_DAYS: PASS');
