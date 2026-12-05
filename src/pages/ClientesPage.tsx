import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  Edit3,
  MessageCircle,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { ClienteFormModal } from '../components/ClienteFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useToast } from '../context/ToastContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Cliente, VistaVenta } from '../types/database';
import {
  buildWhatsAppChatUrl,
  extractErrorMessage,
  formatCOP,
} from '../utils/format';

export function ClientesPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [saldosPorCliente, setSaldosPorCliente] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCliente, setEditingCliente] = useState<Cliente | null>(null);
  const [deletingCliente, setDeletingCliente] = useState<Cliente | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadClientes = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!isSupabaseConfigured) {
      setError('Falta configurar Supabase en src/config.ts');
      setLoading(false);
      return;
    }

    try {
      const [clientesRes, ventasRes] = await Promise.all([
        supabase
          .from('clientes')
          .select('*')
          .order('nombre', { ascending: true }),
        supabase
          .from('vista_ventas')
          .select('cliente_id, saldo, estado_cartera')
          .in('estado_cartera', ['al_dia', 'en_mora']),
      ]);

      if (clientesRes.error) throw clientesRes.error;
      if (ventasRes.error) throw ventasRes.error;

      setClientes((clientesRes.data ?? []) as Cliente[]);

      const map: Record<string, number> = {};
      for (const v of (ventasRes.data ?? []) as Pick<
        VistaVenta,
        'cliente_id' | 'saldo' | 'estado_cartera'
      >[]) {
        map[v.cliente_id] = (map[v.cliente_id] ?? 0) + Number(v.saldo || 0);
      }
      setSaldosPorCliente(map);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClientes();
  }, [loadClientes]);

  const filteredClientes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clientes;
    return clientes.filter(
      (c) =>
        c.nombre.toLowerCase().includes(q) ||
        (c.documento?.toLowerCase().includes(q) ?? false) ||
        (c.telefono?.toLowerCase().includes(q) ?? false)
    );
  }, [clientes, search]);

  const handleDelete = async () => {
    if (!deletingCliente) return;
    setDeleting(true);
    try {
      const { error: delError } = await supabase
        .from('clientes')
        .delete()
        .eq('id', deletingCliente.id);

      if (delError) {
        showToast(extractErrorMessage(delError), 'error');
        return;
      }

      showToast('Cliente eliminado.', 'success');
      setDeletingCliente(null);
      await loadClientes();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Clientes
          </h1>
          <p className="mt-1 text-sm text-[#A1A1B5]">
            Directorio de clientes y saldo total pendiente
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingCliente(null);
            setModalOpen(true);
          }}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] whitespace-nowrap shrink-0"
        >
          <UserPlus className="h-4 w-4" />
          Nuevo cliente
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7F7E99]" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre, documento o teléfono..."
          aria-label="Buscar clientes"
          className="min-h-[46px] w-full rounded-xl border border-[#28263B] bg-[#12121A] pl-10 pr-4 text-sm text-white placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
        />
      </div>

      {loading ? (
        <LoadingState rows={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadClientes} />
      ) : filteredClientes.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title={
            search.trim()
              ? 'No encontramos clientes con esa búsqueda'
              : 'Aún no tienes clientes registrados'
          }
          description={
            search.trim()
              ? 'Intenta con otro nombre, número de documento o teléfono.'
              : 'Agrega tu primer cliente para empezar a registrar ventas a crédito.'
          }
          actionLabel={search.trim() ? 'Limpiar búsqueda' : 'Crear cliente'}
          onAction={() => {
            if (search.trim()) {
              setSearch('');
            } else {
              setEditingCliente(null);
              setModalOpen(true);
            }
          }}
        />
      ) : (
        <div className="divide-y divide-[#1F1D30] overflow-hidden rounded-2xl border border-[#252336] bg-[#12121A]">
          {filteredClientes.map((c) => {
            const saldo = saldosPorCliente[c.id] ?? 0;

            return (
              <div
                key={c.id}
                className="flex flex-col gap-3 p-4 transition-colors hover:bg-[#171624] sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <button
                  type="button"
                  onClick={() => navigate(`/clientes/${c.id}`)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className="truncate text-base font-semibold text-white">
                      {c.nombre}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#6B6A82]" />
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#9E9CB5]">
                    {[
                      c.documento ? `Doc: ${c.documento}` : null,
                      c.telefono ? `Tel: ${c.telefono}` : null,
                      c.direccion || null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Sin datos adicionales'}
                  </p>
                </button>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <div className="text-left sm:text-right">
                    <span className="block text-[11px] text-[#85849E]">
                      Saldo pendiente
                    </span>
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        saldo > 0 ? 'text-[#C4B5FD]' : 'text-[#8D8BA6]'
                      }`}
                    >
                      {formatCOP(saldo)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {c.telefono && (
                      <a
                        href={buildWhatsAppChatUrl(c.telefono)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`WhatsApp de ${c.nombre}`}
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#2B2940] bg-[#181726] text-emerald-400 hover:border-emerald-500/40"
                      >
                        <MessageCircle className="h-4 w-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      aria-label={`Editar a ${c.nombre}`}
                      onClick={() => {
                        setEditingCliente(c);
                        setModalOpen(true);
                      }}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#2B2940] bg-[#181726] text-[#C4B5FD] hover:bg-[#222033]"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Eliminar a ${c.nombre}`}
                      onClick={() => setDeletingCliente(c)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#2B2940] bg-[#181726] text-rose-400 hover:border-rose-500/40 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ClienteFormModal
        open={modalOpen}
        cliente={editingCliente}
        onClose={() => {
          setModalOpen(false);
          setEditingCliente(null);
        }}
        onSaved={() => {
          setModalOpen(false);
          setEditingCliente(null);
          void loadClientes();
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingCliente)}
        title="Eliminar cliente"
        description={`¿Estás seguro de eliminar a ${deletingCliente?.nombre ?? 'este cliente'}? Si tiene ventas registradas, el sistema impedirá eliminarlo.`}
        confirmLabel="Eliminar"
        loading={deleting}
        onCancel={() => setDeletingCliente(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
