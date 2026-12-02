# Plan de Implementación Detallado: Portada de Entrada, 3 Vistas (`Solo Ver` / `Diagnóstico` / `Estudio`) y Conexión USB Directa en Boardview Pro

Este documento contiene las instrucciones técnicas exactas, nombres reales de variables/funciones del repositorio y restricciones obligatorias para que cualquier modelo de IA ejecute la implementación en `pages/index.js` y `components/VisorMapeoPCB.js` sin romper ninguna funcionalidad existente ni afectar la cuota gratuita de **Firebase Spark + Vercel Hobby**.

---

## 1. Contexto Verificado en el Código Actual

1. **Posición real del Mini Visor del Display del Multímetro (`styles.hudContainer`):**
   - En `components/VisorMapeoPCB.js` (líneas `4072-4124` y estilos en `6963-6975`), el mini display del multímetro está posicionado en la **esquina superior izquierda** (`position: 'absolute', top: '15px', left: '15px'`), mientras que en la esquina inferior izquierda (`bottom: '15px', left: '15px'`) están únicamente los botones de Zoom (`styles.zoomControls`).
   - **Regla de diseño:** El mini visor (`styles.hudContainer`) **DEBE mantenerse en la esquina superior izquierda** tanto en el **Modo Diagnóstico (`diagnostico`)** como en el **Modo Estudio / Edición (`mapeo`)**, y **SOLO debe ocultarse en el Modo Solo Ver (`vista`)**.
   - **Detalle crítico de CSS:** `styles.hudContainer` tiene `pointerEvents: 'none'` (línea `6974`) para no bloquear el paneo del SVG debajo. Por lo tanto, cualquier botón interactivo dentro de él (como el nuevo botón de conexión USB y el toggle de Auto-Hold) **DEBE incluir explícitamente `pointerEvents: 'auto'`** (igual que ya lo hace `styles.dialMismatchAlert` en la línea `6987`).

2. **Funciones reales de conexión USB del Multímetro en `pages/index.js`:**
   - Estado booleano existente (línea `1541`): `usbConectado` (`true` | `false`).
   - Función para conectar WebHID UNI-T UT61E+ (línea ~`1925`): `conectarMultimetroUSB` (`async () => ...`).
   - Función para desconectar WebHID (línea `2058`): `desconectarMultimetroUSB` (`async () => ...`).
   - Icono disponible en `lucide-react` (ya importado en `pages/index.js` línea `7`, pendiente de importar en `VisorMapeoPCB.js`): `Usb`.

3. **Problema actual en la pestaña `Boardview PCB` de `pages/index.js`:**
   - En la línea `3794`, el botón de pestaña ejecuta `onClick={() => { cambiarSeccionLibreria('boardview'); setModalBoardviewAbierto(true); }}`, forzando el modal fullscreen sin permitir elegir si el usuario quiere **Solo Ver**, **Diagnosticar** o **Editar**, ni elegir qué sector abrir.
   - En las líneas `4311-4324`, cuando se cierra el modal, queda una tarjeta estática vacía que solo muestra un botón `"Abrir en Pantalla Completa"`.

---

## 2. Reglas de Arquitectura y Cuota Gratuita (OBLIGATORIAS)

1. **Cero lecturas/escrituras adicionales a Firestore:** Todo cambio de vista (`vista` | `diagnostico` | `mapeo`) ocurre 100% en memoria de cliente (`React state`). En los modos `vista` y `diagnostico`, `onCambios` hacia `modeloActivo` debe permanecer bloqueado para no ensuciar la plantilla Golden ni disparar guardados a la nube.
2. **Respetar RBAC (`puedeEditar`):** Si `puedeEditar === false` (rol `tecnico`), el usuario puede alternar libremente entre `vista` (*Solo Ver*) y `diagnostico` (*Tomar Medidas*), pero **NUNCA** puede entrar a `mapeo` (*Estudio / Edición*).
3. **Cero `alert()` / `window.confirm()` nuevos:** Cualquier aviso debe usar `setAvisoHudInline(...)`.
4. **No mover el Mini Display del Multímetro:** Conservar `top: '15px', left: '15px'` en `styles.hudContainer`.

---

## 3. Paso a Paso de Implementación Exacta

### PASO 1: Estados de Apertura y Portada de Selección en `pages/index.js`

#### 1.1 Crear estados para recordar cómo quiere abrir el usuario el Boardview
Cerca de `const [modalBoardviewAbierto, setModalBoardviewAbierto] = useState(false);` (alrededor de la línea `1533` de `pages/index.js`), agregar:
```javascript
const [modoInicialBoardview, setModoInicialBoardview] = useState('vista'); // 'vista' | 'diagnostico' | 'mapeo'
const [sectorInicialBoardviewOverride, setSectorInicialBoardviewOverride] = useState(null);
```

#### 1.2 No forzar el modal al hacer clic en la pestaña `Boardview PCB`
En `pages/index.js` (alrededor de la línea `3794`), cambiar el botón de la pestaña:
- **Antes:**
  ```jsx
  <button onClick={() => { cambiarSeccionLibreria('boardview'); setModalBoardviewAbierto(true); }} ...>Boardview PCB</button>
  ```
- **Después:**
  ```jsx
  <button onClick={() => cambiarSeccionLibreria('boardview')} ...>Boardview PCB</button>
  ```
*(De esta forma, al tocar la pestaña se muestra la Portada Inteligente de Boardview donde el usuario elige en 1 clic si entra a Solo Ver, Diagnosticar o Editar, y qué sector abrir).*

#### 1.3 Reemplazar la tarjeta vacía de `seccionLibreria === 'boardview'` por la Portada de Acceso Rápido
En `pages/index.js` (alrededor de las líneas `4311-4324`), reemplazar el bloque estático por un panel limpio e intuitivo que:
1. Calcule la lista de sectores existentes del `modeloActivo` a partir de `modeloActivo.boardviewSectores` (y fallback a `modeloActivo.boardviewSector || 'Placa Completa'` con `modeloActivo.boardviewComponentes`), mostrando para cada sector:
   - Nombre del sector (ej. `Placa Completa`, `Backlight / Pantalla LCD`, etc.).
   - Conteo de componentes en Cara A y Cara B + indicador `📷` si tiene foto cargada.
   - Al hacer clic en un sector, lo marque como seleccionado (`sectorSeleccionadoPortada`, por defecto `modeloActivo.boardviewSector || 'Placa Completa'`).
2. Muestre **3 botones grandes y claros de ingreso** que abren el modal configurando `modoInicialBoardview` y `sectorInicialBoardviewOverride`:
   - **`👁️ Solo Ver / Consultar`** (`modoInicialBoardview = 'vista'`): *"Vista limpia estilo Borneo al 100% de pantalla, sin paneles ni menús de edición."* (Botón destacado cian/azul).
   - **`🩺 Modo Diagnóstico`** (`modoInicialBoardview = 'diagnostico'`): *"Medir placa de cliente con multímetro USB / Auto-Hold sin alterar la plantilla."* (Botón azul/esmeralda).
   - **`🛠️ Estudio de Edición`** (`modoInicialBoardview = 'mapeo'`, renderizado **solo si `puedeEditarHardware === true`**): *"Subir fotos, dibujar componentes SMD, Peine FPC, vincular pines y guardar en la nube."* (Botón ámbar/verde).

#### 1.4 Pasar las nuevas props de Modo Inicial y Conexión USB a `<VisorMapeoPCB />`
En `pages/index.js` (alrededor de las líneas `4850-4887`), actualizar la invocación de `<VisorMapeoPCB />` agregando:
```jsx
modoInicial={modoInicialBoardview}
sectorInicial={sectorInicialBoardviewOverride || modeloActivo.boardviewSector || 'Placa Completa'}
usbConectado={usbConectado}
onConectarUsb={conectarMultimetroUSB}
onDesconectarUsb={desconectarMultimetroUSB}
```
*(Al cerrar el modal en `onCerrar`, limpiar `setSectorInicialBoardviewOverride(null)` y `setModalBoardviewAbierto(false)`).*

---

### PASO 2: Soporte de 3 Modos (`vista` | `diagnostico` | `mapeo`) en `components/VisorMapeoPCB.js`

#### 2.1 Importar icono `Usb` y recibir nuevas props
1. En la cabecera de `components/VisorMapeoPCB.js` (líneas `2-7`), añadir `Usb` al import de `'lucide-react'` (`Eye` ya está importado en la línea `5`).
2. En la firma de `export default function VisorMapeoPCB({ ... })` (líneas `319-345`), recibir con valores por defecto seguros:
   ```javascript
   modoInicial = 'vista',             // 'vista' | 'diagnostico' | 'mapeo'
   usbConectado = false,              // estado WebHID del multímetro UNI-T UT61E+
   onConectarUsb = null,              // callback conectarMultimetroUSB()
   onDesconectarUsb = null,           // callback desconectarMultimetroUSB()
   ```

#### 2.2 Ajustar `modoOperacion` para soportar los 3 estados reales
En `components/VisorMapeoPCB.js` (líneas `357-365`):
1. Inicializar `modoOperacion` respetando `modoInicial` y `puedeEditar`:
   ```javascript
   const resolverModoSeguro = (modoProp, editable) => {
     if (modoProp === 'mapeo' && !editable) return 'vista';
     if (modoProp === 'vista' || modoProp === 'diagnostico' || modoProp === 'mapeo') return modoProp;
     return editable ? 'mapeo' : 'vista';
   };
   const [modoOperacion, setModoOperacion] = useState(() => resolverModoSeguro(modoInicial, puedeEditar));
   ```
2. Sincronizar cuando cambie `modoInicial` o `puedeEditar`:
   ```javascript
   useEffect(() => {
     setModoOperacion(prev => (!puedeEditar && prev === 'mapeo') ? 'vista' : prev);
   }, [puedeEditar]);

   useEffect(() => {
     const nuevoModo = resolverModoSeguro(modoInicial, puedeEditar);
     setModoOperacion(nuevoModo);
     if (nuevoModo === 'vista') {
       setSidebarAbierto(false);
       setDrawerFpcAbierto(false);
       setModoMedicionGuiada(false);
       setPinFpcActivoParaVincular(null);
       setTool('select');
       setDrawingStep(0);
     } else if (nuevoModo === 'diagnostico') {
       setTool('select');
       setDrawingStep(0);
       setMatrizActiva(false);
     } else if (nuevoModo === 'mapeo') {
       setSidebarAbierto(true);
     }
   }, [modoInicial, puedeEditar]);
   ```
3. Variables derivadas claras para gobernar toda la UI sin condiciones confusas:
   ```javascript
   const esModoVista = modoOperacion === 'vista';
   const esModoDiagnostico = modoOperacion === 'diagnostico';
   const puedeEditarMapa = puedeEditar && modoOperacion === 'mapeo';
   ```
4. Crear un helper `cambiarModoOperacion(nuevoModo)` para usar en el conmutador superior:
   - Si cambia a `'vista'`: ejecuta `setSidebarAbierto(false)`, `setDrawerFpcAbierto(false)`, `setModoMedicionGuiada(false)`, `setPinFpcActivoParaVincular(null)`, `setTool('select')`, `setDrawingStep(0)`, `setPopoverCapasAbierto(false)`, `setPopoverMatrizAbierto(false)`.
   - Si cambia a `'diagnostico'`: ejecuta `setTool('select')`, `setDrawingStep(0)`, `setMatrizActiva(false)`, `setPinFpcActivoParaVincular(null)`, `setDrawerFpcAbierto(false)`.
   - Si cambia a `'mapeo'` (solo si `puedeEditar`): ejecuta `setSidebarAbierto(true)`.

---

### PASO 3: Comportamiento Exacto de cada Vista en `components/VisorMapeoPCB.js`

#### 3.1 Barra Superior Minimalista en Modo `👁️ Solo Ver` (`esModoVista === true`)
1. **Conmutador de 3 botones siempre accesible en la barra superior:**
   - `👁️ Solo Ver` (`modoOperacion === 'vista'`)
   - `🩺 Diagnóstico` (`modoOperacion === 'diagnostico'`)
   - `🛠️ Estudio` (`modoOperacion === 'mapeo'`, visible solo si `puedeEditar === true`)
2. **Cuando `esModoVista === true`, OCULTAR en la Barra 1:**
   - Botón `Reasignar` del sector (dejar el `<select>` de Sector, los botones `Cara A` / `Cara B` y el botón `Explorador` para poder cambiar de área cómodamente).
   - Grupo de herramientas de edición/dibujo (`Puntero`, `+ Dibujar SMD`, `Mover`, `Ctrl+Z`, `Ctrl+Y`). *(Nota: en Modo Solo Ver, permitir arrastrar/panear el lienzo directamente con clic izquierdo sobre el fondo vacío además de clic medio/derecho para que navegar con el mouse sea tan natural como Google Maps o Borneo).*
   - Botón `Medir en Orden` y botón `Bandeja FPC`.
   - Botones `Guardar Boardview`, `Limpiar Pruebas` y `Pasar a Placa Buena`.
3. **Cuando `esModoVista === true`, OCULTAR por completo la Barra 2 (`styles.layerBar`):**
   - Para no perder los 2 únicos controles útiles de consulta (`Foto vs Esquema` y `🔗 Hilos`), mostrar en la misma Barra 1 (solo cuando `esModoVista === true`) dos pildoritas compactas junto al buscador:
     - `🔗 Hilos: Activa / Todas / Off`
     - Si `Boolean(imgEsquemaUrl)`: botón rápido `📸 Placa / 🗺️ Esquema`.
   - Así, en `👁️ Solo Ver`, el usuario tiene **1 sola barra limpia arriba** y el **100% del resto del monitor** dedicado a la placa.
4. **En el SVG cuando `esModoVista === true`:**
   - En `handleMouseDown` (línea ~`1453`): si `esModoVista` y se hace clic izquierdo en el fondo del lienzo, iniciar paneo (`setIsPanning(true); setPanStart(...)`) para mover la foto con clic y arrastrar sin tener que elegir la herramienta `Mover`.
   - En `onClick` de cada `<rect>` de pad (línea ~`4331`): seleccionar el pad (`setSelectedCompId(comp.id); setSelectedPadId(pad.id);`) para iluminar su **Hilo Borneo (`activeNetName`)**, pero **NO abrir el sidebar** (`if (!esModoVista) setSidebarAbierto(true)`). El usuario ya ve todos los valores en el tooltip flotante y ve el hilo iluminado de extremo a extremo.
   - Ocultar también el botón flotante superior derecho `"< Detalles de Selección"` cuando `esModoVista === true`, y ocultar el banner amarillo de sugerencia de reasignación (`bannerReasignarCerrado`) cuando `!puedeEditarMapa`.

---

### PASO 4: Mini Visor del Multímetro en Esquina Superior Izquierda + Botón Directo de Conexión USB

En `components/VisorMapeoPCB.js` (líneas `4071-4124`, bloque `<div style={styles.hudContainer}>`):

1. **Visibilidad por modo:**
   - Renderizar `<div style={styles.hudContainer}>` **SOLO cuando `!esModoVista`** (es decir, aparece siempre en **`🩺 Diagnóstico`** y en **`🛠️ Estudio / Edición`**, exactamente en su posición actual `top: '15px', left: '15px'`, y desaparece en **`👁️ Solo Ver`**).
2. **Integrar el icono/botón de Conexión USB directa en la cabecera del Mini Visor:**
   - En la fila superior de `styles.hudContainer` (junto al indicador de `Escala` y `AUTO-HOLD`), agregar un botón compacto con `pointerEvents: 'auto'`:
   ```jsx
   {(onConectarUsb || onDesconectarUsb) && (
     <button
       type="button"
       onClick={() => {
         if (usbConectado) {
           onDesconectarUsb && onDesconectarUsb();
         } else {
           onConectarUsb && onConectarUsb();
         }
       }}
       style={{
         pointerEvents: 'auto',
         display: 'inline-flex',
         alignItems: 'center',
         gap: '4px',
         padding: '2px 7px',
         borderRadius: '5px',
         border: usbConectado ? '1px solid #10b981' : '1px solid #4b5563',
         backgroundColor: usbConectado ? 'rgba(16, 185, 129, 0.2)' : 'rgba(31, 41, 55, 0.9)',
         color: usbConectado ? '#34d399' : '#9ca3af',
         fontSize: '0.63rem',
         fontWeight: 'bold',
         cursor: 'pointer',
         transition: 'all 0.15s'
       }}
       title={usbConectado ? 'Multímetro USB conectado (Clic para desconectar)' : 'Conectar Multímetro USB (UT61E+) sin salir del Boardview'}
     >
       <Usb size={11} color={usbConectado ? '#10b981' : '#9ca3af'} />
       {usbConectado ? 'USB ON' : 'Conectar'}
     </button>
   )}
   ```
3. **Hacer también clicable el badge `AUTO-HOLD` dentro del mismo Mini Visor:**
   - Convertir el `<span>` de `● AUTO-HOLD / ○ HOLD OFF` en un `<button type="button" onClick={() => setAutoHoldActivo(!autoHoldActivo)} style={{ pointerEvents: 'auto', ... }}>` para que el técnico pueda activar/desactivar el Auto-Hold directamente desde esa esquinita superior izquierda incluso si cerró el panel derecho para tener más pantalla.

---

### PASO 5: Limpieza Estricta del Panel Derecho en Modo `🩺 Diagnóstico`

En `components/VisorMapeoPCB.js` (dentro de `{sidebarAbierto && !esModoVista && (...)}`, líneas `5115-5700`):

Cuando `esModoDiagnostico === true` (`!puedeEditarMapa`), **ocultar completamente** (con renderizado condicional `{puedeEditarMapa && (...)}`, no solo `disabled`) los controles de ingeniería que no pertenecen a una sesión de medición:
1. Ocultar el selector de cambio de `Cara A / Cara B` del componente individual (líneas `5306-5343`).
2. Ocultar el selector de `Circuito: En Serie vs A Tierra` y `Función del Pin: Línea vs GND` (líneas `5345-5439`).
3. Ocultar el botón `Eliminar Componente` (líneas `5441-5448` — cambiar `{puedeEditar && ...}` por `{puedeEditarMapa && ...}`).
4. Ocultar los botones `+ Pin` y `✕` (eliminar pin) (líneas `5489-5531` — cambiar `{puedeEditar && ...}` por `{puedeEditarMapa && ...}`).
5. Ocultar el bloque completo de `<SelectorTipoLinea />` y el botón `Gestionar Nets` / popover `mostrarGestorNets` (en Diagnóstico mostrar únicamente una etiqueta limpia de lectura con el `Net Name` y su badge de categoría).
6. Ocultar el botón `Bandeja FPC` de la barra superior cuando `esModoDiagnostico` o `esModoVista` (ya que estampar pines desde FPC modifica la plantilla del mapa y pertenece al modo `🛠️ Estudio`).

De este modo, en **`🩺 Diagnóstico`**, el panel lateral derecho queda reducido a una **estación de medición limpia y directa**:
- Nombre del componente + selector de Pin (`Pin 1`, `Pin 2`) y nombre de la línea (`Net Name`).
- Caja de captura en vivo (`Grabar`, `OL`, `HOLD ACTIVO`).
- Tarjeta comparativa **`Valor Sano` (solo lectura)** vs **`Medición Actual` (editable con teclado o multímetro)** + estado de diagnóstico y lista rápida de componentes abajo.

---

## 4. Checklist de Verificación Post-Implementación

1. **Pestaña `Boardview PCB` en `pages/index.js`:**
   - [ ] Hacer clic en la pestaña `Boardview PCB` NO abre el modal de golpe; muestra la portada con los sectores disponibles del teléfono y los botones `👁️ Solo Ver`, `🩺 Modo Diagnóstico` y `🛠️ Estudio de Edición`.
2. **Modo `👁️ Solo Ver`:**
   - [ ] Pantalla 100% despejada: 1 sola barra superior, sin segunda barra de capas, sin panel derecho de 390px y sin el cuadro del multímetro.
   - [ ] Arrastrar con clic izquierdo sobre el fondo mueve la placa suavemente; hacer clic en un pad ilumina su Hilo Borneo y pasar el cursor muestra el tooltip con las 4 escalas.
3. **Mini Visor Superior Izquierdo + Conexión USB (`🩺 Diagnóstico` y `🛠️ Estudio`):**
   - [ ] El mini visor aparece en `top: 15px, left: 15px` en los modos `Diagnóstico` y `Estudio`.
   - [ ] El botón `<Usb /> Conectar / USB ON` dentro del mini visor responde al clic (`pointerEvents: 'auto'`) y abre el selector WebHID del navegador sin salir del Boardview.
4. **Modo `🩺 Diagnóstico`:**
   - [ ] El panel derecho solo muestra controles de medición (ocultando `Cara A/B`, `Serie/Tierra`, `Eliminar`, `+ Pin`, `SelectorTipoLinea` y `Gestionar Nets`).
   - [ ] Las mediciones tomadas se guardan en `localStorage` y NO marcan cambios pendientes en Firestore.
5. **Validación Sintáctica:**
   - [ ] Verificar balance exacto de `{}`, `()`, `[]` y que `Usb` esté importado en `components/VisorMapeoPCB.js` sin duplicar identificadores.
