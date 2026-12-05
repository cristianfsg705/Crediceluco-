import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ConfigProvider } from './context/ConfigContext';
import { ToastProvider } from './context/ToastContext';
import { AjustesPage } from './pages/AjustesPage';
import { ClienteDetallePage } from './pages/ClienteDetallePage';
import { ClientesPage } from './pages/ClientesPage';
import { InicioPage } from './pages/InicioPage';
import { NuevaVentaPage } from './pages/NuevaVentaPage';
import { ReportesPage } from './pages/ReportesPage';
import { VentaDetallePage } from './pages/VentaDetallePage';
import { VentasPage } from './pages/VentasPage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <ConfigProvider>
          <Layout>
            <Routes>
              <Route path="/" element={<InicioPage />} />
              <Route path="/ventas" element={<VentasPage />} />
              <Route path="/ventas/nueva" element={<NuevaVentaPage />} />
              <Route path="/ventas/:id" element={<VentaDetallePage />} />
              <Route path="/clientes" element={<ClientesPage />} />
              <Route path="/clientes/:id" element={<ClienteDetallePage />} />
              <Route path="/reportes" element={<ReportesPage />} />
              <Route path="/ajustes" element={<AjustesPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </ConfigProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
