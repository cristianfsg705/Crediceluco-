import { type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CreditCard,
  Home,
  Plus,
  Settings,
  Users,
  Wallet,
} from 'lucide-react';
import { useConfig } from '../context/ConfigContext';

const NAV_ITEMS = [
  { to: '/', label: 'Inicio', icon: Home, end: true },
  { to: '/ventas', label: 'Ventas', icon: CreditCard, end: false },
  { to: '/clientes', label: 'Clientes', icon: Users, end: false },
  { to: '/reportes', label: 'Reportes', icon: BarChart3, end: false },
  { to: '/ajustes', label: 'Ajustes', icon: Settings, end: false },
];

function getMobileTitle(pathname: string): string {
  if (pathname === '/') return 'Inicio';
  if (pathname === '/ventas/nueva') return 'Nueva venta';
  if (pathname.startsWith('/ventas/')) return 'Detalle de venta';
  if (pathname.startsWith('/ventas')) return 'Ventas';
  if (pathname.startsWith('/clientes/')) return 'Detalle del cliente';
  if (pathname.startsWith('/clientes')) return 'Clientes';
  if (pathname.startsWith('/reportes')) return 'Reportes';
  if (pathname.startsWith('/ajustes')) return 'Ajustes';
  return 'Ventas a Crédito';
}

export function Layout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { config } = useConfig();

  const businessName = config?.nombre_negocio?.trim() || 'Ventas a Crédito';
  const mobileTitle = getMobileTitle(location.pathname);

  return (
    <div className="min-h-screen bg-[#09090D] text-[#F4F4F8]">
      {/* Desktop Sidebar (>= 1024px) */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#1F1D30] bg-[#0D0D14] lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-[#1F1D30] px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7C3AED] text-white shadow-md shadow-[#7C3AED]/25">
            <Wallet className="h-5 w-5" />
          </div>
          <span className="truncate font-display text-base font-bold tracking-tight text-white">
            {businessName}
          </span>
        </div>

        <div className="p-4">
          <button
            type="button"
            onClick={() => navigate('/ventas/nueva')}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#7C3AED]/20 transition-colors hover:bg-[#6D28D9]"
          >
            <Plus className="h-4 w-4" />
            Nueva venta
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-1" aria-label="Navegación principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#7C3AED]/15 text-[#DDD6FE] border border-[#7C3AED]/30'
                      : 'text-[#A1A1B5] border border-transparent hover:bg-[#171624] hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-4.5 w-4.5 shrink-0 ${
                        isActive ? 'text-[#A78BFA]' : 'text-[#7F7E99]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-[#1F1D30] px-5 py-4 text-xs text-[#7D7C96]">
          Control de cartera sin interés
        </div>
      </aside>

      {/* Mobile Sticky Top Header (< 1024px) */}
      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#1F1D30] bg-[#0D0D14]/90 px-4 backdrop-blur-md lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#7C3AED] text-white">
            <Wallet className="h-4 w-4" />
          </div>
          <span className="truncate font-display text-base font-semibold text-white">
            {mobileTitle}
          </span>
        </div>

        {location.pathname !== '/ventas/nueva' && (
          <button
            type="button"
            onClick={() => navigate('/ventas/nueva')}
            className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-[#7C3AED] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Nueva venta
          </button>
        )}
      </header>

      {/* Main Content */}
      <main className="lg:pl-64">
        <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
          {children}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (< 1024px) */}
      <nav
        aria-label="Navegación inferior"
        className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[#222034] bg-[#0D0D14]/95 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-[44px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
                    isActive
                      ? 'text-[#C4B5FD]'
                      : 'text-[#8B8AA3] hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div
                      className={`flex h-7 w-11 items-center justify-center rounded-lg transition-colors ${
                        isActive ? 'bg-[#7C3AED]/20 text-[#A78BFA]' : ''
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="truncate whitespace-nowrap">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
