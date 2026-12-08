// Number and time formatting shared by every page.

export function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** +1.45% / −6.54% (a real minus sign, so the columns line up) */
export function pct(v, digits = 2) {
  const n = num(v);
  if (n === null) return '—';
  const s = Math.abs(n).toFixed(digits);
  return n > 0 ? `+${s}%` : n < 0 ? `−${s}%` : `${s}%`;
}

export function money(v, digits = 2) {
  const n = num(v);
  if (n === null) return '—';
  const s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return n < 0 ? `−$${s}` : `$${s}`;
}

export function signedMoney(v) {
  const n = num(v);
  if (n === null) return '—';
  // tiny float noise (1e-15) reads as zero
  const r = Math.abs(n) < 0.005 ? 0 : n;
  return (r > 0 ? '+' : '') + money(r);
}

export function compact(v, prefix = '') {
  const n = num(v);
  if (n === null) return '—';
  const abs = Math.abs(n);
  if (abs >= 1e12) return `${prefix}${(n / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${prefix}${(n / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${prefix}${(n / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${prefix}${(n / 1e3).toFixed(1)}K`;
  return `${prefix}${n.toFixed(0)}`;
}

export function times(v) {
  const n = num(v);
  return n === null ? '—' : `${n.toFixed(1)}×`;
}

/** The database stores UTC times without a zone ("2026-06-04 01:22:08"). */
export function parseTs(ts) {
  if (!ts) return null;
  const s = String(ts);
  const iso = /[zZ]$|[+-]\d\d:?\d\d$/.test(s) ? s : `${s.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function clock(ts) {
  const d = parseTs(ts);
  return d ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : null;
}

/** "Jun 4" from either a plain date ("2026-06-04") or a timestamp */
export function shortDate(ts) {
  if (!ts) return '';
  let d;
  if (/^\d{4}-\d\d-\d\d$/.test(ts)) {
    const [y, m, day] = ts.split('-').map(Number);
    d = new Date(y, m - 1, day);
  } else {
    d = parseTs(ts);
  }
  return d ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
}

export function isToday(ts) {
  const d = parseTs(ts);
  return !!d && d.toDateString() === new Date().toDateString();
}

export function todayLong() {
  return new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

/** The next scheduled scan: 8:30 am and 5:00 pm New York time, on weekdays. */
export function nextRun(now = new Date()) {
  const slots = [[8, 30, 'morning'], [17, 0, 'evening']];
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  for (let day = 0; day < 8; day++) {
    const parts = Object.fromEntries(
      fmt.formatToParts(new Date(now.getTime() + day * 864e5)).map((p) => [p.type, p.value]),
    );
    if (parts.weekday === 'Sat' || parts.weekday === 'Sun') continue;
    const minutesNow = day === 0 ? Number(parts.hour) * 60 + Number(parts.minute) : -1;
    for (const [h, m, label] of slots) {
      if (h * 60 + m > minutesNow) {
        const when = `${h > 12 ? h - 12 : h}:${String(m).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'} et`;
        const dayLabel = day === 0 ? 'today' : day === 1 ? 'tomorrow' : parts.weekday.toLowerCase();
        return { label, when, dayLabel };
      }
    }
  }
  return null;
}
