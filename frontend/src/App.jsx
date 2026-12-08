import { lazy, Suspense } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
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

// a data router, so links can use the browser's view transitions between pages
const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'hot', element: <HotPage /> },
      { path: 'slept-on', element: <SleptOnPage /> },
      { path: 'gems', element: <GemsPage /> },
      { path: 'sim', element: <Suspense fallback={<PageLoading />}><SimulationPage /></Suspense> },
      { path: 'recap', element: <RecapPage /> },
      { path: 'ticker/:symbol', element: <TickerPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
