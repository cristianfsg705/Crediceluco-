import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { supabase } from '../lib/supabase';
import type { Cliente } from '../types/database';
import { extractErrorMessage } from '../utils/format';

interface ClienteFormModalProps {
  open: boolean;
  cliente?: Cliente | null;
  onClose: () => void;
  onSaved: (cliente: Cliente) => void;
}

export function ClienteFormModal({
  open,
  cliente,
  onClose,
  onSaved,
}: ClienteFormModalProps) {
  const { showToast } = useToast();
  const [nombre, setNombre] = useState('');
  const [documento, setDocumento] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);

  const isEditing = Boolean(cliente?.id);

  useEffect(() => {
    if (!open) return;
    setNombre(cliente?.nombre ?? '');
    setDocumento(cliente?.documento ?? '');
    setTelefono(cliente?.telefono ?? '');
    setDireccion(cliente?.direccion ?? '');
    setNotas(cliente?.notas ?? '');
  }, [open, cliente]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanNombre = nombre.trim();
    if (!cleanNombre) {
      showToast('El nombre del cliente es obligatorio.', 'error');
      return;
    }

    const payload = {
      nombre: cleanNombre,
      documento: documento.trim() || null,
      telefono: telefono.trim() || null,
      direccion: direccion.trim() || null,
      notas: notas.trim() || null,
    };

    setSaving(true);
    try {
      if (isEditing && cliente) {
        const { data, error } = await supabase
          .from('clientes')
          .update(payload)
          .eq('id', cliente.id)
          .select('*')
          .single();

        if (error) {
          showToast(extractErrorMessage(error), 'error');
          return;
        }
        showToast('Cliente actualizado correctamente.', 'success');
        onSaved(data as Cliente);
      } else {
        const { data, error } = await supabase
          .from('clientes')
          .insert(payload)
          .select('*')
          .single();

        if (error) {
          showToast(extractErrorMessage(error), 'error');
          return;
        }
        showToast('Cliente creado correctamente.', 'success');
        onSaved(data as Cliente);
      }
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cliente-modal-title"
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#2C2942] bg-[#12121A] p-6 shadow-2xl shadow-black/80 sm:rounded-2xl">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 id="cliente-modal-title" className="text-lg font-semibold text-white">
            {isEditing ? 'Editar cliente' : 'Nuevo cliente'}
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#A1A1B5] hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="cliente-nombre"
              className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
            >
              Nombre completo <span className="text-[#A78BFA]">*</span>
            </label>
            <input
              id="cliente-nombre"
              type="text"
              required
              disabled={saving}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Laura Marcela Gómez"
              className="min-h-[46px] w-full rounded-xl border border-[#2B2940] bg-[#161522] px-3.5 text-sm text-white placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cliente-documento"
                className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
              >
                Documento / Cédula
              </label>
              <input
                id="cliente-documento"
                type="text"
                disabled={saving}
                value={documento}
                onChange={(e) => setDocumento(e.target.value)}
                placeholder="Ej. 1020456789"
                className="min-h-[46px] w-full rounded-xl border border-[#2B2940] bg-[#161522] px-3.5 font-mono text-sm text-white placeholder:font-sans placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
              />
            </div>

            <div>
              <label
                htmlFor="cliente-telefono"
                className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
              >
                Teléfono / WhatsApp
              </label>
              <input
                id="cliente-telefono"
                type="tel"
                inputMode="tel"
                disabled={saving}
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="Ej. 300 123 4567"
                className="min-h-[46px] w-full rounded-xl border border-[#2B2940] bg-[#161522] px-3.5 font-mono text-sm text-white placeholder:font-sans placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="cliente-direccion"
              className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
            >
              Dirección
            </label>
            <input
              id="cliente-direccion"
              type="text"
              disabled={saving}
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              placeholder="Ej. Cra 45 # 12-30, Barrio Centro"
              className="min-h-[46px] w-full rounded-xl border border-[#2B2940] bg-[#161522] px-3.5 text-sm text-white placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
            />
          </div>

          <div>
            <label
              htmlFor="cliente-notas"
              className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
            >
              Notas
            </label>
            <textarea
              id="cliente-notas"
              rows={2}
              disabled={saving}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Referencias o indicaciones de cobro"
              className="w-full rounded-xl border border-[#2B2940] bg-[#161522] p-3.5 text-sm text-white placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[#2D2B42] bg-[#181724] px-5 py-2.5 text-sm font-medium text-[#E4E4F0] hover:bg-[#222033]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-[#7C3AED] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-60"
            >
              {saving ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear cliente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
