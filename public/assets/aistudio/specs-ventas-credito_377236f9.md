# Especificaciones — App 3: Control de Ventas a Crédito

> Documento autocontenido. Contiene todo lo necesario para construir, probar y publicar la app con **Google AI Studio (modo Build) + Supabase + GitHub + Vercel**, usando solo planes gratuitos.
> El SQL de la base de datos está en el archivo independiente **`ventas-credito.sql`** (ver sección 5).
> La guía paso a paso de cuentas y publicación está en `guia-publicacion.md`.

---

## 1. Objetivo

Aplicación web para que **una persona que vende al detal a crédito** (cualquier tipo de mercancía) lleve el control de su cartera: a quién le vendió, qué le vendió, cuánto le han abonado, cuánto le deben, qué cuotas están vencidas, y que pueda entregar un recibo de cada pago por WhatsApp.

## 2. Alcance

**Incluye**
- Registro de clientes.
- Venta a crédito con abono inicial y plan de cuotas fijas **sin interés**.
- Abonos libres en cualquier momento, aplicados a las cuotas más antiguas.
- Recibo de pago en PDF descargable y enviable por WhatsApp.
- Reportes: cartera actual, cartera morosa y reporte por venta.
- Reversión del último abono (para corregir errores) y anulación de ventas.

**No incluye**
- Login, usuarios ni roles (es de un solo usuario).
- Intereses, recargos por mora ni penalidades.
- Inventario de productos (lo vendido se describe en texto libre).
- Cobradores ni rutas.
- Importar o exportar datos.
- Envío automático de mensajes.

## 3. Stack y reglas técnicas (obligatorias)

| Aspecto | Decisión |
|---|---|
| Frontend | React + TypeScript + Vite + Tailwind CSS |
| Navegación | React Router |
| Iconos | lucide-react |
| PDF | jsPDF (generación del recibo en el navegador) |
| Base de datos | Supabase (PostgreSQL) con `@supabase/supabase-js` v2 |
| Hosting | Vercel (plan Hobby) |

Reglas:
1. **Sin login.** La app abre directamente en el Inicio.
2. **Sin datos simulados ni localStorage para los datos.** Todo se lee y escribe en Supabase. La base de datos ya existe (sección 5); la app **no crea tablas**.
3. **No usar la API de Gemini** ni ningún servicio de IA dentro de la app.
4. **Idioma:** español de Colombia en toda la interfaz.
5. **Moneda:** pesos colombianos enteros, formato `$ 1.250.000`:
   `new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })`.
   Los campos de dinero solo aceptan números enteros y muestran separador de miles mientras se escribe.
6. **Fechas:** formato `dd/mm/aaaa`. Zona horaria `America/Bogota`. "Hoy" siempre es la fecha de Colombia.
7. **Responsive, mobile-first** (mínimo 360 px de ancho): barra inferior en móvil, barra lateral en escritorio (≥ 1024 px). Se usará sobre todo en el celular.
8. Cada pantalla maneja tres estados: **cargando**, **vacío** (con mensaje y botón de acción) y **error** (mensaje claro y botón "Reintentar").
9. Antes de anular, revertir o eliminar, pedir confirmación en un diálogo.
10. Mostrar notificaciones breves (toasts) de éxito o error tras cada acción.
11. Los mensajes de error que devuelve la base de datos se muestran al usuario tal como vienen (están redactados en español).
12. **Proyecto Vite estándar:** `package.json` con los scripts `dev`, `build` y `preview`, sin servidor propio (nada de Express ni `server.ts`). Si `package.json` incluye `esbuild`, su versión debe ser `^0.28.0` (Vite 8 no funciona con versiones anteriores al instalar con npm).

### 3.1 Conexión con Supabase

Estos dos archivos se crean **exactamente así**, sin resumirlos ni cambiarlos por variables de entorno solamente: así la app funciona igual en la vista previa de AI Studio, en el computador y en Vercel.

`src/config.ts`
```ts
// Valores públicos del proyecto de Supabase (no son secretos).
// NUNCA pegar aquí la "secret key" ni la "service_role key".
export const CONFIG = {
  supabaseUrl: 'PEGAR_AQUI_PROJECT_URL',
  supabaseAnonKey: 'PEGAR_AQUI_PUBLISHABLE_O_ANON_KEY',
};
```

`src/lib/supabase.ts`
```ts
import { createClient } from '@supabase/supabase-js';
import { CONFIG } from '../config';

const url = import.meta.env.VITE_SUPABASE_URL || CONFIG.supabaseUrl;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || CONFIG.supabaseAnonKey;

export const supabase = createClient(url, key);
```

En producción (Vercel) se usan las variables de entorno `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.

### 3.2 Archivo `vercel.json` (en la raíz del proyecto)
```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```

---

## 4. Conceptos del negocio

### 4.1 Cómo funciona una venta a crédito

1. Se registra la venta: cliente, descripción de lo vendido, **valor total** (precio fijo, sin interés) y **abono inicial** (obligatorio, de monto libre).
2. El saldo restante se divide en **cuotas fijas**: número de cuotas, frecuencia y fecha de la primera cuota.
3. El cliente paga cuando quiera y lo que quiera (sin superar lo que debe). Cada abono se aplica a la cuota pendiente **más antigua**, y si sobra, a la siguiente.

### 4.2 Cálculo de las cuotas

- `saldo a financiar = valor total − abono inicial`
- `cuota base = saldo a financiar ÷ número de cuotas`, **redondeada hacia abajo al peso**.
- La **última cuota** absorbe la diferencia del redondeo.
- Fechas de vencimiento según la frecuencia:
  - **Semanal:** cada 7 días desde la primera cuota.
  - **Quincenal:** cada 15 días desde la primera cuota.
  - **Mensual:** el mismo día de cada mes. Si ese día no existe (ej. 31 de febrero), se usa el último día del mes.

Ejemplo: valor $ 1.000.000, abono inicial $ 200.000, 3 cuotas mensuales desde el 15/11/2026:
| Cuota | Vence | Valor |
|---|---|---|
| 1 | 15/11/2026 | $ 266.666 |
| 2 | 15/12/2026 | $ 266.666 |
| 3 | 15/01/2027 | $ 266.668 |

### 4.3 Estados

**De la cuota**
- `pagada`: lo pagado cubre su valor.
- `vencida`: su fecha ya pasó y tiene saldo.
- `parcial`: tiene un abono parcial y su fecha no ha pasado.
- `pendiente`: sin abonos y su fecha no ha pasado.

**De la venta en la cartera**
- `al_dia`: activa y sin cuotas vencidas.
- `en_mora`: activa y con al menos una cuota vencida.
- `pagada`: saldo en cero.
- `anulada`: anulada por el usuario (no cuenta en la cartera).

**Días de mora** de una venta: los días transcurridos desde la cuota vencida más antigua que aún tiene saldo.

### 4.4 Recibos
Cada pago (incluido el abono inicial) genera un **recibo con número consecutivo**. El recibo guarda el saldo antes y después del pago, para poder reimprimirlo después con los mismos datos.

---

## 5. Base de datos

La base de datos se crea con el archivo **`ventas-credito.sql`**, que acompaña a este documento. Se ejecuta en Supabase **antes** de pedirle código a AI Studio. La app no crea tablas: solo lee y escribe en las que crea ese archivo.

### 5.1 Cómo crearla

1. En Supabase abre **SQL Editor → New query**.
2. Pega **todo** el contenido de `ventas-credito.sql` y pulsa **Run**. Debe responder *Success*.
3. Abre **Table Editor** y comprueba que las tablas aparecen con datos de prueba.

El archivo tiene dos partes: la **Parte 1 (esquema)** crea tablas, reglas, funciones, vistas y permisos; la **Parte 2 (datos de prueba)** es opcional: si no la quieres, bórrala antes de ejecutar.

### 5.2 Objetos de la base de datos

Nombres exactos que la app debe usar. Las columnas `id` son UUID que genera la base de datos; las de fecha y hora (`creado_en`, `fecha`, etc.) también se llenan solas cuando tienen valor por defecto.

**Tablas**

| Tabla | Columnas |
| --- | --- |
| `configuracion` | `id`, `nombre_negocio`, `telefono`, `documento`, `mensaje_recibo` |
| `clientes` | `id`, `nombre`, `documento`, `telefono`, `direccion`, `notas`, `creado_en` |
| `ventas` | `id`, `numero`, `cliente_id`, `descripcion`, `valor_total`, `abono_inicial`, `numero_cuotas`, `frecuencia`, `fecha_venta`, `fecha_primera_cuota`, `estado`, `motivo_anulacion`, `creado_en` |
| `cuotas` | `id`, `venta_id`, `numero`, `fecha_vencimiento`, `valor`, `pagado` |
| `pagos` | `id`, `recibo_numero`, `venta_id`, `tipo`, `valor`, `medio`, `saldo_anterior`, `saldo_posterior`, `nota`, `anulado`, `anulado_en`, `fecha` |
| `aplicaciones_pago` | `id`, `pago_id`, `cuota_id`, `valor` |

**Vistas (solo lectura; se consultan como tablas con `supabase.from('<vista>').select()`)**

| Vista | Columnas |
| --- | --- |
| `vista_cuotas` | `id`, `venta_id`, `numero`, `fecha_vencimiento`, `valor`, `pagado`, `saldo`, `estado`, `dias_mora` |
| `vista_ventas` | `id`, `numero`, `cliente_id`, `descripcion`, `valor_total`, `abono_inicial`, `numero_cuotas`, `frecuencia`, `fecha_venta`, `fecha_primera_cuota`, `estado`, `motivo_anulacion`, `creado_en`, `cliente_nombre`, `cliente_telefono`, `cliente_documento`, `total_pagado`, `saldo`, `cuotas_pagadas`, `proxima_fecha`, `proximo_valor`, `cuotas_vencidas`, `valor_vencido`, `dias_mora`, `estado_cartera` |
| `vista_resumen_cartera` | `cartera_actual`, `cartera_vencida`, `ventas_activas`, `ventas_en_mora`, `clientes_con_saldo`, `recaudo_mes`, `por_cobrar_7_dias` |
| `vista_edades_cartera` | `rango`, `orden`, `valor`, `ventas` |
| `vista_recibos` | `id`, `recibo_numero`, `venta_id`, `tipo`, `valor`, `medio`, `saldo_anterior`, `saldo_posterior`, `nota`, `anulado`, `anulado_en`, `fecha`, `venta_numero`, `venta_descripcion`, `valor_total`, `cliente_nombre`, `cliente_documento`, `cliente_telefono`, `cuotas_cubiertas` |

**Funciones (se llaman con `supabase.rpc('<función>', { parámetros })`)**

| Función | Parámetros | Devuelve | Para qué sirve |
| --- | --- | --- | --- |
| `hoy_bogota` | — | `date` | Fecha de hoy en Colombia |
| `crear_venta` | `p_cliente_id uuid`, `p_descripcion text`, `p_valor_total numeric`, `p_abono_inicial numeric`, `p_numero_cuotas integer`, `p_frecuencia text`, `p_fecha_primera_cuota date`, `p_fecha_venta date` (opcional), `p_medio text` (opcional) | `ventas` | Crear venta con plan de cuotas |
| `registrar_abono` | `p_venta_id uuid`, `p_valor numeric`, `p_medio text` (opcional), `p_nota text` (opcional) | `pagos` | Registrar un abono |
| `revertir_ultimo_abono` | `p_venta_id uuid` | `pagos` | Revertir el último abono de una venta |
| `anular_venta` | `p_venta_id uuid`, `p_motivo text` | `ventas` | Anular una venta |

Además de lo anterior, el archivo crea reglas automáticas (*triggers*) que la base de datos aplica sola; están descritas en la sección 6.

### 5.3 Seguridad

El acceso es abierto (opción A del curso): cualquier persona con la URL de la app puede leer y modificar los datos. Usa solo datos de prueba.

---

## 6. Reglas de negocio

| # | Regla |
|---|---|
| R1 | El nombre del cliente es obligatorio. Documento, teléfono, dirección y notas son opcionales. El documento no se puede repetir. |
| R2 | Una venta se crea **siempre** con `supabase.rpc('crear_venta', …)`. La base de datos crea la venta, las cuotas y el recibo del abono inicial en una sola operación. |
| R3 | Antes de guardar la venta, el formulario muestra la **vista previa del plan de cuotas** calculada con las reglas de la sección 4.2 (es informativa; las cuotas definitivas las crea la base de datos). |
| R4 | El abono inicial es obligatorio, mayor que cero y menor que el valor total. |
| R5 | Un abono se registra **siempre** con `supabase.rpc('registrar_abono', …)`. No puede superar el saldo. Se aplica a la cuota más antigua con saldo. Si el saldo llega a cero, la venta pasa a "pagada". |
| R6 | Después de cada pago, la app ofrece de inmediato **Descargar recibo** y **Enviar por WhatsApp**. |
| R7 | Solo se puede revertir **el último abono** de una venta (`revertir_ultimo_abono`). El recibo revertido queda marcado como ANULADO y no se borra. El abono inicial no se revierte. |
| R8 | Anular una venta (`anular_venta`) exige motivo y solo aplica a ventas activas. Una venta anulada sale de la cartera y de los reportes de mora, pero se conserva en el historial. |
| R9 | Un cliente con ventas no se puede eliminar (la base de datos lo impide); la app muestra el mensaje. |
| R10 | Los datos del negocio para el recibo (nombre, teléfono, documento, mensaje) se editan en la pantalla Ajustes. |

### 6.1 Recibo PDF (jsPDF)
Tamaño media carta o 80 mm de ancho (formato tirilla). Contenido, de arriba abajo:
1. Nombre del negocio, teléfono y documento (de `configuracion`).
2. **RECIBO DE PAGO N.° {recibo_numero}** y fecha y hora del pago.
3. Si `anulado = true`: la palabra **ANULADO** en grande y en rojo.
4. Cliente (nombre y documento).
5. Venta N.° {venta_numero}: descripción y valor total.
6. Tipo de pago (Abono inicial / Abono), medio de pago y **valor pagado** destacado.
7. Cuotas cubiertas (campo `cuotas_cubiertas`).
8. Saldo anterior y **saldo actual**.
9. Si la venta tiene saldo: próxima cuota (fecha y valor, de `vista_ventas`).
10. Mensaje del recibo.

Nombre del archivo: `recibo-{recibo_numero}.pdf`.

### 6.2 Envío por WhatsApp
- **En celular** (si `navigator.canShare({ files: [archivoPdf] })` es verdadero): usar `navigator.share({ files: [archivoPdf], text: resumen })`, que abre el menú de compartir del teléfono donde se elige WhatsApp.
- **En computador o si no se puede compartir el archivo:** descargar el PDF y abrir `https://wa.me/57XXXXXXXXXX?text=<resumen codificado>`, avisando con un toast que el PDF quedó descargado para adjuntarlo.
- Normalización del número: quitar todo lo que no sea dígito; si quedan 10 dígitos que empiezan por 3, anteponer `57`. Si el cliente no tiene teléfono, se abre `https://wa.me/?text=…` para elegir el contacto.
- Texto del resumen:
  ```
  Hola {cliente}, confirmo tu pago de {valor} a la venta N.° {venta} ({descripción}).
  Recibo N.° {recibo}. Saldo pendiente: {saldo}.
  {Si hay saldo: Próxima cuota: {fecha} por {valor}.}
  {nombre del negocio}
  ```

---

## 7. Pantallas

Navegación principal: **Inicio · Ventas · Clientes · Reportes · Ajustes**.

### 7.1 Inicio
- Tarjetas (de `vista_resumen_cartera`): cartera actual, cartera vencida, ventas activas, ventas en mora, recaudo del mes y valor por cobrar en los próximos 7 días.
- Lista **"Cobros de hoy y vencidos"**: ventas con `estado_cartera = 'en_mora'` o con `proxima_fecha = hoy`, ordenadas por días de mora. Cada fila: cliente, saldo, valor vencido, días de mora, botón "Abonar" y botón WhatsApp (abre el chat sin texto predefinido para recordar el pago).
- Botón destacado "+ Nueva venta".

### 7.2 Nueva venta
- Cliente: buscador con opción "+ Crear cliente" en un diálogo, sin salir del formulario.
- Descripción de lo vendido, valor total, abono inicial, medio de pago del abono, número de cuotas, frecuencia, fecha de la venta (por defecto hoy) y fecha de la primera cuota (por defecto: hoy + 7, + 15 o + 1 mes según la frecuencia).
- **Vista previa del plan** (R3): saldo a financiar y tabla de cuotas con fecha y valor.
- Al guardar: mostrar el recibo del abono inicial con los botones de R6.

### 7.3 Ventas
- Lista desde `vista_ventas` con búsqueda por cliente o descripción y filtro por estado de cartera (Al día, En mora, Pagadas, Anuladas). Por defecto: activas (al día y en mora).
- Cada fila o tarjeta: N.° de venta, cliente, descripción, total, saldo, barra de progreso (pagado / total), próxima fecha y etiqueta de estado (al día = verde, en mora = rojo, pagada = gris, anulada = tachada).

### 7.4 Detalle de la venta (también es el "reporte por venta")
- Encabezado: cliente (con botón WhatsApp), descripción, fecha de venta, frecuencia, total, total pagado, saldo, días de mora y estado.
- Botón **"Registrar abono"**: diálogo con valor (sugerencias rápidas: valor de la próxima cuota, valor vencido y saldo total), medio y nota.
- **Plan de cuotas** (de `vista_cuotas`): número, vencimiento, valor, pagado, saldo y estado con color.
- **Historial de pagos** (de `vista_recibos`): recibo, fecha, tipo, valor, medio, cuotas cubiertas y botones "Recibo" (PDF) y "WhatsApp". Los anulados se ven tachados.
- Acciones secundarias (menú): "Revertir último abono" (R7) y "Anular venta" (R8), ambas con confirmación.
- Botón "Imprimir" que usa la impresión del navegador con una hoja de estilos limpia.

### 7.5 Clientes
- Lista con búsqueda por nombre, documento o teléfono, mostrando el saldo total de cada cliente.
- Crear, editar y eliminar (R9).
- Detalle del cliente: datos, botón WhatsApp y lista de sus ventas con saldo y estado.

### 7.6 Reportes
- **Cartera actual:** todas las ventas activas (al día y en mora) con cliente, saldo, próxima fecha y próximo valor; total al final.
- **Cartera morosa:** ventas en mora ordenadas por días de mora, con valor vencido y saldo total; resumen por edades de mora (`vista_edades_cartera`) en tarjetas o barras.
- **Reporte por venta:** buscador que lleva al detalle de la venta (sección 7.4).

### 7.7 Ajustes
- Formulario para editar `configuracion`: nombre del negocio, teléfono, documento y mensaje del recibo.

---

## 8. Criterios de aceptación

- [ ] La app abre en el Inicio sin pedir login.
- [ ] Una venta de $ 1.000.000 con abono de $ 200.000 en 3 cuotas genera cuotas de $ 266.666, $ 266.666 y $ 266.668.
- [ ] Con frecuencia mensual desde el 31 de enero, la segunda cuota vence el último día de febrero.
- [ ] Un abono inicial igual o mayor que el total es rechazado con un mensaje claro.
- [ ] Al crear la venta se genera el recibo N.° 1 (o el siguiente consecutivo) por el abono inicial.
- [ ] Un abono mayor que la primera cuota pendiente paga esa cuota y abona el resto a la siguiente.
- [ ] Un abono mayor que el saldo es rechazado con el mensaje que indica el saldo.
- [ ] Al pagar el saldo completo, la venta pasa a "pagada" y sale de la cartera actual.
- [ ] Una cuota con fecha pasada y saldo aparece como vencida y la venta como "en mora", con sus días de mora.
- [ ] "Revertir último abono" devuelve las cuotas a su estado anterior y marca el recibo como ANULADO.
- [ ] Anular una venta exige motivo y la retira de la cartera.
- [ ] El recibo PDF se descarga con todos los datos de la sección 6.1.
- [ ] En un celular, "Enviar por WhatsApp" abre el menú de compartir con el PDF adjunto.
- [ ] En un computador, "Enviar por WhatsApp" descarga el PDF y abre WhatsApp con el resumen.
- [ ] Los totales de cartera de Inicio coinciden con los del reporte de cartera actual.
- [ ] Los valores se ven en formato `$ 1.250.000`.
- [ ] La app se usa sin desbordes horizontales en un celular de 360 px.
- [ ] Recargar cualquier página interna en Vercel no da error 404.

---

## 9. Construcción por fases en AI Studio

Instrucciones generales:
- Antes de cada fase, adjunta este archivo en el chat de AI Studio (o pega su contenido en el primer mensaje).
- Al terminar cada fase, prueba los criterios relacionados y envía el código a GitHub (ver guía).
- Si algo falla, describe el error exacto y pega el mensaje de la consola.

### Fase 1 — Base, clientes y ajustes
```
Vas a construir una aplicación web llamada "Ventas a Crédito". Te adjunto el archivo specs-ventas-credito.md con las especificaciones completas; síguelo al pie de la letra.

En esta fase construye SOLO:
1. El proyecto con React + TypeScript + Vite + Tailwind CSS + React Router + lucide-react + @supabase/supabase-js (sección 3).
2. Los archivos src/config.ts y src/lib/supabase.ts exactamente como en la sección 3.1, y el archivo vercel.json de la sección 3.2.
3. El layout responsive: barra inferior en móvil y barra lateral en escritorio, con Inicio, Ventas, Clientes, Reportes y Ajustes. Las que no son de esta fase muestran "En construcción".
4. La pantalla Clientes completa (sección 7.5, sin la lista de ventas por ahora) y la pantalla Ajustes (sección 7.7).
5. Utilidades compartidas: formato de moneda COP, campo de dinero con separador de miles que solo acepta enteros, formato de fechas es-CO, cálculo de "hoy" en zona America/Bogota, toasts y diálogo de confirmación.

La base de datos YA EXISTE en Supabase con el esquema de la sección 5. No crees tablas, no uses datos simulados ni localStorage. No uses la API de Gemini. Toda la interfaz en español de Colombia.
```

### Fase 2 — Ventas y abonos
```
Continúa con el archivo specs-ventas-credito.md:
1. El formulario Nueva venta (sección 7.2) con la vista previa del plan de cuotas (sección 4.2 y regla R3). Al guardar, llama a supabase.rpc('crear_venta', { p_cliente_id, p_descripcion, p_valor_total, p_abono_inicial, p_numero_cuotas, p_frecuencia, p_fecha_primera_cuota, p_fecha_venta, p_medio }).
2. La lista de Ventas (sección 7.3) con la vista vista_ventas.
3. El detalle de la venta (sección 7.4) con plan de cuotas (vista_cuotas), historial de pagos (vista_recibos) y el diálogo Registrar abono, que llama a supabase.rpc('registrar_abono', { p_venta_id, p_valor, p_medio, p_nota }).
4. Las acciones Revertir último abono (supabase.rpc('revertir_ultimo_abono', { p_venta_id })) y Anular venta (supabase.rpc('anular_venta', { p_venta_id, p_motivo })).
5. En el detalle del cliente, la lista de sus ventas.
Muestra al usuario los mensajes de error de la base de datos tal como llegan.
```

### Fase 3 — Recibos y WhatsApp
```
Continúa con el archivo specs-ventas-credito.md:
1. Genera el recibo en PDF con jsPDF según la sección 6.1, usando la vista vista_recibos, la tabla configuracion y la próxima cuota de vista_ventas.
2. Implementa el envío por WhatsApp según la sección 6.2 (compartir el archivo en celular con navigator.share; en computador, descargar el PDF y abrir wa.me con el resumen).
3. Después de crear una venta o registrar un abono, muestra de inmediato los botones Descargar recibo y Enviar por WhatsApp (regla R6). Agrega también estos botones en el historial de pagos del detalle de la venta.
```

### Fase 4 — Inicio, reportes y pulido
```
Continúa con el archivo specs-ventas-credito.md:
1. La pantalla Inicio (sección 7.1) con vista_resumen_cartera y vista_ventas.
2. La pantalla Reportes (sección 7.6): cartera actual, cartera morosa con vista_edades_cartera, y buscador del reporte por venta.
3. El botón Imprimir del detalle de la venta con una hoja de estilos de impresión limpia.
4. Revisa que todas las pantallas tengan estados de cargando, vacío y error, y que no haya desbordes en 360 px.
5. Verifica la lista de criterios de aceptación de la sección 8 y dime cuáles cumple y cuáles no.
```

---

## 10. Mejoras opcionales (fuera del alcance)

- Login y protección de los datos (Supabase Auth + políticas RLS por usuario). **Muy recomendable antes de usarla con clientes reales**, porque guarda datos personales.
- Recargo por mora configurable.
- Recordatorio de cobro con plantilla de WhatsApp por cliente.
- Exportar la cartera a Excel.
