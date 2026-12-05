import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CreditCard,
  Edit3,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Trash2,
} from 'lucide-react';
import { ClienteFormModal } from '../components/ClienteFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { VentaEstadoTag } from '../components/StatusBadge';
import { useToast } from '../context/ToastContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Cliente, VistaVenta } from '../types/database';
import {
  buildWhatsAppChatUrl,
  extractErrorMessage,
  formatCOP,
  formatFecha,
} from '../utils/format';

export function ClienteDetallePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [ventas, setVentas] = useState<VistaVenta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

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
      const [clienteRes, ventasRes] = await Promise.all([
        supabase.from('clientes').select('*').eq('id', id).maybeSingle(),
        supabase
          .from('vista_ventas')
          .select('*')
          .eq('cliente_id', id)
          .order('numero', { ascending: false }),
      ]);

      if (clienteRes.error) throw clienteRes.error;
      if (ventasRes.error) throw ventasRes.error;

      if (!clienteRes.data) {
        setError('No encontramos este cliente.');
        setCliente(null);
      } else {
        setCliente(clienteRes.data as Cliente);
        setVentas((ventasRes.data ?? []) as VistaVenta[]);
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

  const saldoTotal = useMemo(
    () =>
      ventas
        .filter((v) => v.estado_cartera === 'al_dia' || v.estado_cartera === 'en_mora')
        .reduce((acc, v) => acc + Number(v.saldo || 0), 0),
    [ventas]
  );

  const handleDelete = async () => {
    if (!cliente) return;
    setDeleting(true);
    try {
      const { error: delError } = await supabase
        .from('clientes')
        .delete()
        .eq('id', cliente.id);

      if (delError) {
        showToast(extractErrorMessage(delError), 'error');
        return;
      }
      showToast('Cliente eliminado.', 'success');
      navigate('/clientes');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingState rows={4} />;
  if (error || !cliente) {
    return (
      <ErrorState
        message={error ?? 'Cliente no encontrado'}
        onRetry={loadDetalle}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/clientes')}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#28263B] bg-[#12121A] px-3.5 py-2 text-sm font-medium text-[#DDD6FE] hover:bg-[#1B1929]"
        >
          <ArrowLeft className="h-4 w-4" />
          Clientes
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={buildWhatsAppChatUrl(cliente.telefono)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#2E2B45] bg-[#181726] px-3.5 py-2 text-xs font-medium text-emerald-300 hover:border-emerald-500/40"
          >
            <MessageCircle className="h-4 w-4 text-emerald-400" />
            WhatsApp
          </a>
          <button
            type="button"
            onClick={() => setShowEditModal(true)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#2E2B45] bg-[#181726] px-3.5 py-2 text-xs font-medium text-[#E4E4F0] hover:bg-[#222033]"
          >
            <Edit3 className="h-4 w-4 text-[#A78BFA]" />
            Editar
          </button>
          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#2E2B45] bg-[#181726] px-3.5 py-2 text-xs font-medium text-rose-300 hover:border-rose-500/40"
          >
            <Trash2 className="h-4 w-4 text-rose-400" />
            Eliminar
          </button>
        </div>
      </div>

      {/* Client Header Card */}
      <section className="rounded-2xl border border-[#28253E] bg-[#12121A] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold text-white">{cliente.nombre}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#A1A1B5]">
              {cliente.documento && (
                <span className="font-mono">Doc: {cliente.documento}</span>
              )}
              {cliente.telefono && (
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <Phone className="h-3.5 w-3.5 text-[#A78BFA]" />
                  {cliente.telefono}
                </span>
              )}
              {cliente.direccion && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#A78BFA]" />
                  {cliente.direccion}
                </span>
              )}
            </div>
            {cliente.notas && (
              <p className="pt-1 text-sm italic text-[#8D8BA6]">{cliente.notas}</p>
            )}
          </div>

          <div className="rounded-xl border border-[#2C2747] bg-[#0D0D14] px-4 py-3 sm:text-right">
            <span className="block text-xs text-[#9E9CB5]">Saldo total activo</span>
            <span className="mt-0.5 block font-mono text-xl font-bold text-[#C4B5FD] tabular-nums">
              {formatCOP(saldoTotal)}
            </span>
          </div>
        </div>
      </section>

      {/* Client's Sales */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-white">
            Historial de ventas ({ventas.length})
          </h2>
          <button
            type="button"
            onClick={() => navigate(`/ventas/nueva?cliente=${cliente.id}`)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9]"
          >
            <Plus className="h-3.5 w-3.5" />
            Nueva venta
          </button>
        </div>

        {ventas.length === 0 ? (
          <EmptyState
            icon={<CreditCard className="h-6 w-6" />}
            title="Este cliente aún no tiene ventas"
            description="Registra una nueva venta a crédito para ver su plan de cuotas y pagos aquí."
            actionLabel="Registrar venta"
            onAction={() => navigate('/ventas/nueva')}
          />
        ) : (
          <div className="divide-y divide-[#1F1D30] overflow-hidden rounded-2xl border border-[#252336] bg-[#12121A]">
            {ventas.map((v) => {
              const isAnulada = v.estado_cartera === 'anulada';
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => navigate(`/ventas/${v.id}`)}
                  className="flex w-full flex-col gap-2 p-4 text-left transition-colors hover:bg-[#171624] sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#A78BFA]">
                        Venta N.° {v.numero}
                      </span>
                      <span className="text-xs text-[#56546E]">·</span>
                      <span className="text-xs text-[#9E9CB5]">
                        {formatFecha(v.fecha_venta)}
                      </span>
                      <VentaEstadoTag estado={v.estado_cartera} />
                    </div>
                    <p
                      className={`truncate text-sm font-medium ${
                        isAnulada ? 'text-zinc-400 line-through' : 'text-white'
                      }`}
                    >
                      {v.descripcion}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 text-xs sm:text-right">
                    <div>
                      <span className="block text-[#85849E]">Total</span>
                      <span className="font-mono text-[#D4D4E4] tabular-nums">
                        {formatCOP(v.valor_total)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#85849E]">Saldo</span>
                      <span className="font-mono text-sm font-semibold text-white tabular-nums">
                        {formatCOP(v.saldo)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <ClienteFormModal
        open={showEditModal}
        cliente={cliente}
        onClose={() => setShowEditModal(false)}
        onSaved={(updated) => {
          setCliente(updated);
          setShowEditModal(false);
        }}
      />

      <ConfirmDialog
        open={showDeleteConfirm}
        title="Eliminar cliente"
        description={`¿Deseas eliminar a ${cliente.nombre}? Si tiene ventas asociadas, la base de datos bloqueará la eliminación.`}
        confirmLabel="Eliminar"
        loading={deleting}
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
