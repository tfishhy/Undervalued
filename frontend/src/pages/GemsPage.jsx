import { useApi } from '@/hooks/useApi';
import { Change, Confidence, Empty, PageHead, Sentiment, SkeletonRows, TickerLink } from '@/lib/ui';

const CONFIDENCE = { low: 1, medium: 2, high: 3 };

function Gem({ gem, index }) {
  const redFlags = Array.isArray(gem.redFlags) ? gem.redFlags : [];
  const conf = CONFIDENCE[gem.confidence?.toLowerCase()];

  return (
    <article className="story">
      <div className="story__side">
        <p className="eyebrow">№ {String(index + 1).padStart(2, '0')}{gem.subreddit ? ` · r/${gem.subreddit}` : ''}</p>
        {gem.ticker
          ? <TickerLink ticker={gem.ticker} className="feature__sym" style={{ fontSize: 'clamp(56px, 7vw, 96px)', marginTop: 0 }}>{gem.ticker}</TickerLink>
          : <p className="feature__sym" style={{ fontSize: 56, marginTop: 0, color: 'var(--faint)' }}>n/a</p>}
        <div className="meta" style={{ marginTop: 0 }}>
          <Change value={gem.change24h} />
          <Sentiment value={gem.sentiment} />
        </div>
        <div className="meta" style={{ marginTop: 0 }}>
          {gem.isGenuineDD === true && <span className="tag tag--solid">Real research</span>}
          {gem.isGenuineDD === false && <span className="tag">Light on research</span>}
          {conf && <span className="tag" style={{ gap: 8 }}>{gem.confidence} confidence <Confidence level={conf} /></span>}
          {gem.mentionCount != null && <span className="tag">{gem.mentionCount} mentions</span>}
        </div>
      </div>

      <div className="story__body">
        {gem.title && <p className="story__headline">{gem.title}</p>}
        {gem.summary && (
          <div className="callout">
            <p className="eyebrow">Claude's summary</p>
            <p className="prose" style={{ fontSize: 16.5 }}>{gem.summary}</p>
          </div>
        )}
        {redFlags.length > 0 && (
          <div>
            <p className="eyebrow eyebrow--ink" style={{ marginBottom: 14 }}>Red flags</p>
            <ul className="squares">{redFlags.map((f) => <li key={f}>{f}</li>)}</ul>
          </div>
        )}
        <div className="meta" style={{ marginTop: 0, gap: 28 }}>
          {gem.ticker && <TickerLink ticker={gem.ticker} className="link">Open {gem.ticker} <span className="link__arrow" aria-hidden>→</span></TickerLink>}
          {gem.url && <a href={gem.url} target="_blank" rel="noopener noreferrer" className="link">Read the post <span className="link__arrow" aria-hidden>↗</span></a>}
        </div>
      </div>
    </article>
  );
}

const EXAMPLE = {
  ticker: 'LUNR',
  subreddit: 'investing',
  title: 'Intuitive Machines: the only US company with a successful Moon landing. Market has not priced in the NASA contract pipeline.',
  summary: "A detailed fundamental case built on NASA CLPS contracts worth up to $4.8B, a near-monopoly on commercial lunar delivery, and a landing competitors haven't repeated. The author cites revenue visibility through 2028 and a stock still trading near cash despite the backlog. Contrarian, with little Reddit buzz for the size of the catalyst.",
  sentiment: 'bullish',
  change24h: 8.43,
  mentionCount: 4,
  confidence: 'high',
  isGenuineDD: true,
  redFlags: ['Execution risk on future missions', 'History of dilution', 'One customer: NASA'],
};

export default function GemsPage() {
  const { data, loading } = useApi('/gems');

  return (
    <div className="page">
      <PageHead
        eyebrow="Posts with a real argument"
        light="deep"
        heavy="dives"
        lede="posts where someone did real research: numbers, sources, an actual argument. not hype or memes. worth reading in full."
      />

      <div className="section" style={{ marginTop: 48 }}>
        {loading ? <SkeletonRows rows={4} /> : data?.length ? (
          data.map((gem, i) => <Gem key={gem.ticker ?? i} gem={gem} index={i} />)
        ) : (
          <>
            <div className="note" style={{ marginBottom: 40 }}>No deep dives in the latest scan. Here's what one looks like.</div>
            <Gem gem={EXAMPLE} index={0} />
          </>
        )}
      </div>
    </div>
  );
}
