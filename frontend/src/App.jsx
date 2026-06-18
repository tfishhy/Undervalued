import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from '@/components/Layout';
import Dashboard from '@/pages/Dashboard';
import HotPage from '@/pages/HotPage';
import SleptOnPage from '@/pages/SleptOnPage';
import GemsPage from '@/pages/GemsPage';
import RecapPage from '@/pages/RecapPage';
import TickerPage from '@/pages/TickerPage';
import SimulationPage from '@/pages/SimulationPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <Layout>
              <Dashboard />
            </Layout>
          }
        />
        <Route
          path="/hot"
          element={
            <Layout>
              <HotPage />
            </Layout>
          }
        />
        <Route
          path="/slept-on"
          element={
            <Layout>
              <SleptOnPage />
            </Layout>
          }
        />
        <Route
          path="/gems"
          element={
            <Layout>
              <GemsPage />
            </Layout>
          }
        />
        <Route
          path="/sim"
          element={
            <Layout>
              <SimulationPage />
            </Layout>
          }
        />
        <Route
          path="/recap"
          element={
            <Layout>
              <RecapPage />
            </Layout>
          }
        />
        <Route
          path="/ticker/:symbol"
          element={
            <Layout>
              <TickerPage />
            </Layout>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
