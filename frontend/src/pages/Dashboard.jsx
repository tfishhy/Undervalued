import { Link } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import { Change, Confidence, Corners, Empty, MoreLink, PageHead, SectionHead, SkeletonRows } from '@/lib/ui';
import { PickCards, ShortTable } from '@/components/Tables';
import { clock, isToday, num, pct, shortDate, times, todayLong } from '@/lib/format';

function Stat({ label, value, unit, note }) {
  return (
    <div className="stat">
      <span className="eyebrow eyebrow--muted">{label}</span>
      <span className="stat__value">{value ?? '—'}{unit && <small>{unit}</small>}</span>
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
      <span className="readout">{pick.ticker} · {pct(pick.change24h)} · {num(pick.relativeVolume) !== null ? `${times(pick.relativeVolume)} vol` : `${pick.mentionCount ?? 0} mentions`}</span>
      <div>
        <p className="eyebrow">Top pick · {pick.signalType}</p>
        <p className="feature__sym">{pick.ticker}</p>
      </div>
      <div>
        <p className="feature__text">{pick.reason}</p>
        <dl className="feature__facts">
          <div><dt>Day</dt><dd><span className={`chg chg--${n > 0 ? 'up' : n < 0 ? 'down' : 'flat'}`}>{pct(n)}</span></dd></div>
          <div><dt>Mentions</dt><dd>{pick.mentionCount ?? 0}</dd></div>
          <div><dt>Confidence</dt><dd><Confidence level={pick.confidence} /></dd></div>
        </dl>
        <Link to={`/ticker/${pick.ticker}`} className="link">Open {pick.ticker} <span className="link__arrow" aria-hidden>→</span></Link>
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
        lede="six finance subreddits, scanned twice a day and read by claude. what's moving, what's being missed, and what's worth a second look."
      />

      <div className="stats rise" style={{ '--n': 4 }}>
        <Stat label="Hot" value={hot?.length} unit="tickers" note="loud on reddit, moving" />
        <Stat label="Slept-on" value={slept?.length} unit="tickers" note="moving, nobody's talking" />
        <Stat label="Gems" value={gems?.length} unit="posts" note="real due diligence" />
        <Stat label="Posts read" value={lastRun?.postCount} note={ranAt ? `last scan ${fresh ? `today, ${ranAt}` : `${shortDate(lastRun.completedAt)}, ${ranAt}`}` : 'no scans yet'} />
      </div>

      {watch.length > 0 && (
        <div className="section" style={{ marginTop: 40 }}>
          <p className="eyebrow eyebrow--ink" style={{ marginBottom: 14 }}>{data?.watchlist?.length ? "Tomorrow's watchlist" : 'Most mentioned'}</p>
          <div className="blocks">
            {watch.map((w) => (
              <Link key={w.ticker} to={`/ticker/${w.ticker}`} className="block">
                <b>{w.ticker}</b>{num(w.change24h) !== null && <Change value={w.change24h} />}
              </Link>
            ))}
          </div>
        </div>
      )}

      {top && <Feature pick={top} />}

      <div className="section split">
        <section>
          <SectionHead eyebrow="Reddit" light="hot right" heavy="now" action={<MoreLink to="/hot">All hot</MoreLink>} />
          {hotL ? <SkeletonRows rows={6} /> : hot?.length
            ? <ShortTable rows={hot.slice(0, 7)} />
            : <Empty title="Nothing hot yet">The first scan of the day runs at 8:30 am et.</Empty>}
        </section>
        <section>
          <SectionHead eyebrow="Price, no chatter" light="under the" heavy="radar" action={<MoreLink to="/slept-on">All slept-on</MoreLink>} />
          {sleptL ? <SkeletonRows rows={6} /> : slept?.length
            ? <ShortTable rows={slept.slice(0, 7)} />
            : <Empty title="Nothing slept-on yet">Tickers that move without the crowd show up here.</Empty>}
        </section>
      </div>

      {(picksL || rest.length > 0) && (
        <section className="section">
          <SectionHead eyebrow="Reddit × the tape" light="claude's" heavy="picks" lede="where the chatter and the price action point the same way, or pointedly don't." action={<MoreLink to="/hot#picks">All picks</MoreLink>} />
          {picksL ? <SkeletonRows rows={3} /> : <PickCards picks={rest.slice(0, 6)} />}
        </section>
      )}
    </div>
  );
}
