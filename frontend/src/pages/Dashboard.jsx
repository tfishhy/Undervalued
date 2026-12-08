import { useApi } from '@/hooks/useApi';
import { Change, Confidence, CountUp, Corners, Empty, HowItWorks, Key, MoreLink, PageHead, SectionHead, SkeletonRows, TickerLink, pickMeaning } from '@/lib/ui';
import { PickCards, ShortTable } from '@/components/Tables';
import { clock, isToday, num, pct, shortDate, times, todayLong } from '@/lib/format';

function Stat({ label, value, unit, note }) {
  return (
    <div className="stat">
      <span className="eyebrow eyebrow--muted">{label}</span>
      <span className="stat__value">{value == null ? '—' : <CountUp value={value} />}{unit && <small>{unit}</small>}</span>
      {note && <span className="stat__note">{note}</span>}
    </div>
  );
}

/** The strongest pick, set large on the dark band. */
function Feature({ pick }) {
  const n = num(pick.change24h);
  return (
    <section className="feature dark" aria-label="Top pick">
      <Corners />
      <span className="readout">{pick.ticker} · {pct(pick.change24h)} · {num(pick.relativeVolume) !== null ? `${times(pick.relativeVolume)} usual volume` : `${pick.mentionCount ?? 0} mentions`}</span>
      <div>
        <p className="eyebrow">Claude's top pick · {pick.signalType}</p>
        <p className="feature__sym" aria-label={pick.ticker}>{[...pick.ticker].map((c, i) => <span key={i} aria-hidden style={{ '--c': i }}>{c}</span>)}</p>
      </div>
      <div>
        {pickMeaning(pick.signalType) && <p className="feature__meaning">{pickMeaning(pick.signalType)}.</p>}
        <p className="feature__text">{pick.reason}</p>
        <dl className="feature__facts">
          <div><dt>Today</dt><dd><span className={`chg chg--${n > 0 ? 'up' : n < 0 ? 'down' : 'flat'}`}>{n === null ? '—' : <CountUp value={n} format={(v) => pct(v)} />}</span></dd></div>
          <div><dt>Reddit mentions</dt><dd><CountUp value={pick.mentionCount ?? 0} /></dd></div>
          <div><dt>How sure</dt><dd><Confidence level={pick.confidence} /></dd></div>
        </dl>
        <TickerLink ticker={pick.ticker} className="link">Open {pick.ticker} <span className="link__arrow" aria-hidden>→</span></TickerLink>
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { data } = useApi('/today');
  const { data: hot, loading: hotL } = useApi('/hot');
  const { data: slept, loading: sleptL } = useApi('/slept-on');
  const { data: gems } = useApi('/gems');
  const { data: picks, loading: picksL } = useApi('/convergence');

  const lastRun = data?.evening?.status === 'done' ? data.evening : data?.morning?.status === 'done' ? data.morning : null;
  const ranAt = clock(lastRun?.completedAt);
  const fresh = isToday(lastRun?.completedAt);

  const watch = (data?.watchlist?.length ? data.watchlist : (hot ?? []).slice(0, 6))
    .map((w) => (typeof w === 'string' ? { ticker: w } : w))
    .map((w) => ({ ...w, change24h: w.change24h ?? data?.tickers?.find((t) => t.ticker === w.ticker)?.change24h }));

  const sortedPicks = [...(picks ?? [])].sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0));
  const [top, ...rest] = sortedPicks;

  return (
    <div className="page">
      <PageHead
        eyebrow={`${todayLong()}${lastRun ? (fresh ? ` · ${lastRun.runType} scan ${ranAt}` : ` · last scan ${shortDate(lastRun.completedAt)}`) : ''}`}
        light="what reddit's"
        heavy="watching"
        lede="we read six investing subreddits twice a day and check what the market is actually doing, so you can see what's getting attention, what's being missed, and what's worth a closer look."
      />

      <HowItWorks />

      <div className="stats" style={{ '--n': 4, marginTop: 40 }}>
        <Stat label="Trending" value={hot?.length} unit="stocks" note="reddit is talking about these" />
        <Stat label="Overlooked" value={slept?.length} unit="stocks" note="moving, but quiet on reddit" />
        <Stat label="Deep dives" value={gems?.length} unit="posts" note="posts with real research" />
        <Stat label="Posts read" value={lastRun?.postCount} note={ranAt ? `last scan ${fresh ? `today, ${ranAt}` : `${shortDate(lastRun.completedAt)}, ${ranAt}`}` : 'no scans yet'} />
      </div>

      {watch.length > 0 && (
        <div className="section" style={{ marginTop: 40 }}>
          <p className="eyebrow eyebrow--ink" style={{ marginBottom: 14 }}>{data?.watchlist?.length ? "Tomorrow's watchlist" : 'Most mentioned'}</p>
          <div className="blocks">
            {watch.map((w) => (
              <TickerLink key={w.ticker} ticker={w.ticker} className="block">
                <b>{w.ticker}</b>{num(w.change24h) !== null && <Change value={w.change24h} />}
              </TickerLink>
            ))}
          </div>
        </div>
      )}

      {top && <Feature pick={top} />}

      <div className="section split">
        <section>
          <SectionHead eyebrow="Most talked about" light="trending" heavy="now" action={<MoreLink to="/hot">See all</MoreLink>} />
          {hotL ? <SkeletonRows rows={6} /> : hot?.length
            ? <ShortTable rows={hot.slice(0, 7)} />
            : <Empty title="Nothing trending yet">The first scan of the day runs at 8:30 am et.</Empty>}
        </section>
        <section>
          <SectionHead eyebrow="Moving, quiet on reddit" light="under the" heavy="radar" action={<MoreLink to="/slept-on">See all</MoreLink>} />
          {sleptL ? <SkeletonRows rows={6} /> : slept?.length
            ? <ShortTable rows={slept.slice(0, 7)} />
            : <Empty title="Nothing overlooked yet">Stocks that move without the crowd show up here.</Empty>}
        </section>
      </div>
      <Key volume />

      {(picksL || rest.length > 0) && (
        <section className="section">
          <SectionHead eyebrow="Reddit and the price, together" light="claude's" heavy="picks" lede="stocks where the reddit talk and the price move tell the same story, or pointedly don't." action={<MoreLink to="/hot#picks">All picks</MoreLink>} />
          {picksL ? <SkeletonRows rows={3} /> : <PickCards picks={rest.slice(0, 6)} />}
          {!picksL && <Key mood={false} confidence volume />}
        </section>
      )}
    </div>
  );
}
