import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, CreditCard, Plus, Search } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { VentaEstadoTag } from '../components/StatusBadge';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { VistaVenta } from '../types/database';
import { extractErrorMessage, formatCOP, formatFecha } from '../utils/format';

type FiltroEstado = 'activas' | 'al_dia' | 'en_mora' | 'pagada' | 'anulada';

const FILTROS: Array<{ key: FiltroEstado; label: string }> = [
  { key: 'activas', label: 'Activas' },
  { key: 'al_dia', label: 'Al día' },
  { key: 'en_mora', label: 'En mora' },
  { key: 'pagada', label: 'Pagadas' },
  { key: 'anulada', label: 'Anuladas' },
];

export function VentasPage() {
  const navigate = useNavigate();
  const [ventas, setVentas] = useState<VistaVenta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filtro, setFiltro] = useState<FiltroEstado>('activas');

  const loadVentas = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!isSupabaseConfigured) {
      setError('Falta configurar Supabase en src/config.ts');
      setLoading(false);
      return;
    }

    try {
      const { data, error: fetchError } = await supabase
        .from('vista_ventas')
        .select('*')
        .order('numero', { ascending: false });

      if (fetchError) throw fetchError;
      setVentas((data ?? []) as VistaVenta[]);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVentas();
  }, [loadVentas]);

  const filteredVentas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ventas.filter((v) => {
      const matchesStatus =
        filtro === 'activas'
          ? v.estado_cartera === 'al_dia' || v.estado_cartera === 'en_mora'
          : v.estado_cartera === filtro;

      if (!matchesStatus) return false;
      if (!q) return true;

      return (
        v.cliente_nombre.toLowerCase().includes(q) ||
        v.descripcion.toLowerCase().includes(q) ||
        String(v.numero).includes(q)
      );
    });
  }, [ventas, filtro, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Ventas a crédito
          </h1>
          <p className="mt-1 text-sm text-[#A1A1B5]">
            Consulta el estado, avance de pagos y saldo de cada crédito
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/ventas/nueva')}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Nueva venta
        </button>
      </div>

      {/* Search & Status Filter */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7F7E99]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por cliente, mercancía o N.°..."
            aria-label="Buscar ventas"
            className="min-h-[46px] w-full rounded-xl border border-[#28263B] bg-[#12121A] pl-10 pr-4 text-sm text-white placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
          />
        </div>

        <div
          role="tablist"
          aria-label="Filtrar ventas por estado"
          className="flex items-center gap-1 overflow-x-auto rounded-xl border border-[#242236] bg-[#12121A] p-1"
        >
          {FILTROS.map((f) => {
            const active = filtro === f.key;
            return (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFiltro(f.key)}
                className={`min-h-[38px] shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#7C3AED] text-white shadow-sm'
                    : 'text-[#A1A1B5] hover:bg-[#1B1929] hover:text-white'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <LoadingState rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadVentas} />
      ) : filteredVentas.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-6 w-6" />}
          title={
            search.trim()
              ? 'Sin resultados para tu búsqueda'
              : 'No hay ventas en este estado'
          }
          description={
            search.trim()
              ? 'Prueba con otro nombre, descripción o cambia el filtro de estado.'
              : 'Registra una nueva venta a crédito para comenzar a controlar tus cuotas.'
          }
          actionLabel={search.trim() ? 'Limpiar búsqueda' : 'Nueva venta'}
          onAction={() =>
            search.trim() ? setSearch('') : navigate('/ventas/nueva')
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredVentas.map((v) => {
            const total = Number(v.valor_total) || 1;
            const pagado = Number(v.total_pagado) || 0;
            const pct = Math.min(100, Math.max(0, Math.round((pagado / total) * 100)));
            const isAnulada = v.estado_cartera === 'anulada';

            return (
              <button
                key={v.id}
                type="button"
                onClick={() => navigate(`/ventas/${v.id}`)}
                className="group block w-full rounded-2xl border border-[#242236] bg-[#12121A] p-4 text-left transition-colors hover:border-[#493D75] hover:bg-[#161522] sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="font-mono text-xs font-medium text-[#A78BFA]">
                        N.° {v.numero}
                      </span>
                      <span className="text-xs text-[#56546E]">·</span>
                      <span
                        className={`truncate text-base font-semibold ${
                          isAnulada ? 'text-zinc-400 line-through' : 'text-white'
                        }`}
                      >
                        {v.cliente_nombre}
                      </span>
                    </div>
                    <p
                      className={`mt-1 truncate text-sm ${
                        isAnulada ? 'text-zinc-500 line-through' : 'text-[#A1A1B5]'
                      }`}
                    >
                      {v.descripcion}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <VentaEstadoTag estado={v.estado_cartera} />
                    <ChevronRight className="h-4 w-4 text-[#6B6A82] transition-transform group-hover:translate-x-0.5 group-hover:text-[#C4B5FD]" />
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1E1C2D]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isAnulada
                          ? 'bg-zinc-600'
                          : v.estado_cartera === 'en_mora'
                            ? 'bg-rose-500'
                            : v.estado_cartera === 'pagada'
                              ? 'bg-emerald-500'
                              : 'bg-[#8B5CF6]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#9E9CB5]">
                    <span>
                      Total:{' '}
                      <strong className="font-mono font-medium text-[#E4E4F0] tabular-nums">
                        {formatCOP(v.valor_total)}
                      </strong>
                    </span>
                    <span className="text-[#56546E]">·</span>
                    <span>
                      Saldo:{' '}
                      <strong className="font-mono font-semibold text-white tabular-nums">
                        {formatCOP(v.saldo)}
                      </strong>
                    </span>
                  </div>

                  <div className="text-[#9E9CB5]">
                    {v.proxima_fecha && !isAnulada && Number(v.saldo) > 0 ? (
                      <span>
                        Próxima cuota:{' '}
                        <span className="font-mono text-[#DDD6FE]">
                          {formatFecha(v.proxima_fecha)}
                        </span>
                      </span>
                    ) : (
                      <span>
                        Cuotas: <span className="font-mono">{v.cuotas_pagadas}/{v.numero_cuotas}</span>
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
