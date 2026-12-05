import { jsPDF } from 'jspdf';
import type { Configuracion, VistaRecibo } from '../types/database';
import {
  buildWhatsAppChatUrl,
  formatCOP,
  formatFecha,
  formatFechaHora,
  formatTipoPago,
} from './format';

export interface ProximaCuotaInfo {
  fecha: string;
  valor: number;
}

export interface GeneratedReceipt {
  doc: jsPDF;
  filename: string;
  blob: Blob;
  file: File;
}

/**
 * Genera el recibo en PDF formato tirilla 80mm siguiendo la sección 6.1.
 */
export function generateReceiptPdf(
  recibo: VistaRecibo,
  config: Configuracion | null,
  proximaCuota: ProximaCuotaInfo | null
): GeneratedReceipt {
  const pageWidth = 80;
  const marginX = 5;
  const contentWidth = pageWidth - marginX * 2;

  const nombreNegocio = config?.nombre_negocio?.trim() || 'Ventas a Crédito';
  const telefonoNegocio = config?.telefono?.trim() || '';
  const documentoNegocio = config?.documento?.trim() || '';
  const mensajeRecibo = config?.mensaje_recibo?.trim() || '¡Gracias por su pago!';

  // Usamos un documento temporal para medir las líneas envueltas y calcular la altura exacta
  const measureDoc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, 260] });
  measureDoc.setFontSize(9);

  const negocioLines = measureDoc.splitTextToSize(nombreNegocio, contentWidth) as string[];
  const descLines = measureDoc.splitTextToSize(
    `Venta N.° ${recibo.venta_numero}: ${recibo.venta_descripcion}`,
    contentWidth
  ) as string[];
  const cuotasText = recibo.cuotas_cubiertas?.trim() || 'Sin aplicación registrada';
  const cuotasLines = measureDoc.splitTextToSize(cuotasText, contentWidth) as string[];
  const mensajeLines = measureDoc.splitTextToSize(mensajeRecibo, contentWidth) as string[];

  let estimatedHeight = 20;
  estimatedHeight += negocioLines.length * 5;
  if (telefonoNegocio) estimatedHeight += 4;
  if (documentoNegocio) estimatedHeight += 4;
  estimatedHeight += 16; // Recibo N.° + fecha
  if (recibo.anulado) estimatedHeight += 12;
  estimatedHeight += 14; // Cliente
  estimatedHeight += descLines.length * 4 + 6;
  estimatedHeight += 24; // Tipo, medio, valor destacado
  estimatedHeight += cuotasLines.length * 4 + 8;
  estimatedHeight += 14; // Saldo anterior y actual
  if (Number(recibo.saldo_posterior) > 0 && proximaCuota) {
    estimatedHeight += 14;
  }
  estimatedHeight += mensajeLines.length * 4 + 16;

  const finalHeight = Math.max(125, estimatedHeight);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pageWidth, finalHeight],
  });

  let y = 8;

  const drawDivider = () => {
    doc.setDrawColor(180, 180, 190);
    doc.setLineDashPattern([1, 1], 0);
    doc.line(marginX, y, pageWidth - marginX, y);
    doc.setLineDashPattern([], 0);
    y += 4.5;
  };

  // 1. Datos del negocio
  doc.setTextColor(20, 20, 28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(negocioLines, pageWidth / 2, y, { align: 'center' });
  y += negocioLines.length * 4.8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(75, 75, 90);
  if (documentoNegocio) {
    doc.text(`Doc / NIT: ${documentoNegocio}`, pageWidth / 2, y, { align: 'center' });
    y += 3.8;
  }
  if (telefonoNegocio) {
    doc.text(`Tel: ${telefonoNegocio}`, pageWidth / 2, y, { align: 'center' });
    y += 3.8;
  }

  y += 1.5;
  drawDivider();

  // 2. Número de recibo y fecha y hora del pago
  doc.setTextColor(20, 20, 28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`RECIBO DE PAGO N.° ${recibo.recibo_numero}`, pageWidth / 2, y, {
    align: 'center',
  });
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(75, 75, 90);
  doc.text(`Fecha: ${formatFechaHora(recibo.fecha)}`, pageWidth / 2, y, {
    align: 'center',
  });
  y += 4.5;

  // 3. Marca ANULADO en grande y rojo si aplica
  if (recibo.anulado) {
    y += 1;
    doc.setDrawColor(210, 38, 48);
    doc.setFillColor(254, 242, 242);
    doc.roundedRect(marginX + 8, y - 4, contentWidth - 16, 10, 1.5, 1.5, 'FD');
    doc.setTextColor(200, 24, 34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('ANULADO', pageWidth / 2, y + 3, { align: 'center' });
    y += 10;
  }

  drawDivider();

  // 4. Cliente
  doc.setTextColor(20, 20, 28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('CLIENTE', marginX, y);
  y += 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const clienteNombreLines = doc.splitTextToSize(recibo.cliente_nombre, contentWidth) as string[];
  doc.text(clienteNombreLines, marginX, y);
  y += clienteNombreLines.length * 4;

  if (recibo.cliente_documento) {
    doc.setTextColor(75, 75, 90);
    doc.setFontSize(8);
    doc.text(`Doc: ${recibo.cliente_documento}`, marginX, y);
    y += 4;
  }

  y += 1;

  // 5. Venta
  doc.setTextColor(20, 20, 28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('VENTA', marginX, y);
  y += 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(descLines, marginX, y);
  y += descLines.length * 4;

  doc.setTextColor(75, 75, 90);
  doc.setFontSize(8);
  doc.text('Valor total de la venta:', marginX, y);
  doc.text(formatCOP(recibo.valor_total), pageWidth - marginX, y, { align: 'right' });
  y += 4.5;

  drawDivider();

  // 6. Tipo de pago, medio y valor pagado destacado
  doc.setTextColor(20, 20, 28);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Concepto:', marginX, y);
  doc.setFont('helvetica', 'bold');
  doc.text(formatTipoPago(recibo.tipo), pageWidth - marginX, y, { align: 'right' });
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.text('Medio de pago:', marginX, y);
  doc.text(recibo.medio?.trim() || 'Efectivo', pageWidth - marginX, y, { align: 'right' });
  y += 5.5;

  doc.setFillColor(243, 240, 255);
  doc.setDrawColor(124, 58, 237);
  doc.roundedRect(marginX, y - 3.5, contentWidth, 10, 1.5, 1.5, 'FD');
  doc.setTextColor(60, 20, 120);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('VALOR PAGADO', marginX + 2.5, y + 2.8);
  doc.setFontSize(11);
  doc.text(formatCOP(recibo.valor), pageWidth - marginX - 2.5, y + 3, { align: 'right' });
  y += 10.5;

  // 7. Cuotas cubiertas
  doc.setTextColor(20, 20, 28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Cuotas cubiertas:', marginX, y);
  y += 3.8;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(60, 60, 75);
  doc.text(cuotasLines, marginX, y);
  y += cuotasLines.length * 3.8 + 2;

  drawDivider();

  // 8. Saldo anterior y saldo actual
  doc.setTextColor(75, 75, 90);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Saldo anterior:', marginX, y);
  doc.text(formatCOP(recibo.saldo_anterior), pageWidth - marginX, y, { align: 'right' });
  y += 4.5;

  doc.setTextColor(20, 20, 28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('Saldo actual:', marginX, y);
  doc.text(formatCOP(recibo.saldo_posterior), pageWidth - marginX, y, { align: 'right' });
  y += 5.5;

  // 9. Próxima cuota si la venta tiene saldo
  if (Number(recibo.saldo_posterior) > 0 && proximaCuota?.fecha) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(60, 60, 75);
    doc.text('Próxima cuota:', marginX, y);
    doc.text(
      `${formatFecha(proximaCuota.fecha)} · ${formatCOP(proximaCuota.valor)}`,
      pageWidth - marginX,
      y,
      { align: 'right' }
    );
    y += 5;
  }

  drawDivider();

  // 10. Mensaje del recibo
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(75, 75, 90);
  doc.text(mensajeLines, pageWidth / 2, y, { align: 'center' });

  const filename = `recibo-${recibo.recibo_numero}.pdf`;
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  return { doc, filename, blob, file };
}

export function downloadReceiptPdf(
  recibo: VistaRecibo,
  config: Configuracion | null,
  proximaCuota: ProximaCuotaInfo | null
): string {
  const { doc, filename } = generateReceiptPdf(recibo, config, proximaCuota);
  doc.save(filename);
  return filename;
}

export function buildWhatsAppReceiptSummary(
  recibo: VistaRecibo,
  config: Configuracion | null,
  proximaCuota: ProximaCuotaInfo | null
): string {
  const nombreNegocio = config?.nombre_negocio?.trim() || 'Ventas a Crédito';
  const lines = [
    `Hola ${recibo.cliente_nombre}, confirmo tu pago de ${formatCOP(recibo.valor)} a la venta N.° ${recibo.venta_numero} (${recibo.venta_descripcion}).`,
    `Recibo N.° ${recibo.recibo_numero}. Saldo pendiente: ${formatCOP(recibo.saldo_posterior)}.`,
  ];

  if (Number(recibo.saldo_posterior) > 0 && proximaCuota?.fecha) {
    lines.push(
      `Próxima cuota: ${formatFecha(proximaCuota.fecha)} por ${formatCOP(proximaCuota.valor)}.`
    );
  }

  lines.push(nombreNegocio);
  return lines.join('\n');
}

export async function sendReceiptByWhatsApp(
  recibo: VistaRecibo,
  config: Configuracion | null,
  proximaCuota: ProximaCuotaInfo | null
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const { doc, filename, file } = generateReceiptPdf(recibo, config, proximaCuota);
  const resumen = buildWhatsAppReceiptSummary(recibo, config, proximaCuota);

  const canShareFile =
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function' &&
    navigator.canShare({ files: [file] });

  if (canShareFile) {
    try {
      await navigator.share({
        files: [file],
        text: resumen,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Si falla navigator.share en algún navegador, caemos al flujo de descarga + wa.me
    }
  }

  doc.save(filename);
  const waUrl = buildWhatsAppChatUrl(recibo.cliente_telefono, resumen);
  const link = document.createElement('a');
  link.href = waUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return 'downloaded';
}
