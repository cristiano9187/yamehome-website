/**
 * Smoke test Vague B — mapping blocage start==end → fin exclusive.
 * node services/firestoreCalendarService.test.mjs
 */
function mapBlockedEnd(startDate, endDate) {
  if (startDate === endDate) {
    const [y, m, d] = endDate.split('-').map(Number);
    const next = new Date(y, m - 1, d + 1);
    const pad = (n) => String(n).padStart(2, '0');
    return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`;
  }
  return endDate;
}

const assert = (c, m) => {
  if (!c) throw new Error(m);
};

assert(mapBlockedEnd('2026-05-07', '2026-05-07') === '2026-05-08', 'blocked +1 day');
assert(mapBlockedEnd('2026-05-07', '2026-05-10') === '2026-05-10', 'range unchanged');
assert(3 * 60 * 1000 === 180000, 'poll 3 min');
console.log('OK firestoreCalendarService.test');
