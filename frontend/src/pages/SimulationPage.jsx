import { useState, useEffect } from 'react';
import {
  ComposedChart, Area, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { useApi } from '@/hooks/useApi';
import LoadingSpinner from '@/components/LoadingSpinner';
import EmptyState from '@/components/EmptyState';

// ── Formatting helpers ────────────────────────────────────────────────────────

function fmt(v) {
  const n = Number(v);
  return isNaN(n) || v == null ? null : n;
}

function fmtDollar(v, opts = {}) {
  const n = fmt(v);
  if (n === null) return '—';
  const abs = Math.abs(n).toFixed(opts.decimals ?? 2);
  return n < 0 ? `-$${abs}` : `$${abs}`;
}

function fmtPct(v) {
  const n = fmt(v);
  if (n === null) return '';
  return `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`;
}

function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ── Shared tab bar (matches existing SortControl style) ───────────────────────

function TabBar({ options, value, onChange, fontSize = '13px', gap = '20px' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap, flexWrap: 'wrap' }}>
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            style={{
              fontSize,
              fontWeight: isActive ? 600 : 400,
              background: 'none',
              border: 'none',
              borderBottom: isActive ? '1.5px solid var(--text-primary)' : '1.5px solid transparent',
              color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
              cursor: 'pointer',
              padding: '0 0 3px 0',
              transition: 'color 0.1s',
              whiteSpace: 'nowrap',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

// ── PnL header bar ────────────────────────────────────────────────────────────

function PnLBar({ sim }) {
  const pnl    = fmt(sim.pnl) ?? 0;
  const isPos  = pnl >= 0;
  const pnlStr = `${isPos ? '+' : ''}${fmtDollar(pnl)} (${fmtPct(sim.pnlPercent)})`;

  return (
    <div style={{
      background: '#ffffff',
      border: '1px solid rgba(0,0,0,0.07)',
      borderRadius: '16px',
      padding: '20px 28px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: '16px',
    }}>
      <span style={{
        fontSize: '18px', fontWeight: 700,
        color: 'var(--text-primary)', fontFamily: 'var(--font-heading)',
      }}>
        {sim.name}
      </span>

      <div style={{ display: 'flex', alignItems: 'center', gap: '32px', flexWrap: 'wrap' }}>
        {[
          { label: 'Total Invested', value: fmtDollar(sim.totalInvested), color: 'var(--text-primary)' },
          { label: 'Current Value',  value: fmtDollar(sim.currentValue),  color: 'var(--text-primary)' },
          { label: 'P&L',            value: pnlStr, color: isPos ? 'var(--bullish)' : 'var(--bearish)' },
        ].map(({ label, value, color }) => (
          <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            <span style={{
              fontSize: '11px', fontWeight: 600, textTransform: 'uppercase',
              letterSpacing: '0.05em', color: 'var(--text-secondary)',
            }}>
              {label}
            </span>
            <span style={{
              fontSize: '18px', fontWeight: 700,
              color, fontVariantNumeric: 'tabular-nums',
            }}>
              {value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Portfolio chart ───────────────────────────────────────────────────────────

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d   = payload[0]?.payload ?? {};
  const pnl = (d.portfolioValue ?? 0) - (d.totalInvested ?? 0);
  const pos = pnl >= 0;
  return (
    <div style={{
      background: '#ffffff', border: '1px solid rgba(0,0,0,0.08)',
      borderRadius: '10px', padding: '12px 14px',
      boxShadow: '0 2px 8px rgba(0,0,0,0.08)', fontSize: '12px',
    }}>
      <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
        {fmtDate(d.date)}
      </div>
      <div style={{ color: 'var(--text-secondary)' }}>Invested: {fmtDollar(d.totalInvested)}</div>
      <div style={{ color: 'var(--text-secondary)' }}>Value: {fmtDollar(d.portfolioValue)}</div>
      <div style={{ fontWeight: 600, color: pos ? '#22c55e' : '#ef4444', marginTop: '4px' }}>
        P&L: {pos ? '+' : ''}{fmtDollar(pnl)}
      </div>
    </div>
  );
}

function PortfolioChart({ historyData, isPositive, loading }) {
  const lineColor = isPositive ? '#22c55e' : '#ef4444';
  const gradId    = isPositive ? 'sim-grad-green' : 'sim-grad-red';

  if (loading) {
    return (
      <div style={{
        background: '#ffffff', border: '1px solid rgba(0,0,0,0.07)',
        borderRadius: '16px', height: '280px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Loading chart…</span>
      </div>
    );
  }

  if (!historyData?.length) return null;

  const chartData = historyData.map(d => ({ ...d, dateLabel: fmtDate(d.date) }));

  return (
    <div style={{
      background: '#ffffff', border: '1px solid rgba(0,0,0,0.07)',
      borderRadius: '16px', padding: '20px 12px 12px',
    }}>
      <ResponsiveContainer width="100%" height={240}>
        <ComposedChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor={lineColor} stopOpacity={0.15} />
              <stop offset="95%" stopColor={lineColor} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" vertical={false} />
          <XAxis
            dataKey="dateLabel"
            tick={{ fontSize: 11, fill: '#6e6e73' }}
            axisLine={false} tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#6e6e73' }}
            axisLine={false} tickLine={false}
            tickFormatter={v => `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0)}`}
            width={56}
          />
          <Tooltip content={<CustomTooltip />} />
          {/* Dashed reference line: total invested */}
          <Line
            type="monotone"
            dataKey="totalInvested"
            stroke="rgba(0,0,0,0.18)"
            strokeWidth={1.5}
            strokeDasharray="5 4"
            dot={false}
            activeDot={false}
            legendType="none"
          />
          {/* Portfolio value area */}
          <Area
            type="monotone"
            dataKey="portfolioValue"
            stroke={lineColor}
            strokeWidth={2}
            fill={`url(#${gradId})`}
            dot={false}
            activeDot={{ r: 4, fill: lineColor, strokeWidth: 0 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── Holdings table for a single day ──────────────────────────────────────────

const COL_WIDTHS = '80px 90px 80px 80px 100px 100px 90px';
const COL_HEADERS = ['Ticker', 'Bought at', 'Shares', 'Cost', 'Current', 'Value', 'P&L'];

function HoldingsTable({ holdings }) {
  if (!holdings?.length) {
    return (
      <p style={{ fontSize: '13px', color: 'var(--text-secondary)', padding: '12px 0 0' }}>
        No holdings for this date.
      </p>
    );
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      {/* Header */}
      <div style={{
        display: 'grid', gridTemplateColumns: COL_WIDTHS,
        padding: '6px 12px', borderBottom: '1px solid rgba(0,0,0,0.07)', minWidth: '620px',
      }}>
        {COL_HEADERS.map(col => (
          <span key={col} style={{
            fontSize: '11px', fontWeight: 600, textTransform: 'uppercase',
            letterSpacing: '0.05em', color: 'var(--text-secondary)',
          }}>
            {col}
          </span>
        ))}
      </div>

      {/* Rows */}
      {holdings.map((h, i) => {
        const pos = (fmt(h.pnl) ?? 0) >= 0;
        return (
          <div key={`${h.ticker}-${i}`} style={{
            display: 'grid', gridTemplateColumns: COL_WIDTHS,
            padding: '10px 12px', fontSize: '13px', minWidth: '620px',
            borderBottom: i < holdings.length - 1 ? '1px solid rgba(0,0,0,0.04)' : 'none',
          }}>
            <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{h.ticker}</span>
            <span style={{ color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
              {fmtDollar(h.priceAtBuy)}
            </span>
            <span style={{ color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
              {fmt(h.shares)?.toFixed(4) ?? '—'}
            </span>
            <span style={{ color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
              {fmtDollar(h.costBasis)}
            </span>
            <span style={{ color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
              {fmtDollar(h.currentPrice)}
            </span>
            <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
              {fmtDollar(h.currentValue)}
            </span>
            <span style={{
              fontWeight: 600, fontVariantNumeric: 'tabular-nums',
              color: pos ? 'var(--bullish)' : 'var(--bearish)',
            }}>
              {pos ? '+' : ''}{fmtDollar(h.pnl)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

const BASE_URL = 'http://localhost:3001/api';

// ── Page ─────────────────────────────────────────────────────────────────────

export default function SimulationPage() {
  const [activeSimIdx,  setActiveSimIdx]  = useState(0);
  const [activeDateIdx, setActiveDateIdx] = useState(0);
  const [refetchKey,    setRefetchKey]    = useState(0);
  const [backfilling,   setBackfilling]   = useState(false);
  const [backfillMsg,   setBackfillMsg]   = useState(null);

  // Reset date tab when switching simulations
  useEffect(() => { setActiveDateIdx(0); }, [activeSimIdx]);

  // Append refetchKey as query param to bust cache after backfill
  const { data: simsData, loading: simsLoading } = useApi(
    `/simulations${refetchKey > 0 ? `?v=${refetchKey}` : ''}`
  );

  async function handleBackfill() {
    setBackfilling(true);
    setBackfillMsg(null);
    try {
      const res = await fetch(`${BASE_URL}/simulations/backfill`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Backfill failed');
      setBackfillMsg(`Loaded ${json.daysProcessed} day(s) of data.`);
      setRefetchKey(k => k + 1);
    } catch (err) {
      setBackfillMsg(`Error: ${err.message}`);
    } finally {
      setBackfilling(false);
    }
  }

  const activeSim   = simsData?.[activeSimIdx] ?? null;
  const activeSimId = activeSim?.id ?? null;

  const { data: historyData, loading: historyLoading } = useApi(
    activeSimId != null ? `/simulations/${activeSimId}/history` : null
  );

  // Group this sim's holdings by date, most recent first
  const holdingsByDate = (() => {
    if (!activeSim?.holdings?.length) return [];
    const map = new Map();
    for (const h of activeSim.holdings) {
      if (!map.has(h.date)) map.set(h.date, []);
      map.get(h.date).push(h);
    }
    return [...map.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, holdings]) => ({ date, holdings }));
  })();

  const isPositive  = (fmt(activeSim?.pnl) ?? 0) >= 0;
  const simTabs     = (simsData ?? []).map((s, i) => ({ value: i, label: s.name }));
  const dateTabs    = holdingsByDate.map((d, i) => ({ value: i, label: fmtDate(d.date) }));
  const dayHoldings = holdingsByDate[activeDateIdx]?.holdings ?? [];

  if (simsLoading) return <LoadingSpinner />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <h1 style={{
            fontSize: '26px', fontWeight: 700, color: 'var(--text-primary)',
            margin: 0, letterSpacing: '-0.02em', fontFamily: 'var(--font-heading)',
          }}>
            Simulations
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: 0 }}>
            Hypothetical $1,000/month buy-and-hold portfolios seeded by daily pipeline picks. No selling — positions held indefinitely.
          </p>
        </div>

        <button
          onClick={handleBackfill}
          disabled={backfilling}
          style={{
            background: 'none',
            border: '1px solid rgba(0,0,0,0.10)',
            borderRadius: '8px',
            padding: '7px 14px',
            fontSize: '13px',
            fontWeight: 500,
            color: backfilling ? 'var(--text-secondary)' : 'var(--brand)',
            cursor: backfilling ? 'not-allowed' : 'pointer',
            flexShrink: 0,
            transition: 'border-color 0.12s, color 0.12s',
          }}
          onMouseEnter={e => { if (!backfilling) e.currentTarget.style.borderColor = 'var(--brand)'; }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(0,0,0,0.10)'; }}
        >
          {backfilling ? 'Loading…' : '↻ Sync from pipeline data'}
        </button>
      </div>

      {/* Simulation selector tabs */}
      {simTabs.length > 0 && (
        <TabBar options={simTabs} value={activeSimIdx} onChange={setActiveSimIdx} fontSize="14px" gap="24px" />
      )}

      {!activeSim || activeSim.holdings.length === 0 ? (
        <div style={{
          background: '#ffffff', border: '1px solid rgba(0,0,0,0.07)',
          borderRadius: '16px', padding: '40px 24px',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px',
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', textAlign: 'center' }}>
            <svg className="h-12 w-12 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: 'var(--text-secondary)' }}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M3 13.5l5.25-5.25L12 12l5.25-5.25L21 10.5M3 19.5h18" />
            </svg>
            <p style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
              No holdings yet
            </p>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: 0, maxWidth: '340px' }}>
              New holdings are added after the morning scan (~8:30 AM EDT), priced near market open. You can also load from existing pipeline data right now.
            </p>
          </div>

          <button
            onClick={handleBackfill}
            disabled={backfilling}
            style={{
              background: backfilling ? 'rgba(99,102,241,0.5)' : 'var(--brand)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '999px',
              padding: '10px 24px',
              fontSize: '14px',
              fontWeight: 600,
              cursor: backfilling ? 'not-allowed' : 'pointer',
              transition: 'background 0.15s',
            }}
          >
            {backfilling ? 'Loading data…' : 'Populate from existing data'}
          </button>

          {backfillMsg && (
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
              {backfillMsg}
            </p>
          )}
        </div>
      ) : (
        <>
          {/* PnL header */}
          <PnLBar sim={activeSim} />

          {/* Portfolio chart */}
          <PortfolioChart
            historyData={historyData}
            isPositive={isPositive}
            loading={historyLoading}
          />

          {/* Daily picks history */}
          {holdingsByDate.length > 0 && (
            <div style={{
              background: '#ffffff', border: '1px solid rgba(0,0,0,0.07)',
              borderRadius: '16px', padding: '20px 24px',
              display: 'flex', flexDirection: 'column', gap: '16px',
            }}>
              <div style={{
                display: 'flex', alignItems: 'center',
                justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px',
              }}>
                <span style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  Daily Picks
                </span>
                <div style={{ overflowX: 'auto', maxWidth: '100%', paddingBottom: '2px' }}>
                  <TabBar
                    options={dateTabs}
                    value={activeDateIdx}
                    onChange={setActiveDateIdx}
                    fontSize="12px"
                    gap="14px"
                  />
                </div>
              </div>

              <HoldingsTable holdings={dayHoldings} />
            </div>
          )}
        </>
      )}

    </div>
  );
}
