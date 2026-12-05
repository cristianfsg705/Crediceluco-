import { AlertTriangle, Ban, CheckCircle2, Clock } from 'lucide-react';
import type { EstadoCartera, EstadoCuota } from '../types/database';

export function VentaEstadoTag({ estado }: { estado: EstadoCartera | string }) {
  switch (estado) {
    case 'al_dia':
      return (
        <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Al día
        </span>
      );
    case 'en_mora':
      return (
        <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-rose-500/30 bg-rose-500/12 px-2 py-0.5 text-xs font-medium text-rose-300">
          <AlertTriangle className="h-3.5 w-3.5" />
          En mora
        </span>
      );
    case 'pagada':
      return (
        <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-zinc-500/25 bg-zinc-500/10 px-2 py-0.5 text-xs font-medium text-zinc-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Pagada
        </span>
      );
    case 'anulada':
      return (
        <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-zinc-600/30 bg-zinc-800/60 px-2 py-0.5 text-xs font-medium text-zinc-400 line-through">
          <Ban className="h-3.5 w-3.5" />
          Anulada
        </span>
      );
    default:
      return (
        <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-md border border-[#2D2B42] bg-[#191826] px-2 py-0.5 text-xs font-medium text-[#C4B5FD]">
          {estado}
        </span>
      );
  }
}

export function CuotaEstadoTag({ estado }: { estado: EstadoCuota | string }) {
  switch (estado) {
    case 'pagada':
      return (
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300">
          <CheckCircle2 className="h-3 w-3" />
          Pagada
        </span>
      );
    case 'vencida':
      return (
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-rose-500/30 bg-rose-500/12 px-2 py-0.5 text-xs font-medium text-rose-300">
          <AlertTriangle className="h-3 w-3" />
          Vencida
        </span>
      );
    case 'parcial':
      return (
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-300">
          <Clock className="h-3 w-3" />
          Parcial
        </span>
      );
    case 'pendiente':
    default:
      return (
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-[#322F4A] bg-[#1B1929] px-2 py-0.5 text-xs font-medium text-[#C4B5FD]">
          <Clock className="h-3 w-3" />
          Pendiente
        </span>
      );
  }
}
