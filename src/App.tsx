import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Dashboard } from './pages/Dashboard';
import { CampaignDetail } from './pages/CampaignDetail';
import { CampaignEdit } from './pages/CampaignEdit';
import LogsPage from './pages/LogsPage';
import { MapaGeral } from './pages/MapaGeral';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/campaign/:id" element={<CampaignDetail />} />
        <Route path="/campaign/:id/edit" element={<CampaignEdit />} />
        <Route path="/campaign/:id/logs" element={<LogsPage />} />
        <Route path="/campaign/:id/mapview" element={<MapaGeral />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;