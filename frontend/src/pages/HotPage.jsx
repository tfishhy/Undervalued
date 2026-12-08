import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import { Empty, Key, PageHead, SectionHead, SkeletonRows } from '@/lib/ui';
import { FeedTable, MarketTable, PickCards } from '@/components/Tables';
import { clock } from '@/lib/format';
import { SortWords, sortTickers } from '@/components/SortWords';

const SORTS = [
  { value: 'mentions', label: 'Most mentioned' },
  { value: 'up', label: 'Biggest gain' },
  { value: 'down', label: 'Biggest drop' },
];

export default function HotPage() {
  const { data: reddit, loading: redditL } = useApi('/hot');
  const { data: signals, loading: signalsL } = useApi('/market-signals');
  const { data: picks, loading: picksL } = useApi('/convergence');
  const [sort, setSort] = useState('mentions');
  const { hash } = useLocation();

  // the Today page links straight to the picks
  useEffect(() => {
    if (hash && !picksL) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash, picksL]);

  const market = [...(signals ?? [])]
    .filter((s) => s.relativeVolume != null)
    .sort((a, b) => (b.relativeVolume ?? 0) - (a.relativeVolume ?? 0))
    .slice(0, 20);
  const updated = picks?.length ? clock(picks[0].runCompletedAt) : null;

  return (
    <div className="page">
      <PageHead
        eyebrow="Reddit × Yahoo Finance"
        light="what's"
        heavy="trending"
        lede="the stocks reddit talks about most, the ones trading unusually hard, and claude's picks where the two line up."
      />

      <section className="section" id="picks" style={{ marginTop: 56 }}>
        <SectionHead
          eyebrow={updated ? `Updated ${updated}` : 'Convergence'}
          light="claude's"
          heavy="picks"
          lede={picks?.length ? `${picks.length} stocks where the reddit talk and the price move point the same way, most confident first.` : undefined}
        />
        {picksL ? <SkeletonRows rows={4} /> : picks?.length
          ? <><PickCards picks={[...picks].sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0))} /><Key mood={false} confidence volume /></>
          : <Empty title="No picks yet">Claude picks after each scan: 8:30 am and 5:00 pm et, weekdays.</Empty>}
      </section>

      <section className="section">
        <SectionHead
          eyebrow="r/wallstreetbets, r/stocks + 4 more"
          light="most talked"
          heavy="about"
          action={reddit?.length > 1 && <SortWords options={SORTS} value={sort} onChange={setSort} />}
        />
        {redditL ? <SkeletonRows /> : reddit?.length
          ? <><FeedTable rows={sortTickers(reddit, sort)} /><Key /></>
          : <Empty title="No Reddit data yet">Check back after the next scan.</Empty>}
      </section>

      <section className="section">
        <SectionHead eyebrow="From Yahoo Finance" light="trading" heavy="hard" lede="today's biggest gainers and most-traded stocks, ranked by how far above their usual volume they are." />
        {signalsL ? <SkeletonRows /> : market.length
          ? <MarketTable rows={market} />
          : <Empty title="No market signals yet">Check back after the next scan.</Empty>}
      </section>
    </div>
  );
}
