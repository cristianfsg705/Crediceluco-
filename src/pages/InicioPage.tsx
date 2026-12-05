import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  HandCoins,
  MessageCircle,
  Plus,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { AbonoModal } from '../components/AbonoModal';
import { ReceiptPostPaymentModal } from '../components/ReceiptPostPaymentModal';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  VistaRecibo,
  VistaResumenCartera,
  VistaVenta,
} from '../types/database';
import {
  buildWhatsAppChatUrl,
  extractErrorMessage,
  formatCOP,
  formatFecha,
  getHoyBogota,
} from '../utils/format';
import type { ProximaCuotaInfo } from '../utils/receipt';

export function InicioPage() {
  const navigate = useNavigate();
  const [resumen, setResumen] = useState<VistaResumenCartera | null>(null);
  const [cobros, setCobros] = useState<VistaVenta[]>([]);
  const [hoy, setHoy] = useState<string>(getHoyBogota());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [abonoVenta, setAbonoVenta] = useState<VistaVenta | null>(null);
  const [reciboModal, setReciboModal] = useState<{
    open: boolean;
    recibo: VistaRecibo | null;
    proximaCuota: ProximaCuotaInfo | null;
    ventaId: string | null;
  }>({ open: false, recibo: null, proximaCuota: null, ventaId: null });

  const loadInicio = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!isSupabaseConfigured) {
      setError('Falta configurar Supabase en src/config.ts');
      setLoading(false);
      return;
    }

    try {
      const hoyLocal = getHoyBogota();

      const [resumenRes, ventasRes, hoyRpcRes] = await Promise.all([
        supabase.from('vista_resumen_cartera').select('*').maybeSingle(),
        supabase
          .from('vista_ventas')
          .select('*')
          .in('estado_cartera', ['en_mora', 'al_dia']),
        supabase.rpc('hoy_bogota'),
      ]);

      if (resumenRes.error) throw resumenRes.error;
      if (ventasRes.error) throw ventasRes.error;

      const fechaHoy =
        typeof hoyRpcRes.data === 'string' && hoyRpcRes.data
          ? hoyRpcRes.data
          : hoyLocal;
      setHoy(fechaHoy);

      setResumen(
        (resumenRes.data as VistaResumenCartera | null) ?? {
          cartera_actual: 0,
          cartera_vencida: 0,
          ventas_activas: 0,
          ventas_en_mora: 0,
          clientes_con_saldo: 0,
          recaudo_mes: 0,
          por_cobrar_7_dias: 0,
        }
      );

      const allActivas = (ventasRes.data ?? []) as VistaVenta[];
      const filtradas = allActivas
        .filter(
          (v) =>
            v.estado_cartera === 'en_mora' ||
            (v.proxima_fecha !== null && v.proxima_fecha === fechaHoy)
        )
        .sort((a, b) => {
          const moraDiff = Number(b.dias_mora) - Number(a.dias_mora);
          if (moraDiff !== 0) return moraDiff;
          return Number(b.valor_vencido) - Number(a.valor_vencido);
        });

      setCobros(filtradas);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInicio();
  }, [loadInicio]);

  const handleAbonoSuccess = (
    recibo: VistaRecibo,
    proximaCuota: ProximaCuotaInfo | null
  ) => {
    const ventaId = abonoVenta?.id ?? recibo.venta_id;
    setAbonoVenta(null);
    setReciboModal({
      open: true,
      recibo,
      proximaCuota,
      ventaId,
    });
    void loadInicio();
  };

  return (
    <div className="space-y-7">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Resumen de cartera
          </h1>
          <p className="mt-1 text-sm text-[#A1A1B5]">
            Hoy en Colombia: <span className="font-mono text-[#DDD6FE]">{formatFecha(hoy)}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/ventas/nueva')}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#7C3AED]/25 transition-colors hover:bg-[#6D28D9] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Nueva venta
        </button>
      </div>

      {loading ? (
        <LoadingState rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadInicio} />
      ) : (
        <>
          {/* KPI Summary Grid */}
          <section aria-label="Indicadores de cartera">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
              {/* Cartera actual */}
              <div className="rounded-2xl border border-[#2C2747] bg-[#13121E] p-5">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#B7B4CC]">
                  <span>Cartera actual</span>
                  <Wallet className="h-4 w-4 text-[#A78BFA]" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums sm:text-[26px]">
                  {formatCOP(resumen?.cartera_actual ?? 0)}
                </p>
                <p className="mt-1.5 text-xs text-[#8D8BA6]">
                  En {resumen?.clientes_con_saldo ?? 0} clientes con saldo
                </p>
              </div>

              {/* Cartera vencida */}
              <div className="rounded-2xl border border-[#2D2230] bg-[#151118] p-5">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#D1B5C2]">
                  <span>Cartera vencida</span>
                  <AlertTriangle className="h-4 w-4 text-rose-400" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-rose-300 tabular-nums sm:text-[26px]">
                  {formatCOP(resumen?.cartera_vencida ?? 0)}
                </p>
                <p className="mt-1.5 text-xs text-[#9C8B98]">
                  {resumen?.ventas_en_mora ?? 0} {(resumen?.ventas_en_mora ?? 0) === 1 ? 'venta en mora' : 'ventas en mora'}
                </p>
              </div>

              {/* Recaudo del mes */}
              <div className="rounded-2xl border border-[#222933] bg-[#11151B] p-5">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#A9C2B8]">
                  <span>Recaudo del mes</span>
                  <TrendingUp className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-emerald-300 tabular-nums sm:text-[26px]">
                  {formatCOP(resumen?.recaudo_mes ?? 0)}
                </p>
                <p className="mt-1.5 text-xs text-[#849991]">
                  Abonos e iniciales recibidos
                </p>
              </div>

              {/* Por cobrar próximos 7 días */}
              <div className="rounded-2xl border border-[#252336] bg-[#12121A] p-5">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#A1A1B5]">
                  <span>Por cobrar (próximos 7 días)</span>
                  <CalendarClock className="h-4 w-4 text-[#A78BFA]" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-[#DDD6FE] tabular-nums">
                  {formatCOP(resumen?.por_cobrar_7_dias ?? 0)}
                </p>
                <p className="mt-1.5 text-xs text-[#85849E]">
                  Cuotas con vencimiento cercano
                </p>
              </div>

              {/* Ventas activas */}
              <div className="rounded-2xl border border-[#252336] bg-[#12121A] p-5">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#A1A1B5]">
                  <span>Ventas activas</span>
                  <HandCoins className="h-4 w-4 text-[#A78BFA]" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                  {resumen?.ventas_activas ?? 0}
                </p>
                <p className="mt-1.5 text-xs text-[#85849E]">
                  Al día y en mora
                </p>
              </div>

              {/* Ventas en mora */}
              <div className="rounded-2xl border border-[#252336] bg-[#12121A] p-5">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#A1A1B5]">
                  <span>Ventas en mora</span>
                  <AlertTriangle className="h-4 w-4 text-rose-400" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                  {resumen?.ventas_en_mora ?? 0}
                </p>
                <Link
                  to="/reportes"
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#A78BFA] hover:text-[#C4B5FD]"
                >
                  Ver reporte de mora
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </section>

          {/* Cobros de hoy y vencidos */}
          <section aria-label="Cobros de hoy y vencidos" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Cobros de hoy y vencidos
                </h2>
                <p className="text-xs text-[#A1A1B5]">
                  Ordenados por días de mora para priorizar tu cobro
                </p>
              </div>
              {cobros.length > 0 && (
                <span className="font-mono text-xs font-medium text-[#C4B5FD] tabular-nums">
                  {cobros.length} {cobros.length === 1 ? 'pendiente' : 'pendientes'}
                </span>
              )}
            </div>

            {cobros.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="h-6 w-6 text-emerald-400" />}
                title="Todo al día por hoy"
                description="No tienes cuotas vencidas ni cobros programados para hoy. Puedes registrar una nueva venta o revisar el listado completo."
                actionLabel="Ver ventas"
                onAction={() => navigate('/ventas')}
              />
            ) : (
              <div className="divide-y divide-[#1F1D30] overflow-hidden rounded-2xl border border-[#252336] bg-[#12121A]">
                {cobros.map((venta) => {
                  const isMora = Number(venta.dias_mora) > 0;
                  const waHref = buildWhatsAppChatUrl(venta.cliente_telefono);

                  return (
                    <div
                      key={venta.id}
                      className="flex flex-col gap-4 p-4 transition-colors hover:bg-[#171624] sm:flex-row sm:items-center sm:justify-between sm:px-5"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <Link
                            to={`/ventas/${venta.id}`}
                            className="truncate text-base font-semibold text-white hover:text-[#C4B5FD]"
                          >
                            {venta.cliente_nombre}
                          </Link>
                          <span className="text-xs text-[#85849E]">·</span>
                          <span className="font-mono text-xs text-[#A78BFA]">
                            Venta N.° {venta.numero}
                          </span>
                        </div>

                        <p className="truncate text-sm text-[#A1A1B5]">
                          {venta.descripcion}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs">
                          <span className="text-[#9E9CB5]">
                            Saldo:{' '}
                            <strong className="font-mono font-semibold text-white tabular-nums">
                              {formatCOP(venta.saldo)}
                            </strong>
                          </span>

                          {Number(venta.valor_vencido) > 0 && (
                            <>
                              <span className="text-[#56546E]">·</span>
                              <span className="text-rose-300">
                                Vencido:{' '}
                                <strong className="font-mono font-semibold tabular-nums">
                                  {formatCOP(venta.valor_vencido)}
                                </strong>
                              </span>
                            </>
                          )}

                          <span className="text-[#56546E]">·</span>
                          {isMora ? (
                            <span className="font-medium text-rose-400 tabular-nums">
                              {venta.dias_mora}{' '}
                              {Number(venta.dias_mora) === 1 ? 'día de mora' : 'días de mora'}
                            </span>
                          ) : (
                            <span className="font-medium text-amber-300">
                              Cuota vence hoy ({formatCOP(venta.proximo_valor)})
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Escribir por WhatsApp a ${venta.cliente_nombre}`}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#2E2B45] bg-[#181726] px-3.5 py-2 text-xs font-medium text-[#E4E4F0] transition-colors hover:border-emerald-500/40 hover:text-emerald-300"
                        >
                          <MessageCircle className="h-4 w-4 text-emerald-400" />
                          <span>WhatsApp</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => setAbonoVenta(venta)}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#6D28D9] sm:flex-initial whitespace-nowrap"
                        >
                          Abonar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      <AbonoModal
        open={Boolean(abonoVenta)}
        venta={abonoVenta}
        onClose={() => setAbonoVenta(null)}
        onSuccess={handleAbonoSuccess}
      />

      <ReceiptPostPaymentModal
        open={reciboModal.open}
        recibo={reciboModal.recibo}
        proximaCuota={reciboModal.proximaCuota}
        title="Abono registrado"
        onClose={() =>
          setReciboModal({
            open: false,
            recibo: null,
            proximaCuota: null,
            ventaId: null,
          })
        }
        onViewSale={
          reciboModal.ventaId
            ? () => {
                const targetId = reciboModal.ventaId;
                setReciboModal({
                  open: false,
                  recibo: null,
                  proximaCuota: null,
                  ventaId: null,
                });
                navigate(`/ventas/${targetId}`);
              }
            : undefined
        }
      />
    </div>
  );
}
