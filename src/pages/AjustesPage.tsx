import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Save, Store } from 'lucide-react';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useConfig } from '../context/ConfigContext';
import { useToast } from '../context/ToastContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Configuracion } from '../types/database';
import { extractErrorMessage } from '../utils/format';

export function AjustesPage() {
  const { refreshConfig } = useConfig();
  const { showToast } = useToast();

  const [configId, setConfigId] = useState<string | null>(null);
  const [nombreNegocio, setNombreNegocio] = useState('');
  const [telefono, setTelefono] = useState('');
  const [documento, setDocumento] = useState('');
  const [mensajeRecibo, setMensajeRecibo] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!isSupabaseConfigured) {
      setError('Falta configurar Supabase en src/config.ts');
      setLoading(false);
      return;
    }

    try {
      const { data, error: fetchError } = await supabase
        .from('configuracion')
        .select('id, nombre_negocio, telefono, documento, mensaje_recibo')
        .limit(1)
        .maybeSingle();

      if (fetchError) throw fetchError;

      if (data) {
        const cfg = data as Configuracion;
        setConfigId(cfg.id);
        setNombreNegocio(cfg.nombre_negocio ?? '');
        setTelefono(cfg.telefono ?? '');
        setDocumento(cfg.documento ?? '');
        setMensajeRecibo(cfg.mensaje_recibo ?? '');
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nombreNegocio.trim()) {
      showToast('El nombre del negocio es obligatorio.', 'error');
      return;
    }

    const payload = {
      nombre_negocio: nombreNegocio.trim(),
      telefono: telefono.trim() || null,
      documento: documento.trim() || null,
      mensaje_recibo: mensajeRecibo.trim() || null,
    };

    setSaving(true);
    try {
      if (configId) {
        const { error: updateError } = await supabase
          .from('configuracion')
          .update(payload)
          .eq('id', configId);
        if (updateError) {
          showToast(extractErrorMessage(updateError), 'error');
          return;
        }
      } else {
        const { data, error: insertError } = await supabase
          .from('configuracion')
          .insert(payload)
          .select('id')
          .single();
        if (insertError) {
          showToast(extractErrorMessage(insertError), 'error');
          return;
        }
        if (data?.id) setConfigId(data.id);
      }

      await refreshConfig();
      showToast('Configuración del negocio guardada.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Ajustes del negocio
        </h1>
        <p className="mt-1 text-sm text-[#A1A1B5]">
          Estos datos aparecen en el encabezado y pie de cada recibo PDF y mensaje de WhatsApp
        </p>
      </div>

      {loading ? (
        <LoadingState rows={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadSettings} />
      ) : (
        <form
          onSubmit={handleSubmit}
          className="max-w-2xl space-y-5 rounded-2xl border border-[#252336] bg-[#12121A] p-5 sm:p-6"
        >
          <div className="flex items-center gap-3 border-b border-[#1F1D30] pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#7C3AED]/30 bg-[#7C3AED]/15 text-[#C4B5FD]">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Información para recibos
              </h2>
              <p className="text-xs text-[#9E9CB5]">
                Personaliza la identidad de tu negocio
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="negocio-nombre"
              className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
            >
              Nombre del negocio <span className="text-[#A78BFA]">*</span>
            </label>
            <input
              id="negocio-nombre"
              type="text"
              required
              disabled={saving}
              value={nombreNegocio}
              onChange={(e) => setNombreNegocio(e.target.value)}
              placeholder="Ej. Variedades La Morada"
              className="min-h-[46px] w-full rounded-xl border border-[#2B2940] bg-[#161522] px-3.5 text-sm text-white placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="negocio-telefono"
                className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
              >
                Teléfono / WhatsApp
              </label>
              <input
                id="negocio-telefono"
                type="tel"
                disabled={saving}
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="Ej. 310 555 1234"
                className="min-h-[46px] w-full rounded-xl border border-[#2B2940] bg-[#161522] px-3.5 font-mono text-sm text-white placeholder:font-sans placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
              />
            </div>

            <div>
              <label
                htmlFor="negocio-documento"
                className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
              >
                Documento o NIT
              </label>
              <input
                id="negocio-documento"
                type="text"
                disabled={saving}
                value={documento}
                onChange={(e) => setDocumento(e.target.value)}
                placeholder="Ej. 900.123.456-7"
                className="min-h-[46px] w-full rounded-xl border border-[#2B2940] bg-[#161522] px-3.5 font-mono text-sm text-white placeholder:font-sans placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="negocio-mensaje"
              className="mb-1.5 block text-sm font-medium text-[#E4E4F0]"
            >
              Mensaje al pie del recibo
            </label>
            <textarea
              id="negocio-mensaje"
              rows={3}
              disabled={saving}
              value={mensajeRecibo}
              onChange={(e) => setMensajeRecibo(e.target.value)}
              placeholder="Ej. ¡Gracias por su compra y puntualidad!"
              className="w-full rounded-xl border border-[#2B2940] bg-[#161522] p-3.5 text-sm text-white placeholder:text-[#6B6A82] focus:border-[#8B5CF6] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-60 sm:w-auto"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Guardando...' : 'Guardar ajustes'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
