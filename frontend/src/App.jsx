import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from '@/components/Layout';
import Dashboard from '@/pages/Dashboard';
import HotPage from '@/pages/HotPage';
import SleptOnPage from '@/pages/SleptOnPage';
import GemsPage from '@/pages/GemsPage';
import RecapPage from '@/pages/RecapPage';
import TickerPage from '@/pages/TickerPage';
import { PageLoading } from '@/lib/ui';
import NotFound from '@/pages/NotFound';

// the charting library is large, so the simulation page loads on its own
const SimulationPage = lazy(() => import('@/pages/SimulationPage'));

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="hot" element={<HotPage />} />
          <Route path="slept-on" element={<SleptOnPage />} />
          <Route path="gems" element={<GemsPage />} />
          <Route path="sim" element={<Suspense fallback={<PageLoading />}><SimulationPage /></Suspense>} />
          <Route path="recap" element={<RecapPage />} />
          <Route path="ticker/:symbol" element={<TickerPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
