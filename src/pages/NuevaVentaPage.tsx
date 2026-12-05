import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, Search, UserPlus } from 'lucide-react';
import { ClienteFormModal } from '../components/ClienteFormModal';
import { MoneyInput } from '../components/MoneyInput';
import { ReceiptPostPaymentModal } from '../components/ReceiptPostPaymentModal';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useToast } from '../context/ToastContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  Cliente,
  FrecuenciaPago,
  Venta,
  VistaRecibo,
} from '../types/database';
import {
  calcularPlanCuotas,
  extractErrorMessage,
  formatCOP,
  formatFecha,
  getDefaultFirstInstallmentDate,
  getHoyBogota,
} from '../utils/format';
import type { ProximaCuotaInfo } from '../utils/receipt';

const MEDIOS_PAGO = ['Efectivo', 'Nequi', 'Daviplata', 'Transferencia', 'Otro'];

export function NuevaVentaPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedClienteId = searchParams.get('cliente') ?? '';
  const { showToast } = useToast();

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loadingClientes, setLoadingClientes] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [clientSearch, setClientSearch] = useState('');
  const [selectedClienteId, setSelectedClienteId] = useState(preselectedClienteId);
  const [showClienteModal, setShowClienteModal] = useState(false);

  const hoy = getHoyBogota();
  const [descripcion, setDescripcion] = useState('');
  const [valorTotal, setValorTotal] = useState<number>(0);
  const [abonoInicial, setAbonoInicial] = useState<number>(0);
  const [medio, setMedio] = useState<string>('Efectivo');
  const [numeroCuotas, setNumeroCuotas] = useState<number>(3);
  const [frecuencia, setFrecuencia] = useState<FrecuenciaPago>('mensual');
  const [fechaVenta, setFechaVenta] = useState<string>(hoy);
  const [fechaPrimeraCuota, setFechaPrimeraCuota] = useState<string>(() =>
    getDefaultFirstInstallmentDate(hoy, 'mensual')
  );
  const [customFirstDate, setCustomFirstDate] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [receiptState, setReceiptState] = useState<{
    open: boolean;
    recibo: VistaRecibo | null;
    proximaCuota: ProximaCuotaInfo | null;
    ventaId: string | null;
  }>({ open: false, recibo: null, proximaCuota: null, ventaId: null });

  const loadClientes = useCallback(async () => {
    setLoadingClientes(true);
    setLoadError(null);
    if (!isSupabaseConfigured) {
      setLoadError('Falta configurar Supabase en src/config.ts');
      setLoadingClientes(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('clientes')
        .select('*')
        .order('nombre', { ascending: true });
      if (error) throw error;
      setClientes((data ?? []) as Cliente[]);
    } catch (err) {
      setLoadError(extractErrorMessage(err));
    } finally {
      setLoadingClientes(false);
    }
  }, []);

  useEffect(() => {
    void loadClientes();
  }, [loadClientes]);

  const handleFechaVentaChange = (newDate: string) => {
    setFechaVenta(newDate);
    if (!customFirstDate && newDate) {
      setFechaPrimeraCuota(getDefaultFirstInstallmentDate(newDate, frecuencia));
    }
  };

  const handleFrecuenciaChange = (newFreq: FrecuenciaPago) => {
    setFrecuencia(newFreq);
    if (!customFirstDate && fechaVenta) {
      setFechaPrimeraCuota(getDefaultFirstInstallmentDate(fechaVenta, newFreq));
    }
  };

  const filteredClientes = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return clientes;
    return clientes.filter(
      (c) =>
        c.nombre.toLowerCase().includes(q) ||
        (c.documento?.toLowerCase().includes(q) ?? false) ||
        (c.telefono?.toLowerCase().includes(q) ?? false)
    );
  }, [clientes, clientSearch]);

  const selectedCliente = useMemo(
    () => clientes.find((c) => c.id === selectedClienteId) ?? null,
    [clientes, selectedClienteId]
  );

  const saldoAFinanciar = Math.max(0, valorTotal - abonoInicial);
  const abonoValido = abonoInicial > 0 && abonoInicial < valorTotal;

  const planPreview = useMemo(() => {
    if (!abonoValido || numeroCuotas < 1 || !fechaPrimeraCuota) return [];
    return calcularPlanCuotas(
      valorTotal,
      abonoInicial,
      numeroCuotas,
      frecuencia,
      fechaPrimeraCuota
    );
  }, [abonoValido, valorTotal, abonoInicial, numeroCuotas, frecuencia, fechaPrimeraCuota]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!selectedClienteId) {
      showToast('Selecciona o crea un cliente para la venta.', 'error');
      return;
    }
    if (!descripcion.trim()) {
      showToast('Describe la mercancía vendida.', 'error');
      return;
    }
    if (valorTotal <= 0) {
      showToast('El valor total debe ser mayor a cero.', 'error');
      return;
    }
    if (abonoInicial <= 0) {
      showToast('El abono inicial es obligatorio y debe ser mayor a cero.', 'error');
      return;
    }
    if (abonoInicial >= valorTotal) {
      showToast(
        'El abono inicial debe ser menor que el valor total de la venta.',
        'error'
      );
      return;
    }
    if (numeroCuotas < 1) {
      showToast('Debe haber al menos 1 cuota.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const { data: ventaData, error: rpcError } = await supabase.rpc(
        'crear_venta',
        {
          p_cliente_id: selectedClienteId,
          p_descripcion: descripcion.trim(),
          p_valor_total: valorTotal,
          p_abono_inicial: abonoInicial,
          p_numero_cuotas: numeroCuotas,
          p_frecuencia: frecuencia,
          p_fecha_primera_cuota: fechaPrimeraCuota,
          p_fecha_venta: fechaVenta,
          p_medio: medio,
        }
      );

      if (rpcError) {
        showToast(extractErrorMessage(rpcError), 'error');
        return;
      }

      const createdVenta = ventaData as Venta;

      const [{ data: reciboData }, { data: vistaVenta }] = await Promise.all([
        supabase
          .from('vista_recibos')
          .select('*')
          .eq('venta_id', createdVenta.id)
          .order('recibo_numero', { ascending: true })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('vista_ventas')
          .select('proxima_fecha, proximo_valor, saldo')
          .eq('id', createdVenta.id)
          .maybeSingle(),
      ]);

      showToast(`Venta N.° ${createdVenta.numero} registrada.`, 'success');

      if (reciboData) {
        const nextInfo: ProximaCuotaInfo | null =
          vistaVenta && Number(vistaVenta.saldo) > 0 && vistaVenta.proxima_fecha
            ? {
                fecha: vistaVenta.proxima_fecha,
                valor: Number(vistaVenta.proximo_valor ?? 0),
              }
            : null;
        setReceiptState({
          open: true,
          recibo: reciboData as VistaRecibo,
          proximaCuota: nextInfo,
          ventaId: createdVenta.id,
        });
      } else {
        navigate(`/ventas/${createdVenta.id}`);
      }
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Volver"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#28263B] bg-[#12121A] text-[#C4B5FD] hover:bg-[#1B1929]"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Nueva venta a crédito
          </h1>
          <p className="text-xs text-[#A1A1B5]">
            Plan de cuotas fijas sin interés
          </p>
        </div>
      </div>

      {loadingClientes ? (
        <LoadingState rows={4} />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={loadClientes} />
      ) : (
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Form Inputs */}
          <div className="space-y-5 lg:col-span-7">
            {/* Client Selection Card */}
            <section className="rounded-2xl border border-[#252336] bg-[#12121A] p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white">
                  1. Seleccionar cliente
                </h2>
                <button
                  type="button"
                  onClick={() => setShowClienteModal(true)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#7C3AED]/40 bg-[#7C3AED]/15 px-3 py-1.5 text-xs font-semibold text-[#DDD6FE] transition-colors hover:bg-[#7C3AED]/25"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Crear cliente
                </button>
              </div>

              <div className="relative mb-3">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7F7E99]" />
                <input
                  type="search"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Buscar cliente por nombre, cédula o teléfono..."
                  aria-label="Buscar cliente"
                  className="min-h-[44px] w-full rounded-xl border border-[#2B2940] bg-[#161522] pl-10 pr-4 text-sm text-white placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                />
              </div>

              {selectedCliente && (
                <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-[#7C3AED]/40 bg-[#7C3AED]/12 px-3.5 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">
                      {selectedCliente.nombre}
                    </p>
                    <p className="truncate text-xs text-[#C4B5FD]">
                      {[selectedCliente.documento, selectedCliente.telefono]
                        .filter(Boolean)
                        .join(' · ') || 'Sin documento ni teléfono'}
                    </p>
                  </div>
                  <Check className="h-4 w-4 shrink-0 text-[#A78BFA]" />
                </div>
              )}

              <div className="max-h-48 divide-y divide-[#1E1C2D] overflow-y-auto rounded-xl border border-[#222034] bg-[#0D0D14]">
                {filteredClientes.length === 0 ? (
                  <div className="px-4 py-5 text-center text-xs text-[#8D8BA6]">
                    No se encontraron clientes. Usa el botón &ldquo;Crear cliente&rdquo;.
                  </div>
                ) : (
                  filteredClientes.map((c) => {
                    const isSelected = c.id === selectedClienteId;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedClienteId(c.id)}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm transition-colors ${
                          isSelected
                            ? 'bg-[#7C3AED]/15 text-white'
                            : 'text-[#D4D4E4] hover:bg-[#171624]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">{c.nombre}</p>
                          {(c.documento || c.telefono) && (
                            <p className="truncate text-xs text-[#85849E]">
                              {[c.documento, c.telefono].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>
                        {isSelected && (
                          <Check className="h-4 w-4 shrink-0 text-[#A78BFA]" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            {/* Sale & Plan Details */}
            <section className="space-y-4 rounded-2xl border border-[#252336] bg-[#12121A] p-5">
              <h2 className="text-base font-semibold text-white">
                2. Detalle de la venta y cuotas
              </h2>

              <div>
                <label
                  htmlFor="venta-descripcion"
                  className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
                >
                  Descripción de lo vendido <span className="text-[#A78BFA]">*</span>
                </label>
                <input
                  id="venta-descripcion"
                  type="text"
                  required
                  disabled={submitting}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Ej. Juego de sábanas doble + 2 almohadas"
                  className="min-h-[46px] w-full rounded-xl border border-[#2B2940] bg-[#161522] px-3.5 text-sm text-white placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="venta-total"
                    className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
                  >
                    Valor total <span className="text-[#A78BFA]">*</span>
                  </label>
                  <MoneyInput
                    id="venta-total"
                    value={valorTotal}
                    onChange={setValorTotal}
                    required
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label
                    htmlFor="venta-abono"
                    className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
                  >
                    Abono inicial <span className="text-[#A78BFA]">*</span>
                  </label>
                  <MoneyInput
                    id="venta-abono"
                    value={abonoInicial}
                    onChange={setAbonoInicial}
                    required
                    disabled={submitting}
                  />
                  {valorTotal > 0 && abonoInicial >= valorTotal && (
                    <p className="mt-1.5 text-xs text-rose-400">
                      El abono inicial debe ser menor al valor total.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="venta-medio"
                    className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
                  >
                    Medio del abono inicial
                  </label>
                  <select
                    id="venta-medio"
                    value={medio}
                    disabled={submitting}
                    onChange={(e) => setMedio(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border border-[#2B2940] bg-[#161522] px-3.5 text-sm text-white focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                  >
                    {MEDIOS_PAGO.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="venta-cuotas"
                    className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
                  >
                    Número de cuotas
                  </label>
                  <input
                    id="venta-cuotas"
                    type="number"
                    min={1}
                    max={120}
                    required
                    disabled={submitting}
                    value={numeroCuotas}
                    onChange={(e) =>
                      setNumeroCuotas(
                        Math.max(1, Number.parseInt(e.target.value || '1', 10) || 1)
                      )
                    }
                    className="min-h-[46px] w-full rounded-xl border border-[#2B2940] bg-[#161522] px-3.5 font-mono text-sm text-white tabular-nums focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                  />
                </div>

                <div>
                  <label
                    htmlFor="venta-frecuencia"
                    className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
                  >
                    Frecuencia
                  </label>
                  <select
                    id="venta-frecuencia"
                    value={frecuencia}
                    disabled={submitting}
                    onChange={(e) =>
                      handleFrecuenciaChange(e.target.value as FrecuenciaPago)
                    }
                    className="min-h-[46px] w-full rounded-xl border border-[#2B2940] bg-[#161522] px-3.5 text-sm text-white focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                  >
                    <option value="semanal">Semanal (cada 7 días)</option>
                    <option value="quincenal">Quincenal (cada 15 días)</option>
                    <option value="mensual">Mensual</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="venta-fecha"
                    className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
                  >
                    Fecha de venta
                  </label>
                  <input
                    id="venta-fecha"
                    type="date"
                    required
                    disabled={submitting}
                    value={fechaVenta}
                    onChange={(e) => handleFechaVentaChange(e.target.value)}
                    className="min-h-[46px] w-full rounded-xl border border-[#2B2940] bg-[#161522] px-3.5 font-mono text-sm text-white focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                  />
                </div>

                <div>
                  <label
                    htmlFor="venta-primera-cuota"
                    className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
                  >
                    Fecha primera cuota
                  </label>
                  <input
                    id="venta-primera-cuota"
                    type="date"
                    required
                    disabled={submitting}
                    value={fechaPrimeraCuota}
                    onChange={(e) => {
                      setCustomFirstDate(true);
                      setFechaPrimeraCuota(e.target.value);
                    }}
                    className="min-h-[46px] w-full rounded-xl border border-[#2B2940] bg-[#161522] px-3.5 font-mono text-sm text-white focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
                  />
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Installment Plan Preview & Submit */}
          <div className="space-y-5 lg:col-span-5">
            <section className="rounded-2xl border border-[#2C2845] bg-[#12121A] p-5">
              <h2 className="text-base font-semibold text-white">
                Vista previa del plan de cuotas
              </h2>
              <p className="mt-1 text-xs text-[#A1A1B5]">
                Cálculo informativo sin interés (la última cuota ajusta el redondeo)
              </p>

              <div className="mt-4 space-y-2 rounded-xl border border-[#242236] bg-[#0D0D14] p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[#A1A1B5]">Valor total</span>
                  <span className="font-mono text-white tabular-nums">
                    {formatCOP(valorTotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#A1A1B5]">Abono inicial</span>
                  <span className="font-mono text-emerald-300 tabular-nums">
                    - {formatCOP(abonoInicial)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[#1E1C2D] pt-2">
                  <span className="font-medium text-white">Saldo a financiar</span>
                  <span className="font-mono text-base font-bold text-[#C4B5FD] tabular-nums">
                    {formatCOP(saldoAFinanciar)}
                  </span>
                </div>
              </div>

              {planPreview.length > 0 ? (
                <div className="mt-4 max-h-72 overflow-y-auto rounded-xl border border-[#222034] bg-[#0D0D14]">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-[#161522] text-[#A1A1B5]">
                      <tr>
                        <th className="px-3.5 py-2.5 font-medium">Cuota</th>
                        <th className="px-3.5 py-2.5 font-medium">Vence</th>
                        <th className="px-3.5 py-2.5 text-right font-medium">Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1D1B2C]">
                      {planPreview.map((c) => (
                        <tr key={c.numero} className="text-[#E4E4F0]">
                          <td className="px-3.5 py-2.5 font-mono text-[#A78BFA]">
                            #{c.numero}
                          </td>
                          <td className="px-3.5 py-2.5 font-mono tabular-nums">
                            {formatFecha(c.fecha_vencimiento)}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono font-medium tabular-nums">
                            {formatCOP(c.valor)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-dashed border-[#2B2940] px-4 py-6 text-center text-xs text-[#85849E]">
                  Ingresa un valor total y un abono inicial válido para ver el calendario de cuotas.
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-5 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#7C3AED] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-[#7C3AED]/25 transition-colors hover:bg-[#6D28D9] disabled:opacity-60"
              >
                {submitting ? 'Guardando venta...' : 'Guardar venta a crédito'}
              </button>
            </section>
          </div>
        </form>
      )}

      <ClienteFormModal
        open={showClienteModal}
        onClose={() => setShowClienteModal(false)}
        onSaved={(nuevo) => {
          setClientes((prev) =>
            [...prev, nuevo].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
          );
          setSelectedClienteId(nuevo.id);
          setShowClienteModal(false);
        }}
      />

      <ReceiptPostPaymentModal
        open={receiptState.open}
        recibo={receiptState.recibo}
        proximaCuota={receiptState.proximaCuota}
        title="Venta registrada · Abono inicial"
        onClose={() => {
          const targetId = receiptState.ventaId;
          setReceiptState({
            open: false,
            recibo: null,
            proximaCuota: null,
            ventaId: null,
          });
          if (targetId) {
            navigate(`/ventas/${targetId}`);
          } else {
            navigate('/ventas');
          }
        }}
        onViewSale={() => {
          const targetId = receiptState.ventaId;
          setReceiptState({
            open: false,
            recibo: null,
            proximaCuota: null,
            ventaId: null,
          });
          if (targetId) navigate(`/ventas/${targetId}`);
        }}
      />
    </div>
  );
}
