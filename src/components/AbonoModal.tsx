import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { supabase } from '../lib/supabase';
import type { Pago, VistaRecibo, VistaVenta } from '../types/database';
import { extractErrorMessage, formatCOP } from '../utils/format';
import type { ProximaCuotaInfo } from '../utils/receipt';
import { MoneyInput } from './MoneyInput';

const MEDIOS_PAGO = ['Efectivo', 'Nequi', 'Daviplata', 'Transferencia', 'Otro'];

interface AbonoModalProps {
  open: boolean;
  venta: VistaVenta | null;
  onClose: () => void;
  onSuccess: (recibo: VistaRecibo, proximaCuota: ProximaCuotaInfo | null) => void;
}

export function AbonoModal({ open, venta, onClose, onSuccess }: AbonoModalProps) {
  const { showToast } = useToast();
  const [valor, setValor] = useState<number>(0);
  const [medio, setMedio] = useState<string>('Efectivo');
  const [nota, setNota] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || !venta) return;
    const defaultAmount =
      Number(venta.valor_vencido) > 0
        ? Math.min(Number(venta.valor_vencido), Number(venta.saldo))
        : Number(venta.proximo_valor) > 0
          ? Math.min(Number(venta.proximo_valor), Number(venta.saldo))
          : Number(venta.saldo);
    setValor(Math.round(defaultAmount));
    setMedio('Efectivo');
    setNota('');
  }, [open, venta]);

  if (!open || !venta) return null;

  const saldo = Math.round(Number(venta.saldo));
  const valorVencido = Math.round(Number(venta.valor_vencido));
  const proximoValor = Math.round(Number(venta.proximo_valor ?? 0));

  const suggestions: Array<{ label: string; amount: number }> = [];
  if (proximoValor > 0 && proximoValor < saldo) {
    suggestions.push({ label: 'Próxima cuota', amount: proximoValor });
  }
  if (valorVencido > 0 && valorVencido !== proximoValor && valorVencido < saldo) {
    suggestions.push({ label: 'Valor vencido', amount: valorVencido });
  }
  if (saldo > 0) {
    suggestions.push({ label: 'Saldo total', amount: saldo });
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (valor <= 0) {
      showToast('Ingresa un valor mayor a cero para el abono.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const { data: pagoData, error: rpcError } = await supabase.rpc(
        'registrar_abono',
        {
          p_venta_id: venta.id,
          p_valor: valor,
          p_medio: medio,
          p_nota: nota.trim() ? nota.trim() : null,
        }
      );

      if (rpcError) {
        showToast(extractErrorMessage(rpcError), 'error');
        return;
      }

      const createdPago = pagoData as Pago;

      const [{ data: reciboData, error: reciboError }, { data: updatedVenta }] =
        await Promise.all([
          supabase
            .from('vista_recibos')
            .select('*')
            .eq('id', createdPago.id)
            .single(),
          supabase
            .from('vista_ventas')
            .select('proxima_fecha, proximo_valor, saldo')
            .eq('id', venta.id)
            .maybeSingle(),
        ]);

      if (reciboError || !reciboData) {
        showToast(
          reciboError ? extractErrorMessage(reciboError) : 'Abono guardado.',
          reciboError ? 'error' : 'success'
        );
        onClose();
        return;
      }

      const nextInfo: ProximaCuotaInfo | null =
        updatedVenta &&
        Number(updatedVenta.saldo) > 0 &&
        updatedVenta.proxima_fecha
          ? {
              fecha: updatedVenta.proxima_fecha,
              valor: Number(updatedVenta.proximo_valor ?? 0),
            }
          : null;

      showToast('Abono registrado correctamente.', 'success');
      onSuccess(reciboData as VistaRecibo, nextInfo);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="abono-modal-title"
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#2C2942] bg-[#12121A] p-6 shadow-2xl shadow-black/80 sm:rounded-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 id="abono-modal-title" className="text-lg font-semibold text-white">
              Registrar abono
            </h2>
            <p className="mt-0.5 text-xs text-[#A1A1B5]">
              Venta N.° {venta.numero} · {venta.cliente_nombre}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#A1A1B5] hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 flex items-center justify-between rounded-xl border border-[#242236] bg-[#0D0D14] px-4 py-3 text-sm">
          <span className="text-[#A1A1B5]">Saldo pendiente</span>
          <span className="font-mono text-base font-semibold text-[#C4B5FD] tabular-nums">
            {formatCOP(saldo)}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="abono-valor"
              className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
            >
              Valor del abono
            </label>
            <MoneyInput
              id="abono-valor"
              value={valor}
              onChange={setValor}
              required
              disabled={submitting}
            />
            {suggestions.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    disabled={submitting}
                    onClick={() => setValor(s.amount)}
                    className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                      valor === s.amount
                        ? 'border-[#8B5CF6] bg-[#7C3AED]/20 text-[#DDD6FE]'
                        : 'border-[#2B2940] bg-[#181726] text-[#B8B8CC] hover:border-[#4B4470] hover:text-white'
                    }`}
                  >
                    {s.label}: <span className="font-mono tabular-nums">{formatCOP(s.amount)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="abono-medio"
              className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
            >
              Medio de pago
            </label>
            <select
              id="abono-medio"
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
              htmlFor="abono-nota"
              className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
            >
              Nota <span className="font-normal text-[#808099]">(opcional)</span>
            </label>
            <input
              id="abono-nota"
              type="text"
              value={nota}
              disabled={submitting}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Ej. Pagó por Nequi de un familiar"
              className="min-h-[46px] w-full rounded-xl border border-[#2B2940] bg-[#161522] px-3.5 text-sm text-white placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[#2D2B42] bg-[#181724] px-5 py-2.5 text-sm font-medium text-[#E4E4F0] hover:bg-[#222033]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-xl bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-60"
            >
              {submitting ? 'Guardando abono...' : 'Guardar abono'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
