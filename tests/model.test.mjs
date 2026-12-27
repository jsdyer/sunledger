import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { annualDaily, baseline, format, monthChoices, seriesFor, solarLead } from '../web/model.mjs';

const snapshot = JSON.parse(
  readFileSync(new URL('../web/data/solar.json', import.meta.url)),
);

test('ordinary December and June reproduce the two independently checked coast comparisons', () => {
  const series = seriesFor(snapshot.rows, baseline);
  assert.deepEqual([series[11][0], series[11][2]].map(format), [
    '0.68',
    '1.14',
  ]);
  assert.deepEqual([series[5][0], series[5][2]].map(format), ['5.52', '5.53']);
});

test('a single year is independent of the baseline and unavailable months stay missing', () => {
  const records = [
    ['2024-01', 1, 2, 3, 4],
    ['2025-02', 5, 6, 7, 8],
  ];
  const series = seriesFor(records, '2024');
  assert.deepEqual(series[0], [1, 2, 3, 4]);
  assert.equal(series[1], null);
  assert.equal(annualDaily(records, 2024), null);
  assert.equal(format(undefined), '—');
});

test('annual energy weights February by its actual length in leap years', () => {
  const rows = Array.from({ length: 12 }, (_, i) => [
    '2024-' + String(i + 1).padStart(2, '0'),
    ...Array(4).fill(i === 1 ? 10 : 0),
  ]);
  assert.deepEqual(annualDaily(rows, 2024), Array(4).fill(290 / 366));
});

test('month shortcuts use absolute all-sky differences and skip missing data', () => {
  const rows = [[2, 9, 2.4, 9], null, [1, 3, 1, 12], [0, 1, 1, 2], [2, 0, 1, 0]];
  assert.deepEqual(monthChoices(rows, 2), {closest: 2, widest: 3, earlier: 0, later: 3});
  assert.deepEqual(monthChoices([null, rows[0]], 1), {closest: 1, widest: 1, earlier: -1, later: -1});
  assert.deepEqual(monthChoices([null], 0), {closest: -1, widest: -1, earlier: -1, later: -1});
});

test('the largest relative reversal differs from the largest absolute gap', () => {
  const series = seriesFor(snapshot.rows, baseline);
  assert.deepEqual(solarLead(series, 11), {leader: 1, percent: 68, alternate: 6});
  assert.deepEqual(solarLead(series, 6), {leader: 0, percent: 14, alternate: 11});
  assert.deepEqual(solarLead(series, 5), {leader: -1, percent: 0, alternate: -1});
  assert.equal(monthChoices(series, 6).widest, 2);
});

test('a reversal requires reported positive energy and a visible change of leader', () => {
  const rows = [[2,99,1,7], [1,8,1.004,5], null, [0,0,1,2], [3,4,3,4]];
  assert.deepEqual(solarLead(rows, 0), {leader: 0, percent: 100, alternate: -1});
  for (const i of [2, 3]) assert.deepEqual(solarLead(rows, i), {leader: -1, percent: null, alternate: -1});
  assert.equal(solarLead(rows, 4).alternate, -1);
  rows.push([1,1,2,1], [2,2,4,2]);
  assert.equal(solarLead(rows, 0).alternate, 5);
});

test('every suggested month reverses the same two cities in the same period', () => {
  for (let i = 1; i < snapshot.columns.length; i += 2) {
    for (let j = i + 2; j < snapshot.columns.length; j += 2) {
      const rows = snapshot.rows.map(r => [r[0],r[i],r[i+1],r[j],r[j+1]]);
      for (const period of new Set([baseline,...rows.map(r=>r[0].slice(0,4))])) {
        const series = seriesFor(rows, period);
        for (let month=0; month<12; month++) {
          const start = solarLead(series, month);
          if (start.alternate < 0) continue;
          const end = solarLead(series, start.alternate);
          assert.ok(start.percent > 0 && end.percent > 0);
          assert.equal(start.leader + end.leader, 1);
        }
      }
    }
  }
});
