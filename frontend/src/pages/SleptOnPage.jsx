import { useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { Empty, Key, PageHead, SkeletonRows } from '@/lib/ui';
import { FeedTable } from '@/components/Tables';
import { SortWords, sortTickers } from '@/components/SortWords';

export default function SleptOnPage() {
  const { data, loading } = useApi('/slept-on');
  const [sort, setSort] = useState('up');

  const hasVolume = (data ?? []).some((t) => t.relativeVolume != null);
  const options = [
    { value: 'up', label: 'Biggest gain' },
    { value: 'down', label: 'Biggest drop' },
    { value: 'mentions', label: 'Most mentioned' },
    ...(hasVolume ? [{ value: 'volume', label: 'Volume' }] : []),
  ];

  return (
    <div className="page">
      <PageHead
        eyebrow="Moving, but quiet on reddit"
        light="under the"
        heavy="radar"
        lede="stocks with a real price move today that almost nobody on reddit is talking about yet. if the crowd shows up later, this is where it started."
        aside={data?.length > 1 && <SortWords options={options} value={sort} onChange={setSort} />}
      />

      <div className="section" style={{ marginTop: 48 }}>
        {loading ? <SkeletonRows rows={8} /> : data?.length
          ? <><FeedTable rows={sortTickers(data, sort)} showVolume /><Key volume /></>
          : <Empty title="Nothing overlooked yet">No stocks from the latest scan. Check back after 8:30 am or 5:00 pm et.</Empty>}
      </div>
    </div>
  );
}
