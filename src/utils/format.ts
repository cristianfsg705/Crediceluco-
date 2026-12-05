import type { FrecuenciaPago } from '../types/database';

const copFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

const integerFormatter = new Intl.NumberFormat('es-CO', {
  maximumFractionDigits: 0,
});

export function formatCOP(value: number | string | null | undefined): string {
  const num = typeof value === 'string' ? Number(value) : (value ?? 0);
  if (!Number.isFinite(num)) return copFormatter.format(0);
  return copFormatter.format(Math.round(num));
}

export function formatInteger(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return integerFormatter.format(Math.round(value));
}

export function parseIntegerInput(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Fecha actual en zona horaria America/Bogota en formato YYYY-MM-DD.
 */
export function getHoyBogota(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Formatea fecha YYYY-MM-DD o timestamp ISO a dd/mm/aaaa en America/Bogota.
 */
export function formatFecha(value: string | null | undefined): string {
  if (!value) return '—';
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return `${d}/${m}/${y}`;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(parsed);
}

/**
 * Formatea timestamp ISO a dd/mm/aaaa hh:mm a. m./p. m. en America/Bogota.
 */
export function formatFechaHora(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(parsed);
}

function parseYMD(isoDate: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) {
    const today = getHoyBogota();
    return parseYMD(today);
  }
  return {
    year: Number.parseInt(match[1], 10),
    month: Number.parseInt(match[2], 10),
    day: Number.parseInt(match[3], 10),
  };
}

function formatYMD(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function addDays(isoDate: string, days: number): string {
  const { year, month, day } = parseYMD(isoDate);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return formatYMD(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function addMonths(isoDate: string, months: number): string {
  const { year, month, day } = parseYMD(isoDate);
  const totalMonths = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  const maxDay = daysInMonth(targetYear, targetMonth);
  const targetDay = Math.min(day, maxDay);
  return formatYMD(targetYear, targetMonth, targetDay);
}

export function getDefaultFirstInstallmentDate(
  fechaVenta: string,
  frecuencia: FrecuenciaPago
): string {
  if (frecuencia === 'semanal') return addDays(fechaVenta, 7);
  if (frecuencia === 'quincenal') return addDays(fechaVenta, 15);
  return addMonths(fechaVenta, 1);
}

export interface CuotaPreview {
  numero: number;
  fecha_vencimiento: string;
  valor: number;
}

/**
 * Calcula la vista previa del plan de cuotas (sección 4.2):
 * - cuota base redondeada hacia abajo al peso
 * - última cuota absorbe la diferencia del redondeo
 */
export function calcularPlanCuotas(
  valorTotal: number,
  abonoInicial: number,
  numeroCuotas: number,
  frecuencia: FrecuenciaPago,
  fechaPrimeraCuota: string
): CuotaPreview[] {
  const saldoAFinanciar = Math.max(0, Math.round(valorTotal) - Math.round(abonoInicial));
  if (saldoAFinanciar <= 0 || numeroCuotas < 1) return [];

  const cuotaBase = Math.floor(saldoAFinanciar / numeroCuotas);
  const diferencia = saldoAFinanciar - cuotaBase * numeroCuotas;

  const cuotas: CuotaPreview[] = [];
  for (let i = 0; i < numeroCuotas; i++) {
    let fechaVencimiento = fechaPrimeraCuota;
    if (i > 0) {
      if (frecuencia === 'semanal') {
        fechaVencimiento = addDays(fechaPrimeraCuota, i * 7);
      } else if (frecuencia === 'quincenal') {
        fechaVencimiento = addDays(fechaPrimeraCuota, i * 15);
      } else {
        fechaVencimiento = addMonths(fechaPrimeraCuota, i);
      }
    }

    const isLast = i === numeroCuotas - 1;
    cuotas.push({
      numero: i + 1,
      fecha_vencimiento: fechaVencimiento,
      valor: isLast ? cuotaBase + diferencia : cuotaBase,
    });
  }

  return cuotas;
}

export function normalizeWhatsAppPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10 && digits.startsWith('3')) {
    return `57${digits}`;
  }
  return digits;
}

export function buildWhatsAppChatUrl(
  phone: string | null | undefined,
  text?: string
): string {
  const normalized = normalizeWhatsAppPhone(phone);
  const base = normalized ? `https://wa.me/${normalized}` : 'https://wa.me/';
  if (text && text.trim().length > 0) {
    return `${base}?text=${encodeURIComponent(text)}`;
  }
  return base;
}

export function formatFrecuencia(frecuencia: string): string {
  switch (frecuencia) {
    case 'semanal':
      return 'Semanal';
    case 'quincenal':
      return 'Quincenal';
    case 'mensual':
      return 'Mensual';
    default:
      return frecuencia;
  }
}

export function formatTipoPago(tipo: string): string {
  const normalized = tipo.toLowerCase();
  if (normalized.includes('inicial')) return 'Abono inicial';
  if (normalized === 'abono') return 'Abono';
  return tipo;
}

export function extractErrorMessage(err: unknown): string {
  if (!err) return 'Ocurrió un error inesperado.';
  if (typeof err === 'string') return err;
  if (typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    if (typeof obj.message === 'string' && obj.message.trim().length > 0) {
      if (obj.message.includes('Failed to fetch') || obj.message.includes('ENOTFOUND')) {
        return 'No se pudo conectar con Supabase. Verifica tu conexión a internet o las credenciales en src/config.ts.';
      }
      return obj.message;
    }
    if (typeof obj.error_description === 'string') {
      return obj.error_description;
    }
  }
  return 'Ocurrió un error inesperado al comunicarse con la base de datos.';
}
