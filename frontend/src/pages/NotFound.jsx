import { MoreLink, PageHead } from '@/lib/ui';

export default function NotFound() {
  return (
    <div className="page">
      <PageHead eyebrow="404" light="nothing" heavy="here" lede="this page doesn't exist. the market's still open, though." />
      <div style={{ marginTop: 32 }}><MoreLink to="/">Back to today</MoreLink></div>
    </div>
  );
}
