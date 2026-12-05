import { AlertCircle, Inbox, RefreshCw, Settings } from 'lucide-react';
import { type ReactNode } from 'react';
import { isSupabaseConfigured } from '../lib/supabase';

export function LoadingState({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Cargando datos">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-20 animate-pulse rounded-2xl border border-[#222032] bg-[#12121A]"
        />
      ))}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#242236] bg-[#12121A] px-6 py-12 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#2E2B45] bg-[#181626] text-[#A78BFA]">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="text-base font-semibold text-white">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#A1A1B5]">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  const unconfigured = !isSupabaseConfigured;

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-500/25 bg-[#151118] px-6 py-10 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
        {unconfigured ? <Settings className="h-6 w-6" /> : <AlertCircle className="h-6 w-6" />}
      </div>
      <h3 className="text-base font-semibold text-white">
        {unconfigured ? 'Configura tu conexión a Supabase' : 'No pudimos cargar la información'}
      </h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#C4BFC9]">
        {unconfigured
          ? 'Pega tu Project URL y Publishable/Anon Key en el archivo src/config.ts (o define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY) para conectarte a tu base de datos.'
          : message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#322F4A] bg-[#1B1929] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#252238]"
      >
        <RefreshCw className="h-4 w-4 text-[#A78BFA]" />
        Reintentar
      </button>
    </div>
  );
}
