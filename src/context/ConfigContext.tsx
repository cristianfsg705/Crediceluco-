import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Configuracion } from '../types/database';

interface ConfigContextValue {
  config: Configuracion | null;
  loadingConfig: boolean;
  refreshConfig: () => Promise<Configuracion | null>;
}

const ConfigContext = createContext<ConfigContextValue | undefined>(undefined);

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<Configuracion | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);

  const refreshConfig = useCallback(async (): Promise<Configuracion | null> => {
    if (!isSupabaseConfigured) {
      setLoadingConfig(false);
      return null;
    }
    try {
      const { data, error } = await supabase
        .from('configuracion')
        .select('id, nombre_negocio, telefono, documento, mensaje_recibo')
        .limit(1)
        .maybeSingle();

      if (error) {
        return null;
      }
      setConfig(data);
      return data;
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  useEffect(() => {
    void refreshConfig();
  }, [refreshConfig]);

  return (
    <ConfigContext.Provider value={{ config, loadingConfig, refreshConfig }}>
      {children}
    </ConfigContext.Provider>
  );
}

export function useConfig() {
  const ctx = useContext(ConfigContext);
  if (!ctx) {
    throw new Error('useConfig debe usarse dentro de ConfigProvider');
  }
  return ctx;
}
