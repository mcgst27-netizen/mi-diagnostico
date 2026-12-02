import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Save, Trash2, Plus, Move, ZoomIn, ZoomOut, Layers, Maximize2,
  Settings, Edit, Edit3, Play, HelpCircle, Activity, Check, AlertTriangle,
  Map, Eye, EyeOff, Clipboard, RefreshCw, ChevronRight, ChevronLeft, CheckCircle2,
  Image as ImageIcon, Upload, RotateCcw, X, Link, Search, RotateCw, Lock, Zap, ArrowLeftRight, Tag, Gauge, FolderOpen, MousePointer, Usb
} from 'lucide-react';
import SelectorTipoLinea from './SelectorTipoLinea';
import BandejaPinesFPC from './BandejaPinesFPC';
import BoardviewRatsnest from './BoardviewRatsnest';
import {
  normalizarNetName,
  esRedPropagable,
  normalizarValorMedicion,
  getPropSano,
  getPropActual,
  extraerValorPad,
  normalizarConectoresFpc,
  obtenerValoresPinFpc,
  autoMatchFpcBoardview,
  actualizarPadConPropagacion
} from '../utils/boardviewNetUtils';
import {
  optimizarYComprimirImagen,
  subirImagenStorage,
  eliminarImagenStorage,
  esUrlFirebaseStorage
} from '../lib/storageHelper';

const TIPOS_COMPONENTE = ['Capacitor', 'Resistencia', 'Diodo', 'Bobina', 'Pin_FPC', 'TestPoint', 'Transistor'];

const TIPO_ABREVIATURAS = {
  Capacitor: 'C',
  Resistencia: 'R',
  Diodo: 'D',
  Bobina: 'L',
  Pin_FPC: 'J',
  TestPoint: 'TP',
  Transistor: 'Q'
};

const ESCALAS_CONFIG = [
  { id: 'diodo', label: '⚡ Diodo', unidad: 'V', color: '#3b82f6', border: '#60a5fa' },
  { id: 'voltio', label: '🔌 Voltios', unidad: 'V', color: '#ef4444', border: '#f87171' },
  { id: 'ua', label: '🔋 uA', unidad: 'uA', color: '#10b981', border: '#34d399' },
  { id: 'ohmio', label: '🟣 Ohmios', unidad: 'Ω', color: '#a855f7', border: '#c084fc' }
];

// Sugerencias iniciales comunes de Net Names organizadas
const NET_NAMES_BASE = [
  'VPH_PWR', 'PP_VDD_MAIN', 'VBAT', 'VBUS_USB', 'LCM_LEDA', 'PP_BATT_VCC', 'PP1V8_S2', 'PP3V0_LDO',
  'AP_TO_I2C_SDA', 'AP_TO_I2C_SCL', 'SPI_AP_MOSI', 'SPI_AP_MISO', 'SPI_AP_CLK',
  'PMIC_TO_CPU_RESET', 'VREG_L6A_0P6', 'USB_HS_DP', 'USB_HS_DN', 'CLK_32K_IN', 'GND', 'NC'
];

const CATEGORIAS_NETS = {
  todas: { id: 'todas', label: '📋 Todas las Redes', color: '#38bdf8' },
  alimentacion: {
    id: 'alimentacion',
    label: '⚡ Alimentación (Voltajes / Power)',
    color: '#ef4444',
    items: [
      'VPH_PWR', 'PP_VDD_MAIN', 'VBAT', 'VBUS_USB', 'PP_BATT_VCC', 'PP1V8_S2', 'PP3V0_LDO', 'PP0V8_CORE',
      'VREG_L6A_0P6', 'VCC', 'VCC_IO', 'VDD_MEM', 'LTE_VFE28', 'AU_MICBIAS0', 'LCM_LEDA', 'LCM_LED_A', 'LCM_LEDK', 'LCM_LEDK1', 'LCM_LEDK2',
      'BL_LED_A', 'BL_ANODE', 'VBOOST', 'VLED', 'AVDD', 'ELVDD', 'ELVSS', 'VSP', 'VSN'
    ]
  },
  actuadores: {
    id: 'actuadores',
    label: '🔊 Salidas de Potencia / Actuador',
    color: '#f97316',
    items: [
      'AU_VOUT0_N', 'VIBR_PMU', 'SPKR_OUT_N', 'SPKR_OUT_P', 'SPK_LP', 'SPK_LN', 'RCV', 'EAR', 'RCV_P', 'RCV_N', 'EAR_P', 'EAR_N',
      'LINE_OUT', 'HP_L', 'HP_R', 'PMI_HAP_OUT_P', 'PMI_HAP_OUT_N', 'HAPTIC_OUT_P', 'HAPTIC_OUT_N',
      'VIB_MOTOR_P', 'VIB_MOTOR_N'
    ]
  },
  comunicacion: {
    id: 'comunicacion',
    label: '📡 Comunicación (Buses / Protocolos)',
    color: '#6366f1',
    items: ['USB_DP', 'BPI_BUS10', 'TP_SPI2_SCLK', 'TP_SPI2_MOSI', 'TP_SPI2_MISO', 'TP_SPI2_CS', 'AP_TO_I2C_SDA', 'AP_TO_I2C_SCL', 'SPI_AP_MOSI', 'SPI_AP_MISO', 'SPI_AP_CLK', 'SPI_AP_CS', 'UART_TX', 'UART_RX', 'USB_HS_DP', 'USB_HS_DN', 'RFFE_DATA', 'RFFE_CLK', 'SWI_DATA', 'MIPI_DSI']
  },
  sensado: {
    id: 'sensado',
    label: '🔬 Sensado (Térmico / ADC / Sensores)',
    color: '#06b6d4',
    items: [
      'SUB_USB_TEMP', 'SAR_CS0_ANT0_MLB', 'ANT_ID', 'PA_THERM_ADC', 'AP_THERM_ADC', 'CPU_THERM', 'CHG_THERM',
      'USB_THERM', 'BATT_ISENSE', 'BAT_CSENSE', 'V_OUT_SENSE', 'JACK_DET', 'EAR_DET_ADC', 'BOARD_ID',
      'BOARD_ID_ADC', 'BATT_THERM', 'BATT_NTC', 'BATT_ID', 'BATT_DET', 'CELL_BAL', 'NTC', 'ID'
    ]
  },
  generico: {
    id: 'generico',
    label: '🟡 Pin Genérico (Sin Asignar)',
    color: '#eab308',
    items: []
  },
  control: {
    id: 'control',
    label: '⚙️ Control y Sincronización',
    color: '#10b981',
    items: [
      'CTP_RST_X', 'LCD_RST_CONN', 'CTP_EINT_X', 'DSI_TE', 'LCM_CABC', 'ANT_MATCH_LM',
      'PMIC_TO_CPU_RESET', 'CLK_32K_IN', 'SYS_CLK_19M2', 'POWER_KEY_L', 'VOL_UP_KEY', 'VOL_DOWN_KEY',
      'ENABLE', 'EN_BL', 'PWM_BL', 'INT_TOUCH', 'RST_TOUCH'
    ]
  },
  tierra: {
    id: 'tierra',
    label: '🛡️ Tierra y Neutro (GND / NC)',
    color: '#6b7280',
    items: ['GND', 'NC']
  },
  custom: {
    id: 'custom',
    label: '⭐ Redes Personalizadas',
    color: '#8b5cf6',
    items: []
  }
};

export const deducirCategoriaDeNet = (netName, pad = null) => {
  const n = String(netName || pad?.netName || '').toUpperCase().trim();

  // 1. TIERRA Y NEUTRO
  if (n === 'GND' || n === 'GROUND' || n.endsWith('_GND') || n === 'AGND' || n === 'DGND' || n.startsWith('GND_')) return 'tierra';
  if (n === 'NC' || n === 'NO_CONNECT') return 'tierra';

  // 2. CATÁLOGO PERSONALIZADO EN LOCALSTORAGE (prioridad máxima del usuario)
  if (typeof window !== 'undefined' && n) {
    try {
      const saved = localStorage.getItem('catalogo_redes_personalizadas_v4') || localStorage.getItem('catalogo_redes_personalizadas_v3') || localStorage.getItem('catalogo_redes_personalizadas');
      if (saved) {
        const catObj = JSON.parse(saved);
        for (const [catKey, netList] of Object.entries(catObj)) {
          if (Array.isArray(netList) && netList.some(item => String(item).toUpperCase().trim() === n)) {
            return catKey;
          }
        }
      }
    } catch (e) { }
  }

  // 3. CATÁLOGO BASE PREDEFINIDO
  if (n) {
    for (const [catKey, catVal] of Object.entries(CATEGORIAS_NETS)) {
      if (catKey === 'todas') continue;
      if (catVal.items && catVal.items.some(item => item.toUpperCase().trim() === n)) {
        return catKey;
      }
    }
  }

  // 4. RECONOCIMIENTO INTELIGENTE DE HARDWARE MÓVIL / SMD (cualquier posición en el nombre)
  // SALIDAS DE POTENCIA / ACTUADOR (Audio, Parlantes, Haptic, Motores)
  if (
    /(SPKR|SPEAKER|SPK_|RCV|EAR|LINE_OUT|HP_L|HP_R|HAP_OUT|HAPTIC|VIB|MOTOR|BUZZER|AU_VOUT)/i.test(n)
  ) {
    return 'actuadores';
  }

  // ALIMENTACIÓN (Voltajes / Power / Backlight / Batería / LDO / Buck / Boost / Anode / Cathode / Rails)
  if (
    /(LEDA|LED_A|LEDK|LED_K|ANODE|ANODO|CATODO|CATHODE|VBOOST|BOOST|VBAT|VPH|VDD|VBUS|VREG|VCC|CHARGER|CHG|BATT|VLED|AVDD|ELVDD|ELVSS|VSP|VSN|VIO|VBIAS|MICBIAS|MIC_BIAS|VFE|HV_|PP_|_PWR|POWER|VOLT|VOUT|VIN)/i.test(n)
  ) {
    return 'alimentacion';
  }

  // SENSADO (Térmico / ADC / Sensores / Batería / Identificación)
  if (
    /(THERM|TEMP|SENSE|ISENSE|CSENSE|_ADC$|ADC_|JACK_DET|EAR_DET|BOARD_ID|SAR_|ANT_ID|NTC)/i.test(n)
  ) {
    return 'sensado';
  }

  // TIERRA / NEUTRO
  if (/(^GND|_GND|GROUND|^NC$|NO_CONNECT)/i.test(n)) {
    return 'tierra';
  }

  // CONTROL / SINCRONIZACIÓN / CLOCKS / ENABLES / GATING
  if (
    /(RESET|RST|ENABLE|_EN$|^EN_|INT|IRQ|CLK|CLOCK|PWM|POWER_KEY|VOL_UP|VOL_DOWN|HOLD|SYNC|EINT|CABC|MATCH|DSI_TE|_TE$)/i.test(n)
  ) {
    return 'control';
  }

  // COMUNICACIÓN (Datos / Buses / Protocolos de señal diferencial)
  if (
    /(I2C|SPI|UART|USB|MIPI|DSI|CSI|RFFE|SWI|BPI|DATA|SDA|SCL|MOSI|MISO|DP|DN|TX|RX|CAN|BUS|RX_P|RX_N|TX_P|TX_N)/i.test(n)
  ) {
    return 'comunicacion';
  }

  // 5. Fallback a categoría explícita del pad (siempre que no sea 'comunicacion' residual)
  if (pad?.categoria) {
    const cat = String(pad.categoria).toLowerCase().trim();
    if (CATEGORIAS_NETS[cat] && cat !== 'todas' && cat !== 'comunicacion') return cat;
  }

  // 6. Fallback al tipo asignado al pad (siempre que no sea el genérico 'DATA')
  if (pad?.tipo) {
    const t = String(pad.tipo).toLowerCase().trim();
    if (CATEGORIAS_NETS[t] && t !== 'todas' && t !== 'comunicacion' && t !== 'data') return t;
  }

  // Redes con categoría 'custom'
  if (pad?.categoria === 'custom') return 'custom';

  return 'generico';
};

export const obtenerCategoriaInfo = (tipoONet, pad = null) => {
  const val = String(tipoONet || pad?.netName || pad?.tipo || '').trim().toUpperCase();
  if (!val) return { id: 'generico', label: '🟡 Pin Genérico (Sin Asignar)', color: '#eab308', bgPill: '#854d0e' };
  if (val === 'GND' || val.endsWith('_GND')) return { id: 'tierra', label: '🛡️ Tierra (GND)', color: '#4b5563', bgPill: '#374151' };
  if (val === 'NC') return { id: 'tierra', label: '⚪ No Conectado (NC)', color: '#1e3a8a', bgPill: '#1e3a8a' };

  const catId = deducirCategoriaDeNet(val, pad) || 'generico';
  if (catId === 'alimentacion') {
    return { id: 'alimentacion', label: '⚡ Alimentación (Voltajes / Power)', color: '#ef4444', bgPill: '#7f1d1d' };
  }
  if (catId === 'actuadores') {
    return { id: 'actuadores', label: '🔊 Salidas de Potencia / Actuador', color: '#f97316', bgPill: '#7c2d12' };
  }
  if (catId === 'sensado') {
    return { id: 'sensado', label: '🔬 Sensado (Térmico / ADC / Sensores)', color: '#06b6d4', bgPill: '#083344' };
  }
  if (catId === 'control') {
    return { id: 'control', label: '⚙️ Control y Sincronización', color: '#10b981', bgPill: '#065f46' };
  }
  if (catId === 'tierra') {
    return { id: 'tierra', label: '🛡️ Tierra (GND)', color: '#4b5563', bgPill: '#374151' };
  }
  if (catId === 'custom') {
    return { id: 'custom', label: '⭐ Red Personalizada', color: '#8b5cf6', bgPill: '#5b21b6' };
  }
  if (catId === 'comunicacion') {
    return { id: 'comunicacion', label: '📡 Comunicación (Buses / Protocolos)', color: '#6366f1', bgPill: '#3730a3' };
  }
  return { id: 'generico', label: '🟡 Pin Genérico (Sin Asignar)', color: '#eab308', bgPill: '#854d0e' };
};

const IMAGEN_PREDETERMINADA = '/pcb_motherboard_bg.png';

// Componentes de ejemplo
const COMPONENTES_DEFECTO = [
  {
    id: 'smd_1',
    nombre: 'C1401',
    tipo: 'Capacitor',
    x: 180, y: 120, w: 50, h: 90,
    pads: [
      { id: '1', netName: 'PP_VDD_MAIN', tipo: 'DATA', x_rel: 5, y_rel: 5, w: 40, h: 25, valorSanoDiodo: '0.450', valorSanoVoltio: '4.200', valorSanoUa: '120', valorSanoOhmio: '15000', valorActualDiodo: '---', valorActualVoltio: '---', valorActualUa: '---', valorActualOhmio: '---' },
      { id: '2', netName: 'GND', tipo: 'GND', x_rel: 5, y_rel: 60, w: 40, h: 25, valorSanoDiodo: '0.000', valorSanoVoltio: '0.000', valorSanoUa: '0', valorSanoOhmio: '0', valorActualDiodo: '0.000', valorActualVoltio: '0.000', valorActualUa: '0', valorActualOhmio: '0' }
    ]
  },
  {
    id: 'smd_2',
    nombre: 'R1402',
    tipo: 'Resistencia',
    x: 320, y: 150, w: 90, h: 50,
    pads: [
      { id: '1', netName: 'AP_TO_I2C_SDA', tipo: 'DATA', x_rel: 5, y_rel: 5, w: 25, h: 40, valorSanoDiodo: '0.520', valorSanoVoltio: '1.800', valorSanoUa: '80', valorSanoOhmio: '2200', valorActualDiodo: '---', valorActualVoltio: '---', valorActualUa: '---', valorActualOhmio: '---' },
      { id: '2', netName: 'PP1V8_S2', tipo: 'DATA', x_rel: 60, y_rel: 5, w: 25, h: 40, valorSanoDiodo: '0.522', valorSanoVoltio: '1.800', valorSanoUa: '82', valorSanoOhmio: '2200', valorActualDiodo: '---', valorActualVoltio: '---', valorActualUa: '---', valorActualOhmio: '---' }
    ]
  },
  {
    id: 'smd_3',
    nombre: 'D1403',
    tipo: 'Diodo',
    x: 480, y: 200, w: 60, h: 100,
    pads: [
      { id: '1', netName: 'VREG_L6A_0P6', tipo: 'DATA', x_rel: 5, y_rel: 5, w: 50, h: 30, valorSanoDiodo: '0.155', valorSanoVoltio: '0.600', valorSanoUa: '450', valorSanoOhmio: '45000', valorActualDiodo: '---', valorActualVoltio: '---', valorActualUa: '---', valorActualOhmio: '---' },
      { id: '2', netName: 'VREG_L6A_0P6_OUT', tipo: 'DATA', x_rel: 5, y_rel: 65, w: 50, h: 30, valorSanoDiodo: '0.155', valorSanoVoltio: '0.600', valorSanoUa: '450', valorSanoOhmio: '45000', valorActualDiodo: '---', valorActualVoltio: '---', valorActualUa: '---', valorActualOhmio: '---' }
    ]
  },
  {
    id: 'smd_4',
    nombre: 'L1404',
    tipo: 'Bobina',
    x: 620, y: 140, w: 80, h: 80,
    pads: [
      { id: '1', netName: 'PP_VDD_MAIN', tipo: 'DATA', x_rel: 8, y_rel: 8, w: 64, h: 28, valorSanoDiodo: '0.450', valorSanoVoltio: '4.200', valorSanoUa: '120', valorSanoOhmio: '0.5', valorActualDiodo: '---', valorActualVoltio: '---', valorActualUa: '---', valorActualOhmio: '---' },
      { id: '2', netName: 'PP_VDD_MAIN_SW', tipo: 'DATA', x_rel: 8, y_rel: 44, w: 64, h: 28, valorSanoDiodo: '0.450', valorSanoVoltio: '4.200', valorSanoUa: '120', valorSanoOhmio: '0.5', valorActualDiodo: '---', valorActualVoltio: '---', valorActualUa: '---', valorActualOhmio: '---' }
    ]
  }
];

// Compresión y optimización automática garantizada mediante Canvas y WebP
// Garantiza archivos ligeros (< 350KB) preservando resolución nítida para microelectrónica
const comprimirImagen = async (file, maxDim = 1920) => {
  try {
    const res = await optimizarYComprimirImagen(file, maxDim);
    return res.dataUrl;
  } catch (e) {
    console.warn('Fallback al leer imagen:', e);
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });
  }
};

export const SECTORES_PRESET = [
  'Placa Completa',
  'Backlight / Pantalla LCD',
  'Área Carga / PMIC',
  'Área CPU / Memoria UFS',
  'Área Conectores FPC',
  'Área RF / Transceiver',
  'Área Audio / Códec',
  'Área Cámaras / Sensores',
  'Wi-Fi & Bluetooth'
];

export default function VisorMapeoPCB({
  lecturaEnVivo = '----',
  unidadLectura = '---',
  escala = 'diodo', // 'diodo' | 'voltio' | 'ua' | 'ohmio'
  onCambiarEscala = null,            // callback cuando el usuario cambia la escala en el visor
  onGuardar,
  cambiosPendientes = false,
  guardando = false,
  ultimaSincronizacion = null,
  sectoresIniciales = null,          // mapa de sectores guardados en el modelo ({ [nombreSector]: { imagenCaraA, imagenCaraB, componentes } })
  componentesIniciales = null,       // lista previa de componentes (persistencia)
  imagenPlacaInicial = null,          // URL foto de placa Cara A (persistencia)
  imagenPlacaCaraBInicial = null,     // URL foto de placa Cara B (persistencia)
  sectorInicial = 'Placa Completa',  // Sector o área de la placa
  imagenEsquemaInicial = null,        // URL diagrama esquemático (persistencia)
  onCambios = null,                  // callback ({ componentes, imagenPlacaCaraA, imagenPlacaCaraB, imagenEsquema, sector, sectores })
  fullscreen = false,                // modo pantalla completa
  onCerrar = null,                   // botón de cierre en modo fullscreen
  tiposCustom = [],                  // lista global de tipos de línea personalizados
  setTiposCustom = null,             // setter de tipos de línea personalizados
  nombreModelo = '',                 // nombre del modelo activo (ej: Samsung Galaxy S22)
  modeloId = null,                   // ID único del modelo (para evitar saltos de selección al escribir)
  puedeEditar = true,                // control de permisos RBAC (solo super_admin y editor pueden alterar mapa)
  modoInicial = 'vista',             // 'vista' | 'diagnostico' | 'mapeo'
  fpcs = [],                         // Lista de conectores FPC del modelo activo
  fpcBateria = null,                 // Conector FPC Batería del modelo activo
  usbConectado = false,              // estado WebHID del multímetro UNI-T UT61E+
  onConectarUsb = null,              // callback conectarMultimetroUSB()
  onDesconectarUsb = null            // callback desconectarMultimetroUSB()
}) {
  // --- Organización de Placa: Cara A (Superior) / Cara B (Inferior) & Sectores Mapeados ---
  const [caraPlaca, setCaraPlaca] = useState('A'); // 'A' | 'B'
  const [sectorPlaca, setSectorPlaca] = useState(sectorInicial || 'Placa Completa');
  const [bannerGuiaCerrado, setBannerGuiaCerrado] = useState(false);
  const [bannerReasignarCerrado, setBannerReasignarCerrado] = useState(false);
  const [modalExploradorSectores, setModalExploradorSectores] = useState(false);
  const [modalReasignarSector, setModalReasignarSector] = useState(false);
  const [sectorModalOrigen, setSectorModalOrigen] = useState(null);
  const [sectorDestinoInput, setSectorDestinoInput] = useState('');
  const [nuevoSectorInput, setNuevoSectorInput] = useState('');

  // --- Modo de Operación: Solo Ver ('vista') | Diagnóstico ('diagnostico') | Estudio ('mapeo') ---
  const resolverModoSeguro = useCallback((modoProp, editable) => {
    if (modoProp === 'mapeo' && !editable) return 'vista';
    if (modoProp === 'vista' || modoProp === 'diagnostico' || modoProp === 'mapeo') return modoProp;
    return editable ? 'mapeo' : 'vista';
  }, []);

  const [modoOperacion, setModoOperacion] = useState(() => resolverModoSeguro(modoInicial, puedeEditar));
  const esModoVista = modoOperacion === 'vista';
  const esModoDiagnostico = modoOperacion === 'diagnostico';
  const puedeEditarMapa = puedeEditar && modoOperacion === 'mapeo';

  const cambiarModoOperacion = useCallback((nuevoModo) => {
    const modoSeguro = resolverModoSeguro(nuevoModo, puedeEditar);
    setModoOperacion(modoSeguro);
    setAvisoHudInline(null);
    if (modoSeguro === 'vista') {
      setSidebarAbierto(false);
      setDrawerFpcAbierto(false);
      setModoMedicionGuiada(false);
      setPinFpcActivoParaVincular(null);
      setTool('select');
      setDrawingStep(0);
      setMatrizActiva(false);
      setPopoverCapasAbierto(false);
      setPopoverMatrizAbierto(false);
    } else if (modoSeguro === 'diagnostico') {
      setSidebarAbierto(true);
      setDrawerFpcAbierto(false);
      setPinFpcActivoParaVincular(null);
      setTool('select');
      setDrawingStep(0);
      setMatrizActiva(false);
      setPopoverMatrizAbierto(false);
    } else if (modoSeguro === 'mapeo') {
      setSidebarAbierto(true);
    }
  }, [puedeEditar, resolverModoSeguro]);

  useEffect(() => {
    if (!puedeEditar && modoOperacion === 'mapeo') {
      cambiarModoOperacion('vista');
    }
  }, [puedeEditar, modoOperacion, cambiarModoOperacion]);

  useEffect(() => {
    cambiarModoOperacion(modoInicial);
  }, [modoInicial, cambiarModoOperacion]);

  // --- Hilos Visuales estilo Borneo (Ratsnest 0-bytes), Dibujo Continuo y Peine FPC ---
  const [modoHilos, setModoHilos] = useState('activo'); // 'activo' | 'todos' | 'off'
  const [dibujoContinuo, setDibujoContinuo] = useState(true);
  const [peineFpcPines, setPeineFpcPines] = useState(20);
  const [peineFpcFilas, setPeineFpcFilas] = useState(2);
  const [popoverCapasAbierto, setPopoverCapasAbierto] = useState(false);
  const [popoverMatrizAbierto, setPopoverMatrizAbierto] = useState(false);

  // --- Estados para Propagación de Redes y Medición Manual ---
  const [propagarRedSano, setPropagarRedSano] = useState(true);
  const [propagarRedActual, setPropagarRedActual] = useState(false);
  const [inputMedicionLocal, setInputMedicionLocal] = useState('');
  const valorInicialMedicionActualRef = useRef('');
  const valorInicialSanoRef = useRef('');
  const snapshotTomadoSanoRef = useRef(false);

  // --- Estados para Medición Guiada Robusta ---
  const [modoMedicionGuiada, setModoMedicionGuiada] = useState(false);
  const [soloPadsPendientes, setSoloPadsPendientes] = useState(true);
  const [avisoHudInline, setAvisoHudInline] = useState(null);

  // --- Estados para Bandeja Visual de Pines FPC ---
  const [drawerFpcAbierto, setDrawerFpcAbierto] = useState(false);
  const [fpcSeleccionadoId, setFpcSeleccionadoId] = useState(null);
  const [destinoTransferenciaFpc, setDestinoTransferenciaFpc] = useState('valorSano'); // 'valorSano' | 'valorActual' | 'ambos'
  const [pinFpcActivoParaVincular, setPinFpcActivoParaVincular] = useState(null);
  const [hoveredPinFpc, setHoveredPinFpc] = useState(null);

  // Unificar conectores FPC generales y FPC de batería en una sola lista homogénea
  const conectoresFpc = useMemo(() => {
    return normalizarConectoresFpc(fpcs, fpcBateria);
  }, [fpcs, fpcBateria]);

  // Sincronizar FPC seleccionado por defecto cuando cambian los conectores
  useEffect(() => {
    if (conectoresFpc && conectoresFpc.length > 0) {
      if (!fpcSeleccionadoId || !conectoresFpc.some(c => String(c.id) === String(fpcSeleccionadoId))) {
        setFpcSeleccionadoId(conectoresFpc[0].id);
      }
    } else {
      setFpcSeleccionadoId(null);
    }
  }, [conectoresFpc, fpcSeleccionadoId]);

  // Diccionario multizona de sectores del modelo: { [nombreSector]: { imagenCaraA, imagenCaraB, imagenEsquema, componentes } }
  const [sectores, setSectores] = useState(() => {
    if (sectoresIniciales && typeof sectoresIniciales === 'object' && Object.keys(sectoresIniciales).length > 0) {
      return sectoresIniciales;
    }
    const secInit = sectorInicial || 'Placa Completa';
    return {
      [secInit]: {
        nombre: secInit,
        imagenCaraA: imagenPlacaInicial || '',
        imagenCaraB: imagenPlacaCaraBInicial || '',
        imagenEsquema: imagenEsquemaInicial || '',
        componentes: Array.isArray(componentesIniciales) ? componentesIniciales : []
      }
    };
  });

  // --- Estados locales de componentes del Boardview ---
  const [componentes, setComponentes] = useState(() => {
    const secInit = sectorInicial || 'Placa Completa';
    if (sectoresIniciales && sectoresIniciales[secInit]?.componentes) {
      return sectoresIniciales[secInit].componentes;
    }
    if (Array.isArray(componentesIniciales)) return componentesIniciales;
    return [];
  });

  const [activeScale, setActiveScale] = useState(escala);
  const [selectedCompId, setSelectedCompId] = useState(() => {
    const secInit = sectorInicial || 'Placa Completa';
    const comps = (sectoresIniciales && sectoresIniciales[secInit]?.componentes) || componentesIniciales;
    return Array.isArray(comps) && comps.length > 0 ? comps[0]?.id : null;
  });
  const [selectedPadId, setSelectedPadId] = useState('1'); // '1' | '2'
  const [sidebarAbierto, setSidebarAbierto] = useState(true);
  const [mostrarTodasEscalas, setMostrarTodasEscalas] = useState(false);

  // --- Capas de Imágenes de Fondo (Placa Cara A, Placa Cara B + Esquemático) ---
  const [capaActiva, setCapaActiva] = useState('placa'); // 'placa' | 'esquema'
  const [imgPlacaCaraAUrl, setImgPlacaCaraAUrl] = useState(() => {
    const secInit = sectorInicial || 'Placa Completa';
    if (sectoresIniciales && sectoresIniciales[secInit]?.imagenCaraA) {
      return sectoresIniciales[secInit].imagenCaraA;
    }
    return imagenPlacaInicial || IMAGEN_PREDETERMINADA;
  });
  const [imgPlacaCaraBUrl, setImgPlacaCaraBUrl] = useState(() => {
    const secInit = sectorInicial || 'Placa Completa';
    if (sectoresIniciales && sectoresIniciales[secInit]?.imagenCaraB) {
      return sectoresIniciales[secInit].imagenCaraB;
    }
    return imagenPlacaCaraBInicial || '';
  });
  const [imgEsquemaUrl, setImgEsquemaUrl] = useState(() => {
    const secInit = sectorInicial || 'Placa Completa';
    if (sectoresIniciales && sectoresIniciales[secInit]?.imagenEsquema) {
      return sectoresIniciales[secInit].imagenEsquema;
    }
    return imagenEsquemaInicial || '';
  });
  const [showPlaca, setShowPlaca] = useState(true);
  const [showEsquema, setShowEsquema] = useState(false);
  const [placaOpacity, setPlacaOpacity] = useState(0.85);
  const [esquemaOpacity, setEsquemaOpacity] = useState(0.70);
  const [placaSize, setPlacaSize] = useState({ w: 1024, h: 1024 });
  const [esquemaSize, setEsquemaSize] = useState({ w: 1024, h: 1024 });
  const [comprimiendoImagen, setComprimiendoImagen] = useState(false);
  const [eliminandoImagen, setEliminandoImagen] = useState(false);
  const [modalUrlConfig, setModalUrlConfig] = useState({ abierto: false, tipo: 'placa', urlInput: '' });

  // Imagen activa según la cara seleccionada
  const activeImgPlacaUrl = caraPlaca === 'A'
    ? (imgPlacaCaraAUrl || IMAGEN_PREDETERMINADA)
    : (imgPlacaCaraBUrl || IMAGEN_PREDETERMINADA);

  // Componentes filtrados para la cara actual
  const componentesVisibles = useMemo(() => {
    return componentes.filter(c => (c.cara || 'A') === caraPlaca);
  }, [componentes, caraPlaca]);

  // --- Gestor Dinámico de Net Names (Nombres de Línea) con LocalStorage ---
  const [netNamesCustom, setNetNamesCustom] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('net_names_personalizados');
      if (saved) {
        try { return JSON.parse(saved); } catch (e) { }
      }
    }
    return NET_NAMES_BASE;
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('net_names_personalizados', JSON.stringify(netNamesCustom));
    }
  }, [netNamesCustom]);

  const [nuevoNetInput, setNuevoNetInput] = useState('');
  const [mostrarGestorNets, setMostrarGestorNets] = useState(false);
  const [categoriaNetFiltro, setCategoriaNetFiltro] = useState('todas');

  // --- Sistema de AutoHold Inteligente ---
  const [autoHoldActivo, setAutoHoldActivo] = useState(false);
  const autoHoldValueRef = useRef(null);
  const autoHoldStartTimeRef = useRef(0);
  const autoHoldTriggeredRef = useRef(false);

  // Sincronizar escala si cambia externamente
  useEffect(() => {
    setActiveScale(escala);
  }, [escala]);

  // Sincronizar componentes ÚNICAMENTE cuando cambia el modelo/placa activa (o en montaje inicial)
  // para evitar saltos bruscos de foco al otro componente mientras el técnico escribe
  const ultimoModeloIdentificadorRef = useRef(null);

  useEffect(() => {
    const idActual = modeloId || nombreModelo || 'modelo_activo';
    if (idActual !== ultimoModeloIdentificadorRef.current) {
      ultimoModeloIdentificadorRef.current = idActual;
      if (Array.isArray(componentesIniciales)) {
        setComponentes(componentesIniciales);
        setSelectedCompId(prevId => {
          if (prevId && componentesIniciales.some(c => c.id === prevId)) return prevId;
          return componentesIniciales[0]?.id || null;
        });
        setSelectedPadId('1');
      } else {
        setComponentes([]);
        setSelectedCompId(null);
      }
    }
  }, [modeloId, nombreModelo, componentesIniciales]);

  useEffect(() => {
    if (imagenPlacaInicial) setImgPlacaCaraAUrl(imagenPlacaInicial);
  }, [imagenPlacaInicial]);

  useEffect(() => {
    if (imagenPlacaCaraBInicial) setImgPlacaCaraBUrl(imagenPlacaCaraBInicial);
  }, [imagenPlacaCaraBInicial]);

  useEffect(() => {
    if (sectorInicial) setSectorPlaca(sectorInicial);
  }, [sectorInicial]);

  useEffect(() => {
    if (imagenEsquemaInicial) setImgEsquemaUrl(imagenEsquemaInicial);
  }, [imagenEsquemaInicial]);

  useEffect(() => {
    if (sectoresIniciales && typeof sectoresIniciales === 'object' && Object.keys(sectoresIniciales).length > 0) {
      setSectores(sectoresIniciales);
      if (sectorInicial && sectoresIniciales[sectorInicial]) {
        setSectorPlaca(sectorInicial);
        const secData = sectoresIniciales[sectorInicial];
        if (secData.componentes) setComponentes(secData.componentes);
        if (secData.imagenCaraA) setImgPlacaCaraAUrl(secData.imagenCaraA);
        if (secData.imagenCaraB) setImgPlacaCaraBUrl(secData.imagenCaraB);
      }
    }
  }, [sectoresIniciales]);

  // Configuración de visualización de vectores (por defecto limpio sin cajas que estorben)
  const [showHitbox, setShowHitbox] = useState(false);
  const [showComponentNames, setShowComponentNames] = useState(true);

  // Herramientas: 'select' | 'pan' | 'drawSMD'
  const [tool, setTool] = useState('select');
  const [tipoDrawing, setTipoDrawing] = useState('Capacitor');

  // Navegación (Zoom & Pan)
  const [zoom, setZoom] = useState(1);
  const [posicion, setPosicion] = useState({ x: 0, y: 0 });
  const zoomRef = useRef(zoom);
  const posicionRef = useRef(posicion);
  const placaSizeRef = useRef(placaSize);
  const esquemaSizeRef = useRef(esquemaSize);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const fileInputPlacaRef = useRef(null);
  const fileInputEsquemaRef = useRef(null);

  // Lógica de dibujo (Pad Espejo + Bloqueo Ortogonal)
  const [drawingStep, setDrawingStep] = useState(0);
  const [pad1Temp, setPad1Temp] = useState(null);
  const [pad2Temp, setPad2Temp] = useState(null);
  const [startPoint, setStartPoint] = useState({ x: 0, y: 0 });
  const [isShiftDown, setIsShiftDown] = useState(false);

  // Lógica de Arrastre de Componente en Modo Selección
  const [isDraggingComp, setIsDraggingComp] = useState(false);
  const [dragCompId, setDragCompId] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Lógica de matriz de clonación
  const [matrizActiva, setMatrizActiva] = useState(false);
  const [matrizRows, setMatrizRows] = useState(1);
  const [matrizCols, setMatrizCols] = useState(5);
  const [isMatrixDragging, setIsMatrixDragging] = useState(false);
  const [matrixStartPos, setMatrixStartPos] = useState({ x: 0, y: 0 });
  const [matrixClonesPreview, setMatrixClonesPreview] = useState([]);

  // Lógica de Redimensionamiento interactivo de Componentes / Matrices (con soporte de Ctrl)
  const [isResizingComp, setIsResizingComp] = useState(false);
  const [resizeCompId, setResizeCompId] = useState(null);
  const [resizeStartCoords, setResizeStartCoords] = useState({ x: 0, y: 0 });
  const [resizeInitialComp, setResizeInitialComp] = useState(null);

  // Ancho dinámico del Sidebar (390px por defecto, ampliable a 450px)
  const [sidebarAncho, setSidebarAncho] = useState(390);

  // Búsqueda rápida de componentes y líneas
  const [busqueda, setBusqueda] = useState('');
  const [mostrarResultadosBusqueda, setMostrarResultadosBusqueda] = useState(false);

  // Tooltips en hover
  const [hoveredComp, setHoveredComp] = useState(null);
  const [hoveredCoords, setHoveredCoords] = useState({ x: 0, y: 0 });

  // Referencias al SVG y contenedor
  const svgRef = useRef(null);
  const svgContainerRef = useRef(null);

  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  useEffect(() => { posicionRef.current = posicion; }, [posicion]);
  useEffect(() => { placaSizeRef.current = placaSize; }, [placaSize]);
  useEffect(() => { esquemaSizeRef.current = esquemaSize; }, [esquemaSize]);

  // Historial de cambios para Deshacer (Ctrl + Z) y Rehacer (Ctrl + Y)
  const [historialComps, setHistorialComps] = useState([]);
  const [futuroComps, setFuturoComps] = useState([]);
  const [estadoCargaImagen, setEstadoCargaImagen] = useState(null);

  const guardarSnapshotHistorial = useCallback(() => {
    setHistorialComps(prev => [...prev.slice(-30), componentes]);
    setFuturoComps([]);
  }, [componentes]);

  const deshacer = useCallback(() => {
    if (historialComps.length === 0) return;
    const estadoPrevio = historialComps[historialComps.length - 1];
    setHistorialComps(prev => prev.slice(0, prev.length - 1));
    setFuturoComps(prev => [componentes, ...prev]);
    setComponentes(estadoPrevio);
  }, [historialComps, componentes]);

  const rehacer = useCallback(() => {
    if (futuroComps.length === 0) return;
    const estadoSiguiente = futuroComps[0];
    setFuturoComps(prev => prev.slice(1));
    setHistorialComps(prev => [...prev, componentes]);
    setComponentes(estadoSiguiente);
  }, [futuroComps, componentes]);

  // Limpiar mensaje flotante de estado de imagen después de 5 segundos
  useEffect(() => {
    if (estadoCargaImagen) {
      const timer = setTimeout(() => setEstadoCargaImagen(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [estadoCargaImagen]);

  const avanzarRef = useRef(null);
  const retrocederRef = useRef(null);
  const pinFpcActivoParaVincularRef = useRef(pinFpcActivoParaVincular);
  useEffect(() => { pinFpcActivoParaVincularRef.current = pinFpcActivoParaVincular; }, [pinFpcActivoParaVincular]);
  const modoMedicionGuiadaRef = useRef(modoMedicionGuiada);
  useEffect(() => { modoMedicionGuiadaRef.current = modoMedicionGuiada; }, [modoMedicionGuiada]);
  const drawerFpcAbiertoRef = useRef(drawerFpcAbierto);
  useEffect(() => { drawerFpcAbiertoRef.current = drawerFpcAbierto; }, [drawerFpcAbierto]);

  // Listener para tecla Shift / Ctrl, atajos de teclado y Ctrl + Z / Y
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Shift' || e.key === 'Control') {
        setIsShiftDown(true);
      }
      // Ctrl + Z: Deshacer
      if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) {
        if (document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
          e.preventDefault();
          deshacer();
        }
      }
      // Ctrl + Y o Ctrl + Shift + Z: Rehacer
      if ((e.ctrlKey || e.metaKey) && (((e.key === 'z' || e.key === 'Z') && e.shiftKey) || e.key === 'y' || e.key === 'Y')) {
        if (document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
          e.preventDefault();
          rehacer();
        }
      }
      if ((e.key === 'r' || e.key === 'R') && selectedCompId && document.activeElement.tagName !== 'INPUT') {
        rotarComponente(selectedCompId);
      }
      // Navegación de pads con flechas izquierda / derecha
      if (document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA' && document.activeElement.tagName !== 'SELECT') {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          if (retrocederRef.current) retrocederRef.current();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          if (avanzarRef.current) avanzarRef.current();
        }
      }
      // ESC: Cancela modo estampado, medición guiada, bandeja FPC o dibujo
      if (e.key === 'Escape') {
        if (pinFpcActivoParaVincularRef.current) {
          setPinFpcActivoParaVincular(null);
        } else if (modoMedicionGuiadaRef.current) {
          setModoMedicionGuiada(false);
          setAvisoHudInline(null);
        } else if (drawerFpcAbiertoRef.current) {
          setDrawerFpcAbierto(false);
        } else {
          setDrawingStep(0);
          setPad1Temp(null);
          setPad2Temp(null);
          setTool('select');
        }
      }
    };
    const handleKeyUp = (e) => {
      if (e.key === 'Shift' || e.key === 'Control') {
        setIsShiftDown(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [selectedCompId, deshacer, rehacer]);

  // Clave de respaldo local para mediciones de diagnóstico (placa bajo prueba) sin ensuciar Firestore
  const storageDiagKey = useMemo(() => {
    const idBase = String(modeloId || nombreModelo || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
    const secBase = String(sectorPlaca || 'Placa_Completa').replace(/[^a-zA-Z0-9_-]/g, '_');
    return `boardview_diag_${idBase}_${secBase}`;
  }, [modeloId, nombreModelo, sectorPlaca]);

  // Restaurar mediciones de diagnóstico locales al entrar en Modo Diagnóstico o cambiar sector
  const diagHidratadoKeyRef = useRef(null);
  useEffect(() => {
    if (typeof window === 'undefined' || modoOperacion !== 'diagnostico') return;
    if (diagHidratadoKeyRef.current === storageDiagKey) return;
    diagHidratadoKeyRef.current = storageDiagKey;
    try {
      const saved = localStorage.getItem(storageDiagKey);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (!parsed || !parsed.valores) return;
      setComponentes(prev => prev.map(comp => {
        if (!comp || !Array.isArray(comp.pads)) return comp;
        let cambiado = false;
        const nuevosPads = comp.pads.map(p => {
          const vGuard = parsed.valores[`${comp.id}__${p.id}`];
          if (!vGuard) return p;
          cambiado = true;
          return {
            ...p,
            ...(vGuard.valorActualDiodo ? { valorActualDiodo: vGuard.valorActualDiodo } : {}),
            ...(vGuard.valorActualVoltio ? { valorActualVoltio: vGuard.valorActualVoltio } : {}),
            ...(vGuard.valorActualUa ? { valorActualUa: vGuard.valorActualUa } : {}),
            ...(vGuard.valorActualOhmio ? { valorActualOhmio: vGuard.valorActualOhmio } : {})
          };
        });
        return cambiado ? { ...comp, pads: nuevosPads } : comp;
      }));
    } catch (e) {}
  }, [modoOperacion, storageDiagKey]);

  // Guardar mediciones de diagnóstico en localStorage (0 escrituras en Firestore)
  useEffect(() => {
    if (typeof window === 'undefined' || modoOperacion !== 'diagnostico') return;
    const t = setTimeout(() => {
      try {
        const mapa = {};
        let count = 0;
        componentes.forEach(comp => {
          if (!comp || !Array.isArray(comp.pads)) return;
          comp.pads.forEach(p => {
            if (!p || p.tipo === 'GND' || p.netName === 'GND') return;
            const entry = {};
            if (p.valorActualDiodo && p.valorActualDiodo !== '---') entry.valorActualDiodo = p.valorActualDiodo;
            if (p.valorActualVoltio && p.valorActualVoltio !== '---') entry.valorActualVoltio = p.valorActualVoltio;
            if (p.valorActualUa && p.valorActualUa !== '---') entry.valorActualUa = p.valorActualUa;
            if (p.valorActualOhmio && p.valorActualOhmio !== '---') entry.valorActualOhmio = p.valorActualOhmio;
            if (Object.keys(entry).length > 0) {
              mapa[`${comp.id}__${p.id}`] = entry;
              count++;
            }
          });
        });
        if (count > 0) {
          localStorage.setItem(storageDiagKey, JSON.stringify({ valores: mapa, timestamp: Date.now() }));
        } else {
          localStorage.removeItem(storageDiagKey);
        }
      } catch (e) {}
    }, 350);
    return () => clearTimeout(t);
  }, [componentes, modoOperacion, storageDiagKey]);

  // Limpiar todas las mediciones de prueba (valorActual*) del sector actual
  const limpiarMedicionesPrueba = useCallback(() => {
    guardarSnapshotHistorial();
    setComponentes(prev => prev.map(comp => {
      if (!comp || !Array.isArray(comp.pads)) return comp;
      return {
        ...comp,
        pads: comp.pads.map(p => {
          const esGnd = p.tipo === 'GND' || (typeof p.netName === 'string' && p.netName.trim().toUpperCase() === 'GND');
          return {
            ...p,
            valorActualDiodo: esGnd ? '0.000' : '---',
            valorActualVoltio: esGnd ? '0.000' : '---',
            valorActualUa: esGnd ? '0' : '---',
            valorActualOhmio: esGnd ? '0' : '---'
          };
        })
      };
    }));
    try {
      if (typeof window !== 'undefined') localStorage.removeItem(storageDiagKey);
    } catch (e) {}
    setAvisoHudInline({
      tipo: 'exito',
      texto: '🧹 Mediciones de prueba limpiadas. Listo para una nueva placa.'
    });
  }, [guardarSnapshotHistorial, storageDiagKey]);

  // Promover mediciones tomadas en prueba a Valor Sano (Plantilla Placa Buena) en la escala activa
  const promoverMedicionesAPlacaBuena = useCallback(() => {
    if (!puedeEditar) return;
    const propS = getPropSano(activeScale);
    const propA = getPropActual(activeScale);
    let transferidos = 0;

    guardarSnapshotHistorial();
    setComponentes(prev => prev.map(comp => {
      if (!comp || !Array.isArray(comp.pads)) return comp;
      return {
        ...comp,
        pads: comp.pads.map(p => {
          const esGnd = p.tipo === 'GND' || (typeof p.netName === 'string' && p.netName.trim().toUpperCase() === 'GND');
          const vAct = p[propA];
          if (!esGnd && vAct && vAct !== '---') {
            transferidos++;
            return {
              ...p,
              [propS]: vAct,
              [propA]: '---'
            };
          }
          return p;
        })
      };
    }));
    try {
      if (typeof window !== 'undefined') localStorage.removeItem(storageDiagKey);
    } catch (e) {}
    setModoOperacion('mapeo');
    setAvisoHudInline({
      tipo: 'exito',
      texto: transferidos > 0
        ? `✅ ${transferidos} valores promovidos a Placa Buena (${activeScale.toUpperCase()}). Recuerda pulsar "Guardar Boardview".`
        : `ℹ️ No había mediciones actuales en ${activeScale.toUpperCase()} para transferir.`
    });
  }, [puedeEditar, activeScale, guardarSnapshotHistorial, storageDiagKey]);

  // Auto-persistencia de componentes e imágenes hacia el modelo (solo en Modo Mapeo / Placa Buena)
  const onCambiosRef = useRef(onCambios);
  useEffect(() => { onCambiosRef.current = onCambios; }, [onCambios]);
  useEffect(() => {
    if (!onCambiosRef.current || modoOperacion !== 'mapeo') return;
    const t = setTimeout(() => {
      const sectoresActualizados = {
        ...sectores,
        [sectorPlaca]: {
          nombre: sectorPlaca,
          imagenCaraA: imgPlacaCaraAUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraAUrl,
          imagenCaraB: imgPlacaCaraBUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraBUrl,
          imagenEsquema: imgEsquemaUrl,
          componentes: componentes
        }
      };
      onCambiosRef.current({
        componentes,
        imagenPlacaCaraA: imgPlacaCaraAUrl,
        imagenPlacaCaraB: imgPlacaCaraBUrl,
        imagenEsquema: imgEsquemaUrl,
        sector: sectorPlaca,
        sectores: sectoresActualizados
      });
    }, 400);
    return () => clearTimeout(t);
  }, [componentes, imgPlacaCaraAUrl, imgPlacaCaraBUrl, imgEsquemaUrl, sectorPlaca, sectores, modoOperacion]);

  // Sonido Beep Sintetizado de Confirmación (Web Audio API)
  const playBeep = useCallback(() => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch (e) { }
  }, []);

  // Fit to view
  const fitToView = useCallback(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const cw = rect.width || 800;
    const ch = rect.height || 600;
    const pad = 50;

    const baseW = capaActiva === 'esquema' ? (esquemaSizeRef.current.w || 1024) : (placaSizeRef.current.w || 1024);
    const baseH = capaActiva === 'esquema' ? (esquemaSizeRef.current.h || 1024) : (placaSizeRef.current.h || 1024);

    const scale = Math.min((cw - pad) / baseW, (ch - pad) / baseH);
    const z = Math.max(0.15, Math.min(4, scale));
    setZoom(z);
    setPosicion({ x: (cw - baseW * z) / 2, y: (ch - baseH * z) / 2 });
  }, [capaActiva]);

  // Cargar dimensiones de imagen Placa (según Cara A o Cara B activa)
  useEffect(() => {
    if (!activeImgPlacaUrl) return;
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width || 1024;
      const h = img.naturalHeight || img.height || 1024;
      setPlacaSize({ w, h });
      if (capaActiva === 'placa') requestAnimationFrame(() => fitToView());
    };
    img.onerror = () => setPlacaSize({ w: 1024, h: 1024 });
    img.src = activeImgPlacaUrl;
  }, [activeImgPlacaUrl, fitToView, capaActiva]);

  // Cargar dimensiones de imagen Esquemático
  useEffect(() => {
    if (!imgEsquemaUrl) return;
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width || 1024;
      const h = img.naturalHeight || img.height || 1024;
      setEsquemaSize({ w, h });
      if (capaActiva === 'esquema') requestAnimationFrame(() => fitToView());
    };
    img.onerror = () => setEsquemaSize({ w: 1024, h: 1024 });
    img.src = imgEsquemaUrl;
  }, [imgEsquemaUrl, fitToView, capaActiva]);

  // Zoom al cursor
  useEffect(() => {
    const handleWheel = (e) => {
      if (!e.target.closest('#svg-boardview')) return;
      e.preventDefault();
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const oldZoom = zoomRef.current;
      const factor = Math.exp(-e.deltaY * 0.0015);
      const newZoom = Math.max(0.15, Math.min(10, oldZoom * factor));

      const pX = (mouseX - posicionRef.current.x) / oldZoom;
      const pY = (mouseY - posicionRef.current.y) / oldZoom;

      setZoom(newZoom);
      setPosicion({ x: mouseX - pX * newZoom, y: mouseY - pY * newZoom });
    };

    const container = svgContainerRef.current;
    if (container) {
      container.addEventListener('wheel', handleWheel, { passive: false });
    }
    return () => {
      if (container) container.removeEventListener('wheel', handleWheel);
    };
  }, []);

  const zoomCentro = (factor) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const mouseX = rect.width / 2;
    const mouseY = rect.height / 2;
    const oldZoom = zoomRef.current;
    const newZoom = Math.max(0.15, Math.min(10, oldZoom * factor));
    const pX = (mouseX - posicionRef.current.x) / oldZoom;
    const pY = (mouseY - posicionRef.current.y) / oldZoom;
    setZoom(newZoom);
    setPosicion({ x: mouseX - pX * newZoom, y: mouseY - pY * newZoom });
  };

  // Subida y compresión automática de imágenes optimizadas con Canvas y Firebase Storage
  const manejarArchivoImagenPlaca = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      setComprimiendoImagen(true);
      const kbOriginal = Math.round(file.size / 1024);
      const { blob, dataUrl, width, height, sizeKB } = await optimizarYComprimirImagen(file, 1920, 380 * 1024);

      const modeloKey = (nombreModelo || 'modelo_general').toLowerCase().replace(/[^a-z0-9_]/g, '_');
      const sectorKey = (sectorPlaca || 'placa_completa').toLowerCase().replace(/[^a-z0-9_]/g, '_');
      const rutaStorage = `boardview/${modeloKey}/${sectorKey}_cara_${caraPlaca}_${Date.now()}.webp`;

      let finalUrl = '';
      try {
        finalUrl = await subirImagenStorage(blob, rutaStorage);
        // Si la imagen previa en esta cara era de Firebase Storage, la eliminamos para no acumular basura
        const urlAnterior = caraPlaca === 'A' ? imgPlacaCaraAUrl : imgPlacaCaraBUrl;
        if (esUrlFirebaseStorage(urlAnterior)) {
          eliminarImagenStorage(urlAnterior).catch(() => { });
        }
        setEstadoCargaImagen({
          tipo: 'éxito',
          mensaje: `☁️ Foto Cara ${caraPlaca} subida a Storage: ${sizeKB} KB (original ${kbOriginal} KB, ${width}x${height}px).`
        });
      } catch (errStorage) {
        console.warn('Subida a Storage no disponible, usando fallback optimizado:', errStorage);
        finalUrl = dataUrl;
        setEstadoCargaImagen({
          tipo: 'aviso',
          mensaje: `📸 Foto Cara ${caraPlaca} optimizada: ${sizeKB} KB (original ${kbOriginal} KB, ${width}x${height}px). Lista para guardar.`
        });
      }

      if (caraPlaca === 'A') {
        setImgPlacaCaraAUrl(finalUrl);
      } else {
        setImgPlacaCaraBUrl(finalUrl);
      }
      setShowPlaca(true);
      setBannerGuiaCerrado(true);
    } catch (err) {
      console.error('Error al procesar imagen de placa:', err);
      setEstadoCargaImagen({
        tipo: 'error',
        mensaje: 'Error al procesar la imagen de la placa: ' + (err?.message || err)
      });
      alert('Error al procesar la imagen de la placa: ' + (err?.message || err));
    } finally {
      setComprimiendoImagen(false);
      e.target.value = '';
    }
  };

  const manejarArchivoImagenEsquema = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      setComprimiendoImagen(true);
      const kbOriginal = Math.round(file.size / 1024);
      const { blob, dataUrl, width, height, sizeKB } = await optimizarYComprimirImagen(file, 1920, 380 * 1024);

      const modeloKey = (nombreModelo || 'modelo_general').toLowerCase().replace(/[^a-z0-9_]/g, '_');
      const sectorKey = (sectorPlaca || 'placa_completa').toLowerCase().replace(/[^a-z0-9_]/g, '_');
      const rutaStorage = `boardview/${modeloKey}/${sectorKey}_esquema_${Date.now()}.webp`;

      let finalUrl = '';
      try {
        finalUrl = await subirImagenStorage(blob, rutaStorage);
        if (esUrlFirebaseStorage(imgEsquemaUrl)) {
          eliminarImagenStorage(imgEsquemaUrl).catch(() => { });
        }
        setEstadoCargaImagen({
          tipo: 'éxito',
          mensaje: `☁️ Esquema subido a Storage: ${sizeKB} KB (original ${kbOriginal} KB, ${width}x${height}px).`
        });
      } catch (errStorage) {
        console.warn('Subida de esquema a Storage no disponible, usando fallback:', errStorage);
        finalUrl = dataUrl;
        setEstadoCargaImagen({
          tipo: 'aviso',
          mensaje: `🗺️ Esquema optimizado: ${sizeKB} KB (original ${kbOriginal} KB, ${width}x${height}px). Listo para guardar.`
        });
      }

      setImgEsquemaUrl(finalUrl);
      setShowEsquema(true);
    } catch (err) {
      console.error('Error al procesar esquema:', err);
      setEstadoCargaImagen({
        tipo: 'error',
        mensaje: 'Error al procesar esquema: ' + (err?.message || err)
      });
      alert('Error al procesar el esquema: ' + (err?.message || err));
    } finally {
      setComprimiendoImagen(false);
      e.target.value = '';
    }
  };

  // Eliminación limpia de foto de placa (Cara A o Cara B)
  const eliminarFotoPlaca = async () => {
    const urlActual = caraPlaca === 'A' ? imgPlacaCaraAUrl : imgPlacaCaraBUrl;
    const esPredet = urlActual === IMAGEN_PREDETERMINADA;

    if (!urlActual || (caraPlaca === 'A' && esPredet)) {
      alert(`La Cara ${caraPlaca} ya está vacía o tiene la imagen base predeterminada.`);
      return;
    }

    const confirma = window.confirm(
      `¿Deseas eliminar la foto de Cara ${caraPlaca} para el sector "${sectorPlaca}"?\n` +
      `Se borrará el archivo de la nube y se limpiará la placa.`
    );
    if (!confirma) return;

    try {
      setEliminandoImagen(true);
      if (esUrlFirebaseStorage(urlActual)) {
        await eliminarImagenStorage(urlActual);
      }
      if (caraPlaca === 'A') {
        setImgPlacaCaraAUrl(IMAGEN_PREDETERMINADA);
      } else {
        setImgPlacaCaraBUrl('');
      }
    } catch (err) {
      console.error('Error al eliminar foto de placa:', err);
      alert('Error al eliminar la foto: ' + (err?.message || err));
    } finally {
      setEliminandoImagen(false);
    }
  };

  // Eliminación limpia de diagrama esquemático
  const eliminarFotoEsquema = async () => {
    if (!imgEsquemaUrl) {
      alert('No hay plano esquemático cargado en este sector para eliminar.');
      return;
    }

    const confirma = window.confirm(
      `¿Deseas eliminar el plano esquemático del sector "${sectorPlaca}"?\n` +
      `Se borrará el archivo de la nube.`
    );
    if (!confirma) return;

    try {
      setEliminandoImagen(true);
      if (esUrlFirebaseStorage(imgEsquemaUrl)) {
        await eliminarImagenStorage(imgEsquemaUrl);
      }
      setImgEsquemaUrl('');
    } catch (err) {
      console.error('Error al eliminar esquema:', err);
      alert('Error al eliminar el esquema: ' + (err?.message || err));
    } finally {
      setEliminandoImagen(false);
    }
  };

  const pedirUrlPlaca = () => {
    const current = caraPlaca === 'A' ? imgPlacaCaraAUrl : imgPlacaCaraBUrl;
    const actual = current === IMAGEN_PREDETERMINADA ? '' : current;
    setModalUrlConfig({ abierto: true, tipo: 'placa', urlInput: actual || '' });
  };

  const pedirUrlEsquema = () => {
    setModalUrlConfig({ abierto: true, tipo: 'esquema', urlInput: imgEsquemaUrl || '' });
  };

  const aplicarModalUrl = () => {
    const urlLimpia = modalUrlConfig.urlInput.trim();
    if (modalUrlConfig.tipo === 'placa') {
      const urlAnterior = caraPlaca === 'A' ? imgPlacaCaraAUrl : imgPlacaCaraBUrl;
      if (esUrlFirebaseStorage(urlAnterior) && urlAnterior !== urlLimpia) {
        eliminarImagenStorage(urlAnterior).catch(() => { });
      }
      if (caraPlaca === 'A') {
        setImgPlacaCaraAUrl(urlLimpia || IMAGEN_PREDETERMINADA);
      } else {
        setImgPlacaCaraBUrl(urlLimpia);
      }
      setShowPlaca(true);
      setBannerGuiaCerrado(true);
    } else {
      if (esUrlFirebaseStorage(imgEsquemaUrl) && imgEsquemaUrl !== urlLimpia) {
        eliminarImagenStorage(imgEsquemaUrl).catch(() => { });
      }
      setImgEsquemaUrl(urlLimpia);
      setShowEsquema(true);
    }
    setModalUrlConfig({ abierto: false, tipo: 'placa', urlInput: '' });
  };

  const getCanvasCoords = (e) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    const x = (clientX - posicionRef.current.x) / zoomRef.current;
    const y = (clientY - posicionRef.current.y) / zoomRef.current;
    return { x, y };
  };

  // Renombrar componente de forma autónoma y sincronizar automáticamente sus pines asociados (ej: L5000 ➔ L5000_P1 y L5000_P2)
  const renombrarComponente = (compId, nuevoNombre) => {
    setComponentes(prev => prev.map(comp => {
      if (comp.id !== compId) return comp;
      const oldNombre = comp.nombre;
      const nombreLimpio = nuevoNombre.trim();
      const nUpper = nombreLimpio.toUpperCase();

      // Detección inteligente del tipo por nomenclatura estándar de esquemáticos
      let tipoDetectado = comp.tipo;
      if (/^(L|FL|PL|LB)\d/i.test(nUpper) || /^BOBINA/i.test(nUpper)) {
        tipoDetectado = 'Bobina';
      } else if (/^(D|ZD|PD)\d/i.test(nUpper) || /^DIODO/i.test(nUpper)) {
        tipoDetectado = 'Diodo';
      } else if (/^(R|PR)\d/i.test(nUpper) || /^RESISTENCIA/i.test(nUpper)) {
        tipoDetectado = 'Resistencia';
      } else if (/^(C|PC)\d/i.test(nUpper) || /^CAP/i.test(nUpper)) {
        tipoDetectado = 'Capacitor';
      }

      const esSerie = tipoDetectado === 'Bobina' || tipoDetectado === 'Diodo' || tipoDetectado === 'Resistencia';

      const padsActualizados = comp.pads.map(pad => {
        // Si el componente es o pasa a ser Bobina, Diodo o Resistencia (En Serie)
        // y el Pin 2 estaba conectado a GND con 0.000, ¡LO LIBERAMOS A SERIE AUTOMÁTICAMENTE!
        if (esSerie && pad.id === '2' && (pad.tipo === 'GND' || pad.netName === 'GND')) {
          const sufijoPad = tipoDetectado === 'Diodo' ? 'K' : 'P2';
          return {
            ...pad,
            tipo: 'DATA',
            netName: nombreLimpio ? `${nombreLimpio}_${sufijoPad}` : 'P2',
            valorSanoDiodo: '---',
            valorActualDiodo: '---',
            valorSanoVoltio: '---',
            valorActualVoltio: '---',
            valorSanoUa: '---',
            valorActualUa: '---',
            valorSanoOhmio: '---',
            valorActualOhmio: '---'
          };
        }

        // Si el pin tenía el formato NombreAnterior_P1 o NombreAnterior_P2 o similar, o estaba sin nombre
        if (!pad.netName || pad.netName === `${oldNombre}_P${pad.id}` || pad.netName.startsWith(`${oldNombre}_`) || pad.netName === '---') {
          const sufijoPad = (tipoDetectado === 'Diodo')
            ? (pad.id === '1' ? 'A' : 'K')
            : `P${pad.id}`;
          return {
            ...pad,
            netName: nombreLimpio ? `${nombreLimpio}_${sufijoPad}` : pad.netName
          };
        }

        // Para componentes en serie con nombres temporales anteriores
        if (esSerie && pad.tipo !== 'GND' && pad.tipo !== 'NC') {
          if (pad.netName.includes('_P') || pad.netName.startsWith('L') || pad.netName.startsWith('C') || pad.netName.startsWith('D')) {
            const sufijoPad = (tipoDetectado === 'Diodo')
              ? (pad.id === '1' ? 'A' : 'K')
              : `P${pad.id}`;
            return {
              ...pad,
              netName: nombreLimpio ? `${nombreLimpio}_${sufijoPad}` : pad.netName
            };
          }
        }
        return pad;
      });

      return {
        ...comp,
        nombre: nuevoNombre,
        tipo: tipoDetectado,
        pads: padsActualizados
      };
    }));
  };

  // Invertir Pines (1 ↔ 2)
  const invertirPinesComponente = (compId) => {
    guardarSnapshotHistorial();
    setComponentes(prev => prev.map(comp => {
      if (comp.id !== compId) return comp;
      const pad1 = comp.pads.find(p => p.id === '1');
      const pad2 = comp.pads.find(p => p.id === '2');
      if (!pad1 || !pad2) return comp;

      const nuevoPad1 = {
        ...pad1,
        netName: pad2.netName,
        tipo: pad2.tipo,
        valorSanoDiodo: pad2.valorSanoDiodo,
        valorSanoVoltio: pad2.valorSanoVoltio,
        valorSanoUa: pad2.valorSanoUa,
        valorSanoOhmio: pad2.valorSanoOhmio,
        valorActualDiodo: pad2.valorActualDiodo,
        valorActualVoltio: pad2.valorActualVoltio,
        valorActualUa: pad2.valorActualUa,
        valorActualOhmio: pad2.valorActualOhmio
      };

      const nuevoPad2 = {
        ...pad2,
        netName: pad1.netName,
        tipo: pad1.tipo,
        valorSanoDiodo: pad1.valorSanoDiodo,
        valorSanoVoltio: pad1.valorSanoVoltio,
        valorSanoUa: pad1.valorSanoUa,
        valorSanoOhmio: pad1.valorSanoOhmio,
        valorActualDiodo: pad1.valorActualDiodo,
        valorActualVoltio: pad1.valorActualVoltio,
        valorActualUa: pad1.valorActualUa,
        valorActualOhmio: pad1.valorActualOhmio
      };

      return {
        ...comp,
        pads: [nuevoPad1, nuevoPad2]
      };
    }));
  };

  // Rotar Componente (90°)
  const rotarComponente = (id) => {
    guardarSnapshotHistorial();
    setComponentes(prev => prev.map(comp => {
      if (comp.id !== id) return comp;
      const newW = comp.h;
      const newH = comp.w;
      const newPads = comp.pads.map(p => ({
        ...p,
        x_rel: p.y_rel,
        y_rel: p.x_rel,
        w: p.h,
        h: p.w
      }));
      return {
        ...comp,
        w: newW,
        h: newH,
        pads: newPads
      };
    }));
  };

  // Cambiar Conexión de Componente: En Serie (Paso de señal) vs A Tierra (GND Paralelo)
  const cambiarConexionComponente = (compId, modo) => {
    guardarSnapshotHistorial();
    setComponentes(prev => prev.map(comp => {
      if (comp.id !== compId) return comp;
      const pad1 = comp.pads.find(p => p.id === '1');
      const pad2 = comp.pads.find(p => p.id === '2');
      if (!pad1 || !pad2) return comp;

      const nuevosPads = comp.pads.map(p => {
        if (p.id !== '2') return p;
        if (modo === 'serie') {
          const sufijo = comp.tipo === 'Diodo' ? 'K' : 'P2';
          return {
            ...p,
            tipo: 'DATA',
            netName: `${comp.nombre}_${sufijo}`,
            valorSanoDiodo: '---',
            valorActualDiodo: '---',
            valorSanoVoltio: '---',
            valorActualVoltio: '---',
            valorSanoUa: '---',
            valorActualUa: '---',
            valorSanoOhmio: '---',
            valorActualOhmio: '---'
          };
        } else {
          return {
            ...p,
            tipo: 'GND',
            netName: 'GND',
            valorSanoDiodo: '0.000',
            valorActualDiodo: '0.000',
            valorSanoVoltio: '0.000',
            valorActualVoltio: '0.000',
            valorSanoUa: '0',
            valorActualUa: '0',
            valorSanoOhmio: '0',
            valorActualOhmio: '0'
          };
        }
      });

      return {
        ...comp,
        pads: nuevosPads
      };
    }));
  };

  // Centrar en Componente
  const centrarEnComponente = (comp) => {
    if (comp.cara && comp.cara !== caraPlaca) {
      setCaraPlaca(comp.cara);
    }
    setSelectedCompId(comp.id);
    setSelectedPadId('1');
    if (!esModoVista) setSidebarAbierto(true);
    setMostrarResultadosBusqueda(false);
    setBusqueda('');

    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const cw = rect.width || 800;
    const ch = rect.height || 600;
    const targetZoom = Math.max(1.8, zoomRef.current);
    setZoom(targetZoom);
    setPosicion({
      x: cw / 2 - (comp.x + comp.w / 2) * targetZoom,
      y: ch / 2 - (comp.y + comp.h / 2) * targetZoom
    });
  };

  // Hover inteligente con prevención de desborde fuera del visor (Boundary Clamping)
  const actualizarCoordenadasHover = (e, comp, pad) => {
    if (isPanning || isDraggingComp || isMatrixDragging) {
      if (hoveredComp) setHoveredComp(null);
      return;
    }
    const container = svgContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const tooltipWidth = 275;
    const tooltipHeight = 230;

    let x = mouseX + 16;
    let y = mouseY + 16;

    if (x + tooltipWidth > rect.width - 15) {
      x = mouseX - tooltipWidth - 16;
    }
    if (y + tooltipHeight > rect.height - 15) {
      y = mouseY - tooltipHeight - 16;
    }
    x = Math.max(10, x);
    y = Math.max(10, y);

    setHoveredCoords({ x, y });
    if (comp && pad) {
      setHoveredComp({ comp, pad });
    }
  };

  // Manejo de Net Names dinámicos por categorías
  const agregarNetNamePersonalizado = (nuevo, categoria = null) => {
    if (!nuevo || !nuevo.trim()) return;
    const limpio = nuevo.trim().toUpperCase().replace(/\s+/g, '_');
    const catFinal = (categoria && categoria !== 'todas') ? categoria : (deducirCategoriaDeNet(limpio) || 'custom');

    if (!netNamesCustom.includes(limpio)) {
      setNetNamesCustom(prev => [...prev, limpio]);
    }

    // Persistir asociación permanente en localStorage para que cualquier pad la reconozca
    if (typeof window !== 'undefined') {
      try {
        const guardado = localStorage.getItem('catalogo_redes_personalizadas');
        const catalogo = guardado ? JSON.parse(guardado) : {};
        if (!catalogo[catFinal]) catalogo[catFinal] = [];
        if (!catalogo[catFinal].includes(limpio)) {
          catalogo[catFinal].push(limpio);
        }
        localStorage.setItem('catalogo_redes_personalizadas', JSON.stringify(catalogo));
      } catch (e) { }
    }

    if (selectedPadId) {
      actualizarPropiedadPad(selectedPadId, 'netName', limpio, catFinal);
    }

    // Sincronizar inmediatamente en todos los pads de la placa que compartan este netName
    setComponentes(prev => prev.map(comp => ({
      ...comp,
      pads: comp.pads.map(p => {
        if (p.netName && p.netName.toUpperCase() === limpio) {
          return {
            ...p,
            categoria: catFinal,
            tipo: catFinal
          };
        }
        return p;
      })
    })));

    setNuevoNetInput('');
  };

  const eliminarNetNamePersonalizado = (nombreABorrar) => {
    if (window.confirm(`¿Eliminar "${nombreABorrar}" de la lista sugerida de Net Names?`)) {
      setNetNamesCustom(prev => prev.filter(n => n !== nombreABorrar));
    }
  };

  const netsParaMostrar = useMemo(() => {
    let catalogoDinamico = {};
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('catalogo_redes_personalizadas');
        if (saved) catalogoDinamico = JSON.parse(saved);
      } catch (e) { }
    }

    if (categoriaNetFiltro === 'todas') {
      const dinamicas = Object.values(catalogoDinamico).flat();
      return Array.from(new Set([...NET_NAMES_BASE, ...netNamesCustom, ...dinamicas]));
    }

    const baseItems = CATEGORIAS_NETS[categoriaNetFiltro]?.items || [];
    const dynItems = catalogoDinamico[categoriaNetFiltro] || [];
    const netsCoincidentes = netNamesCustom.filter(n => deducirCategoriaDeNet(n) === categoriaNetFiltro);

    return Array.from(new Set([...baseItems, ...dynItems, ...netsCoincidentes]));
  }, [categoriaNetFiltro, netNamesCustom]);

  // Detección de coincidencia del Dial físico del Multímetro con la Escala Activa
  const dialMismatch = useMemo(() => {
    if (!unidadLectura || unidadLectura === '---') return null;
    const u = unidadLectura.trim();
    if (activeScale === 'diodo') {
      if (u !== 'Diod' && u !== 'V') return `Dial en ${u}`;
    } else if (activeScale === 'voltio') {
      if (u !== 'V' && u !== 'mV') return `Dial en ${u}`;
    } else if (activeScale === 'ua') {
      if (u !== 'uA' && u !== 'mA' && u !== 'A') return `Dial en ${u}`;
    } else if (activeScale === 'ohmio') {
      if (u !== 'Ω' && u !== 'kΩ' && u !== 'MΩ' && u !== 'Ohm') return `Dial en ${u}`;
    }
    return null;
  }, [activeScale, unidadLectura]);

  // Escala sugerida si el dial cambió
  const escalaDetectadaDial = useMemo(() => {
    if (!unidadLectura || unidadLectura === '---') return null;
    const u = unidadLectura.trim();
    if (u === 'Ω' || u === 'kΩ' || u === 'MΩ' || u === 'Ohm') return 'ohmio';
    if (u === 'uA' || u === 'mA' || u === 'A') return 'ua';
    if (u === 'Diod') return 'diodo';
    if (u === 'V' && activeScale === 'ohmio') return 'diodo';
    return null;
  }, [unidadLectura, activeScale]);

  // Cambiar escala activa
  const seleccionarEscala = (nuevaEscala) => {
    setActiveScale(nuevaEscala);
    if (onCambiarEscala) onCambiarEscala(nuevaEscala);
  };

  // Eventos del Mouse
  const handleMouseDown = (e) => {
    if (e.target.closest('.interactive-handle')) return;
    const coords = getCanvasCoords(e);

    if (tool === 'pan' || e.button === 1 || e.button === 2 || (esModoVista && e.button === 0)) {
      e.preventDefault();
      setIsPanning(true);
      setPanStart({ x: e.clientX - posicionRef.current.x, y: e.clientY - posicionRef.current.y });
      return;
    }

    if (tool === 'drawSMD') {
      e.preventDefault();
      if (drawingStep === 0) {
        setDrawingStep(1);
        setStartPoint({ x: coords.x, y: coords.y });
        setPad1Temp({ x: coords.x, y: coords.y, w: 0, h: 0 });
      } else if (drawingStep === 2) {
        confirmComponentCreation();
      }
      return;
    }

    if (tool === 'select') {
      // Clic en área vacía/fondo de la placa: desmarcar componente y pin seleccionado solo si no estamos en medición guiada ni estampado
      if (!modoMedicionGuiada && !pinFpcActivoParaVincular) {
        setSelectedCompId(null);
        setSelectedPadId(null);
      }
    }
  };

  const handleMouseMove = (e) => {
    const coords = getCanvasCoords(e);

    if (isPanning) {
      setPosicion({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y
      });
      return;
    }

    if (isDraggingComp && dragCompId) {
      const newX = Math.round(coords.x - dragOffset.x);
      const newY = Math.round(coords.y - dragOffset.y);
      setComponentes(prev => prev.map(c => c.id === dragCompId ? { ...c, x: newX, y: newY } : c));
      return;
    }

    if (isResizingComp && resizeCompId && resizeInitialComp) {
      const currentCoords = getCanvasCoords(e);
      const deltaX = currentCoords.x - resizeStartCoords.x;
      const deltaY = currentCoords.y - resizeStartCoords.y;

      let newW = Math.max(12, Math.round(resizeInitialComp.w + deltaX));
      let newH = Math.max(12, Math.round(resizeInitialComp.h + deltaY));

      // Si el usuario mantiene Ctrl: escala proporcional 1:1 (uniforme)
      if (e.ctrlKey) {
        const ratio = Math.max(newW / resizeInitialComp.w, newH / resizeInitialComp.h);
        newW = Math.max(12, Math.round(resizeInitialComp.w * ratio));
        newH = Math.max(12, Math.round(resizeInitialComp.h * ratio));
      }

      const factorX = newW / resizeInitialComp.w;
      const factorY = newH / resizeInitialComp.h;

      const nuevosPads = resizeInitialComp.pads.map(p => ({
        ...p,
        x_rel: Math.round(p.x_rel * factorX),
        y_rel: Math.round(p.y_rel * factorY),
        w: Math.max(4, Math.round(p.w * factorX)),
        h: Math.max(4, Math.round(p.h * factorY))
      }));

      setComponentes(prev => prev.map(c => {
        if (c.id !== resizeCompId) return c;
        return {
          ...c,
          w: newW,
          h: newH,
          pads: nuevosPads
        };
      }));
      return;
    }

    if (tool === 'drawSMD' && drawingStep === 1) {
      const w = Math.abs(coords.x - startPoint.x);
      const h = Math.abs(coords.y - startPoint.y);
      const x = Math.min(startPoint.x, coords.x);
      const y = Math.min(startPoint.y, coords.y);
      setPad1Temp({ x, y, w, h });
      return;
    }

    if (tool === 'drawSMD' && drawingStep === 2 && pad1Temp) {
      const p1CenterX = pad1Temp.x + pad1Temp.w / 2;
      const p1CenterY = pad1Temp.y + pad1Temp.h / 2;

      let targetCenterX = coords.x;
      let targetCenterY = coords.y;

      const dx = coords.x - p1CenterX;
      const dy = coords.y - p1CenterY;

      const shouldLock = e.shiftKey || e.ctrlKey || isShiftDown;
      let lockedAxis = null;

      if (shouldLock) {
        if (Math.abs(dx) >= Math.abs(dy)) {
          targetCenterY = p1CenterY;
          lockedAxis = 'H';
        } else {
          targetCenterX = p1CenterX;
          lockedAxis = 'V';
        }
      }

      const x = targetCenterX - pad1Temp.w / 2;
      const y = targetCenterY - pad1Temp.h / 2;
      setPad2Temp({ x, y, w: pad1Temp.w, h: pad1Temp.h, lockedAxis });
      return;
    }

    if (isMatrixDragging && selectedCompId) {
      const compPiloto = componentes.find(c => c.id === selectedCompId);
      if (!compPiloto) return;

      const deltaX = coords.x - matrixStartPos.x;
      const deltaY = coords.y - matrixStartPos.y;

      let lockedDeltaX = deltaX;
      let lockedDeltaY = deltaY;

      // Si el usuario mantiene Ctrl: escala uniforme diagonal 1:1
      if (e.ctrlKey) {
        const mayor = Math.max(Math.abs(deltaX), Math.abs(deltaY));
        lockedDeltaX = Math.sign(deltaX || 1) * mayor;
        lockedDeltaY = Math.sign(deltaY || 1) * mayor;
      }

      const rows = parseInt(matrizRows) || 1;
      const cols = parseInt(matrizCols) || 1;

      const stepX = cols > 1 ? lockedDeltaX / (cols - 1) : 0;
      const stepY = rows > 1 ? lockedDeltaY / (rows - 1) : 0;

      const previews = [];
      let cloneIndex = 1;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (r === 0 && c === 0) continue;
          previews.push({
            id: `clone_temp_${r}_${c}`,
            nombre: `${compPiloto.nombre}_M${cloneIndex++}`,
            tipo: compPiloto.tipo,
            x: compPiloto.x + c * stepX,
            y: compPiloto.y + r * stepY,
            w: compPiloto.w,
            h: compPiloto.h,
            pads: compPiloto.pads.map(p => ({ ...p }))
          });
        }
      }
      setMatrixClonesPreview(previews);
    }
  };

  const handleMouseUp = () => {
    if (isPanning) {
      setIsPanning(false);
      return;
    }

    if (isResizingComp) {
      guardarSnapshotHistorial();
      setIsResizingComp(false);
      setResizeCompId(null);
      setResizeInitialComp(null);
      return;
    }

    if (isDraggingComp) {
      guardarSnapshotHistorial();
      setIsDraggingComp(false);
      setDragCompId(null);
      return;
    }

    if (tool === 'drawSMD' && drawingStep === 1 && pad1Temp) {
      let finalW = pad1Temp.w;
      let finalH = pad1Temp.h;

      // Si fue un clic simple sin arrastre suficiente, dar tamaño ergonómico por defecto
      if (finalW < 6 || finalH < 6) {
        if (tipoDrawing === 'TestPoint') {
          finalW = 16;
          finalH = 16;
        } else if (tipoDrawing === 'Pin_FPC') {
          finalW = 12;
          finalH = 24;
        } else if (tipoDrawing === 'Peine_FPC') {
          finalW = 180;
          finalH = 44;
        } else {
          finalW = 20;
          finalH = 30;
        }
      }

      const padFinal = { ...pad1Temp, w: finalW, h: finalH };

      // Generador rápido de Peine FPC (1 o 2 filas auto-numeradas)
      if (tipoDrawing === 'Peine_FPC') {
        confirmPeineFpcCreation(padFinal);
        return;
      }

      // Si es un PIN INDIVIDUAL (Pin FPC o Test Point), se crea de inmediato en 1 solo paso:
      if (tipoDrawing === 'Pin_FPC' || tipoDrawing === 'TestPoint') {
        confirmSinglePinCreation(padFinal, tipoDrawing);
        return;
      }

      // Si es componente tradicional de 2 o 3 pines:
      setPad1Temp(padFinal);
      setDrawingStep(2);
      return;
    }

    if (isMatrixDragging) {
      setIsMatrixDragging(false);
      if (matrixClonesPreview.length > 0) {
        guardarSnapshotHistorial();
        const consolidados = matrixClonesPreview.map(clone => ({
          ...clone,
          id: `smd_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          cara: clone.cara || caraPlaca
        }));
        setComponentes(prev => [...prev, ...consolidados]);
        setMatrixClonesPreview([]);
      }
    }
  };

  // Generador Rápido de Peine FPC (1 o 2 filas de pines auto-numerados en bloque)
  const confirmPeineFpcCreation = (rectTemp) => {
    if (!rectTemp) return;
    const totalPines = Math.max(2, Math.min(80, parseInt(peineFpcPines) || 20));
    const filas = peineFpcFilas === 1 ? 1 : 2;
    const numFpc = componentes.filter(c => c.tipo === 'Pin_FPC').length + 1;
    const nombreSugerido = `J${numFpc}`;

    const esHorizontal = rectTemp.w >= rectTemp.h;
    const pinesPorFila = Math.ceil(totalPines / filas);
    const pads = [];

    if (esHorizontal) {
      const pasoX = rectTemp.w / pinesPorFila;
      const padW = Math.max(4, Math.round(pasoX * 0.62));
      const padH = filas === 2 ? Math.max(6, Math.round(rectTemp.h * 0.34)) : Math.max(6, Math.round(rectTemp.h * 0.72));
      const offsetX = Math.max(1, (pasoX - padW) / 2);

      for (let i = 0; i < totalPines; i++) {
        const fila = filas === 2 ? (i < pinesPorFila ? 0 : 1) : 0;
        const col = fila === 0 ? i : (i - pinesPorFila);
        const xRel = Math.round(col * pasoX + offsetX);
        const yRel = filas === 2
          ? (fila === 0 ? 2 : Math.round(rectTemp.h - padH - 2))
          : Math.round((rectTemp.h - padH) / 2);

        pads.push({
          id: String(i + 1),
          netName: `${nombreSugerido}_P${i + 1}`,
          tipo: 'DATA',
          forma: 'rect',
          x_rel: xRel,
          y_rel: yRel,
          w: padW,
          h: padH,
          valorSanoDiodo: '---',
          valorSanoVoltio: '---',
          valorSanoUa: '---',
          valorSanoOhmio: '---',
          valorActualDiodo: '---',
          valorActualVoltio: '---',
          valorActualUa: '---',
          valorActualOhmio: '---'
        });
      }
    } else {
      const pasoY = rectTemp.h / pinesPorFila;
      const padH = Math.max(4, Math.round(pasoY * 0.62));
      const padW = filas === 2 ? Math.max(6, Math.round(rectTemp.w * 0.34)) : Math.max(6, Math.round(rectTemp.w * 0.72));
      const offsetY = Math.max(1, (pasoY - padH) / 2);

      for (let i = 0; i < totalPines; i++) {
        const fila = filas === 2 ? (i < pinesPorFila ? 0 : 1) : 0;
        const row = fila === 0 ? i : (i - pinesPorFila);
        const yRel = Math.round(row * pasoY + offsetY);
        const xRel = filas === 2
          ? (fila === 0 ? 2 : Math.round(rectTemp.w - padW - 2))
          : Math.round((rectTemp.w - padW) / 2);

        pads.push({
          id: String(i + 1),
          netName: `${nombreSugerido}_P${i + 1}`,
          tipo: 'DATA',
          forma: 'rect',
          x_rel: xRel,
          y_rel: yRel,
          w: padW,
          h: padH,
          valorSanoDiodo: '---',
          valorSanoVoltio: '---',
          valorSanoUa: '---',
          valorSanoOhmio: '---',
          valorActualDiodo: '---',
          valorActualVoltio: '---',
          valorActualUa: '---',
          valorActualOhmio: '---'
        });
      }
    }

    const nuevoComp = {
      id: `fpc_peine_${Date.now()}`,
      nombre: nombreSugerido,
      tipo: 'Pin_FPC',
      cara: caraPlaca,
      x: Math.round(rectTemp.x),
      y: Math.round(rectTemp.y),
      w: Math.round(rectTemp.w),
      h: Math.round(rectTemp.h),
      pads
    };

    guardarSnapshotHistorial();
    setComponentes(prev => [...prev, nuevoComp]);
    setSelectedCompId(nuevoComp.id);
    setSelectedPadId('1');
    setPad1Temp(null);
    setPad2Temp(null);
    setDrawingStep(0);
    setTool('select');
    setAvisoHudInline({
      tipo: 'exito',
      texto: `🔌 Conector ${nombreSugerido} (${totalPines} pines) creado. Puedes vincularlo con la Bandeja FPC.`
    });
  };

  // Creación de Pin Único / Test Point / Pin FPC (1 Solo Pad)
  const confirmSinglePinCreation = (padTemp, tipo) => {
    if (!padTemp) return;
    const esTP = tipo === 'TestPoint';
    const numPines = componentes.filter(c => c.tipo === tipo).length + 1;
    const nombreSugerido = esTP ? `TP${numPines}` : `J${numPines}_P1`;
    const netSugerido = esTP ? `TP_${numPines}` : `FPC_P${numPines}`;

    const nuevoComp = {
      id: `pin_${Date.now()}`,
      nombre: nombreSugerido,
      tipo: tipo,
      cara: caraPlaca,
      x: padTemp.x,
      y: padTemp.y,
      w: padTemp.w,
      h: padTemp.h,
      pads: [
        {
          id: '1',
          netName: netSugerido,
          tipo: 'DATA',
          forma: esTP ? 'circle' : 'rect',
          x_rel: 0,
          y_rel: 0,
          w: padTemp.w,
          h: padTemp.h,
          valorSanoDiodo: '---',
          valorSanoVoltio: '---',
          valorSanoUa: '---',
          valorSanoOhmio: '---',
          valorActualDiodo: '---',
          valorActualVoltio: '---',
          valorActualUa: '---',
          valorActualOhmio: '---'
        }
      ]
    };

    guardarSnapshotHistorial();
    setComponentes(prev => [...prev, nuevoComp]);
    setSelectedCompId(nuevoComp.id);
    setSelectedPadId('1');

    setPad1Temp(null);
    setPad2Temp(null);
    setDrawingStep(0);
    if (!dibujoContinuo) {
      setTool('select');
    }
  };

  // Creación de Componente SMD (2 o 3 pines)
  const confirmComponentCreation = () => {
    if (!pad1Temp || !pad2Temp) return;

    let minX = Math.min(pad1Temp.x, pad2Temp.x);
    let minY = Math.min(pad1Temp.y, pad2Temp.y);
    let maxX = Math.max(pad1Temp.x + pad1Temp.w, pad2Temp.x + pad2Temp.w);
    let maxY = Math.max(pad1Temp.y + pad1Temp.h, pad2Temp.y + pad2Temp.h);

    const prefix = TIPO_ABREVIATURAS[tipoDrawing] || 'C';
    const numComp = componentes.filter(c => c.tipo === tipoDrawing).length + 1401;
    const nombreSugerido = `${prefix}${numComp}`;

    const isGndDefault = tipoDrawing === 'Capacitor';
    const pad1Net = (tipoDrawing === 'Diodo') ? `${nombreSugerido}_A` : `${nombreSugerido}_P1`;
    const pad2Net = isGndDefault ? 'GND' : ((tipoDrawing === 'Diodo') ? `${nombreSugerido}_K` : `${nombreSugerido}_P2`);

    const padsIniciales = [
      {
        id: '1',
        netName: pad1Net,
        tipo: 'DATA',
        forma: 'rect',
        x_rel: pad1Temp.x - minX,
        y_rel: pad1Temp.y - minY,
        w: pad1Temp.w,
        h: pad1Temp.h,
        valorSanoDiodo: '---',
        valorSanoVoltio: '---',
        valorSanoUa: '---',
        valorSanoOhmio: '---',
        valorActualDiodo: '---',
        valorActualVoltio: '---',
        valorActualUa: '---',
        valorActualOhmio: '---'
      },
      {
        id: '2',
        netName: pad2Net,
        tipo: isGndDefault ? 'GND' : 'DATA',
        forma: 'rect',
        x_rel: pad2Temp.x - minX,
        y_rel: pad2Temp.y - minY,
        w: pad2Temp.w,
        h: pad2Temp.h,
        valorSanoDiodo: isGndDefault ? '0.000' : '---',
        valorSanoVoltio: isGndDefault ? '0.000' : '---',
        valorSanoUa: isGndDefault ? '0' : '---',
        valorSanoOhmio: isGndDefault ? '0' : '---',
        valorActualDiodo: isGndDefault ? '0.000' : '---',
        valorActualVoltio: isGndDefault ? '0.000' : '---',
        valorActualUa: isGndDefault ? '0' : '---',
        valorActualOhmio: isGndDefault ? '0' : '---'
      }
    ];

    // Soporte para Transistores (Encapsulado SOT-23 / 3 pines como 2E)
    if (tipoDrawing === 'Transistor') {
      const midRelX = Math.round(((pad1Temp.x - minX) + (pad2Temp.x - minX)) / 2);
      const isHorizontal = Math.abs(pad1Temp.x - pad2Temp.x) > Math.abs(pad1Temp.y - pad2Temp.y);
      const p3XRel = isHorizontal ? midRelX : (pad1Temp.x - minX + (pad1Temp.w + 12));
      const p3YRel = isHorizontal ? (pad1Temp.y - minY + (pad1Temp.h + 12)) : midRelX;

      padsIniciales.push({
        id: '3',
        netName: `${nombreSugerido}_P3`,
        tipo: 'DATA',
        forma: 'rect',
        x_rel: p3XRel,
        y_rel: p3YRel,
        w: pad1Temp.w,
        h: pad1Temp.h,
        valorSanoDiodo: '---',
        valorSanoVoltio: '---',
        valorSanoUa: '---',
        valorSanoOhmio: '---',
        valorActualDiodo: '---',
        valorActualVoltio: '---',
        valorActualUa: '---',
        valorActualOhmio: '---'
      });

      maxX = Math.max(maxX, minX + p3XRel + pad1Temp.w);
      maxY = Math.max(maxY, minY + p3YRel + pad1Temp.h);
    }

    const compW = maxX - minX;
    const compH = maxY - minY;

    const nuevoComp = {
      id: `smd_${Date.now()}`,
      nombre: nombreSugerido,
      tipo: tipoDrawing,
      cara: caraPlaca,
      x: minX,
      y: minY,
      w: compW,
      h: compH,
      pads: padsIniciales
    };

    guardarSnapshotHistorial();
    setComponentes(prev => [...prev, nuevoComp]);
    setSelectedCompId(nuevoComp.id);
    setSelectedPadId('1');

    setPad1Temp(null);
    setPad2Temp(null);
    setDrawingStep(0);
    if (!dibujoContinuo) {
      setTool('select');
    }
  };

  // Añadir un Pin extra a cualquier componente existente (Transistores, ICs o conectores)
  const agregarPinAComponente = (compId) => {
    guardarSnapshotHistorial();
    let nuevoPadIdCreado = null;
    setComponentes(prev => prev.map(comp => {
      if (comp.id !== compId) return comp;
      const nuevoId = String(comp.pads.length + 1);
      nuevoPadIdCreado = nuevoId;
      const ultimoPad = comp.pads[comp.pads.length - 1] || { x_rel: 0, y_rel: 0, w: 20, h: 20 };
      const nuevoPad = {
        id: nuevoId,
        netName: `${comp.nombre}_P${nuevoId}`,
        tipo: 'DATA',
        forma: comp.tipo === 'TestPoint' ? 'circle' : 'rect',
        x_rel: ultimoPad.x_rel + ultimoPad.w + 8,
        y_rel: ultimoPad.y_rel,
        w: ultimoPad.w,
        h: ultimoPad.h,
        valorSanoDiodo: '---',
        valorSanoVoltio: '---',
        valorSanoUa: '---',
        valorSanoOhmio: '---',
        valorActualDiodo: '---',
        valorActualVoltio: '---',
        valorActualUa: '---',
        valorActualOhmio: '---'
      };
      const nuevosPads = [...comp.pads, nuevoPad];
      const maxRelX = Math.max(...nuevosPads.map(p => p.x_rel + p.w));
      const maxRelY = Math.max(...nuevosPads.map(p => p.y_rel + p.h));
      return {
        ...comp,
        w: Math.max(comp.w, maxRelX + 4),
        h: Math.max(comp.h, maxRelY + 4),
        pads: nuevosPads
      };
    }));
    if (nuevoPadIdCreado) setSelectedPadId(nuevoPadIdCreado);
  };

  // Eliminar un pin de un componente multi-pin
  const eliminarPinDeComponente = (compId, padId) => {
    if (!compActivo || compActivo.pads.length <= 1) {
      alert('Un componente debe tener al menos 1 pin.');
      return;
    }
    guardarSnapshotHistorial();
    setComponentes(prev => prev.map(comp => {
      if (comp.id !== compId) return comp;
      const nuevosPads = comp.pads.filter(p => p.id !== padId);
      return { ...comp, pads: nuevosPads };
    }));
    const restante = compActivo.pads.find(p => p.id !== padId);
    if (restante) setSelectedPadId(restante.id);
  };

  const compActivo = componentes.find(c => c.id === selectedCompId);
  const padActivo = compActivo?.pads.find(p => p.id === selectedPadId);

  const activeNetName = (padActivo && padActivo.netName && padActivo.netName !== 'NC') ? padActivo.netName : null;

  // Pads que comparten la misma red eléctrica propagable en la placa
  const padsMismaRed = useMemo(() => {
    if (!activeNetName || !esRedPropagable(activeNetName)) return [];
    const netNorm = normalizarNetName(activeNetName);
    return componentes.flatMap(c => c.pads.filter(p => normalizarNetName(p.netName) === netNorm));
  }, [componentes, activeNetName]);

  // Lista ordenada de pads medibles en la cara activa (excluye GND y NC)
  const padsMediblesCaraActual = useMemo(() => {
    const lista = [];
    const propActual = getPropActual(activeScale);
    const compsCara = componentes.filter(c => (c.cara || 'A') === caraPlaca);

    compsCara.forEach(comp => {
      comp.pads.forEach(pad => {
        const netNorm = normalizarNetName(pad.netName);
        const tipoNorm = normalizarNetName(pad.tipo);
        const esGnd = netNorm === 'GND' || tipoNorm === 'GND';
        const esNc = netNorm === 'NC' || tipoNorm === 'NC';

        if (!esGnd && !esNc) {
          const val = pad[propActual];
          const medido = val !== undefined && val !== null && val !== '' && val !== '---';
          lista.push({
            compId: comp.id,
            padId: pad.id,
            comp,
            pad,
            compNombre: comp.nombre,
            netName: pad.netName || '---',
            medido,
            valorActual: val || '---'
          });
        }
      });
    });
    return lista;
  }, [componentes, caraPlaca, activeScale]);

  // Sincronizar el campo de texto local de medición actual cuando cambia el pad o la escala
  useEffect(() => {
    if (!selectedCompId || !selectedPadId) {
      setInputMedicionLocal('');
      return;
    }
    const comp = componentes.find(c => c.id === selectedCompId);
    const pad = comp?.pads.find(p => p.id === selectedPadId);
    const propActual = getPropActual(activeScale);
    const val = pad ? pad[propActual] : '';
    setInputMedicionLocal(val !== undefined && val !== '---' ? val : '');
  }, [selectedCompId, selectedPadId, activeScale, componentes]);

  // Evaluar color de pad:
  // - Si no está medido (---): Hereda el color funcional de su red (Rojo para Alimentación, Amarillo para Datos, etc.)
  // - Si tiene medición activa real: Refleja el estado de salud (Verde=Sano, Rojo=Corto <0.050V, Naranja=Alterado)
  const obtenerColorDePad = (pad, compId) => {
    if (!pad) return '#d4af37';
    if (pad.tipo === 'GND' || pad.netName === 'GND') return '#4b5563';
    if (pad.tipo === 'NC' || pad.netName === 'NC') return '#1e3a8a';

    const catInfo = obtenerCategoriaInfo(pad.netName || pad.tipo, pad);
    const colorBaseRed = catInfo.color;

    let valAct = '---';
    let valSano = '---';

    if (activeScale === 'diodo') {
      valAct = pad.valorActualDiodo;
      valSano = pad.valorSanoDiodo;
    } else if (activeScale === 'voltio') {
      valAct = pad.valorActualVoltio;
      valSano = pad.valorSanoVoltio;
    } else if (activeScale === 'ua') {
      valAct = pad.valorActualUa;
      valSano = pad.valorSanoUa;
    } else if (activeScale === 'ohmio') {
      valAct = pad.valorActualOhmio;
      valSano = pad.valorSanoOhmio;
    }

    if (!valAct || valAct === '---') return colorBaseRed;
    if (valAct === 'OL') return valSano === 'OL' ? '#10b981' : '#f97316';

    const vAct = parseFloat(valAct);
    const vSano = parseFloat(valSano);

    if (isNaN(vAct)) return colorBaseRed;

    if (activeScale === 'diodo') {
      if (vAct < 0.050) return '#ef4444'; // Corto detectado
      if (!isNaN(vSano) && Math.abs(vAct - vSano) <= 0.040) return '#10b981'; // Sano
      return '#f97316'; // Alterado
    } else if (activeScale === 'ua') {
      if (vAct > 2000) return '#ef4444';
      if (!isNaN(vSano) && Math.abs(vAct - vSano) <= 50) return '#10b981';
      return '#f97316';
    } else if (activeScale === 'voltio') {
      if (vAct < 0.1 && vSano >= 1.0) return '#ef4444';
      if (!isNaN(vSano) && Math.abs(vAct - vSano) <= 0.1) return '#10b981';
      return '#f97316';
    } else if (activeScale === 'ohmio') {
      if (vAct < 2.0 && vSano > 10.0) return '#ef4444';
      if (!isNaN(vSano) && (Math.abs(vAct - vSano) <= 5.0 || Math.abs(vAct - vSano) / vSano <= 0.1)) return '#10b981';
      return '#f97316';
    }

    return colorBaseRed;
  };

  // Auto-avance inteligente en orden de creación omitiendo GND/NC con opción de saltar medidos
  const avanzarSiguientePadMedicion = useCallback(() => {
    if (padsMediblesCaraActual.length === 0) return;
    const idxActual = padsMediblesCaraActual.findIndex(
      item => item.compId === selectedCompId && item.padId === selectedPadId
    );

    let siguiente = null;

    if (soloPadsPendientes) {
      // Buscar el siguiente pad pendiente (no medido), sin ciclar sobre el pad que se acaba de medir
      for (let i = 1; i < padsMediblesCaraActual.length; i++) {
        const nextIdx = (idxActual === -1 ? 0 : idxActual + i) % padsMediblesCaraActual.length;
        if (!padsMediblesCaraActual[nextIdx].medido) {
          siguiente = padsMediblesCaraActual[nextIdx];
          break;
        }
      }
    } else {
      if (idxActual !== -1 && idxActual < padsMediblesCaraActual.length - 1) {
        siguiente = padsMediblesCaraActual[idxActual + 1];
      } else if (idxActual === -1) {
        siguiente = padsMediblesCaraActual[0];
      }
    }

    if (siguiente) {
      setSelectedCompId(siguiente.compId);
      setSelectedPadId(siguiente.padId);
      centrarEnComponente(siguiente.comp);
      setAvisoHudInline(null);
    } else {
      setAvisoHudInline({
        tipo: 'exito',
        texto: '✅ ¡Todos los pads pendientes han sido medidos!'
      });
    }
  }, [padsMediblesCaraActual, selectedCompId, selectedPadId, soloPadsPendientes]);

  // Retroceder al pad anterior en la secuencia
  const retrocederPadMedicion = useCallback(() => {
    if (padsMediblesCaraActual.length === 0) return;
    const idxActual = padsMediblesCaraActual.findIndex(
      item => item.compId === selectedCompId && item.padId === selectedPadId
    );

    if (idxActual > 0) {
      const anterior = padsMediblesCaraActual[idxActual - 1];
      setSelectedCompId(anterior.compId);
      setSelectedPadId(anterior.padId);
      centrarEnComponente(anterior.comp);
      setAvisoHudInline(null);
    }
  }, [padsMediblesCaraActual, selectedCompId, selectedPadId]);

  useEffect(() => {
    avanzarRef.current = avanzarSiguientePadMedicion;
  }, [avanzarSiguientePadMedicion]);

  useEffect(() => {
    retrocederRef.current = retrocederPadMedicion;
  }, [retrocederPadMedicion]);

  // Confirmar y aplicar medición actual ingresada manualmente o por sonda
  const confirmarMedicionActual = useCallback((valorEntrada, autoAvanzar = false) => {
    if (!selectedCompId || !selectedPadId) return;
    const propActual = getPropActual(activeScale);
    const valNorm = normalizarValorMedicion(valorEntrada);

    setComponentes(prev => actualizarPadConPropagacion({
      componentes: prev,
      compId: selectedCompId,
      padId: selectedPadId,
      propiedad: propActual,
      valor: valNorm,
      propagarRedSano,
      propagarRedActual
    }));

    playBeep();
    if (autoAvanzar && modoMedicionGuiada) {
      avanzarSiguientePadMedicion();
    }
  }, [selectedCompId, selectedPadId, activeScale, propagarRedSano, propagarRedActual, modoMedicionGuiada, avanzarSiguientePadMedicion, playBeep]);

  // Guardar medición en pad activo proveniente de la sonda/multímetro
  const grabarMedicionActual = useCallback((valorEntrada) => {
    guardarSnapshotHistorial();
    confirmarMedicionActual(valorEntrada, true);
  }, [confirmarMedicionActual, guardarSnapshotHistorial]);

  // AutoHold
  useEffect(() => {
    if (!autoHoldActivo || !lecturaEnVivo || lecturaEnVivo === '----' || lecturaEnVivo === 'OL') {
      autoHoldValueRef.current = null;
      autoHoldTriggeredRef.current = false;
      return;
    }

    const valNum = parseFloat(lecturaEnVivo);
    if (isNaN(valNum)) {
      autoHoldValueRef.current = null;
      autoHoldTriggeredRef.current = false;
      return;
    }

    let esInactivo = valNum < 0.040;
    let tol = 0.004;

    if (activeScale === 'ua') {
      tol = 1.5;
      esInactivo = valNum < 1.0;
    } else if (activeScale === 'voltio') {
      tol = 0.05;
      esInactivo = valNum < 0.1;
    } else if (activeScale === 'ohmio') {
      tol = 5.0;
      esInactivo = valNum < 1.0;
    }

    if (esInactivo) {
      autoHoldValueRef.current = null;
      autoHoldTriggeredRef.current = false;
      return;
    }

    if (autoHoldValueRef.current !== null && Math.abs(valNum - autoHoldValueRef.current) <= tol) {
      if (!autoHoldTriggeredRef.current && Date.now() - autoHoldStartTimeRef.current >= 1200) {
        autoHoldTriggeredRef.current = true;
        grabarMedicionActual(lecturaEnVivo);
      }
    } else {
      autoHoldValueRef.current = valNum;
      autoHoldStartTimeRef.current = Date.now();
      autoHoldTriggeredRef.current = false;
    }
  }, [lecturaEnVivo, autoHoldActivo, activeScale, grabarMedicionActual]);

  // Iniciar o reanudar medición secuencial en orden
  const iniciarMedicionGuiada = () => {
    if (padsMediblesCaraActual.length === 0) {
      setAvisoHudInline({ tipo: 'aviso', texto: 'No hay pads medibles en esta cara de la placa.' });
      return;
    }

    setModoMedicionGuiada(true);
    setAutoHoldActivo(true);
    setAvisoHudInline(null);
    setPinFpcActivoParaVincular(null);

    // 1. Si el pad actualmente seleccionado es medible, enfocarlo y mantener el punto actual
    const idxActual = padsMediblesCaraActual.findIndex(
      item => item.compId === selectedCompId && item.padId === selectedPadId
    );
    if (idxActual !== -1) {
      centrarEnComponente(padsMediblesCaraActual[idxActual].comp);
      return;
    }

    // 2. Si no, seleccionar el primer pad sin medición (!medido)
    const primerPendiente = padsMediblesCaraActual.find(item => !item.medido);
    if (primerPendiente) {
      setSelectedCompId(primerPendiente.compId);
      setSelectedPadId(primerPendiente.padId);
      centrarEnComponente(primerPendiente.comp);
      return;
    }

    // 3. Si todos están medidos, avisar inline en el HUD ofreciendo reiniciar desde el pad 1 (sin window.confirm)
    setAvisoHudInline({
      tipo: 'completado',
      texto: '¡Todos los pads ya tienen medición!',
      accionLabel: 'Reiniciar desde Pad 1',
      onAccion: () => {
        setSelectedCompId(padsMediblesCaraActual[0].compId);
        setSelectedPadId(padsMediblesCaraActual[0].padId);
        centrarEnComponente(padsMediblesCaraActual[0].comp);
        setAvisoHudInline(null);
      }
    });
  };

  // Estampar pin de FPC seleccionado en un pad de la placa
  const estamparPinFpcEnPad = (comp, pad) => {
    if (!pinFpcActivoParaVincular) return;
    guardarSnapshotHistorial();

    const pin = pinFpcActivoParaVincular;
    const propS = getPropSano(activeScale);
    const propA = getPropActual(activeScale);
    const dest = pin.destinoTransferencia || destinoTransferenciaFpc;

    const extraProps = {
      fpcRef: {
        fpcId: String(pin.conectorId),
        pinId: pin.id,
        fpcNombre: pin.conectorNombre,
        pinNombre: pin.nombre
      }
    };

    // Protección estricta de NetName: Si el pad destino ya tiene un netName válido (no vacío ni '---'),
    // NUNCA se sobrescribe silenciosamente; se conserva el netName del pad y solo se transfiere la medición y fpcRef.
    const netActual = (pad.netName || '').trim();
    const padTieneNetValido = netActual !== '' && netActual !== '---';
    if (!padTieneNetValido && pin.nombre && pin.nombre.trim() !== '') {
      extraProps.netName = pin.nombre;
      extraProps.categoria = pin.categoria || deducirCategoriaDeNet(pin.nombre);
      extraProps.tipo = pin.tipo || 'DATA';
    }

    if (dest === 'valorSano' || dest === 'ambos') {
      if (pin.valorSano && pin.valorSano !== '---') {
        extraProps[propS] = pin.valorSano;
      }
    }
    if (dest === 'valorActual' || dest === 'ambos') {
      if (pin.valorActual && pin.valorActual !== '---') {
        extraProps[propA] = pin.valorActual;
      }
    }

    setComponentes(prev => actualizarPadConPropagacion({
      componentes: prev,
      compId: comp.id,
      padId: pad.id,
      propiedad: dest === 'valorActual' ? propA : propS,
      valor: dest === 'valorActual' ? (pin.valorActual || '---') : (pin.valorSano || '---'),
      propagarRedSano,
      propagarRedActual,
      extraProps
    }));

    setSelectedCompId(comp.id);
    setSelectedPadId(pad.id);
    playBeep();
  };

  // Aplicar emparejamiento automático FPC <-> Boardview
  const handleAplicarAutoMatch = ({ soloVacios }) => {
    guardarSnapshotHistorial();
    const resultado = autoMatchFpcBoardview({
      conectoresFpc,
      componentes,
      fpcId: fpcSeleccionadoId,
      escala: activeScale,
      destino: destinoTransferenciaFpc,
      soloVacios
    });

    setComponentes(resultado.componentesActualizados);
    playBeep();
    setAvisoHudInline({
      tipo: 'exito',
      texto: `⚡ Se vincularon ${resultado.coincidenciasCount} pads con el FPC seleccionado.`
    });
  };

  const actualizarPropiedadPad = (padId, prop, valor, extraCategoria = null, compIdObjetivo = null) => {
    const cId = compIdObjetivo || selectedCompId;
    if (!cId) return;

    // Si es propiedad de medición (sano o actual), usar actualizador central con propagación
    const esPropSano = prop.startsWith('valorSano');
    const esPropActual = prop.startsWith('valorActual');

    if (esPropSano || esPropActual) {
      const valNorm = normalizarValorMedicion(valor);

      setComponentes(prev => actualizarPadConPropagacion({
        componentes: prev,
        compId: cId,
        padId,
        propiedad: prop,
        valor: valNorm,
        propagarRedSano,
        propagarRedActual
      }));
      return;
    }

    const valLimpio = String(valor || '').trim().toUpperCase();
    const catDeducida = extraCategoria || deducirCategoriaDeNet(valLimpio);

    setComponentes(prev => prev.map(comp => {
      const esCompActivo = comp.id === cId;
      const tieneMismaNet = prop === 'netName' && valLimpio && valLimpio !== 'NC' && comp.pads.some(p => p.netName && p.netName.toUpperCase() === valLimpio);

      if (!esCompActivo && !tieneMismaNet) return comp;

      let nuevosPads = comp.pads.map(p => {
        // Actualizar el pad seleccionado
        if (esCompActivo && p.id === padId) {
          let actualizacion = { [prop]: valor };

          if (prop === 'tipo') {
            const cat = extraCategoria || deducirCategoriaDeNet(valor, p);
            actualizacion.categoria = cat;
            if (valor === 'GND') {
              actualizacion = {
                ...actualizacion,
                netName: 'GND',
                categoria: 'tierra',
                valorSanoDiodo: '0.000',
                valorSanoVoltio: '0.000',
                valorSanoUa: '0',
                valorSanoOhmio: '0',
                valorActualDiodo: '0.000',
                valorActualVoltio: '0.000',
                valorActualUa: '0',
                valorActualOhmio: '0'
              };
            } else if (valor === 'NC') {
              actualizacion.netName = 'NC';
              actualizacion.categoria = 'tierra';
            } else {
              actualizacion.tipo = cat;
              if (p.netName === 'GND' || p.tipo === 'GND' || p.valorActualDiodo === '0.000') {
                actualizacion.valorActualDiodo = '---';
                actualizacion.valorSanoDiodo = '---';
              }
            }
          } else if (prop === 'netName') {
            if (valLimpio === 'GND') {
              actualizacion.tipo = 'GND';
              actualizacion.categoria = 'tierra';
              actualizacion.valorSanoDiodo = '0.000';
              actualizacion.valorActualDiodo = '0.000';
            } else if (valLimpio === 'NC') {
              actualizacion.tipo = 'NC';
              actualizacion.categoria = 'tierra';
            } else if (valLimpio) {
              if (p.netName === 'GND' || p.tipo === 'GND' || p.valorActualDiodo === '0.000') {
                actualizacion.valorActualDiodo = '---';
                actualizacion.valorSanoDiodo = '---';
              }
              actualizacion.categoria = catDeducida;
              actualizacion.tipo = catDeducida;
            }
          }

          return { ...p, ...actualizacion };
        }

        // Si otro pad de este componente comparte la misma net, sincronizar su categoría y tipo
        if (tieneMismaNet && p.netName && p.netName.toUpperCase() === valLimpio) {
          return {
            ...p,
            categoria: catDeducida,
            tipo: catDeducida,
            valorActualDiodo: (p.valorActualDiodo === '0.000' && catDeducida !== 'tierra') ? '---' : p.valorActualDiodo
          };
        }

        return p;
      });

      // ARMONIZACIÓN DE LA MISMA RED DENTRO DEL COMPONENTE:
      // Si ambos pines comparten el mismo netName (ej: bobinas, resistencias de paso en la misma línea),
      // sincronizar tipo de línea para que ambos pines tengan el mismo color de categoría y nunca discrepen.
      const p1 = nuevosPads.find(p => p.id === '1');
      const p2 = nuevosPads.find(p => p.id === '2');
      if (p1 && p2 && p1.netName && p2.netName && p1.netName !== 'NC' && p1.netName === p2.netName) {
        const catComun = p1.categoria || p2.categoria || catDeducida;
        nuevosPads = nuevosPads.map(p => ({
          ...p,
          categoria: catComun,
          tipo: catComun
        }));
      }

      return {
        ...comp,
        pads: nuevosPads
      };
    }));
  };

  const borrarComponente = (id) => {
    if (!puedeEditarMapa) return;
    const compObj = componentes.find(c => c.id === id);
    setAvisoHudInline({
      tipo: 'alerta',
      texto: `¿Eliminar componente "${compObj?.nombre || id}" del Boardview?`,
      accionLabel: 'Sí, eliminar',
      onAccion: () => {
        guardarSnapshotHistorial();
        setComponentes(prev => prev.filter(c => c.id !== id));
        if (selectedCompId === id) {
          setSelectedCompId(null);
          setSelectedPadId(null);
        }
        setAvisoHudInline(null);
      }
    });
  };

  const resultadosBusqueda = useMemo(() => {
    if (!busqueda.trim()) return [];
    const q = busqueda.trim().toLowerCase();
    return componentes.filter(c =>
      c.nombre.toLowerCase().includes(q) ||
      c.tipo.toLowerCase().includes(q) ||
      c.pads.some(p => p.netName.toLowerCase().includes(q))
    ).slice(0, 8);
  }, [componentes, busqueda]);

  const renderTextosInteligentes = (comp) => {
    const pad1 = comp.pads.find(p => p.id === '1');
    const pad2 = comp.pads.find(p => p.id === '2');
    if (!pad1 || !pad2) return null;

    const xCenter = comp.x + comp.w / 2;
    const yCenter = comp.y + comp.h / 2;

    const minDim = Math.min(comp.w, comp.h);
    const fontSizeComp = Math.max(3.5, Math.min(9, Math.round(minDim * 0.28)));
    const fontSizePad = Math.max(3, Math.min(8, Math.round(fontSizeComp * 0.85)));

    const monoStyle = {
      fontFamily: 'Consolas, monospace',
      fontSize: `${fontSizeComp}px`,
      fontWeight: 'bold',
      fill: '#ffffff',
      userSelect: 'none',
      pointerEvents: 'none'
    };

    if (comp.h > comp.w) {
      return (
        <g opacity={showComponentNames ? 1 : 0} style={{ transition: 'opacity 0.2s' }}>
          <text x={xCenter} y={comp.y + pad1.y_rel + pad1.h / 2 + fontSizePad / 3} textAnchor="middle" style={{ ...monoStyle, fontSize: `${fontSizePad}px`, fill: '#aaaaaa' }}>1</text>
          <text x={xCenter} y={yCenter + fontSizeComp / 3} textAnchor="middle" style={{ ...monoStyle, fill: '#ffffff', fontSize: `${fontSizeComp}px` }}>{comp.nombre}</text>
          <text x={xCenter} y={comp.y + pad2.y_rel + pad2.h / 2 + fontSizePad / 3} textAnchor="middle" style={{ ...monoStyle, fontSize: `${fontSizePad}px`, fill: '#aaaaaa' }}>2</text>
        </g>
      );
    }

    return (
      <g opacity={showComponentNames ? 1 : 0} style={{ transition: 'opacity 0.2s' }}>
        <text x={comp.x + pad1.x_rel + pad1.w / 2} y={yCenter + fontSizePad / 3} textAnchor="middle" style={{ ...monoStyle, fontSize: `${fontSizePad}px`, fill: '#aaaaaa' }}>1</text>
        <text x={xCenter} y={yCenter + fontSizeComp / 3} textAnchor="middle" style={{ ...monoStyle, fontSize: `${fontSizeComp}px` }}>{comp.nombre}</text>
        <text x={comp.x + pad2.x_rel + pad2.w / 2} y={yCenter + fontSizePad / 3} textAnchor="middle" style={{ ...monoStyle, fontSize: `${fontSizePad}px`, fill: '#aaaaaa' }}>2</text>
      </g>
    );
  };

  // --- Funciones de Gestión y Navegación de Sectores y Caras ---

  // Reasigna / Renombra un sector transfiriendo todas las fotos y SMDs sin perder datos
  const reasignarSector = (sectorOrigen, sectorDestino) => {
    if (!sectorOrigen || !sectorDestino) return;
    const origen = sectorOrigen.trim();
    const destino = sectorDestino.trim();
    if (!destino || origen === destino) return;

    const esActivo = origen === sectorPlaca;
    const datosOrigen = esActivo ? {
      nombre: destino,
      imagenCaraA: imgPlacaCaraAUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraAUrl,
      imagenCaraB: imgPlacaCaraBUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraBUrl,
      imagenEsquema: imgEsquemaUrl,
      componentes: componentes
    } : (sectores[origen] || {
      nombre: destino,
      imagenCaraA: '',
      imagenCaraB: '',
      imagenEsquema: '',
      componentes: []
    });

    const copia = { ...sectores };
    delete copia[origen];
    copia[destino] = {
      ...datosOrigen,
      nombre: destino
    };

    setSectores(copia);

    if (esActivo) {
      setSectorPlaca(destino);
      if (onCambios) {
        onCambios({
          sectores: copia,
          sector: destino,
          componentes: datosOrigen.componentes,
          imagenPlacaCaraA: datosOrigen.imagenCaraA,
          imagenPlacaCaraB: datosOrigen.imagenCaraB,
          imagenEsquema: datosOrigen.imagenEsquema
        });
      }
    } else {
      if (onCambios) {
        onCambios({
          sectores: copia,
          sector: sectorPlaca,
          componentes: componentes,
          imagenPlacaCaraA: imgPlacaCaraAUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraAUrl,
          imagenPlacaCaraB: imgPlacaCaraBUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraBUrl,
          imagenEsquema: imgEsquemaUrl
        });
      }
    }

    setModalReasignarSector(false);
    setBannerReasignarCerrado(true);
    playBeep();
  };

  // Conmuta de sector de forma segura preservando fotos y SMDs de cada área
  const cambiarSector = (nuevoNombreSector, caraObjetivo = null) => {
    if (!nuevoNombreSector) return;
    if (nuevoNombreSector === sectorPlaca) {
      if (caraObjetivo) setCaraPlaca(caraObjetivo);
      return;
    }

    // Si el sector actual tiene foto o componentes y el sector destino no tiene datos aún, ofrecer moverlos
    const tieneDatosActual = (componentes && componentes.length > 0) || (imgPlacaCaraAUrl && imgPlacaCaraAUrl !== IMAGEN_PREDETERMINADA) || (imgPlacaCaraBUrl && imgPlacaCaraBUrl !== IMAGEN_PREDETERMINADA);
    const destinoExistente = sectores[nuevoNombreSector];
    const destinoTieneDatos = destinoExistente && (
      (destinoExistente.componentes && destinoExistente.componentes.length > 0) ||
      (destinoExistente.imagenCaraA && destinoExistente.imagenCaraA !== IMAGEN_PREDETERMINADA) ||
      (destinoExistente.imagenCaraB && destinoExistente.imagenCaraB !== IMAGEN_PREDETERMINADA)
    );

    if (tieneDatosActual && !destinoTieneDatos) {
      const deseaMover = window.confirm(
        `Has seleccionado "${nuevoNombreSector}".\n\nEl sector actual ("${sectorPlaca}") tiene fotos o componentes mapeados.\n\n¿Deseas REASIGNAR y MOVER los datos actuales a "${nuevoNombreSector}"?\n\n• Pulsa ACEPTAR si subiste la foto creyendo estar en ${nuevoNombreSector}.\n• Pulsa CANCELAR si deseas abrir ${nuevoNombreSector} como un sector nuevo y vacío.`
      );
      if (deseaMover) {
        reasignarSector(sectorPlaca, nuevoNombreSector);
        if (caraObjetivo) setCaraPlaca(caraObjetivo);
        return;
      }
    }

    // 1. Snapshot del sector que estamos abandonando
    const sectoresActualizados = {
      ...sectores,
      [sectorPlaca]: {
        nombre: sectorPlaca,
        imagenCaraA: imgPlacaCaraAUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraAUrl,
        imagenCaraB: imgPlacaCaraBUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraBUrl,
        imagenEsquema: imgEsquemaUrl,
        componentes: componentes
      }
    };

    // 2. Obtener datos del sector destino (o inicializarlo limpio si es nuevo)
    const destino = sectoresActualizados[nuevoNombreSector] || {
      nombre: nuevoNombreSector,
      imagenCaraA: '',
      imagenCaraB: '',
      imagenEsquema: '',
      componentes: []
    };

    sectoresActualizados[nuevoNombreSector] = destino;
    setSectores(sectoresActualizados);

    // 3. Cargar en estados reactivos del visor
    setSectorPlaca(nuevoNombreSector);
    setImgPlacaCaraAUrl(destino.imagenCaraA || IMAGEN_PREDETERMINADA);
    setImgPlacaCaraBUrl(destino.imagenCaraB || '');
    setImgEsquemaUrl(destino.imagenEsquema || '');
    setComponentes(Array.isArray(destino.componentes) ? destino.componentes : []);
    if (caraObjetivo) {
      setCaraPlaca(caraObjetivo);
    }
    setSelectedCompId(null);
    setSelectedPadId('1');

    // 4. Notificar cambios hacia la app
    if (onCambios) {
      onCambios({
        sectores: sectoresActualizados,
        sector: nuevoNombreSector,
        componentes: Array.isArray(destino.componentes) ? destino.componentes : [],
        imagenPlacaCaraA: destino.imagenCaraA || '',
        imagenPlacaCaraB: destino.imagenCaraB || '',
        imagenEsquema: destino.imagenEsquema || ''
      });
    }
  };

  // Eliminar un sector
  const eliminarSector = (nombreAEliminar) => {
    if (Object.keys(sectores).length <= 1) {
      alert('Debe existir al menos un sector en la placa.');
      return;
    }
    if (window.confirm(`¿Estás seguro de eliminar el sector "${nombreAEliminar}" y sus componentes?`)) {
      const copia = { ...sectores };
      delete copia[nombreAEliminar];
      setSectores(copia);
      if (sectorPlaca === nombreAEliminar) {
        const primerDisp = Object.keys(copia)[0];
        cambiarSector(primerDisp);
      }
    }
  };

  // Metadatos de todos los sectores registrados en memoria
  const listaSectoresRegistrados = useMemo(() => {
    return Object.keys(sectores).map(key => {
      const sec = sectores[key] || {};
      const esActual = key === sectorPlaca;
      const comps = esActual ? componentes : (Array.isArray(sec.componentes) ? sec.componentes : []);
      const imgA = esActual ? imgPlacaCaraAUrl : (sec.imagenCaraA || '');
      const imgB = esActual ? imgPlacaCaraBUrl : (sec.imagenCaraB || '');
      const hasImgA = imgA && imgA !== IMAGEN_PREDETERMINADA && imgA !== '';
      const hasImgB = imgB && imgB !== IMAGEN_PREDETERMINADA && imgB !== '';
      const compsA = comps.filter(c => (c.cara || 'A') === 'A').length;
      const compsB = comps.filter(c => (c.cara || 'A') === 'B').length;
      const tieneDatos = comps.length > 0 || hasImgA || hasImgB;

      return {
        nombre: key,
        compsTotal: comps.length,
        compsA,
        compsB,
        hasImgA,
        hasImgB,
        tieneDatos,
        esActual
      };
    });
  }, [sectores, sectorPlaca, componentes, imgPlacaCaraAUrl, imgPlacaCaraBUrl]);

  // Sectores verdaderamente mapeados / disponibles (con datos o actualmente seleccionado)
  const sectoresDisponibles = useMemo(() => {
    return listaSectoresRegistrados.filter(s => s.tieneDatos || s.esActual);
  }, [listaSectoresRegistrados]);

  // Información del sector actualmente visible en pantalla
  const sectorActivoInfo = useMemo(() => {
    return listaSectoresRegistrados.find(s => s.nombre === sectorPlaca) || {
      nombre: sectorPlaca,
      compsTotal: componentes.length,
      compsA: componentes.filter(c => (c.cara || 'A') === 'A').length,
      compsB: componentes.filter(c => (c.cara || 'A') === 'B').length,
      hasImgA: activeImgPlacaUrl !== IMAGEN_PREDETERMINADA,
      hasImgB: !!imgPlacaCaraBUrl,
      tieneDatos: componentes.length > 0 || (activeImgPlacaUrl !== IMAGEN_PREDETERMINADA)
    };
  }, [listaSectoresRegistrados, sectorPlaca, componentes, activeImgPlacaUrl, imgPlacaCaraBUrl]);

  return (
    <div style={{ ...styles.container, ...(fullscreen ? { borderRadius: 0, border: 'none' } : {}) }}>
      {/* 1. BARRA SUPERIOR: HERRAMIENTAS, ESCALAS, AUTOHOLD Y BÚSQUEDA */}
      <div style={styles.header}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.95rem', fontWeight: 'bold', color: '#60a5fa', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Map size={18} /> BOARDVIEW PRO
          </span>
          {nombreModelo && (
            <span style={{ fontSize: '0.78rem', padding: '3px 10px', borderRadius: '6px', background: '#111827', color: '#00ffff', fontWeight: 'bold', border: '1px solid #374151', letterSpacing: '0.03em' }}>
              📱 {nombreModelo.toUpperCase()}
            </span>
          )}

          {/* PANEL INTEGRADO: SECTOR Y CARA DE LA PLACA */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: 'linear-gradient(135deg, #0b0f19, #111827)',
            padding: '3px 8px',
            borderRadius: '8px',
            border: '1.5px solid #38bdf8',
            boxShadow: '0 0 12px rgba(56, 189, 248, 0.2)'
          }}>
            {/* Selector de Sector / Zona */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ fontSize: '0.65rem', color: '#9ca3af', fontWeight: 'bold' }}>📍 SECTOR:</span>
              <select
                value={sectorPlaca}
                onChange={(e) => {
                  if (e.target.value === '__custom__') {
                    const custom = window.prompt("Ingresa el nombre del nuevo sector o área de la placa (ej: Backlight LCD):", "");
                    if (custom && custom.trim()) cambiarSector(custom.trim());
                  } else {
                    cambiarSector(e.target.value);
                  }
                }}
                style={{
                  background: '#111827',
                  color: '#00ffff',
                  border: '1px solid #374151',
                  borderRadius: '5px',
                  padding: '3px 8px',
                  fontSize: '0.73rem',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  maxWidth: '185px'
                }}
                title="Seleccionar sector o sección de la placa base"
              >
                <optgroup label="📐 VISTA GENERAL (MACRO)">
                  <option value="Placa Completa">
                    📐 Placa Completa {sectores['Placa Completa']?.componentes?.length ? `(${sectores['Placa Completa'].componentes.length} SMD)` : ''}
                  </option>
                </optgroup>

                <optgroup label="🟢 SECTORES MAPEADOS EN ESTE MODELO">
                  {sectoresDisponibles
                    .filter(sec => sec.nombre !== 'Placa Completa')
                    .map(sec => (
                      <option key={sec.nombre} value={sec.nombre}>
                        🔍 {sec.nombre} (A: {sec.compsA} | B: {sec.compsB}{sec.hasImgA || sec.hasImgB ? ' · 📷' : ''})
                      </option>
                    ))}
                </optgroup>

                <optgroup label="➕ MAPEAR NUEVA SECCIÓN...">
                  {SECTORES_PRESET
                    .filter(p => p !== 'Placa Completa' && !sectoresDisponibles.some(d => d.nombre === p))
                    .map(p => (
                      <option key={p} value={p}>
                        ⚪ {p} (Sin mapear)
                      </option>
                    ))}
                  <option value="__custom__">✏️ + Escribir nuevo sector...</option>
                </optgroup>
              </select>

              {/* Botón directo de Reasignar Sector (solo en Modo Estudio) */}
              {puedeEditarMapa && (
                <button
                  type="button"
                  onClick={() => {
                    setSectorModalOrigen(sectorPlaca);
                    setSectorDestinoInput(sectorPlaca === 'Placa Completa' ? 'Backlight / Pantalla LCD' : '');
                    setModalReasignarSector(true);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '3px',
                    background: '#1f2937',
                    border: '1px solid #3b82f6',
                    color: '#60a5fa',
                    padding: '3px 7px',
                    borderRadius: '5px',
                    fontSize: '0.7rem',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    transition: 'all 0.15s'
                  }}
                  title="Reasignar o renombrar este sector (mover fotos y componentes a otro sector sin perderlos)"
                >
                  <Edit3 size={12} /> Reasignar
                </button>
              )}
            </div>

            {/* Selector de Cara integrado al sector activo */}
            <div style={{ display: 'flex', background: '#0b0f19', padding: '2px', borderRadius: '6px', border: '1px solid #374151' }}>
              <button
                type="button"
                onClick={() => {
                  setCaraPlaca('A');
                  const compA = componentes.find(c => (c.cara || 'A') === 'A');
                  if (compA) { setSelectedCompId(compA.id); setSelectedPadId('1'); }
                  else { setSelectedCompId(null); }
                }}
                style={{
                  padding: '3px 8px',
                  borderRadius: '5px',
                  border: 'none',
                  background: caraPlaca === 'A' ? 'linear-gradient(135deg, #2563eb, #3b82f6)' : 'transparent',
                  color: caraPlaca === 'A' ? '#ffffff' : '#9ca3af',
                  fontWeight: 'bold',
                  fontSize: '0.72rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  boxShadow: caraPlaca === 'A' ? '0 0 8px rgba(59,130,246,0.6)' : 'none',
                  transition: 'all 0.15s'
                }}
                title={`Ver Cara A del sector "${sectorPlaca}"`}
              >
                🅰️ Cara A {sectorActivoInfo.compsA > 0 ? `(${sectorActivoInfo.compsA})` : ''} {sectorActivoInfo.hasImgA ? '📷' : ''}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCaraPlaca('B');
                  const compB = componentes.find(c => c.cara === 'B');
                  if (compB) { setSelectedCompId(compB.id); setSelectedPadId('1'); }
                  else { setSelectedCompId(null); }
                }}
                style={{
                  padding: '3px 8px',
                  borderRadius: '5px',
                  border: 'none',
                  background: caraPlaca === 'B' ? 'linear-gradient(135deg, #7c3aed, #8b5cf6)' : 'transparent',
                  color: caraPlaca === 'B' ? '#ffffff' : '#9ca3af',
                  fontWeight: 'bold',
                  fontSize: '0.72rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  boxShadow: caraPlaca === 'B' ? '0 0 8px rgba(139,92,246,0.6)' : 'none',
                  transition: 'all 0.15s'
                }}
                title={`Ver Cara B del sector "${sectorPlaca}"`}
              >
                🅱️ Cara B {sectorActivoInfo.compsB > 0 ? `(${sectorActivoInfo.compsB})` : ''} {sectorActivoInfo.hasImgB ? '📷' : ''}
              </button>
            </div>

            {/* Badge visual claro y explícito: CARA + SECTOR (contextual) */}
            <span style={{
              fontSize: '0.71rem',
              padding: '2px 8px',
              borderRadius: '5px',
              background: sectorActivoInfo.tieneDatos ? 'rgba(16, 185, 129, 0.15)' : 'rgba(56, 189, 248, 0.12)',
              color: sectorActivoInfo.tieneDatos ? '#34d399' : '#38bdf8',
              border: `1px solid ${sectorActivoInfo.tieneDatos ? 'rgba(16, 185, 129, 0.4)' : 'rgba(56, 189, 248, 0.3)'}`,
              fontWeight: 'bold',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}>
              {sectorPlaca === 'Placa Completa' ? (
                <>
                  <span style={{ color: '#00ffff' }}>📐 Placa Completa</span>
                  <span style={{ opacity: 0.6 }}>·</span>
                  <span style={{ color: caraPlaca === 'A' ? '#60a5fa' : '#c084fc' }}>Cara {caraPlaca} (Macro)</span>
                </>
              ) : (
                <>
                  <span style={{ color: caraPlaca === 'A' ? '#60a5fa' : '#c084fc' }}>Cara {caraPlaca}</span>
                  <span style={{ opacity: 0.6 }}>·</span>
                  <span style={{ color: '#00ffff' }}>🔍 {sectorPlaca}</span>
                </>
              )}
              <span style={{ fontSize: '0.62rem', opacity: 0.85 }}>({sectorActivoInfo.tieneDatos ? '🟢 Mapeado' : '⚪ Sin datos'})</span>
            </span>

            {/* Botón Explorador Modal */}
            <button
              type="button"
              onClick={() => setModalExploradorSectores(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                background: '#1f2937',
                border: '1px solid #4b5563',
                color: '#38bdf8',
                padding: '3px 8px',
                borderRadius: '5px',
                fontSize: '0.7rem',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
              title="Abrir explorador detallado de sectores y caras"
            >
              <FolderOpen size={13} /> Explorador
            </button>
          </div>

          <div style={styles.divider} />

          {/* Selector de Modo: Solo Ver | Diagnóstico | Estudio */}
          <div style={{ display: 'flex', background: '#0b0f19', padding: '2px', borderRadius: '8px', border: '1px solid #374151' }}>
            <button
              type="button"
              onClick={() => cambiarModoOperacion('vista')}
              style={{
                padding: '4px 9px',
                borderRadius: '6px',
                border: 'none',
                background: esModoVista ? 'linear-gradient(135deg, #0891b2, #06b6d4)' : 'transparent',
                color: esModoVista ? '#04121d' : '#9ca3af',
                fontWeight: 'bold',
                fontSize: '0.7rem',
                cursor: 'pointer'
              }}
              title="Vista Limpia: placa al 100% sin menús ni formularios de edición"
            >
              👁️ Solo Ver
            </button>
            <button
              type="button"
              onClick={() => cambiarModoOperacion('diagnostico')}
              style={{
                padding: '4px 9px',
                borderRadius: '6px',
                border: 'none',
                background: esModoDiagnostico ? 'linear-gradient(135deg, #0284c7, #38bdf8)' : 'transparent',
                color: esModoDiagnostico ? '#04121d' : '#9ca3af',
                fontWeight: 'bold',
                fontSize: '0.7rem',
                cursor: 'pointer'
              }}
              title="Modo Diagnóstico: protege la plantilla Golden y mide con multímetro USB / teclado"
            >
              🩺 Diagnóstico
            </button>
            {puedeEditar && (
              <button
                type="button"
                onClick={() => cambiarModoOperacion('mapeo')}
                style={{
                  padding: '4px 9px',
                  borderRadius: '6px',
                  border: 'none',
                  background: puedeEditarMapa ? 'linear-gradient(135deg, #059669, #10b981)' : 'transparent',
                  color: puedeEditarMapa ? '#ffffff' : '#9ca3af',
                  fontWeight: 'bold',
                  fontSize: '0.7rem',
                  cursor: 'pointer'
                }}
                title="Estudio de Edición: dibuja SMD, Peine FPC, sube fotos y guarda en la nube"
              >
                🛠️ Estudio
              </button>
            )}
          </div>

          {/* Controles compactos exclusivos para Modo Solo Ver (sin 2da barra) */}
          {esModoVista && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                onClick={() => setModoHilos(prev => prev === 'activo' ? 'todos' : (prev === 'todos' ? 'off' : 'activo'))}
                style={{
                  ...styles.imgBtn,
                  backgroundColor: modoHilos === 'off' ? '#111827' : (modoHilos === 'todos' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(6, 182, 212, 0.18)'),
                  borderColor: modoHilos === 'off' ? '#374151' : (modoHilos === 'todos' ? '#10b981' : '#06b6d4'),
                  color: modoHilos === 'off' ? '#9ca3af' : (modoHilos === 'todos' ? '#34d399' : '#22d3ee'),
                  fontWeight: 'bold'
                }}
                title="Alternar Hilos Borneo (Red Activa / Todas / Off)"
              >
                🔗 Hilos: {modoHilos === 'activo' ? 'Activa' : (modoHilos === 'todos' ? 'Todas' : 'Off')}
              </button>
              {Boolean(imgEsquemaUrl) && (
                <button
                  type="button"
                  onClick={() => setCapaActiva(prev => prev === 'placa' ? 'esquema' : 'placa')}
                  style={{
                    ...styles.imgBtn,
                    backgroundColor: capaActiva === 'esquema' ? 'rgba(139, 92, 246, 0.25)' : '#1f2937',
                    borderColor: capaActiva === 'esquema' ? '#8b5cf6' : '#374151',
                    color: capaActiva === 'esquema' ? '#c4b5fd' : '#e5e7eb',
                    fontWeight: 'bold'
                  }}
                  title="Alternar entre Foto de Placa y Diagrama Esquemático"
                >
                  {capaActiva === 'placa' ? '🗺️ Ver Esquema' : '📸 Ver Placa'}
                </button>
              )}
            </div>
          )}

          {/* Selector de Herramientas (Oculto en Modo Solo Ver) */}
          {!esModoVista && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '3px', background: '#111827', padding: '3px 4px', borderRadius: '8px', border: '1px solid #374151' }}>
            <button
              onClick={() => { setTool('select'); setDrawingStep(0); }}
              style={{
                ...styles.toolBtn,
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                background: tool === 'select' ? '#2563eb' : 'transparent',
                color: tool === 'select' ? '#ffffff' : '#9ca3af',
                boxShadow: tool === 'select' ? '0 0 8px rgba(37,99,235,0.6)' : 'none'
              }}
              title="Puntero de selección (Haz clic para seleccionar componentes o pins)"
            >
              <MousePointer size={13} /> Puntero
            </button>
            {puedeEditarMapa && (
              <button
                onClick={() => {
                  if (tool === 'drawSMD') {
                    setTool('select');
                    setDrawingStep(0);
                  } else {
                    setTool('drawSMD');
                    setDrawingStep(0);
                  }
                }}
                style={{
                  ...styles.toolBtn,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: tool === 'drawSMD' ? 'rgba(245, 158, 11, 0.25)' : 'transparent',
                  color: tool === 'drawSMD' ? '#fbbf24' : '#9ca3af',
                  border: tool === 'drawSMD' ? '1px solid #f59e0b' : '1px solid transparent',
                  boxShadow: tool === 'drawSMD' ? '0 0 10px rgba(245, 158, 11, 0.6)' : 'none',
                  animation: tool === 'drawSMD' ? 'pulseDrawBtn 1.6s infinite' : 'none'
                }}
                title="Dibujar Componente SMD (Haz clic para alternar o presiona ESC para salir)"
              >
                <Edit3 size={13} /> {tool === 'drawSMD' ? '✏️ Dibujando SMD' : '+ Dibujar SMD'}
              </button>
            )}
            <button
              onClick={() => { setTool('pan'); setDrawingStep(0); }}
              style={{
                ...styles.toolBtn,
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                background: tool === 'pan' ? '#7c3aed' : 'transparent',
                color: tool === 'pan' ? '#ffffff' : '#9ca3af',
                boxShadow: tool === 'pan' ? '0 0 8px rgba(124,58,237,0.6)' : 'none'
              }}
              title="Arrastrar / Panear lienzo (Mover vista)"
            >
              <Move size={13} /> Mover
            </button>

            {/* Separador sutil */}
            <div style={{ width: '1px', height: '18px', background: '#374151', margin: '0 2px' }} />

            {/* Botones Deshacer y Rehacer */}
            <button
              onClick={deshacer}
              disabled={historialComps.length === 0}
              style={{
                ...styles.toolBtn,
                padding: '4px 7px',
                color: historialComps.length > 0 ? '#38bdf8' : '#4b5563',
                cursor: historialComps.length > 0 ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                gap: '3px'
              }}
              title="Deshacer cambio en componentes (Ctrl + Z)"
            >
              <RotateCcw size={13} /> <span style={{ fontSize: '0.66rem' }}>Ctrl+Z</span>
            </button>
            <button
              onClick={rehacer}
              disabled={futuroComps.length === 0}
              style={{
                ...styles.toolBtn,
                padding: '4px 7px',
                color: futuroComps.length > 0 ? '#38bdf8' : '#4b5563',
                cursor: futuroComps.length > 0 ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                gap: '3px'
              }}
              title="Rehacer cambio en componentes (Ctrl + Y)"
            >
              <RotateCw size={13} /> <span style={{ fontSize: '0.66rem' }}>Ctrl+Y</span>
            </button>
          </div>
          )}

          {tool === 'drawSMD' && puedeEditarMapa && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', animation: 'fadeIn 0.3s', background: '#0f172a', padding: '3px 8px', borderRadius: '8px', border: '1px solid #f59e0b', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.7rem', color: '#fbbf24', fontWeight: 'bold' }}>Dibujar:</span>
              <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap' }}>
                {[
                  { id: 'Capacitor', label: '⚡ Cap (C)', desc: '2 Pines - Filtro Pad 2 GND', color: '#38bdf8' },
                  { id: 'Bobina', label: '🌀 Bobina (L)', desc: '2 Pines - Serie (Sin GND)', color: '#10b981' },
                  { id: 'Diodo', label: '🔺 Diodo (D)', desc: '2 Pines - Serie Ánodo/Cátodo', color: '#f59e0b' },
                  { id: 'Resistencia', label: '🟣 Res (R)', desc: '2 Pines - Serie (Sin GND)', color: '#c084fc' },
                  { id: 'Pin_FPC', label: '📍 Pin FPC', desc: '1 Solo Pin Rectangular', color: '#06b6d4' },
                  { id: 'Peine_FPC', label: '🔌 Peine FPC', desc: 'Genera conector completo (1 o 2 filas) arrastrando un rectángulo', color: '#2dd4bf' },
                  { id: 'TestPoint', label: '⭕ TestPoint', desc: '1 Solo Pin Circular (Punto dorado)', color: '#eab308' },
                  { id: 'Transistor', label: '🔲 Trans (Q)', desc: '3 Pines (SOT-23 / 2E)', color: '#ec4899' }
                ].map(item => {
                  const isSel = tipoDrawing === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTipoDrawing(item.id);
                        setDrawingStep(0);
                        setPad1Temp(null);
                        setPad2Temp(null);
                      }}
                      style={{
                        padding: '3px 7px',
                        borderRadius: '5px',
                        border: isSel ? `1px solid ${item.color}` : '1px solid #334155',
                        background: isSel ? `${item.color}22` : '#1e293b',
                        color: isSel ? item.color : '#94a3b8',
                        fontSize: '0.67rem',
                        fontWeight: isSel ? 'bold' : 'normal',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                      title={`${item.label} - ${item.desc}`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
              {tipoDrawing === 'Peine_FPC' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '1px 6px', background: '#111827', borderRadius: '5px', border: '1px solid #0d9488' }}>
                  <span style={{ fontSize: '0.65rem', color: '#2dd4bf', fontWeight: 'bold' }}>Pines:</span>
                  <input
                    type="number"
                    min="2"
                    max="80"
                    value={peineFpcPines}
                    onChange={(e) => setPeineFpcPines(Math.max(2, Math.min(80, parseInt(e.target.value) || 2)))}
                    style={{ ...styles.numInput, width: '40px' }}
                    title="Cantidad total de pines del conector FPC"
                  />
                  <select
                    value={peineFpcFilas}
                    onChange={(e) => setPeineFpcFilas(parseInt(e.target.value))}
                    style={{ background: '#1f2937', color: '#e5e7eb', border: '1px solid #374151', borderRadius: '4px', fontSize: '0.66rem', padding: '2px 4px' }}
                    title="Distribución en 1 o 2 filas"
                  >
                    <option value={2}>2 filas</option>
                    <option value={1}>1 fila</option>
                  </select>
                </div>
              )}
              <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.66rem', color: dibujoContinuo ? '#fbbf24' : '#9ca3af', cursor: 'pointer', marginLeft: '4px' }} title="Mantener herramienta activa tras crear cada componente (sal con ESC)">
                <input
                  type="checkbox"
                  checked={dibujoContinuo}
                  onChange={(e) => setDibujoContinuo(e.target.checked)}
                />
                Ráfaga
              </label>
            </div>
          )}

          <div style={styles.divider} />

          {/* Selector de Escalas de Medición (Diodo, Voltios, uA, Ohmios) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#111827', padding: '3px 4px', borderRadius: '8px', border: '1px solid #374151' }}>
            <span style={{ fontSize: '0.68rem', color: '#9ca3af', fontWeight: 'bold', marginLeft: '4px', display: 'flex', alignItems: 'center', gap: '3px' }}>
              <Gauge size={13} /> Escala:
            </span>
            {ESCALAS_CONFIG.map(esc => {
              const isSelected = activeScale === esc.id;
              return (
                <button
                  key={esc.id}
                  onClick={() => seleccionarEscala(esc.id)}
                  style={{
                    padding: '4px 9px',
                    borderRadius: '5px',
                    border: isSelected ? `1.5px solid ${esc.border}` : '1px solid transparent',
                    background: isSelected ? esc.color : 'transparent',
                    color: isSelected ? '#ffffff' : '#9ca3af',
                    fontWeight: 'bold',
                    fontSize: '0.72rem',
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    boxShadow: isSelected ? `0 0 8px ${esc.color}66` : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '3px'
                  }}
                  title={`Gira el dial del multímetro a ${esc.label} y haz clic aquí`}
                >
                  {esc.label}
                </button>
              );
            })}
          </div>

          <div style={styles.divider} />

          {/* Botones de AutoHold y Medición Guiada (ocultos en Modo Solo Ver) */}
          {!esModoVista && (
            <>
              <button
                onClick={() => setAutoHoldActivo(!autoHoldActivo)}
                style={{
                  ...styles.btn,
                  backgroundColor: autoHoldActivo ? 'rgba(16, 185, 129, 0.2)' : '#1f2937',
                  color: autoHoldActivo ? '#10b981' : '#9ca3af',
                  border: autoHoldActivo ? '1px solid #10b981' : '1px solid #374151',
                  boxShadow: autoHoldActivo ? '0 0 10px rgba(16,185,129,0.4)' : 'none'
                }}
                title="Captura automática de multímetro al estabilizar y auto-avance"
              >
                <Zap size={14} /> {autoHoldActivo ? 'HOLD ON' : 'HOLD'}
              </button>

              {/* Botón de Iniciar Flujo de Medición Guiada */}
              <button
                onClick={iniciarMedicionGuiada}
                style={{
                  ...styles.btn,
                  backgroundColor: modoMedicionGuiada ? '#10b981' : '#3b82f6',
                  color: '#ffffff',
                  boxShadow: modoMedicionGuiada ? '0 0 10px rgba(16,185,129,0.5)' : 'none'
                }}
                title="Recorrer componentes en el orden creado para medir"
              >
                <Play size={13} /> {modoMedicionGuiada ? 'Medición Activa' : 'Medir en Orden'}
              </button>
            </>
          )}

          {/* Botón de Bandeja FPC (solo en Modo Estudio) */}
          {puedeEditarMapa && conectoresFpc.length > 0 && (
            <button
              onClick={() => {
                const nuevoEstado = !drawerFpcAbierto;
                setDrawerFpcAbierto(nuevoEstado);
                if (nuevoEstado && modoMedicionGuiada) {
                  setModoMedicionGuiada(false);
                }
              }}
              style={{
                ...styles.btn,
                backgroundColor: drawerFpcAbierto ? '#0284c7' : '#1e293b',
                color: drawerFpcAbierto ? '#ffffff' : '#38bdf8',
                border: '1px solid #0284c7'
              }}
              title="Abrir bandeja visual de pines FPC para vincular y estampar mediciones"
            >
              <Layers size={13} /> Bandeja FPC ({conectoresFpc.length})
            </button>
          )}

          <div style={styles.divider} />

          {/* Buscador Rápido */}
          <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', alignItems: 'center', backgroundColor: '#111827', border: '1px solid #374151', borderRadius: '6px', padding: '2px 8px' }}>
              <Search size={14} color="#9ca3af" />
              <input
                type="text"
                placeholder="Buscar componente o net..."
                value={busqueda}
                onChange={(e) => { setBusqueda(e.target.value); setMostrarResultadosBusqueda(true); }}
                onFocus={() => setMostrarResultadosBusqueda(true)}
                style={styles.searchInput}
              />
              {busqueda && (
                <button onClick={() => { setBusqueda(''); setMostrarResultadosBusqueda(false); }} style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: 0 }}>
                  <X size={13} />
                </button>
              )}
            </div>

            {mostrarResultadosBusqueda && resultadosBusqueda.length > 0 && (
              <div style={styles.searchResultsDropdown}>
                {resultadosBusqueda.map(c => (
                  <div
                    key={c.id}
                    onClick={() => centrarEnComponente(c)}
                    style={styles.searchResultItem}
                  >
                    <div>
                      <strong style={{ color: '#00ffff' }}>{c.nombre}</strong>
                      <span style={{ fontSize: '0.7rem', color: '#9ca3af', marginLeft: '6px' }}>({c.tipo})</span>
                    </div>
                    <div style={{ fontSize: '0.65rem', color: '#6b7280' }}>
                      {c.pads.map(p => p.netName).join(' · ')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Acciones de Guardado (Modo Mapeo) o Acciones de Prueba (Modo Diagnóstico) y Cierre */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {!esModoVista && (modoOperacion === 'diagnostico' ? (
            <>
              <button
                type="button"
                onClick={limpiarMedicionesPrueba}
                style={{ ...styles.btn, backgroundColor: '#1f2937', color: '#f87171', border: '1px solid #374151', fontSize: '0.72rem' }}
                title="Borrar todas las mediciones de prueba de esta placa para empezar otra"
              >
                🧹 Limpiar Pruebas
              </button>
              {puedeEditar && (
                <button
                  type="button"
                  onClick={promoverMedicionesAPlacaBuena}
                  style={{ ...styles.btn, backgroundColor: '#0284c7', color: '#fff', fontSize: '0.72rem' }}
                  title={`Copiar las mediciones actuales de ${activeScale.toUpperCase()} como valores de Referencia (Placa Buena)`}
                >
                  ⬆ Pasar a Placa Buena
                </button>
              )}
            </>
          ) : (
            <>
              {ultimaSincronizacion && (
                <span style={{ fontSize: '0.7rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Check size={12} /> Sincronizado
                </span>
              )}
              {onGuardar && puedeEditarMapa && (
                <button
                  onClick={async () => {
                    const sectoresConsolidados = {
                      ...sectores,
                      [sectorPlaca]: {
                        nombre: sectorPlaca,
                        imagenCaraA: imgPlacaCaraAUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraAUrl,
                        imagenCaraB: imgPlacaCaraBUrl === IMAGEN_PREDETERMINADA ? '' : imgPlacaCaraBUrl,
                        imagenEsquema: imgEsquemaUrl,
                        componentes: componentes
                      }
                    };
                    const res = await onGuardar({
                      sectores: sectoresConsolidados,
                      componentes,
                      imagenPlacaCaraA: imgPlacaCaraAUrl,
                      imagenPlacaCaraB: imgPlacaCaraBUrl,
                      imagenEsquema: imgEsquemaUrl,
                      sector: sectorPlaca
                    });
                    if (res && res.ok) {
                      setAvisoHudInline({
                        tipo: 'exito',
                        texto: `☁️ Boardview guardado (${res.sector} · A: ${res.compsA} | B: ${res.compsB})`
                      });
                    } else if (res && res.ok === false) {
                      setAvisoHudInline({
                        tipo: 'alerta',
                        texto: `⚠️ Sin nube (${res.error}). Respaldado en este navegador.`
                      });
                    }
                  }}
                  disabled={guardando}
                  style={{
                    ...styles.btn,
                    backgroundColor: cambiosPendientes ? '#d97706' : '#10b981',
                    color: '#fff',
                    boxShadow: cambiosPendientes ? '0 0 10px rgba(217,119,6,0.3)' : 'none'
                  }}
                >
                  <Save size={14} />
                  {guardando ? 'Guardando...' : 'Guardar Boardview'}
                </button>
              )}
            </>
          ))}
          {onCerrar && (
            <button
              onClick={onCerrar}
              style={styles.closeFullscreenBtn}
              title="Cerrar pantalla completa"
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {/* 2. BARRA COMPACTA DE CAPAS, HILOS BORNEO Y MATRIZ (Oculta en Modo Solo Ver) */}
      {!esModoVista && (
      <div style={{ ...styles.layerBar, position: 'relative', zIndex: 40 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>

          {/* Selector rápido Foto / Esquema */}
          <div style={{ display: 'flex', background: '#111827', padding: '2px', borderRadius: '6px', border: '1px solid #374151' }}>
            <button
              onClick={() => setCapaActiva('placa')}
              style={{ ...styles.capaBtn, ...(capaActiva === 'placa' && styles.capaBtnActive) }}
              title={`Capa de Imagen de Placa: Cara ${caraPlaca} del sector "${sectorPlaca}"`}
            >
              📸 Foto Placa
            </button>
            <button
              onClick={() => setCapaActiva('esquema')}
              style={{ ...styles.capaBtn, ...(capaActiva === 'esquema' && styles.capaBtnActive) }}
              title={`Capa de Diagrama Esquemático del sector "${sectorPlaca}"`}
            >
              🗺️ Esquema
            </button>
          </div>

          {/* Popover Compacto de Capas / Fotos / Opacidad */}
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => { setPopoverCapasAbierto(prev => !prev); setPopoverMatrizAbierto(false); }}
              style={{
                ...styles.imgBtn,
                backgroundColor: popoverCapasAbierto ? '#1e3a8a' : '#1f2937',
                borderColor: popoverCapasAbierto ? '#3b82f6' : '#374151',
                color: popoverCapasAbierto ? '#93c5fd' : '#e5e7eb'
              }}
              title="Gestionar foto, esquema, opacidad y subida de imágenes"
            >
              <ImageIcon size={12} /> {comprimiendoImagen ? 'Subiendo...' : 'Capas / Fotos'} ▾
            </button>

            {popoverCapasAbierto && (
              <div style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                left: 0,
                zIndex: 200,
                width: '320px',
                backgroundColor: '#0f172a',
                border: '1px solid #334155',
                borderRadius: '10px',
                padding: '12px',
                boxShadow: '0 14px 35px rgba(0,0,0,0.75)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1e293b', paddingBottom: '6px' }}>
                  <strong style={{ fontSize: '0.75rem', color: '#38bdf8' }}>
                    {capaActiva === 'placa' ? `📸 Foto Placa (Cara ${caraPlaca})` : '🗺️ Capa Esquemático'}
                  </strong>
                  <button type="button" onClick={() => setPopoverCapasAbierto(false)} style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: 0 }}>
                    <X size={14} />
                  </button>
                </div>

                {capaActiva === 'placa' ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <label style={styles.checkboxLabel}>
                        <input type="checkbox" checked={showPlaca} onChange={(e) => setShowPlaca(e.target.checked)} />
                        Mostrar Foto
                      </label>
                      {showPlaca && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ fontSize: '0.65rem', color: '#9ca3af' }}>Opacidad:</span>
                          <input type="range" min="0.1" max="1.0" step="0.05" value={placaOpacity} onChange={(e) => setPlacaOpacity(parseFloat(e.target.value))} style={{ width: '75px', accentColor: '#3b82f6' }} />
                        </div>
                      )}
                    </div>

                    {puedeEditarMapa && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        <button
                          onClick={() => fileInputPlacaRef.current && fileInputPlacaRef.current.click()}
                          disabled={comprimiendoImagen || eliminandoImagen}
                          style={{ ...styles.imgBtn, opacity: (comprimiendoImagen || eliminandoImagen) ? 0.6 : 1 }}
                        >
                          <Upload size={12} /> {comprimiendoImagen ? 'Subiendo...' : 'Subir Foto'}
                        </button>
                        <button onClick={() => { setPopoverCapasAbierto(false); pedirUrlPlaca(); }} style={styles.imgBtn}>
                          <Link size={12} /> URL
                        </button>
                        <button
                          onClick={() => {
                            if (caraPlaca === 'A') setImgPlacaCaraAUrl(IMAGEN_PREDETERMINADA);
                            else setImgPlacaCaraBUrl('');
                          }}
                          style={styles.imgBtn}
                        >
                          <RotateCcw size={12} /> Predet.
                        </button>
                        {((caraPlaca === 'A' && imgPlacaCaraAUrl && imgPlacaCaraAUrl !== IMAGEN_PREDETERMINADA) || (caraPlaca === 'B' && Boolean(imgPlacaCaraBUrl))) && (
                          <button
                            onClick={eliminarFotoPlaca}
                            disabled={eliminandoImagen || comprimiendoImagen}
                            style={{ ...styles.imgBtn, color: '#f87171', borderColor: 'rgba(239,68,68,0.45)', backgroundColor: 'rgba(239,68,68,0.12)' }}
                          >
                            <Trash2 size={12} /> {eliminandoImagen ? 'Borrando...' : 'Eliminar'}
                          </button>
                        )}
                      </div>
                    )}

                    {activeImgPlacaUrl && activeImgPlacaUrl !== IMAGEN_PREDETERMINADA && (
                      <div style={{ fontSize: '0.66rem', color: '#38bdf8', background: 'rgba(56,189,248,0.08)', padding: '4px 8px', borderRadius: '5px', border: '1px solid rgba(56,189,248,0.25)' }}>
                        {esUrlFirebaseStorage(activeImgPlacaUrl) ? '☁️ Firebase Storage' : '⚡ WebP Optimizado'} · {placaSize.w}×{placaSize.h}px
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <label style={styles.checkboxLabel}>
                        <input type="checkbox" checked={showEsquema} onChange={(e) => setShowEsquema(e.target.checked)} />
                        Mostrar Esquema
                      </label>
                      {showEsquema && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ fontSize: '0.65rem', color: '#9ca3af' }}>Opacidad:</span>
                          <input type="range" min="0.1" max="1.0" step="0.05" value={esquemaOpacity} onChange={(e) => setEsquemaOpacity(parseFloat(e.target.value))} style={{ width: '75px', accentColor: '#8b5cf6' }} />
                        </div>
                      )}
                    </div>

                    {puedeEditarMapa && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        <button
                          onClick={() => fileInputEsquemaRef.current && fileInputEsquemaRef.current.click()}
                          disabled={comprimiendoImagen || eliminandoImagen}
                          style={{ ...styles.imgBtn, opacity: (comprimiendoImagen || eliminandoImagen) ? 0.6 : 1 }}
                        >
                          <Upload size={12} /> {comprimiendoImagen ? 'Subiendo...' : 'Subir Esquema'}
                        </button>
                        <button onClick={() => { setPopoverCapasAbierto(false); pedirUrlEsquema(); }} style={styles.imgBtn}>
                          <Link size={12} /> URL
                        </button>
                        {Boolean(imgEsquemaUrl) && (
                          <button
                            onClick={eliminarFotoEsquema}
                            disabled={eliminandoImagen || comprimiendoImagen}
                            style={{ ...styles.imgBtn, color: '#f87171', borderColor: 'rgba(239,68,68,0.45)', backgroundColor: 'rgba(239,68,68,0.12)' }}
                          >
                            <Trash2 size={12} /> {eliminandoImagen ? 'Borrando...' : 'Eliminar'}
                          </button>
                        )}
                      </div>
                    )}

                    {Boolean(imgEsquemaUrl) && (
                      <div style={{ fontSize: '0.66rem', color: '#c084fc', background: 'rgba(168,85,247,0.08)', padding: '4px 8px', borderRadius: '5px', border: '1px solid rgba(168,85,247,0.25)' }}>
                        {esUrlFirebaseStorage(imgEsquemaUrl) ? '☁️ Firebase Storage' : '⚡ WebP Optimizado'} · {esquemaSize.w}×{esquemaSize.h}px
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <input ref={fileInputPlacaRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={manejarArchivoImagenPlaca} />
            <input ref={fileInputEsquemaRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={manejarArchivoImagenEsquema} />
          </div>

          <div style={styles.divider} />

          {/* Toggle de Hilos Visuales estilo Borneo (Ratsnest 0-bytes) */}
          <button
            type="button"
            onClick={() => setModoHilos(prev => prev === 'activo' ? 'todos' : (prev === 'todos' ? 'off' : 'activo'))}
            style={{
              ...styles.imgBtn,
              backgroundColor: modoHilos === 'off' ? '#111827' : (modoHilos === 'todos' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(6, 182, 212, 0.18)'),
              borderColor: modoHilos === 'off' ? '#374151' : (modoHilos === 'todos' ? '#10b981' : '#06b6d4'),
              color: modoHilos === 'off' ? '#9ca3af' : (modoHilos === 'todos' ? '#34d399' : '#22d3ee'),
              fontWeight: 'bold'
            }}
            title="Hilos visuales estilo Borneo: alterna entre Red Activa, Todas las Redes o Desactivado (0 bytes extra en Firestore)"
          >
            🔗 Hilos: {modoHilos === 'activo' ? 'Red Activa' : (modoHilos === 'todos' ? 'Todas' : 'Off')}
          </button>

          {/* Filtros de Capas Vectoriales */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label style={styles.checkboxLabel} title="Contornos perimetrales de componentes SMD">
              <input type="checkbox" checked={showHitbox} onChange={(e) => setShowHitbox(e.target.checked)} />
              Bordes
            </label>
            <label style={styles.checkboxLabel}>
              <input type="checkbox" checked={showComponentNames} onChange={(e) => setShowComponentNames(e.target.checked)} />
              Nombres
            </label>
          </div>

          {/* Popover de Matriz (solo en Modo Mapeo) */}
          {puedeEditarMapa && (
            <>
              <div style={styles.divider} />
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => { setPopoverMatrizAbierto(prev => !prev); setPopoverCapasAbierto(false); }}
                  style={{
                    ...styles.imgBtn,
                    backgroundColor: matrizActiva ? 'rgba(0,255,255,0.16)' : '#1f2937',
                    borderColor: matrizActiva ? '#00ffff' : '#374151',
                    color: matrizActiva ? '#00ffff' : '#9ca3af',
                    fontWeight: matrizActiva ? 'bold' : 'normal'
                  }}
                  title="Clonar componentes en matriz (arrastrar el nodo cyan)"
                >
                  ⊞ Matriz {matrizActiva ? `(${matrizRows}×${matrizCols})` : ''} ▾
                </button>
                {popoverMatrizAbierto && (
                  <div style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    left: 0,
                    zIndex: 200,
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    boxShadow: '0 12px 30px rgba(0,0,0,0.75)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    minWidth: '190px'
                  }}>
                    <label style={styles.checkboxLabel}>
                      <input type="checkbox" checked={matrizActiva} onChange={(e) => setMatrizActiva(e.target.checked)} />
                      <span style={{ color: matrizActiva ? '#00ffff' : '#e5e7eb', fontWeight: 'bold' }}>Activar Clonado Matriz</span>
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '0.68rem', color: '#9ca3af' }}>Filas:</span>
                      <input type="number" min="1" max="20" value={matrizRows} onChange={(e) => setMatrizRows(Math.max(1, parseInt(e.target.value) || 1))} style={styles.numInput} />
                      <span style={{ color: '#6b7280', fontSize: '0.75rem' }}>×</span>
                      <span style={{ fontSize: '0.68rem', color: '#9ca3af' }}>Cols:</span>
                      <input type="number" min="1" max="20" value={matrizCols} onChange={(e) => setMatrizCols(Math.max(1, parseInt(e.target.value) || 1))} style={styles.numInput} />
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Indicador de Línea Activa */}
        {activeNetName && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: '#00ffff' }}>
            <span>Línea Activa:</span>
            <strong style={{ background: 'rgba(0,255,255,0.15)', padding: '2px 8px', borderRadius: '4px', border: '1px solid rgba(0,255,255,0.3)' }}>
              {activeNetName}
            </strong>
          </div>
        )}
      </div>
      )}

      {/* 3. AREA CENTRAL: LIENZO SVG + PANEL LATERAL */}
      <div style={{ display: 'flex', flex: 1, position: 'relative', minHeight: '500px', overflow: 'hidden' }}>

        {/* LIENZO SVG */}
        <div
          ref={svgContainerRef}
          style={{
            ...styles.canvasContainer,
            cursor: tool === 'pan' ? (isPanning ? 'grabbing' : 'grab') : (isDraggingComp ? 'move' : (pinFpcActivoParaVincular ? 'crosshair' : 'default'))
          }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={() => { setIsPanning(false); setIsDraggingComp(false); setHoveredComp(null); }}
          onContextMenu={(e) => e.preventDefault()}
        >
          {/* BANNER FLOTANTE: MODO ESTAMPADO FPC */}
          {pinFpcActivoParaVincular && (
            <div style={{
              position: 'absolute',
              top: '12px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 110,
              backgroundColor: '#042f2eed',
              backdropFilter: 'blur(8px)',
              border: '1.5px solid #2dd4bf',
              borderRadius: '8px',
              padding: '8px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              boxShadow: '0 6px 20px rgba(0,0,0,0.6)',
              color: '#fff',
              fontSize: '0.75rem',
              animation: 'fadeIn 0.2s'
            }}>
              <span>
                📍 <strong>Modo Estampado:</strong> Haz clic en un pad para asignarle el Pin {pinFpcActivoParaVincular.id} ({pinFpcActivoParaVincular.nombre})
              </span>
              <button
                type="button"
                onClick={() => setPinFpcActivoParaVincular(null)}
                style={{
                  padding: '3px 8px',
                  backgroundColor: '#1f2937',
                  color: '#f87171',
                  border: '1px solid #374151',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '0.7rem',
                  fontWeight: 'bold'
                }}
              >
                Cancelar (Esc)
              </button>
            </div>
          )}

          {/* MINI HUD FLOTANTE: MEDICIÓN GUIADA EN ORDEN */}
          {modoMedicionGuiada && (
            <div style={{
              position: 'absolute',
              top: pinFpcActivoParaVincular ? '60px' : '12px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 109,
              backgroundColor: '#0c0f18ee',
              backdropFilter: 'blur(8px)',
              border: '1.5px solid #3b82f6',
              borderRadius: '8px',
              padding: '6px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              boxShadow: '0 6px 25px rgba(0,0,0,0.7)',
              color: '#fff',
              fontSize: '0.75rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  onClick={retrocederPadMedicion}
                  style={{
                    padding: '4px 8px',
                    backgroundColor: '#1f2937',
                    color: '#e5e7eb',
                    border: '1px solid #374151',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '2px',
                    fontSize: '0.72rem',
                    fontWeight: 'bold'
                  }}
                  title="Retroceder al pad anterior (Flecha Izquierda)"
                >
                  <ChevronLeft size={14} /> Anterior
                </button>

                <button
                  type="button"
                  onClick={avanzarSiguientePadMedicion}
                  style={{
                    padding: '4px 8px',
                    backgroundColor: '#1f2937',
                    color: '#e5e7eb',
                    border: '1px solid #374151',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '2px',
                    fontSize: '0.72rem',
                    fontWeight: 'bold'
                  }}
                  title="Avanzar al siguiente pad (Flecha Derecha)"
                >
                  Siguiente <ChevronRight size={14} />
                </button>
              </div>

              {(() => {
                const idxActual = padsMediblesCaraActual.findIndex(
                  item => item.compId === selectedCompId && item.padId === selectedPadId
                );
                const total = padsMediblesCaraActual.length;
                const medidos = padsMediblesCaraActual.filter(item => item.medido).length;

                return (
                  <div style={{ textAlign: 'center', minWidth: '140px' }}>
                    <div style={{ fontWeight: 'bold', color: '#38bdf8' }}>
                      Pad {idxActual !== -1 ? idxActual + 1 : '-'} de {total}
                      <span style={{ fontSize: '0.66rem', color: '#9ca3af', marginLeft: '6px' }}>
                        ({medidos}/{total} medidos)
                      </span>
                    </div>
                    <div style={{ fontSize: '0.67rem', color: '#e5e7eb' }}>
                      {padActivo?.netName || 'Sin Net'} <span style={{ color: '#6b7280' }}>({compActivo?.nombre || '---'})</span>
                    </div>
                  </div>
                );
              })()}

              <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.68rem', color: soloPadsPendientes ? '#10b981' : '#9ca3af', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={soloPadsPendientes}
                  onChange={(e) => setSoloPadsPendientes(e.target.checked)}
                />
                Saltar medidos
              </label>

              <button
                type="button"
                onClick={() => { setModoMedicionGuiada(false); setAvisoHudInline(null); }}
                style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: '2px' }}
                title="Salir del modo medición guiada (Esc)"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* AVISOS INLINE NO BLOQUEANTES */}
          {avisoHudInline && (
            <div style={{
              position: 'absolute',
              top: modoMedicionGuiada ? (pinFpcActivoParaVincular ? '105px' : '60px') : '12px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 112,
              backgroundColor: avisoHudInline.tipo === 'exito' ? '#064e3bcc' : (avisoHudInline.tipo === 'completado' ? '#1e3a8acc' : '#78350fcc'),
              backdropFilter: 'blur(6px)',
              border: `1px solid ${avisoHudInline.tipo === 'exito' ? '#10b981' : (avisoHudInline.tipo === 'completado' ? '#3b82f6' : '#f59e0b')}`,
              borderRadius: '6px',
              padding: '6px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: '#fff',
              fontSize: '0.72rem',
              boxShadow: '0 4px 15px rgba(0,0,0,0.5)',
              animation: 'fadeIn 0.2s'
            }}>
              <span>{avisoHudInline.texto}</span>
              {avisoHudInline.accionLabel && (
                <button
                  type="button"
                  onClick={avisoHudInline.onAccion}
                  style={{
                    padding: '2px 8px',
                    backgroundColor: '#3b82f6',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '4px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    fontSize: '0.68rem'
                  }}
                >
                  {avisoHudInline.accionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => setAvisoHudInline(null)}
                style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: 0 }}
              >
                <X size={13} />
              </button>
            </div>
          )}

          {/* HUD de Medición del Multímetro (Esquina Superior Izquierda · Visible en Diagnóstico y Estudio, oculto en Solo Ver) */}
          {!esModoVista && (
          <div style={styles.hudContainer}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <div style={{ fontSize: '0.65rem', color: '#9ca3af', fontWeight: 'bold', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: ESCALAS_CONFIG.find(e => e.id === activeScale)?.color || '#3b82f6' }} />
                {activeScale.toUpperCase()}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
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
                      backgroundColor: usbConectado ? 'rgba(16, 185, 129, 0.2)' : 'rgba(31, 41, 55, 0.92)',
                      color: usbConectado ? '#34d399' : '#e5e7eb',
                      fontSize: '0.62rem',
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
                <button
                  type="button"
                  onClick={() => setAutoHoldActivo(!autoHoldActivo)}
                  style={{
                    pointerEvents: 'auto',
                    background: 'none',
                    border: 'none',
                    padding: '1px 3px',
                    fontSize: '0.63rem',
                    fontWeight: 'bold',
                    color: autoHoldActivo ? '#10b981' : '#6b7280',
                    cursor: 'pointer'
                  }}
                  title="Alternar Auto-Hold directamente desde el display"
                >
                  {autoHoldActivo ? '● HOLD' : '○ HOLD'}
                </button>
              </div>
            </div>

            {/* Lectura en vivo principal */}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '2px' }}>
              <span
                style={{
                  fontSize: '2rem',
                  fontWeight: 'bold',
                  fontFamily: 'Consolas, monospace',
                  color: lecturaEnVivo === 'OL' ? '#ef4444' :
                    parseFloat(lecturaEnVivo) < 0.050 ? '#ef4444' : '#00ffff',
                  textShadow: '0 0 10px rgba(0,255,255,0.3)'
                }}
              >
                {lecturaEnVivo}
              </span>
              <span style={{ fontSize: '0.9rem', color: '#9ca3af', fontWeight: 'bold' }}>
                {unidadLectura !== '---' ? unidadLectura : (activeScale === 'diodo' || activeScale === 'voltio' ? 'V' : (activeScale === 'ua' ? 'uA' : 'Ω'))}
              </span>
            </div>

            {/* Alerta de Desajuste de Dial vs Escala */}
            {dialMismatch && (
              <div style={styles.dialMismatchAlert}>
                <AlertTriangle size={11} color="#f59e0b" />
                <span>{dialMismatch}</span>
                {escalaDetectadaDial && (
                  <button
                    onClick={() => seleccionarEscala(escalaDetectadaDial)}
                    style={styles.syncDialBtn}
                    title="Sincronizar escala del visor con el dial del multímetro"
                  >
                    Sincronizar
                  </button>
                )}
              </div>
            )}

            {padActivo && (
              <div style={{ fontSize: '0.7rem', color: '#aaa', marginTop: '4px' }}>
                Pad: <strong style={{ color: '#00ffff' }}>{compActivo?.nombre} / Pin {padActivo.id}</strong> ({padActivo.netName})
              </div>
            )}
          </div>
          )}

          {/* Zoom Controls Overlay */}
          <div style={styles.zoomControls}>
            <button onClick={() => zoomCentro(1.25)} style={styles.zoomBtn} title="Acercar"><ZoomIn size={16} /></button>
            <button onClick={() => zoomCentro(1 / 1.25)} style={styles.zoomBtn} title="Alejar"><ZoomOut size={16} /></button>
            <button onClick={() => fitToView()} style={styles.zoomBtn} title="Ajustar imagen a la vista"><Maximize2 size={15} /></button>
          </div>

          {/* Botón flotante para reabrir el panel de detalles cuando está oculto (solo en Diagnóstico y Estudio) */}
          {!sidebarAbierto && !esModoVista && (
            <button
              type="button"
              onClick={() => setSidebarAbierto(true)}
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                zIndex: 35,
                backgroundColor: 'rgba(17, 24, 39, 0.95)',
                color: '#00ffff',
                border: '1.5px solid #374151',
                borderRadius: '8px',
                padding: '6px 12px',
                fontSize: '0.75rem',
                fontWeight: 'bold',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
                boxShadow: '0 4px 15px rgba(0,0,0,0.6)',
                backdropFilter: 'blur(6px)'
              }}
              title="Mostrar panel de Detalles de Selección"
            >
              <ChevronLeft size={16} /> Detalles de Selección
            </button>
          )}

          {/* Asistente Inteligente de Reasignación si está en Placa Completa con fotos o componentes (solo en Modo Estudio) */}
          {puedeEditarMapa && sectorPlaca === 'Placa Completa' && sectorActivoInfo.tieneDatos && !bannerReasignarCerrado && (
            <div style={{
              position: 'absolute',
              top: '16px',
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: 'rgba(17, 24, 39, 0.95)',
              border: '1.5px solid #f59e0b',
              borderRadius: '10px',
              padding: '7px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              boxShadow: '0 8px 25px rgba(245, 158, 11, 0.3)',
              backdropFilter: 'blur(8px)',
              zIndex: 34,
              maxWidth: '92%'
            }}>
              <span style={{ fontSize: '0.76rem', color: '#fef3c7' }}>
                💡 ¿Esta foto o área mapeada es de una sección específica (como Backlight)?
              </span>
              <button
                type="button"
                onClick={() => reasignarSector('Placa Completa', 'Backlight / Pantalla LCD')}
                style={{
                  padding: '4px 10px',
                  backgroundColor: '#f59e0b',
                  color: '#000',
                  border: 'none',
                  borderRadius: '5px',
                  fontSize: '0.72rem',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
                title="Mover foto y componentes inmediatamente a 'Backlight / Pantalla LCD' sin perder nada"
              >
                💡 Reasignar a Backlight LCD
              </button>
              <button
                type="button"
                onClick={() => {
                  setSectorModalOrigen(sectorPlaca);
                  setSectorDestinoInput('');
                  setModalReasignarSector(true);
                }}
                style={{
                  padding: '4px 8px',
                  backgroundColor: '#374151',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '5px',
                  fontSize: '0.72rem',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
                title="Elegir otra sección"
              >
                <Edit3 size={11} style={{ display: 'inline', marginRight: '3px' }} /> Otro sector...
              </button>
              <button
                type="button"
                onClick={() => setBannerReasignarCerrado(true)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#9ca3af',
                  cursor: 'pointer',
                  padding: '2px',
                  display: 'flex',
                  alignItems: 'center'
                }}
                title="Cerrar sugerencia"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Banner de Orientación Flotante No Invasivo (Se oculta automáticamente al subir imagen o dibujar, o con la X) */}
          {!bannerGuiaCerrado && componentesVisibles.length === 0 && activeImgPlacaUrl === IMAGEN_PREDETERMINADA && (
            <div style={{
              position: 'absolute',
              bottom: '22px',
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: 'rgba(17, 24, 39, 0.94)',
              border: '1px solid #374151',
              borderRadius: '12px',
              padding: '10px 18px',
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              boxShadow: '0 12px 30px rgba(0,0,0,0.7)',
              backdropFilter: 'blur(8px)',
              zIndex: 30,
              maxWidth: '90%'
            }}>
              <Map size={18} color="#00ffff" style={{ flexShrink: 0 }} />
              <span style={{ fontSize: '0.78rem', color: '#e5e7eb' }}>
                Mapeando <strong>Cara {caraPlaca} · Sector "{sectorPlaca}"</strong>. Sube una foto de esta área usando <strong>"Subir Foto"</strong> o usa <strong style={{ color: '#00ffff' }}>+ Dibujar SMD</strong> para trazar componentes.
              </span>
              <button
                type="button"
                onClick={() => { setTool('drawSMD'); setBannerGuiaCerrado(true); }}
                style={{
                  padding: '4px 10px',
                  backgroundColor: '#3b82f6',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.72rem',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                + Dibujar SMD
              </button>
              <button
                type="button"
                onClick={() => setBannerGuiaCerrado(true)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#9ca3af',
                  cursor: 'pointer',
                  padding: '3px',
                  display: 'flex',
                  alignItems: 'center'
                }}
                title="Cerrar aviso"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Banner Flotante HUD cuando la herramienta Dibujar SMD está activa */}
          {tool === 'drawSMD' && (
            <div style={{
              position: 'absolute',
              top: '16px',
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: 'rgba(15, 23, 42, 0.96)',
              border: '2px solid #f59e0b',
              borderRadius: '10px',
              padding: '8px 18px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              boxShadow: '0 8px 30px rgba(245, 158, 11, 0.45)',
              backdropFilter: 'blur(8px)',
              zIndex: 35,
              animation: 'pulseGlow 2.5s infinite ease-in-out'
            }}>
              <span style={{ fontSize: '0.82rem', color: '#fbbf24', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px' }}>
                ✏️ DIBUJAR: {
                  tipoDrawing === 'Bobina' ? '🌀 Bobina (L) — Serie (Sin GND)' :
                    tipoDrawing === 'Diodo' ? '🔺 Diodo (D) — Serie (Ánodo/Cátodo)' :
                      tipoDrawing === 'Resistencia' ? '🟣 Resistencia (R) — Serie' :
                        tipoDrawing === 'Pin_FPC' ? '📍 Pin FPC (J) — 1 Solo Pin Rectangular' :
                          tipoDrawing === 'Peine_FPC' ? `🔌 Peine FPC (${peineFpcPines} pines · ${peineFpcFilas} fila${peineFpcFilas > 1 ? 's' : ''})` :
                            tipoDrawing === 'TestPoint' ? '⭕ Test Point (TP) — 1 Solo Pin Circular' :
                              tipoDrawing === 'Transistor' ? '🔲 Transistor (Q) — 3 Pines (SOT-23 / 2E)' :
                                '⚡ Capacitor (C) — Filtro GND'
                }
              </span>
              <span style={{ fontSize: '0.78rem', color: '#e2e8f0' }}>
                {tipoDrawing === 'Peine_FPC' ? (
                  drawingStep === 0 ? '👉 Arrastra un rectángulo cubriendo el conector FPC en la foto' : '👉 Suelta el mouse para generar todos los pines auto-numerados'
                ) : (tipoDrawing === 'Pin_FPC' || tipoDrawing === 'TestPoint') ? (
                  drawingStep === 0 ? `👉 Haz clic o arrastra sobre el punto dorado${dibujoContinuo ? ' (Modo Ráfaga activo)' : ''}` : '👉 Suelta el mouse para fijar el Pin'
                ) : (
                  <>
                    {drawingStep === 0 && '👉 Paso 1: Arrastra sobre el 1er Pad'}
                    {drawingStep === 1 && '👉 Paso 1: Suelta para fijar tamaño'}
                    {drawingStep === 2 && `👉 Paso 2: Clic en el 2do Pad (${isShiftDown ? '🔒 Eje bloqueado' : 'Shift alinea recto'})`}
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={() => { setTool('select'); setDrawingStep(0); setPad1Temp(null); setPad2Temp(null); }}
                style={{
                  padding: '4px 10px',
                  backgroundColor: '#374151',
                  border: '1px solid #4b5563',
                  color: '#f3f4f6',
                  borderRadius: '6px',
                  fontSize: '0.73rem',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
                title="Salir del modo dibujo y volver al puntero (o presiona ESC)"
              >
                ✕ Salir a Puntero (ESC)
              </button>
            </div>
          )}

          {/* Notificación flotante de estado de carga y optimización de imágenes */}
          {estadoCargaImagen && (
            <div style={{
              position: 'absolute',
              top: tool === 'drawSMD' ? '65px' : '16px',
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: estadoCargaImagen.tipo === 'error' ? 'rgba(220, 38, 38, 0.95)' : (estadoCargaImagen.tipo === 'aviso' ? 'rgba(217, 119, 6, 0.95)' : 'rgba(16, 185, 129, 0.95)'),
              color: '#ffffff',
              border: '1px solid rgba(255, 255, 255, 0.25)',
              borderRadius: '8px',
              padding: '7px 16px',
              fontSize: '0.75rem',
              fontWeight: 'bold',
              boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
              zIndex: 36,
              display: 'flex',
              alignItems: 'center',
              gap: '10px'
            }}>
              <span>{estadoCargaImagen.mensaje}</span>
              <button
                onClick={() => setEstadoCargaImagen(null)}
                style={{ background: 'transparent', border: 'none', color: '#ffffff', cursor: 'pointer', padding: 0 }}
                title="Cerrar notificación"
              >
                ✕
              </button>
            </div>
          )}

          <svg
            id="svg-boardview"
            ref={svgRef}
            width="100%"
            height="100%"
            style={{ display: 'block', backgroundColor: '#0a0d16' }}
          >
            <defs>
              <pattern id="gridPattern" width="30" height="30" patternUnits="userSpaceOnUse">
                <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#1f2937" strokeWidth="0.5" />
              </pattern>
              <style>{`
                @keyframes pulseDrawBtn {
                  0% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.7); }
                  70% { box-shadow: 0 0 0 6px rgba(245, 158, 11, 0); }
                  100% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0); }
                }
                @keyframes pulseGlow {
                  0%, 100% { box-shadow: 0 8px 25px rgba(245, 158, 11, 0.35); border-color: #f59e0b; }
                  50% { box-shadow: 0 8px 32px rgba(245, 158, 11, 0.65); border-color: #fbbf24; }
                }
                @keyframes laserMarch {
                  0% { stroke-dashoffset: 0; }
                  100% { stroke-dashoffset: -20; }
                }
                @keyframes laserPulseGlow {
                  0% { filter: drop-shadow(0 0 3px #10b981); opacity: 0.9; }
                  50% { filter: drop-shadow(0 0 8px #00ffff); opacity: 1; }
                  100% { filter: drop-shadow(0 0 3px #10b981); opacity: 0.9; }
                }
                @keyframes radarWave {
                  0% { r: 2; opacity: 0.9; stroke-width: 2px; }
                  100% { r: 16; opacity: 0; stroke-width: 0.5px; }
                }
                @keyframes pinRadarWave {
                  0% { r: 3; opacity: 0.95; stroke-width: 2.2px; }
                  65% { opacity: 0.45; stroke-width: 1.2px; }
                  100% { r: 18; opacity: 0; stroke-width: 0.3px; }
                }
                @keyframes pinGlowBreathing {
                  0% { filter: drop-shadow(0 0 2px #00ffff); opacity: 0.9; }
                  50% { filter: drop-shadow(0 0 8px #00ffff); opacity: 1; }
                  100% { filter: drop-shadow(0 0 2px #00ffff); opacity: 0.9; }
                }
                .laser-measuring-rect {
                  stroke-dasharray: 6, 4;
                  animation: laserMarch 0.65s linear infinite, laserPulseGlow 1.4s ease-in-out infinite;
                }
                .laser-radar-pulse {
                  animation: radarWave 1.1s ease-out infinite;
                }
                .active-measuring-pad {
                  animation: laserPulseGlow 1.2s infinite ease-in-out;
                }
                .pin-radar-pulse {
                  animation: pinRadarWave 1.4s cubic-bezier(0.1, 0.7, 0.1, 1) infinite;
                }
                .pin-selected-glow-rect {
                  animation: pinGlowBreathing 1.6s ease-in-out infinite;
                }
              `}</style>
            </defs>
            <rect width="100%" height="100%" fill="url(#gridPattern)" />

            <g transform={`translate(${posicion.x}, ${posicion.y}) scale(${zoom})`}>

              {/* CAPA 1: IMAGEN DE PLACA (CARA A / CARA B) */}
              {showPlaca && activeImgPlacaUrl && (
                <g>
                  <rect
                    x="0"
                    y="0"
                    width={placaSize.w}
                    height={placaSize.h}
                    fill="none"
                    stroke={caraPlaca === 'A' ? "#3b82f6" : "#8b5cf6"}
                    strokeWidth="1"
                    strokeDasharray="8, 6"
                    vectorEffect="non-scaling-stroke"
                    opacity="0.4"
                    style={{ pointerEvents: 'none' }}
                  />
                  <image
                    href={activeImgPlacaUrl}
                    x="0"
                    y="0"
                    width={placaSize.w}
                    height={placaSize.h}
                    opacity={placaOpacity}
                    style={{ pointerEvents: 'none', userSelect: 'none' }}
                  />
                </g>
              )}

              {/* CAPA 2: IMAGEN DE ESQUEMÁTICO */}
              {showEsquema && imgEsquemaUrl && (
                <g>
                  <rect
                    x="0"
                    y="0"
                    width={esquemaSize.w}
                    height={esquemaSize.h}
                    fill="none"
                    stroke="#8b5cf6"
                    strokeWidth="1"
                    strokeDasharray="8, 6"
                    vectorEffect="non-scaling-stroke"
                    opacity="0.4"
                    style={{ pointerEvents: 'none' }}
                  />
                  <image
                    href={imgEsquemaUrl}
                    x="0"
                    y="0"
                    width={esquemaSize.w}
                    height={esquemaSize.h}
                    opacity={esquemaOpacity}
                    style={{ pointerEvents: 'none', userSelect: 'none' }}
                  />
                </g>
              )}

              {/* CAPA 3: HILOS VISUALES ESTILO BORNEO (RATSNEST 0-BYTES) */}
              <BoardviewRatsnest
                componentesVisibles={componentesVisibles}
                activeNetName={activeNetName}
                modoHilos={modoHilos}
                obtenerCategoriaInfo={obtenerCategoriaInfo}
              />

              {/* RENDERIZADO DE COMPONENTES SMD DE LA CARA ACTIVA */}
              {componentesVisibles.map((comp) => {
                const isSelected = selectedCompId === comp.id;

                return (
                  <g
                    key={comp.id}
                    onMouseDown={(e) => {
                      if (tool === 'select') {
                        e.stopPropagation();
                        setSelectedCompId(comp.id);
                        if (!esModoVista) setSidebarAbierto(true);
                        if (puedeEditarMapa && !modoMedicionGuiada && !pinFpcActivoParaVincular) {
                          setIsDraggingComp(true);
                          setDragCompId(comp.id);
                          const coords = getCanvasCoords(e);
                          setDragOffset({ x: coords.x - comp.x, y: coords.y - comp.y });
                        }
                      } else if (tool === 'drawSMD' && drawingStep === 0) {
                        e.stopPropagation();
                        setTool('select');
                        setSelectedCompId(comp.id);
                        if (!esModoVista) setSidebarAbierto(true);
                      }
                    }}
                  >
                    {/* Contorno perimetral opcional (Solo activo si el usuario marca "Bordes SMD") */}
                    {showHitbox && (
                      <rect
                        x={comp.x}
                        y={comp.y}
                        width={comp.w}
                        height={comp.h}
                        fill={isSelected ? 'rgba(59, 130, 246, 0.05)' : 'transparent'}
                        stroke={isSelected ? 'rgba(96, 165, 250, 0.6)' : 'rgba(255, 255, 255, 0.15)'}
                        strokeWidth="1"
                        vectorEffect="non-scaling-stroke"
                        style={{ cursor: tool === 'select' ? 'move' : 'default' }}
                      />
                    )}

                    {/* Indicador visual elegante durante arrastre activo de componente */}
                    {isDraggingComp && dragCompId === comp.id && (
                      <rect
                        x={comp.x - 2}
                        y={comp.y - 2}
                        width={comp.w + 4}
                        height={comp.h + 4}
                        rx="3"
                        fill="rgba(59, 130, 246, 0.12)"
                        stroke="#3b82f6"
                        strokeWidth="1.5"
                        vectorEffect="non-scaling-stroke"
                        style={{ pointerEvents: 'none' }}
                      />
                    )}

                    {comp.pads.map((pad) => {
                      const padX = comp.x + pad.x_rel;
                      const padY = comp.y + pad.y_rel;
                      const isPadSelected = selectedCompId === comp.id && selectedPadId === pad.id;
                      const isNetMatch = activeNetName && pad.netName === activeNetName;
                      const isHoveredFpcMatch = hoveredPinFpc && (
                        (pad.fpcRef && String(pad.fpcRef.pinId) === String(hoveredPinFpc.id)) ||
                        (esRedPropagable(pad.netName) && normalizarNetName(pad.netName) === normalizarNetName(hoveredPinFpc.nombre))
                      );

                      return (
                        <g key={pad.id}>
                          {/* ESTADO 1: MEDICIÓN ACTIVA CON AUTOHOLD (CARRERA LÁSER PERIMETRAL + RADAR) */}
                          {isPadSelected && autoHoldActivo && (
                            <g style={{ pointerEvents: 'none' }}>
                              <rect
                                className="laser-measuring-rect"
                                x={padX - 4}
                                y={padY - 4}
                                width={pad.w + 8}
                                height={pad.h + 8}
                                rx="5"
                                ry="5"
                                fill="rgba(16, 185, 129, 0.12)"
                                stroke={autoHoldValueRef.current ? "#f59e0b" : "#10b981"}
                                strokeWidth="2.5"
                                vectorEffect="non-scaling-stroke"
                              />
                              <circle
                                className="laser-radar-pulse"
                                cx={padX + pad.w / 2}
                                cy={padY + pad.h / 2}
                                fill="none"
                                stroke={autoHoldValueRef.current ? "#f59e0b" : "#10b981"}
                                vectorEffect="non-scaling-stroke"
                              />
                              <circle
                                cx={padX + pad.w / 2}
                                cy={padY + pad.h / 2}
                                r="2.5"
                                fill="#10b981"
                                stroke="#ffffff"
                                strokeWidth="1"
                                vectorEffect="non-scaling-stroke"
                              />
                            </g>
                          )}

                          {/* ESTADO 2: SELECCIÓN SIMPLE PARA CONSULTA / INSPECCIÓN (ANIMACIÓN PRO ACTIVA EXTERNA) */}
                          {isPadSelected && !autoHoldActivo && (
                            <g style={{ pointerEvents: 'none' }}>
                              {/* Halo radar dinámico expansivo que irradia desde el exterior del pin */}
                              <circle
                                className="pin-radar-pulse"
                                cx={padX + pad.w / 2}
                                cy={padY + pad.h / 2}
                                fill="none"
                                stroke="#00ffff"
                                vectorEffect="non-scaling-stroke"
                              />
                              {/* Marco con respiración luminosa cian (Neon Glow) EXTERIOR, sin alterar el interior del pin */}
                              <rect
                                className="pin-selected-glow-rect"
                                x={padX - 3}
                                y={padY - 3}
                                width={pad.w + 6}
                                height={pad.h + 6}
                                rx="4"
                                ry="4"
                                fill="none"
                                stroke="#00ffff"
                                strokeWidth="2"
                                vectorEffect="non-scaling-stroke"
                              />
                            </g>
                          )}

                          {/* ESTADO 3: COINCIDENCIA DE LÍNEA / MISMO NET EN LA PLACA */}
                          {isNetMatch && !isPadSelected && (
                            <rect
                              x={padX - 2}
                              y={padY - 2}
                              width={pad.w + 4}
                              height={pad.h + 4}
                              rx="3"
                              ry="3"
                              fill="rgba(0, 255, 255, 0.08)"
                              stroke="#00e5ff"
                              strokeWidth="1.5"
                              vectorEffect="non-scaling-stroke"
                              style={{ pointerEvents: 'none', filter: 'drop-shadow(0 0 3px rgba(0,255,255,0.4))' }}
                            />
                          )}

                          {/* RESALTADO TEMPORAL AL PASAR MOUSE SOBRE PIN FPC EN LA BANDEJA */}
                          {isHoveredFpcMatch && (
                            <rect
                              x={padX - 3}
                              y={padY - 3}
                              width={pad.w + 6}
                              height={pad.h + 6}
                              rx="4"
                              ry="4"
                              fill="none"
                              stroke="#f59e0b"
                              strokeWidth="2.5"
                              strokeDasharray="4 2"
                              vectorEffect="non-scaling-stroke"
                              style={{ pointerEvents: 'none', filter: 'drop-shadow(0 0 5px #f59e0b)' }}
                            />
                          )}

                          {/* Cuerpo metálico del pad con su color base/salud y borde blanco activo */}
                          <rect
                            x={padX}
                            y={padY}
                            width={pad.w}
                            height={pad.h}
                            rx={(pad.forma === 'circle' || comp.tipo === 'TestPoint') ? Math.min(pad.w, pad.h) / 2 : 2}
                            ry={(pad.forma === 'circle' || comp.tipo === 'TestPoint') ? Math.min(pad.w, pad.h) / 2 : 2}
                            fill={obtenerColorDePad(pad, comp.id)}
                            stroke={isPadSelected ? '#ffffff' : (isNetMatch ? '#00ffff' : (isHoveredFpcMatch ? '#f59e0b' : '#000000'))}
                            strokeWidth={isPadSelected ? '2' : (isNetMatch ? '1.5' : '1')}
                            vectorEffect="non-scaling-stroke"
                            style={{ cursor: pinFpcActivoParaVincular ? 'crosshair' : 'pointer', transition: 'fill 0.2s' }}
                            onMouseDown={(e) => {
                              e.stopPropagation();
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (pinFpcActivoParaVincular) {
                                estamparPinFpcEnPad(comp, pad);
                                return;
                              }
                              if (tool === 'select') {
                                setSelectedCompId(comp.id);
                                setSelectedPadId(pad.id);
                                if (!esModoVista) setSidebarAbierto(true);
                              } else if (tool === 'drawSMD' && drawingStep === 0) {
                                setTool('select');
                                setSelectedCompId(comp.id);
                                setSelectedPadId(pad.id);
                                if (!esModoVista) setSidebarAbierto(true);
                              }
                            }}
                            onMouseEnter={(e) => actualizarCoordenadasHover(e, comp, pad)}
                            onMouseMove={(e) => actualizarCoordenadasHover(e, comp, pad)}
                            onMouseLeave={() => setHoveredComp(null)}
                          />

                          {/* Número o identificador de pin legible dentro del pad */}
                          <text
                            x={padX + pad.w / 2}
                            y={padY + pad.h / 2 + Math.min(pad.h * 0.35, 3.5)}
                            textAnchor="middle"
                            fill={pad.tipo === 'GND' ? '#d1d5db' : (isPadSelected ? '#ffffff' : '#111827')}
                            style={{
                              fontFamily: 'Consolas, monospace',
                              fontSize: `${Math.max(3.5, Math.min(8, Math.min(pad.w, pad.h) * 0.62))}px`,
                              fontWeight: 'bold',
                              pointerEvents: 'none',
                              userSelect: 'none'
                            }}
                          >
                            {pad.id}
                          </text>
                        </g>
                      );
                    })}

                    {renderTextosInteligentes(comp)}

                    {/* Tirador de Clonación en Matriz (cuando Matriz está activa y en Modo Mapeo) */}
                    {isSelected && matrizActiva && puedeEditarMapa && (
                      <circle
                        className="interactive-handle"
                        cx={comp.x + comp.w}
                        cy={comp.y + comp.h / 2}
                        r="6"
                        fill="#00ffff"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                        vectorEffect="non-scaling-stroke"
                        style={{ cursor: 'ew-resize' }}
                        title="Arrastrar para clonar en matriz (Presiona Ctrl para espaciado diagonal uniforme)"
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          setIsMatrixDragging(true);
                          setMatrixStartPos(getCanvasCoords(e));
                          setMatrixClonesPreview([]);
                        }}
                      />
                    )}

                    {/* Tirador de Redimensionamiento Interactivo de Componente / Matriz (Esquina inferior derecha) */}
                    {isSelected && puedeEditarMapa && (
                      <rect
                        className="interactive-handle comp-resize-handle"
                        x={comp.x + comp.w - 5}
                        y={comp.y + comp.h - 5}
                        width="10"
                        height="10"
                        rx="2"
                        fill="#38bdf8"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                        vectorEffect="non-scaling-stroke"
                        style={{ cursor: 'nwse-resize' }}
                        title="Arrastrar para redimensionar (Mantén presionado Ctrl para escalar de forma proporcional uniforme)"
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          setIsResizingComp(true);
                          setResizeCompId(comp.id);
                          setResizeStartCoords(getCanvasCoords(e));
                          setResizeInitialComp({
                            x: comp.x,
                            y: comp.y,
                            w: comp.w,
                            h: comp.h,
                            pads: comp.pads.map(p => ({ ...p }))
                          });
                        }}
                      />
                    )}
                  </g>
                );
              })}

              {/* CLONES TEMPORALES DE MATRIZ */}
              {isMatrixDragging && matrixClonesPreview.map((clone) => (
                <g key={clone.id} opacity="0.5" style={{ pointerEvents: 'none' }}>
                  <rect
                    x={clone.x}
                    y={clone.y}
                    width={clone.w}
                    height={clone.h}
                    fill="transparent"
                    stroke="#00ffff"
                    strokeWidth="1"
                    strokeDasharray="4, 4"
                    vectorEffect="non-scaling-stroke"
                  />
                  {clone.pads.map((pad) => (
                    <rect
                      key={pad.id}
                      x={clone.x + pad.x_rel}
                      y={clone.y + pad.y_rel}
                      width={pad.w}
                      height={pad.h}
                      rx="2"
                      ry="2"
                      fill={pad.tipo === 'GND' ? '#4b5563' : '#d4af37'}
                      stroke="#000"
                      strokeWidth="0.5"
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                  <text
                    x={clone.x + clone.w / 2}
                    y={clone.y + clone.h / 2 + 3}
                    textAnchor="middle"
                    style={{ fontFamily: 'Consolas, monospace', fontSize: '9px', fill: '#00ffff' }}
                  >
                    {clone.nombre}
                  </text>
                </g>
              ))}

              {/* DIBUJO TEMPORAL */}
              {tool === 'drawSMD' && (
                <g style={{ pointerEvents: 'none' }}>
                  {pad1Temp && (
                    <rect
                      x={pad1Temp.x}
                      y={pad1Temp.y}
                      width={pad1Temp.w}
                      height={pad1Temp.h}
                      rx={tipoDrawing === 'TestPoint' ? Math.min(pad1Temp.w, pad1Temp.h) / 2 : 2}
                      ry={tipoDrawing === 'TestPoint' ? Math.min(pad1Temp.w, pad1Temp.h) / 2 : 2}
                      fill="rgba(212, 175, 55, 0.4)"
                      stroke="#d4af37"
                      strokeWidth="1.5"
                      strokeDasharray="2, 2"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}

                  {pad1Temp && pad2Temp && (() => {
                    const p1x = pad1Temp.x + pad1Temp.w / 2;
                    const p1y = pad1Temp.y + pad1Temp.h / 2;
                    const p2x = pad2Temp.x + pad2Temp.w / 2;
                    const p2y = pad2Temp.y + pad2Temp.h / 2;
                    const midX = (p1x + p2x) / 2;
                    const midY = (p1y + p2y) / 2;
                    const dist = Math.round(Math.hypot(p2x - p1x, p2y - p1y));

                    return (
                      <g>
                        {/* Línea guía temporal de medición entre pines (desaparece al confirmar) */}
                        <line
                          x1={p1x}
                          y1={p1y}
                          x2={p2x}
                          y2={p2y}
                          stroke={pad2Temp.lockedAxis ? '#00ffff' : '#f59e0b'}
                          strokeWidth="1.5"
                          strokeDasharray="3, 3"
                          vectorEffect="non-scaling-stroke"
                        />
                        {/* Indicador numérico de distancia y eje en tiempo real */}
                        <g transform={`translate(${midX}, ${midY - 12})`}>
                          <rect
                            x="-36"
                            y="-9"
                            width="72"
                            height="16"
                            rx="4"
                            fill="#111827"
                            stroke={pad2Temp.lockedAxis ? '#00ffff' : '#f59e0b'}
                            strokeWidth="1"
                            opacity="0.92"
                          />
                          <text
                            x="0"
                            y="2.5"
                            textAnchor="middle"
                            fill="#ffffff"
                            style={{ fontSize: '9px', fontFamily: 'Consolas, monospace', fontWeight: 'bold' }}
                          >
                            ↔ {dist}px {pad2Temp.lockedAxis ? `(${pad2Temp.lockedAxis === 'H' ? 'Horiz' : 'Vert'})` : ''}
                          </text>
                        </g>
                      </g>
                    );
                  })()}

                  {pad2Temp && (
                    <rect
                      x={pad2Temp.x}
                      y={pad2Temp.y}
                      width={pad2Temp.w}
                      height={pad2Temp.h}
                      fill="rgba(212, 175, 55, 0.4)"
                      stroke={pad2Temp.lockedAxis ? '#00ffff' : '#d4af37'}
                      strokeWidth="1.5"
                      strokeDasharray="2, 2"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}

                  {pad1Temp && pad2Temp && (
                    <rect
                      x={Math.min(pad1Temp.x, pad2Temp.x)}
                      y={Math.min(pad1Temp.y, pad2Temp.y)}
                      width={Math.max(pad1Temp.x + pad1Temp.w, pad2Temp.x + pad2Temp.w) - Math.min(pad1Temp.x, pad2Temp.x)}
                      height={Math.max(pad1Temp.y + pad1Temp.h, pad2Temp.y + pad2Temp.h) - Math.min(pad1Temp.y, pad2Temp.y)}
                      fill="transparent"
                      stroke="rgba(255, 255, 255, 0.4)"
                      strokeWidth="1"
                      strokeDasharray="3, 3"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                </g>
              )}

            </g>
          </svg>

          {/* TOOLTIP EN HOVER PRO */}
          {hoveredComp && (() => {
            const { comp, pad } = hoveredComp;

            // Diagnóstico visual inteligente
            let badgeInfo = { texto: 'PENDIENTE DE MEDIR', color: '#9ca3af', bg: 'rgba(156,163,175,0.15)', border: '#4b5563' };
            if (pad.tipo === 'GND') {
              badgeInfo = { texto: 'GND • TIERRA', color: '#9ca3af', bg: 'rgba(75,85,99,0.3)', border: '#6b7280' };
            } else if (pad.tipo === 'NC') {
              badgeInfo = { texto: 'NO CONECTADO (NC)', color: '#60a5fa', bg: 'rgba(37,99,235,0.2)', border: '#3b82f6' };
            } else {
              let valAct = '---';
              let valSano = '---';
              if (activeScale === 'diodo') { valAct = pad.valorActualDiodo; valSano = pad.valorSanoDiodo; }
              else if (activeScale === 'voltio') { valAct = pad.valorActualVoltio; valSano = pad.valorSanoVoltio; }
              else if (activeScale === 'ua') { valAct = pad.valorActualUa; valSano = pad.valorSanoUa; }
              else if (activeScale === 'ohmio') { valAct = pad.valorActualOhmio; valSano = pad.valorSanoOhmio; }

              if (valAct === 'OL') {
                badgeInfo = { texto: 'LÍNEA ABIERTA (O.L.)', color: '#f97316', bg: 'rgba(249,115,22,0.2)', border: '#f97316' };
              } else if (valAct && valAct !== '---') {
                const numAct = parseFloat(valAct);
                const numSano = parseFloat(valSano);
                if (!isNaN(numAct)) {
                  if (activeScale === 'diodo') {
                    if (numAct < 0.050) badgeInfo = { texto: '🔴 CORTO DETECTADO', color: '#ef4444', bg: 'rgba(239,68,68,0.2)', border: '#ef4444' };
                    else if (!isNaN(numSano) && Math.abs(numAct - numSano) <= 0.040) badgeInfo = { texto: '🟢 VALOR SANO / NORMAL', color: '#10b981', bg: 'rgba(16,185,129,0.2)', border: '#10b981' };
                    else badgeInfo = { texto: '🟡 VALOR ALTERADO', color: '#eab308', bg: 'rgba(234,179,8,0.2)', border: '#eab308' };
                  } else if (activeScale === 'ua') {
                    if (numAct > 2000) badgeInfo = { texto: '🔴 CONSUMO ALTO / FUGA', color: '#ef4444', bg: 'rgba(239,68,68,0.2)', border: '#ef4444' };
                    else if (!isNaN(numSano) && Math.abs(numAct - numSano) <= 50) badgeInfo = { texto: '🟢 CONSUMO NORMAL', color: '#10b981', bg: 'rgba(16,185,129,0.2)', border: '#10b981' };
                    else badgeInfo = { texto: '🟡 CONSUMO ALTERADO', color: '#eab308', bg: 'rgba(234,179,8,0.2)', border: '#eab308' };
                  } else {
                    badgeInfo = { texto: `MEDIDO: ${valAct}`, color: '#00ffff', bg: 'rgba(0,255,255,0.15)', border: '#00ffff' };
                  }
                }
              }
            }

            const totalPadsEnLinea = (pad.netName && pad.netName !== 'GND' && pad.netName !== 'NC')
              ? componentes.flatMap(c => c.pads).filter(p => p.netName === pad.netName).length
              : 0;

            return (
              <div
                style={{
                  ...styles.tooltip,
                  left: `${hoveredCoords.x}px`,
                  top: `${hoveredCoords.y}px`
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #374151', paddingBottom: '6px', marginBottom: '8px' }}>
                  <div>
                    <span style={{ color: '#00ffff', fontWeight: 'bold', fontSize: '0.9rem' }}>{comp.nombre}</span>
                    <span style={{ fontSize: '0.7rem', color: '#9ca3af', marginLeft: '6px' }}>({comp.tipo})</span>
                  </div>
                  <span style={{ fontSize: '0.7rem', fontWeight: 'bold', background: '#1f2937', color: '#e5e7eb', padding: '2px 7px', borderRadius: '5px', border: '1px solid #374151' }}>
                    Pin {pad.id}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.68rem', color: '#9ca3af' }}>Pista / Net:</span>
                    <strong style={{ fontSize: '0.72rem', color: '#00ffff', background: 'rgba(0,255,255,0.1)', padding: '1px 6px', borderRadius: '4px', border: '1px solid rgba(0,255,255,0.25)' }}>
                      {pad.netName || 'NC'}
                    </strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.68rem', color: '#9ca3af' }}>Tipo Línea:</span>
                    {(() => {
                      const catInfo = obtenerCategoriaInfo(pad.netName || pad.tipo, pad);
                      return (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <span style={{
                            display: 'inline-block',
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            backgroundColor: catInfo.color,
                            flexShrink: 0
                          }} />
                          <span style={{ fontSize: '0.68rem', color: catInfo.color, fontWeight: 'bold' }}>
                            {catInfo.label}
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Badge de Diagnóstico */}
                  <div style={{
                    marginTop: '2px',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    backgroundColor: badgeInfo.bg,
                    border: `1px solid ${badgeInfo.border}`,
                    color: badgeInfo.color,
                    fontSize: '0.68rem',
                    fontWeight: 'bold',
                    textAlign: 'center',
                    letterSpacing: '0.03em'
                  }}>
                    {badgeInfo.texto}
                  </div>

                  {/* Conectados a la misma pista */}
                  {totalPadsEnLinea > 1 && (
                    <div style={{ fontSize: '0.65rem', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                      <span>🔗 Conectado a <strong>{totalPadsEnLinea} pads</strong> en esta línea</span>
                    </div>
                  )}

                  {/* Tabla 4 escalas */}
                  <div style={{ marginTop: '4px', borderTop: '1px dashed #374151', paddingTop: '6px' }}>
                    <div style={{ fontSize: '0.65rem', color: '#9ca3af', marginBottom: '4px', fontWeight: 'bold' }}>Valores Sano vs Actual:</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', textAlign: 'center' }}>
                      <div style={{ background: activeScale === 'diodo' ? 'rgba(59,130,246,0.2)' : '#111827', padding: '3px 2px', borderRadius: '4px', border: activeScale === 'diodo' ? '1px solid #3b82f6' : '1px solid #1f2937' }}>
                        <div style={{ fontSize: '0.6rem', color: '#60a5fa', fontWeight: 'bold' }}>Diodo</div>
                        <div style={{ fontSize: '0.68rem', color: '#10b981', fontWeight: 'bold' }}>{pad.valorSanoDiodo || '---'}</div>
                        <div style={{ fontSize: '0.62rem', color: '#e5e7eb' }}>{pad.valorActualDiodo || '---'}</div>
                      </div>
                      <div style={{ background: activeScale === 'voltio' ? 'rgba(239,68,68,0.2)' : '#111827', padding: '3px 2px', borderRadius: '4px', border: activeScale === 'voltio' ? '1px solid #ef4444' : '1px solid #1f2937' }}>
                        <div style={{ fontSize: '0.6rem', color: '#f87171', fontWeight: 'bold' }}>Voltio</div>
                        <div style={{ fontSize: '0.68rem', color: '#3b82f6', fontWeight: 'bold' }}>{pad.valorSanoVoltio || '---'}</div>
                        <div style={{ fontSize: '0.62rem', color: '#e5e7eb' }}>{pad.valorActualVoltio || '---'}</div>
                      </div>
                      <div style={{ background: activeScale === 'ua' ? 'rgba(16,185,129,0.2)' : '#111827', padding: '3px 2px', borderRadius: '4px', border: activeScale === 'ua' ? '1px solid #10b981' : '1px solid #1f2937' }}>
                        <div style={{ fontSize: '0.6rem', color: '#34d399', fontWeight: 'bold' }}>uA</div>
                        <div style={{ fontSize: '0.68rem', color: '#eab308', fontWeight: 'bold' }}>{pad.valorSanoUa || '---'}</div>
                        <div style={{ fontSize: '0.62rem', color: '#e5e7eb' }}>{pad.valorActualUa || '---'}</div>
                      </div>
                      <div style={{ background: activeScale === 'ohmio' ? 'rgba(168,85,247,0.2)' : '#111827', padding: '3px 2px', borderRadius: '4px', border: activeScale === 'ohmio' ? '1px solid #a855f7' : '1px solid #1f2937' }}>
                        <div style={{ fontSize: '0.6rem', color: '#c084fc', fontWeight: 'bold' }}>Ohmios</div>
                        <div style={{ fontSize: '0.68rem', color: '#a855f7', fontWeight: 'bold' }}>{pad.valorSanoOhmio || '---'}</div>
                        <div style={{ fontSize: '0.62rem', color: '#e5e7eb' }}>{pad.valorActualOhmio || '---'}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* SIDEBAR DERECHO: DETALLES, EDICIÓN, TIPO DE LÍNEA Y NET NAMES (Oculto en Modo Solo Ver) */}
        {sidebarAbierto && !esModoVista && (
          <div style={{
            ...styles.sidebar,
            width: `${sidebarAncho}px`,
            minWidth: `${sidebarAncho}px`
          }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #374151', paddingBottom: '6px', marginBottom: '10px' }}>
                <h3 style={styles.sidebarTitle}>Detalles de Selección</h3>
                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => setSidebarAncho(prev => prev === 390 ? 450 : 390)}
                    style={{
                      background: sidebarAncho === 450 ? 'rgba(59, 130, 246, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                      border: sidebarAncho === 450 ? '1px solid #3b82f6' : '1px solid #374151',
                      color: sidebarAncho === 450 ? '#60a5fa' : '#9ca3af',
                      cursor: 'pointer',
                      padding: '3px 6px',
                      borderRadius: '5px',
                      fontSize: '0.68rem',
                      fontWeight: 'bold',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '3px'
                    }}
                    title="Cambiar ancho del panel (390px / 450px) para ver todas las escalas sin recorte"
                  >
                    ↔ {sidebarAncho}px
                  </button>
                  {compActivo && puedeEditarMapa && (
                    <>
                      <button
                        onClick={() => invertirPinesComponente(compActivo.id)}
                        style={styles.actionSmallBtn}
                        title="Invertir Pin 1 y Pin 2 (GND ↔ DATA)"
                      >
                        <ArrowLeftRight size={12} /> Invertir (1↔2)
                      </button>
                      <button
                        onClick={() => rotarComponente(compActivo.id)}
                        style={styles.actionSmallBtn}
                        title="Rotar componente 90° (Tecla R)"
                      >
                        <RotateCw size={12} /> Rotar 90°
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setSidebarAbierto(false)}
                    style={{
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid #374151',
                      color: '#9ca3af',
                      cursor: 'pointer',
                      padding: '3px 6px',
                      borderRadius: '5px',
                      display: 'flex',
                      alignItems: 'center',
                      marginLeft: '4px'
                    }}
                    title="Esconder panel de selección"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              {!puedeEditarMapa && (
                <div style={{
                  marginBottom: '10px',
                  padding: '6px 9px',
                  borderRadius: '6px',
                  backgroundColor: 'rgba(2, 132, 199, 0.12)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  color: '#7dd3fc',
                  fontSize: '0.68rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}>
                  <Lock size={12} style={{ flexShrink: 0 }} />
                  <span>Plantilla Golden protegida. Solo se editan mediciones de prueba (guardado local).</span>
                </div>
              )}

              {compActivo && padActivo ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>

                  {/* Info General Componente */}
                  <div style={styles.infoCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <input
                        type="text"
                        value={compActivo.nombre}
                        disabled={!puedeEditarMapa}
                        onChange={(e) => {
                          if (!puedeEditarMapa) return;
                          renombrarComponente(compActivo.id, e.target.value);
                        }}
                        onBlur={() => { if (puedeEditarMapa) guardarSnapshotHistorial(); }}
                        style={{ ...styles.inputDark, width: '120px', fontWeight: 'bold', fontSize: '0.9rem', color: '#00ffff', opacity: puedeEditarMapa ? 1 : 0.7 }}
                        title={puedeEditarMapa ? "Editar nombre/número del componente (actualiza automáticamente sus pines P1 y P2)" : "Cambiar a Modo 1. Placa Buena para renombrar"}
                      />
                      <select
                        value={compActivo.tipo}
                        disabled={!puedeEditarMapa}
                        onChange={(e) => {
                          if (!puedeEditarMapa) return;
                          const nuevoTipo = e.target.value;
                          const antiguoTipo = compActivo.tipo;
                          const antiguoPrefix = TIPO_ABREVIATURAS[antiguoTipo] || 'C';
                          const nuevoPrefix = TIPO_ABREVIATURAS[nuevoTipo] || 'C';

                          guardarSnapshotHistorial();
                          setComponentes(prev => prev.map(c => {
                            if (c.id !== compActivo.id) return c;

                            let nuevoNombre = c.nombre;
                            if (nuevoNombre.startsWith(antiguoPrefix)) {
                              nuevoNombre = nuevoPrefix + nuevoNombre.slice(antiguoPrefix.length);
                            }

                            let nuevosPads = c.pads;
                            const esSerie = nuevoTipo === 'Bobina' || nuevoTipo === 'Diodo' || nuevoTipo === 'Resistencia';
                            const esParalelo = nuevoTipo === 'Capacitor';

                            if (esSerie && c.pads.some(p => p.id === '2' && (p.tipo === 'GND' || p.netName === 'GND'))) {
                              const sufijoP2 = nuevoTipo === 'Diodo' ? 'K' : 'P2';
                              const sufijoP1 = nuevoTipo === 'Diodo' ? 'A' : 'P1';
                              nuevosPads = c.pads.map(p => {
                                if (p.id === '2') {
                                  return {
                                    ...p,
                                    tipo: 'DATA',
                                    netName: `${nuevoNombre}_${sufijoP2}`,
                                    valorSanoDiodo: '---',
                                    valorActualDiodo: '---',
                                    valorSanoVoltio: '---',
                                    valorActualVoltio: '---',
                                    valorSanoUa: '---',
                                    valorActualUa: '---',
                                    valorSanoOhmio: '---',
                                    valorActualOhmio: '---'
                                  };
                                }
                                if (p.id === '1' && (p.netName === `${c.nombre}_P1` || p.netName === `${c.nombre}_A`)) {
                                  return { ...p, netName: `${nuevoNombre}_${sufijoP1}` };
                                }
                                if (p.netName && p.netName.startsWith(`${c.nombre}_`)) {
                                  return { ...p, netName: p.netName.replace(`${c.nombre}_`, `${nuevoNombre}_`) };
                                }
                                return p;
                              });
                            } else if (esParalelo && !c.pads.some(p => p.id === '2' && (p.tipo === 'GND' || p.netName === 'GND'))) {
                              nuevosPads = c.pads.map(p => {
                                if (p.id === '2') {
                                  return {
                                    ...p,
                                    tipo: 'GND',
                                    netName: 'GND',
                                    valorSanoDiodo: '0.000',
                                    valorActualDiodo: '0.000',
                                    valorSanoVoltio: '0.000',
                                    valorActualVoltio: '0.000',
                                    valorSanoUa: '0',
                                    valorActualUa: '0',
                                    valorSanoOhmio: '0',
                                    valorActualOhmio: '0'
                                  };
                                }
                                if (p.netName && p.netName.startsWith(`${c.nombre}_`)) {
                                  return { ...p, netName: p.netName.replace(`${c.nombre}_`, `${nuevoNombre}_`) };
                                }
                                return p;
                              });
                            } else {
                              nuevosPads = c.pads.map(p => {
                                if (p.netName && p.netName.startsWith(`${c.nombre}_`)) {
                                  return { ...p, netName: p.netName.replace(`${c.nombre}_`, `${nuevoNombre}_`) };
                                }
                                return p;
                              });
                            }

                            return {
                              ...c,
                              tipo: nuevoTipo,
                              nombre: nuevoNombre,
                              pads: nuevosPads
                            };
                          }));
                        }}
                        style={styles.selectDark}
                        title="Cambiar tipo de componente"
                      >
                        {TIPOS_COMPONENTE.map(t => (
                          <option key={t} value={t}>
                            {t === 'Bobina' ? '🌀 Bobina (L)' : (t === 'Capacitor' ? '⚡ Capacitor (C)' : (t === 'Resistencia' ? '🟣 Resistencia (R)' : (t === 'Diodo' ? '🔺 Diodo (D)' : (t === 'Pin_FPC' ? '📍 Pin FPC (J)' : (t === 'TestPoint' ? '⭕ Test Point (TP)' : '🔲 Transistor (Q)')))))}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Controles estructurales de componente (Cara, Circuito y Eliminar: solo en Modo Estudio) */}
                    {puedeEditarMapa && (
                      <>
                    {/* Selector de Cara para el Componente Activo */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #1f2937' }}>
                      <span style={{ fontSize: '0.7rem', color: '#9ca3af', fontWeight: 'bold' }}>Cara en "{sectorPlaca}":</span>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                          type="button"
                          onClick={() => setComponentes(prev => prev.map(c => c.id === compActivo.id ? { ...c, cara: 'A' } : c))}
                          style={{
                            padding: '3px 8px',
                            borderRadius: '4px',
                            border: 'none',
                            background: (compActivo.cara || 'A') === 'A' ? '#2563eb' : '#1f2937',
                            color: (compActivo.cara || 'A') === 'A' ? '#fff' : '#9ca3af',
                            fontSize: '0.68rem',
                            fontWeight: 'bold',
                            cursor: 'pointer'
                          }}
                        >
                          Cara A
                        </button>
                        <button
                          type="button"
                          onClick={() => setComponentes(prev => prev.map(c => c.id === compActivo.id ? { ...c, cara: 'B' } : c))}
                          style={{
                            padding: '3px 8px',
                            borderRadius: '4px',
                            border: 'none',
                            background: compActivo.cara === 'B' ? '#7c3aed' : '#1f2937',
                            color: compActivo.cara === 'B' ? '#fff' : '#9ca3af',
                            fontSize: '0.68rem',
                            fontWeight: 'bold',
                            cursor: 'pointer'
                          }}
                        >
                          Cara B
                        </button>
                      </div>
                    </div>

                    {/* Selector de Circuito: En Serie vs A Tierra (Multi-pin) o Señal vs GND (1 Pin) */}
                    {compActivo.pads.length > 1 ? (() => {
                      const tienePinGnd = compActivo.pads.some(p => p.id === '2' && (p.tipo === 'GND' || p.netName === 'GND'));
                      return (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '6px', paddingTop: '6px', borderTop: '1px solid #1f2937' }}>
                          <span style={{ fontSize: '0.7rem', color: '#9ca3af', fontWeight: 'bold' }}>Circuito:</span>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            <button
                              type="button"
                              onClick={() => cambiarConexionComponente(compActivo.id, 'serie')}
                              style={{
                                padding: '3px 8px',
                                borderRadius: '4px',
                                border: !tienePinGnd ? '1px solid #10b981' : '1px solid #374151',
                                background: !tienePinGnd ? 'rgba(16, 185, 129, 0.2)' : '#1f2937',
                                color: !tienePinGnd ? '#10b981' : '#9ca3af',
                                fontSize: '0.68rem',
                                fontWeight: 'bold',
                                cursor: 'pointer'
                              }}
                              title="Ambos pines en serie (paso de línea activa sin masa GND, típico en Bobinas L, Diodos D y Resistencias R)"
                            >
                              ⚡ En Serie (Paso)
                            </button>
                            <button
                              type="button"
                              onClick={() => cambiarConexionComponente(compActivo.id, 'tierra')}
                              style={{
                                padding: '3px 8px',
                                borderRadius: '4px',
                                border: tienePinGnd ? '1px solid #6b7280' : '1px solid #374151',
                                background: tienePinGnd ? 'rgba(107, 114, 128, 0.3)' : '#1f2937',
                                color: tienePinGnd ? '#f3f4f6' : '#9ca3af',
                                fontSize: '0.68rem',
                                fontWeight: 'bold',
                                cursor: 'pointer'
                              }}
                              title="Pin 2 conectado a tierra GND (típico en Capacitores de filtro o bobinas de voltaje negativo AMOLED)"
                            >
                              🛡️ A Tierra (GND)
                            </button>
                          </div>
                        </div>
                      );
                    })() : (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '6px', paddingTop: '6px', borderTop: '1px solid #1f2937' }}>
                        <span style={{ fontSize: '0.7rem', color: '#9ca3af', fontWeight: 'bold' }}>Función del Pin:</span>
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <button
                            type="button"
                            onClick={() => {
                              if (compActivo.pads[0]) {
                                actualizarPropiedadPad(compActivo.pads[0].id, 'tipo', 'DATA');
                                if (compActivo.pads[0].netName === 'GND') {
                                  actualizarPropiedadPad(compActivo.pads[0].id, 'netName', `${compActivo.nombre}_P1`);
                                }
                              }
                            }}
                            style={{
                              padding: '3px 8px',
                              borderRadius: '4px',
                              border: compActivo.pads[0]?.tipo !== 'GND' && compActivo.pads[0]?.netName !== 'GND' ? '1px solid #06b6d4' : '1px solid #374151',
                              background: compActivo.pads[0]?.tipo !== 'GND' && compActivo.pads[0]?.netName !== 'GND' ? 'rgba(6, 182, 212, 0.2)' : '#1f2937',
                              color: compActivo.pads[0]?.tipo !== 'GND' && compActivo.pads[0]?.netName !== 'GND' ? '#22d3ee' : '#9ca3af',
                              fontSize: '0.68rem',
                              fontWeight: 'bold',
                              cursor: 'pointer'
                            }}
                          >
                            ⚡ Línea / Señal
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (compActivo.pads[0]) {
                                actualizarPropiedadPad(compActivo.pads[0].id, 'tipo', 'GND');
                                actualizarPropiedadPad(compActivo.pads[0].id, 'netName', 'GND');
                              }
                            }}
                            style={{
                              padding: '3px 8px',
                              borderRadius: '4px',
                              border: compActivo.pads[0]?.tipo === 'GND' || compActivo.pads[0]?.netName === 'GND' ? '1px solid #6b7280' : '1px solid #374151',
                              background: compActivo.pads[0]?.tipo === 'GND' || compActivo.pads[0]?.netName === 'GND' ? 'rgba(107, 114, 128, 0.3)' : '#1f2937',
                              color: compActivo.pads[0]?.tipo === 'GND' || compActivo.pads[0]?.netName === 'GND' ? '#f3f4f6' : '#9ca3af',
                              fontSize: '0.68rem',
                              fontWeight: 'bold',
                              cursor: 'pointer'
                            }}
                          >
                            🛡️ Tierra (GND)
                          </button>
                        </div>
                      </div>
                    )}

                    <button
                      onClick={() => borrarComponente(compActivo.id)}
                      style={{ ...styles.btn, backgroundColor: 'rgba(239, 68, 68, 0.15)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.3)', marginTop: '8px', width: '100%', justifyContent: 'center' }}
                    >
                      <Trash2 size={13} /> Eliminar Componente
                    </button>
                      </>
                    )}
                  </div>

                  {/* Info del Pad Seleccionado con selector dinámico de pines */}
                  <div style={styles.editSection}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                      <h4 style={styles.sectionTitle}>Edición de Pin / Pad {padActivo.id}</h4>
                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', alignItems: 'center' }}>
                        {compActivo.pads.map((p) => {
                          const isSelected = selectedPadId === p.id;
                          let labelPin = `Pin ${p.id}`;
                          if (compActivo.tipo === 'Diodo') {
                            labelPin = p.id === '1' ? '🔺 Ánodo' : '⚡ Cátodo';
                          } else if (compActivo.tipo === 'Bobina') {
                            labelPin = p.id === '1' ? '🌀 In' : '🌀 Out';
                          } else if (compActivo.tipo === 'Transistor') {
                            labelPin = p.id === '1' ? 'B (Base)' : (p.id === '2' ? 'E (Emisor)' : (p.id === '3' ? 'C (Colector)' : `P${p.id}`));
                          } else if (compActivo.tipo === 'TestPoint') {
                            labelPin = `TP ${p.id}`;
                          } else if (compActivo.tipo === 'Pin_FPC') {
                            labelPin = `J ${p.id}`;
                          }

                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setSelectedPadId(p.id)}
                              style={{
                                ...styles.padSelectorBtn,
                                ...(isSelected && styles.padSelectorBtnActive),
                                fontSize: '0.68rem',
                                padding: '3px 6px'
                              }}
                              title={`Seleccionar ${labelPin} (${p.netName || 'NC'})`}
                            >
                              {labelPin} ({p.netName || 'NC'})
                            </button>
                          );
                        })}

                        {puedeEditarMapa && (
                          <>
                            <button
                              type="button"
                              onClick={() => agregarPinAComponente(compActivo.id)}
                              style={{
                                background: 'rgba(16, 185, 129, 0.2)',
                                border: '1px solid #10b981',
                                color: '#34d399',
                                borderRadius: '4px',
                                padding: '2px 6px',
                                fontSize: '0.68rem',
                                fontWeight: 'bold',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '2px'
                              }}
                              title="Añadir un pin extra a este componente (ideal para transistores, integrados, FPC)"
                            >
                              + Pin
                            </button>

                            {compActivo.pads.length > 1 && (
                              <button
                                type="button"
                                onClick={() => eliminarPinDeComponente(compActivo.id, padActivo.id)}
                                style={{
                                  background: 'rgba(239, 68, 68, 0.15)',
                                  border: '1px solid rgba(239, 68, 68, 0.4)',
                                  color: '#f87171',
                                  borderRadius: '4px',
                                  padding: '2px 5px',
                                  fontSize: '0.65rem',
                                  cursor: 'pointer'
                                }}
                                title={`Eliminar el pin actual (${padActivo.id})`}
                              >
                                ✕
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Categoría y Net Name: Editables en Modo Estudio, lectura limpia en Modo Diagnóstico */}
                    {puedeEditarMapa ? (
                      <>
                    {/* Selector Avanzado de Tipo de Línea */}
                    <div style={styles.formGroup}>
                      <label style={styles.label}>Tipo de Línea (Categoría)</label>
                      <SelectorTipoLinea
                        valor={padActivo.netName || padActivo.tipo || 'DATA'}
                        nombreComponente={compActivo?.nombre || ''}
                        idPad={padActivo?.id || ''}
                        onChange={(val, cat) => {
                          actualizarPropiedadPad(padActivo.id, 'netName', val, cat);
                        }}
                        tiposCustom={tiposCustom}
                        onAgregarTipo={(nuevo, cat) => {
                          if (nuevo && nuevo.trim()) {
                            agregarNetNamePersonalizado(nuevo, cat || 'custom');
                          }
                        }}
                        onEliminarTipo={(tipoABorrar) => {
                          if (setTiposCustom) {
                            setTiposCustom(tiposCustom.filter(t => t !== tipoABorrar));
                          }
                        }}
                      />
                    </div>

                    {/* Net Name (Línea Específica) + Gestor de Nombres */}
                    <div style={styles.formGroup}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label style={styles.label}>Net Name (Nombre de Pista / Señal)</label>
                        <button
                          type="button"
                          onClick={() => setMostrarGestorNets(!mostrarGestorNets)}
                          style={{ background: 'none', border: 'none', color: '#60a5fa', fontSize: '0.65rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}
                        >
                          <Tag size={11} /> {mostrarGestorNets ? 'Cerrar Gestor' : 'Gestionar Nets'}
                        </button>
                      </div>

                      <div style={{ display: 'flex', gap: '4px' }}>
                        <input
                          type="text"
                          list="netname-sugerencias-main"
                          value={padActivo.netName}
                          disabled={!puedeEditarMapa}
                          onChange={(e) => {
                            if (!puedeEditarMapa) return;
                            actualizarPropiedadPad(padActivo.id, 'netName', e.target.value);
                          }}
                          placeholder="Ej: PP_VDD_MAIN"
                          style={{ ...styles.inputDark, flex: 1, color: '#00ffff', fontWeight: 'bold', opacity: puedeEditarMapa ? 1 : 0.7 }}
                        />
                        {puedeEditarMapa && (
                          <button
                            type="button"
                            onClick={() => agregarNetNamePersonalizado(padActivo.netName, padActivo.categoria || deducirCategoriaDeNet(padActivo.netName))}
                            style={{ ...styles.btn, backgroundColor: '#374151', color: '#00ffff', padding: '4px 8px', fontSize: '0.7rem' }}
                            title="Guardar este nombre en la lista de sugerencias de Net Names"
                          >
                            + Guardar Net
                          </button>
                        )}
                      </div>

                      <datalist id="netname-sugerencias-main">
                        {netNamesCustom.map(n => <option key={n} value={n} />)}
                      </datalist>

                      {/* Popover / Desplegable del Gestor de Net Names con Categorías y Lista Vertical */}
                      {mostrarGestorNets && (
                        <div style={styles.gestorNetsCard}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 'bold', color: '#60a5fa' }}>Catálogo de Net Names</span>
                            <span style={{ fontSize: '0.65rem', color: '#9ca3af' }}>{netsParaMostrar.length} redes</span>
                          </div>

                          {/* 1. Selector Combobox de Categoría (Reemplaza botones horizontales) */}
                          <div style={{ marginBottom: '8px' }}>
                            <select
                              value={categoriaNetFiltro}
                              onChange={(e) => setCategoriaNetFiltro(e.target.value)}
                              style={{
                                width: '100%',
                                background: '#111827',
                                color: '#38bdf8',
                                border: '1px solid #3b82f6',
                                borderRadius: '6px',
                                padding: '5px 8px',
                                fontSize: '0.74rem',
                                fontWeight: 'bold',
                                outline: 'none',
                                cursor: 'pointer'
                              }}
                            >
                              {Object.keys(CATEGORIAS_NETS).map(k => (
                                <option key={k} value={k}>{CATEGORIAS_NETS[k].label}</option>
                              ))}
                            </select>
                          </div>

                          {/* 2. Formulario para guardar nueva red en la categoría activa */}
                          <div style={{ display: 'flex', gap: '4px', marginBottom: '8px' }}>
                            <input
                              type="text"
                              placeholder={`Nueva red (${CATEGORIAS_NETS[categoriaNetFiltro]?.label.split(' ')[1] || 'red'})...`}
                              value={nuevoNetInput}
                              onChange={(e) => setNuevoNetInput(e.target.value)}
                              style={{ ...styles.inputDark, fontSize: '0.72rem', padding: '4px 6px', flex: 1 }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  agregarNetNamePersonalizado(nuevoNetInput, categoriaNetFiltro);
                                }
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => agregarNetNamePersonalizado(nuevoNetInput, categoriaNetFiltro)}
                              disabled={!nuevoNetInput.trim()}
                              style={{
                                ...styles.btn,
                                backgroundColor: nuevoNetInput.trim() ? '#0284c7' : '#374151',
                                color: 'white',
                                padding: '4px 8px',
                                fontSize: '0.68rem',
                                whiteSpace: 'nowrap',
                                cursor: nuevoNetInput.trim() ? 'pointer' : 'not-allowed'
                              }}
                              title="Guardar en esta categoría localmente para reusar siempre"
                            >
                              💾 Guardar
                            </button>
                          </div>

                          {/* 3. Lista VERTICAL de Net Names (1 columna vertical con scroll sin recortes horizontales) */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '150px', overflowY: 'auto', paddingRight: '2px', scrollbarWidth: 'thin' }}>
                            {netsParaMostrar.length > 0 ? (
                              netsParaMostrar.map((net) => {
                                const isSelected = padActivo.netName === net;
                                const esEstandar = Object.values(CATEGORIAS_NETS).some(c => c.items && c.items.includes(net));
                                return (
                                  <div
                                    key={net}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      background: isSelected ? 'rgba(0,255,255,0.18)' : '#111827',
                                      border: isSelected ? '1px solid #00ffff' : '1px solid #374151',
                                      borderRadius: '5px',
                                      padding: '5px 8px',
                                      cursor: 'pointer',
                                      transition: 'all 0.15s'
                                    }}
                                    onClick={() => {
                                      const cat = (categoriaNetFiltro && categoriaNetFiltro !== 'todas') ? categoriaNetFiltro : deducirCategoriaDeNet(net);
                                      actualizarPropiedadPad(padActivo.id, 'netName', net, cat);
                                    }}
                                    onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.backgroundColor = '#1f2937'; }}
                                    onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.backgroundColor = '#111827'; }}
                                  >
                                    <span
                                      style={{
                                        fontWeight: 'bold',
                                        fontSize: '0.74rem',
                                        color: isSelected ? '#00ffff' : '#f3f4f6',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis'
                                      }}
                                      title={`Asignar "${net}" a este pin`}
                                    >
                                      {net}
                                    </span>
                                    {!esEstandar && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          eliminarNetNamePersonalizado(net);
                                        }}
                                        style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: '0 4px', fontSize: '0.7rem', fontWeight: 'bold' }}
                                        title="Eliminar este Net Name de la lista personal"
                                      >
                                        ✕
                                      </button>
                                    )}
                                  </div>
                                );
                              })
                            ) : (
                              <div style={{ fontSize: '0.72rem', color: '#64748b', textAlign: 'center', padding: '10px 0' }}>
                                No hay redes en esta categoría.
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                      </>
                    ) : (
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '7px 10px',
                        backgroundColor: '#0c0f18',
                        borderRadius: '6px',
                        border: '1px solid #1f2937'
                      }}>
                        <div>
                          <div style={{ fontSize: '0.62rem', color: '#9ca3af' }}>Pista / Señal (Net):</div>
                          <strong style={{ fontSize: '0.82rem', color: '#00ffff' }}>{padActivo.netName || 'Sin Net'}</strong>
                        </div>
                        {(() => {
                          const catInfo = obtenerCategoriaInfo(padActivo.netName || padActivo.tipo, padActivo);
                          return (
                            <span style={{
                              fontSize: '0.64rem',
                              padding: '2px 7px',
                              borderRadius: '5px',
                              backgroundColor: `${catInfo.color}22`,
                              border: `1px solid ${catInfo.color}66`,
                              color: catInfo.color,
                              fontWeight: 'bold'
                            }}>
                              {catInfo.label}
                            </span>
                          );
                        })()}
                      </div>
                    )}

                    <div style={styles.divider} />

                    {/* Medición en vivo HUD Panel */}
                    <div style={styles.liveRecordBox}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: ESCALAS_CONFIG.find(e => e.id === activeScale)?.border || '#60a5fa' }}>
                          Captura ({activeScale.toUpperCase()})
                        </span>
                        <button
                          onClick={() => setAutoHoldActivo(!autoHoldActivo)}
                          style={{
                            fontSize: '0.65rem',
                            fontWeight: 'bold',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            border: 'none',
                            backgroundColor: autoHoldActivo ? '#10b981' : '#374151',
                            color: '#fff',
                            cursor: 'pointer'
                          }}
                        >
                          {autoHoldActivo ? 'HOLD ACTIVO' : 'ACTIVAR HOLD'}
                        </button>
                      </div>

                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          onClick={() => {
                            guardarSnapshotHistorial();
                            confirmarMedicionActual(lecturaEnVivo, true);
                          }}
                          disabled={lecturaEnVivo === '----'}
                          style={{ ...styles.btn, flex: 1, backgroundColor: ESCALAS_CONFIG.find(e => e.id === activeScale)?.color || '#3b82f6', color: 'white' }}
                          title={`Registrar valor en escala ${activeScale.toUpperCase()}`}
                        >
                          Grabar {activeScale.toUpperCase()}: {lecturaEnVivo}
                        </button>

                        <button
                          onClick={() => {
                            guardarSnapshotHistorial();
                            confirmarMedicionActual('OL', true);
                          }}
                          style={{ ...styles.btn, backgroundColor: '#f97316', color: 'white' }}
                          title="Registrar circuito abierto (OL)"
                        >
                          OL
                        </button>
                      </div>
                      <div style={{ fontSize: '0.6rem', color: '#9ca3af', marginTop: '6px', textAlign: 'center' }}>
                        * Al grabar (o con AutoHold), avanza automáticamente al siguiente componente (saltando pines GND).
                      </div>
                    </div>

                    {/* Toggles de Sincronización / Propagación de Red */}
                    {activeNetName && esRedPropagable(activeNetName) && (
                      <div style={{
                        marginTop: '10px',
                        padding: '8px 10px',
                        backgroundColor: '#111827',
                        borderRadius: '8px',
                        border: '1px solid #1f2937',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px'
                      }}>
                        <div style={{ fontSize: '0.7rem', color: '#9ca3af', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>Red: <strong style={{ color: '#00ffff' }}>{activeNetName}</strong></span>
                          <span style={{ color: '#38bdf8', fontWeight: 'bold' }}>{padsMismaRed.length} puntos en placa</span>
                        </div>
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.68rem', color: propagarRedSano ? '#34d399' : '#6b7280', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={propagarRedSano}
                              onChange={(e) => setPropagarRedSano(e.target.checked)}
                            />
                            Propagar Sano
                          </label>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.68rem', color: propagarRedActual ? '#f59e0b' : '#6b7280', cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={propagarRedActual}
                              onChange={(e) => setPropagarRedActual(e.target.checked)}
                            />
                            Propagar Med. Actual
                          </label>
                        </div>
                      </div>
                    )}

                    {/* Panel de Valores: Enfocado en la Escala Activa */}
                    {(() => {
                      const cfgEscalaActiva = ESCALAS_CONFIG.find(e => e.id === activeScale) || ESCALAS_CONFIG[0];
                      const propSanoActivo = getPropSano(activeScale);
                      const propActualActivo = getPropActual(activeScale);
                      const valActual = padActivo[propActualActivo];
                      const valSano = padActivo[propSanoActivo];

                      // Coincidencia con FPC activo para sugerencia rápida
                      const conectorParaSugerencia = fpcSeleccionadoId
                        ? conectoresFpc.find(c => String(c.id) === String(fpcSeleccionadoId))
                        : conectoresFpc[0];
                      const padNetNorm = normalizarNetName(padActivo.netName);
                      const pinFpcCoincidente = (conectorParaSugerencia && padNetNorm && esRedPropagable(padNetNorm))
                        ? conectorParaSugerencia.pines.find(p =>
                            normalizarNetName(p.nombre) === padNetNorm ||
                            String(p.id) === padNetNorm ||
                            `PIN_${p.id}` === padNetNorm
                          )
                        : null;
                      const valoresFpcSugeridos = pinFpcCoincidente
                        ? obtenerValoresPinFpc(pinFpcCoincidente, activeScale)
                        : null;
                      const valorFpcDisponible = valoresFpcSugeridos
                        ? (valoresFpcSugeridos.valorSano !== '---' ? valoresFpcSugeridos.valorSano : valoresFpcSugeridos.valorActual)
                        : null;

                      return (
                        <div style={{ marginTop: '10px' }}>
                          {/* Tarjeta Principal de la Escala Seleccionada */}
                          <div style={{
                            backgroundColor: '#0c0f18',
                            border: `1px solid ${cfgEscalaActiva.color}55`,
                            borderRadius: '10px',
                            padding: '12px',
                            boxShadow: `0 0 15px ${cfgEscalaActiva.color}15`
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                              <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: cfgEscalaActiva.border, display: 'flex', alignItems: 'center', gap: '5px' }}>
                                {cfgEscalaActiva.label}
                              </span>
                              <button
                                type="button"
                                onClick={() => setMostrarTodasEscalas(!mostrarTodasEscalas)}
                                style={{ background: 'none', border: 'none', color: '#9ca3af', fontSize: '0.68rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}
                                title="Ver o editar las demás escalas de este pad"
                              >
                                {mostrarTodasEscalas ? '▲ Ocultar otras' : '▼ Ver todas las escalas'}
                              </button>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', alignItems: 'center' }}>
                              {/* Valor Sano Referencia */}
                              <div>
                                <label style={{ fontSize: '0.68rem', color: '#9ca3af', display: 'block', marginBottom: '4px' }}>
                                  Valor Sano ({cfgEscalaActiva.unidad}):
                                </label>
                                <input
                                  type="text"
                                  placeholder="---"
                                  disabled={!puedeEditarMapa}
                                  value={valSano !== undefined && valSano !== '---' ? valSano : ''}
                                  onFocus={(e) => {
                                    valorInicialSanoRef.current = e.target.value || '';
                                    snapshotTomadoSanoRef.current = false;
                                  }}
                                  onChange={(e) => {
                                    if (!puedeEditarMapa) return;
                                    if (!snapshotTomadoSanoRef.current) {
                                      guardarSnapshotHistorial();
                                      snapshotTomadoSanoRef.current = true;
                                    }
                                    actualizarPropiedadPad(padActivo.id, propSanoActivo, e.target.value);
                                  }}
                                  onBlur={(e) => {
                                    if (!puedeEditarMapa) return;
                                    const norm = normalizarValorMedicion(e.target.value);
                                    if (norm !== e.target.value) {
                                      actualizarPropiedadPad(padActivo.id, propSanoActivo, norm);
                                    }
                                    snapshotTomadoSanoRef.current = false;
                                    valorInicialSanoRef.current = norm;
                                  }}
                                  style={{
                                    width: '100%',
                                    padding: '8px',
                                    backgroundColor: '#111827',
                                    border: `1px solid ${cfgEscalaActiva.border}`,
                                    borderRadius: '6px',
                                    color: '#fff',
                                    fontWeight: 'bold',
                                    fontSize: '0.95rem',
                                    textAlign: 'center',
                                    outline: 'none',
                                    opacity: puedeEditarMapa ? 1 : 0.65,
                                    cursor: puedeEditarMapa ? 'text' : 'not-allowed'
                                  }}
                                  title={puedeEditarMapa ? 'Valor de referencia de placa sana' : 'Protegido en Modo Diagnóstico'}
                                />
                              </div>

                              {/* Medición Registrada Actual (Editable Manualmente) */}
                              <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                                  <label style={{ fontSize: '0.68rem', color: '#9ca3af' }}>
                                    Medición Actual:
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      guardarSnapshotHistorial();
                                      confirmarMedicionActual('---', false);
                                      valorInicialMedicionActualRef.current = '---';
                                    }}
                                    style={{ background: 'none', border: 'none', color: '#6b7280', fontSize: '0.65rem', cursor: 'pointer', textDecoration: 'underline' }}
                                    title="Limpiar medición de este pad"
                                  >
                                    Limpiar
                                  </button>
                                </div>
                                <input
                                  type="text"
                                  placeholder="---"
                                  value={inputMedicionLocal}
                                  onFocus={() => {
                                    valorInicialMedicionActualRef.current = inputMedicionLocal || '';
                                  }}
                                  onChange={(e) => setInputMedicionLocal(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      const norm = normalizarValorMedicion(inputMedicionLocal);
                                      const inicialNorm = normalizarValorMedicion(valorInicialMedicionActualRef.current);
                                      if (norm !== inicialNorm) {
                                        guardarSnapshotHistorial();
                                      }
                                      confirmarMedicionActual(norm, true);
                                      valorInicialMedicionActualRef.current = norm;
                                    }
                                  }}
                                  onBlur={() => {
                                    const norm = normalizarValorMedicion(inputMedicionLocal);
                                    const inicialNorm = normalizarValorMedicion(valorInicialMedicionActualRef.current);
                                    if (norm !== inicialNorm) {
                                      guardarSnapshotHistorial();
                                      confirmarMedicionActual(norm, false);
                                      valorInicialMedicionActualRef.current = norm;
                                    }
                                  }}
                                  style={{
                                    width: '100%',
                                    padding: '8px',
                                    backgroundColor: '#111827',
                                    border: `1px solid ${obtenerColorDePad(padActivo, compActivo.id)}`,
                                    borderRadius: '6px',
                                    color: obtenerColorDePad(padActivo, compActivo.id),
                                    fontWeight: 'bold',
                                    fontSize: '0.95rem',
                                    textAlign: 'center',
                                    outline: 'none'
                                  }}
                                  title="Escribe la medición y presiona Enter para guardar (avanza automáticamente si estás en medición guiada)"
                                />
                              </div>
                            </div>

                            {/* Sugerencia Rápida si existe coincidencia en FPC */}
                            {valorFpcDisponible && valorFpcDisponible !== '---' && (
                              <div style={{
                                marginTop: '10px',
                                padding: '6px 8px',
                                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                                border: '1px solid rgba(16, 185, 129, 0.3)',
                                borderRadius: '6px',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center'
                              }}>
                                <span style={{ fontSize: '0.68rem', color: '#34d399' }}>
                                  💡 En FPC ({pinFpcCoincidente.nombre}): <strong>{valorFpcDisponible} {cfgEscalaActiva.unidad}</strong>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    guardarSnapshotHistorial();
                                    confirmarMedicionActual(valorFpcDisponible, false);
                                  }}
                                  style={{
                                    padding: '2px 7px',
                                    backgroundColor: '#10b981',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: '4px',
                                    fontSize: '0.65rem',
                                    fontWeight: 'bold',
                                    cursor: 'pointer'
                                  }}
                                  title="Copiar valor de FPC a Medición Actual"
                                >
                                  Copiar
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Vista Expandible de Todas las Escalas Secundarias */}
                          {mostrarTodasEscalas && (
                            <div style={{ marginTop: '8px', padding: '10px', backgroundColor: '#0c0f18', borderRadius: '8px', border: '1px solid #1f2937', animation: 'fadeIn 0.2s' }}>
                              <div style={{ fontSize: '0.68rem', color: '#9ca3af', fontWeight: 'bold', marginBottom: '6px' }}>
                                Otras Escalas Secundarias
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                                {ESCALAS_CONFIG.filter(e => e.id !== activeScale).map(esc => {
                                  const propS = getPropSano(esc.id);
                                  const propA = getPropActual(esc.id);
                                  const vS = padActivo[propS];
                                  const vA = padActivo[propA];

                                  return (
                                    <div key={esc.id} style={{ backgroundColor: '#111827', padding: '6px', borderRadius: '6px', border: '1px solid #27303f' }}>
                                      <div style={{ fontSize: '0.65rem', color: esc.border, fontWeight: 'bold' }}>{esc.label}</div>
                                      <input
                                        type="text"
                                        placeholder="Ref Sano"
                                        value={vS !== undefined && vS !== '---' ? vS : ''}
                                        onChange={(e) => actualizarPropiedadPad(padActivo.id, propS, e.target.value)}
                                        style={{ ...styles.smallInput, width: '100%', fontSize: '0.75rem', padding: '2px 4px', margin: '3px 0', textAlign: 'center' }}
                                      />
                                      <div style={{ fontSize: '0.65rem', color: '#9ca3af', textAlign: 'center', marginTop: '2px' }}>
                                        Act: <strong style={{ color: vA && vA !== '---' ? esc.color : '#6b7280' }}>{vA || '---'}</strong>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                  </div>

                </div>
              ) : (
                <div style={{ color: '#9ca3af', fontSize: '0.8rem', textAlign: 'center', marginTop: '40px' }}>
                  <HelpCircle size={32} style={{ color: '#4b5563', margin: '0 auto 10px auto', display: 'block' }} />
                  Haz clic en un componente o pad para ver y editar sus propiedades.
                </div>
              )}
            </div>

            {/* Lista Resumen de Componentes en Orden de Creación (Filtrada por Cara Activa) */}
            <div style={{ marginTop: 'auto', borderTop: '1px solid #374151', paddingTop: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <h4 style={{ ...styles.sectionTitle }}>
                  {sectorPlaca === 'Placa Completa'
                    ? `Cara ${caraPlaca} · 📐 Placa Completa (${componentesVisibles.length})`
                    : `Cara ${caraPlaca} · 🔍 ${sectorPlaca} (${componentesVisibles.length})`}
                  <span style={{ fontSize: '0.65rem', color: '#6b7280', fontWeight: 'normal', marginLeft: '6px' }}>Total Sector: {componentes.length}</span>
                </h4>
                <span style={{ fontSize: '0.65rem', color: '#9ca3af' }}>Orden Creación</span>
              </div>
              <div style={styles.compListContainer}>
                {componentesVisibles.map((c, idx) => (
                  <div
                    key={c.id}
                    onClick={() => { setSelectedCompId(c.id); setSelectedPadId('1'); }}
                    style={{
                      ...styles.compListItem,
                      backgroundColor: selectedCompId === c.id ? '#3b82f6' : '#111827',
                      color: selectedCompId === c.id ? '#fff' : '#d1d5db'
                    }}
                  >
                    <span>#{idx + 1} {c.nombre}</span>
                    <span style={{ fontSize: '0.65rem', opacity: 0.7 }}>{c.tipo}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* BANDEJA RETRÁCTIL DE PINES FPC */}
        <BandejaPinesFPC
          abierto={drawerFpcAbierto}
          onCerrar={() => {
            setDrawerFpcAbierto(false);
            setPinFpcActivoParaVincular(null);
          }}
          conectoresFpc={conectoresFpc}
          fpcSeleccionadoId={fpcSeleccionadoId}
          onCambiarFpcSeleccionado={(id) => setFpcSeleccionadoId(id)}
          componentes={componentes}
          escala={activeScale}
          destinoTransferencia={destinoTransferenciaFpc}
          onCambiarDestinoTransferencia={(dest) => setDestinoTransferenciaFpc(dest)}
          pinFpcActivoParaVincular={pinFpcActivoParaVincular}
          onSeleccionarPinParaVincular={(pin) => {
            setPinFpcActivoParaVincular(pin);
            if (pin && modoMedicionGuiada) {
              setModoMedicionGuiada(false);
            }
          }}
          onAplicarAutoMatch={handleAplicarAutoMatch}
          onHoverPin={(pin) => setHoveredPinFpc(pin)}
          onLeavePin={() => setHoveredPinFpc(null)}
        />

      </div>

      {/* MODAL MODERNO DE ENLACES DE IMAGEN (POSTIMAGES / URL DIRECTA) */}
      {modalUrlConfig.abierto && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(6px)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: '#111827',
            border: '1.5px solid #374151',
            borderRadius: '12px',
            padding: '20px',
            width: '100%',
            maxWidth: '480px',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #374151', paddingBottom: '10px' }}>
              <span style={{ fontSize: '0.95rem', fontWeight: 'bold', color: '#60a5fa', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Link size={18} /> {modalUrlConfig.tipo === 'placa' ? `URL Imagen: Cara ${caraPlaca} · ${sectorPlaca}` : `URL Esquema: ${sectorPlaca}`}
              </span>
              <button
                onClick={() => setModalUrlConfig({ abierto: false, tipo: 'placa', urlInput: '' })}
                style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: '0.75rem', color: '#9ca3af', margin: 0, lineHeight: 1.4 }}>
              Pega el enlace directo de la imagen (ej: <code style={{ color: '#00ffff' }}>https://i.postimg.cc/...</code>).
              Al usar enlaces directos de <strong>PostImages.org</strong>, no consumes espacio en la base de datos.
            </p>

            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                placeholder="https://i.postimg.cc/..."
                value={modalUrlConfig.urlInput}
                onChange={(e) => setModalUrlConfig(prev => ({ ...prev, urlInput: e.target.value }))}
                style={{ ...styles.inputDark, flex: 1, padding: '8px 10px', fontSize: '0.8rem' }}
                autoFocus
              />
              <button
                type="button"
                onClick={async () => {
                  try {
                    const text = await navigator.clipboard.readText();
                    if (text) setModalUrlConfig(prev => ({ ...prev, urlInput: text.trim() }));
                  } catch (e) {
                    alert('No se pudo acceder al portapapeles. Pega manualmente con Ctrl + V.');
                  }
                }}
                style={{ ...styles.btn, backgroundColor: '#374151', color: '#e5e7eb', whiteSpace: 'nowrap' }}
              >
                <Clipboard size={14} /> Pegar
              </button>
            </div>

            {modalUrlConfig.urlInput && (
              <div style={{ backgroundColor: '#0a0d16', borderRadius: '8px', padding: '8px', textAlign: 'center', border: '1px solid #1f2937' }}>
                <div style={{ fontSize: '0.65rem', color: '#6b7280', marginBottom: '4px' }}>Previsualización:</div>
                <img
                  src={modalUrlConfig.urlInput}
                  alt="Preview"
                  style={{ maxHeight: '140px', maxWidth: '100%', objectFit: 'contain', borderRadius: '4px' }}
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button
                type="button"
                onClick={() => setModalUrlConfig({ abierto: false, tipo: 'placa', urlInput: '' })}
                style={{ ...styles.btn, backgroundColor: '#1f2937', color: '#9ca3af' }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={aplicarModalUrl}
                style={{ ...styles.btn, backgroundColor: '#3b82f6', color: '#ffffff' }}
              >
                Aplicar Imagen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL SUBMENÚ: EXPLORADOR DE SECTORES Y CARAS DE LA PLACA */}
      {modalExploradorSectores && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.78)',
          backdropFilter: 'blur(7px)',
          zIndex: 3500,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: '#111827',
            border: '1px solid #374151',
            borderRadius: '14px',
            width: '100%',
            maxWidth: '680px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 25px 60px rgba(0,0,0,0.85)'
          }}>
            {/* Encabezado del Explorador */}
            <div style={{
              padding: '16px 20px',
              borderBottom: '1px solid #1f2937',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: '#0f172a'
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FolderOpen size={20} color="#38bdf8" />
                  <h3 style={{ margin: 0, color: '#ffffff', fontSize: '1rem', fontWeight: 'bold' }}>
                    EXPLORADOR DE SECTORES Y CARAS
                  </h3>
                </div>
                <p style={{ margin: '4px 0 0 0', color: '#9ca3af', fontSize: '0.74rem' }}>
                  Modelo: <strong style={{ color: '#38bdf8' }}>{nombreModelo ? nombreModelo.toUpperCase() : 'PLACA ACTIVA'}</strong> · Vista en pantalla: <strong style={{ color: '#00ffff' }}>Cara {caraPlaca} · {sectorPlaca}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalExploradorSectores(false)}
                style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '6px' }}
                title="Cerrar ventana"
              >
                <X size={20} />
              </button>
            </div>

            {/* Cuerpo del Explorador */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '22px' }}>

              {/* Sección 1: Sectores Disponibles / Guardados en este modelo */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#10b981', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <CheckCircle2 size={16} /> SECTORES DISPONIBLES EN ESTE MODELO ({sectoresDisponibles.length})
                  </span>
                  <span style={{ fontSize: '0.7rem', color: '#6b7280' }}>
                    Selecciona una cara para abrirla directamente en el visor
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {sectoresDisponibles.map((sec) => (
                    <div
                      key={sec.nombre}
                      style={{
                        backgroundColor: sec.esActual ? 'rgba(56, 189, 248, 0.08)' : '#1f2937',
                        border: sec.esActual ? '1px solid #38bdf8' : '1px solid #374151',
                        borderRadius: '10px',
                        padding: '12px 16px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        flexWrap: 'wrap'
                      }}
                    >
                      <div style={{ flex: 1, minWidth: '220px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <strong style={{ color: '#ffffff', fontSize: '0.9rem' }}>{sec.nombre}</strong>
                          {sec.esActual && (
                            <span style={{ fontSize: '0.65rem', background: '#38bdf8', color: '#000', padding: '2px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                              ACTIVO EN PANTALLA
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: '10px', fontSize: '0.72rem', color: '#9ca3af', flexWrap: 'wrap' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ color: sec.compsA > 0 ? '#60a5fa' : '#6b7280', fontWeight: 'bold' }}>🅰️ Cara A:</span>
                            {sec.compsA} SMD {sec.hasImgA ? '· 📷 Foto' : '· ✕ Sin foto'}
                          </span>
                          <span>•</span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <span style={{ color: sec.compsB > 0 ? '#a78bfa' : '#6b7280', fontWeight: 'bold' }}>🅱️ Cara B:</span>
                            {sec.compsB} SMD {sec.hasImgB ? '· 📷 Foto' : '· ✕ Sin foto'}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => {
                            cambiarSector(sec.nombre, 'A');
                            setModalExploradorSectores(false);
                          }}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '6px',
                            border: 'none',
                            background: sec.esActual && caraPlaca === 'A' ? '#2563eb' : '#374151',
                            color: '#ffffff',
                            fontSize: '0.74rem',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            boxShadow: sec.esActual && caraPlaca === 'A' ? '0 0 8px rgba(37,99,235,0.5)' : 'none'
                          }}
                          title={`Cargar Cara A del sector "${sec.nombre}"`}
                        >
                          🅰️ Cara A · {sec.nombre}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            cambiarSector(sec.nombre, 'B');
                            setModalExploradorSectores(false);
                          }}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '6px',
                            border: 'none',
                            background: sec.esActual && caraPlaca === 'B' ? '#7c3aed' : '#374151',
                            color: '#ffffff',
                            fontSize: '0.74rem',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            boxShadow: sec.esActual && caraPlaca === 'B' ? '0 0 8px rgba(124,58,237,0.5)' : 'none'
                          }}
                          title={`Cargar Cara B del sector "${sec.nombre}"`}
                        >
                          🅱️ Cara B · {sec.nombre}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSectorModalOrigen(sec.nombre);
                            setSectorDestinoInput(sec.nombre === 'Placa Completa' ? 'Backlight / Pantalla LCD' : '');
                            setModalReasignarSector(true);
                          }}
                          style={{
                            padding: '6px 10px',
                            borderRadius: '6px',
                            border: '1px solid #3b82f6',
                            background: 'rgba(59, 130, 246, 0.12)',
                            color: '#60a5fa',
                            fontSize: '0.74rem',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                          title={`Reasignar o renombrar el sector "${sec.nombre}"`}
                        >
                          <Edit3 size={13} /> Reasignar
                        </button>
                        {Object.keys(sectores).length > 1 && (
                          <button
                            type="button"
                            onClick={() => eliminarSector(sec.nombre)}
                            style={{
                              padding: '6px 8px',
                              borderRadius: '6px',
                              border: '1px solid #4b5563',
                              background: 'transparent',
                              color: '#ef4444',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center'
                            }}
                            title="Eliminar este sector"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sección 2: Mapear una Nueva Zona / Sector */}
              <div style={{ borderTop: '1px solid #1f2937', paddingTop: '16px' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                  <Plus size={16} /> CREAR O MAPEAR OTRO SECTOR DE LA PLACA
                </span>
                <p style={{ margin: '0 0 12px 0', color: '#9ca3af', fontSize: '0.72rem' }}>
                  Selecciona una zona sugerida para mapear un sector con su propia foto de placa y componentes independientes:
                </p>

                {/* Chips de Sectores Sugeridos no mapeados */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '14px' }}>
                  {SECTORES_PRESET
                    .filter(preset => !sectoresDisponibles.some(d => d.nombre === preset))
                    .map(preset => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          cambiarSector(preset, 'A');
                          setModalExploradorSectores(false);
                        }}
                        style={{
                          background: '#1f2937',
                          border: '1px dashed #4b5563',
                          color: '#d1d5db',
                          padding: '6px 12px',
                          borderRadius: '6px',
                          fontSize: '0.72rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        + {preset}
                      </button>
                    ))}
                </div>

                {/* Formulario de Sector Personalizado */}
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="text"
                    value={nuevoSectorInput}
                    onChange={(e) => setNuevoSectorInput(e.target.value)}
                    placeholder="Escribir nombre de sector personalizado (ej: Subplaca Carga)..."
                    style={{
                      flex: 1,
                      backgroundColor: '#0b0f19',
                      border: '1px solid #374151',
                      color: '#ffffff',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      fontSize: '0.75rem',
                      outline: 'none'
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && nuevoSectorInput.trim()) {
                        cambiarSector(nuevoSectorInput.trim(), 'A');
                        setNuevoSectorInput('');
                        setModalExploradorSectores(false);
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (nuevoSectorInput.trim()) {
                        cambiarSector(nuevoSectorInput.trim(), 'A');
                        setNuevoSectorInput('');
                        setModalExploradorSectores(false);
                      }
                    }}
                    style={{
                      backgroundColor: '#2563eb',
                      color: '#ffffff',
                      border: 'none',
                      padding: '8px 16px',
                      borderRadius: '6px',
                      fontSize: '0.75rem',
                      fontWeight: 'bold',
                      cursor: 'pointer'
                    }}
                  >
                    + Mapear Sector
                  </button>
                </div>
              </div>

            </div>

            {/* Footer del Modal */}
            <div style={{
              padding: '12px 20px',
              borderTop: '1px solid #1f2937',
              backgroundColor: '#0f172a',
              display: 'flex',
              justifyContent: 'flex-end'
            }}>
              <button
                type="button"
                onClick={() => setModalExploradorSectores(false)}
                style={{
                  padding: '6px 16px',
                  backgroundColor: '#374151',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  fontWeight: 'bold',
                  cursor: 'pointer'
                }}
              >
                Cerrar
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL MODERNO PARA REASIGNAR / RENOMBRAR SECTOR */}
      {modalReasignarSector && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.82)',
          backdropFilter: 'blur(8px)',
          zIndex: 4000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: '#111827',
            border: '1.5px solid #38bdf8',
            borderRadius: '14px',
            width: '100%',
            maxWidth: '520px',
            boxShadow: '0 25px 60px rgba(0,0,0,0.85)',
            overflow: 'hidden'
          }}>
            <div style={{
              padding: '14px 18px',
              borderBottom: '1px solid #1f2937',
              backgroundColor: '#0f172a',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Edit3 size={18} color="#38bdf8" />
                <h3 style={{ margin: 0, color: '#ffffff', fontSize: '0.95rem', fontWeight: 'bold' }}>
                  REASIGNAR / RENOMBRAR SECTOR
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalReasignarSector(false)}
                style={{ background: 'transparent', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '4px' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ background: '#1f2937', padding: '12px 14px', borderRadius: '8px', border: '1px solid #374151', fontSize: '0.78rem', color: '#d1d5db' }}>
                <div>Sector origen a reasignar: <strong style={{ color: '#00ffff' }}>{sectorModalOrigen || sectorPlaca}</strong></div>
                <div style={{ fontSize: '0.72rem', color: '#9ca3af', marginTop: '4px' }}>
                  Se transferirá la foto de la placa (Cara A y B) y los <strong>{componentes.length}</strong> componentes SMD mapeados a la nueva sección sin perder nada.
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: '#9ca3af', marginBottom: '8px' }}>
                  Selecciona la sección correcta:
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {[
                    'Backlight / Pantalla LCD',
                    'Área Carga / PMIC',
                    'Área CPU / Memoria UFS',
                    'Área Conectores FPC',
                    'Área RF / Transceiver',
                    'Área Audio / Códec',
                    'Área Cámaras / Sensores',
                    'Wi-Fi & Bluetooth',
                    'Placa Completa'
                  ].map(sec => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSectorDestinoInput(sec)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '6px',
                        border: sectorDestinoInput === sec ? '1.5px solid #00ffff' : '1px solid #374151',
                        background: sectorDestinoInput === sec ? 'rgba(0, 255, 255, 0.15)' : '#1f2937',
                        color: sectorDestinoInput === sec ? '#00ffff' : '#d1d5db',
                        fontSize: '0.72rem',
                        fontWeight: sectorDestinoInput === sec ? 'bold' : 'normal',
                        cursor: 'pointer'
                      }}
                    >
                      {sec === 'Backlight / Pantalla LCD' ? '💡 ' : ''}
                      {sec === 'Placa Completa' ? '📐 ' : ''}
                      {sec}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 'bold', color: '#9ca3af', marginBottom: '6px' }}>
                  O escribe un nombre personalizado:
                </label>
                <input
                  type="text"
                  value={sectorDestinoInput}
                  onChange={(e) => setSectorDestinoInput(e.target.value)}
                  placeholder="Ej: Subplaca Carga, Conector Flex..."
                  style={{
                    width: '100%',
                    backgroundColor: '#0b0f19',
                    border: '1px solid #374151',
                    borderRadius: '6px',
                    padding: '8px 12px',
                    color: '#fff',
                    fontSize: '0.8rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && sectorDestinoInput.trim()) {
                      reasignarSector(sectorModalOrigen || sectorPlaca, sectorDestinoInput.trim());
                    }
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setModalReasignarSector(false)}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '6px',
                    border: '1px solid #374151',
                    background: 'transparent',
                    color: '#9ca3af',
                    fontSize: '0.75rem',
                    cursor: 'pointer'
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={!sectorDestinoInput.trim()}
                  onClick={() => reasignarSector(sectorModalOrigen || sectorPlaca, sectorDestinoInput.trim())}
                  style={{
                    padding: '7px 16px',
                    borderRadius: '6px',
                    border: 'none',
                    background: sectorDestinoInput.trim() ? '#2563eb' : '#374151',
                    color: '#fff',
                    fontSize: '0.75rem',
                    fontWeight: 'bold',
                    cursor: sectorDestinoInput.trim() ? 'pointer' : 'not-allowed',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Check size={14} /> Reasignar Todo a Este Sector
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// --- ESTILOS EN JAVASCRIPT INLINE (Dark High-Tech UI) ---
const styles = {
  container: {
    backgroundColor: '#111827',
    color: '#f3f4f6',
    fontFamily: 'Consolas, monospace, system-ui',
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    width: '100%',
    borderRadius: '12px',
    border: '2px solid #374151',
    overflow: 'hidden',
    boxSizing: 'border-box',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.4)'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 15px',
    backgroundColor: '#1f2937',
    borderBottom: '2px solid #374151',
    flexWrap: 'wrap',
    gap: '8px'
  },
  layerBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '6px 15px',
    backgroundColor: '#111827',
    borderBottom: '1.5px solid #1f2937',
    flexWrap: 'wrap',
    gap: '8px'
  },
  divider: {
    width: '1px',
    height: '22px',
    backgroundColor: '#374151',
    alignSelf: 'center'
  },
  btn: {
    padding: '6px 12px',
    borderRadius: '6px',
    border: 'none',
    cursor: 'pointer',
    fontWeight: 'bold',
    fontSize: '0.75rem',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    transition: 'all 0.15s ease-in-out',
    userSelect: 'none'
  },
  toolBtn: {
    padding: '5px 10px',
    borderRadius: '6px',
    border: 'none',
    color: '#9ca3af',
    background: 'transparent',
    cursor: 'pointer',
    fontWeight: 'bold',
    fontSize: '0.75rem',
    transition: 'all 0.15s'
  },
  toolBtnActive: {
    color: '#00ffff',
    backgroundColor: '#1f2937',
    boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.5)'
  },
  capaBtn: {
    padding: '4px 8px',
    borderRadius: '4px',
    border: 'none',
    color: '#9ca3af',
    background: 'transparent',
    cursor: 'pointer',
    fontWeight: 'bold',
    fontSize: '0.7rem',
    transition: 'all 0.15s'
  },
  capaBtnActive: {
    color: '#ffffff',
    backgroundColor: '#374151'
  },
  selectDark: {
    backgroundColor: '#111827',
    border: '1px solid #374151',
    color: 'white',
    borderRadius: '6px',
    padding: '4px 8px',
    fontSize: '0.75rem',
    cursor: 'pointer',
    outline: 'none'
  },
  numInput: {
    backgroundColor: '#111827',
    border: '1px solid #374151',
    color: '#00ffff',
    borderRadius: '6px',
    padding: '4px',
    width: '36px',
    textAlign: 'center',
    fontSize: '0.75rem',
    outline: 'none'
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '5px',
    fontSize: '0.75rem',
    color: '#d1d5db',
    cursor: 'pointer',
    userSelect: 'none'
  },
  searchInput: {
    backgroundColor: 'transparent',
    border: 'none',
    color: 'white',
    padding: '4px 6px',
    fontSize: '0.75rem',
    outline: 'none',
    width: '150px'
  },
  searchResultsDropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    marginTop: '4px',
    width: '240px',
    backgroundColor: '#1f2937',
    border: '1.5px solid #374151',
    borderRadius: '6px',
    boxShadow: '0 10px 15px -3px rgba(0,0,0,0.6)',
    zIndex: 9999,
    maxHeight: '200px',
    overflowY: 'auto'
  },
  searchResultItem: {
    padding: '6px 10px',
    cursor: 'pointer',
    borderBottom: '1px solid #374151',
    transition: 'background-color 0.15s'
  },
  canvasContainer: {
    position: 'relative',
    flex: 1,
    height: '100%',
    minHeight: '500px',
    backgroundColor: '#0a0d16',
    overflow: 'hidden',
    userSelect: 'none'
  },
  imgBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    padding: '3px 7px',
    borderRadius: '4px',
    border: '1px solid #374151',
    backgroundColor: '#1f2937',
    color: '#e5e7eb',
    cursor: 'pointer',
    fontSize: '0.65rem',
    fontWeight: 'bold',
    transition: 'all 0.15s',
    outline: 'none'
  },
  actionSmallBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '3px',
    padding: '3px 6px',
    borderRadius: '4px',
    border: '1px solid #4b5563',
    backgroundColor: '#374151',
    color: '#00ffff',
    cursor: 'pointer',
    fontSize: '0.65rem',
    fontWeight: 'bold',
    transition: 'all 0.15s',
    outline: 'none'
  },
  padSelectorBtn: {
    padding: '2px 8px',
    borderRadius: '4px',
    border: '1px solid #374151',
    backgroundColor: '#1f2937',
    color: '#9ca3af',
    cursor: 'pointer',
    fontSize: '0.65rem',
    fontWeight: 'bold'
  },
  padSelectorBtnActive: {
    backgroundColor: '#3b82f6',
    color: 'white',
    borderColor: '#60a5fa'
  },
  closeFullscreenBtn: {
    width: '32px',
    height: '32px',
    borderRadius: '6px',
    border: '1px solid #374151',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    color: '#f87171',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'background-color 0.2s',
    outline: 'none'
  },
  zoomControls: {
    position: 'absolute',
    bottom: '15px',
    left: '15px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    zIndex: 10
  },
  zoomBtn: {
    width: '32px',
    height: '32px',
    borderRadius: '6px',
    border: '1px solid #374151',
    backgroundColor: 'rgba(31, 41, 55, 0.85)',
    color: '#ffffff',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'background-color 0.2s',
    outline: 'none'
  },
  hudContainer: {
    position: 'absolute',
    top: '15px',
    left: '15px',
    padding: '10px 14px',
    borderRadius: '8px',
    backgroundColor: 'rgba(17, 24, 39, 0.9)',
    border: '2px solid #374151',
    boxShadow: '0 10px 15px -3px rgba(0,0,0,0.5)',
    zIndex: 10,
    minWidth: '200px',
    pointerEvents: 'none'
  },
  dialMismatchAlert: {
    marginTop: '4px',
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    border: '1px solid #f59e0b',
    borderRadius: '4px',
    padding: '2px 6px',
    fontSize: '0.65rem',
    color: '#fef08a',
    pointerEvents: 'auto'
  },
  syncDialBtn: {
    marginLeft: 'auto',
    background: '#f59e0b',
    color: '#000',
    border: 'none',
    borderRadius: '3px',
    padding: '1px 5px',
    fontSize: '0.6rem',
    fontWeight: 'bold',
    cursor: 'pointer'
  },
  drawingBanner: {
    position: 'absolute',
    bottom: '15px',
    left: '50%',
    transform: 'translateX(-50%)',
    padding: '8px 16px',
    borderRadius: '20px',
    backgroundColor: '#d97706',
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: '0.8rem',
    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.5)',
    zIndex: 10,
    pointerEvents: 'none',
    border: '1px solid #f59e0b',
    display: 'flex',
    alignItems: 'center',
    gap: '10px'
  },
  tooltip: {
    position: 'absolute',
    pointerEvents: 'none',
    backgroundColor: 'rgba(17, 24, 39, 0.96)',
    backdropFilter: 'blur(10px)',
    border: '1.5px solid #374151',
    borderRadius: '10px',
    padding: '12px 14px',
    zIndex: 999,
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.7), 0 0 15px rgba(0, 255, 255, 0.1)',
    width: '275px',
    fontSize: '0.75rem',
    color: '#e5e7eb',
    lineHeight: '1.4'
  },
  sidebar: {
    width: '390px',
    minWidth: '390px',
    borderLeft: '2px solid #374151',
    backgroundColor: '#1f2937',
    padding: '12px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    boxSizing: 'border-box'
  },
  sidebarTitle: {
    fontSize: '0.85rem',
    fontWeight: 'bold',
    color: '#9ca3af',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    margin: 0
  },
  infoCard: {
    backgroundColor: '#111827',
    padding: '10px',
    borderRadius: '8px',
    border: '1.5px solid #374151'
  },
  editSection: {
    backgroundColor: '#111827',
    padding: '10px',
    borderRadius: '8px',
    border: '1.5px solid #374151',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  sectionTitle: {
    fontSize: '0.8rem',
    fontWeight: 'bold',
    color: '#60a5fa',
    margin: 0
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '3px'
  },
  label: {
    fontSize: '0.7rem',
    color: '#9ca3af',
    fontWeight: 'bold'
  },
  subLabel: {
    fontSize: '0.6rem',
    color: '#6b7280',
    fontWeight: 'bold',
    display: 'block'
  },
  inputDark: {
    backgroundColor: '#1f2937',
    border: '1px solid #374151',
    color: 'white',
    borderRadius: '6px',
    padding: '5px 8px',
    outline: 'none',
    fontSize: '0.75rem',
    width: '100%',
    boxSizing: 'border-box'
  },
  smallInput: {
    backgroundColor: '#1f2937',
    border: '1px solid #374151',
    color: '#10b981',
    borderRadius: '4px',
    padding: '4px',
    width: '100%',
    fontSize: '0.75rem',
    fontWeight: 'bold',
    textAlign: 'center',
    outline: 'none'
  },
  liveRecordBox: {
    backgroundColor: '#1f2937',
    padding: '8px',
    borderRadius: '6px',
    border: '1px dashed #4b5563'
  },
  gridValoresSanos: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '6px',
    marginTop: '4px'
  },
  registrosContainer: {
    marginTop: '6px',
    borderTop: '1px dashed #374151',
    paddingTop: '6px'
  },
  gridRegistros: {
    display: 'grid',
    gridTemplateColumns: '1fr auto',
    rowGap: '3px',
    fontSize: '0.75rem',
    color: '#9ca3af'
  },
  gestorNetsCard: {
    backgroundColor: '#0f172a',
    border: '1px solid #334155',
    borderRadius: '6px',
    padding: '8px',
    marginTop: '4px',
    animation: 'fadeIn 0.2s'
  },
  compListContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '3px',
    maxHeight: '160px',
    overflowY: 'auto',
    border: '1px solid #374151',
    borderRadius: '6px',
    padding: '4px'
  },
  compListItem: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '5px 8px',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.75rem',
    transition: 'all 0.1s'
  }
};
