import { useState } from 'react';
import { CheckCircle2, Download, MessageCircle, X } from 'lucide-react';
import { useConfig } from '../context/ConfigContext';
import { useToast } from '../context/ToastContext';
import type { VistaRecibo } from '../types/database';
import { formatCOP, formatFechaHora, formatTipoPago } from '../utils/format';
import {
  downloadReceiptPdf,
  sendReceiptByWhatsApp,
  type ProximaCuotaInfo,
} from '../utils/receipt';

interface ReceiptPostPaymentModalProps {
  open: boolean;
  recibo: VistaRecibo | null;
  proximaCuota: ProximaCuotaInfo | null;
  title?: string;
  onClose: () => void;
  onViewSale?: () => void;
}

export function ReceiptPostPaymentModal({
  open,
  recibo,
  proximaCuota,
  title = 'Pago registrado con éxito',
  onClose,
  onViewSale,
}: ReceiptPostPaymentModalProps) {
  const { config } = useConfig();
  const { showToast } = useToast();
  const [sendingWa, setSendingWa] = useState(false);

  if (!open || !recibo) return null;

  const handleDownload = () => {
    const filename = downloadReceiptPdf(recibo, config, proximaCuota);
    showToast(`Recibo ${filename} descargado`, 'success');
  };

  const handleWhatsApp = async () => {
    setSendingWa(true);
    try {
      const result = await sendReceiptByWhatsApp(recibo, config, proximaCuota);
      if (result === 'downloaded') {
        showToast(
          'El PDF quedó descargado para que lo adjuntes en WhatsApp.',
          'info'
        );
      } else if (result === 'shared') {
        showToast('Recibo compartido correctamente.', 'success');
      }
    } finally {
      setSendingWa(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-payment-title"
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="w-full max-w-md rounded-t-3xl border border-[#2C2942] bg-[#12121A] p-6 shadow-2xl shadow-black/80 sm:rounded-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h2 id="post-payment-title" className="text-lg font-semibold text-white">
                {title}
              </h2>
              <p className="text-xs text-[#A1A1B5]">
                Recibo N.° {recibo.recibo_numero} · {formatFechaHora(recibo.fecha)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#A1A1B5] hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 space-y-2.5 rounded-xl border border-[#242236] bg-[#0D0D14] p-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#A1A1B5]">Cliente</span>
            <span className="truncate font-medium text-white">{recibo.cliente_nombre}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-[#A1A1B5]">{formatTipoPago(recibo.tipo)}</span>
            <span className="font-mono text-base font-semibold text-[#C4B5FD] tabular-nums">
              {formatCOP(recibo.valor)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-[#1E1C2D] pt-2.5">
            <span className="text-[#A1A1B5]">Saldo pendiente</span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {formatCOP(recibo.saldo_posterior)}
            </span>
          </div>
          {recibo.cuotas_cubiertas && (
            <p className="pt-1 text-xs text-[#A1A1B5]">
              Cuotas cubiertas: <span className="text-[#E4E4F0]">{recibo.cuotas_cubiertas}</span>
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#34304E] bg-[#1A1828] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#232036]"
          >
            <Download className="h-4 w-4 text-[#A78BFA]" />
            Descargar recibo
          </button>
          <button
            type="button"
            disabled={sendingWa}
            onClick={handleWhatsApp}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-60"
          >
            <MessageCircle className="h-4 w-4" />
            {sendingWa ? 'Preparando...' : 'Enviar por WhatsApp'}
          </button>
        </div>

        <div className="mt-3 flex items-center justify-end gap-3 pt-1">
          {onViewSale && (
            <button
              type="button"
              onClick={onViewSale}
              className="min-h-[40px] rounded-lg px-3 text-sm font-medium text-[#C4B5FD] hover:bg-[#7C3AED]/10"
            >
              Ver detalle de la venta
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg px-3 text-sm font-medium text-[#A1A1B5] hover:bg-white/5 hover:text-white"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
