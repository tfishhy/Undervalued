import { useEffect, useMemo, useState } from 'react';
import { Area, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { API_BASE, useApi } from '@/hooks/useApi';
import { CountUp, Empty, PageHead, PageLoading, SectionHead, TickerLink } from '@/lib/ui';
import { SortWords } from '@/components/SortWords';
import { money, num, pct, shortDate, signedMoney } from '@/lib/format';

// colours for the allocation squares: ink, then the blue family, then greys
const PALETTE = ['#0f1115', '#3d5f8f', '#6f8fbd', '#a9bdd8', '#24364f', '#5b6472', '#8ea6c9', '#c9d4e3', '#9aa2ad', '#d5dbe3'];
const INK = '#0f1115';
const BLUE = '#6f8fbd';
const AXIS = 'rgba(15,17,21,0.56)';

function Stat({ label, value, format, tone }) {
  return (
    <div className="stat">
      <span className="eyebrow eyebrow--muted">{label}</span>
      <span className="stat__value" style={tone ? { color: `var(--${tone})` } : undefined}><CountUp value={value} format={format} /></span>
    </div>
  );
}

function Tip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const pnl = (d.portfolioValue ?? 0) - (d.totalInvested ?? 0);
  return (
    <div className="tip">
      <b>{shortDate(d.date)}</b>
      <div><span>Value</span><span>{money(d.portfolioValue)}</span></div>
      <div><span>Invested</span><span>{money(d.totalInvested)}</span></div>
      <div><span>P&amp;L</span><span style={{ color: pnl >= 0 ? 'var(--up-light)' : 'var(--down-light)' }}>{signedMoney(pnl)}</span></div>
    </div>
  );
}

function Plot({ history }) {
  if (!history?.length) return null;
  const data = history.map((d) => ({ ...d, label: shortDate(d.date) }));
  return (
    <div className="plot">
      <div className="plot__legend">
        <span><i style={{ '--c': 'var(--ink)' }} />Portfolio value</span>
        <span><i className="dash" style={{ '--c': 'var(--accent)' }} />Money put in</span>
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <ComposedChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="sim-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={INK} stopOpacity={0.12} />
              <stop offset="100%" stopColor={INK} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: AXIS }} axisLine={{ stroke: 'rgba(15,17,21,0.14)' }} tickLine={false} />
          <YAxis
            tick={{ fontSize: 11, fill: AXIS }} axisLine={false} tickLine={false} width={56}
            tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0)}`}
          />
          <Tooltip content={<Tip />} cursor={{ stroke: 'rgba(15,17,21,0.25)', strokeWidth: 1 }} />
          <Line animationDuration={1400} animationEasing="ease-out" type="stepAfter" dataKey="totalInvested" stroke={BLUE} strokeWidth={1.5} strokeDasharray="4 3" dot={false} activeDot={false} />
          <Area animationDuration={1400} animationEasing="ease-out" type="monotone" dataKey="portfolioValue" stroke={INK} strokeWidth={2} fill="url(#sim-fill)" dot={false} activeDot={{ r: 4, fill: BLUE, stroke: INK, strokeWidth: 1.5 }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** What the money is in now: one bar of squares and a legend, after mllr.ca. */
function Allocation({ holdings }) {
  const byTicker = useMemo(() => {
    const m = new Map();
    for (const h of holdings) m.set(h.ticker, (m.get(h.ticker) ?? 0) + (num(h.currentValue) ?? 0));
    const total = [...m.values()].reduce((a, b) => a + b, 0) || 1;
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([ticker, value], i) => ({
      ticker, value, share: value / total, c: PALETTE[Math.min(i, PALETTE.length - 1)],
    }));
  }, [holdings]);

  const top = byTicker.slice(0, 9);
  const other = byTicker.slice(9);
  const rows = other.length
    ? [...top, { ticker: `${other.length} others`, value: other.reduce((a, b) => a + b.value, 0), share: other.reduce((a, b) => a + b.share, 0), c: '#d5dbe3', other: true }]
    : top;

  return (
    <div>
      <div className="alloc alloc__bar" aria-hidden>
        {rows.map((r, i) => <i key={r.ticker} style={{ '--c': r.c, '--i': i, flex: r.share }} title={r.ticker} />)}
      </div>
      <ul className="alloc__list">
        {rows.map((r) => (
          <li key={r.ticker} style={{ '--c': r.c }}>
            {r.other ? <b style={{ fontWeight: 500, color: 'var(--muted)' }}>{r.ticker}</b> : <TickerLink ticker={r.ticker}><b>{r.ticker}</b></TickerLink>}
            <span>{money(r.value)}</span>
            <span>{Math.round(r.share * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Holdings({ rows }) {
  return (
    <div className="scroll-x">
      <div className="table holdings" role="table">
        <div className="thead" role="row">
          <span>Ticker</span><span className="r">Bought at</span><span className="r">Shares</span><span className="r">Cost</span>
          <span className="r">Now</span><span className="r">Value</span><span className="r">P&amp;L</span>
        </div>
        {rows.map((h, i) => {
          const p = num(h.pnl) ?? 0;
          return (
            <TickerLink key={`${h.ticker}-${i}`} ticker={h.ticker} className="trow" role="row">
              <b>{h.ticker}</b>
              <span className="r">{money(h.priceAtBuy)}</span>
              <span className="r">{num(h.shares)?.toFixed(4) ?? '—'}</span>
              <span className="r">{money(h.costBasis)}</span>
              <span className="r">{money(h.currentPrice)}</span>
              <span className="r" style={{ color: 'var(--ink)', fontWeight: 600 }}>{money(h.currentValue)}</span>
              <span className={`r chg chg--${Math.abs(p) < 0.005 ? 'flat' : p > 0 ? 'up' : 'down'}`}>{signedMoney(p)}</span>
            </TickerLink>
          );
        })}
      </div>
    </div>
  );
}

// what each pretend portfolio buys, in plain words
const STRATEGIES = [
  [/blend/i, 'a mix of all of the strategies'],
  [/gem|dd|dive/i, 'buys stocks from well-researched posts first'],
  [/slept|overlook/i, 'buys stocks moving without reddit buzz'],
  [/ai|claude|pick/i, "buys claude's picks"],
  [/hot|reddit|trend/i, 'buys the most-talked-about stocks'],
];
const strategyMeaning = (name = '') => STRATEGIES.find(([re]) => re.test(name))?.[1] ?? null;

export default function SimulationPage() {
  const [simIdx, setSimIdx] = useState(0);
  const [dateIdx, setDateIdx] = useState(0);
  const [version, setVersion] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState(null);

  useEffect(() => { setDateIdx(0); }, [simIdx]);

  const { data: sims, loading } = useApi(`/simulations${version ? `?v=${version}` : ''}`);
  const sim = sims?.[simIdx] ?? null;
  const { data: history } = useApi(sim?.id != null ? `/simulations/${sim.id}/history${version ? `?v=${version}` : ''}` : null);

  async function sync() {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await fetch(`${API_BASE}/simulations/backfill`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Sync failed');
      setSyncMsg(`Loaded ${json.daysProcessed} day${json.daysProcessed === 1 ? '' : 's'} of picks.`);
      setVersion((v) => v + 1);
    } catch (err) {
      setSyncMsg(`Couldn't sync: ${err.message}`);
    } finally {
      setSyncing(false);
    }
  }

  const days = useMemo(() => {
    const m = new Map();
    for (const h of sim?.holdings ?? []) {
      if (!m.has(h.date)) m.set(h.date, []);
      m.get(h.date).push(h);
    }
    return [...m.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([date, rows]) => ({ date, rows }));
  }, [sim]);

  if (loading && !sims) return <PageLoading />;

  const pnl = num(sim?.pnl) ?? 0;
  const tone = Math.abs(pnl) < 0.005 ? undefined : pnl > 0 ? 'up' : 'down';
  const syncButton = (
    <button type="button" className="btn btn--ghost" onClick={sync} disabled={syncing}>
      {syncing ? 'Syncing…' : '↻ Sync from scans'}
    </button>
  );

  return (
    <div className="page">
      <PageHead
        eyebrow="Pretend money · $1,000 a month"
        light="what if you"
        heavy="bought it"
        lede="pretend portfolios that buy each day's picks with $1,000 a month and never sell, so you can see whether the signals actually pay off."
        aside={sim?.holdings?.length > 0 && syncButton}
      />
      {syncMsg && <div className="note" style={{ marginTop: 24 }}>{syncMsg}</div>}

      {sims?.length > 1 && (
        <div style={{ marginTop: 32 }}>
          <SortWords label="Strategy" options={sims.map((s, i) => ({ value: i, label: s.name }))} value={simIdx} onChange={setSimIdx} />
          {strategyMeaning(sims[simIdx]?.name) && <p className="key" style={{ marginTop: 10 }}>{sims[simIdx].name}: {strategyMeaning(sims[simIdx].name)}</p>}
        </div>
      )}

      {!sim || !sim.holdings?.length ? (
        <div className="section" style={{ marginTop: 40 }}>
          <Empty title="No holdings yet" action={syncButton}>
            New positions are added after the morning scan, priced near the open. You can also build them from past scans now.
          </Empty>
        </div>
      ) : (
        <>
          <div className="stats" style={{ '--n': 4, marginTop: 32, borderTop: 'var(--rule)' }}>
            <Stat label="Put in" value={sim.totalInvested} format={money} />
            <Stat label="Worth now" value={sim.currentValue} format={money} />
            <Stat label="Profit / loss" value={pnl} format={signedMoney} tone={tone} />
            <Stat label="Return" value={sim.pnlPercent} format={(v) => pct(v)} tone={tone} />
          </div>

          <div className="section split split--wide">
            <section>
              <SectionHead eyebrow={sim.name} light="over" heavy="time" />
              <Plot history={history} />
            </section>
            <section>
              <SectionHead eyebrow={`${new Set(sim.holdings.map((h) => h.ticker)).size} tickers`} light="where it" heavy="sits" />
              <div style={{ borderTop: 'var(--rule)', paddingTop: 24 }}><Allocation holdings={sim.holdings} /></div>
            </section>
          </div>

          <section className="section">
            <SectionHead
              eyebrow={`${days.length} trading day${days.length === 1 ? '' : 's'}`}
              light="daily"
              heavy="buys"
              action={days.length > 1 && <SortWords label="Day" options={days.map((d, i) => ({ value: i, label: shortDate(d.date) }))} value={dateIdx} onChange={setDateIdx} />}
            />
            <Holdings rows={days[dateIdx]?.rows ?? []} />
          </section>
        </>
      )}
    </div>
  );
}
