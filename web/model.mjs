export const months = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat('en-CA', { month: 'long', timeZone: 'UTC' }).format(
    Date.UTC(2000, i, 1),
  ),
);
export const baseline = '2001–2020';
export const format = (value) => (value == null ? '—' : value.toFixed(2));
export const yearOf = (row) => Number(row[0].slice(0, 4));
export const monthOf = (row) => Number(row[0].slice(5));

export function selectedRows(rows, period) {
  return rows.filter((row) =>
    period === baseline
      ? yearOf(row) >= 2001 && yearOf(row) <= 2020
      : yearOf(row) === Number(period),
  );
}

export function seriesFor(rows, period) {
  const selected = selectedRows(rows, period);
  return months.map((_, index) => {
    const matches = selected.filter((row) => monthOf(row) === index + 1);
    if (!matches.length) return null;
    return [1, 2, 3, 4].map(
      (column) =>
        matches.reduce((sum, row) => sum + row[column], 0) / matches.length,
    );
  });
}

export function annualDaily(rows, year) {
  const annual = rows.filter((row) => yearOf(row) === Number(year));
  if (new Set(annual.map(monthOf)).size !== 12 || annual.length !== 12)
    return null;
  const days = annual.map((row) =>
    new Date(Date.UTC(year, monthOf(row), 0)).getUTCDate(),
  );
  const totalDays = days.reduce((a, b) => a + b, 0);
  return [1, 2, 3, 4].map(
    (column) =>
      annual.reduce((sum, row, index) => sum + row[column] * days[index], 0) /
      totalDays,
  );
}

// Compare unrounded all-sky estimates only. Keep the first month in a tie.
export function monthChoices(series, selected) {
  let closest = -1, widest = -1, earlier = -1, later = -1;
  let min = Infinity, max = -Infinity;
  series.forEach((row, index) => {
    if (!row || !Number.isFinite(row[0]) || !Number.isFinite(row[2])) return;
    const gap = Math.abs(row[0] - row[2]);
    if (gap < min) { min = gap; closest = index; }
    if (gap > max) { max = gap; widest = index; }
    if (index < selected) earlier = index;
    if (index > selected && later < 0) later = index;
  });
  return { closest, widest, earlier, later };
}

// The sign tells us which city leads. Rank by the unrounded percentage
// relative to the lower value, independent of the clear-sky estimates.
export function solarLead(series, selected) {
  function difference(row) {
    if (!row || ![row[0], row[2]].every(v => Number.isFinite(v) && v > 0)) return null;
    return (row[0] - row[2]) / Math.min(row[0], row[2]) * 100;
  }
  const current = difference(series[selected]);
  const percent = current == null ? null : Math.round(Math.abs(current));
  const leader = percent ? (current > 0 ? 0 : 1) : -1;
  let alternate = -1;
  let best = 0;
  if (leader >= 0) series.forEach((row, i) => {
    const gap = difference(row);
    if (gap == null || gap * current >= 0 || !Math.round(Math.abs(gap))) return;
    if (Math.abs(gap) > best) {
      alternate = i;
      best = Math.abs(gap);
    }
  });
  return {leader, percent, alternate};
}
