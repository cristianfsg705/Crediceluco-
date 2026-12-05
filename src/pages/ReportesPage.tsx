import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  ChevronRight,
  FileSearch,
  Search,
  Wallet,
} from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { VentaEstadoTag } from '../components/StatusBadge';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { VistaEdadCartera, VistaVenta } from '../types/database';
import { extractErrorMessage, formatCOP, formatFecha } from '../utils/format';

type ReportTab = 'cartera_actual' | 'cartera_morosa' | 'por_venta';

const TABS: Array<{ key: ReportTab; label: string }> = [
  { key: 'cartera_actual', label: 'Cartera actual' },
  { key: 'cartera_morosa', label: 'Cartera morosa' },
  { key: 'por_venta', label: 'Reporte por venta' },
];

export function ReportesPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<ReportTab>('cartera_actual');
  const [ventas, setVentas] = useState<VistaVenta[]>([]);
  const [edades, setEdades] = useState<VistaEdadCartera[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ventaSearch, setVentaSearch] = useState('');

  const loadReportes = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!isSupabaseConfigured) {
      setError('Falta configurar Supabase en src/config.ts');
      setLoading(false);
      return;
    }

    try {
      const [ventasRes, edadesRes] = await Promise.all([
        supabase
          .from('vista_ventas')
          .select('*')
          .order('numero', { ascending: false }),
        supabase
          .from('vista_edades_cartera')
          .select('*')
          .order('orden', { ascending: true }),
      ]);

      if (ventasRes.error) throw ventasRes.error;
      if (edadesRes.error) throw edadesRes.error;

      setVentas((ventasRes.data ?? []) as VistaVenta[]);
      setEdades((edadesRes.data ?? []) as VistaEdadCartera[]);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReportes();
  }, [loadReportes]);

  const carteraActual = useMemo(
    () =>
      ventas
        .filter((v) => v.estado_cartera === 'al_dia' || v.estado_cartera === 'en_mora')
        .sort((a, b) => a.cliente_nombre.localeCompare(b.cliente_nombre, 'es')),
    [ventas]
  );

  const totalCarteraActual = useMemo(
    () => carteraActual.reduce((sum, v) => sum + Number(v.saldo || 0), 0),
    [carteraActual]
  );

  const carteraMorosa = useMemo(
    () =>
      ventas
        .filter((v) => v.estado_cartera === 'en_mora')
        .sort((a, b) => Number(b.dias_mora) - Number(a.dias_mora)),
    [ventas]
  );

  const totalVencidoMora = useMemo(
    () => carteraMorosa.reduce((sum, v) => sum + Number(v.valor_vencido || 0), 0),
    [carteraMorosa]
  );

  const totalSaldoMora = useMemo(
    () => carteraMorosa.reduce((sum, v) => sum + Number(v.saldo || 0), 0),
    [carteraMorosa]
  );

  const maxEdadValor = useMemo(
    () => Math.max(1, ...edades.map((e) => Number(e.valor || 0))),
    [edades]
  );

  const ventasBuscadas = useMemo(() => {
    const q = ventaSearch.trim().toLowerCase();
    if (!q) return ventas;
    return ventas.filter(
      (v) =>
        v.cliente_nombre.toLowerCase().includes(q) ||
        v.descripcion.toLowerCase().includes(q) ||
        String(v.numero).includes(q)
    );
  }, [ventas, ventaSearch]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Reportes
        </h1>
        <p className="mt-1 text-sm text-[#A1A1B5]">
          Análisis de cartera activa, edades de mora y consulta individual por venta
        </p>
      </div>

      {/* Report Tabs */}
      <div
        role="tablist"
        aria-label="Tipo de reporte"
        className="flex items-center gap-1 overflow-x-auto rounded-xl border border-[#242236] bg-[#12121A] p-1 sm:inline-flex"
      >
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={`min-h-[40px] shrink-0 rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#7C3AED] text-white shadow-sm'
                  : 'text-[#A1A1B5] hover:bg-[#1B1929] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <LoadingState rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadReportes} />
      ) : (
        <>
          {/* Tab 1: Cartera Actual */}
          {tab === 'cartera_actual' && (
            <section className="space-y-4">
              {carteraActual.length === 0 ? (
                <EmptyState
                  icon={<Wallet className="h-6 w-6" />}
                  title="Sin cartera activa"
                  description="No tienes ventas activas con saldo pendiente en este momento."
                  actionLabel="Registrar venta"
                  onAction={() => navigate('/ventas/nueva')}
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-[#252336] bg-[#12121A]">
                  {/* Mobile cards */}
                  <div className="divide-y divide-[#1F1D30] sm:hidden">
                    {carteraActual.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => navigate(`/ventas/${v.id}`)}
                        className="block w-full space-y-1.5 p-4 text-left hover:bg-[#171624]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-white">
                            {v.cliente_nombre}
                          </span>
                          <span className="font-mono text-sm font-bold text-[#C4B5FD] tabular-nums">
                            {formatCOP(v.saldo)}
                          </span>
                        </div>
                        <p className="truncate text-xs text-[#9E9CB5]">
                          Venta N.° {v.numero} · {v.descripcion}
                        </p>
                        <div className="flex items-center justify-between text-xs text-[#85849E]">
                          <span>
                            Próx. cuota:{' '}
                            {v.proxima_fecha ? formatFecha(v.proxima_fecha) : '—'}
                          </span>
                          <span className="font-mono text-[#E4E4F0] tabular-nums">
                            {v.proximo_valor ? formatCOP(v.proximo_valor) : '—'}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#161522] text-xs text-[#A1A1B5]">
                        <tr>
                          <th className="px-5 py-3 font-medium">Cliente / Venta</th>
                          <th className="px-5 py-3 font-medium">Estado</th>
                          <th className="px-5 py-3 font-medium">Próxima fecha</th>
                          <th className="px-5 py-3 text-right font-medium">Próximo valor</th>
                          <th className="px-5 py-3 text-right font-medium">Saldo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E1C2D]">
                        {carteraActual.map((v) => (
                          <tr
                            key={v.id}
                            onClick={() => navigate(`/ventas/${v.id}`)}
                            className="cursor-pointer transition-colors hover:bg-[#171624]"
                          >
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-white">
                                {v.cliente_nombre}
                              </p>
                              <p className="text-xs text-[#9E9CB5]">
                                N.° {v.numero} · {v.descripcion}
                              </p>
                            </td>
                            <td className="px-5 py-3.5">
                              <VentaEstadoTag estado={v.estado_cartera} />
                            </td>
                            <td className="px-5 py-3.5 font-mono text-xs text-[#D4D4E4] tabular-nums">
                              {v.proxima_fecha ? formatFecha(v.proxima_fecha) : '—'}
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono text-[#D4D4E4] tabular-nums">
                              {v.proximo_valor ? formatCOP(v.proximo_valor) : '—'}
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono font-semibold text-white tabular-nums">
                              {formatCOP(v.saldo)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Footer Total */}
                  <div className="flex items-center justify-between border-t border-[#2C2845] bg-[#161423] px-5 py-4">
                    <span className="text-sm font-semibold text-[#DDD6FE]">
                      Total cartera actual ({carteraActual.length}{' '}
                      {carteraActual.length === 1 ? 'venta' : 'ventas'})
                    </span>
                    <span className="font-mono text-lg font-bold text-white tabular-nums">
                      {formatCOP(totalCarteraActual)}
                    </span>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Tab 2: Cartera Morosa + Edades */}
          {tab === 'cartera_morosa' && (
            <section className="space-y-6">
              {/* Edades de mora */}
              {edades.length > 0 && (
                <div className="rounded-2xl border border-[#252336] bg-[#12121A] p-5">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-[#A78BFA]" />
                      <h2 className="text-base font-semibold text-white">
                        Edades de mora
                      </h2>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {edades.map((e) => {
                      const widthPct = Math.round(
                        (Number(e.valor || 0) / maxEdadValor) * 100
                      );
                      return (
                        <div
                          key={e.orden}
                          className="rounded-xl border border-[#222034] bg-[#0D0D14] p-4"
                        >
                          <div className="flex items-center justify-between text-xs text-[#A1A1B5]">
                            <span className="font-medium text-[#E4E4F0]">
                              {e.rango}
                            </span>
                            <span className="font-mono tabular-nums">
                              {e.ventas} {Number(e.ventas) === 1 ? 'venta' : 'ventas'}
                            </span>
                          </div>
                          <p className="mt-2 font-mono text-lg font-bold text-rose-300 tabular-nums">
                            {formatCOP(e.valor)}
                          </p>
                          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#1C1B2B]">
                            <div
                              className="h-full rounded-full bg-rose-500"
                              style={{ width: `${Number(e.valor) > 0 ? Math.max(8, widthPct) : 0}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {carteraMorosa.length === 0 ? (
                <EmptyState
                  icon={<AlertTriangle className="h-6 w-6 text-emerald-400" />}
                  title="Sin cartera morosa"
                  description="Todas tus ventas activas están al día. No hay cuotas vencidas."
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-[#2D2230] bg-[#12121A]">
                  <div className="divide-y divide-[#1F1D30] sm:hidden">
                    {carteraMorosa.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => navigate(`/ventas/${v.id}`)}
                        className="block w-full space-y-1.5 p-4 text-left hover:bg-[#171624]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-white">
                            {v.cliente_nombre}
                          </span>
                          <span className="font-mono text-xs font-semibold text-rose-400 tabular-nums">
                            {v.dias_mora} días
                          </span>
                        </div>
                        <p className="truncate text-xs text-[#9E9CB5]">
                          N.° {v.numero} · {v.descripcion}
                        </p>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-rose-300">
                            Vencido:{' '}
                            <strong className="font-mono tabular-nums">
                              {formatCOP(v.valor_vencido)}
                            </strong>
                          </span>
                          <span className="text-[#D4D4E4]">
                            Saldo:{' '}
                            <strong className="font-mono tabular-nums">
                              {formatCOP(v.saldo)}
                            </strong>
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#161522] text-xs text-[#A1A1B5]">
                        <tr>
                          <th className="px-5 py-3 font-medium">Cliente / Venta</th>
                          <th className="px-5 py-3 text-right font-medium">Días mora</th>
                          <th className="px-5 py-3 text-right font-medium">Valor vencido</th>
                          <th className="px-5 py-3 text-right font-medium">Saldo total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E1C2D]">
                        {carteraMorosa.map((v) => (
                          <tr
                            key={v.id}
                            onClick={() => navigate(`/ventas/${v.id}`)}
                            className="cursor-pointer transition-colors hover:bg-[#171624]"
                          >
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-white">
                                {v.cliente_nombre}
                              </p>
                              <p className="text-xs text-[#9E9CB5]">
                                N.° {v.numero} · {v.descripcion}
                              </p>
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono font-semibold text-rose-400 tabular-nums">
                              {v.dias_mora} días
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono font-semibold text-rose-300 tabular-nums">
                              {formatCOP(v.valor_vencido)}
                            </td>
                            <td className="px-5 py-3.5 text-right font-mono font-semibold text-white tabular-nums">
                              {formatCOP(v.saldo)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2D2230] bg-[#17121A] px-5 py-4 text-sm">
                    <span className="font-semibold text-rose-200">
                      Totales en mora ({carteraMorosa.length})
                    </span>
                    <div className="flex items-center gap-5">
                      <span className="text-xs text-rose-300">
                        Vencido:{' '}
                        <strong className="font-mono text-sm tabular-nums">
                          {formatCOP(totalVencidoMora)}
                        </strong>
                      </span>
                      <span className="text-xs text-[#DDD6FE]">
                        Saldo:{' '}
                        <strong className="font-mono text-sm text-white tabular-nums">
                          {formatCOP(totalSaldoMora)}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Tab 3: Reporte por Venta */}
          {tab === 'por_venta' && (
            <section className="space-y-4">
              <div className="relative max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7F7E99]" />
                <input
                  type="search"
                  value={ventaSearch}
                  onChange={(e) => setVentaSearch(e.target.value)}
                  placeholder="Buscar venta por N.°, cliente o mercancía..."
                  aria-label="Buscar venta para reporte"
                  className="min-h-[46px] w-full rounded-xl border border-[#28263B] bg-[#12121A] pl-10 pr-4 text-sm text-white placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                />
              </div>

              {ventasBuscadas.length === 0 ? (
                <EmptyState
                  icon={<FileSearch className="h-6 w-6" />}
                  title="Sin ventas coincidentes"
                  description="Prueba con otro término de búsqueda."
                  actionLabel="Limpiar búsqueda"
                  onAction={() => setVentaSearch('')}
                />
              ) : (
                <div className="divide-y divide-[#1F1D30] overflow-hidden rounded-2xl border border-[#252336] bg-[#12121A]">
                  {ventasBuscadas.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => navigate(`/ventas/${v.id}`)}
                      className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-[#171624] sm:px-5"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#A78BFA]">
                            N.° {v.numero}
                          </span>
                          <span className="truncate font-semibold text-white">
                            {v.cliente_nombre}
                          </span>
                          <VentaEstadoTag estado={v.estado_cartera} />
                        </div>
                        <p className="truncate text-xs text-[#9E9CB5]">
                          {v.descripcion} · Venta: {formatFecha(v.fecha_venta)}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <div className="text-right">
                          <span className="block text-[11px] text-[#85849E]">Saldo</span>
                          <span className="font-mono text-sm font-semibold text-white tabular-nums">
                            {formatCOP(v.saldo)}
                          </span>
                        </div>
                        <ChevronRight className="h-4 w-4 text-[#6B6A82]" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
