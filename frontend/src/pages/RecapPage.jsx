import { Link } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import { Headline, PageHead, PageLoading } from '@/lib/ui';
import { todayLong } from '@/lib/format';

const SECTIONS = [
  { key: 'TOP MOVERS', light: 'top', heavy: 'movers' },
  { key: 'SENTIMENT SHIFT', light: 'sentiment', heavy: 'shift' },
  { key: 'HIDDEN SIGNALS', light: 'hidden', heavy: 'signals' },
  { key: 'TOMORROW WATCHLIST', light: "tomorrow's", heavy: 'watchlist' },
];

/** Split Claude's recap prose on its four headings. */
function parseRecap(text) {
  if (!text) return [];
  const out = [];
  SECTIONS.forEach((s, i) => {
    const start = text.search(new RegExp(s.key, 'i'));
    if (start === -1) return;
    const next = SECTIONS.slice(i + 1).map((n) => text.search(new RegExp(n.key, 'i'))).find((x) => x > start);
    const content = text.slice(start + s.key.length, next ?? text.length).replace(/^[\s\-:—]+/, '').trim();
    if (content) out.push({ ...s, content });
  });
  return out.length ? out : [{ key: 'RECAP', light: 'the', heavy: 'day', content: text.trim() }];
}

/** Known tickers become links; percentages are set in bold. */
function RichText({ text, tickers }) {
  return text.split(/(\b[A-Z]{1,5}\b|[+-]?\d+(?:\.\d+)?%)/g).map((part, i) => {
    if (tickers.has(part)) return <Link key={i} to={`/ticker/${part}`} className="inline-tk">{part}</Link>;
    if (/^[+-]?\d+(?:\.\d+)?%$/.test(part)) return <strong key={i}>{part}</strong>;
    return part;
  });
}

const EXAMPLE = `TOP MOVERS
MU led today with heavy Reddit conviction across both runs. Bullish sentiment held firm morning and evening, backed by a real move of +2.84%. SPCE stayed the most mentioned ticker but sentiment was bearish throughout; post-crash comparisons dominated threads. IBM saw an unusual mix of trader optimism and political concern around government equity purchases.

SENTIMENT SHIFT
Morning leaned cautious with SPCE dominating bearish chatter. By evening the tone shifted toward tech: MU and LASE picked up fresh mentions with noticeably more conviction. HBM moved from neutral to mixed as commentary surfaced around copper demand.

HIDDEN SIGNALS
LASE is the standout sleeper. Up over 160% on the day with almost no Reddit coverage, a classic slept-on setup worth watching for a delayed Reddit wave. HBM also appeared quietly in both runs, which has tended to come before a volume spike.

TOMORROW WATCHLIST
Watch MU for continuation if the AI infrastructure story holds. LASE for any Reddit pickup after the move. HBM around copper macro news. IBM if the political story develops.`;

export default function RecapPage() {
  const { data, loading } = useApi('/today');
  if (loading) return <PageLoading />;

  const recap = data?.recap ?? null;
  const watchlist = data?.watchlist ?? [];
  const sections = parseRecap(recap ?? EXAMPLE);
  const tickers = new Set(recap
    ? [...watchlist, ...(data?.tickers ?? []).map((t) => (typeof t === 'string' ? t : t.ticker))].filter(Boolean)
    : ['MU', 'SPCE', 'IBM', 'LASE', 'HBM']);

  return (
    <div className="page">
      <PageHead
        eyebrow={todayLong()}
        light="daily"
        heavy="recap"
        lede="what reddit said about stocks today, in plain english. written by claude after the evening scan."
      />

      {!recap && <div className="note" style={{ marginTop: 32 }}>An example recap. Today's is written after the 5:00 pm et scan.</div>}

      {watchlist.length > 0 && (
        <div style={{ marginTop: 40 }}>
          <p className="eyebrow eyebrow--ink" style={{ marginBottom: 14 }}>Tomorrow's watchlist</p>
          <div className="blocks">
            {watchlist.map((t) => <Link key={t} to={`/ticker/${t}`} className="block"><b>{t}</b></Link>)}
          </div>
        </div>
      )}

      <div className="section" style={{ marginTop: 56 }}>
        {sections.map((s, i) => (
          <article className="story" key={s.key}>
            <div className="story__side">
              <p className="eyebrow">{String(i + 1).padStart(2, '0')} · {s.key.toLowerCase()}</p>
              <Headline as="h2" className="title" light={s.light} heavy={s.heavy} />
            </div>
            <div className="story__body">
              {s.content.split(/\n\s*\n/).map((para, j) => (
                <p className="prose" key={j}><RichText text={para} tickers={tickers} /></p>
              ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
