import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './app/Layout';
import { ROLE_DEFAULT_ROUTE } from './app/navigation';
import { AnalyticsPage } from './features/analytics/AnalyticsPage';
import { CctvGalleryPage } from './features/cctv/CctvGalleryPage';
import { CitizenFormPage } from './features/citizen/CitizenFormPage';
import { OperatorReportsPage } from './features/citizen/OperatorReportsPage';
import { CommandCenterPage } from './features/command-center/CommandCenterPage';
import { DevicesPage } from './features/devices/DevicesPage';
import { DrainageDetailPage } from './features/drainage/DrainageDetailPage';
import { DrainagePage } from './features/drainage/DrainagePage';
import { IncidentsPage } from './features/incidents/IncidentsPage';
import { LeaderSummaryPage } from './features/leader-summary/LeaderSummaryPage';
import { OfficerPage } from './features/officer/OfficerPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { StationDetailPage } from './features/stations/StationDetailPage';
import { StationsPage } from './features/stations/StationsPage';
import { VirtualTourPage } from './features/virtual-tour/VirtualTourPage';
import { useAppStore } from './store/useAppStore';

function RoleFallbackRedirect() {
  const activeRole = useAppStore((s) => s.activeRole);
  return <Navigate to={ROLE_DEFAULT_ROUTE[activeRole]} replace />;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<CommandCenterPage />} />
          <Route path="/pimpinan" element={<LeaderSummaryPage />} />
          <Route path="/titik" element={<StationsPage />} />
          <Route path="/titik/:id" element={<StationDetailPage />} />
          <Route path="/cctv" element={<CctvGalleryPage />} />
          <Route path="/perangkat" element={<DevicesPage />} />
          <Route path="/drainase" element={<DrainagePage />} />
          <Route path="/drainase/:id" element={<DrainageDetailPage />} />
          <Route path="/kejadian" element={<IncidentsPage />} />
          <Route path="/laporan" element={<OperatorReportsPage />} />
          <Route path="/petugas" element={<OfficerPage />} />
          <Route path="/warga" element={<CitizenFormPage />} />
          <Route path="/tur" element={<VirtualTourPage />} />
          <Route path="/tur/:stationId" element={<VirtualTourPage />} />
          <Route path="/analitik" element={<AnalyticsPage />} />
          <Route path="/pengaturan" element={<SettingsPage />} />
          <Route path="*" element={<RoleFallbackRedirect />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
