export type FrecuenciaPago = 'semanal' | 'quincenal' | 'mensual';

export type EstadoCuota = 'pagada' | 'vencida' | 'parcial' | 'pendiente';

export type EstadoCartera = 'al_dia' | 'en_mora' | 'pagada' | 'anulada';

export interface Configuracion {
  id: string;
  nombre_negocio: string;
  telefono: string | null;
  documento: string | null;
  mensaje_recibo: string | null;
}

export interface Cliente {
  id: string;
  nombre: string;
  documento: string | null;
  telefono: string | null;
  direccion: string | null;
  notas: string | null;
  creado_en: string;
}

export interface Venta {
  id: string;
  numero: number;
  cliente_id: string;
  descripcion: string;
  valor_total: number;
  abono_inicial: number;
  numero_cuotas: number;
  frecuencia: FrecuenciaPago;
  fecha_venta: string;
  fecha_primera_cuota: string;
  estado: string;
  motivo_anulacion: string | null;
  creado_en: string;
}

export interface Pago {
  id: string;
  recibo_numero: number;
  venta_id: string;
  tipo: string;
  valor: number;
  medio: string | null;
  saldo_anterior: number;
  saldo_posterior: number;
  nota: string | null;
  anulado: boolean;
  anulado_en: string | null;
  fecha: string;
}

export interface VistaCuota {
  id: string;
  venta_id: string;
  numero: number;
  fecha_vencimiento: string;
  valor: number;
  pagado: number;
  saldo: number;
  estado: EstadoCuota;
  dias_mora: number;
}

export interface VistaVenta {
  id: string;
  numero: number;
  cliente_id: string;
  descripcion: string;
  valor_total: number;
  abono_inicial: number;
  numero_cuotas: number;
  frecuencia: FrecuenciaPago;
  fecha_venta: string;
  fecha_primera_cuota: string;
  estado: string;
  motivo_anulacion: string | null;
  creado_en: string;
  cliente_nombre: string;
  cliente_telefono: string | null;
  cliente_documento: string | null;
  total_pagado: number;
  saldo: number;
  cuotas_pagadas: number;
  proxima_fecha: string | null;
  proximo_valor: number | null;
  cuotas_vencidas: number;
  valor_vencido: number;
  dias_mora: number;
  estado_cartera: EstadoCartera;
}

export interface VistaResumenCartera {
  cartera_actual: number;
  cartera_vencida: number;
  ventas_activas: number;
  ventas_en_mora: number;
  clientes_con_saldo: number;
  recaudo_mes: number;
  por_cobrar_7_dias: number;
}

export interface VistaEdadCartera {
  rango: string;
  orden: number;
  valor: number;
  ventas: number;
}

export interface VistaRecibo {
  id: string;
  recibo_numero: number;
  venta_id: string;
  tipo: string;
  valor: number;
  medio: string | null;
  saldo_anterior: number;
  saldo_posterior: number;
  nota: string | null;
  anulado: boolean;
  anulado_en: string | null;
  fecha: string;
  venta_numero: number;
  venta_descripcion: string;
  valor_total: number;
  cliente_nombre: string;
  cliente_documento: string | null;
  cliente_telefono: string | null;
  cuotas_cubiertas: string | null;
}
