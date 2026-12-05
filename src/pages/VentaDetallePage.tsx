import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  Download,
  MessageCircle,
  MoreVertical,
  PlusCircle,
  Printer,
  RotateCcw,
  X,
} from 'lucide-react';
import { AbonoModal } from '../components/AbonoModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ReceiptPostPaymentModal } from '../components/ReceiptPostPaymentModal';
import { ErrorState, LoadingState } from '../components/StateViews';
import { CuotaEstadoTag, VentaEstadoTag } from '../components/StatusBadge';
import { useConfig } from '../context/ConfigContext';
import { useToast } from '../context/ToastContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { VistaCuota, VistaRecibo, VistaVenta } from '../types/database';
import {
  buildWhatsAppChatUrl,
  extractErrorMessage,
  formatCOP,
  formatFecha,
  formatFechaHora,
  formatFrecuencia,
  formatTipoPago,
} from '../utils/format';
import {
  downloadReceiptPdf,
  sendReceiptByWhatsApp,
  type ProximaCuotaInfo,
} from '../utils/receipt';

export function VentaDetallePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { config } = useConfig();
  const { showToast } = useToast();

  const [venta, setVenta] = useState<VistaVenta | null>(null);
  const [cuotas, setCuotas] = useState<VistaCuota[]>([]);
  const [recibos, setRecibos] = useState<VistaRecibo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showAbonoModal, setShowAbonoModal] = useState(false);
  const [showActionsMenu, setShowActionsMenu] = useState(false);
  const [showRevertConfirm, setShowRevertConfirm] = useState(false);
  const [reverting, setReverting] = useState(false);

  const [showAnularModal, setShowAnularModal] = useState(false);
  const [motivoAnulacion, setMotivoAnulacion] = useState('');
  const [anulando, setAnulando] = useState(false);

  const [postPaymentReceipt, setPostPaymentReceipt] = useState<{
    open: boolean;
    recibo: VistaRecibo | null;
    proximaCuota: ProximaCuotaInfo | null;
  }>({ open: false, recibo: null, proximaCuota: null });

  const loadDetalle = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    if (!isSupabaseConfigured) {
      setError('Falta configurar Supabase en src/config.ts');
      setLoading(false);
      return;
    }

    try {
      const [ventaRes, cuotasRes, recibosRes] = await Promise.all([
        supabase.from('vista_ventas').select('*').eq('id', id).maybeSingle(),
        supabase
          .from('vista_cuotas')
          .select('*')
          .eq('venta_id', id)
          .order('numero', { ascending: true }),
        supabase
          .from('vista_recibos')
          .select('*')
          .eq('venta_id', id)
          .order('recibo_numero', { ascending: false }),
      ]);

      if (ventaRes.error) throw ventaRes.error;
      if (cuotasRes.error) throw cuotasRes.error;
      if (recibosRes.error) throw recibosRes.error;

      if (!ventaRes.data) {
        setError('No encontramos esta venta.');
        setVenta(null);
      } else {
        setVenta(ventaRes.data as VistaVenta);
        setCuotas((cuotasRes.data ?? []) as VistaCuota[]);
        setRecibos((recibosRes.data ?? []) as VistaRecibo[]);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetalle();
  }, [loadDetalle]);

  const isActiva =
    venta?.estado_cartera === 'al_dia' || venta?.estado_cartera === 'en_mora';

  const hasRevertibleAbono = useMemo(
    () =>
      recibos.some(
        (r) => !r.anulado && !r.tipo.toLowerCase().includes('inicial')
      ),
    [recibos]
  );

  const proximaCuotaInfo: ProximaCuotaInfo | null = useMemo(() => {
    if (!venta || Number(venta.saldo) <= 0 || !venta.proxima_fecha) return null;
    return {
      fecha: venta.proxima_fecha,
      valor: Number(venta.proximo_valor ?? 0),
    };
  }, [venta]);

  const handleRevertirUltimoAbono = async () => {
    if (!venta) return;
    setReverting(true);
    try {
      const { error: rpcError } = await supabase.rpc('revertir_ultimo_abono', {
        p_venta_id: venta.id,
      });
      if (rpcError) {
        showToast(extractErrorMessage(rpcError), 'error');
        return;
      }
      showToast('Último abono revertido correctamente.', 'success');
      setShowRevertConfirm(false);
      await loadDetalle();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setReverting(false);
    }
  };

  const handleAnularVenta = async (e: FormEvent) => {
    e.preventDefault();
    if (!venta) return;
    const motivo = motivoAnulacion.trim();
    if (!motivo) {
      showToast('Debes escribir el motivo de la anulación.', 'error');
      return;
    }

    setAnulando(true);
    try {
      const { error: rpcError } = await supabase.rpc('anular_venta', {
        p_venta_id: venta.id,
        p_motivo: motivo,
      });
      if (rpcError) {
        showToast(extractErrorMessage(rpcError), 'error');
        return;
      }
      showToast(`Venta N.° ${venta.numero} anulada.`, 'success');
      setShowAnularModal(false);
      setMotivoAnulacion('');
      await loadDetalle();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setAnulando(false);
    }
  };

  const handleDownloadRecibo = (recibo: VistaRecibo) => {
    const filename = downloadReceiptPdf(recibo, config, proximaCuotaInfo);
    showToast(`Recibo ${filename} descargado`, 'success');
  };

  const handleWhatsAppRecibo = async (recibo: VistaRecibo) => {
    const result = await sendReceiptByWhatsApp(recibo, config, proximaCuotaInfo);
    if (result === 'downloaded') {
      showToast(
        'El PDF quedó descargado para que lo adjuntes en WhatsApp.',
        'info'
      );
    } else if (result === 'shared') {
      showToast('Recibo compartido correctamente.', 'success');
    }
  };

  if (loading) {
    return <LoadingState rows={5} />;
  }

  if (error || !venta) {
    return <ErrorState message={error ?? 'Venta no encontrada'} onRetry={loadDetalle} />;
  }

  const total = Number(venta.valor_total) || 1;
  const pagado = Number(venta.total_pagado) || 0;
  const pct = Math.min(100, Math.max(0, Math.round((pagado / total) * 100)));

  return (
    <div className="space-y-6">
      {/* Print-only Business Header */}
      <div className="hidden print-only border-b border-gray-300 pb-3">
        <p className="text-lg font-bold text-gray-900">
          {config?.nombre_negocio || 'Ventas a Crédito'}
        </p>
        <p className="text-xs text-gray-600">
          {[config?.documento ? `Doc: ${config.documento}` : null, config?.telefono ? `Tel: ${config.telefono}` : null]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>

      {/* Top Navigation & Actions */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/ventas')}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#28263B] bg-[#12121A] px-3.5 py-2 text-sm font-medium text-[#DDD6FE] hover:bg-[#1B1929]"
        >
          <ArrowLeft className="h-4 w-4" />
          Ventas
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#2B2940] bg-[#12121A] px-3.5 py-2 text-sm font-medium text-[#E4E4F0] hover:bg-[#1C1A2B]"
          >
            <Printer className="h-4 w-4 text-[#A78BFA]" />
            <span>Imprimir</span>
          </button>

          {isActiva && (
            <button
              type="button"
              onClick={() => setShowAbonoModal(true)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9]"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Registrar abono</span>
            </button>
          )}

          {(isActiva || hasRevertibleAbono) && (
            <div className="relative">
              <button
                type="button"
                aria-label="Acciones de la venta"
                aria-expanded={showActionsMenu}
                onClick={() => setShowActionsMenu((prev) => !prev)}
                className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-[#2B2940] bg-[#12121A] text-[#C4B5FD] hover:bg-[#1C1A2B]"
              >
                <MoreVertical className="h-4 w-4" />
              </button>

              {showActionsMenu && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setShowActionsMenu(false)}
                  />
                  <div className="absolute right-0 z-30 mt-2 w-56 overflow-hidden rounded-xl border border-[#2E2B45] bg-[#151421] p-1.5 shadow-2xl shadow-black/70">
                    <button
                      type="button"
                      disabled={!hasRevertibleAbono}
                      onClick={() => {
                        setShowActionsMenu(false);
                        setShowRevertConfirm(true);
                      }}
                      className="flex min-h-[42px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-[#E4E4F0] hover:bg-[#222033] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <RotateCcw className="h-4 w-4 text-amber-400" />
                      <span>Revertir último abono</span>
                    </button>

                    {isActiva && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowActionsMenu(false);
                          setShowAnularModal(true);
                        }}
                        className="flex min-h-[42px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-rose-300 hover:bg-rose-500/10"
                      >
                        <Ban className="h-4 w-4 text-rose-400" />
                        <span>Anular venta</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sale Header & Financial Summary */}
      <section className="print-surface rounded-2xl border border-[#28253E] bg-[#12121A] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-xs font-semibold text-[#A78BFA] print-text-dark">
                VENTA N.° {venta.numero}
              </span>
              <VentaEstadoTag estado={venta.estado_cartera} />
            </div>

            <h1
              className={`text-xl font-bold sm:text-2xl print-text-dark ${
                venta.estado_cartera === 'anulada'
                  ? 'text-zinc-400 line-through'
                  : 'text-white'
              }`}
            >
              {venta.descripcion}
            </h1>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#B8B8CC] print-text-muted">
              <Link
                to={`/clientes/${venta.cliente_id}`}
                className="font-medium text-[#DDD6FE] underline-offset-4 hover:underline print-text-dark"
              >
                {venta.cliente_nombre}
              </Link>
              <span>·</span>
              <span>Venta: {formatFecha(venta.fecha_venta)}</span>
              <span>·</span>
              <span>
                {venta.numero_cuotas} cuotas ({formatFrecuencia(venta.frecuencia)})
              </span>
            </div>
          </div>

          <a
            href={buildWhatsAppChatUrl(venta.cliente_telefono)}
            target="_blank"
            rel="noopener noreferrer"
            className="no-print inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#2E2B45] bg-[#181726] px-4 py-2 text-xs font-medium text-[#E4E4F0] transition-colors hover:border-emerald-500/40 hover:text-emerald-300"
          >
            <MessageCircle className="h-4 w-4 text-emerald-400" />
            WhatsApp cliente
          </a>
        </div>

        {venta.estado_cartera === 'anulada' && venta.motivo_anulacion && (
          <div className="mt-4 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 print-text-dark">
            <strong>Motivo de anulación:</strong> {venta.motivo_anulacion}
          </div>
        )}

        {/* Progress Bar */}
        <div className="no-print mt-5">
          <div className="mb-1.5 flex items-center justify-between text-xs text-[#A1A1B5]">
            <span>Progreso de pago</span>
            <span className="font-mono text-[#DDD6FE] tabular-nums">{pct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#1E1C2D]">
            <div
              className={`h-full rounded-full transition-all ${
                venta.estado_cartera === 'en_mora'
                  ? 'bg-rose-500'
                  : venta.estado_cartera === 'pagada'
                    ? 'bg-emerald-500'
                    : venta.estado_cartera === 'anulada'
                      ? 'bg-zinc-600'
                      : 'bg-[#8B5CF6]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Summary Figures */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#1F1D30] pt-5 sm:grid-cols-4 print-border">
          <div>
            <p className="text-xs text-[#9E9CB5] print-text-muted">Valor total</p>
            <p className="mt-1 font-mono text-lg font-semibold text-white tabular-nums print-text-dark">
              {formatCOP(venta.valor_total)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9E9CB5] print-text-muted">Total pagado</p>
            <p className="mt-1 font-mono text-lg font-semibold text-emerald-300 tabular-nums print-text-dark">
              {formatCOP(venta.total_pagado)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9E9CB5] print-text-muted">Saldo pendiente</p>
            <p className="mt-1 font-mono text-lg font-bold text-[#C4B5FD] tabular-nums print-text-dark">
              {formatCOP(venta.saldo)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9E9CB5] print-text-muted">Mora</p>
            <p
              className={`mt-1 font-mono text-lg font-semibold tabular-nums print-text-dark ${
                Number(venta.dias_mora) > 0 ? 'text-rose-400' : 'text-white'
              }`}
            >
              {Number(venta.dias_mora) > 0
                ? `${venta.dias_mora} días`
                : '0 días'}
            </p>
          </div>
        </div>
      </section>

      {/* Plan de Cuotas */}
      <section className="print-surface overflow-hidden rounded-2xl border border-[#252336] bg-[#12121A]">
        <div className="border-b border-[#1F1D30] px-5 py-4 print-border">
          <h2 className="text-base font-semibold text-white print-text-dark">
            Plan de cuotas
          </h2>
        </div>

        {/* Mobile Card View (< 640px) */}
        <div className="divide-y divide-[#1F1D30] sm:hidden print:hidden">
          {cuotas.map((c) => (
            <div key={c.id} className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-mono font-semibold text-[#A78BFA]">
                    Cuota #{c.numero}
                  </span>
                  <span className="text-[#56546E]">·</span>
                  <span className="font-mono text-xs text-[#D4D4E4] tabular-nums">
                    {formatFecha(c.fecha_vencimiento)}
                  </span>
                </div>
                <CuotaEstadoTag estado={c.estado} />
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="block text-[#85849E]">Valor</span>
                  <span className="font-mono font-medium text-white tabular-nums">
                    {formatCOP(c.valor)}
                  </span>
                </div>
                <div>
                  <span className="block text-[#85849E]">Pagado</span>
                  <span className="font-mono font-medium text-emerald-300 tabular-nums">
                    {formatCOP(c.pagado)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-[#85849E]">Saldo</span>
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {formatCOP(c.saldo)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop & Print Table View (>= 640px) */}
        <div className="hidden overflow-x-auto sm:block print:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#161522] text-xs text-[#A1A1B5] print:bg-gray-100 print:text-gray-700">
              <tr>
                <th className="px-5 py-3 font-medium">Cuota</th>
                <th className="px-5 py-3 font-medium">Vencimiento</th>
                <th className="px-5 py-3 text-right font-medium">Valor</th>
                <th className="px-5 py-3 text-right font-medium">Pagado</th>
                <th className="px-5 py-3 text-right font-medium">Saldo</th>
                <th className="px-5 py-3 text-right font-medium">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1C2D] print-border">
              {cuotas.map((c) => (
                <tr key={c.id} className="hover:bg-[#171624]">
                  <td className="px-5 py-3 font-mono font-medium text-[#A78BFA] print-text-dark">
                    #{c.numero}
                  </td>
                  <td className="px-5 py-3 font-mono text-[#E4E4F0] tabular-nums print-text-dark">
                    {formatFecha(c.fecha_vencimiento)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-[#E4E4F0] tabular-nums print-text-dark">
                    {formatCOP(c.valor)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-emerald-300 tabular-nums print-text-dark">
                    {formatCOP(c.pagado)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono font-semibold text-white tabular-nums print-text-dark">
                    {formatCOP(c.saldo)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <CuotaEstadoTag estado={c.estado} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Historial de Pagos */}
      <section className="print-surface overflow-hidden rounded-2xl border border-[#252336] bg-[#12121A]">
        <div className="border-b border-[#1F1D30] px-5 py-4 print-border">
          <h2 className="text-base font-semibold text-white print-text-dark">
            Historial de pagos y recibos
          </h2>
        </div>

        {recibos.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-[#8D8BA6]">
            No hay pagos registrados para esta venta.
          </p>
        ) : (
          <div className="divide-y divide-[#1F1D30] print-border">
            {recibos.map((r) => (
              <div
                key={r.id}
                className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                  r.anulado ? 'opacity-65' : ''
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span
                      className={`font-mono text-xs font-semibold ${
                        r.anulado
                          ? 'text-rose-400 line-through'
                          : 'text-[#C4B5FD] print-text-dark'
                      }`}
                    >
                      Recibo N.° {r.recibo_numero}
                    </span>
                    <span className="text-xs text-[#56546E]">·</span>
                    <span
                      className={`text-sm font-semibold ${
                        r.anulado
                          ? 'text-zinc-400 line-through'
                          : 'text-white print-text-dark'
                      }`}
                    >
                      {formatTipoPago(r.tipo)}
                    </span>
                    {r.anulado && (
                      <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[11px] font-bold text-rose-300">
                        ANULADO
                      </span>
                    )}
                  </div>

                  <p
                    className={`text-xs text-[#A1A1B5] print-text-muted ${
                      r.anulado ? 'line-through' : ''
                    }`}
                  >
                    {formatFechaHora(r.fecha)} · {r.medio || 'Efectivo'}
                    {r.cuotas_cubiertas ? ` · ${r.cuotas_cubiertas}` : ''}
                  </p>

                  {r.nota && (
                    <p className="text-xs italic text-[#8D8BA6] print-text-muted">
                      Nota: {r.nota}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                  <span
                    className={`font-mono text-base font-bold tabular-nums ${
                      r.anulado
                        ? 'text-zinc-400 line-through'
                        : 'text-emerald-300 print-text-dark'
                    }`}
                  >
                    {formatCOP(r.valor)}
                  </span>

                  <div className="no-print flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadRecibo(r)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#2E2B45] bg-[#181726] px-3 py-1.5 text-xs font-medium text-[#E4E4F0] hover:bg-[#222033]"
                    >
                      <Download className="h-3.5 w-3.5 text-[#A78BFA]" />
                      Recibo
                    </button>

                    <button
                      type="button"
                      onClick={() => handleWhatsAppRecibo(r)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#2E2B45] bg-[#181726] px-3 py-1.5 text-xs font-medium text-emerald-300 hover:border-emerald-500/40 hover:bg-[#1C2122]"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                      WhatsApp
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modals */}
      <AbonoModal
        open={showAbonoModal}
        venta={venta}
        onClose={() => setShowAbonoModal(false)}
        onSuccess={(recibo, nextInfo) => {
          setShowAbonoModal(false);
          setPostPaymentReceipt({
            open: true,
            recibo,
            proximaCuota: nextInfo,
          });
          void loadDetalle();
        }}
      />

      <ReceiptPostPaymentModal
        open={postPaymentReceipt.open}
        recibo={postPaymentReceipt.recibo}
        proximaCuota={postPaymentReceipt.proximaCuota}
        title="Abono registrado"
        onClose={() =>
          setPostPaymentReceipt({
            open: false,
            recibo: null,
            proximaCuota: null,
          })
        }
      />

      <ConfirmDialog
        open={showRevertConfirm}
        title="Revertir último abono"
        description="Esta acción devolverá las cuotas afectadas a su estado anterior y marcará el último recibo como ANULADO (el abono inicial no se revierte). ¿Deseas continuar?"
        confirmLabel="Sí, revertir abono"
        loading={reverting}
        onCancel={() => setShowRevertConfirm(false)}
        onConfirm={handleRevertirUltimoAbono}
      />

      {/* Anular Venta Dialog with Required Motivo */}
      {showAnularModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="anular-venta-title"
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <div className="w-full max-w-md rounded-t-3xl border border-[#2C2942] bg-[#12121A] p-6 shadow-2xl shadow-black/80 sm:rounded-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 id="anular-venta-title" className="text-lg font-semibold text-white">
                  Anular venta N.° {venta.numero}
                </h2>
                <p className="mt-1 text-xs text-[#A1A1B5]">
                  La venta saldrá de la cartera y de los reportes de mora, pero quedará en el historial.
                </p>
              </div>
              <button
                type="button"
                disabled={anulando}
                onClick={() => setShowAnularModal(false)}
                aria-label="Cerrar"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-[#A1A1B5] hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAnularVenta} className="space-y-4">
              <div>
                <label
                  htmlFor="motivo-anulacion"
                  className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
                >
                  Motivo de anulación <span className="text-rose-400">*</span>
                </label>
                <textarea
                  id="motivo-anulacion"
                  rows={3}
                  required
                  disabled={anulando}
                  value={motivoAnulacion}
                  onChange={(e) => setMotivoAnulacion(e.target.value)}
                  placeholder="Ej. El cliente devolvió la mercancía o hubo error al digitar la venta"
                  className="w-full rounded-xl border border-[#2B2940] bg-[#161522] p-3.5 text-sm text-white placeholder:text-[#6B6A82] focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/25"
                />
              </div>

              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={anulando}
                  onClick={() => setShowAnularModal(false)}
                  className="min-h-[44px] rounded-xl border border-[#2D2B42] bg-[#181724] px-5 py-2.5 text-sm font-medium text-[#E4E4F0] hover:bg-[#222033]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={anulando}
                  className="min-h-[44px] rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-500 disabled:opacity-60"
                >
                  {anulando ? 'Anulando...' : 'Confirmar anulación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
