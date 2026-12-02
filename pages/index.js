/* eslint-disable */
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { doc, setDoc, addDoc, collection, getDocs, deleteDoc, updateDoc, getDoc, onSnapshot } from 'firebase/firestore';
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../firebase';
import { Sun, Moon, ArrowLeft, RefreshCcw, RefreshCw, Zap, Smartphone, AlertTriangle, ChevronRight, Home, Shield, ShieldCheck, Camera, CheckCircle2, XCircle, Settings, Plus, Save, X, Trash2, Edit, ChevronDown, CornerDownRight, LogOut, Lightbulb, Usb, Map, Play, Flame, ClipboardList, History, Printer, FileText, MessageCircle, Link, Monitor, Mic, MicOff, Cpu, Image as ImageIcon, Maximize2, Search, User, Users, Lock, Pin, RotateCcw, Copy, Check } from 'lucide-react';

import FPCInteligente from '../components/FPCInteligente.js';
import ICInteligente from '../components/ICInteligente.js';
import FPCBateria, { PRESETS_BATERIA } from '../components/FPCBateria.js';
import EscanerRFFE from '../components/EscanerRFFE.js';
import FormularioIngresoAvanzado from '../components/FormularioIngresoAvanzado.js';
import VisorReporteAvanzado from '../components/VisorReporteAvanzado.js';
import VisorMapeoPCB from '../components/VisorMapeoPCB.js';
import ModalAutenticacion from '../components/ModalAutenticacion.js';
import ModalGestionUsuarios from '../components/ModalGestionUsuarios.js';
import ModalEstadoUsuario from '../components/ModalEstadoUsuario.js';
import { toPng } from 'html-to-image';
import useAutoSave from '../hooks/useAutoSave';
import { decodificarPerillaUT61EPlus, procesarTramaUT61EPlus, enviarComandoDMM } from '../lib/ut61eProtocol';
import { sanitizarYMigrarModeloAStorage, deduplicarImagenesModelo, rehidratarImagenesModelo } from '../lib/storageHelper';
import { useMCMeter } from '../hooks/useMCMeter';
import MCMeterMiniHUD from '../components/MCMeterMiniHUD';
import MCMeterOsciloscopio from '../components/MCMeterOsciloscopio';
import MCMeterDockPanel from '../components/MCMeterDockPanel';
import MCMeterPopoutWindow from '../components/MCMeterPopoutWindow';
import MultimetroMiniHUD from '../components/MultimetroMiniHUD';
import MarshallSuiteDualHUD from '../components/MarshallSuiteDualHUD';

const LETRAS_FILAS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'N', 'P', 'R', 'T', 'U', 'V', 'W', 'Y',
  'AA', 'AB', 'AC', 'AD', 'AE', 'AF', 'AG', 'AH', 'AJ', 'AK', 'AL', 'AM', 'AN', 'AP', 'AR', 'AT', 'AU', 'AV', 'AW', 'AY'
];


const obtenerUrlVideo = (url) => { if (!url) return ''; let v = ''; if (url.includes('youtu.be/')) v = url.split('youtu.be/')[1].split('?')[0]; else if (url.includes('youtube.com/watch')) v = new URLSearchParams(url.split('?')[1]).get('v'); else if (url.includes('youtube.com/embed/')) return url; return v ? `https://www.youtube.com/embed/${v}` : url; };

const VisorHUD = ({
  valor,
  unidad,
  prefijo = 'DC',
  modoKey = 'voltio',
  conectado,
  conectarFn,
  desconectarFn,
  vozActiva,
  toggleVozFn,
  autoHoldActivo,
  toggleAutoHoldFn,
  capturarFn,
  escalaActiva,
  setEscalaFn,
  onDesacoplarFn,
  onDesacoplarDualFn,
  maxVal,
  minVal,
  resetMaxMinFn,
  enviarCmdDmmFn,
  oscilogramaActivo,
  toggleOscilogramaFn,
  mostrarOscilogramaBtn = false
}) => {
  const [copiado, setCopiado] = useState(false);
  const [mostrarControles, setMostrarControles] = useState(false);
  const [ultimoCmd, setUltimoCmd] = useState(null);

  const [copiadoDual, setCopiadoDual] = useState(false);
  const copiarLinkObsDual = () => {
    if (typeof window !== 'undefined') {
      const url = window.location.origin ? (window.location.origin + '/?obs=hud') : 'https://diag-self.vercel.app/?obs=hud';
      const fallback = () => {
        try {
          const ta = document.createElement('textarea');
          ta.value = url;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
          setCopiadoDual(true);
          setTimeout(() => setCopiadoDual(false), 2000);
        } catch (e) {
          prompt('Copia esta URL para OBS Studio:', url);
        }
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url)
          .then(() => {
            setCopiadoDual(true);
            setTimeout(() => setCopiadoDual(false), 2000);
          })
          .catch(fallback);
      } else {
        fallback();
      }
    }
  };

  const copiarLinkObsDmm = () => {
    if (typeof window !== 'undefined') {
      const url = `${window.location.origin}/?obs=multimetro`;
      navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    }
  };

  const ejecutarComando = async (cmd) => {
    if (enviarCmdDmmFn) {
      setUltimoCmd(cmd);
      await enviarCmdDmmFn(cmd);
      setTimeout(() => setUltimoCmd(null), 800);
    }
  };

  const valNum = parseFloat(valor);
  const esOl = valor === 'OL' || String(valor).includes('?0');

  // Bargraph dinámico de 46 segmentos
  let pctBargraph = 0;
  if (!isNaN(valNum) && !esOl) {
    if (modoKey === 'diodo' || escalaActiva === 'diodo') pctBargraph = Math.min(100, Math.max(0, (valNum / 2.5) * 100));
    else if (modoKey === 'voltio' || escalaActiva === 'voltio') pctBargraph = Math.min(100, Math.max(0, (valNum / 20.0) * 100));
    else if (modoKey === 'ua' || escalaActiva === 'ua') pctBargraph = Math.min(100, Math.max(0, (valNum / 100.0) * 100));
    else if (modoKey === 'amperio' || escalaActiva === 'amperio') pctBargraph = Math.min(100, Math.max(0, (valNum / 5.0) * 100));
    else if (modoKey === 'ohmio' || escalaActiva === 'ohmio') pctBargraph = Math.min(100, Math.max(0, (Math.log10(Math.max(1, valNum)) / 6) * 100));
    else pctBargraph = Math.min(100, Math.max(0, valNum * 20));
  } else if (esOl) {
    pctBargraph = 100;
  }
  const numSegs = 46;
  const segsActivos = Math.round((pctBargraph / 100) * numSegs);

  return (
    <div style={{
      backgroundColor: '#0c1424',
      border: conectado ? '2px solid rgba(0, 255, 255, 0.4)' : '2px solid #1e3a5f',
      borderRadius: '16px',
      padding: '12px 16px',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      marginBottom: '15px',
      position: 'relative',
      overflow: 'hidden',
      boxShadow: conectado ? '0 0 20px rgba(0, 255, 255, 0.15)' : 'none',
      fontFamily: 'Consolas, monospace'
    }}>
      {/* 1. BARRA SUPERIOR LIMPIA (TÍTULO + MODO HARDWARE + ACCIONES PRINCIPALES) */}
      <div className="tools-row" style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ color: conectado ? '#10b981' : '#ef4444', fontSize: '13px' }}>●</span>
          <span style={{ color: '#00ffff', fontSize: '0.88rem', fontWeight: '900', letterSpacing: '0.8px' }}>
            MARSHALL DMM PRO
          </span>
          {/* Badge del modo detectado por hardware */}
          <span style={{
            fontSize: '0.68rem',
            backgroundColor: '#172554',
            color: '#38bdf8',
            border: '1px solid #1e3a8a',
            padding: '2px 8px',
            borderRadius: '6px',
            fontWeight: 'bold',
            letterSpacing: '0.5px'
          }}>
            {prefijo ? `${prefijo} ${unidad}` : (conectado ? 'AUTO V' : 'DESCONECTADO')}
          </span>
          {autoHoldActivo && (
            <span style={{ fontSize: '0.62rem', background: '#065f46', color: '#34d399', padding: '1px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
              HOLD ON
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          {/* Botón SIGUIENTE (Siempre accesible para el diagnóstico) */}
          {conectado && capturarFn && (
            <button
              onClick={capturarFn}
              title="Avanzar al siguiente pin/medición"
              style={{
                background: '#2563eb',
                color: 'white',
                border: 'none',
                padding: '5px 12px',
                borderRadius: '16px',
                fontSize: '0.7rem',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                boxShadow: '0 0 10px rgba(37,99,235,0.5)'
              }}
            >
              <ChevronRight size={13} /> SIGUIENTE
            </button>
          )}

          {/* Botón ⚙ CONTROLES (Menú colapsable / Opción A) */}
          <button
            onClick={() => setMostrarControles(!mostrarControles)}
            title="Desplegar herramientas: OBS, Escritorio, Voz, Grabación, etc."
            style={{
              background: mostrarControles ? '#1e293b' : '#0f172a',
              color: mostrarControles ? '#00ffff' : '#94a3b8',
              border: `1px solid ${mostrarControles ? '#00ffff' : '#334155'}`,
              padding: '5px 10px',
              borderRadius: '16px',
              fontSize: '0.7rem',
              fontWeight: 'bold',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              transition: 'all 0.15s ease'
            }}
          >
            <Settings size={12} /> {mostrarControles ? '▲ CONTROLES' : '▼ CONTROLES'}
          </button>
        </div>
      </div>

      {/* PANEL DESPLEGABLE DE CONTROLES Y HERRAMIENTAS (OPCIÓN A) */}
      <AnimatePresence>
        {mostrarControles && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            style={{
              width: '100%',
              background: '#070b12',
              border: '1px solid #1e293b',
              borderRadius: '10px',
              padding: '8px 10px',
              marginBottom: '8px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '6px',
              alignItems: 'center'
            }}
          >
            {/* Conectar / Desconectar */}
            <button
              onClick={conectado ? desconectarFn : conectarFn}
              style={{
                background: conectado ? 'rgba(239, 68, 68, 0.2)' : '#1e293b',
                color: conectado ? '#ef4444' : '#e2e8f0',
                border: '1px solid ' + (conectado ? '#dc2626' : '#334155'),
                padding: '5px 10px',
                borderRadius: '14px',
                fontSize: '0.68rem',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <Link size={12} /> {conectado ? 'DESCONECTAR' : 'CONECTAR USB'}
            </button>

            {/* Voz */}
            <button
              onClick={toggleVozFn}
              style={{
                background: vozActiva ? 'rgba(234, 179, 8, 0.2)' : '#1e293b',
                color: vozActiva ? '#eab308' : '#94a3b8',
                border: '1px solid ' + (vozActiva ? '#ca8a04' : '#334155'),
                padding: '5px 10px',
                borderRadius: '14px',
                fontSize: '0.68rem',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                boxShadow: vozActiva ? '0 0 8px rgba(234,179,8,0.4)' : 'none'
              }}
            >
              {vozActiva ? <Mic size={12} /> : <MicOff size={12} />} VOZ
            </button>

            {/* AutoHold inteligente de software */}
            <button
              onClick={toggleAutoHoldFn}
              style={{
                background: autoHoldActivo ? '#065f46' : '#1e293b',
                color: autoHoldActivo ? '#34d399' : '#94a3b8',
                border: '1px solid ' + (autoHoldActivo ? '#059669' : '#334155'),
                padding: '5px 10px',
                borderRadius: '14px',
                fontSize: '0.68rem',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                boxShadow: autoHoldActivo ? '0 0 8px rgba(16,185,129,0.4)' : 'none'
              }}
            >
              <Zap size={12} /> {autoHoldActivo ? 'AUTO-HOLD ON' : 'AUTO-HOLD'}
            </button>

            {/* Botón Escritorio Persistente (PiP) */}
            {onDesacoplarFn && (
              <button
                onClick={() => onDesacoplarFn('pip')}
                title="Ventana del Multímetro flotante en Escritorio (Always-on-Top / PiP)"
                style={{
                  background: '#065f46',
                  color: '#34d399',
                  border: '1px solid #10b981',
                  padding: '5px 10px',
                  borderRadius: '14px',
                  fontSize: '0.68rem',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <Pin size={12} /> ESCRITORIO
              </button>
            )}

            {/* Botón OBS Ventana Externa */}
            {onDesacoplarFn && (
              <button
                onClick={() => onDesacoplarFn('popout')}
                title="Abrir ventana externa transparente para OBS Studio ('Captura de Ventana')"
                style={{
                  background: '#0284c7',
                  color: '#ffffff',
                  border: 'none',
                  padding: '5px 10px',
                  borderRadius: '14px',
                  fontSize: '0.68rem',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <Monitor size={12} /> OBS
              </button>
            )}

            {/* Botón Suite Dual */}
            {onDesacoplarDualFn && (
              <button
                onClick={() => onDesacoplarDualFn('pip')}
                title="Desacoplar Suite Dual (Multímetro + MC-Meter Pro juntos en 1/3 de pantalla)"
                style={{
                  background: '#7c3aed',
                  color: '#ffffff',
                  border: '1px solid #a855f7',
                  padding: '5px 10px',
                  borderRadius: '14px',
                  fontSize: '0.68rem',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <Zap size={12} color="#fbbf24" /> SUITE DUAL (1/3)
              </button>
            )}
            {/* Boton Copiar URL OBS Suite Dual */}
            <button
              onClick={copiarLinkObsDual}
              title='Copiar URL para OBS Studio (Suite Dual HUD)'
              style={{
                background: copiadoDual ? '#065f46' : '#1e1b4b',
                color: copiadoDual ? '#34d399' : '#c084fc',
                border: '1px solid ' + (copiadoDual ? '#059669' : '#6b21a8'),
                padding: '5px 10px',
                borderRadius: '14px',
                fontSize: '0.68rem',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              {copiadoDual ? <Check size={12} color='#34d399' /> : <Copy size={12} />}
              {copiadoDual ? 'COPIADO DUAL' : 'OBS URL (SUITE DUAL)'}
            </button>

            {/* Copiar enlace OBS Browser Source */}
            <button
              onClick={copiarLinkObsDmm}
              title="Copiar URL para Fuente Navegador en OBS Studio (Transparencia Real 100%)"
              style={{
                background: copiado ? '#065f46' : '#1e293b',
                color: copiado ? '#34d399' : '#94a3b8',
                border: '1px solid #334155',
                padding: '5px 10px',
                borderRadius: '14px',
                fontSize: '0.68rem',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              {copiado ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
              {copiado ? 'COPIADO' : 'OBS URL'}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. BOTONERA DE CONTROL FÍSICO REAL DEL MULTÍMETRO (SELECT, RANGE, AUTO, Hz%, REL, HOLD) */}
      <div style={{ width: '100%', display: 'flex', gap: '6px', margin: '3px 0 6px 0', flexWrap: 'wrap' }}>
        <button
          onClick={() => ejecutarComando('SELECT')}
          title="Botón SELECT: Rota entre Ω -> Cont 🔊 -> Diodo ▶| -> Cap ⊣⊢ o DC <-> AC"
          style={{
            background: ultimoCmd === 'SELECT' ? '#f59e0b' : '#d97706',
            color: '#000000',
            border: 'none',
            padding: '4px 14px',
            borderRadius: '10px',
            fontSize: '0.72rem',
            fontWeight: '900',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            boxShadow: '0 0 8px rgba(217, 119, 6, 0.4)',
            transition: 'all 0.12s ease'
          }}
        >
          ⚡ SELECT
        </button>

        <button
          onClick={() => ejecutarComando('RANGE')}
          title="Botón RANGE: Cambiar rango decimal manual"
          style={{
            background: ultimoCmd === 'RANGE' ? '#475569' : '#1e293b',
            color: '#cbd5e1',
            border: '1px solid #334155',
            padding: '4px 10px',
            borderRadius: '10px',
            fontSize: '0.7rem',
            fontWeight: 'bold',
            cursor: 'pointer'
          }}
        >
          RANGE
        </button>

        <button
          onClick={() => ejecutarComando('AUTO')}
          title="Botón AUTO: Volver a Auto-Rango"
          style={{
            background: ultimoCmd === 'AUTO' ? '#0284c7' : '#0f172a',
            color: '#38bdf8',
            border: '1px solid #1e3a8a',
            padding: '4px 10px',
            borderRadius: '10px',
            fontSize: '0.7rem',
            fontWeight: 'bold',
            cursor: 'pointer'
          }}
        >
          AUTO
        </button>

        <button
          onClick={() => ejecutarComando('HZ')}
          title="Botón Hz%: Frecuencia y Duty Cycle"
          style={{
            background: ultimoCmd === 'HZ' ? '#0891b2' : '#1e293b',
            color: '#22d3ee',
            border: '1px solid #334155',
            padding: '4px 10px',
            borderRadius: '10px',
            fontSize: '0.7rem',
            fontWeight: 'bold',
            cursor: 'pointer'
          }}
        >
          Hz %
        </button>

        <button
          onClick={() => ejecutarComando('REL')}
          title="Botón REL: Modo Relativo (Delta Δ)"
          style={{
            background: ultimoCmd === 'REL' ? '#059669' : '#1e293b',
            color: '#34d399',
            border: '1px solid #334155',
            padding: '4px 10px',
            borderRadius: '10px',
            fontSize: '0.7rem',
            fontWeight: 'bold',
            cursor: 'pointer'
          }}
        >
          Δ REL
        </button>

        <button
          onClick={() => ejecutarComando('HOLD')}
          title="Botón HOLD: Congelar lectura en hardware y encender luz"
          style={{
            background: ultimoCmd === 'HOLD' ? '#2563eb' : '#1e293b',
            color: '#60a5fa',
            border: '1px solid #334155',
            padding: '4px 10px',
            borderRadius: '10px',
            fontSize: '0.7rem',
            fontWeight: 'bold',
            cursor: 'pointer'
          }}
        >
          HOLD ☀
        </button>
      </div>

      {/* 3. PANTALLA DIGITAL GIGANTE Y TELEMETRÍA MAX/MIN */}
      <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '4px 0' }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: '0.82rem', color: '#fbbf24', fontWeight: 'bold', letterSpacing: '0.5px' }}>
            {prefijo || 'DC'}
          </span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
            <span
              className="hud-valor-text"
              style={{
                color: esOl ? '#ff3b3b' : (conectado ? '#00ffff' : '#64748b'),
                fontSize: '4.6rem',
                fontWeight: '900',
                fontFamily: 'Consolas, monospace',
                textShadow: esOl ? '0 0 20px rgba(255,59,59,0.6)' : (conectado ? '0 0 20px rgba(0,255,255,0.45)' : 'none'),
                lineHeight: '1',
                letterSpacing: '-1px'
              }}
            >
              {valor}
            </span>
            <span style={{ color: '#38bdf8', fontSize: '1.7rem', fontWeight: 'bold' }}>
              {unidad}
            </span>
          </div>
        </div>

        {/* Bloque MAX / MIN Agrandado */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px', background: '#070b12', padding: '6px 12px', borderRadius: '8px', border: '1px solid #1e293b' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.76rem', color: '#ef4444', fontWeight: '900' }}>MAX:</span>
            <span style={{ fontSize: '1.02rem', color: '#fca5a5', fontWeight: 'bold', fontFamily: 'Consolas, monospace' }}>
              {maxVal !== null ? `${maxVal.toFixed(3)}` : '----'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.76rem', color: '#38bdf8', fontWeight: '900' }}>MIN:</span>
            <span style={{ fontSize: '1.02rem', color: '#93c5fd', fontWeight: 'bold', fontFamily: 'Consolas, monospace' }}>
              {minVal !== null ? `${minVal.toFixed(3)}` : '----'}
            </span>
            {resetMaxMinFn && (
              <button
                onClick={resetMaxMinFn}
                title="Reiniciar picos MAX/MIN"
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '0 2px', display: 'flex', alignItems: 'center' }}
              >
                <RotateCcw size={12} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4. BARGRAPH ANALÓGICO DINÁMICO DE 46 SEGMENTOS */}
      <div style={{ width: '100%', marginTop: '4px' }}>
        <div style={{ display: 'flex', gap: '2px', width: '100%', height: '6px', background: '#0a0b0f', borderRadius: '4px', padding: '1px', overflow: 'hidden', border: '1px solid #1f2937' }}>
          {Array.from({ length: numSegs }).map((_, idx) => {
            const activo = idx < segsActivos;
            let colorSeg = '#10b981';
            if (idx > numSegs * 0.7) colorSeg = '#f59e0b';
            if (idx > numSegs * 0.9) colorSeg = '#ef4444';
            return (
              <div
                key={idx}
                style={{
                  flex: 1,
                  backgroundColor: activo ? colorSeg : '#1e293b',
                  borderRadius: '1px',
                  boxShadow: activo ? `0 0 3px ${colorSeg}` : 'none',
                  transition: 'background-color 0.08s ease'
                }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};

const OscilogramaPanel = ({ valor, unidad, escalaActiva, tick, onClose }) => {
  const [pausado, setPausado] = useState(false);
  const [maxPuntos, setMaxPuntos] = useState(150);
  const [grabando, setGrabando] = useState(false);
  const [calidadVideo, setCalidadVideo] = useState('720p30');
  const [scrollIndex, setScrollIndex] = useState(0);

  const canvasRef = useRef(null);
  const puntosRef = useRef([]);
  const historialCompletoRef = useRef([]);
  const mousePosRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const animFrameIdRef = useRef(null);

  // States to reflect in HTML backup below (for legacy support if needed)
  const [minVal, setMinVal] = useState(null);
  const [maxVal, setMaxVal] = useState(null);

  useEffect(() => {
    puntosRef.current = [];
    historialCompletoRef.current = [];
    setMinVal(null);
    setMaxVal(null);
    setScrollIndex(0);
  }, [escalaActiva]);

  // Al pausar o cambiar maxPuntos, alineamos el scrollIndex al final del historial
  useEffect(() => {
    if (pausado) {
      setScrollIndex(Math.max(0, historialCompletoRef.current.length - maxPuntos));
    }
  }, [pausado, maxPuntos]);

  const valorRef = useRef(valor);
  const unidadRef = useRef(unidad);

  useEffect(() => {
    valorRef.current = valor;
    unidadRef.current = unidad;
  }, [valor, unidad]);

  useEffect(() => {
    if (pausado) return;

    const intervalId = setInterval(() => {
      let valStr = valorRef.current;
      let valNum = 0.0;

      if (valStr === '----' || valStr === '---' || valStr === undefined || valStr === null || valStr === '' || valStr === 'OL') {
        valNum = 0.0;
      } else {
        valNum = parseFloat(valStr);
        if (isNaN(valNum)) valNum = 0.0;
      }

      // Añadir al historial completo (límite de 3000 puntos = 5 minutos)
      const hist = historialCompletoRef.current;
      hist.push(valNum);
      if (hist.length > 3000) {
        hist.shift();
      }

      // Sincronizar puntosRef.current con los últimos maxPuntos
      puntosRef.current = hist.slice(-maxPuntos);

      if (puntosRef.current.length > 0) {
        let currentMin = puntosRef.current[0];
        let currentMax = puntosRef.current[0];
        for (let i = 1; i < puntosRef.current.length; i++) {
          if (puntosRef.current[i] < currentMin) currentMin = puntosRef.current[i];
          if (puntosRef.current[i] > currentMax) currentMax = puntosRef.current[i];
        }
        setMinVal(currentMin);
        setMaxVal(currentMax);
      }
    }, 100);

    return () => clearInterval(intervalId);
  }, [pausado, maxPuntos]);

  const W = calidadVideo.includes('1080p') ? 1920 : 1280;
  const H = calidadVideo.includes('1080p') ? 1080 : 720;

  const obtenerPuntosAMostrar = () => {
    const hist = historialCompletoRef.current;
    if (hist.length === 0) return [];
    if (!pausado) {
      return hist.slice(-maxPuntos);
    } else {
      return hist.slice(scrollIndex, scrollIndex + maxPuntos);
    }
  };

  const dibujarGrafico = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const W = canvas.width;
    const H = canvas.height;

    // Background
    ctx.fillStyle = "#0d1117";
    ctx.fillRect(0, 0, W, H);

    const graphLeft = 110;
    const graphRight = W - 40;
    const graphWidth = graphRight - graphLeft;

    // Grid step
    ctx.strokeStyle = "#1f293d";
    ctx.lineWidth = 1;
    const gridSize = 50;

    // Draw vertical grid lines
    for (let x = graphLeft; x <= graphRight; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }

    // Draw horizontal grid lines
    for (let y = 0; y < H; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(graphLeft, y);
      ctx.lineTo(graphRight, y);
      ctx.stroke();
    }

    // Main vertical axis line Y
    ctx.strokeStyle = "#374151";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(graphLeft, 0);
    ctx.lineTo(graphLeft, H);
    ctx.stroke();

    const puntos = obtenerPuntosAMostrar();
    if (puntos.length === 0) {
      ctx.fillStyle = "#8b949e";
      ctx.font = "bold 24px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText("Esperando lecturas...", W / 2 + 30, H / 2);
      dibujarHeaderYWatermark(ctx, W, H);
      return;
    }

    let min = puntos[0];
    let max = puntos[0];
    for (let i = 1; i < puntos.length; i++) {
      if (puntos[i] < min) min = puntos[i];
      if (puntos[i] > max) max = puntos[i];
    }

    let range = max - min;
    const currentUni = unidadRef.current ?? "---";
    const esCorriente = escalaActiva === 'amperio' || escalaActiva === 'ua' || currentUni === 'A' || currentUni === 'uA' || currentUni === 'mA';

    if (esCorriente) {
      min = 0;
      if (max < 0.05) {
        max = 0.05;
      } else {
        max = max * 1.1;
      }
      range = max - min;
    } else {
      if (range < 0.1) {
        min -= 0.5;
        max += 0.5;
        range = max - min;
      } else {
        min -= range * 0.1;
        max += range * 0.1;
        range = max - min;
      }
    }

    const len = puntos.length;

    // 1. Draw glowing background line (thicker, transparent)
    ctx.strokeStyle = "rgba(0, 255, 255, 0.25)";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i < len; i++) {
      const x = (i / (maxPuntos - 1 || 1)) * graphWidth + graphLeft;
      const y = H - 85 - ((puntos[i] - min) / (range || 1)) * (H - 150);

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    // 2. Draw sharp foreground line (thinner, solid neon)
    ctx.strokeStyle = "#00ffff";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i < len; i++) {
      const x = (i / (maxPuntos - 1 || 1)) * graphWidth + graphLeft;
      const y = H - 85 - ((puntos[i] - min) / (range || 1)) * (H - 150);

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    // Draw Y-axis text labels on the left (X=95, textAlign="right")
    ctx.fillStyle = "#8b949e";
    ctx.font = "bold 16px Consolas, monospace";
    ctx.textAlign = "right";
    ctx.fillText(`${max.toFixed(3)} ${currentUni}`, 95, 35);
    ctx.fillText(`${((min + max) / 2).toFixed(3)} ${currentUni}`, 95, H / 2 - 15);
    ctx.fillText(`${min.toFixed(3)} ${currentUni}`, 95, H - 75);

    // Draw watermark and header overlays
    dibujarHeaderYWatermark(ctx, W, H);

    // Draw large numeric display overlay
    dibujarValorActual(ctx, W, H, puntos);

    // Draw stats box inside canvas
    dibujarStatsBox(ctx, W, H, min, max);

    // Draw interactive hover guide and tooltip if paused and mouse is active
    const mousePos = mousePosRef.current;
    if (pausado && mousePos) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = W / rect.width;
      const scaleY = H / rect.height;
      const canvasMouseX = mousePos.x * scaleX;
      const canvasMouseY = mousePos.y * scaleY;

      if (canvasMouseX >= graphLeft && canvasMouseX <= graphRight) {
        const relativeX = canvasMouseX - graphLeft;
        let pct = relativeX / graphWidth;
        if (pct < 0) pct = 0;
        if (pct > 1) pct = 1;

        const index = Math.round(pct * (maxPuntos - 1));
        if (index >= 0 && index < len) {
          const ptVal = puntos[index];
          const ptX = (index / (maxPuntos - 1 || 1)) * graphWidth + graphLeft;
          const ptY = H - 85 - ((ptVal - min) / (range || 1)) * (H - 150);

          // Vertical guide
          ctx.strokeStyle = "rgba(6, 182, 212, 0.5)";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(ptX, 10);
          ctx.lineTo(ptX, H - 70);
          ctx.stroke();
          ctx.setLineDash([]);

          // Glowing circle indicator
          ctx.fillStyle = "#00ffff";
          ctx.beginPath();
          ctx.arc(ptX, ptY, 8, 0, 2 * Math.PI);
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Tooltip box and text
          const tooltipText = `${ptVal.toFixed(4)} ${unidad}`;
          ctx.font = "bold 16px Consolas, monospace";
          const textWidth = ctx.measureText(tooltipText).width;
          const boxWidth = textWidth + 24;
          const boxHeight = 32;

          let boxX = ptX - boxWidth / 2;
          let boxY = ptY - 45;

          if (boxX < graphLeft) boxX = graphLeft;
          if (boxX + boxWidth > graphRight) boxX = graphRight - boxWidth;
          if (boxY < 10) boxY = ptY + 20;

          ctx.fillStyle = "rgba(0, 0, 0, 0.95)";
          ctx.beginPath();
          if (ctx.roundRect) {
            ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 6);
          } else {
            ctx.rect(boxX, boxY, boxWidth, boxHeight);
          }
          ctx.fill();
          ctx.strokeStyle = "#00ffff";
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = "#00ffff";
          ctx.textAlign = "center";
          ctx.fillText(tooltipText, boxX + boxWidth / 2, boxY + 21);
        }
      }
    }
  };

  const dibujarHeaderYWatermark = (ctx, W, H) => {
    // 1. Branding: MARSHALL CELL - ANALYZER
    ctx.textAlign = "right";
    ctx.fillStyle = "#00ffff";
    ctx.font = "bold 22px Arial, sans-serif";
    ctx.fillText("MARSHALL CELL - ANALYZER", W - 40, 45);

    // Current Date/Time dynamic
    const now = new Date();
    const timeStr = now.toLocaleDateString() + " " + now.toLocaleTimeString();
    ctx.fillStyle = "#8b949e";
    ctx.font = "16px Consolas, monospace";
    ctx.fillText(timeStr, W - 40, 75);

    // 2. REC indicator blinking
    if (grabando) {
      const recBlink = Math.floor(Date.now() / 500) % 2 === 0;
      ctx.textAlign = "left";
      if (recBlink) {
        ctx.fillStyle = "rgba(255, 0, 0, 0.4)";
        ctx.beginPath();
        ctx.arc(130, 37, 12, 0, 2 * Math.PI);
        ctx.fill();

        ctx.fillStyle = "#ff0000";
        ctx.beginPath();
        ctx.arc(130, 37, 7, 0, 2 * Math.PI);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 20px Arial, sans-serif";
        ctx.fillText("REC", 145, 45);
      } else {
        ctx.fillStyle = "rgba(255, 0, 0, 0.2)";
        ctx.beginPath();
        ctx.arc(130, 37, 7, 0, 2 * Math.PI);
        ctx.fill();

        ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
        ctx.font = "bold 20px Arial, sans-serif";
        ctx.fillText("REC", 145, 45);
      }
    }
  };

  const dibujarStatsBox = (ctx, W, H, min, max) => {
    const boxW = 440;
    const boxH = 50;
    const boxX = W / 2 - boxW / 2;
    const boxY = H - 65;

    ctx.fillStyle = "rgba(22, 27, 34, 0.85)";
    ctx.strokeStyle = "#30363d";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(boxX, boxY, boxW, boxH, 8);
    } else {
      ctx.rect(boxX, boxY, boxW, boxH);
    }
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = "bold 16px Consolas, monospace";

    const currentUni = unidadRef.current ?? "---";
    ctx.fillStyle = "#8b949e";
    ctx.fillText("MIN:", boxX + 25, boxY + 31);
    ctx.fillStyle = "#ff5555";
    ctx.fillText(`${min.toFixed(4)} ${currentUni}`, boxX + 65, boxY + 31);

    ctx.strokeStyle = "#30363d";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(boxX + 220, boxY + 10);
    ctx.lineTo(boxX + 220, boxY + 40);
    ctx.stroke();

    ctx.fillStyle = "#8b949e";
    ctx.fillText("MAX:", boxX + 245, boxY + 31);
    ctx.fillStyle = "#55ff55";
    ctx.fillText(`${max.toFixed(4)} ${currentUni}`, boxX + 285, boxY + 31);
  };

  const dibujarValorActual = (ctx, W, H, puntos) => {
    const boxW = 340;
    const boxH = 75;
    const boxX = 130;
    const boxY = 85;

    ctx.fillStyle = "rgba(13, 17, 23, 0.75)";
    ctx.strokeStyle = "#30363d";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(boxX, boxY, boxW, boxH, 8);
    } else {
      ctx.rect(boxX, boxY, boxW, boxH);
    }
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = "bold 44px Consolas, monospace";
    ctx.fillStyle = "#00ffff";

    // Si está pausado, muestra el valor del último punto visible en pantalla
    const currentVal = pausado 
      ? (puntos && puntos.length > 0 ? puntos[puntos.length - 1].toFixed(4) : "----")
      : (valorRef.current ?? "----");
    const currentUni = unidadRef.current ?? "---";
    const texto = `${currentVal} ${currentUni}`;
    ctx.fillText(texto, boxX + 20, boxY + 52);
  };

  // Continuous animation frame loop for smooth drawing and blinking clock
  useEffect(() => {
    const loop = () => {
      dibujarGrafico();
      animFrameIdRef.current = requestAnimationFrame(loop);
    };
    animFrameIdRef.current = requestAnimationFrame(loop);
    return () => {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [escalaActiva, unidad, pausado, maxPuntos, grabando, scrollIndex, calidadVideo]);

  const iniciarGrabacion = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    chunksRef.current = [];
    
    const fps = calidadVideo.endsWith('60') ? 60 : 30;
    const stream = canvas.captureStream(fps);

    let options = { mimeType: 'video/webm;codecs=vp9' };
    if (!MediaRecorder.isTypeSupported(options.mimeType)) {
      options = { mimeType: 'video/webm;codecs=vp8' };
    }
    if (!MediaRecorder.isTypeSupported(options.mimeType)) {
      options = { mimeType: 'video/webm' };
    }

    try {
      const recorder = new MediaRecorder(stream, options);
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.download = `Oscilograma_Marshall_${new Date().toISOString().slice(0, 19).replace(/[:]/g, "-")}.webm`;
        link.href = url;
        link.click();
        chunksRef.current = [];
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setGrabando(true);
    } catch (err) {
      alert("Error al iniciar la grabación: " + err.message);
    }
  };

  const detenerGrabacion = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    setGrabando(false);
  };

  const guardarFoto = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = `Oscilograma_Marshall_${escalaActiva.toUpperCase()}_${new Date().toISOString().slice(0, 19).replace(/[:]/g, "-")}.png`;
    link.href = url;
    link.click();
  };

  useEffect(() => {
    return () => {
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.stop();
      }
    };
  }, []);

  const puntosVisibles = obtenerPuntosAMostrar();
  let minVis = null;
  let maxVis = null;
  if (puntosVisibles.length > 0) {
    minVis = puntosVisibles[0];
    maxVis = puntosVisibles[0];
    for (let i = 1; i < puntosVisibles.length; i++) {
      if (puntosVisibles[i] < minVis) minVis = puntosVisibles[i];
      if (puntosVisibles[i] > maxVis) maxVis = puntosVisibles[i];
    }
  }

  return (
    <div style={{ backgroundColor: "#1a1a1a", border: "1px solid #333", borderRadius: "15px", padding: "12px", marginTop: "10px", width: "100%" }} className="no-print">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <span style={{ fontSize: "0.75rem", fontWeight: "bold", color: "#00ffff" }}>📈 OSCILOGRAMA DE CONSUMO ({escalaActiva.toUpperCase()})</span>
        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
          <select
            value={maxPuntos}
            onChange={(e) => setMaxPuntos(Number(e.target.value))}
            style={{
              background: "#1f2937",
              border: "1px solid #374151",
              color: "white",
              fontSize: "0.7rem",
              borderRadius: "6px",
              padding: "2px 6px",
              outline: "none",
              cursor: "pointer"
            }}
          >
            <option value={50}>50 pts</option>
            <option value={100}>100 pts</option>
            <option value={150}>150 pts</option>
            <option value={300}>300 pts</option>
            <option value={500}>500 pts</option>
          </select>

          <select
            value={calidadVideo}
            onChange={(e) => setCalidadVideo(e.target.value)}
            disabled={grabando}
            style={{
              background: "#1f2937",
              border: "1px solid #374151",
              color: "white",
              fontSize: "0.7rem",
              borderRadius: "6px",
              padding: "2px 6px",
              outline: "none",
              cursor: grabando ? "not-allowed" : "pointer"
            }}
          >
            <option value="720p30">720p @ 30 FPS</option>
            <option value="720p60">720p @ 60 FPS</option>
            <option value="1080p60">1080p @ 60 FPS</option>
          </select>

          <button onClick={() => setPausado(!pausado)} style={{ background: pausado ? "#10b981" : "#d97706", border: "none", color: "white", padding: "4px 10px", borderRadius: "6px", fontSize: "0.7rem", fontWeight: "bold", cursor: "pointer" }}>
            {pausado ? "▶ REANUDAR" : "⏸ PAUSAR"}
          </button>

          <button
            onClick={grabando ? detenerGrabacion : iniciarGrabacion}
            style={{
              background: grabando ? "#ef4444" : "#10b981",
              border: "none",
              color: "white",
              padding: "4px 10px",
              borderRadius: "6px",
              fontSize: "0.7rem",
              fontWeight: "bold",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "4px",
              animation: grabando ? "pulse-record 1.5s infinite" : "none"
            }}
          >
            {grabando ? "🔴 DETENER GRABACIÓN" : "🎥 GRABAR VIDEO"}
          </button>

          <button onClick={guardarFoto} style={{ background: "#2563eb", border: "none", color: "white", padding: "4px 10px", borderRadius: "6px", fontSize: "0.7rem", fontWeight: "bold", cursor: "pointer" }}>
            📷 FOTO
          </button>
          {onClose && (
            <button onClick={onClose} style={{ background: "transparent", border: "none", color: "gray", padding: "4px 6px", cursor: "pointer" }}>
              ✕ Ocultar
            </button>
          )}
        </div>
      </div>

      <div style={{ maxWidth: "664px", margin: "0 auto", width: "100%", aspectRatio: "16/9", position: "relative" }}>
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onMouseMove={(e) => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            const rect = canvas.getBoundingClientRect();
            mousePosRef.current = {
              x: e.clientX - rect.left,
              y: e.clientY - rect.top
            };
          }}
          onMouseLeave={() => {
            mousePosRef.current = null;
          }}
          style={{
            width: "100%",
            height: "auto",
            aspectRatio: "16/9",
            backgroundColor: "#0d1117",
            borderRadius: "8px",
            border: "1px solid #222",
            display: "block",
            cursor: pausado ? "crosshair" : "default"
          }}
        />
      </div>

      {pausado && (
        <div style={{ 
          maxWidth: "664px", 
          margin: "8px auto 4px auto", 
          display: "flex", 
          flexDirection: "column", 
          gap: "4px",
          background: "rgba(31, 41, 55, 0.4)",
          padding: "8px 12px",
          borderRadius: "8px",
          border: "1px solid #2d3748"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.65rem", color: "#00ffff", fontWeight: "bold", display: "flex", alignItems: "center", gap: "4px" }}>
              <History size={12} /> LÍNEA DE TIEMPO (HISTORIAL)
            </span>
            <span style={{ fontSize: "0.65rem", color: "#a0aec0", fontFamily: "Consolas, monospace" }}>
              Punto: {scrollIndex} a {Math.min(historialCompletoRef.current.length, scrollIndex + maxPuntos)} de {historialCompletoRef.current.length}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(0, historialCompletoRef.current.length - maxPuntos)}
            value={scrollIndex}
            onChange={(e) => setScrollIndex(Number(e.target.value))}
            style={{
              width: "100%",
              height: "6px",
              background: "#1a202c",
              borderRadius: "4px",
              outline: "none",
              cursor: "ew-resize",
              accentColor: "#00ffff",
              WebkitAppearance: "none",
              margin: "6px 0"
            }}
          />
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.6rem", color: "#718096" }}>
            <span>◀ Hace {((historialCompletoRef.current.length - scrollIndex) / 10).toFixed(1)}s</span>
            <span>Hace {((historialCompletoRef.current.length - (scrollIndex + maxPuntos)) / 10).toFixed(1)}s (Fin de ventana) ▶</span>
          </div>
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "6px", fontSize: "0.7rem", color: "gray", padding: "0 4px" }}>
        <span>MIN: <strong style={{ color: "#ff5555" }}>{minVis !== null ? `${minVis.toFixed(4)} ${unidad}` : "----"}</strong></span>
        <span>MAX: <strong style={{ color: "#55ff55" }}>{maxVis !== null ? `${maxVis.toFixed(4)} ${unidad}` : "----"}</strong></span>
      </div>

      <style dangerouslySetInnerHTML={{
        __html: `
        @keyframes pulse-record {
          0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); }
          70% { transform: scale(1.03); box-shadow: 0 0 0 8px rgba(239, 68, 68, 0); }
          100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
        }
      `}} />
    </div>
  );
};

export default function AppDiagnostico() {
  const [pasoActual, setPasoActual] = useState(null); const [historial, setHistorial] = useState([]); const [cargando, setCargando] = useState(true); const [tema, setTema] = useState('light');
  const [mostrarOscilograma, setMostrarOscilograma] = useState(false);
  const mostrarOscilogramaRef = useRef(mostrarOscilograma);
  useEffect(() => {
    mostrarOscilogramaRef.current = mostrarOscilograma;
  }, [mostrarOscilograma]);
  const [cambiosPendientesDocktest, setCambiosPendientesDocktest] = useState(false);
  const [guardandoDocktest, setGuardandoDocktest] = useState(false);

  // ESTADOS Y HOOK MARSHALL MC-METER PRO (KM003C 100% WEBHID)
  const mcMeter = useMCMeter();
  const [mostrarOsciloscopioGrande, setMostrarOsciloscopioGrande] = useState(false);
  const [modoAvanzadoMc, setModoAvanzadoMc] = useState(false);
  const [mcMeterDesacoplado, setMcMeterDesacoplado] = useState(false);
  const [mcMeterModoDesacoplado, setMcMeterModoDesacoplado] = useState('pip'); // 'pip' | 'popout' | 'inapp'

  // ESTADOS DE DESACOPLAMIENTO Y TELEMETRÍA AVANZADA MULTÍMETRO & SUITE DUAL
  const [multimetroDesacoplado, setMultimetroDesacoplado] = useState(false);
  const [multimetroModoDesacoplado, setMultimetroModoDesacoplado] = useState('pip'); // 'pip' | 'popout' | 'inapp'
  const [suiteDualDesacoplada, setSuiteDualDesacoplada] = useState(false);
  const [suiteDualModoDesacoplado, setSuiteDualModoDesacoplado] = useState('pip'); // 'pip' | 'popout' | 'inapp'
  const [maxLecturaUsb, setMaxLecturaUsb] = useState(null);
  const [minLecturaUsb, setMinLecturaUsb] = useState(null);
  const resetMaxMinLectura = () => {
    setMaxLecturaUsb(null);
    setMinLecturaUsb(null);
  };

  // ESTADOS DE OVERLAY / FUENTE NAVEGADOR PARA OBS STUDIO CON TRANSPARENCIA REAL 100%
  const [obsParam, setObsParam] = useState(null); // 'hud' | 'dual' | 'multimetro' | 'mcmeter' | null
  const [obsLecturaUsb, setObsLecturaUsb] = useState({ valor: '----', unidad: '---', tick: 0 });
  const [obsUsbConectado, setObsUsbConectado] = useState(false);
  const [obsEscala, setObsEscala] = useState('diodo');
  const [obsAutoHold, setObsAutoHold] = useState(false);
  const [obsMaxDmm, setObsMaxDmm] = useState(null);
  const [obsMinDmm, setObsMinDmm] = useState(null);
  const [obsMcMeterData, setObsMcMeterData] = useState({
    conectado: false,
    vbus: 0,
    ibus: 0,
    watts: 0,
    dp: 0,
    dm: 0,
    cc1: 0,
    cc2: 0,
    sps: '0 sps'
  });

  // Captura aislada e independiente para Marshall MC-Meter Pro (JAMÁS toca docktestDiodo ni multímetro)
  const capturarMcMeterDataEnModelo = () => {
    if (!mcMeter.conectado) {
      alert("Por favor conecta primero el Marshall MC-Meter Pro.");
      return;
    }
    if (!modeloActivo) return;

    let protocolo = "5V Estándar";
    if (mcMeter.vbus > 8.0 && mcMeter.vbus < 10.5) protocolo = "QC / PD 9V";
    else if (mcMeter.vbus >= 10.5 && mcMeter.vbus < 14.5) protocolo = "PD 12V";
    else if (mcMeter.vbus >= 14.5 && mcMeter.vbus < 18.0) protocolo = "PD 15V";
    else if (mcMeter.vbus >= 18.0) protocolo = "PD 20V / EPR";

    const nuevoMcData = {
      vbus: mcMeter.vbus.toFixed(3),
      ibus: mcMeter.ibus.toFixed(3),
      watts: mcMeter.watts.toFixed(3),
      dp: mcMeter.dp.toFixed(3),
      dm: mcMeter.dm.toFixed(3),
      cc1: mcMeter.cc1.toFixed(3),
      cc2: mcMeter.cc2.toFixed(3),
      protocolo,
      fechaCaptura: new Date().toISOString()
    };

    setModeloActivo(prev => ({
      ...prev,
      mcMeterData: nuevoMcData
    }));
    setCambiosPendientesDocktest(true);
  };

  const guardarMcMeterDataAhora = async () => {
    if (!modeloActivo) return;
    setGuardandoDocktest(true);
    try {
      const modeloSanitizado = sanitizarObjetoParaFirestore(modeloActivo);
      await setDoc(doc(db, "hardware_db", modeloActivo.id), modeloSanitizado);
      alert("¡Mediciones de carga del MC-Meter Pro guardadas en Firestore!");
      setCambiosPendientesDocktest(false);
      await cargarLibreriaDB();
    } catch (error) {
      console.error("Error al guardar MC-Meter Data:", error);
      alert("❌ Error al guardar datos del MC-Meter: " + (error.message || error));
    } finally {
      setGuardandoDocktest(false);
    }
  };

  const guardarCurvaGoldenEnModelo = async (nuevaCurva) => {
    if (!modeloActivo) return;
    const curvasActuales = modeloActivo.oscilogramasReferencia || [];
    const actualizadas = [nuevaCurva, ...curvasActuales.filter(c => c.id !== nuevaCurva.id)];

    const modeloActualizado = {
      ...modeloActivo,
      oscilogramasReferencia: actualizadas
    };

    setModeloActivo(modeloActualizado);

    try {
      const modeloSanitizado = sanitizarObjetoParaFirestore(modeloActualizado);
      await setDoc(doc(db, "hardware_db", modeloActivo.id), modeloSanitizado);
      await cargarLibreriaDB();
    } catch (err) {
      console.error("Error al persistir curva Golden en Firestore:", err);
    }
  };

  const eliminarCurvaGoldenDeModelo = async (curvaId) => {
    if (!modeloActivo) return;
    if (!confirm("¿Deseas eliminar esta curva de referencia Golden?")) return;

    const actualizadas = (modeloActivo.oscilogramasReferencia || []).filter(c => c.id !== curvaId);
    const modeloActualizado = {
      ...modeloActivo,
      oscilogramasReferencia: actualizadas
    };

    setModeloActivo(modeloActualizado);

    try {
      const modeloSanitizado = sanitizarObjetoParaFirestore(modeloActualizado);
      await setDoc(doc(db, "hardware_db", modeloActivo.id), modeloSanitizado);
      await cargarLibreriaDB();
    } catch (err) {
      console.error("Error al eliminar curva Golden:", err);
    }
  };

  // MODALES GLOBALES
  const [mostrarAdmin, setMostrarAdmin] = useState(false); const [vistaAdmin, setVistaAdmin] = useState('login');
  const [estaAutenticado, setEstaAutenticado] = useState(false); const [emailAdmin, setEmailAdmin] = useState(''); const [passAdmin, setPassAdmin] = useState(''); const [errorLogin, setErrorLogin] = useState('');
  
  // AUTENTICACIÓN Y ROLES RBAC
  const [usuarioActual, setUsuarioActual] = useState(null);
  const [perfilUsuario, setPerfilUsuario] = useState(null);
  const [modalAuthAbierto, setModalAuthAbierto] = useState(false);
  const [modalGestionUsuariosAbierto, setModalGestionUsuariosAbierto] = useState(false);

  const CORREOS_SUPER_ADMIN = useMemo(() => [
    'andres.novus59249@gmail.com',
    'marshallcell@gmail.com'
  ], []);

  const esSuperAdmin = useMemo(() => {
    if (!usuarioActual) return false;
    const email = (usuarioActual.email || '').toLowerCase().trim();
    if (CORREOS_SUPER_ADMIN.includes(email) || email.includes('marshall') || email.includes('novus')) return true;
    if (perfilUsuario?.rol === 'super_admin') return true;
    if (estaAutenticado && !perfilUsuario) return true;
    return false;
  }, [usuarioActual, perfilUsuario, estaAutenticado, CORREOS_SUPER_ADMIN]);

  const esEditor = useMemo(() => {
    if (esSuperAdmin) return true;
    return perfilUsuario?.rol === 'editor';
  }, [esSuperAdmin, perfilUsuario]);

  const esTecnico = useMemo(() => {
    if (esEditor) return true;
    return perfilUsuario?.rol === 'tecnico' || !usuarioActual;
  }, [esEditor, perfilUsuario, usuarioActual]);

  const puedeEditarHardware = esSuperAdmin || esEditor;
  const [listaPasos, setListaPasos] = useState([]); const [pasosExpandidos, setPasosExpandidos] = useState({});
  const [notaVisible, setNotaVisible] = useState(false); const [tipTabActiva, setTipTabActiva] = useState(0);
  const [imgModalVisible, setImgModalVisible] = useState(false); const [videoModalVisible, setVideoModalVisible] = useState(false);
  const [fallasEnSerie, setFallasEnSerie] = useState([]);
  const [bitacoraVisible, setBitacoraVisible] = useState(false); const [historialCasosVisible, setHistorialCasosVisible] = useState(false); const [casosGuardados, setCasosGuardados] = useState([]); const [casoEditando, setCasoEditando] = useState(null); const [formCaso, setFormCaso] = useState({ marca: '', modelo: '', tecnico: 'Marshall Cell', sintomas: '', protocolo: '', solucionEmpleada: '', imgUrl: '', estadoReparacion: 'Pendiente', hardware: { cpu: '', memoria: '', pmic: '' }, consumoUsb: { voltaje: '', corriente: '', comportamiento: '', conBateria: '', sinBateria: '' }, consumoFuente: { inicial: '', postPower: '', comportamiento: '' }, lineasAfectadas: [] }); const [mensajeCaso, setMensajeCaso] = useState('');
  const [reporteVisible, setReporteVisible] = useState(false); const [casoReporte, setCasoReporte] = useState(null);

  // ESTADOS LIBRERÍA
  const [libreriaVisible, setLibreriaVisible] = useState(false); const [modelosLibreria, setModelosLibreria] = useState([]); const [modeloActivo, setModeloActivo] = useState(null); const [fpcActivo, setFpcActivo] = useState(null); const [formNuevoModelo, setFormNuevoModelo] = useState({ marca: '', nombre: '' }); const [formNuevoFpc, setFormNuevoFpc] = useState({ nombre: '', pines: 40 }); const [seccionLibreria, setSeccionLibreria] = useState('fpc');
  const [marcaDbSeleccionada, setMarcaDbSeleccionada] = useState(null);
  const [nivelDb, setNivelDb] = useState('marcas'); // 'marcas' | 'modelos' | 'mediciones'
  const [modalNuevoDispositivoAbierto, setModalNuevoDispositivoAbierto] = useState(false);
  const [marcaModoNuevo, setMarcaModoNuevo] = useState('existente'); // 'existente' | 'nueva'
  const [busquedaHardwareDb, setBusquedaHardwareDb] = useState('');

  const marcasDisponibles = useMemo(() => {
    const map = {};
    modelosLibreria.forEach(m => {
      const rawMarca = (m.marca || 'Otras').trim();
      const key = rawMarca.toUpperCase();
      if (!map[key]) {
        map[key] = { nombre: rawMarca, modelos: [] };
      }
      map[key].modelos.push(m);
    });
    return Object.values(map).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [modelosLibreria]);
  const [imagenFpcVisible, setImagenFpcVisible] = useState(false);
  const [tipoImagenViendo, setTipoImagenViendo] = useState('placa');
  const [modalFpcAbierto, setModalFpcAbierto] = useState(false);

  const [tiposCustom, setTiposCustom] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('tipos_lineas_disponibles');
      if (saved) {
        try { return JSON.parse(saved); } catch (e) { }
      }
    }
    return [];
  });
  useEffect(() => {
    localStorage.setItem('tipos_lineas_disponibles', JSON.stringify(tiposCustom));
  }, [tiposCustom]);

  const [pinActivoFpcBateria, setPinActivoFpcBateria] = useState(1);
  const [modoFpcBateria, setModoFpcBateria] = useState('crear');
  const [escalaFpcBateria, setEscalaFpcBateria] = useState('diodo');

  // ESTADOS LIBRERÍA IC
  const [icActivo, setIcActivo] = useState(null);
  const [modalIcAbierto, setModalIcAbierto] = useState(false);
  const [modalBoardviewAbierto, setModalBoardviewAbierto] = useState(false);
  const [modoInicialBoardview, setModoInicialBoardview] = useState('vista'); // 'vista' | 'diagnostico' | 'mapeo'
  const [sectorInicialBoardviewOverride, setSectorInicialBoardviewOverride] = useState(null);
  const [formNuevoIc, setFormNuevoIc] = useState({ nombre: '', filas: 5, columnas: 5, esquinaGuia: 'top-left' });
  const [padActivoIc, setPadActivoIc] = useState('A1');
  const [modoIc, setModoIc] = useState('crear');
  const [escalaIc, setEscalaIc] = useState('diodo');


  // ESTADOS MULTÍMETRO
  const [usbConectado, setUsbConectado] = useState(false); const [lecturaUsb, setLecturaUsb] = useState({ valor: '----', unidad: '---', prefijo: 'DC', modoKey: 'voltio', tick: 0 }); const [dispositivoUsb, setDispositivoUsb] = useState(null); const ordenCamposDock = ['vbus', 'dp', 'dm', 'cc1', 'cc2']; const [campoActivoDock, setCampoActivoDock] = useState('vbus'); const [pinActivoFpc, setPinActivoFpc] = useState(1); const [modoFpc, setModoFpc] = useState('crear'); const [escalaFpc, setEscalaFpc] = useState('diodo');

  // ESTADOS RFFE
  const [lecturaRffe, setLecturaRffe] = useState('0x00'); const [dispositivoSerial, setDispositivoSerial] = useState(null);

  // ESTADOS ADMIN
  const [formId, setFormId] = useState(''); const [formPregunta, setFormPregunta] = useState(''); const [formTabsNota, setFormTabsNota] = useState([{ titulo: 'General', contenido: '' }]); const [formEsFinal, setFormEsFinal] = useState(false); const [formOpciones, setFormOpciones] = useState([{ texto: '', siguientePaso: '' }]); const [formImgUrl, setFormImgUrl] = useState(''); const [formImgTipo, setFormImgTipo] = useState('microscopio'); const [formVideoUrl, setFormVideoUrl] = useState(''); const [formEsFallaSerie, setFormEsFallaSerie] = useState(false); const [formTituloSerie, setFormTituloSerie] = useState(''); const [formDescSerie, setFormDescSerie] = useState(''); const [mensajeAdmin, setMensajeAdmin] = useState('');

  // REFERENCIAS INMUTABLES
  const lecturaUsbRef = useRef(lecturaUsb); useEffect(() => { lecturaUsbRef.current = lecturaUsb; }, [lecturaUsb]);
  const libreriaVisibleRef = useRef(libreriaVisible); useEffect(() => { libreriaVisibleRef.current = libreriaVisible; }, [libreriaVisible]);
  const modeloActivoRef = useRef(modeloActivo); useEffect(() => { modeloActivoRef.current = modeloActivo; }, [modeloActivo]);
  const seccionLibreriaRef = useRef(seccionLibreria); useEffect(() => { seccionLibreriaRef.current = seccionLibreria; }, [seccionLibreria]);
  const fpcActivoRef = useRef(fpcActivo); useEffect(() => { fpcActivoRef.current = fpcActivo; }, [fpcActivo]);
  const escalaFpcRef = useRef(escalaFpc); useEffect(() => { escalaFpcRef.current = escalaFpc; }, [escalaFpc]);
  const campoActivoRef = useRef(campoActivoDock); useEffect(() => { campoActivoRef.current = campoActivoDock; }, [campoActivoDock]);
  const pinActivoFpcRef = useRef(pinActivoFpc); useEffect(() => { pinActivoFpcRef.current = pinActivoFpc; }, [pinActivoFpc]);
  const modoFpcRef = useRef(modoFpc); useEffect(() => { modoFpcRef.current = modoFpc; }, [modoFpc]);

  const icActivoRef = useRef(icActivo); useEffect(() => { icActivoRef.current = icActivo; }, [icActivo]);
  const padActivoIcRef = useRef(padActivoIc); useEffect(() => { padActivoIcRef.current = padActivoIc; }, [padActivoIc]);
  const modoIcRef = useRef(modoIc); useEffect(() => { modoIcRef.current = modoIc; }, [modoIc]);
  const escalaIcRef = useRef(escalaIc); useEffect(() => { escalaIcRef.current = escalaIc; }, [escalaIc]);

  const pinActivoFpcBateriaRef = useRef(pinActivoFpcBateria); useEffect(() => { pinActivoFpcBateriaRef.current = pinActivoFpcBateria; }, [pinActivoFpcBateria]);
  const modoFpcBateriaRef = useRef(modoFpcBateria); useEffect(() => { modoFpcBateriaRef.current = modoFpcBateria; }, [modoFpcBateria]);
  const escalaFpcBateriaRef = useRef(escalaFpcBateria); useEffect(() => { escalaFpcBateriaRef.current = escalaFpcBateria; }, [escalaFpcBateria]);

  const [autoHoldActivo, setAutoHoldActivo] = useState(false); const autoHoldActivoRef = useRef(autoHoldActivo); useEffect(() => { autoHoldActivoRef.current = autoHoldActivo; }, [autoHoldActivo]);
  const lecturaRffeRef = useRef(lecturaRffe); useEffect(() => { lecturaRffeRef.current = lecturaRffe; }, [lecturaRffe]);
  const autoHoldValueRef = useRef(null); const autoHoldStartTimeRef = useRef(0); const autoHoldTriggeredRef = useRef(false);

  // Detección de parámetro ?obs=... (ej: /?obs=hud, /?obs=dual, /?obs=multimetro, /?obs=mcmeter)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const obs = params.get('obs');
      if (obs) {
        setObsParam(obs.toLowerCase());
        // Forzar fondo 100% transparente en el documento para renderizado nativo en OBS Browser Source
        document.documentElement.style.backgroundColor = 'transparent';
        document.body.style.backgroundColor = 'transparent';
        document.body.style.margin = '0';
        document.body.style.padding = '0';
        document.body.style.overflow = 'hidden';
      }
    }
  }, []);

  // Transmisor BroadcastChannel (Pestaña Principal con WebHID hacia OBS Browser Source)
  useEffect(() => {
    if (typeof window === 'undefined' || obsParam) return;
    let channel = null;
    try {
      channel = new BroadcastChannel('marshall_hardware_stream');
      const payload = {
        tipo: 'SYNC_HARDWARE',
        timestamp: Date.now(),
        multimetro: {
          valor: lecturaUsb.valor,
          unidad: lecturaUsb.unidad,
          prefijo: lecturaUsb.prefijo,
          modoKey: lecturaUsb.modoKey,
          conectado: usbConectado,
          escalaActiva: seccionLibreria === 'ic' ? escalaIc : (seccionLibreria === 'fpc_bateria' ? escalaFpcBateria : escalaFpc),
          autoHoldActivo,
          maxVal: maxLecturaUsb,
          minVal: minLecturaUsb
        },
        mcMeter: {
          conectado: mcMeter.conectado,
          vbus: mcMeter.vbus,
          ibus: mcMeter.ibus,
          watts: mcMeter.watts,
          dp: mcMeter.dp,
          dm: mcMeter.dm,
          cc1: mcMeter.cc1,
          cc2: mcMeter.cc2,
          sps: mcMeter.sps
        }
      };
      channel.postMessage(payload);
    } catch (e) {
      console.warn('Error en BroadcastChannel emisor:', e);
    }
    return () => {
      if (channel) channel.close();
    };
  }, [
    obsParam,
    lecturaUsb.valor,
    lecturaUsb.unidad,
    lecturaUsb.tick,
    usbConectado,
    escalaFpc,
    escalaIc,
    escalaFpcBateria,
    seccionLibreria,
    autoHoldActivo,
    maxLecturaUsb,
    minLecturaUsb,
    mcMeter.conectado,
    mcMeter.vbus,
    mcMeter.ibus,
    mcMeter.watts,
    mcMeter.dp,
    mcMeter.dm,
    mcMeter.cc1,
    mcMeter.cc2,
    mcMeter.sps
  ]);

  // Receptor BroadcastChannel (Ventana OBS Browser Source sin necesidad de re-abrir WebHID)
  useEffect(() => {
    if (typeof window === 'undefined' || !obsParam) return;
    let channel = null;
    try {
      channel = new BroadcastChannel('marshall_hardware_stream');
      channel.onmessage = (event) => {
        if (event.data && event.data.tipo === 'SYNC_HARDWARE') {
          const { multimetro, mcMeter: mc } = event.data;
          if (multimetro) {
            setObsLecturaUsb({ valor: multimetro.valor, unidad: multimetro.unidad, prefijo: multimetro.prefijo, modoKey: multimetro.modoKey, tick: Date.now() });
            setObsUsbConectado(multimetro.conectado);
            if (multimetro.escalaActiva) setObsEscala(multimetro.escalaActiva);
            if (multimetro.autoHoldActivo !== undefined) setObsAutoHold(multimetro.autoHoldActivo);
            if (multimetro.maxVal !== undefined) setObsMaxDmm(multimetro.maxVal);
            if (multimetro.minVal !== undefined) setObsMinDmm(multimetro.minVal);
          }
          if (mc) {
            setObsMcMeterData(mc);
          }
        }
      };
    } catch (e) {
      console.warn('Error en BroadcastChannel receptor:', e);
    }
    return () => {
      if (channel) channel.close();
    };
  }, [obsParam]);


  const cambiarSeccionLibreria = (nuevaSeccion) => {
    setSeccionLibreria(nuevaSeccion);
    setPinActivoFpc(1);
    setPadActivoIc('A1');
    setPinActivoFpcBateria(1);
    setCampoActivoDock('vbus');
    if (!modeloActivo) {
      setModoFpc('crear');
      setModoIc('crear');
      setModoFpcBateria('crear');
    }
    if (nuevaSeccion === 'docktest' && escalaFpc === 'amperio') {
      setEscalaFpc('diodo');
    }
  };

  const seleccionarModeloLibreria = (mod) => {
    if (!mod) return;
    let modConBateria = { ...mod };
    if (!modConBateria.fpcBateria) {
      modConBateria.fpcBateria = inicializarFpcBateria(modConBateria);
    }

    // Respaldo de recuperación local en caso de que Firestore tenga campos vacíos o desconexión
    if (typeof window !== 'undefined') {
      try {
        const localBackup = localStorage.getItem('boardview_local_' + mod.id);
        if (localBackup) {
          const parsed = JSON.parse(localBackup);
          if ((!modConBateria.boardviewComponentes || modConBateria.boardviewComponentes.length === 0) && parsed.componentes) {
            modConBateria.boardviewComponentes = parsed.componentes;
          }
          if (!modConBateria.boardviewImagenPlacaCaraA && parsed.imagenPlacaCaraA) {
            modConBateria.boardviewImagenPlacaCaraA = parsed.imagenPlacaCaraA;
          }
          if (!modConBateria.boardviewImagenPlacaCaraB && parsed.imagenPlacaCaraB) {
            modConBateria.boardviewImagenPlacaCaraB = parsed.imagenPlacaCaraB;
          }
          if (!modConBateria.boardviewImagenPlaca && parsed.imagenPlaca) {
            modConBateria.boardviewImagenPlaca = parsed.imagenPlaca;
          }
          if (!modConBateria.boardviewImagenEsquema && parsed.imagenEsquema) {
            modConBateria.boardviewImagenEsquema = parsed.imagenEsquema;
          }
          if (!modConBateria.boardviewSector && parsed.sector) {
            modConBateria.boardviewSector = parsed.sector;
          }
          if (!modConBateria.boardviewSectores && parsed.sectores) {
            modConBateria.boardviewSectores = parsed.sectores;
          }
        }
      } catch (e) {
        console.warn('Error al verificar respaldo local boardview:', e);
      }
    }

    setModeloActivo(modConBateria);
    setMarcaDbSeleccionada(modConBateria.marca || null);
    setNivelDb('mediciones');
    setFpcActivo(modConBateria.fpcs?.[0] || null);
    setIcActivo(modConBateria.ics?.[0] || null);

    // Reseteo total de estados y selecciones activas desde el inicio
    setPinActivoFpc(1);
    setPinActivoFpcBateria(1);
    setPadActivoIc(modConBateria.ics?.[0]?.pines?.[0]?.id || 'A1');
    setCampoActivoDock('vbus');
    setModoFpc('diagnostico');
    setModoIc('diagnostico');
    setModoFpcBateria('diagnostico');

    setCambiosPendientesDocktest(false);
    setCambiosPendientesFpc(false);
    setCambiosPendientesIc(false);
    setCambiosPendientesFpcBateria(false);
  };

  const reproducirBip = () => { try { const audioCtx = new (window.AudioContext || window.webkitAudioContext)(); const oscillator = audioCtx.createOscillator(); oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(1200, audioCtx.currentTime); oscillator.connect(audioCtx.destination); oscillator.start(); oscillator.stop(audioCtx.currentTime + 0.1); } catch (e) { } };

  // Tono grave distintivo de pre-aviso para pin de Tierra (GND)
  const reproducirAvisoGND = () => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      // Tono grave descendente 320Hz -> 220Hz (inconfundible con el beep agudo)
      osc.frequency.setValueAtTime(320, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(220, audioCtx.currentTime + 0.16);
      gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.16);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.16);
    } catch (e) { }
  };

  // GUARDADO UNIVERSAL
  const avanzarPinMagico = (valorForzado = null) => {
    try {
      let escalaActiva = escalaFpcRef.current;
      if (seccionLibreriaRef.current === 'ic') {
        escalaActiva = escalaIcRef.current;
      } else if (seccionLibreriaRef.current === 'fpc_bateria') {
        escalaActiva = escalaFpcBateriaRef.current;
      }
      const escalaMultimetro = lecturaUsbRef.current.unidad;
      const esIncorrecta = usbConectado && (
        (escalaActiva === 'diodo' && (escalaMultimetro === 'uA' || escalaMultimetro === 'mA' || escalaMultimetro === 'A')) ||
        (escalaActiva === 'ua' && (escalaMultimetro === 'V' || escalaMultimetro === 'Diod' || escalaMultimetro === 'Ω')) ||
        (escalaActiva === 'amperio' && (escalaMultimetro === 'V' || escalaMultimetro === 'Diod' || escalaMultimetro === 'Ω')) ||
        (escalaActiva === 'voltio' && (escalaMultimetro === 'uA' || escalaMultimetro === 'mA' || escalaMultimetro === 'A')) ||
        (escalaActiva === 'ohmio' && (escalaMultimetro === 'uA' || escalaMultimetro === 'mA' || escalaMultimetro === 'A'))
      );
      if (esIncorrecta) return;

      reproducirBip();
      const valVivo = valorForzado || lecturaUsbRef.current.valor; const campoActual = campoActivoRef.current; const mFpc = modoFpcRef.current; const pinAct = pinActivoFpcRef.current;
      const mIc = modoIcRef.current; const padAct = padActivoIcRef.current;
      if (libreriaVisibleRef.current) {
        const modAct = modeloActivoRef.current; if (!modAct) return;
        let modeloActualizado = { ...modAct }; const seccion = seccionLibreriaRef.current;
        if (seccion === 'docktest') {
          const escala = escalaFpcRef.current;
          let key = 'docktestDiodo';
          if (escala === 'ua') key = 'docktestUa';
          else if (escala === 'voltio') key = 'docktestVoltio';
          else if (escala === 'ohmio') key = 'docktestOhmio';
          else if (escala === 'amperio') key = 'docktestAmperio';

          if (!modeloActualizado[key]) {
            modeloActualizado[key] = { vbus: '---', dp: '---', dm: '---', cc1: '---', cc2: '---' };
          }
          modeloActualizado[key][campoActual] = valVivo;
          setModeloActivo(modeloActualizado);
          setCambiosPendientesDocktest(true);
          setCampoActivoDock(prev => { const idx = ordenCamposDock.indexOf(prev); return (idx >= 0 && idx < ordenCamposDock.length - 1) ? ordenCamposDock[idx + 1] : prev; });
        } else if (seccion === 'fpc' && fpcActivoRef.current) {
          const fpcAct = fpcActivoRef.current;
          const escala = escalaFpcRef.current;
          const nuevosFpcs = (modeloActualizado.fpcs || []).map(fpc => {
            if (String(fpc.id) === String(fpcAct.id)) {
              const nuevosPines = (fpc.pines || []).map(p => {
                if (String(p.id) === String(pinAct)) {
                  return {
                    ...p,
                    valorSanoDiodo: (mFpc === 'crear' && escala === 'diodo' ? valVivo : (p.valorSanoDiodo ?? '---')),
                    valorSanoUa: (mFpc === 'crear' && escala === 'ua' ? valVivo : (p.valorSanoUa ?? '---')),
                    valorSanoVoltio: (mFpc === 'crear' && escala === 'voltio' ? valVivo : (p.valorSanoVoltio ?? '---')),
                    valorSanoOhmio: (mFpc === 'crear' && escala === 'ohmio' ? valVivo : (p.valorSanoOhmio ?? '---')),
                    valorSanoAmperio: (mFpc === 'crear' && escala === 'amperio' ? valVivo : (p.valorSanoAmperio ?? '---')),
                    valorSano: (mFpc === 'crear' ? valVivo : (p.valorSano ?? '---')),
                    valorActual: (mFpc !== 'crear' ? valVivo : (p.valorActual ?? '---')),
                    valorActualDiodo: (mFpc !== 'crear' && escala === 'diodo' ? valVivo : (p.valorActualDiodo ?? '---')),
                    valorActualUa: (mFpc !== 'crear' && escala === 'ua' ? valVivo : (p.valorActualUa ?? '---')),
                    valorActualVoltio: (mFpc !== 'crear' && escala === 'voltio' ? valVivo : (p.valorActualVoltio ?? '---')),
                    valorActualOhmio: (mFpc !== 'crear' && escala === 'ohmio' ? valVivo : (p.valorActualOhmio ?? '---')),
                    valorActualAmperio: (mFpc !== 'crear' && escala === 'amperio' ? valVivo : (p.valorActualAmperio ?? '---'))
                  };
                }
                return p;
              });
              const fpcMod = { ...fpc, pines: nuevosPines }; setFpcActivo(fpcMod); return fpcMod;
            } return fpc;
          });
          modeloActualizado.fpcs = nuevosFpcs; setModeloActivo(modeloActualizado);
          setPinActivoFpc(prev => {
            const nextPin = Number(prev) + 1;
            const totalPines = fpcAct?.pines?.length || 0;
            return nextPin <= totalPines ? nextPin : Number(prev);
          });
        } else if (seccion === 'ic' && icActivoRef.current) {
          const icAct = icActivoRef.current;
          const escala = escalaIcRef.current;
          const nuevosIcs = (modeloActualizado.ics || []).map(ic => {
            if (String(ic.id) === String(icAct.id)) {
              const nuevosPines = (ic.pines || []).map(p => {
                if (String(p.id) === String(padAct)) {
                  return {
                    ...p,
                    valorSanoDiodo: (mIc === 'crear' && escala === 'diodo' ? valVivo : (p.valorSanoDiodo ?? '---')),
                    valorSanoUa: (mIc === 'crear' && escala === 'ua' ? valVivo : (p.valorSanoUa ?? '---')),
                    valorSanoVoltio: (mIc === 'crear' && escala === 'voltio' ? valVivo : (p.valorSanoVoltio ?? '---')),
                    valorSanoOhmio: (mIc === 'crear' && escala === 'ohmio' ? valVivo : (p.valorSanoOhmio ?? '---')),
                    valorSanoAmperio: (mIc === 'crear' && escala === 'amperio' ? valVivo : (p.valorSanoAmperio ?? '---')),
                    valorSano: (mIc === 'crear' ? valVivo : (p.valorSano ?? '---')),
                    valorActual: (mIc !== 'crear' ? valVivo : (p.valorActual ?? '---')),
                    valorActualDiodo: (mIc !== 'crear' && escala === 'diodo' ? valVivo : (p.valorActualDiodo ?? '---')),
                    valorActualUa: (mIc !== 'crear' && escala === 'ua' ? valVivo : (p.valorActualUa ?? '---')),
                    valorActualVoltio: (mIc !== 'crear' && escala === 'voltio' ? valVivo : (p.valorActualVoltio ?? '---')),
                    valorActualOhmio: (mIc !== 'crear' && escala === 'ohmio' ? valVivo : (p.valorActualOhmio ?? '---')),
                    valorActualAmperio: (mIc !== 'crear' && escala === 'amperio' ? valVivo : (p.valorActualAmperio ?? '---'))
                  };
                }
                return p;
              });
              const icMod = { ...ic, pines: nuevosPines }; setIcActivo(icMod); return icMod;
            } return ic;
          });
          modeloActualizado.ics = nuevosIcs; setModeloActivo(modeloActualizado);
          setPadActivoIc(prev => {
            const idx = (icAct.pines || []).findIndex(p => String(p.id) === String(prev));
            if (idx === -1) return prev;
            const nextIdx = idx + 1;
            return nextIdx < icAct.pines.length ? icAct.pines[nextIdx].id : prev;
          });
        } else if (seccion === 'fpc_bateria' && modeloActualizado.fpcBateria) {
          const bateriaAct = modeloActualizado.fpcBateria;
          const escala = escalaFpcBateriaRef.current;
          const mBateria = modoFpcBateriaRef.current;
          const pinAct = pinActivoFpcBateriaRef.current;
          const nuevosPines = (bateriaAct.pines || []).map(p => {
            if (String(p.id) === String(pinAct)) {
              return {
                ...p,
                valorSanoDiodo: (mBateria === 'crear' && escala === 'diodo' ? valVivo : (p.valorSanoDiodo ?? '---')),
                valorSanoUa: (mBateria === 'crear' && escala === 'ua' ? valVivo : (p.valorSanoUa ?? '---')),
                valorSanoOhmio: (mBateria === 'crear' && escala === 'ohmio' ? valVivo : (p.valorSanoOhmio ?? '---')),
                valorSano: (mBateria === 'crear' ? valVivo : (p.valorSano ?? '---')),
                valorActual: (mBateria !== 'crear' ? valVivo : (p.valorActual ?? '---')),
                valorActualDiodo: (mBateria !== 'crear' && escala === 'diodo' ? valVivo : (p.valorActualDiodo ?? '---')),
                valorActualUa: (mBateria !== 'crear' && escala === 'ua' ? valVivo : (p.valorActualUa ?? '---')),
                valorActualOhmio: (mBateria !== 'crear' && escala === 'ohmio' ? valVivo : (p.valorActualOhmio ?? '---'))
              };
            }
            return p;
          });
          const bateriaMod = { ...bateriaAct, pines: nuevosPines };
          modeloActualizado.fpcBateria = bateriaMod;
          setModeloActivo(modeloActualizado);
          setCambiosPendientesFpcBateria(true);
          setPinActivoFpcBateria(prev => {
            const nextPin = Number(prev) + 1;
            const totalPines = bateriaAct?.pines?.length || 0;
            return nextPin <= totalPines ? nextPin : Number(prev);
          });
        }
      }
    } catch (err) {
      console.error("Error en avanzarPinMagico:", err);
    }
  }

  // WEBHID
  const conectarMultimetroUSB = async () => {
    if (typeof navigator === 'undefined' || !navigator.hid) { alert("Navegador no compatible."); return; }
    try {
      const devices = await navigator.hid.requestDevice({ filters: [{ vendorId: 0x1A86, productId: 0xE429 }] });
      if (devices.length === 0) return;
      const device = devices[0];
      if (!device.opened) {
        await device.open();
      }
      try {
        await device.sendFeatureReport(0x00, new Uint8Array([0x80, 0x25, 0x00, 0x00, 0x03]));
        await new Promise(resolve => setTimeout(resolve, 100));
      } catch (e1) {
        try {
          const feat64 = new Uint8Array(64);
          feat64.set([0x80, 0x25, 0x00, 0x00, 0x03]);
          await device.sendFeatureReport(0x00, feat64);
          await new Promise(resolve => setTimeout(resolve, 100));
        } catch (e2) {
          console.warn("Aviso en sendFeatureReport:", e2);
        }
      }
      setDispositivoUsb(device);
      setUsbConectado(true);
      device.addEventListener("inputreport", event => {
        const parsed = procesarTramaUT61EPlus(event.data);
        if (parsed) {
          const { prefijo, valor: parsedVal, unidad: parsedUni, modoKey } = parsed;

          setLecturaUsb(prev => ({
            valor: parsedVal,
            unidad: parsedUni,
            prefijo,
            modoKey,
            tick: prev.tick + 1
          }));

          // Sincronizar automáticamente la escala activa del diagnóstico según la perilla física
          if (modoKey === 'diodo') {
            if (seccionLibreriaRef.current === 'ic') setEscalaIc('diodo');
            else if (seccionLibreriaRef.current === 'fpc_bateria') setEscalaFpcBateria('diodo');
            else setEscalaFpc('diodo');
          } else if (modoKey === 'ohmio') {
            if (seccionLibreriaRef.current === 'ic') setEscalaIc('ohmio');
            else if (seccionLibreriaRef.current === 'fpc_bateria') setEscalaFpcBateria('ohmio');
            else setEscalaFpc('ohmio');
          } else if (modoKey === 'ua') {
            setEscalaFpc('ua');
          } else if (modoKey === 'amperio') {
            setEscalaFpc('amperio');
          } else if (modoKey === 'voltio') {
            setEscalaFpc('voltio');
          }

          // Rastreo en tiempo real de picos Máximos y Mínimos (MAX/MIN)
          if (parsedVal !== 'OL' && !String(parsedVal).includes('?0')) {
            const vNum = parseFloat(parsedVal);
            if (!isNaN(vNum)) {
              setMaxLecturaUsb(prev => (prev === null || vNum > prev ? vNum : prev));
              setMinLecturaUsb(prev => (prev === null || vNum < prev ? vNum : prev));
            }
          }

          // AutoHold inteligente de diagnóstico guiado
          if (autoHoldActivoRef.current) {
            const valNum = parseFloat(parsedVal);
            let tol = 0.003;
            let esCeroInactivo = false;
            if (modoKey === 'ua') {
              tol = 1.5;
              esCeroInactivo = valNum < 1.0;
            } else if (modoKey === 'amperio') {
              tol = 0.05;
              esCeroInactivo = valNum < 0.01;
            } else if (modoKey === 'voltio') {
              tol = 0.05;
              esCeroInactivo = valNum < 0.1;
            } else if (modoKey === 'ohmio') {
              tol = 5.0;
              esCeroInactivo = valNum < 1.0;
            }

            if (!isNaN(valNum) && !esCeroInactivo) {
              if (autoHoldValueRef.current !== null && Math.abs(valNum - autoHoldValueRef.current) <= tol) {
                if (!autoHoldTriggeredRef.current && Date.now() - autoHoldStartTimeRef.current >= 1500) {
                  autoHoldTriggeredRef.current = true;
                  avanzarPinMagico(parsedVal);
                }
              } else {
                autoHoldValueRef.current = valNum;
                autoHoldStartTimeRef.current = Date.now();
                autoHoldTriggeredRef.current = false;
              }
            } else {
              autoHoldValueRef.current = null;
              autoHoldTriggeredRef.current = false;
            }
          }
        }
      });

      // Iniciar polling continuo cada 200ms para recibir lecturas en tiempo real
      if (typeof window !== 'undefined') {
        if (window.unitPollInterval) clearInterval(window.unitPollInterval);
        const pollCmd = new Uint8Array([0x06, 0xAB, 0xCD, 0x03, 0x5E, 0x01, 0xD9]);
        const pollCmd64 = new Uint8Array(64);
        pollCmd64.set(pollCmd);

        window.unitPollInterval = setInterval(async () => {
          if (!device || !device.opened) {
            clearInterval(window.unitPollInterval);
            return;
          }
          try {
            await device.sendReport(0x00, pollCmd);
          } catch (e1) {
            try {
              await device.sendReport(0x00, pollCmd64);
            } catch (e2) {
              // Ignorar si el puerto se cierra
            }
          }
        }, 200);
      }
    } catch (error) {
      console.error(error);
      alert("Error USB: " + (error?.message || error));
    }
  };
  const desconectarMultimetroUSB = async () => {
    if (typeof window !== 'undefined' && window.unitPollInterval) {
      clearInterval(window.unitPollInterval);
      window.unitPollInterval = null;
    }
    if (dispositivoUsb) {
      try {
        await dispositivoUsb.close();
      } catch (e) { }
      setDispositivoUsb(null);
    }
    setUsbConectado(false);
    setLecturaUsb({ valor: '----', unidad: '---', tick: 0 });
  };

  // WEBSERIAL RFFE (RP2040)
  const conectarEscanerRFFE = async () => {
    if (typeof navigator === 'undefined' || !navigator.serial) { alert("Navegador no soporta Serial."); return; }
    try {
      const port = await navigator.serial.requestPort(); await port.open({ baudRate: 115200 }); setDispositivoSerial(port);
      const reader = port.readable.getReader();
      while (true) {
        const { value, done } = await reader.read(); if (done) break;
        const text = new TextDecoder().decode(value).trim();
        if (text.startsWith('0x')) setLecturaRffe(text);
      }
    } catch (e) { alert("Error Serial."); }
  };

  useEffect(() => {
    if (!lecturaRffe || lecturaRffe === '0x00') return;
    const timeout = setTimeout(() => {
      reproducirBip();
      setModeloActivo(prev => {
        if (!prev || !prev.rffe_ics) return prev;
        const nuevosIcs = prev.rffe_ics.map(ic => {
          return { ...ic, mfgIdActual: lecturaRffe };
        });
        return { ...prev, rffe_ics: nuevosIcs };
      });
    }, 1000);
    return () => clearTimeout(timeout);
  }, [lecturaRffe]);

  useEffect(() => { const handleKeyDown = (e) => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return; if ((e.code === 'Space' || e.key === 'Enter') && libreriaVisible) { e.preventDefault(); avanzarPinMagico(); } }; window.addEventListener('keydown', handleKeyDown); return () => window.removeEventListener('keydown', handleKeyDown); }, [libreriaVisible]);

  // VOZ
  const [vozActiva, setVozActiva] = useState(false); const recognitionRef = useRef(null); const vozActivaRef = useRef(vozActiva); useEffect(() => { vozActivaRef.current = vozActiva; }, [vozActiva]);
  const toggleVoz = () => {
    if (typeof window === 'undefined') return; const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SpeechRecognition) { alert("Navegador no soporta voz."); return; }
    if (vozActiva) { if (recognitionRef.current) { recognitionRef.current.onend = null; recognitionRef.current.stop(); } setVozActiva(false); }
    else {
      const recognition = new SpeechRecognition(); recognition.continuous = true; recognition.lang = 'es-PE'; recognition.interimResults = false;
      recognition.onresult = (event) => { const transcript = event.results[event.resultIndex][0].transcript.toLowerCase().trim(); if (transcript.includes('ok') || transcript.includes('okay') || transcript.includes('siguiente') || transcript.includes('listo') || transcript.includes('ya')) { avanzarPinMagico(); } };
      recognition.onend = () => { if (vozActivaRef.current) try { recognition.start() } catch (e) { } }; recognition.start(); recognitionRef.current = recognition; setVozActiva(true);
    }
  };

  // PWA INSTALL
  const [deferredPrompt, setDeferredPrompt] = useState(null); const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  useEffect(() => {
    const handleBip = (e) => { e.preventDefault(); setDeferredPrompt(e); setShowInstallPrompt(true); };
    window.addEventListener('beforeinstallprompt', handleBip);
    return () => window.removeEventListener('beforeinstallprompt', handleBip);
  }, []);
  const handleInstallClick = () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(() => { setDeferredPrompt(null); setShowInstallPrompt(false); });
    }
  };

  // LIBRERÍA CRUD
  const cargarLibreriaDB = async () => {
    try {
      const qs = await getDocs(collection(db, "hardware_db"));
      const arr = [];
      qs.forEach(doc => {
        const raw = doc.data();
        arr.push({ id: doc.id, ...rehidratarImagenesModelo(raw) });
      });
      setModelosLibreria(arr);
      // Sincronizar modelo actualmente activo si existe en memoria
      setModeloActivo(prev => {
        if (!prev || !prev.id) return prev;
        const actualizado = arr.find(m => m.id === prev.id);
        if (!actualizado) return prev;
        return {
          ...prev,
          ...actualizado,
          fpcBateria: actualizado.fpcBateria || prev.fpcBateria
        };
      });
    } catch (error) {
      console.error("Error al cargar la librería de modelos:", error);
    }
  };

  const sanitizarObjetoParaFirestore = (obj) => {
    if (obj === null || obj === undefined) return null;
    if (Array.isArray(obj)) {
      return obj.map(item => sanitizarObjetoParaFirestore(item));
    }
    if (typeof obj === 'object') {
      const nuevoObj = {};
      for (const key in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
          const val = obj[key];
          if (val !== undefined) {
            nuevoObj[key] = sanitizarObjetoParaFirestore(val);
          }
        }
      }
      return nuevoObj;
    }
    return obj;
  };

  const crearNuevoModeloDB = async (e) => {
    e.preventDefault();
    if (!formNuevoModelo.marca || !formNuevoModelo.nombre) return;
    const idUnico = `${formNuevoModelo.marca}_${formNuevoModelo.nombre}`.toLowerCase().replace(/\s+/g, '_');
    const nuevoObj = {
      marca: formNuevoModelo.marca,
      nombre: formNuevoModelo.nombre,
      fpcs: [],
      ics: [],
      rffe_ics: [],
      docktestDiodo: { vbus: '---', dp: '---', dm: '---', cc1: '---', cc2: '---' },
      docktestUa: { vbus: '---', dp: '---', dm: '---', cc1: '---', cc2: '---' },
      docktestVoltio: { vbus: '---', dp: '---', dm: '---', cc1: '---', cc2: '---' },
      docktestOhmio: { vbus: '---', dp: '---', dm: '---', cc1: '---', cc2: '---' },
      docktestAmperio: { vbus: '---', dp: '---', dm: '---', cc1: '---', cc2: '---' }
    };
    nuevoObj.fpcBateria = inicializarFpcBateria(nuevoObj);
    try {
      await setDoc(doc(db, "hardware_db", idUnico), sanitizarObjetoParaFirestore(nuevoObj));
      setFormNuevoModelo({ marca: '', nombre: '' });
      setModalNuevoDispositivoAbierto(false);
      setBusquedaHardwareDb('');
      await cargarLibreriaDB();
      setMarcaDbSeleccionada(nuevoObj.marca);
      setModeloActivo({ ...nuevoObj, id: idUnico });
      setNivelDb('mediciones');
    } catch (error) {
      console.error("Error al crear modelo:", error);
      alert("❌ Error al añadir modelo: " + error.message);
    }
  };

  const limpiarValoresActualesDeModelo = (mod) => {
    if (!mod) return mod;
    try {
      const copia = JSON.parse(JSON.stringify(mod));
      const limpiarPadsBoardview = (listaComps) => {
        if (!Array.isArray(listaComps)) return listaComps;
        return listaComps.map(comp => {
          if (!comp || !Array.isArray(comp.pads)) return comp;
          return {
            ...comp,
            pads: comp.pads.map(p => {
              if (!p) return p;
              const esGnd = p.tipo === 'GND' || (typeof p.netName === 'string' && p.netName.trim().toUpperCase() === 'GND');
              return {
                ...p,
                valorActualDiodo: esGnd ? '0.000' : '---',
                valorActualVoltio: esGnd ? '0.000' : '---',
                valorActualUa: esGnd ? '0' : '---',
                valorActualOhmio: esGnd ? '0' : '---',
                ...(p.valorActualAmperio !== undefined ? { valorActualAmperio: esGnd ? '0' : '---' } : {})
              };
            })
          };
        });
      };

      if (copia.fpcs) {
        copia.fpcs = copia.fpcs.map(f => ({
          ...f,
          pines: (f.pines || []).map(p => ({
            ...p,
            valorActual: '---',
            valorActualDiodo: '---',
            valorActualUa: '---',
            valorActualVoltio: '---',
            valorActualOhmio: '---',
            valorActualAmperio: '---'
          }))
        }));
      }

      if (copia.fpcBateria && Array.isArray(copia.fpcBateria.pines)) {
        copia.fpcBateria = {
          ...copia.fpcBateria,
          pines: copia.fpcBateria.pines.map(p => ({
            ...p,
            valorActual: '---',
            valorActualDiodo: '---',
            valorActualUa: '---',
            valorActualVoltio: '---',
            valorActualOhmio: '---',
            valorActualAmperio: '---'
          }))
        };
      }

      if (Array.isArray(copia.boardviewComponentes)) {
        copia.boardviewComponentes = limpiarPadsBoardview(copia.boardviewComponentes);
      }

      if (copia.boardviewSectores && typeof copia.boardviewSectores === 'object') {
        const sectoresLimpios = {};
        for (const [k, sec] of Object.entries(copia.boardviewSectores)) {
          if (sec && typeof sec === 'object') {
            sectoresLimpios[k] = {
              ...sec,
              componentes: limpiarPadsBoardview(sec.componentes)
            };
          } else {
            sectoresLimpios[k] = sec;
          }
        }
        copia.boardviewSectores = sectoresLimpios;
      }

      return copia;
    } catch (e) {
      return mod;
    }
  };

  const guardarModeloActualDB = async (modeloOverride = null, silencio = false) => {
    const rawModelo = modeloOverride || modeloActivo;
    if (!rawModelo || !rawModelo.id) return false;
    const targetModelo = limpiarValoresActualesDeModelo(rawModelo);

    try {
      // 1. Migración Lazy transparente: Si el modelo contiene imágenes base64 heredadas, las migra a Storage
      const modeloMigrado = await sanitizarYMigrarModeloAStorage(targetModelo);

      // 2. Sanitizado estándar para Firestore (remover campos undefined, etc.)
      const modeloSanitizado = sanitizarObjetoParaFirestore(modeloMigrado);

      // 3. Verificación de tamaño seguro (límite Firestore 1MB)
      try {
        const tamanoBytes = new Blob([JSON.stringify(modeloSanitizado)]).size;
        if (tamanoBytes > 950_000) {
          console.warn(`⚠️ Advertencia: Documento ${targetModelo.id} pesa ${(tamanoBytes / 1024).toFixed(1)} KB (cerca del límite de 1MB de Firestore).`);
        }
      } catch (eSize) {}

      await setDoc(doc(db, "hardware_db", targetModelo.id), modeloSanitizado);

      // Rehidratar para estado en memoria y actualizar caché local sin re-descargar toda la colección (ahorro de lecturas Firestore)
      const modeloRehidratado = { ...rehidratarImagenesModelo(modeloSanitizado), id: targetModelo.id };
      setModelosLibreria(prev => {
        const existe = prev.some(m => m.id === targetModelo.id);
        return existe
          ? prev.map(m => (m.id === targetModelo.id ? modeloRehidratado : m))
          : [...prev, modeloRehidratado];
      });

      // Sincronizar estado local si se migraron imágenes base64 a Storage
      if (modeloMigrado !== targetModelo) {
        setModeloActivo(prev => (prev && prev.id === targetModelo.id ? { ...prev, ...modeloRehidratado } : prev));
      }

      if (!silencio) {
        alert("¡Placa guardada en la nube de Marshall Cell!");
      }
      setCambiosPendientesDocktest(false);
      return true;
    } catch (error) {
      console.error("Error al guardar la placa en Firestore:", error);
      if (!silencio) {
        alert("❌ Error al guardar en la nube: " + (error.message || error));
      }
      throw error;
    }
  };

  const guardarDocktestAhora = async () => {
    if (!modeloActivo) return;
    setGuardandoDocktest(true);
    try {
      const modeloSanitizado = sanitizarObjetoParaFirestore(modeloActivo);
      await setDoc(doc(db, "hardware_db", modeloActivo.id), modeloSanitizado);
      const modeloRehidratado = { ...rehidratarImagenesModelo(modeloSanitizado), id: modeloActivo.id };
      setModelosLibreria(prev => prev.map(m => (m.id === modeloActivo.id ? modeloRehidratado : m)));
      alert("¡Docktest guardado en la nube de Marshall Cell!");
      setCambiosPendientesDocktest(false);
    } catch (error) {
      console.error("Error al guardar Docktest:", error);
      alert("❌ Error al guardar Docktest en la nube: " + (error.message || error));
    } finally {
      setGuardandoDocktest(false);
    }
  };

  const crearNuevoIcEnModelo = () => {
    if (!formNuevoIc.nombre || formNuevoIc.filas <= 0 || formNuevoIc.columnas <= 0) return;
    const filasCount = parseInt(formNuevoIc.filas);
    const columnasCount = parseInt(formNuevoIc.columnas);
    const pinesArray = [];
    const filasLetras = LETRAS_FILAS.slice(0, filasCount);
    for (let r = 0; r < filasCount; r++) {
      const letra = filasLetras[r];
      for (let c = 1; c <= columnasCount; c++) {
        pinesArray.push({
          id: `${letra}${c}`,
          nombre: `Linea_${letra}${c}`,
          tipo: 'DATA',
          valorSano: '---',
          valorActual: '---'
        });
      }
    }
    const nuevoIc = {
      id: Date.now().toString(),
      nombre: formNuevoIc.nombre.replace(/ /g, '_'),
      filas: filasCount,
      columnas: columnasCount,
      esquinaGuia: formNuevoIc.esquinaGuia || 'top-left',
      pines: pinesArray
    };
    const modActualizado = { ...modeloActivo, ics: [...(modeloActivo.ics || []), nuevoIc] };
    setModeloActivo(modActualizado);
    setIcActivo(nuevoIc);
    setFormNuevoIc({ nombre: '', filas: 5, columnas: 5, esquinaGuia: 'top-left' });
    setPadActivoIc('A1');
  };

  const eliminarIcActivo = () => {
    if (!icActivo || !window.confirm(`¿Seguro de eliminar el IC ${icActivo.nombre}?`)) return;
    const modActualizado = { ...modeloActivo, ics: (modeloActivo.ics || []).filter(i => i.id !== icActivo.id) };
    setModeloActivo(modActualizado);
    setIcActivo(null);
    setPadActivoIc('A1');
  };

  const cambiarEsquinaGuiaIc = (nuevaEsquina) => {
    if (!icActivo) return;
    const icMod = { ...icActivo, esquinaGuia: nuevaEsquina };
    setIcActivo(icMod);
    setModeloActivo(prev => ({ ...prev, ics: (prev.ics || []).map(i => i.id === icMod.id ? icMod : i) }));
  };


  const crearNuevoFpcEnModelo = () => { if (!formNuevoFpc.nombre || formNuevoFpc.pines <= 0) return; const pinesArray = Array.from({ length: parseInt(formNuevoFpc.pines) }, (_, i) => ({ id: i + 1, nombre: `Pin_${i + 1}`, valorSano: '---', valorActual: '---', tipo: 'PIN' })); const nuevoFpc = { id: Date.now().toString(), nombre: formNuevoFpc.nombre.replace(/ /g, '_'), pines: pinesArray, imgPlaca: '', imgEsquema: '' }; const modActualizado = { ...modeloActivo, fpcs: [...(modeloActivo.fpcs || []), nuevoFpc] }; setModeloActivo(modActualizado); setFpcActivo(nuevoFpc); setFormNuevoFpc({ nombre: '', pines: 40 }); setPinActivoFpc(1); };

  const eliminarFpcActivo = () => { if (!fpcActivo || !window.confirm(`¿Seguro de eliminar el FPC ${fpcActivo.nombre}?`)) return; const modActualizado = { ...modeloActivo, fpcs: (modeloActivo.fpcs || []).filter(f => f.id !== fpcActivo.id) }; setModeloActivo(modActualizado); setFpcActivo(null); setPinActivoFpc(1); };
  const editarPinesFpcActivo = () => { if (!fpcActivo) return; const newCount = window.prompt("Ingresa el nuevo número total de pines:", fpcActivo.pines.length); if (!newCount || isNaN(newCount) || parseInt(newCount) <= 0) return; const count = parseInt(newCount); let nuevosPines = [...fpcActivo.pines]; if (count > nuevosPines.length) { for (let i = nuevosPines.length + 1; i <= count; i++) { nuevosPines.push({ id: i, nombre: `Pin_${i}`, valorSano: '---', valorActual: '---', tipo: 'PIN' }); } } else if (count < nuevosPines.length) { if (!window.confirm(`Se eliminarán ${nuevosPines.length - count} pines del final. ¿Continuar?`)) return; nuevosPines = nuevosPines.slice(0, count); } const fpcMod = { ...fpcActivo, pines: nuevosPines }; setFpcActivo(fpcMod); setModeloActivo(prev => ({ ...prev, fpcs: (prev.fpcs || []).map(f => f.id === fpcMod.id ? fpcMod : f) })); if (pinActivoFpc > count) setPinActivoFpc(1); };

  const editarUbicacionFpc = (tipo) => {
    if (!fpcActivo) return;
    const actual = tipo === 'placa' ? fpcActivo.imgPlaca : fpcActivo.imgEsquema;
    const nuevaUrl = window.prompt(`Ingresa el enlace de la imagen (${tipo}):`, actual || "");
    if (nuevaUrl !== null) {
      const fpcMod = { ...fpcActivo, [tipo === 'placa' ? 'imgPlaca' : 'imgEsquema']: nuevaUrl };
      setFpcActivo(fpcMod);
      setModeloActivo(prev => ({ ...prev, fpcs: (prev.fpcs || []).map(f => f.id === fpcMod.id ? fpcMod : f) }));
    }
  };

  const editarUbicacionIc = (tipo) => {
    if (!icActivo) return;
    const actual = tipo === 'placa' ? icActivo.imgPlaca : icActivo.imgEsquema;
    const nuevaUrl = window.prompt(`Ingresa el enlace de la imagen (${tipo}):`, actual || "");
    if (nuevaUrl !== null) {
      const icMod = { ...icActivo, [tipo === 'placa' ? 'imgPlaca' : 'imgEsquema']: nuevaUrl };
      setIcActivo(icMod);
      setModeloActivo(prev => ({ ...prev, ics: (prev.ics || []).map(i => i.id === icMod.id ? icMod : i) }));
    }
  };

  const esIPhoneModelo = (mod) => {
    const marca = (mod.marca || '').toLowerCase();
    const nombre = (mod.nombre || '').toLowerCase();
    return marca.includes('iphone') || nombre.includes('iphone');
  };

  const inicializarFpcBateria = (modelo) => {
    const esIPhone = esIPhoneModelo(modelo);
    const estiloLayout = modelo?.fpcBateria?.estiloLayout || 'hibrido';
    const numPines = esIPhone ? 6 : 10;
    const presetBase = esIPhone
      ? PRESETS_BATERIA.find(p => p.id === 'iphone_clasico')
      : PRESETS_BATERIA.find(p => p.id === 'android_hibrido_10p');

    const pines = presetBase
      ? presetBase.pines.map(p => ({
          id: p.id,
          nombre: p.nombre,
          tipo: p.tipo,
          colorCustom: p.colorCustom,
          grosor: p.grosor || (p.id <= 2 ? 'grueso' : 'delgado'),
          valorSanoDiodo: '---',
          valorSanoUa: '---',
          valorSanoOhmio: '---',
          valorActualDiodo: '---',
          valorActualUa: '---',
          valorActualOhmio: '---',
          valorSano: '---',
          valorActual: '---'
        }))
      : Array.from({ length: numPines }, (_, i) => ({
          id: i + 1,
          nombre: i === 0 ? 'VBAT' : i === 1 ? 'GND' : '',
          tipo: i === 0 ? 'VBAT' : i === 1 ? 'GND' : 'DATA',
          grosor: i < 2 ? 'grueso' : 'delgado',
          valorSanoDiodo: '---',
          valorSanoUa: '---',
          valorSanoOhmio: '---',
          valorActualDiodo: '---',
          valorActualUa: '---',
          valorActualOhmio: '---',
          valorSano: '---',
          valorActual: '---'
        }));

    return {
      id: 'bateria',
      nombre: 'FPC Batería',
      estiloLayout,
      pines,
      imgPlaca: '',
      imgEsquema: '',
      esIPhone
    };
  };

  const editarUbicacionFpcBateria = (tipo) => {
    if (!modeloActivo || !modeloActivo.fpcBateria) return;
    const bat = modeloActivo.fpcBateria;
    const actual = tipo === 'placa' ? bat.imgPlaca : bat.imgEsquema;
    const nuevaUrl = window.prompt(`Ingresa el enlace de la imagen (${tipo}):`, actual || "");
    if (nuevaUrl !== null) {
      const bateriaMod = { ...bat, [tipo === 'placa' ? 'imgPlaca' : 'imgEsquema']: nuevaUrl };
      setModeloActivo(prev => ({ ...prev, fpcBateria: bateriaMod }));
      setCambiosPendientesFpcBateria(true);
    }
  };

  // AUTO-SAVE HÍBRIDO (localStorage + Firebase) - AHORA DESPUÉS DE guardarModeloActualDB
  // En modo diagnóstico la placa de referencia está blindada (Golden Lock) y no se marca como borrador sucio
  const {
    cambiosPendientes: cambiosPendientesFpc,
    guardando: guardandoFpc,
    ultimaSincronizacion: ultimaSincFpc,
    sincronizarAhora: sincronizarFpcAhora,
    descartarCambios: descartarCambiosFpc
  } = useAutoSave(
    (fpcActivo && modoFpc === 'crear') ? `fpc_borrador_${modeloActivo?.id}_${fpcActivo.id}` : null,
    modoFpc === 'crear' ? fpcActivo : null,
    guardarModeloActualDB
  );

  const {
    cambiosPendientes: cambiosPendientesIc,
    guardando: guardandoIc,
    ultimaSincronizacion: ultimaSincIc,
    sincronizarAhora: sincronizarIcAhora,
    descartarCambios: descartarCambiosIc
  } = useAutoSave(
    icActivo ? `ic_borrador_${modeloActivo?.id}_${icActivo.id}` : null,
    icActivo,
    guardarModeloActualDB
  );

  const {
    cambiosPendientes: cambiosPendientesFpcBateria,
    guardando: guardandoFpcBateria,
    ultimaSincronizacion: ultimaSincFpcBateria,
    sincronizarAhora: sincronizarFpcBateriaAhora,
    descartarCambios: descartarCambiosFpcBateria
  } = useAutoSave(
    modeloActivo ? `fpc_bateria_borrador_${modeloActivo.id}` : null,
    modeloActivo?.fpcBateria || null,
    guardarModeloActualDB
  );

  const [guardandoBoardview, setGuardandoBoardview] = useState(false);

  const guardarBoardviewDB = async (payload) => {
    if (!modeloActivo) return;
    setGuardandoBoardview(true);

    let nuevosComp = [];
    let nuevaPlacaCaraA = '';
    let nuevaPlacaCaraB = '';
    let nuevoEsquema = '';
    let nuevoSector = 'Placa Completa';

    let nuevosSectores = (payload && typeof payload === 'object' && payload.sectores !== undefined)
      ? payload.sectores
      : (modeloActivo.boardviewSectores || null);

    if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
      nuevosComp = payload.componentes !== undefined ? payload.componentes : (modeloActivo.boardviewComponentes || []);
      nuevaPlacaCaraA = payload.imagenPlacaCaraA !== undefined ? payload.imagenPlacaCaraA : (modeloActivo.boardviewImagenPlacaCaraA || modeloActivo.boardviewImagenPlaca || '');
      nuevaPlacaCaraB = payload.imagenPlacaCaraB !== undefined ? payload.imagenPlacaCaraB : (modeloActivo.boardviewImagenPlacaCaraB || '');
      nuevoEsquema = payload.imagenEsquema !== undefined ? payload.imagenEsquema : (modeloActivo.boardviewImagenEsquema || '');
      nuevoSector = payload.sector !== undefined ? payload.sector : (modeloActivo.boardviewSector || 'Placa Completa');
    } else {
      // Soporte retrocompatible con llamada posicional (nuevosComp, nuevaPlaca, nuevoEsquema)
      nuevosComp = payload !== undefined ? payload : (modeloActivo.boardviewComponentes || []);
      nuevaPlacaCaraA = arguments[1] !== undefined ? arguments[1] : (modeloActivo.boardviewImagenPlacaCaraA || modeloActivo.boardviewImagenPlaca || '');
      nuevaPlacaCaraB = modeloActivo.boardviewImagenPlacaCaraB || '';
      nuevoEsquema = arguments[2] !== undefined ? arguments[2] : (modeloActivo.boardviewImagenEsquema || '');
      nuevoSector = modeloActivo.boardviewSector || 'Placa Completa';
    }

    const modeloActualizado = {
      ...modeloActivo,
      boardviewSectores: nuevosSectores,
      boardviewComponentes: nuevosComp,
      boardviewImagenPlacaCaraA: nuevaPlacaCaraA,
      boardviewImagenPlacaCaraB: nuevaPlacaCaraB,
      boardviewImagenEsquema: nuevoEsquema,
      boardviewSector: nuevoSector
    };

    setModeloActivo(modeloActualizado);

    // Respaldo inmediato en localStorage para evitar pérdida de datos
    try {
      localStorage.setItem('boardview_local_' + modeloActivo.id, JSON.stringify({
        sectores: nuevosSectores,
        componentes: nuevosComp,
        imagenPlacaCaraA: nuevaPlacaCaraA,
        imagenPlacaCaraB: nuevaPlacaCaraB,
        imagenPlaca: nuevaPlacaCaraA,
        imagenEsquema: nuevoEsquema,
        sector: nuevoSector,
        _timestamp: Date.now()
      }));
    } catch (e) {
      console.warn('Error al guardar respaldo local boardview:', e);
    }

    try {
      await guardarModeloActualDB(modeloActualizado, true);
      const compsA = nuevosComp.filter(c => (c.cara || 'A') === 'A').length;
      const compsB = nuevosComp.filter(c => c.cara === 'B').length;
      return { ok: true, sector: nuevoSector, compsA, compsB };
    } catch (err) {
      console.error("Error al guardar Boardview en Firestore:", err);
      return { ok: false, error: err?.message || String(err) };
    } finally {
      setGuardandoBoardview(false);
    }
  };

  const boardviewDataParaAutoSave = useMemo(() => {
    if (!modeloActivo) return null;
    return {
      sectores: modeloActivo.boardviewSectores || null,
      componentes: modeloActivo.boardviewComponentes || [],
      imagenPlacaCaraA: modeloActivo.boardviewImagenPlacaCaraA || modeloActivo.boardviewImagenPlaca || '',
      imagenPlacaCaraB: modeloActivo.boardviewImagenPlacaCaraB || '',
      imagenEsquema: modeloActivo.boardviewImagenEsquema || '',
      sector: modeloActivo.boardviewSector || 'Placa Completa'
    };
  }, [modeloActivo?.id, modeloActivo?.boardviewSectores, modeloActivo?.boardviewComponentes, modeloActivo?.boardviewImagenPlacaCaraA, modeloActivo?.boardviewImagenPlacaCaraB, modeloActivo?.boardviewImagenPlaca, modeloActivo?.boardviewImagenEsquema, modeloActivo?.boardviewSector]);

  const {
    cambiosPendientes: cambiosPendientesBoardview,
    guardando: autoGuardandoBoardview,
    ultimaSincronizacion: ultimaSincBoardview,
    sincronizarAhora: sincronizarBoardviewAhora,
    descartarCambios: descartarCambiosBoardview
  } = useAutoSave(
    modeloActivo ? `boardview_borrador_${modeloActivo.id}` : null,
    boardviewDataParaAutoSave,
    guardarModeloActualDB
  );

  const abrirLibreria = () => {
    setLibreriaVisible(true);
    setBusquedaHardwareDb('');
    if (modelosLibreria.length === 0) {
      cargarLibreriaDB();
    }
    setNivelDb('marcas');
    setMarcaDbSeleccionada(null);
  };

  // DIAGNÓSTICO BÁSICO (Flujos)
  const cargarFallasEnSerie = async () => { try { const qs = await getDocs(collection(db, "pasos")); const fallas = []; qs.forEach((doc) => { if (doc.data().esFallaEnSerie) fallas.push({ id: doc.id, ...doc.data() }); }); setFallasEnSerie(fallas); } catch (e) { } };
  const cargarPaso = async (idPaso, esRetroceso = false) => { setCargando(true); try { const respuesta = await fetch(`/api/diagnostico?paso=${idPaso}`); const datos = await respuesta.json(); setPasoActual((prev) => { if (!esRetroceso && prev) setHistorial(prevHist => [...prevHist, prev.id]); return datos; }); setNotaVisible(false); setImgModalVisible(false); setVideoModalVisible(false); } catch (error) { } setCargando(false); };
  const irAtras = () => { setHistorial(prev => { if (prev.length === 0) return prev; const nuevo = [...prev]; const anterior = nuevo.pop(); cargarPaso(anterior, true); return nuevo; }); };
  const toggleTema = () => setTema(tema === 'light' ? 'dark' : 'light');
  useEffect(() => { cargarPaso('inicio'); cargarFallasEnSerie(); cargarLibreriaDB(); }, []);

  // AUTH Y RBAC EN TIEMPO REAL
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setUsuarioActual(user);
      if (user) {
        setEstaAutenticado(true);
        const docRef = doc(db, 'usuarios', user.uid);
        const unsubDoc = onSnapshot(docRef, async (snap) => {
          const emailUser = (user.email || '').toLowerCase().trim();
          const esAdminMaestro = CORREOS_SUPER_ADMIN.includes(emailUser) || emailUser.includes('marshall') || emailUser.includes('novus');

          if (snap.exists()) {
            const data = snap.data();
            if (esAdminMaestro && (data.rol !== 'super_admin' || data.estado !== 'activo')) {
              try {
                await updateDoc(docRef, { rol: 'super_admin', estado: 'activo' });
                data.rol = 'super_admin';
                data.estado = 'activo';
              } catch (e) {}
            }
            setPerfilUsuario(data);
          } else {
            const nuevoPerfil = {
              uid: user.uid,
              email: user.email || '',
              nombre: user.displayName || (esAdminMaestro ? 'Andrés (Marshall Pro)' : 'Técnico'),
              taller: esAdminMaestro ? 'Laboratorio Marshall Cell' : 'Taller Técnico',
              rol: esAdminMaestro ? 'super_admin' : 'tecnico',
              estado: 'activo',
              fechaRegistro: new Date().toISOString()
            };
            try {
              await setDoc(docRef, nuevoPerfil);
              setPerfilUsuario(nuevoPerfil);
            } catch (e) {
              setPerfilUsuario(nuevoPerfil);
            }
          }
        });
        return () => unsubDoc();
      } else {
        setPerfilUsuario(null);
        setEstaAutenticado(false);
      }
    });
    return () => unsub();
  }, []);

  const recargarPerfilActual = async () => {
    if (!usuarioActual) return;
    try {
      const snap = await getDoc(doc(db, 'usuarios', usuarioActual.uid));
      if (snap.exists()) setPerfilUsuario(snap.data());
    } catch (e) {}
  };

  const iniciarSesion = async (e) => { e.preventDefault(); setErrorLogin(''); try { await signInWithEmailAndPassword(auth, emailAdmin, passAdmin); setEstaAutenticado(true); setVistaAdmin('lista'); cargarTodosLosPasos(); } catch (error) { setErrorLogin('❌ Error.'); } };
  const cerrarSesion = async () => { await signOut(auth); setUsuarioActual(null); setPerfilUsuario(null); setEstaAutenticado(false); setMostrarAdmin(false); };
  const cargarTodosLosPasos = async () => { try { const qs = await getDocs(collection(db, "pasos")); const arr = []; qs.forEach((doc) => arr.push({ id: doc.id, ...doc.data() })); setListaPasos(arr); } catch (e) { } };
  const abrirAdmin = () => { setMostrarAdmin(true); if (estaAutenticado) { setVistaAdmin('lista'); cargarTodosLosPasos(); } else { setVistaAdmin('login'); } };

  const prepararNuevoPaso = () => { setFormId(''); setFormPregunta(''); setFormTabsNota([{ titulo: 'General', contenido: '' }]); setFormEsFinal(false); setFormOpciones([{ texto: '', siguientePaso: '' }]); setFormImgUrl(''); setFormImgTipo('microscopio'); setFormVideoUrl(''); setFormEsFallaSerie(false); setFormTituloSerie(''); setFormDescSerie(''); setMensajeAdmin(''); setVistaAdmin('formulario'); };
  const editarPaso = (paso) => { setFormId(paso.id); setFormPregunta(paso.pregunta || ''); if (paso.tabsNota && paso.tabsNota.length > 0) setFormTabsNota(paso.tabsNota); else setFormTabsNota([{ titulo: 'General', contenido: '' }]); setFormEsFinal(!!paso.esFinal); setFormOpciones(paso.opciones || [{ texto: '', siguientePaso: '' }]); setFormImgUrl(paso.imgUrl || ''); setFormImgTipo(paso.imgTipo || 'microscopio'); setFormVideoUrl(paso.videoUrl || ''); setFormEsFallaSerie(!!paso.esFallaEnSerie); setFormTituloSerie(paso.tituloFallaSerie || ''); setFormDescSerie(paso.descFallaSerie || ''); setMensajeAdmin(''); setVistaAdmin('formulario'); };
  const eliminarPaso = async (id) => { if (id === 'inicio') return; if (window.confirm(`¿Eliminar "${id}"?`)) { try { await deleteDoc(doc(db, "pasos", id)); cargarTodosLosPasos(); cargarFallasEnSerie(); } catch (error) { alert("Error"); } } };
  const handleAgregarOpcion = () => setFormOpciones([...formOpciones, { texto: '', siguientePaso: '' }]); const handleQuitarOpcion = (index) => { const nuevas = [...formOpciones]; nuevas.splice(index, 1); setFormOpciones(nuevas); }; const handleCambioOpcion = (index, campo, valor) => { const nuevas = [...formOpciones]; nuevas[index][campo] = valor; setFormOpciones(nuevas); };
  const guardarPasoFirebase = async () => { if (!formId || !formPregunta) { setMensajeAdmin('⚠️ ID y pregunta obligatorios.'); return; } setMensajeAdmin('Guardando...'); try { const datosAGuardar = { pregunta: formPregunta, esFinal: formEsFinal, opciones: formEsFinal ? [] : formOpciones, imgUrl: formImgUrl, imgTipo: formImgTipo, videoUrl: formVideoUrl, tabsNota: formTabsNota.filter(t => t.titulo.trim() !== '' && t.contenido.trim() !== ''), esFallaEnSerie: formEsFallaSerie, tituloFallaSerie: formEsFallaSerie ? formTituloSerie : null, descFallaSerie: formEsFallaSerie ? formDescSerie : null }; await setDoc(doc(db, "pasos", formId), datosAGuardar); setMensajeAdmin('✅ ¡Guardado!'); cargarFallasEnSerie(); setTimeout(() => { setVistaAdmin('lista'); cargarTodosLosPasos(); }, 1000); } catch (e) { setMensajeAdmin('❌ Error: ' + e.message); } };

  // HISTORIAL Y BITÁCORA
  const cargarHistorialCasos = async () => { try { const qs = await getDocs(collection(db, "historial_reparaciones")); const arr = []; qs.forEach((doc) => arr.push({ id: doc.id, ...doc.data() })); arr.sort((a, b) => new Date(b.fecha) - new Date(a.fecha)); setCasosGuardados(arr); } catch (e) { } };
  const abrirHistorial = () => { setHistorialCasosVisible(true); cargarHistorialCasos(); };
  const prepararNuevoCaso = () => { setFormCaso({ marca: '', modelo: '', tecnico: 'Marshall Cell', sintomas: '', protocolo: '', solucionEmpleada: '', imgUrl: '', estadoReparacion: 'Pendiente', hardware: { cpu: '', memoria: '', pmic: '' }, consumoUsb: { voltaje: '', corriente: '', comportamiento: '', conBateria: '', sinBateria: '' }, consumoFuente: { inicial: '', postPower: '', comportamiento: '' }, lineasAfectadas: [] }); setCasoEditando(null); setMensajeCaso(''); setBitacoraVisible(true); };
  const guardarBitacora = async (e) => { e.preventDefault(); setMensajeCaso('Guardando...'); try { if (casoEditando) { await updateDoc(doc(db, "historial_reparaciones", casoEditando), { ...formCaso }); } else { await addDoc(collection(db, "historial_reparaciones"), { ...formCaso, fecha: new Date().toISOString() }); } setMensajeCaso('✅ ¡Registrado!'); setTimeout(() => { setBitacoraVisible(false); cargarHistorialCasos(); }, 1000); } catch (e) { setMensajeCaso('❌ Error.'); } };
  const eliminarCaso = async (id) => { if (window.confirm('¿Seguro de eliminar este caso?')) { try { await deleteDoc(doc(db, "historial_reparaciones", id)); cargarHistorialCasos(); } catch (error) { } } };
  const abrirReporte = (caso) => { setCasoReporte(caso); setReporteVisible(true); setHistorialCasosVisible(false); };
  const imprimirReporte = async () => { if (!casoReporte) return; try { const { pdf } = await import('@react-pdf/renderer'); const ReportePDF = (await import('../components/pdfx/ReportePDF')).default; const blob = await pdf(<ReportePDF caso={casoReporte} />).toBlob(); window.open(URL.createObjectURL(blob), '_blank'); } catch (error) { alert("Error generando PDF."); } };
  const enviarWhatsApp = () => {
    if (!casoReporte) return;
    const solucion = casoReporte.solucionEmpleada ? `\n\n✅ *SOLUCIÓN:* ${casoReporte.solucionEmpleada}` : '';
    const texto = `📱 *MARSHALL CELL - REPORTE TÉCNICO*\n\n*Equipo:* ${casoReporte.marca} ${casoReporte.modelo}\n*ID:* #${casoReporte.id.substring(0, 6).toUpperCase()}\n*Fecha:* ${new Date(casoReporte.fecha).toLocaleDateString()}\n\n⚠️ *Síntoma:* ${casoReporte.sintomas}\n\n🛠️ *Diagnóstico:* ${casoReporte.protocolo || 'Pendiente.'}${solucion}\n\n👨‍🔧 *Técnico:* ${casoReporte.tecnico || 'Marshall'}\n📍 *Laboratorio:* Oropesa, Cusco`;
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank');
  };
  const reporteRef = useRef(null);
  const exportarComoImagen = async () => {
    if (!reporteRef.current) return;
    try {
      const dataUrl = await toPng(reporteRef.current, {
        backgroundColor: '#111827',
        pixelRatio: 3,
        style: {
          borderRadius: '0',
          margin: '0',
          padding: '20px'
        }
      });
      const link = document.createElement('a');
      link.download = `reporte_${casoReporte?.marca || 'marshall'}_${casoReporte?.modelo || 'cell'}.png`;
      link.href = dataUrl;
      link.click();
    } catch (error) {
      alert("Error exportando imagen.");
    }
  };

  if (!pasoActual) return <div style={{ height: '100vh', backgroundColor: '#111827', display: 'flex', justifyContent: 'center', alignItems: 'center' }}><h2 style={{ color: '#0ff' }}>Iniciando Marshall Cell...</h2></div>;
  const t = estilos[tema]; const tieneTips = pasoActual.tabsNota && pasoActual.tabsNota.length > 0;

  // Componente renderizador de botones de imagen para FPC
  const BotonesImagenFPC = ({ compacto = false }) => {
    if (!fpcActivo) return null;
    return (
      <div style={{ display: 'flex', gap: '5px' }}>
        {fpcActivo.imgPlaca ? (
          <button onClick={() => { setTipoImagenViendo('placa'); setImagenFpcVisible(true); }}
            style={{ padding: compacto ? '4px 8px' : '6px 10px', borderRadius: '6px', border: 'none', background: '#3b82f6', color: 'white', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: compacto ? '0.65rem' : '0.75rem' }}>
            <ImageIcon size={compacto ? 12 : 14} /> {compacto ? '' : 'Placa'}
          </button>
        ) : (
          <button onClick={() => editarUbicacionFpc('placa')}
            style={{ padding: compacto ? '4px 8px' : '6px 10px', borderRadius: '6px', border: '1px dashed #4b5563', background: 'transparent', color: '#9ca3af', fontWeight: 'bold', cursor: 'pointer', fontSize: compacto ? '0.6rem' : '0.7rem' }}>
            + Placa
          </button>
        )}
        {fpcActivo.imgEsquema ? (
          <button onClick={() => { setTipoImagenViendo('esquema'); setImagenFpcVisible(true); }}
            style={{ padding: compacto ? '4px 8px' : '6px 10px', borderRadius: '6px', border: 'none', background: '#8b5cf6', color: 'white', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: compacto ? '0.65rem' : '0.75rem' }}>
            <Map size={compacto ? 12 : 14} /> {compacto ? '' : 'Esquema'}
          </button>
        ) : (
          <button onClick={() => editarUbicacionFpc('esquema')}
            style={{ padding: compacto ? '4px 8px' : '6px 10px', borderRadius: '6px', border: '1px dashed #4b5563', background: 'transparent', color: '#9ca3af', fontWeight: 'bold', cursor: 'pointer', fontSize: compacto ? '0.6rem' : '0.7rem' }}>
            + Esquema
          </button>
        )}
      </div>
    );
  };

  const BotonesImagenIC = ({ compacto = false }) => {
    if (!icActivo) return null;
    return (
      <div style={{ display: 'flex', gap: '5px' }}>
        {icActivo.imgPlaca ? (
          <button onClick={() => { setTipoImagenViendo('placa_ic'); setImagenFpcVisible(true); }}
            style={{ padding: compacto ? '4px 8px' : '6px 10px', borderRadius: '6px', border: 'none', background: '#3b82f6', color: 'white', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: compacto ? '0.65rem' : '0.75rem' }}>
            <ImageIcon size={compacto ? 12 : 14} /> {compacto ? '' : 'Placa'}
          </button>
        ) : (
          <button onClick={() => editarUbicacionIc('placa')}
            style={{ padding: compacto ? '4px 8px' : '6px 10px', borderRadius: '6px', border: '1px dashed #4b5563', background: 'transparent', color: '#9ca3af', fontWeight: 'bold', cursor: 'pointer', fontSize: compacto ? '0.6rem' : '0.7rem' }}>
            + Placa
          </button>
        )}
        {icActivo.imgEsquema ? (
          <button onClick={() => { setTipoImagenViendo('esquema_ic'); setImagenFpcVisible(true); }}
            style={{ padding: compacto ? '4px 8px' : '6px 10px', borderRadius: '6px', border: 'none', background: '#8b5cf6', color: 'white', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: compacto ? '0.65rem' : '0.75rem' }}>
            <Map size={compacto ? 12 : 14} /> {compacto ? '' : 'Datasheet'}
          </button>
        ) : (
          <button onClick={() => editarUbicacionIc('esquema')}
            style={{ padding: compacto ? '4px 8px' : '6px 10px', borderRadius: '6px', border: '1px dashed #4b5563', background: 'transparent', color: '#9ca3af', fontWeight: 'bold', cursor: 'pointer', fontSize: compacto ? '0.6rem' : '0.7rem' }}>
            + Datasheet
          </button>
        )}
      </div>
    );
  };

  const BotonesImagenFpcBateria = ({ compacto = false }) => {
    if (!modeloActivo || !modeloActivo.fpcBateria) return null;
    const bat = modeloActivo.fpcBateria;
    return (
      <div style={{ display: 'flex', gap: '5px' }}>
        {bat.imgPlaca ? (
          <button onClick={() => { setTipoImagenViendo('placa_bateria'); setImagenFpcVisible(true); }}
            style={{ padding: compacto ? '4px 8px' : '6px 10px', borderRadius: '6px', border: 'none', background: '#3b82f6', color: 'white', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: compacto ? '0.65rem' : '0.75rem' }}>
            <ImageIcon size={compacto ? 12 : 14} /> {compacto ? '' : 'Placa'}
          </button>
        ) : (
          <button onClick={() => editarUbicacionFpcBateria('placa')}
            style={{ padding: compacto ? '4px 8px' : '6px 10px', borderRadius: '6px', border: '1px dashed #4b5563', background: 'transparent', color: '#9ca3af', fontWeight: 'bold', cursor: 'pointer', fontSize: compacto ? '0.6rem' : '0.7rem' }}>
            + Placa
          </button>
        )}
        {bat.imgEsquema ? (
          <button onClick={() => { setTipoImagenViendo('esquema_bateria'); setImagenFpcVisible(true); }}
            style={{ padding: compacto ? '4px 8px' : '6px 10px', borderRadius: '6px', border: 'none', background: '#8b5cf6', color: 'white', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: compacto ? '0.65rem' : '0.75rem' }}>
            <Map size={compacto ? 12 : 14} /> {compacto ? '' : 'Esquema'}
          </button>
        ) : (
          <button onClick={() => editarUbicacionFpcBateria('esquema')}
            style={{ padding: compacto ? '4px 8px' : '6px 10px', borderRadius: '6px', border: '1px dashed #4b5563', background: 'transparent', color: '#9ca3af', fontWeight: 'bold', cursor: 'pointer', fontSize: compacto ? '0.6rem' : '0.7rem' }}>
            + Esquema
          </button>
        )}
      </div>
    );
  };

  // SI SE ESPECIFICA PARÁMETRO OBS (?obs=hud, ?obs=dual, ?obs=multimetro, ?obs=mcmeter):
  // RENDERIZADO AISLADO PARA FUENTE NAVEGADOR DE OBS STUDIO CON FONDO 100% TRANSPARENTE
  if (obsParam) {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: 'transparent',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0',
          margin: '0',
          boxSizing: 'border-box',
          overflow: 'hidden'
        }}
      >
        <style>{`
          html, body {
            background-color: transparent !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: hidden !important;
          }
        `}</style>
        {(obsParam === 'hud' || obsParam === 'dual') && (
          <div style={{ maxWidth: '720px', width: '100%' }}>
            <MarshallSuiteDualHUD
              lecturaUsb={obsLecturaUsb}
              enviarCmdDmmFn={(cmd) => enviarComandoDMM(dispositivoUsb, cmd)}
              usbConectado={obsUsbConectado}
              conectarMultimetroFn={conectarMultimetroUSB}
              desconectarMultimetroFn={desconectarMultimetroUSB}
              escalaActiva={obsEscala}
              setEscalaFn={setObsEscala}
              autoHoldActivo={obsAutoHold}
              toggleAutoHoldFn={() => setObsAutoHold(!obsAutoHold)}
              maxVal={obsMaxDmm}
              minVal={obsMinDmm}
              resetMaxMinFn={() => { setObsMaxDmm(null); setObsMinDmm(null); }}
              mcMeter={{
                ...mcMeter,
                ...(obsMcMeterData.conectado ? obsMcMeterData : {})
              }}
              isPopout={true}
              colorFondo="transparent"
            />
          </div>
        )}
        {(obsParam === 'multimetro' || obsParam === 'dmm') && (
          <div style={{ maxWidth: '420px', width: '100%' }}>
            <MultimetroMiniHUD
              valor={obsLecturaUsb.valor}
              unidad={obsLecturaUsb.unidad}
              prefijo={obsLecturaUsb.prefijo}
              modoKey={obsLecturaUsb.modoKey}
              enviarCmdDmmFn={(cmd) => enviarComandoDMM(dispositivoUsb, cmd)}
              conectado={obsUsbConectado}
              conectarFn={conectarMultimetroUSB}
              desconectarFn={desconectarMultimetroUSB}
              escalaActiva={obsEscala}
              setEscalaFn={setObsEscala}
              autoHoldActivo={obsAutoHold}
              toggleAutoHoldFn={() => setObsAutoHold(!obsAutoHold)}
              maxVal={obsMaxDmm}
              minVal={obsMinDmm}
              resetMaxMinFn={() => { setObsMaxDmm(null); setObsMinDmm(null); }}
              isPopout={true}
              colorFondo="transparent"
            />
          </div>
        )}
        {(obsParam === 'mcmeter' || obsParam === 'km003c') && (
          <div style={{ maxWidth: '380px', width: '100%' }}>
            <MCMeterMiniHUD
              mcMeter={{
                ...mcMeter,
                ...(obsMcMeterData.conectado ? obsMcMeterData : {})
              }}
              isPopout={true}
              colorFondoObs="transparent"
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ ...estilos.contenedor, ...t.fondoPrincipal }}>
      <style>{`
        .modal-lib { flex-direction: column; } .fpc-tools { display: flex; gap: 10px; margin-bottom: 15px; justify-content: flex-end; }
        ::-webkit-scrollbar { height: 8px; width: 8px; } ::-webkit-scrollbar-track { background: rgba(255,255,255,0.05); border-radius: 4px; } ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.2); border-radius: 4px; } ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.4); }
        @media (max-width: 850px) { .modal-lib { flex-direction: column !important; border-radius: 0 !important; width: 100vw !important; height: 100vh !important; } .fpc-tools { flex-wrap: wrap; justify-content: center !important; } .hide-on-mobile { display: none !important; } .hud-valor-text { font-size: 3rem !important; } .grid-dock { grid-template-columns: repeat(3, 1fr) !important; } }
      `}</style>

      <header className="no-print" style={{ ...estilos.header, ...t.bordeFantasmaBottom }}>
        <div style={estilos.headerInner}>
          <h1 style={{ ...estilos.logoTexto, ...t.textoPrincipal }} className="hide-on-mobile">MARSHALL CELL</h1>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center', width: '100%' }}>
            {showInstallPrompt && (
              <button onClick={handleInstallClick} style={{ ...estilos.btnHeader, backgroundColor: '#f97316', color: 'white', border: 'none', boxShadow: '0 0 10px rgba(249, 115, 22, 0.4)' }}><Smartphone size={16} /> <span style={{ fontSize: '0.7rem', fontWeight: 'bold' }} className="hide-on-mobile">INSTALAR APP</span></button>
            )}
            {!mostrarAdmin && !libreriaVisible && (
              <div onClick={usbConectado ? desconectarMultimetroUSB : conectarMultimetroUSB} title="Multímetro UNI-T UT61E+ (Clic para conectar/desconectar)" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 10px', backgroundColor: '#0a0a0a', borderRadius: '10px', border: `2px solid ${usbConectado ? 'rgba(239, 68, 68, 0.4)' : '#374151'}`, cursor: 'pointer' }}>
                <Link size={16} color={usbConectado ? '#ef4444' : '#6b7280'} />
                <span style={{ color: lecturaUsb.valor === 'OL' ? '#ff0000' : (usbConectado ? '#00ffff' : '#6b7280'), fontFamily: 'Consolas, monospace', fontWeight: 'bold', fontSize: '1.2rem' }}>{usbConectado ? lecturaUsb.valor : 'USB'}</span>
              </div>
            )}
            {!mostrarAdmin && !libreriaVisible && (
              <div
                onClick={mcMeter.conectado ? mcMeter.desconectar : mcMeter.conectar}
                title={mcMeter.conectado ? "Marshall MC-Meter Pro (Tester USB Conectado - Clic para desconectar)" : "Conectar Marshall MC-Meter Pro (KM003C USB HID)"}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '4px 10px',
                  backgroundColor: '#0a0a0a',
                  borderRadius: '10px',
                  border: `2px solid ${mcMeter.conectado ? 'rgba(16, 185, 129, 0.5)' : '#374151'}`,
                  cursor: 'pointer',
                  boxShadow: mcMeter.conectado ? '0 0 10px rgba(16, 185, 129, 0.2)' : 'none'
                }}
              >
                <span style={{ color: mcMeter.conectado ? '#10b981' : '#6b7280', fontSize: '12px' }}>●</span>
                <span style={{ color: mcMeter.conectado ? '#ff4444' : '#6b7280', fontFamily: 'Consolas, monospace', fontWeight: 'bold', fontSize: '1.05rem' }}>
                  {mcMeter.conectado ? `${mcMeter.vbus.toFixed(2)}V` : 'MC-METER'}
                </span>
                {mcMeter.conectado && (
                  <span style={{ color: '#facc15', fontFamily: 'Consolas, monospace', fontWeight: 'bold', fontSize: '1.05rem' }}>
                    {`${mcMeter.ibus.toFixed(3)}A`}
                  </span>
                )}
                {mcMeter.conectado && (
                  <span style={{ color: '#fbbf24', fontSize: '0.65rem', backgroundColor: '#172554', padding: '1px 5px', borderRadius: '4px', fontWeight: 'bold' }}>
                    {mcMeter.sps}
                  </span>
                )}
              </div>
            )}
            <button onClick={abrirLibreria} style={{ ...estilos.btnHeader, backgroundColor: '#8b5cf6', color: 'white', border: 'none' }}><Cpu size={16} /> <span style={{ fontSize: '0.7rem', fontWeight: 'bold' }}>LIBRERÍA MODELOS</span></button>
            <button onClick={abrirHistorial} style={{ ...estilos.btnHeader, backgroundColor: t.cristalBgItem.backgroundColor, color: t.textoPrincipal.color, border: t.bordeFantasma.border }}><History size={16} /> <span style={{ fontSize: '0.7rem', fontWeight: 'bold' }}>HISTORIAL</span></button>
            <button onClick={prepararNuevoCaso} style={{ ...estilos.btnHeader, backgroundColor: '#10b981', color: 'white', border: 'none' }}><ClipboardList size={16} /> <span style={{ fontSize: '0.7rem', fontWeight: 'bold' }}>INGRESO</span></button>
            <button 
              onClick={() => {
                if ('caches' in window) {
                  caches.keys().then(names => names.forEach(n => caches.delete(n)));
                }
                window.location.reload(true);
              }} 
              style={{ ...estilos.btnHeader, backgroundColor: '#1e293b', color: '#94a3b8', border: '1px solid #334155' }}
              title="Recargar y sincronizar con el último commit de Vercel (Ctrl+F5)"
            >
              <RefreshCw size={14} /> <span style={{ fontSize: '0.7rem', fontWeight: 'bold' }} className="hide-on-mobile">ACTUALIZAR</span>
            </button>
            {/* Control de Sesión y Rol RBAC */}
            {usuarioActual ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '3px 10px',
                  borderRadius: '16px',
                  backgroundColor: esSuperAdmin ? 'rgba(245, 158, 11, 0.15)' : (esEditor ? 'rgba(139, 92, 246, 0.15)' : 'rgba(6, 182, 212, 0.15)'),
                  border: `1px solid ${esSuperAdmin ? '#f59e0b' : (esEditor ? '#8b5cf6' : '#06b6d4')}`
                }}>
                  <span style={{
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    color: esSuperAdmin ? '#f59e0b' : (esEditor ? '#c084fc' : '#38bdf8')
                  }}>
                    {esSuperAdmin ? '👑 SUPER ADMIN' : (esEditor ? '🛠️ EDITOR' : '⚡ TÉCNICO')}
                  </span>
                  <span style={{ fontSize: '0.72rem', color: '#e2e8f0', fontWeight: 600 }} className="hide-on-mobile">
                    {perfilUsuario?.nombre || usuarioActual.email?.split('@')[0]}
                  </span>
                </div>

                {esSuperAdmin && (
                  <button
                    onClick={() => setModalGestionUsuariosAbierto(true)}
                    style={{ ...estilos.btnHeader, backgroundColor: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24', border: '1px solid rgba(245, 158, 11, 0.4)' }}
                    title="Panel de Gestión de Usuarios y Roles (RBAC)"
                  >
                    <Users size={14} /> <span style={{ fontSize: '0.7rem', fontWeight: 'bold' }} className="hide-on-mobile">USUARIOS</span>
                  </button>
                )}

                <button
                  onClick={cerrarSesion}
                  style={{ ...estilos.btnHeader, backgroundColor: 'transparent', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.3)' }}
                  title="Cerrar Sesión"
                >
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setModalAuthAbierto(true)}
                style={{ ...estilos.btnHeader, backgroundColor: '#0284c7', color: 'white', border: 'none', boxShadow: '0 0 12px rgba(2, 132, 199, 0.4)' }}
                title="Iniciar sesión o registrar cuenta de técnico"
              >
                <Lock size={14} /> <span style={{ fontSize: '0.7rem', fontWeight: 'bold' }}>ACCESO / REGISTRO</span>
              </button>
            )}

            <button onClick={toggleTema} style={{ ...estilos.btnTema, ...t.textoSutil, marginLeft: '5px' }}>{tema === 'light' ? <Moon size={20} /> : <Sun size={20} />}</button>
          </div>
        </div>
      </header>

      <main className="no-print" style={estilos.main}>
        <AnimatePresence>
          {pasoActual.id === 'inicio' && fallasEnSerie.length > 0 && (
            <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} style={{ width: '100%', marginBottom: '30px' }}>
              <h3 style={{ ...t.textoPrincipal, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '8px', margin: '0 0 15px 0' }}><Flame size={20} color="#f97316" /> FALLAS CRÓNICAS (ACCESO RÁPIDO)</h3>
              <div style={{ display: 'flex', gap: '15px', overflowX: 'auto', paddingBottom: '10px', scrollbarWidth: 'thin' }}>
                {fallasEnSerie.map(falla => (
                  <motion.button key={falla.id} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} style={{ minWidth: '220px', padding: '15px', borderRadius: '1rem', border: '1px solid rgba(249, 115, 22, 0.3)', cursor: 'pointer', display: 'flex', flexDirection: 'column', textAlign: 'left', borderLeft: '4px solid #f97316', ...t.cristalBgItem, ...t.bordeFantasma }} onClick={() => cargarPaso(falla.id)}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}><AlertTriangle size={18} color="#ef4444" /><span style={{ fontWeight: 'bold', fontSize: '0.9rem', color: t.textoPrincipal.color }}>{falla.tituloFallaSerie || 'Falla Crónica'}</span></div>
                    <p style={{ fontSize: '0.75rem', margin: 0, lineHeight: '1.3', color: t.textoSutil.color }}>{falla.descFallaSerie || falla.pregunta}</p>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.div key={pasoActual.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} style={{ ...estilos.tarjetaCristal, ...t.cristalBg, ...t.bordeFantasma }}>
            <div style={estilos.seccionTitulo}>
              <span style={{ ...estilos.etiquetaPaso, color: '#0058bc' }}>
                PASO {String(historial.length + 1).padStart(2, '0')}
                {tieneTips && (<button onClick={() => { setNotaVisible(true); setTipTabActiva(0); }} style={{ backgroundColor: '#fef08a', border: '1px solid #eab308', borderRadius: '20px', padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', marginLeft: '10px' }}><Lightbulb size={16} color="#a16207" /> <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#a16207' }}>TIPS ({pasoActual.tabsNota.length})</span></button>)}
                {pasoActual.imgUrl && (<button onClick={() => setImgModalVisible(true)} style={{ background: '#8b5cf6', border: 'none', borderRadius: '20px', padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', marginLeft: '10px' }}><Camera size={16} color="white" /> <span style={{ fontSize: '0.7rem', fontWeight: '800', color: 'white' }}>{pasoActual.imgTipo === 'microscopio' ? 'FOTO' : 'PLANO'}</span></button>)}
                {pasoActual.videoUrl && (<button onClick={() => setVideoModalVisible(true)} style={{ background: '#ef4444', border: 'none', borderRadius: '20px', padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', marginLeft: '10px' }}><Play size={16} color="white" /> <span style={{ fontSize: '0.7rem', fontWeight: '800', color: 'white' }}>VIDEO</span></button>)}
              </span>
              <h2 style={{ ...estilos.tituloPregunta, ...t.textoPrincipal }}>{pasoActual.pregunta}</h2>
            </div>
            {pasoActual.esFinal ? (
              <div style={estilos.estadoFinal}><ShieldCheck size={48} color="#0058bc" /><h3 style={{ ...t.textoPrincipal }}>Diagnóstico Completado</h3><button style={estilos.btnPrimario} onClick={() => { setHistorial([]); cargarPaso('inicio'); }}>Reiniciar</button></div>
            ) : (
              <div style={estilos.gridOpciones}>
                {pasoActual.opciones?.map((op, i) => (
                  <motion.button key={i} whileHover={{ scale: 1.02, backgroundColor: t.hoverBg }} whileTap={{ scale: 0.98 }} style={{ ...estilos.btnOpcion, ...t.bordeFantasma, ...t.cristalBgItem }} onClick={() => cargarPaso(op.siguientePaso)}>
                    <div style={estilos.opcionContenido}><span style={{ ...estilos.tituloOpcion, ...t.textoPrincipal }}>{op.texto}</span></div><ChevronRight size={20} style={{ color: '#0058bc', opacity: 0.5 }} />
                  </motion.button>
                ))}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <nav className="no-print" style={{ ...estilos.navInferior, ...t.cristalBgNav, ...t.bordeFantasmaTop }}><div style={{ width: '80px', display: 'flex', justifyContent: 'center' }}>{historial.length > 0 && <button style={{ ...estilos.navBtn, ...t.textoSutil }} onClick={irAtras}><ArrowLeft size={24} /> <span style={estilos.navLabel}>BACK</span></button>}</div><button style={estilos.navBtnCentro} onClick={() => { setHistorial([]); cargarPaso('inicio'); }}><Home size={24} color="white" /></button><div style={{ width: '80px', display: 'flex', justifyContent: 'center' }}><button style={{ ...estilos.navBtn, ...t.textoSutil }} onClick={abrirAdmin}><Settings size={24} /> <span style={estilos.navLabel}>ADMIN</span></button></div></nav>

      {/* --- MODAL 1: LIBRERÍA MODELOS --- */}
      <AnimatePresence>
        {libreriaVisible && (
          <motion.div className="no-print" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={estilos.modalOverlay}>
            <motion.div className="modal-lib" initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ width: '95vw', maxWidth: '1600px', height: '95vh', backgroundColor: '#111827', borderRadius: '1.5rem', display: 'flex', flexDirection: 'column', overflow: 'hidden', border: '1px solid #374151', position: 'relative' }}>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', backgroundColor: '#111827', overflow: 'hidden', position: 'relative' }}>
                {/* BARRA SUPERIOR UNIFICADA DE NAVEGACIÓN Y ACCIONES */}
                <div style={{ padding: '12px 20px', borderBottom: '1px solid #374151', backgroundColor: '#0d1117', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', flexShrink: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {/* Botón directo de Inicio para volver inmediatamente al catálogo de marcas */}
                    {nivelDb !== 'marcas' && (
                      <button
                        onClick={() => {
                          setNivelDb('marcas');
                          setMarcaDbSeleccionada(null);
                          setBusquedaHardwareDb('');
                        }}
                        style={{
                          background: 'rgba(139, 92, 246, 0.2)',
                          border: '1px solid #8b5cf6',
                          color: '#c084fc',
                          padding: '6px 12px',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          fontSize: '0.8rem',
                          fontWeight: 'bold',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px'
                        }}
                        title="Ir directamente al inicio de Marcas"
                      >
                        <Home size={15} /> Inicio
                      </button>
                    )}
                    {nivelDb === 'modelos' && (
                      <button
                        onClick={() => { setNivelDb('marcas'); setMarcaDbSeleccionada(null); setBusquedaHardwareDb(''); }}
                        style={{ background: '#1f2937', border: '1px solid #374151', color: '#00ffff', padding: '6px 12px', borderRadius: '8px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '5px' }}
                      >
                        <ArrowLeft size={15} /> Volver a Marcas
                      </button>
                    )}
                    {nivelDb === 'mediciones' && (
                      <button
                        onClick={() => { setNivelDb('modelos'); setBusquedaHardwareDb(''); }}
                        style={{ background: '#1f2937', border: '1px solid #374151', color: '#00ffff', padding: '6px 12px', borderRadius: '8px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '5px' }}
                      >
                        <ArrowLeft size={15} /> Volver a {marcaDbSeleccionada || modeloActivo?.marca}
                      </button>
                    )}

                    {/* Breadcrumbs */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <div
                        onClick={() => { setNivelDb('marcas'); setMarcaDbSeleccionada(null); setBusquedaHardwareDb(''); }}
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', padding: '4px 6px', borderRadius: '6px' }}
                        title="Ir al inicio de Marshall Hardware Suite"
                      >
                        <Cpu size={20} color="#8b5cf6" />
                        <span style={{ color: '#fff', fontSize: '0.92rem', fontWeight: '800', letterSpacing: '0.03em' }}>MARSHALL HARDWARE SUITE™</span>
                        <span style={{ fontSize: '0.62rem', background: 'rgba(139, 92, 246, 0.25)', color: '#c084fc', border: '1px solid rgba(139, 92, 246, 0.4)', padding: '1px 6px', borderRadius: '4px', fontWeight: 'bold' }}>MHS PRO</span>
                      </div>
                      {marcaDbSeleccionada && (
                        <>
                          <span style={{ color: '#4b5563', fontSize: '1rem' }}>/</span>
                          <span
                            onClick={() => { if (nivelDb === 'mediciones') { setNivelDb('modelos'); setBusquedaHardwareDb(''); } }}
                            style={{ color: '#c084fc', fontWeight: 'bold', fontSize: '0.9rem', cursor: nivelDb === 'mediciones' ? 'pointer' : 'default', padding: '2px 6px', borderRadius: '4px' }}
                          >
                            {marcaDbSeleccionada.toUpperCase()}
                          </span>
                        </>
                      )}
                      {nivelDb === 'mediciones' && modeloActivo && (
                        <>
                          <span style={{ color: '#4b5563', fontSize: '1rem' }}>/</span>
                          <span style={{ color: '#00ffff', fontWeight: 'bold', fontSize: '0.92rem' }}>{modeloActivo.nombre.toUpperCase()}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1, justifyContent: 'flex-end' }}>
                    {nivelDb !== 'mediciones' && (
                      <div style={{ position: 'relative', width: '100%', maxWidth: '260px' }}>
                        <Search size={15} color="#9ca3af" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
                        <input
                          type="text"
                          value={busquedaHardwareDb}
                          onChange={(e) => setBusquedaHardwareDb(e.target.value)}
                          placeholder={nivelDb === 'marcas' ? 'Buscar marca...' : `Buscar modelo en ${marcaDbSeleccionada}...`}
                          style={{ width: '100%', padding: '7px 28px 7px 32px', backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '8px', color: 'white', fontSize: '0.82rem', outline: 'none' }}
                        />
                        {busquedaHardwareDb && (
                          <button
                            onClick={() => setBusquedaHardwareDb('')}
                            style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: 0 }}
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>
                    )}

                    {puedeEditarHardware ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ padding: '5px 10px', borderRadius: '6px', backgroundColor: esSuperAdmin ? 'rgba(245, 158, 11, 0.15)' : 'rgba(139, 92, 246, 0.15)', border: `1px solid ${esSuperAdmin ? '#f59e0b' : '#8b5cf6'}`, color: esSuperAdmin ? '#f59e0b' : '#c084fc', fontWeight: 800, fontSize: '0.74rem' }}>
                          {esSuperAdmin ? '👑 SUPER ADMIN' : '🛠️ EDITOR'}
                        </span>
                        <button
                          onClick={() => {
                            setMarcaModoNuevo(marcaDbSeleccionada ? 'existente' : (marcasDisponibles.length > 0 ? 'existente' : 'nueva'));
                            setFormNuevoModelo({
                              marca: marcaDbSeleccionada || (marcasDisponibles[0]?.nombre || ''),
                              nombre: ''
                            });
                            setModalNuevoDispositivoAbierto(true);
                          }}
                          style={{ background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)', color: 'white', border: 'none', padding: '7px 14px', borderRadius: '8px', fontWeight: 'bold', fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 4px 12px rgba(139, 92, 246, 0.4)' }}
                        >
                          <Plus size={15} /> + Añadir Teléfono
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setModalAuthAbierto(true)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '6px 14px',
                          borderRadius: '8px',
                          backgroundColor: '#0284c7',
                          border: 'none',
                          color: '#ffffff',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          boxShadow: '0 2px 10px rgba(2, 132, 199, 0.4)'
                        }}
                        title="Iniciar sesión con tu correo de Super Admin o Técnico"
                      >
                        <Lock size={14} /> <span>Ingresar Credenciales</span>
                      </button>
                    )}

                    {nivelDb === 'mediciones' && modeloActivo && puedeEditarHardware && (
                      <button
                        onClick={
                          seccionLibreria === 'ic'
                            ? sincronizarIcAhora
                            : seccionLibreria === 'fpc_bateria'
                              ? sincronizarFpcBateriaAhora
                              : (seccionLibreria === 'docktest' ? guardarDocktestAhora : sincronizarFpcAhora)
                        }
                        style={{
                          background: (
                            seccionLibreria === 'ic'
                              ? cambiosPendientesIc
                              : seccionLibreria === 'fpc_bateria'
                                ? cambiosPendientesFpcBateria
                                : (seccionLibreria === 'docktest' ? cambiosPendientesDocktest : cambiosPendientesFpc)
                          ) ? '#f59e0b' : '#10b981',
                          color: 'white',
                          border: 'none',
                          padding: '7px 14px',
                          borderRadius: '8px',
                          fontWeight: 'bold',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '0.82rem'
                        }}
                      >
                        <Save size={15} />
                        {seccionLibreria === 'ic'
                          ? (guardandoIc ? 'Guardando...' : 'Guardar IC')
                          : seccionLibreria === 'fpc'
                            ? (guardandoFpc ? 'Guardando...' : 'Guardar FPC')
                            : seccionLibreria === 'fpc_bateria'
                              ? (guardandoFpcBateria ? 'Guardando...' : 'Guardar Batería')
                              : seccionLibreria === 'docktest'
                                ? (guardandoDocktest ? 'Guardando...' : 'Guardar Docktest')
                                : (guardandoFpc ? 'Guardando...' : 'Guardar RFFE')
                        }
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setLibreriaVisible(false);
                        setBusquedaHardwareDb('');
                        setNivelDb('marcas');
                        setMarcaDbSeleccionada(null);
                      }}
                      style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', cursor: 'pointer', padding: '7px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      title="Cerrar ventana"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                {/* NIVEL 1: DASHBOARD COMPLETO DE MARCAS (COMPACTO ~1/4 DE TAMAÑO) */}
                {nivelDb === 'marcas' && (() => {
                  const marcasFiltradas = marcasDisponibles.filter(m =>
                    m.nombre.toLowerCase().includes(busquedaHardwareDb.toLowerCase().trim())
                  );
                  const totalModelosRegistrados = marcasDisponibles.reduce((acc, m) => acc + (m.modelos?.length || 0), 0);

                  return (
                    <div style={{ flex: 1, overflowY: 'auto', padding: '18px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                        <div>
                          <h2 style={{ color: '#fff', fontSize: '1.25rem', margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '800' }}>
                            <Smartphone size={22} color="#00ffff" /> Marcas de Dispositivos
                          </h2>
                          <p style={{ color: '#9ca3af', fontSize: '0.8rem', margin: 0 }}>
                            Selecciona una marca para explorar sus modelos o añade nuevos equipos.
                          </p>
                        </div>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <div style={{ background: '#1f2937', border: '1px solid #374151', padding: '5px 12px', borderRadius: '10px', textAlign: 'center' }}>
                            <span style={{ color: '#c084fc', fontSize: '1rem', fontWeight: 'bold' }}>{marcasDisponibles.length}</span>
                            <span style={{ color: '#9ca3af', fontSize: '0.7rem', marginLeft: '6px', fontWeight: '600' }}>Marcas</span>
                          </div>
                          <div style={{ background: '#1f2937', border: '1px solid #374151', padding: '5px 12px', borderRadius: '10px', textAlign: 'center' }}>
                            <span style={{ color: '#00ffff', fontSize: '1rem', fontWeight: 'bold' }}>{totalModelosRegistrados}</span>
                            <span style={{ color: '#9ca3af', fontSize: '0.7rem', marginLeft: '6px', fontWeight: '600' }}>Modelos</span>
                          </div>
                        </div>
                      </div>

                      {/* Rejilla compacta de marcas: ~1/4 del tamaño anterior pero con ancho suficiente para marcas largas */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', gap: '10px' }}>
                        {marcasFiltradas.map(m => (
                          <div
                            key={m.nombre}
                            onClick={() => {
                              setMarcaDbSeleccionada(m.nombre);
                              setNivelDb('modelos');
                              setBusquedaHardwareDb('');
                            }}
                            style={{
                              backgroundColor: '#161e2e',
                              border: '1px solid #2d3748',
                              borderRadius: '10px',
                              padding: '10px 12px',
                              cursor: 'pointer',
                              transition: 'all 0.15s ease',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                              boxShadow: '0 2px 6px rgba(0,0,0,0.25)'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.borderColor = '#8b5cf6';
                              e.currentTarget.style.transform = 'translateY(-2px)';
                              e.currentTarget.style.boxShadow = '0 6px 14px rgba(139, 92, 246, 0.25)';
                              e.currentTarget.style.backgroundColor = '#1c2538';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.borderColor = '#2d3748';
                              e.currentTarget.style.transform = 'translateY(0)';
                              e.currentTarget.style.boxShadow = '0 2px 6px rgba(0,0,0,0.25)';
                              e.currentTarget.style.backgroundColor = '#161e2e';
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                              <div style={{ width: '28px', height: '28px', borderRadius: '7px', background: 'rgba(139, 92, 246, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#c084fc', flexShrink: 0 }}>
                                <Smartphone size={15} />
                              </div>
                              <span style={{ color: 'white', fontSize: '0.88rem', fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {m.nombre}
                              </span>
                            </div>
                            <span style={{ fontSize: '0.7rem', fontWeight: 'bold', background: '#111827', color: '#00ffff', padding: '2px 7px', borderRadius: '10px', border: '1px solid #374151', flexShrink: 0 }}>
                              {m.modelos.length}
                            </span>
                          </div>
                        ))}

                        {marcasFiltradas.length === 0 && (
                          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px 20px', backgroundColor: '#161e2e', borderRadius: '12px', border: '1px dashed #374151' }}>
                            <Smartphone size={36} style={{ opacity: 0.3, marginBottom: '10px', color: '#8b5cf6' }} />
                            <h4 style={{ color: '#d1d5db', margin: '0 0 6px 0', fontSize: '1rem' }}>
                              {busquedaHardwareDb ? `No se encontraron marcas para "${busquedaHardwareDb}"` : 'No hay marcas en la base de datos'}
                            </h4>
                            <p style={{ fontSize: '0.8rem', color: '#9ca3af', maxWidth: '360px', margin: '0 auto 12px auto' }}>
                              {busquedaHardwareDb ? 'Prueba con otro término o crea una nueva marca.' : 'Comienza añadiendo tu primer dispositivo a la base de datos.'}
                            </p>
                            <button
                              onClick={() => {
                                setMarcaModoNuevo('nueva');
                                setFormNuevoModelo({ marca: busquedaHardwareDb || '', nombre: '' });
                                setModalNuevoDispositivoAbierto(true);
                              }}
                              style={{ backgroundColor: '#8b5cf6', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem' }}
                            >
                              <Plus size={15} /> Crear Teléfono Ahora
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* NIVEL 2: DASHBOARD COMPLETO DE MODELOS DE LA MARCA (COMPACTO ~1/4 DE TAMAÑO) */}
                {nivelDb === 'modelos' && (() => {
                  const modelosDeMarca = modelosLibreria.filter(
                    m => (m.marca || '').trim().toUpperCase() === (marcaDbSeleccionada || '').trim().toUpperCase()
                  );
                  const modelosFiltrados = modelosDeMarca.filter(
                    m => m.nombre.toLowerCase().includes(busquedaHardwareDb.toLowerCase().trim())
                  );

                  return (
                    <div style={{ flex: 1, overflowY: 'auto', padding: '18px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                        <div>
                          <h2 style={{ color: '#fff', fontSize: '1.25rem', margin: '0 0 4px 0', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '800' }}>
                            <span style={{ color: '#8b5cf6' }}>{marcaDbSeleccionada?.toUpperCase()}</span>
                            <span style={{ color: '#6b7280', fontSize: '0.95rem', fontWeight: 'normal' }}>• Modelos Registrados ({modelosDeMarca.length})</span>
                          </h2>
                          <p style={{ color: '#9ca3af', fontSize: '0.8rem', margin: 0 }}>
                            Selecciona un modelo para ver sus mediciones, planos FPC, IC BGA y Boardview.
                          </p>
                        </div>

                        {puedeEditarHardware && (
                          <button
                            onClick={() => {
                              setMarcaModoNuevo('existente');
                              setFormNuevoModelo({ marca: marcaDbSeleccionada, nombre: '' });
                              setModalNuevoDispositivoAbierto(true);
                            }}
                            style={{ background: 'rgba(139, 92, 246, 0.15)', border: '1px solid #8b5cf6', color: '#c084fc', padding: '7px 14px', borderRadius: '8px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px' }}
                          >
                            <Plus size={15} /> Añadir Modelo a {marcaDbSeleccionada}
                          </button>
                        )}
                      </div>

                      {/* Rejilla compacta de modelos: ~1/4 del tamaño anterior */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '10px' }}>
                        {modelosFiltrados.map(mod => {
                          const tieneSectoresBv = !!(mod.boardviewSectores && Object.values(mod.boardviewSectores).some(s => s && ((s.componentes && s.componentes.length > 0) || s.imagenCaraA || s.imagenCaraB)));
                          const tieneBoardview = !!(mod.boardviewComponentes?.length || tieneSectoresBv || mod.boardviewImagenPlaca || mod.imgPlaca);
                          const tieneFpc = !!(mod.fpcs?.length);
                          const tieneBateria = !!(mod.fpcBateria?.pines?.length);
                          const tieneIc = !!(mod.ics?.length);
                          const esActivo = modeloActivo?.id === mod.id;

                          return (
                            <div
                              key={mod.id}
                              onClick={() => {
                                seleccionarModeloLibreria(mod);
                                setNivelDb('mediciones');
                                setBusquedaHardwareDb('');
                              }}
                              style={{
                                backgroundColor: '#161e2e',
                                border: esActivo ? '1.5px solid #00ffff' : '1px solid #2d3748',
                                borderRadius: '10px',
                                padding: '10px 12px',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease',
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                                gap: '8px',
                                minHeight: '68px',
                                boxShadow: esActivo ? '0 0 15px rgba(0, 255, 255, 0.25)' : '0 2px 6px rgba(0,0,0,0.25)'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.borderColor = '#00ffff';
                                e.currentTarget.style.transform = 'translateY(-2px)';
                                e.currentTarget.style.boxShadow = '0 6px 14px rgba(0, 255, 255, 0.2)';
                                e.currentTarget.style.backgroundColor = '#1c2538';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.borderColor = esActivo ? '#00ffff' : '#2d3748';
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = esActivo ? '0 0 15px rgba(0, 255, 255, 0.25)' : '0 2px 6px rgba(0,0,0,0.25)';
                                e.currentTarget.style.backgroundColor = '#161e2e';
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                                <h4 style={{ color: 'white', margin: 0, fontSize: '0.88rem', fontWeight: 'bold', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={mod.nombre}>
                                  {mod.nombre}
                                </h4>
                                {tieneBoardview && (
                                  <span style={{ fontSize: '0.58rem', color: '#00ffff', background: 'rgba(0, 255, 255, 0.12)', border: '1px solid rgba(0,255,255,0.3)', padding: '1px 4px', borderRadius: '4px', fontWeight: 'bold', flexShrink: 0 }}>
                                    BV
                                  </span>
                                )}
                              </div>

                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', fontSize: '0.62rem', color: '#9ca3af', alignItems: 'center' }}>
                                {tieneFpc && <span style={{ background: '#111827', border: '1px solid #374151', padding: '1px 5px', borderRadius: '4px' }}>FPC:{mod.fpcs.length}</span>}
                                {tieneBateria && <span style={{ background: '#111827', border: '1px solid #374151', padding: '1px 4px', borderRadius: '4px' }} title="Batería OK">🔋</span>}
                                {tieneIc && <span style={{ background: '#111827', border: '1px solid #374151', padding: '1px 5px', borderRadius: '4px' }}>IC:{mod.ics.length}</span>}
                                {!tieneFpc && !tieneBateria && !tieneIc && !tieneBoardview && (
                                  <span style={{ color: '#6b7280', fontStyle: 'italic' }}>Sin datos</span>
                                )}
                              </div>
                            </div>
                          );
                        })}

                        {modelosFiltrados.length === 0 && (
                          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px 20px', backgroundColor: '#161e2e', borderRadius: '12px', border: '1px dashed #374151' }}>
                            <Cpu size={36} style={{ opacity: 0.3, marginBottom: '10px', color: '#00ffff' }} />
                            <h4 style={{ color: '#d1d5db', margin: '0 0 6px 0', fontSize: '1rem' }}>
                              {busquedaHardwareDb ? `No se encontraron modelos para "${busquedaHardwareDb}" en ${marcaDbSeleccionada}` : `No hay modelos registrados para ${marcaDbSeleccionada}`}
                            </h4>
                            <p style={{ fontSize: '0.8rem', color: '#9ca3af', maxWidth: '360px', margin: '0 auto 12px auto' }}>
                              Registra el primer modelo de esta marca para comenzar a guardar mediciones.
                            </p>
                            <button
                              onClick={() => {
                                setMarcaModoNuevo('existente');
                                setFormNuevoModelo({ marca: marcaDbSeleccionada, nombre: busquedaHardwareDb || '' });
                                setModalNuevoDispositivoAbierto(true);
                              }}
                              style={{ backgroundColor: '#8b5cf6', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem' }}
                            >
                              <Plus size={15} /> Añadir Modelo
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* NIVEL 3: VISTA DE MEDICIONES DEL MODELO ACTIVO */}
                {nivelDb === 'mediciones' && modeloActivo && (
                  <>
                    {/* ÁREA DE INSTRUMENTOS EN MARSHALL HARDWARE SUITE: 50% MULTÍMETRO / 50% MC-METER PRO O SUITE DUAL */}
                    <div style={{ padding: '15px 20px', borderBottom: '1px solid #374151', flexShrink: 0 }}>
                      {suiteDualDesacoplada ? (
                        <div
                          style={{
                            backgroundColor: '#1a1a1a',
                            border: '2px dashed #a855f7',
                            borderRadius: '15px',
                            padding: '22px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            textAlign: 'center',
                            gap: '10px'
                          }}
                        >
                          <span style={{ color: '#c084fc', fontWeight: 'bold', fontSize: '1rem' }}>
                            ⚡ MARSHALL HARDWARE SUITE (SUITE DUAL DESACOPLADA)
                          </span>
                          <p style={{ color: '#94a3b8', fontSize: '0.8rem', margin: 0, maxWidth: '520px' }}>
                            Multímetro Digital UNI-T y Marshall MC-Meter Pro operando en una sola ventana compacta (~1/3 de tamaño) para {suiteDualModoDesacoplado === 'pip' ? 'Escritorio Always-on-Top' : 'Streaming en OBS Studio (Transparencia 100%)'}.
                          </p>
                          <div style={{ display: 'flex', gap: '15px', alignItems: 'center', margin: '4px 0' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ color: usbConectado ? '#10b981' : '#ef4444', fontSize: '10px' }}>●</span>
                              <span style={{ color: '#38bdf8', fontWeight: 'bold', fontSize: '0.95rem' }}>DMM: {lecturaUsb.valor} {lecturaUsb.unidad}</span>
                            </div>
                            <span style={{ color: '#475569' }}>|</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ color: mcMeter.conectado ? '#10b981' : '#ef4444', fontSize: '10px' }}>●</span>
                              <span style={{ color: '#ff4444', fontWeight: 'bold', fontSize: '0.95rem' }}>{mcMeter.conectado ? `${mcMeter.vbus.toFixed(2)}V` : '--V'}</span>
                              <span style={{ color: '#facc15', fontWeight: 'bold', fontSize: '0.95rem' }}>{mcMeter.conectado ? `${mcMeter.ibus.toFixed(3)}A` : '--A'}</span>
                            </div>
                          </div>
                          <button
                            onClick={() => setSuiteDualDesacoplada(false)}
                            style={{
                              background: '#7c3aed',
                              color: 'white',
                              border: 'none',
                              padding: '8px 18px',
                              borderRadius: '20px',
                              fontWeight: 'bold',
                              fontSize: '0.78rem',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              boxShadow: '0 0 15px rgba(124, 58, 237, 0.4)'
                            }}
                          >
                            <RotateCcw size={14} /> Re-Acoplar Suite Dual a la Plataforma
                          </button>
                        </div>
                      ) : (
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
                          gap: '15px',
                          alignItems: 'stretch'
                        }}>
                          {/* 50% IZQUIERDA: MULTÍMETRO UNI-T UT61E+ (ACOPLADO O BAHÍA DE RE-ACOPLAMIENTO) */}
                          {!multimetroDesacoplado ? (
                            <VisorHUD
                              valor={lecturaUsb.valor}
                              unidad={lecturaUsb.unidad}
                              prefijo={lecturaUsb.prefijo}
                              modoKey={lecturaUsb.modoKey}
                              enviarCmdDmmFn={(cmd) => enviarComandoDMM(dispositivoUsb, cmd)}
                              conectado={usbConectado}
                              conectarFn={conectarMultimetroUSB}
                              desconectarFn={desconectarMultimetroUSB}
                              vozActiva={vozActiva}
                              toggleVozFn={toggleVoz}
                              autoHoldActivo={autoHoldActivo}
                              toggleAutoHoldFn={() => setAutoHoldActivo(!autoHoldActivo)}
                              capturarFn={modeloActivo ? avanzarPinMagico : null}
                              escalaActiva={
                                modeloActivo
                                  ? (seccionLibreria === 'ic'
                                    ? escalaIc
                                    : (seccionLibreria === 'fpc_bateria'
                                      ? escalaFpcBateria
                                      : escalaFpc))
                                  : 'amperio'
                              }
                              setEscalaFn={(nuevaEscala) => {
                                if (seccionLibreria === 'ic') setEscalaIc(nuevaEscala);
                                else if (seccionLibreria === 'fpc_bateria') setEscalaFpcBateria(nuevaEscala);
                                else setEscalaFpc(nuevaEscala);
                              }}
                              onDesacoplarFn={(modo = 'pip') => {
                                setMultimetroModoDesacoplado(modo);
                                setMultimetroDesacoplado(true);
                              }}
                              onDesacoplarDualFn={(modo = 'pip') => {
                                setSuiteDualModoDesacoplado(modo);
                                setSuiteDualDesacoplada(true);
                              }}
                              maxVal={maxLecturaUsb}
                              minVal={minLecturaUsb}
                              resetMaxMinFn={resetMaxMinLectura}
                              oscilogramaActivo={false}
                              toggleOscilogramaFn={null}
                              mostrarOscilogramaBtn={false}
                            />
                          ) : (
                            <div
                              style={{
                                backgroundColor: '#1a1a1a',
                                border: '2px dashed #00ffff',
                                borderRadius: '15px',
                                padding: '20px',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                textAlign: 'center',
                                marginBottom: '15px',
                                gap: '8px'
                              }}
                            >
                              <span style={{ color: '#00ffff', fontWeight: 'bold', fontSize: '0.95rem' }}>
                                📌 MULTÍMETRO DESACOPLADO {multimetroModoDesacoplado === 'pip' ? '(ESCRITORIO PIP)' : '(OBS STUDIO)'}
                              </span>
                              <p style={{ color: '#94a3b8', fontSize: '0.78rem', margin: 0, maxWidth: '340px' }}>
                                Operando en ventana independiente para esquemáticos o streaming.
                              </p>
                              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', margin: '4px 0' }}>
                                <span style={{ color: usbConectado ? '#10b981' : '#ef4444', fontSize: '11px' }}>●</span>
                                <span style={{ color: '#38bdf8', fontWeight: 'bold', fontSize: '1.2rem' }}>
                                  {lecturaUsb.valor} {lecturaUsb.unidad}
                                </span>
                              </div>
                              <button
                                onClick={() => setMultimetroDesacoplado(false)}
                                style={{
                                  background: 'rgba(0, 255, 255, 0.15)',
                                  border: '1px solid #00ffff',
                                  color: '#00ffff',
                                  padding: '6px 16px',
                                  borderRadius: '20px',
                                  fontWeight: 'bold',
                                  fontSize: '0.75rem',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px'
                                }}
                              >
                                <RotateCcw size={12} /> Re-Acoplar Multímetro Aquí
                              </button>
                            </div>
                          )}

                          {/* 50% DERECHA: MARSHALL MC-METER PRO (ACOPLADO O BAHÍA DE RE-ACOPLAMIENTO) */}
                          {!mcMeterDesacoplado ? (
                            <MCMeterDockPanel
                              mcMeter={mcMeter}
                              onDesacoplar={(modo = 'pip') => {
                                setMcMeterModoDesacoplado(modo);
                                setMcMeterDesacoplado(true);
                              }}
                              onAbrirOscilograma={() => setMostrarOsciloscopioGrande(true)}
                              modoAvanzado={modoAvanzadoMc}
                              setModoAvanzado={setModoAvanzadoMc}
                            />
                          ) : (
                            <div
                              style={{
                                backgroundColor: '#1a1a1a',
                                border: '2px dashed #00e5ff',
                                borderRadius: '15px',
                                padding: '20px',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                textAlign: 'center',
                                marginBottom: '15px',
                                gap: '8px'
                              }}
                            >
                              <span style={{ color: '#00e5ff', fontWeight: 'bold', fontSize: '0.95rem' }}>
                                📌 INSTRUMENTO DESACOPLADO {mcMeterModoDesacoplado === 'pip' ? '(ESCRITORIO PIP)' : (mcMeterModoDesacoplado === 'popout' ? '(OBS STUDIO)' : '(FLOTANTE)')}
                              </span>
                              <p style={{ color: '#94a3b8', fontSize: '0.78rem', margin: 0, maxWidth: '340px' }}>
                                {mcMeterModoDesacoplado === 'pip'
                                  ? 'Marshall MC-Meter Pro está operando como widget en el Escritorio (Siempre Visible / Always-on-Top).'
                                  : (mcMeterModoDesacoplado === 'popout'
                                    ? 'Marshall MC-Meter Pro está operando en ventana externa independiente para OBS Studio.'
                                    : 'Marshall MC-Meter Pro está operando en tarjeta flotante sobre la interfaz.')}
                              </p>
                              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', margin: '4px 0' }}>
                                <span style={{ color: mcMeter.conectado ? '#10b981' : '#ef4444', fontSize: '11px' }}>●</span>
                                <span style={{ color: '#ff4444', fontWeight: 'bold', fontSize: '0.95rem' }}>
                                  {mcMeter.conectado ? `${mcMeter.vbus.toFixed(2)}V` : '-- V'}
                                </span>
                                <span style={{ color: '#facc15', fontWeight: 'bold', fontSize: '0.95rem' }}>
                                  {mcMeter.conectado ? `${mcMeter.ibus.toFixed(3)}A` : '-- A'}
                                </span>
                                <span style={{ color: '#fbbf24', fontSize: '0.65rem', backgroundColor: '#172554', padding: '1px 5px', borderRadius: '4px' }}>
                                  {mcMeter.sps}
                                </span>
                              </div>
                              <button
                                onClick={() => {
                                  setMcMeterDesacoplado(false);
                                  setMostrarOsciloscopioGrande(false);
                                }}
                                style={{
                                  background: 'rgba(0, 229, 255, 0.15)',
                                  border: '1px solid #00e5ff',
                                  color: '#00e5ff',
                                  padding: '6px 16px',
                                  borderRadius: '20px',
                                  fontWeight: 'bold',
                                  fontSize: '0.75rem',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px'
                                }}
                              >
                                🔗 Re-Acoplar Instrumento Aquí
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div style={{ flex: 1, overflowY: 'auto', padding: '15px' }}>
                      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
                        <button onClick={() => cambiarSeccionLibreria('docktest')} style={{ padding: '10px 15px', borderRadius: '8px', border: 'none', background: seccionLibreria === 'docktest' ? '#3b82f6' : '#1f2937', color: 'white', fontWeight: 'bold', cursor: 'pointer', flex: 1 }}>Docktest</button>
                        <button onClick={() => cambiarSeccionLibreria('mc_meter')} style={{ padding: '10px 15px', borderRadius: '8px', border: 'none', background: seccionLibreria === 'mc_meter' ? '#00e5ff' : '#1f2937', color: seccionLibreria === 'mc_meter' ? '#000000' : 'white', fontWeight: 'bold', cursor: 'pointer', flex: 1 }}>MC Meter</button>
                        <button onClick={() => cambiarSeccionLibreria('fpc')} style={{ padding: '10px 15px', borderRadius: '8px', border: 'none', background: seccionLibreria === 'fpc' ? '#8b5cf6' : '#1f2937', color: 'white', fontWeight: 'bold', cursor: 'pointer', flex: 1 }}>Planos FPC</button>
                        <button onClick={() => cambiarSeccionLibreria('fpc_bateria')} style={{ padding: '10px 15px', borderRadius: '8px', border: 'none', background: seccionLibreria === 'fpc_bateria' ? '#f59e0b' : '#1f2937', color: 'white', fontWeight: 'bold', cursor: 'pointer', flex: 1 }}>FPC Batería</button>
                        <button onClick={() => cambiarSeccionLibreria('ic')} style={{ padding: '10px 15px', borderRadius: '8px', border: 'none', background: seccionLibreria === 'ic' ? '#ec4899' : '#1f2937', color: 'white', fontWeight: 'bold', cursor: 'pointer', flex: 1 }}>Planos IC / BGA</button>
                        <button onClick={() => cambiarSeccionLibreria('rffe')} style={{ padding: '10px 15px', borderRadius: '8px', border: 'none', background: seccionLibreria === 'rffe' ? '#10b981' : '#1f2937', color: 'white', fontWeight: 'bold', cursor: 'pointer', flex: 1 }}>Módulo RFFE</button>
                        <button onClick={() => cambiarSeccionLibreria('boardview')} style={{ padding: '10px 15px', borderRadius: '8px', border: 'none', background: seccionLibreria === 'boardview' ? '#00ffff' : '#1f2937', color: seccionLibreria === 'boardview' ? 'black' : 'white', fontWeight: 'bold', cursor: 'pointer', flex: 1 }}>Boardview PCB</button>
                      </div>

                    {seccionLibreria === 'docktest' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        <div style={{ backgroundColor: '#000', padding: '20px', borderRadius: '15px', border: '1px solid #333' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px', flexWrap: 'wrap', gap: '10px' }}>
                            <div>
                              <h3 style={{ color: '#3b82f6', margin: 0 }}>Captura de Docktest (Multímetro)</h3>
                              <p style={{ color: '#9ca3af', fontSize: '0.78rem', margin: '4px 0 0 0' }}>
                                Mediciones de caída de tensión en frío tomadas exclusivamente con el multímetro UNI-T UT61E+.
                              </p>
                            </div>
                            <div style={{ display: 'flex', gap: '5px', backgroundColor: '#1a1a1a', padding: '4px', borderRadius: '8px', flexWrap: 'wrap' }}>
                              <button onClick={() => setEscalaFpc('diodo')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaFpc === 'diodo' ? '#3b82f6' : 'transparent', color: escalaFpc === 'diodo' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Diodo</button>
                              <button onClick={() => setEscalaFpc('ua')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaFpc === 'ua' ? '#10b981' : 'transparent', color: escalaFpc === 'ua' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>uA</button>
                              <button onClick={() => setEscalaFpc('voltio')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaFpc === 'voltio' ? '#ef4444' : 'transparent', color: escalaFpc === 'voltio' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Voltios</button>
                              <button onClick={() => setEscalaFpc('ohmio')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaFpc === 'ohmio' ? '#a855f7' : 'transparent', color: escalaFpc === 'ohmio' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Ohmios</button>
                            </div>
                          </div>

                          <div className="grid-dock" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '15px' }}>
                            {ordenCamposDock.map(c => {
                              let valuesObj = modeloActivo.docktestDiodo;
                              if (escalaFpc === 'ua') valuesObj = modeloActivo.docktestUa;
                              else if (escalaFpc === 'voltio') valuesObj = modeloActivo.docktestVoltio;
                              else if (escalaFpc === 'ohmio') valuesObj = modeloActivo.docktestOhmio;
                              else if (escalaFpc === 'amperio') valuesObj = modeloActivo.docktestAmperio;

                              const valActual = valuesObj ? valuesObj[c] : '---';
                              return (
                                <div key={c} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                  <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: campoActivoDock === c ? '#00ffff' : 'gray', marginBottom: '8px', textTransform: 'uppercase' }}>{c}</span>
                                  <input readOnly onClick={() => setCampoActivoDock(c)} value={valActual} style={{ width: '100%', padding: '15px', textAlign: 'center', fontFamily: 'Consolas', fontWeight: 'bold', fontSize: '1.2rem', border: campoActivoDock === c ? '2px solid #00ffff' : '1px solid #333', backgroundColor: campoActivoDock === c ? 'rgba(0, 255, 255, 0.1)' : '#1a1a1a', color: campoActivoDock === c ? '#00ffff' : 'white', borderRadius: '8px', cursor: 'pointer', outline: 'none' }} />
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* SECCIÓN DEDICADA E INDEPENDIENTE: MC METER (USB TESTER & POWER SEQUENCING) */}
                    {seccionLibreria === 'mc_meter' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        {/* 1. PANEL DE CARGA Y PROTOCOLOS TYPE-C */}
                        <div style={{ backgroundColor: '#070b12', padding: '20px', borderRadius: '15px', border: '1px solid #1e3a5f' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span style={{ color: mcMeter.conectado ? '#10b981' : '#ef4444', fontSize: '14px' }}>●</span>
                                <h3 style={{ color: '#00e5ff', margin: 0, fontSize: '1.15rem' }}>
                                  Mediciones de Carga y Protocolos Type-C (MC-Meter Pro)
                                </h3>
                              </div>
                              <p style={{ color: '#94a3b8', fontSize: '0.8rem', margin: '4px 0 0 0' }}>
                                Parámetros de negociación y potencia activa en el puerto USB-C. Se almacenan de forma independiente sin tocar las mediciones del multímetro.
                              </p>
                            </div>

                            <div style={{ display: 'flex', gap: '8px' }}>
                              <button
                                onClick={capturarMcMeterDataEnModelo}
                                disabled={!mcMeter.conectado}
                                style={{
                                  backgroundColor: mcMeter.conectado ? '#0284c7' : '#1e293b',
                                  color: mcMeter.conectado ? '#ffffff' : '#64748b',
                                  border: 'none',
                                  padding: '8px 16px',
                                  borderRadius: '8px',
                                  fontWeight: 'bold',
                                  fontSize: '0.82rem',
                                  cursor: mcMeter.conectado ? 'pointer' : 'not-allowed',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  boxShadow: mcMeter.conectado ? '0 0 10px rgba(2, 132, 199, 0.4)' : 'none'
                                }}
                              >
                                📥 Capturar Estado USB-C en Vivo
                              </button>

                              <button
                                onClick={guardarMcMeterDataAhora}
                                style={{
                                  backgroundColor: '#10b981',
                                  color: '#ffffff',
                                  border: 'none',
                                  padding: '8px 16px',
                                  borderRadius: '8px',
                                  fontWeight: 'bold',
                                  fontSize: '0.82rem',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px'
                                }}
                              >
                                💾 Guardar en Firestore
                              </button>
                            </div>
                          </div>

                          {/* GRILLA DE VALORES ALMACENADOS PARA EL MODELO */}
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '12px' }}>
                            <div style={{ backgroundColor: '#0c1424', border: '1px solid #1e293b', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
                              <span style={{ color: '#fca5a5', fontSize: '0.75rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>VBUS (V)</span>
                              <span style={{ color: '#ff4444', fontSize: '1.3rem', fontWeight: 800, fontFamily: 'Consolas' }}>
                                {modeloActivo.mcMeterData?.vbus || '---'}
                              </span>
                            </div>

                            <div style={{ backgroundColor: '#0c1424', border: '1px solid #1e293b', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
                              <span style={{ color: '#fde047', fontSize: '0.75rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>IBUS (A)</span>
                              <span style={{ color: '#facc15', fontSize: '1.3rem', fontWeight: 800, fontFamily: 'Consolas' }}>
                                {modeloActivo.mcMeterData?.ibus || '---'}
                              </span>
                            </div>

                            <div style={{ backgroundColor: '#0c1424', border: '1px solid #1e293b', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
                              <span style={{ color: '#38bdf8', fontSize: '0.75rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>POTENCIA (W)</span>
                              <span style={{ color: '#38bdf8', fontSize: '1.3rem', fontWeight: 800, fontFamily: 'Consolas' }}>
                                {modeloActivo.mcMeterData?.watts || '---'}
                              </span>
                            </div>

                            <div style={{ backgroundColor: '#0c1424', border: '1px solid #1e293b', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
                              <span style={{ color: '#94a3b8', fontSize: '0.75rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>D+ (V)</span>
                              <span style={{ color: '#10b981', fontSize: '1.15rem', fontWeight: 800, fontFamily: 'Consolas' }}>
                                {modeloActivo.mcMeterData?.dp || '---'}
                              </span>
                            </div>

                            <div style={{ backgroundColor: '#0c1424', border: '1px solid #1e293b', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
                              <span style={{ color: '#94a3b8', fontSize: '0.75rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>D- (V)</span>
                              <span style={{ color: '#eab308', fontSize: '1.15rem', fontWeight: 800, fontFamily: 'Consolas' }}>
                                {modeloActivo.mcMeterData?.dm || '---'}
                              </span>
                            </div>

                            <div style={{ backgroundColor: '#0c1424', border: '1px solid #1e293b', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
                              <span style={{ color: '#94a3b8', fontSize: '0.75rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>CC1 (V)</span>
                              <span style={{ color: '#38bdf8', fontSize: '1.15rem', fontWeight: 800, fontFamily: 'Consolas' }}>
                                {modeloActivo.mcMeterData?.cc1 || '---'}
                              </span>
                            </div>

                            <div style={{ backgroundColor: '#0c1424', border: '1px solid #1e293b', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
                              <span style={{ color: '#94a3b8', fontSize: '0.75rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>CC2 (V)</span>
                              <span style={{ color: '#c084fc', fontSize: '1.15rem', fontWeight: 800, fontFamily: 'Consolas' }}>
                                {modeloActivo.mcMeterData?.cc2 || '---'}
                              </span>
                            </div>

                            <div style={{ backgroundColor: '#0c1424', border: '1px solid #1e293b', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
                              <span style={{ color: '#fbbf24', fontSize: '0.75rem', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>PROTOCOLO</span>
                              <span style={{ color: '#fbbf24', fontSize: '0.95rem', fontWeight: 800 }}>
                                {modeloActivo.mcMeterData?.protocolo || '---'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* 2. PANEL DE SECUENCIAS DE POWER & COMPARADOR GOLDEN SAMPLE */}
                        <div style={{ backgroundColor: '#070b12', padding: '20px', borderRadius: '15px', border: '1px solid #1e3a5f' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                            <div>
                              <h3 style={{ color: '#eab308', margin: 0, fontSize: '1.15rem' }}>
                                🚀 Banco de Secuencias de Encendido (Golden Samples)
                              </h3>
                              <p style={{ color: '#94a3b8', fontSize: '0.8rem', margin: '4px 0 0 0' }}>
                                Oscilogramas de referencia de equipos sanos. Permite comparar la corriente de arranque contra equipos con fallas de boot o cortos secundarios.
                              </p>
                            </div>

                            <button
                              onClick={() => setMostrarOsciloscopioGrande(true)}
                              style={{
                                backgroundColor: '#eab308',
                                color: '#000000',
                                border: 'none',
                                padding: '8px 18px',
                                borderRadius: '8px',
                                fontWeight: 800,
                                fontSize: '0.82rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                boxShadow: '0 0 12px rgba(234, 179, 8, 0.4)'
                              }}
                            >
                              📈 Abrir Analizador de Secuencias
                            </button>
                          </div>

                          {/* LISTA DE CURVAS GOLDEN GUARDADAS */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {(modeloActivo.oscilogramasReferencia || []).length > 0 ? (
                              modeloActivo.oscilogramasReferencia.map((curva) => (
                                <div
                                  key={curva.id}
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    backgroundColor: '#0c1424',
                                    border: '1px solid #1e293b',
                                    padding: '12px 16px',
                                    borderRadius: '10px',
                                    flexWrap: 'wrap',
                                    gap: '10px'
                                  }}
                                >
                                  <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                      <span style={{ color: '#00ffff', fontWeight: 800, fontSize: '0.95rem' }}>
                                        ★ {curva.titulo}
                                      </span>
                                      <span style={{ backgroundColor: '#1e3a8a', color: '#00e5ff', fontSize: '0.65rem', padding: '1px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                                        {curva.perfil?.toUpperCase() || 'POWER'}
                                      </span>
                                    </div>
                                    <p style={{ color: '#94a3b8', fontSize: '0.75rem', margin: '3px 0 0 0' }}>
                                      Duración: {curva.duracionMs}ms | Pico máx: <strong style={{ color: '#facc15' }}>{curva.picoMaxA}A</strong> | Promedio: {curva.iPromedioA}A {curva.notas ? `| Notas: ${curva.notas}` : ''}
                                    </p>
                                  </div>

                                  <div style={{ display: 'flex', gap: '8px' }}>
                                    <button
                                      onClick={() => setMostrarOsciloscopioGrande(true)}
                                      style={{
                                        backgroundColor: '#0284c7',
                                        color: '#ffffff',
                                        border: 'none',
                                        padding: '6px 12px',
                                        borderRadius: '6px',
                                        fontSize: '0.78rem',
                                        fontWeight: 'bold',
                                        cursor: 'pointer'
                                      }}
                                    >
                                      🔍 Comparar en Vivo
                                    </button>
                                    <button
                                      onClick={() => eliminarCurvaGoldenDeModelo(curva.id)}
                                      style={{
                                        backgroundColor: 'rgba(239, 68, 68, 0.2)',
                                        color: '#ef4444',
                                        border: '1px solid rgba(239, 68, 68, 0.4)',
                                        padding: '6px 10px',
                                        borderRadius: '6px',
                                        fontSize: '0.78rem',
                                        fontWeight: 'bold',
                                        cursor: 'pointer'
                                      }}
                                    >
                                      Eliminar
                                    </button>
                                  </div>
                                </div>
                              ))
                            ) : (
                              <div style={{ textAlign: 'center', padding: '24px', backgroundColor: '#0c1424', borderRadius: '10px', border: '1px dashed #1e293b' }}>
                                <p style={{ color: '#94a3b8', fontSize: '0.85rem', margin: '0 0 8px 0' }}>
                                  No hay curvas de referencia registradas para este modelo.
                                </p>
                                <p style={{ color: '#64748b', fontSize: '0.75rem', margin: 0 }}>
                                  Conecta un equipo sano, abre el analizador y pulsa <strong>"💾 Guardar Curva Golden"</strong> para guardarlo en la nube.
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {seccionLibreria === 'fpc' && (
                      <div>
                        <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', flex: 1, paddingBottom: '5px', scrollbarWidth: 'thin' }}>
                            {modeloActivo.fpcs.map(f => (
                              <button key={f.id} onClick={() => { setFpcActivo(f); setPinActivoFpc(1); setModalFpcAbierto(true); }} style={{ padding: '8px 15px', borderRadius: '20px', border: 'none', background: fpcActivo?.id === f.id ? '#8b5cf6' : '#1f2937', color: 'white', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}>{f.nombre} ({f.pines.length})</button>
                            ))}
                          </div>
                          <div style={{ display: 'flex', gap: '5px', background: '#1a1a1a', padding: '5px', borderRadius: '10px', border: '1px solid #333' }}>
                            <input placeholder="Nuevo FPC..." value={formNuevoFpc.nombre} onChange={e => setFormNuevoFpc({ ...formNuevoFpc, nombre: e.target.value.replace(/ /g, '_') })} style={{ ...estilos.inputDark, width: '100px', padding: '5px' }} />
                            <input type="number" placeholder="#" value={formNuevoFpc.pines} onChange={e => setFormNuevoFpc({ ...formNuevoFpc, pines: e.target.value })} style={{ ...estilos.inputDark, width: '50px', padding: '5px', textAlign: 'center' }} />
                            <button onClick={crearNuevoFpcEnModelo} style={{ background: '#10b981', border: 'none', borderRadius: '6px', color: 'white', fontWeight: 'bold', padding: '0 10px', cursor: 'pointer' }}>+</button>
                          </div>
                        </div>
                        {fpcActivo ? (
                          <div style={{ textAlign: 'center', padding: '20px', color: '#6b7280', fontSize: '0.85rem' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '15px' }}>
                              <span style={{ color: '#8b5cf6', fontWeight: 'bold' }}>{fpcActivo.nombre}</span>
                              <span style={{ fontSize: '0.75rem' }}>seleccionado — haz click en el nombre arriba para abrir el visor.</span>
                              <BotonesImagenFPC compacto={true} />
                            </div>
                          </div>
                        ) : (<div style={{ textAlign: 'center', padding: '50px', color: 'gray' }}><Map size={48} style={{ opacity: 0.3, marginBottom: '10px' }} /><p>Crea un FPC arriba para empezar a mapear.</p></div>)}
                      </div>
                    )}

                    {seccionLibreria === 'fpc_bateria' && modeloActivo.fpcBateria && (
                      <div>
                        <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', alignItems: 'center', flexWrap: 'wrap' }}>
                          <BotonesImagenFpcBateria />
                          <div style={{ display: 'flex', gap: '5px', backgroundColor: '#1a1a1a', padding: '4px', borderRadius: '8px', flexWrap: 'wrap' }}>
                            <button onClick={() => setEscalaFpcBateria('diodo')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaFpcBateria === 'diodo' ? '#f59e0b' : 'transparent', color: escalaFpcBateria === 'diodo' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Diodo</button>
                            <button onClick={() => setEscalaFpcBateria('ua')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaFpcBateria === 'ua' ? '#10b981' : 'transparent', color: escalaFpcBateria === 'ua' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>uA</button>
                            <button onClick={() => setEscalaFpcBateria('ohmio')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaFpcBateria === 'ohmio' ? '#a855f7' : 'transparent', color: escalaFpcBateria === 'ohmio' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Ohmios</button>
                          </div>
                          <div style={{ display: 'flex', gap: '5px', backgroundColor: '#1a1a1a', padding: '4px', borderRadius: '8px' }}>
                            <button onClick={() => setModoFpcBateria('crear')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: modoFpcBateria === 'crear' ? '#f59e0b' : 'transparent', color: modoFpcBateria === 'crear' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Grabar</button>
                            <button onClick={() => setModoFpcBateria('diagnostico')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: modoFpcBateria === 'diagnostico' ? '#ef4444' : 'transparent', color: modoFpcBateria === 'diagnostico' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Diagnóstico</button>
                          </div>
                        </div>

                        <FPCBateria
                          pines={modeloActivo.fpcBateria.pines}
                          setPines={(updater) => {
                            const arrNuevo = typeof updater === 'function' ? updater(modeloActivo.fpcBateria.pines) : updater;
                            const bateriaMod = { ...modeloActivo.fpcBateria, pines: arrNuevo };
                            setModeloActivo(prev => ({ ...prev, fpcBateria: bateriaMod }));
                            setCambiosPendientesFpcBateria(true);
                          }}
                          pinActivo={pinActivoFpcBateria}
                          setPinActivo={setPinActivoFpcBateria}
                          modo={modoFpcBateria}
                          escala={escalaFpcBateria}
                          lecturaEnVivo={lecturaUsb.valor}
                          tiposCustom={tiposCustom}
                          setTiposCustom={setTiposCustom}
                          onGuardar={sincronizarFpcBateriaAhora}
                          cambiosPendientes={cambiosPendientesFpcBateria}
                          guardando={guardandoFpcBateria}
                          ultimaSincronizacion={ultimaSincFpcBateria}
                          esIPhone={modeloActivo.fpcBateria.esIPhone}
                          estiloLayout={modeloActivo.fpcBateria.estiloLayout || 'hibrido'}
                          onCambiarEstiloLayout={(nuevoEstilo) => {
                            let presetDefecto = null;
                            if (nuevoEstilo === 'hibrido') {
                              const esIPhone = esIPhoneModelo(modeloActivo);
                              presetDefecto = esIPhone
                                ? PRESETS_BATERIA.find(p => p.id === 'iphone_clasico')
                                : (PRESETS_BATERIA.find(p => p.id === 'android_hibrido_10p') || PRESETS_BATERIA.find(p => p.id === 'iphone_clasico'));
                            } else if (nuevoEstilo === 'fila_simple') {
                              presetDefecto = PRESETS_BATERIA.find(p => p.id === 'fila_simple_4p');
                            } else {
                              presetDefecto = PRESETS_BATERIA.find(p => p.id === 'android_b2b_8p');
                            }

                            if (presetDefecto) {
                              const pinesActualizados = presetDefecto.pines.map((p, idx) => {
                                const pinExistente = modeloActivo.fpcBateria.pines?.[idx];
                                return {
                                  id: p.id,
                                  nombre: p.nombre,
                                  tipo: p.tipo,
                                  colorCustom: p.colorCustom,
                                  grosor: p.grosor || pinExistente?.grosor || (p.id <= 2 ? 'grueso' : 'delgado'),
                                  valorSanoDiodo: pinExistente?.valorSanoDiodo ?? '---',
                                  valorSanoUa: pinExistente?.valorSanoUa ?? '---',
                                  valorSanoOhmio: pinExistente?.valorSanoOhmio ?? '---',
                                  valorActualDiodo: pinExistente?.valorActualDiodo ?? '---',
                                  valorActualUa: pinExistente?.valorActualUa ?? '---',
                                  valorActualOhmio: pinExistente?.valorActualOhmio ?? '---',
                                  valorSano: pinExistente?.valorSano ?? '---',
                                  valorActual: pinExistente?.valorActual ?? '---'
                                };
                              });
                              const bateriaMod = {
                                ...modeloActivo.fpcBateria,
                                estiloLayout: nuevoEstilo,
                                pines: pinesActualizados
                              };
                              setModeloActivo(prev => ({ ...prev, fpcBateria: bateriaMod }));
                              setPinActivoFpcBateria(1);
                              setCambiosPendientesFpcBateria(true);
                            } else {
                              const bateriaMod = { ...modeloActivo.fpcBateria, estiloLayout: nuevoEstilo };
                              setModeloActivo(prev => ({ ...prev, fpcBateria: bateriaMod }));
                              setCambiosPendientesFpcBateria(true);
                            }
                          }}
                          onRestablecerOriginal={() => {
                            const batOriginal = inicializarFpcBateria(modeloActivo);
                            setModeloActivo(prev => ({ ...prev, fpcBateria: batOriginal }));
                            setPinActivoFpcBateria(1);
                            setCambiosPendientesFpcBateria(true);
                          }}
                          onCambiarNumPines={(nuevoNum) => {
                            const cantActual = modeloActivo.fpcBateria.pines?.length || 0;
                            let nuevosPines = [...(modeloActivo.fpcBateria.pines || [])];
                            if (nuevoNum > cantActual) {
                              for (let i = cantActual + 1; i <= nuevoNum; i++) {
                                nuevosPines.push({
                                  id: i,
                                  nombre: '',
                                  tipo: 'DATA',
                                  grosor: i <= 2 ? 'grueso' : 'delgado',
                                  valorSanoDiodo: '---',
                                  valorSanoUa: '---',
                                  valorSanoOhmio: '---',
                                  valorActualDiodo: '---',
                                  valorActualUa: '---',
                                  valorActualOhmio: '---',
                                  valorSano: '---',
                                  valorActual: '---'
                                });
                              }
                            } else if (nuevoNum < cantActual) {
                              nuevosPines = nuevosPines.slice(0, nuevoNum);
                              if (Number(pinActivoFpcBateria) > nuevoNum) {
                                setPinActivoFpcBateria(1);
                              }
                            }
                            const bateriaMod = { ...modeloActivo.fpcBateria, pines: nuevosPines };
                            setModeloActivo(prev => ({ ...prev, fpcBateria: bateriaMod }));
                            setCambiosPendientesFpcBateria(true);
                          }}
                          onAplicarPreset={(preset) => {
                            const pinesActualizados = preset.pines.map((p, idx) => {
                              const pinExistente = modeloActivo.fpcBateria.pines?.[idx];
                              return {
                                id: p.id,
                                nombre: p.nombre,
                                tipo: p.tipo,
                                colorCustom: p.colorCustom,
                                grosor: p.grosor || pinExistente?.grosor || (p.id <= 2 ? 'grueso' : 'delgado'),
                                valorSanoDiodo: pinExistente?.valorSanoDiodo ?? '---',
                                valorSanoUa: pinExistente?.valorSanoUa ?? '---',
                                valorSanoOhmio: pinExistente?.valorSanoOhmio ?? '---',
                                valorActualDiodo: pinExistente?.valorActualDiodo ?? '---',
                                valorActualUa: pinExistente?.valorActualUa ?? '---',
                                valorActualOhmio: pinExistente?.valorActualOhmio ?? '---',
                                valorSano: pinExistente?.valorSano ?? '---',
                                valorActual: pinExistente?.valorActual ?? '---'
                              };
                            });
                            const bateriaMod = {
                              ...modeloActivo.fpcBateria,
                              estiloLayout: preset.estilo,
                              pines: pinesActualizados
                            };
                            setModeloActivo(prev => ({ ...prev, fpcBateria: bateriaMod }));
                            setPinActivoFpcBateria(1);
                            setCambiosPendientesFpcBateria(true);
                          }}
                          onRegistrarOL={() => avanzarPinMagico('OL')}
                        />
                      </div>
                    )}

                    {seccionLibreria === 'ic' && (
                      <div>
                        <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', flex: 1, paddingBottom: '5px', scrollbarWidth: 'thin' }}>
                            {(modeloActivo.ics || []).map(ic => (
                              <button key={ic.id} onClick={() => { setIcActivo(ic); setPadActivoIc('A1'); setModalIcAbierto(true); }} style={{ padding: '8px 15px', borderRadius: '20px', border: 'none', background: icActivo?.id === ic.id ? '#ec4899' : '#1f2937', color: 'white', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}>{ic.nombre} ({ic.filas}x{ic.columnas})</button>
                            ))}
                          </div>
                          <div style={{ display: 'flex', gap: '5px', background: '#1a1a1a', padding: '5px', borderRadius: '10px', border: '1px solid #333', flexWrap: 'wrap', alignItems: 'center' }}>
                            <input placeholder="Nombre IC..." value={formNuevoIc.nombre} onChange={e => setFormNuevoIc({ ...formNuevoIc, nombre: e.target.value.replace(/ /g, '_') })} style={{ ...estilos.inputDark, width: '100px', padding: '5px', fontSize: '0.8rem' }} />
                            <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                              <span style={{ color: 'gray', fontSize: '0.75rem' }}>Fil:</span>
                              <input type="number" placeholder="Filas" min="1" max="40" value={formNuevoIc.filas} onChange={e => setFormNuevoIc({ ...formNuevoIc, filas: e.target.value })} style={{ ...estilos.inputDark, width: '40px', padding: '5px', textAlign: 'center', fontSize: '0.8rem' }} />
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                              <span style={{ color: 'gray', fontSize: '0.75rem' }}>Col:</span>
                              <input type="number" placeholder="Col" min="1" max="40" value={formNuevoIc.columnas} onChange={e => setFormNuevoIc({ ...formNuevoIc, columnas: e.target.value })} style={{ ...estilos.inputDark, width: '40px', padding: '5px', textAlign: 'center', fontSize: '0.8rem' }} />
                            </div>
                            <select value={formNuevoIc.esquinaGuia} onChange={e => setFormNuevoIc({ ...formNuevoIc, esquinaGuia: e.target.value })} style={{ background: '#1f2937', color: 'white', border: '1px solid #333', padding: '5px', borderRadius: '5px', outline: 'none', fontSize: '0.8rem', cursor: 'pointer' }}>
                              <option value="top-left">↖ Top-Left</option>
                              <option value="top-right">↗ Top-Right</option>
                              <option value="bottom-left">↙ Bottom-Left</option>
                              <option value="bottom-right">↘ Bottom-Right</option>
                            </select>
                            <button onClick={crearNuevoIcEnModelo} style={{ background: '#10b981', border: 'none', borderRadius: '6px', color: 'white', fontWeight: 'bold', padding: '5px 10px', cursor: 'pointer', fontSize: '0.8rem' }}>+</button>
                          </div>
                        </div>
                        {icActivo ? (
                          <div style={{ textAlign: 'center', padding: '20px', color: '#6b7280', fontSize: '0.85rem' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '15px' }}>
                              <span style={{ color: '#ec4899', fontWeight: 'bold', fontSize: '1rem' }}>{icActivo.nombre} ({icActivo.filas}x{icActivo.columnas})</span>
                              <span style={{ fontSize: '0.75rem' }}>seleccionado — haz click en el nombre arriba para abrir el visor del IC.</span>
                              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.75rem', color: '#cbd5e1' }}>Cambiar Guía:</span>
                                <select value={icActivo.esquinaGuia || 'top-left'} onChange={e => cambiarEsquinaGuiaIc(e.target.value)} style={{ background: '#1f2937', color: 'white', border: '1px solid #333', padding: '4px 8px', borderRadius: '5px', outline: 'none', fontSize: '0.75rem', cursor: 'pointer' }}>
                                  <option value="top-left">↖ Top-Left</option>
                                  <option value="top-right">↗ Top-Right</option>
                                  <option value="bottom-left">↙ Bottom-Left</option>
                                  <option value="bottom-right">↘ Bottom-Right</option>
                                </select>
                              </div>
                            </div>
                          </div>
                        ) : (<div style={{ textAlign: 'center', padding: '50px', color: 'gray' }}><Cpu size={48} style={{ opacity: 0.3, marginBottom: '10px' }} /><p>Crea un IC arriba para empezar a mapear.</p></div>)}
                      </div>
                    )}

                    {seccionLibreria === 'rffe' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                        <div style={{ backgroundColor: '#000', padding: '15px', borderRadius: '12px', border: '1px solid #333', display: 'flex', justifyContent: 'center' }}>
                          <button onClick={conectarEscanerRFFE} style={{ background: dispositivoSerial ? 'rgba(16, 185, 129, 0.2)' : '#333', color: dispositivoSerial ? '#10b981' : 'white', border: 'none', padding: '10px 20px', borderRadius: '25px', fontSize: '0.8rem', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Link size={18} /> {dispositivoSerial ? 'ESCÁNER RFFE CONECTADO' : 'CONECTAR ESCÁNER RP2040'}
                          </button>
                        </div>
                        <EscanerRFFE
                          modeloActivo={modeloActivo}
                          setModeloActivo={setModeloActivo}
                          modo={'crear'}
                          lecturaRffe={lecturaRffe}
                        />
                      </div>
                    )}

                    {seccionLibreria === 'boardview' && (() => {
                      const sectoresMap = (modeloActivo?.boardviewSectores && typeof modeloActivo.boardviewSectores === 'object' && Object.keys(modeloActivo.boardviewSectores).length > 0)
                        ? modeloActivo.boardviewSectores
                        : {
                            [modeloActivo?.boardviewSector || 'Placa Completa']: {
                              nombre: modeloActivo?.boardviewSector || 'Placa Completa',
                              imagenCaraA: modeloActivo?.boardviewImagenPlacaCaraA || modeloActivo?.boardviewImagenPlaca || modeloActivo?.imgPlaca || '',
                              imagenCaraB: modeloActivo?.boardviewImagenPlacaCaraB || '',
                              componentes: Array.isArray(modeloActivo?.boardviewComponentes) ? modeloActivo.boardviewComponentes : []
                            }
                          };

                      const listaSectores = Object.entries(sectoresMap).map(([key, sec]) => {
                        const comps = Array.isArray(sec?.componentes) ? sec.componentes : [];
                        const compsA = comps.filter(c => (c.cara || 'A') === 'A').length;
                        const compsB = comps.filter(c => c.cara === 'B').length;
                        const hasFoto = Boolean(sec?.imagenCaraA || sec?.imagenCaraB);
                        return { nombre: key, total: comps.length, compsA, compsB, hasFoto };
                      });

                      const sectorElegido = sectorInicialBoardviewOverride || modeloActivo?.boardviewSector || listaSectores[0]?.nombre || 'Placa Completa';
                      const hayMapeo = listaSectores.some(s => s.total > 0 || s.hasFoto);

                      const abrirEnModo = (modo) => {
                        setModoInicialBoardview(modo);
                        setSectorInicialBoardviewOverride(sectorElegido);
                        setModalBoardviewAbierto(true);
                      };

                      return (
                        <div style={{ padding: '14px', maxWidth: '780px', margin: '10px auto' }}>
                          <div style={{ background: '#0a0d16', border: '1.5px solid #1f2937', borderRadius: '16px', padding: '24px 22px', boxShadow: '0 12px 35px rgba(0,0,0,0.5)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '18px', borderBottom: '1px solid #1f2937', paddingBottom: '14px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: 'rgba(0,255,255,0.1)', border: '1px solid rgba(0,255,255,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                  <Map size={22} color="#00ffff" />
                                </div>
                                <div>
                                  <h3 style={{ color: '#fff', margin: 0, fontSize: '1.05rem', letterSpacing: '0.02em' }}>BOARDVIEW PRO · {`${modeloActivo?.marca || ''} ${modeloActivo?.nombre || ''}`.trim()}</h3>
                                  <p style={{ color: '#9ca3af', fontSize: '0.78rem', margin: '3px 0 0 0' }}>
                                    Elige un sector y cómo deseas ingresar: vista limpia estilo Borneo, medición en mesa o estudio de edición.
                                  </p>
                                </div>
                              </div>
                              {!hayMapeo && (
                                <span style={{ fontSize: '0.72rem', padding: '4px 10px', borderRadius: '6px', background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.4)', color: '#fbbf24', fontWeight: 'bold' }}>
                                  ⚪ Aún sin componentes mapeados
                                </span>
                              )}
                            </div>

                            {/* Selector rápido de sectores del modelo */}
                            <div style={{ marginBottom: '20px' }}>
                              <div style={{ fontSize: '0.72rem', color: '#9ca3af', fontWeight: 'bold', textTransform: 'uppercase', marginBottom: '8px', letterSpacing: '0.04em' }}>
                                📍 Sectores disponibles ({listaSectores.length})
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '8px' }}>
                                {listaSectores.map(sec => {
                                  const activo = sectorElegido === sec.nombre;
                                  return (
                                    <button
                                      key={sec.nombre}
                                      type="button"
                                      onClick={() => setSectorInicialBoardviewOverride(sec.nombre)}
                                      style={{
                                        textAlign: 'left',
                                        padding: '10px 12px',
                                        borderRadius: '10px',
                                        border: activo ? '1.5px solid #00ffff' : '1px solid #374151',
                                        background: activo ? 'rgba(0, 255, 255, 0.1)' : '#111827',
                                        color: '#f3f4f6',
                                        cursor: 'pointer',
                                        transition: 'all 0.15s'
                                      }}
                                    >
                                      <div style={{ fontSize: '0.82rem', fontWeight: 'bold', color: activo ? '#00ffff' : '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span>{sec.nombre}</span>
                                        {sec.hasFoto && <span title="Tiene foto cargada">📷</span>}
                                      </div>
                                      <div style={{ fontSize: '0.7rem', color: '#9ca3af', marginTop: '4px' }}>
                                        Cara A: <strong style={{ color: '#60a5fa' }}>{sec.compsA}</strong> · Cara B: <strong style={{ color: '#c084fc' }}>{sec.compsB}</strong>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* 3 Botones claros de acceso */}
                            <div style={{ display: 'grid', gridTemplateColumns: puedeEditarHardware ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)', gap: '12px' }}>
                              <button
                                type="button"
                                onClick={() => abrirEnModo('vista')}
                                style={{
                                  padding: '14px 12px',
                                  borderRadius: '12px',
                                  border: '1.5px solid #00ffff',
                                  background: 'linear-gradient(135deg, rgba(6,182,212,0.22), rgba(14,116,144,0.35))',
                                  color: '#ffffff',
                                  cursor: 'pointer',
                                  textAlign: 'left',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '5px',
                                  boxShadow: '0 0 18px rgba(0,255,255,0.16)'
                                }}
                              >
                                <span style={{ fontSize: '0.92rem', fontWeight: 'bold', color: '#00ffff' }}>👁️ Solo Ver / Consultar</span>
                                <span style={{ fontSize: '0.72rem', color: '#cbd5e1', lineHeight: 1.35 }}>
                                  Pantalla limpia al 100% estilo Borneo, sin paneles ni menús de edición.
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => abrirEnModo('diagnostico')}
                                style={{
                                  padding: '14px 12px',
                                  borderRadius: '12px',
                                  border: '1.5px solid #3b82f6',
                                  background: 'linear-gradient(135deg, rgba(37,99,235,0.22), rgba(29,78,216,0.35))',
                                  color: '#ffffff',
                                  cursor: 'pointer',
                                  textAlign: 'left',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '5px'
                                }}
                              >
                                <span style={{ fontSize: '0.92rem', fontWeight: 'bold', color: '#60a5fa' }}>🩺 Modo Diagnóstico</span>
                                <span style={{ fontSize: '0.72rem', color: '#cbd5e1', lineHeight: 1.35 }}>
                                  Medir placa de cliente con multímetro USB y comparar contra Placa Buena.
                                </span>
                              </button>

                              {puedeEditarHardware && (
                                <button
                                  type="button"
                                  onClick={() => abrirEnModo('mapeo')}
                                  style={{
                                    padding: '14px 12px',
                                    borderRadius: '12px',
                                    border: '1.5px solid #10b981',
                                    background: 'linear-gradient(135deg, rgba(16,185,129,0.2), rgba(5,150,105,0.35))',
                                    color: '#ffffff',
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '5px'
                                  }}
                                >
                                  <span style={{ fontSize: '0.92rem', fontWeight: 'bold', color: '#34d399' }}>🛠️ Estudio de Edición</span>
                                  <span style={{ fontSize: '0.72rem', color: '#cbd5e1', lineHeight: 1.35 }}>
                                    Subir fotos, dibujar SMD / Peine FPC, vincular pines y guardar en nube.
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                  </>
                )}

                {/* --- MODAL DIALOG: NUEVO DISPOSITIVO --- */}
                <AnimatePresence>
                  {modalNuevoDispositivoAbierto && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'rgba(0, 0, 0, 0.75)',
                        backdropFilter: 'blur(6px)',
                        zIndex: 100,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '20px'
                      }}
                      onClick={() => setModalNuevoDispositivoAbierto(false)}
                    >
                      <motion.div
                        initial={{ scale: 0.95, y: 20 }}
                        animate={{ scale: 1, y: 0 }}
                        exit={{ scale: 0.95, y: 20 }}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          width: '100%',
                          maxWidth: '480px',
                          backgroundColor: '#161e2e',
                          border: '1.5px solid #374151',
                          borderRadius: '1.2rem',
                          padding: '28px',
                          boxShadow: '0 20px 50px rgba(0,0,0,0.7)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '20px'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'rgba(139, 92, 246, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#c084fc' }}>
                              <Smartphone size={22} />
                            </div>
                            <div>
                              <h3 style={{ color: 'white', margin: 0, fontSize: '1.2rem', fontWeight: 'bold' }}>Añadir Nuevo Teléfono</h3>
                              <span style={{ color: '#9ca3af', fontSize: '0.75rem' }}>Registro en Marshall Hardware Suite™ (MHS Pro)</span>
                            </div>
                          </div>
                          <button
                            onClick={() => setModalNuevoDispositivoAbierto(false)}
                            style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: '4px' }}
                          >
                            <X size={20} />
                          </button>
                        </div>

                        <form onSubmit={crearNuevoModeloDB} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                          {/* Selector de Marca */}
                          <div>
                            <label style={{ display: 'block', color: '#cbd5e1', fontSize: '0.82rem', fontWeight: 'bold', marginBottom: '8px' }}>
                              Marca del Dispositivo
                            </label>

                            {marcasDisponibles.length > 0 && (
                              <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMarcaModoNuevo('existente');
                                    if (!formNuevoModelo.marca && marcasDisponibles.length > 0) {
                                      setFormNuevoModelo({ ...formNuevoModelo, marca: marcasDisponibles[0].nombre });
                                    }
                                  }}
                                  style={{
                                    flex: 1,
                                    padding: '8px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    fontSize: '0.78rem',
                                    fontWeight: 'bold',
                                    cursor: 'pointer',
                                    backgroundColor: marcaModoNuevo === 'existente' ? '#8b5cf6' : '#1f2937',
                                    color: marcaModoNuevo === 'existente' ? 'white' : '#9ca3af'
                                  }}
                                >
                                  Marca Existente
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMarcaModoNuevo('nueva');
                                    setFormNuevoModelo({ ...formNuevoModelo, marca: '' });
                                  }}
                                  style={{
                                    flex: 1,
                                    padding: '8px',
                                    borderRadius: '8px',
                                    border: 'none',
                                    fontSize: '0.78rem',
                                    fontWeight: 'bold',
                                    cursor: 'pointer',
                                    backgroundColor: marcaModoNuevo === 'nueva' ? '#8b5cf6' : '#1f2937',
                                    color: marcaModoNuevo === 'nueva' ? 'white' : '#9ca3af'
                                  }}
                                >
                                  + Nueva Marca
                                </button>
                              </div>
                            )}

                            {marcaModoNuevo === 'existente' && marcasDisponibles.length > 0 ? (
                              <select
                                value={formNuevoModelo.marca}
                                onChange={(e) => setFormNuevoModelo({ ...formNuevoModelo, marca: e.target.value })}
                                required
                                style={{
                                  width: '100%',
                                  padding: '12px 14px',
                                  backgroundColor: '#111827',
                                  border: '1px solid #374151',
                                  borderRadius: '10px',
                                  color: 'white',
                                  fontSize: '0.9rem',
                                  outline: 'none',
                                  cursor: 'pointer'
                                }}
                              >
                                {marcasDisponibles.map(m => (
                                  <option key={m.nombre} value={m.nombre}>
                                    {m.nombre} ({m.modelos.length} modelos)
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                required
                                placeholder="Nombre de la marca (ej: Xiaomi, Apple, Motorola)..."
                                value={formNuevoModelo.marca}
                                onChange={(e) => setFormNuevoModelo({ ...formNuevoModelo, marca: e.target.value })}
                                style={{
                                  width: '100%',
                                  padding: '12px 14px',
                                  backgroundColor: '#111827',
                                  border: '1px solid #374151',
                                  borderRadius: '10px',
                                  color: 'white',
                                  fontSize: '0.9rem',
                                  outline: 'none'
                                }}
                              />
                            )}
                          </div>

                          {/* Nombre del Modelo */}
                          <div>
                            <label style={{ display: 'block', color: '#cbd5e1', fontSize: '0.82rem', fontWeight: 'bold', marginBottom: '8px' }}>
                              Nombre del Modelo
                            </label>
                            <input
                              required
                              placeholder="Ej: POCO X3 Pro, Galaxy A52, iPhone 13..."
                              value={formNuevoModelo.nombre}
                              onChange={(e) => setFormNuevoModelo({ ...formNuevoModelo, nombre: e.target.value })}
                              style={{
                                width: '100%',
                                padding: '12px 14px',
                                backgroundColor: '#111827',
                                border: '1px solid #374151',
                                borderRadius: '10px',
                                color: 'white',
                                fontSize: '0.9rem',
                                outline: 'none'
                              }}
                            />
                          </div>

                          {/* Botones de Acción */}
                          <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                            <button
                              type="button"
                              onClick={() => setModalNuevoDispositivoAbierto(false)}
                              style={{
                                flex: 1,
                                padding: '11px',
                                borderRadius: '10px',
                                border: '1px solid #374151',
                                background: '#1f2937',
                                color: '#9ca3af',
                                fontWeight: 'bold',
                                cursor: 'pointer',
                                fontSize: '0.85rem'
                              }}
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              style={{
                                flex: 2,
                                padding: '11px',
                                borderRadius: '10px',
                                border: 'none',
                                background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
                                color: 'white',
                                fontWeight: 'bold',
                                cursor: 'pointer',
                                fontSize: '0.85rem',
                                boxShadow: '0 4px 15px rgba(139, 92, 246, 0.4)'
                              }}
                            >
                              Crear y Abrir Mediciones
                            </button>
                          </div>
                        </form>
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- MODAL FULLSCREEN: VISOR DE PINES FPC --- */}
      <AnimatePresence>
        {modalFpcAbierto && fpcActivo && modeloActivo && (
          <motion.div className="no-print" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#0a0b0f', zIndex: 2500, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '10px 20px', borderBottom: '1px solid #374151', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#111827', flexShrink: 0, flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <button onClick={() => setModalFpcAbierto(false)} style={{ background: 'none', border: 'none', color: '#8b5cf6', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '4px' }}><ArrowLeft size={22} /></button>
                <Cpu size={20} color="#8b5cf6" />
                <span style={{ color: 'white', fontWeight: 'bold', fontSize: '1.1rem' }}>{fpcActivo.nombre}</span>
                <span style={{ fontSize: '0.7rem', padding: '3px 8px', borderRadius: '12px', background: '#1f2937', color: '#9ca3af', fontWeight: 'bold' }}>{fpcActivo.pines.length} PINES</span>
              </div>
              <div className="fpc-tools" style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '5px', backgroundColor: '#1a1a1a', padding: '4px', borderRadius: '8px', alignItems: 'center' }}>
                  <BotonesImagenFPC />
                  <button
                    onClick={() => {
                      if (modoFpc === 'diagnostico') {
                        alert("🔒 La placa de referencia está protegida en modo Diagnóstico. Para modificar la cantidad de pines o la estructura del conector, pasa a modo 'Grabar'.");
                        return;
                      }
                      editarPinesFpcActivo();
                    }}
                    style={{ padding: '6px 10px', borderRadius: '6px', border: 'none', background: 'transparent', color: modoFpc === 'diagnostico' ? '#6b7280' : '#eab308', fontWeight: 'bold', cursor: modoFpc === 'diagnostico' ? 'not-allowed' : 'pointer', marginLeft: '5px' }}
                    title={modoFpc === 'diagnostico' ? 'Bloqueado en modo diagnóstico' : 'Editar número de pines'}
                  >
                    ✏️ Pines
                  </button>
                  {cambiosPendientesFpc && modoFpc === 'crear' && (
                    <button onClick={() => { descartarCambiosFpc(); setFpcActivo(prev => prev ? { ...prev } : null); }} style={{ padding: '6px 10px', borderRadius: '6px', border: '1px dashed #6b7280', background: 'transparent', color: '#9ca3af', fontWeight: 'bold', cursor: 'pointer', fontSize: '0.65rem' }}>↩ Descartar</button>
                  )}
                  <button
                    onClick={() => {
                      if (modoFpc === 'diagnostico') {
                        alert("🔒 No se puede eliminar el FPC de referencia durante un diagnóstico.");
                        return;
                      }
                      eliminarFpcActivo();
                      setModalFpcAbierto(false);
                    }}
                    style={{ padding: '6px 10px', borderRadius: '6px', border: 'none', background: 'transparent', color: modoFpc === 'diagnostico' ? '#6b7280' : '#ef4444', fontWeight: 'bold', cursor: modoFpc === 'diagnostico' ? 'not-allowed' : 'pointer' }}
                    title={modoFpc === 'diagnostico' ? 'Bloqueado en modo diagnóstico' : 'Eliminar FPC'}
                  >
                    🗑️
                  </button>
                </div>
                <div style={{ display: 'flex', gap: '5px', backgroundColor: '#1a1a1a', padding: '4px', borderRadius: '8px', flexWrap: 'wrap' }}>
                  <button onClick={() => setEscalaFpc('diodo')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaFpc === 'diodo' ? '#8b5cf6' : 'transparent', color: escalaFpc === 'diodo' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Diodo</button>
                  <button onClick={() => setEscalaFpc('ua')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaFpc === 'ua' ? '#10b981' : 'transparent', color: escalaFpc === 'ua' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>uA</button>
                  <button onClick={() => setEscalaFpc('amperio')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaFpc === 'amperio' ? '#f59e0b' : 'transparent', color: escalaFpc === 'amperio' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Amperios</button>
                  <button onClick={() => setEscalaFpc('voltio')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaFpc === 'voltio' ? '#ef4444' : 'transparent', color: escalaFpc === 'voltio' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Voltios</button>
                  <button onClick={() => setEscalaFpc('ohmio')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaFpc === 'ohmio' ? '#a855f7' : 'transparent', color: escalaFpc === 'ohmio' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Ohmios</button>
                </div>
                <div style={{ display: 'flex', gap: '5px', backgroundColor: '#1a1a1a', padding: '4px', borderRadius: '8px' }}>
                  <button
                    onClick={() => {
                      if (modoFpc === 'diagnostico') {
                        const tieneValores = fpcActivo?.pines?.some(p => p.valorSano && p.valorSano !== '---');
                        if (tieneValores) {
                          if (!window.confirm("⚠️ Estás a punto de entrar al modo 'Grabar Referencia'. Las mediciones que tomes actualizarán los valores de la placa buena (Golden Master). ¿Deseas continuar?")) {
                            return;
                          }
                        }
                      }
                      setModoFpc('crear');
                    }}
                    style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: modoFpc === 'crear' ? '#8b5cf6' : 'transparent', color: modoFpc === 'crear' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}
                    title="Grabar mediciones de placa buena de referencia"
                  >
                    Grabar Placa Buena
                  </button>
                  <button
                    onClick={() => setModoFpc('diagnostico')}
                    style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: modoFpc === 'diagnostico' ? '#ef4444' : 'transparent', color: modoFpc === 'diagnostico' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}
                    title="Diagnosticar placa averiada y contrastar contra la buena"
                  >
                    Diagnóstico
                  </button>
                </div>
                {modoFpc === 'crear' ? (
                  <button
                    onClick={sincronizarFpcAhora}
                    disabled={guardandoFpc}
                    style={{
                      background: cambiosPendientesFpc ? '#f59e0b' : '#10b981',
                      color: 'white',
                      border: 'none',
                      padding: '8px 16px',
                      borderRadius: '8px',
                      fontWeight: 'bold',
                      cursor: guardandoFpc ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '0.8rem',
                      boxShadow: cambiosPendientesFpc
                        ? '0 0 15px rgba(245, 158, 11, 0.4)'
                        : '0 0 10px rgba(16, 185, 129, 0.3)',
                      transition: 'all 0.3s'
                    }}
                    title={cambiosPendientesFpc ? 'Hay cambios sin guardar en la nube' : 'Todo está sincronizado'}
                  >
                    <Save size={16} />
                    {guardandoFpc ? 'GUARDANDO...' : (cambiosPendientesFpc ? 'GUARDAR REFERENCIA' : 'REFERENCIA EN NUBE')}
                  </button>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '8px', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', color: '#10b981', fontSize: '0.75rem', fontWeight: 'bold' }}>
                    <Shield size={14} /> Golden Lock Activo
                  </div>
                )}
                <button onClick={() => setModalFpcAbierto(false)} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', cursor: 'pointer', padding: '8px', borderRadius: '8px', display: 'flex', alignItems: 'center' }}><X size={20} /></button>
              </div>
            </div>
            <div style={{ padding: '10px 20px', flexShrink: 0 }}>
              <VisorHUD
                valor={lecturaUsb.valor}
                unidad={lecturaUsb.unidad}
                prefijo={lecturaUsb.prefijo}
                modoKey={lecturaUsb.modoKey}
                enviarCmdDmmFn={(cmd) => enviarComandoDMM(dispositivoUsb, cmd)}
                conectado={usbConectado}
                conectarFn={conectarMultimetroUSB}
                desconectarFn={desconectarMultimetroUSB}
                vozActiva={vozActiva}
                toggleVozFn={toggleVoz}
                autoHoldActivo={autoHoldActivo}
                toggleAutoHoldFn={() => setAutoHoldActivo(!autoHoldActivo)}
                capturarFn={avanzarPinMagico}
                escalaActiva={escalaFpc}
                setEscalaFn={setEscalaFpc}
                onDesacoplarFn={(modo = 'pip') => {
                  setMultimetroModoDesacoplado(modo);
                  setMultimetroDesacoplado(true);
                }}
                onDesacoplarDualFn={(modo = 'pip') => {
                  setSuiteDualModoDesacoplado(modo);
                  setSuiteDualDesacoplada(true);
                }}
                maxVal={maxLecturaUsb}
                minVal={minLecturaUsb}
                resetMaxMinFn={resetMaxMinLectura}
                mostrarOscilogramaBtn={false}
              />
            </div>
            <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '0 20px 20px 20px' }}>
              <FPCInteligente
                pines={fpcActivo.pines}
                setPines={(updater) => {
                  const arrNuevo = typeof updater === 'function' ? updater(fpcActivo.pines) : updater;
                  const fpcMod = { ...fpcActivo, pines: arrNuevo }; setFpcActivo(fpcMod);
                  setModeloActivo(prev => ({ ...prev, fpcs: prev.fpcs.map(f => f.id === fpcMod.id ? fpcMod : f) }));
                }}
                pinActivo={pinActivoFpc}
                setPinActivo={setPinActivoFpc}
                modo={modoFpc}
                setModo={setModoFpc}
                escala={escalaFpc}
                lecturaEnVivo={lecturaUsb.valor}
                tiposCustom={tiposCustom}
                setTiposCustom={setTiposCustom}
                onGuardar={sincronizarFpcAhora}
                cambiosPendientes={cambiosPendientesFpc}
                guardando={guardandoFpc}
                ultimaSincronizacion={ultimaSincFpc}
                onRegistrarOL={() => avanzarPinMagico('OL')}
                nombreFpc={fpcActivo.nombre}
                fpcId={fpcActivo.id}
                marca={modeloActivo?.marca || ''}
                modeloNombre={modeloActivo?.nombre || ''}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- MODAL FULLSCREEN: VISOR DE PINES IC / BGA --- */}
      <AnimatePresence>
        {modalIcAbierto && icActivo && modeloActivo && (
          <motion.div className="no-print" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#0a0b0f', zIndex: 2500, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '10px 20px', borderBottom: '1px solid #374151', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#111827', flexShrink: 0, flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <button onClick={() => setModalIcAbierto(false)} style={{ background: 'none', border: 'none', color: '#ec4899', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '4px' }}><ArrowLeft size={22} /></button>
                <Cpu size={20} color="#ec4899" />
                <span style={{ color: 'white', fontWeight: 'bold', fontSize: '1.1rem' }}>{icActivo.nombre}</span>
                <span style={{ fontSize: '0.7rem', padding: '3px 8px', borderRadius: '12px', background: '#1f2937', color: '#9ca3af', fontWeight: 'bold' }}>{icActivo.filas}x{icActivo.columnas} PADS</span>
              </div>
              <div className="fpc-tools" style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '5px', backgroundColor: '#1a1a1a', padding: '4px', borderRadius: '8px', alignItems: 'center' }}>
                  <BotonesImagenIC />
                  {cambiosPendientesIc && (
                    <button onClick={() => { descartarCambiosIc(); setIcActivo(prev => prev ? { ...prev } : null); }} style={{ padding: '6px 10px', borderRadius: '6px', border: '1px dashed #6b7280', background: 'transparent', color: '#9ca3af', fontWeight: 'bold', cursor: 'pointer', fontSize: '0.65rem' }}>↩ Descartar</button>
                  )}
                  <button onClick={() => { eliminarIcActivo(); setModalIcAbierto(false); }} style={{ padding: '6px 10px', borderRadius: '6px', border: 'none', background: 'transparent', color: '#ef4444', fontWeight: 'bold', cursor: 'pointer' }}>🗑️ Eliminar IC</button>
                </div>
                <div style={{ display: 'flex', gap: '5px', backgroundColor: '#1a1a1a', padding: '4px', borderRadius: '8px', flexWrap: 'wrap' }}>
                  <button onClick={() => setEscalaIc('diodo')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaIc === 'diodo' ? '#ec4899' : 'transparent', color: escalaIc === 'diodo' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Diodo</button>
                  <button onClick={() => setEscalaIc('ua')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaIc === 'ua' ? '#10b981' : 'transparent', color: escalaIc === 'ua' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>uA</button>
                  <button onClick={() => setEscalaIc('amperio')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaIc === 'amperio' ? '#f59e0b' : 'transparent', color: escalaIc === 'amperio' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Amperios</button>
                  <button onClick={() => setEscalaIc('voltio')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaIc === 'voltio' ? '#ef4444' : 'transparent', color: escalaIc === 'voltio' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Voltios</button>
                  <button onClick={() => setEscalaIc('ohmio')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: escalaIc === 'ohmio' ? '#a855f7' : 'transparent', color: escalaIc === 'ohmio' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Ohmios</button>
                </div>
                <div style={{ display: 'flex', gap: '5px', backgroundColor: '#1a1a1a', padding: '4px', borderRadius: '8px' }}>
                  <button onClick={() => setModoIc('crear')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: modoIc === 'crear' ? '#ec4899' : 'transparent', color: modoIc === 'crear' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Grabar</button>
                  <button onClick={() => setModoIc('diagnostico')} style={{ padding: '6px 12px', borderRadius: '6px', border: 'none', background: modoIc === 'diagnostico' ? '#ef4444' : 'transparent', color: modoIc === 'diagnostico' ? 'white' : 'gray', fontWeight: 'bold', cursor: 'pointer' }}>Diagnóstico</button>
                </div>
                <button
                  onClick={sincronizarIcAhora}
                  disabled={guardandoIc}
                  style={{
                    background: cambiosPendientesIc ? '#f59e0b' : '#10b981',
                    color: 'white',
                    border: 'none',
                    padding: '8px 16px',
                    borderRadius: '8px',
                    fontWeight: 'bold',
                    cursor: guardandoIc ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.8rem',
                    boxShadow: cambiosPendientesIc
                      ? '0 0 15px rgba(245, 158, 11, 0.4)'
                      : '0 0 10px rgba(16, 185, 129, 0.3)',
                    transition: 'all 0.3s'
                  }}
                  title={cambiosPendientesIc ? 'Hay cambios sin guardar en la nube' : 'Todo está sincronizado'}
                >
                  <Save size={16} />
                  {guardandoIc ? 'GUARDANDO...' : (cambiosPendientesIc ? 'SINCRONIZAR AHORA' : 'GUARDADO EN NUBE')}
                </button>
                <button onClick={() => setModalIcAbierto(false)} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', cursor: 'pointer', padding: '8px', borderRadius: '8px', display: 'flex', alignItems: 'center' }}><X size={20} /></button>
              </div>
            </div>
            <div style={{ padding: '10px 20px', flexShrink: 0 }}>
              <VisorHUD
                valor={lecturaUsb.valor}
                unidad={lecturaUsb.unidad}
                prefijo={lecturaUsb.prefijo}
                modoKey={lecturaUsb.modoKey}
                enviarCmdDmmFn={(cmd) => enviarComandoDMM(dispositivoUsb, cmd)}
                conectado={usbConectado}
                conectarFn={conectarMultimetroUSB}
                desconectarFn={desconectarMultimetroUSB}
                vozActiva={vozActiva}
                toggleVozFn={toggleVoz}
                autoHoldActivo={autoHoldActivo}
                toggleAutoHoldFn={() => setAutoHoldActivo(!autoHoldActivo)}
                capturarFn={avanzarPinMagico}
                escalaActiva={escalaIc}
                setEscalaFn={setEscalaIc}
                onDesacoplarFn={(modo = 'pip') => {
                  setMultimetroModoDesacoplado(modo);
                  setMultimetroDesacoplado(true);
                }}
                onDesacoplarDualFn={(modo = 'pip') => {
                  setSuiteDualModoDesacoplado(modo);
                  setSuiteDualDesacoplada(true);
                }}
                maxVal={maxLecturaUsb}
                minVal={minLecturaUsb}
                resetMaxMinFn={resetMaxMinLectura}
                mostrarOscilogramaBtn={false}
              />
            </div>
            <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '0 20px 20px 20px' }}>
              <ICInteligente
                ic={icActivo}
                setPines={(updater) => {
                  const arrNuevo = typeof updater === 'function' ? updater(icActivo.pines) : updater;
                  const icMod = { ...icActivo, pines: arrNuevo }; setIcActivo(icMod);
                  setModeloActivo(prev => ({ ...prev, ics: (prev.ics || []).map(i => i.id === icMod.id ? icMod : i) }));
                }}
                padActivo={padActivoIc}
                setPadActivo={setPadActivoIc}
                modo={modoIc}
                escala={escalaIc}
                lecturaEnVivo={lecturaUsb.valor}
                tiposCustom={tiposCustom}
                setTiposCustom={setTiposCustom}
                onGuardar={sincronizarIcAhora}
                cambiosPendientes={cambiosPendientesIc}
                guardando={guardandoIc}
                ultimaSincronizacion={ultimaSincIc}
                onRegistrarOL={() => avanzarPinMagico('OL')}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- MODAL FULLSCREEN: BOARDVIEW PRO (MAPEO SMD / CALCADO) --- */}
      <AnimatePresence>
        {modalBoardviewAbierto && modeloActivo && (
          <motion.div className="no-print" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#0a0b0f', zIndex: 2500, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ flex: 1, overflow: 'hidden', padding: 0 }}>
              <VisorMapeoPCB
                fullscreen
                nombreModelo={`${modeloActivo.marca || ''} ${modeloActivo.nombre || ''}`.trim()}
                modeloId={modeloActivo.id}
                puedeEditar={puedeEditarHardware}
                modoInicial={modoInicialBoardview}
                onCerrar={() => {
                  setModalBoardviewAbierto(false);
                  setSectorInicialBoardviewOverride(null);
                }}
                sectoresIniciales={modeloActivo.boardviewSectores || null}
                componentesIniciales={modeloActivo.boardviewComponentes || []}
                imagenPlacaInicial={modeloActivo.boardviewImagenPlacaCaraA || modeloActivo.boardviewImagenPlaca || modeloActivo.imgPlaca}
                imagenPlacaCaraBInicial={modeloActivo.boardviewImagenPlacaCaraB || ''}
                sectorInicial={sectorInicialBoardviewOverride || modeloActivo.boardviewSector || 'Placa Completa'}
                imagenEsquemaInicial={modeloActivo.boardviewImagenEsquema || modeloActivo.imgEsquema}
                fpcs={modeloActivo?.fpcs || []}
                fpcBateria={modeloActivo?.fpcBateria || null}
                usbConectado={usbConectado}
                onConectarUsb={conectarMultimetroUSB}
                onDesconectarUsb={desconectarMultimetroUSB}
                onCambios={(payload) => {
                  if (payload && typeof payload === 'object') {
                    setModeloActivo(prev => ({
                      ...prev,
                      ...(payload.sectores !== undefined ? { boardviewSectores: payload.sectores } : {}),
                      ...(payload.componentes !== undefined ? { boardviewComponentes: payload.componentes } : {}),
                      ...(payload.imagenPlacaCaraA !== undefined ? { boardviewImagenPlacaCaraA: payload.imagenPlacaCaraA } : {}),
                      ...(payload.imagenPlacaCaraB !== undefined ? { boardviewImagenPlacaCaraB: payload.imagenPlacaCaraB } : {}),
                      ...(payload.imagenEsquema !== undefined ? { boardviewImagenEsquema: payload.imagenEsquema } : {}),
                      ...(payload.sector !== undefined ? { boardviewSector: payload.sector } : {})
                    }));
                  }
                }}
                lecturaEnVivo={lecturaUsb.valor}
                unidadLectura={lecturaUsb.unidad}
                escala={escalaIc}
                onCambiarEscala={(nuevaEscala) => setEscalaIc(nuevaEscala)}
                tiposCustom={tiposCustom}
                setTiposCustom={setTiposCustom}
                guardando={guardandoBoardview || autoGuardandoBoardview}
                cambiosPendientes={cambiosPendientesBoardview}
                ultimaSincronizacion={ultimaSincBoardview}
                onGuardar={guardarBoardviewDB}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- VISUALIZADOR DE IMAGENES (PLACA O ESQUEMA) --- */}
      <AnimatePresence>
        {imagenFpcVisible && (fpcActivo || icActivo || (modeloActivo && modeloActivo.fpcBateria)) && (
          (() => {
            const esIc = tipoImagenViendo.endsWith('_ic');
            const esBateria = tipoImagenViendo.endsWith('_bateria');
            const itemActivo = esIc ? icActivo : (esBateria ? modeloActivo.fpcBateria : fpcActivo);
            if (!itemActivo) return null;
            const tipoLimpio = esIc ? tipoImagenViendo.replace('_ic', '') : (esBateria ? tipoImagenViendo.replace('_bateria', '') : tipoImagenViendo);
            const imgPlaca = itemActivo.imgPlaca || '';
            const imgEsquema = itemActivo.imgEsquema || '';
            const urlImg = tipoLimpio === 'placa' ? imgPlaca : imgEsquema;
            const colorBorde = tipoLimpio === 'placa' ? '#3b82f6' : '#8b5cf6';
            const tituloText = `Vista: ${tipoLimpio === 'placa' ? (esIc ? 'Ubicación IC en Placa' : 'Placa Base') : (esIc ? 'Datasheet del IC' : 'Esquemático')} (${itemActivo.nombre})`;

            return (
              <motion.div className="no-print" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.9)', zIndex: 3000, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px' }} onClick={() => setImagenFpcVisible(false)}>
                <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} exit={{ scale: 0.8 }} style={{ width: '95vw', maxWidth: '1000px', height: '80vh', backgroundColor: '#111827', borderRadius: '1.5rem', display: 'flex', flexDirection: 'column', overflow: 'hidden', border: `2px solid ${colorBorde}` }} onClick={(e) => e.stopPropagation()}>
                  <div style={{ padding: '15px 20px', borderBottom: '1px solid #374151', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {tipoLimpio === 'placa' ? <ImageIcon size={20} color="#3b82f6" /> : <Map size={20} color="#8b5cf6" />}
                      <span style={{ color: 'white', fontWeight: 'bold' }}>{tituloText}</span>
                    </div>
                    <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                      {imgPlaca && imgEsquema && (
                        <div style={{ display: 'flex', gap: '5px', backgroundColor: '#1a1a1a', padding: '4px', borderRadius: '8px' }}>
                          <button onClick={() => setTipoImagenViendo(esIc ? 'placa_ic' : (esBateria ? 'placa_bateria' : 'placa'))} style={{ padding: '6px 10px', borderRadius: '6px', border: 'none', background: tipoLimpio === 'placa' ? '#3b82f6' : 'transparent', color: tipoLimpio === 'placa' ? 'white' : '#9ca3af', fontWeight: 'bold', cursor: 'pointer', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}><ImageIcon size={14} /> Placa</button>
                          <button onClick={() => setTipoImagenViendo(esIc ? 'esquema_ic' : (esBateria ? 'esquema_bateria' : 'esquema'))} style={{ padding: '6px 10px', borderRadius: '6px', border: 'none', background: tipoLimpio === 'esquema' ? '#8b5cf6' : 'transparent', color: tipoLimpio === 'esquema' ? 'white' : '#9ca3af', fontWeight: 'bold', cursor: 'pointer', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}><Map size={14} /> {esIc ? 'Datasheet' : 'Esquema'}</button>
                        </div>
                      )}
                      <button onClick={() => { setImagenFpcVisible(false); setTimeout(() => { if (esIc) { editarUbicacionIc(tipoLimpio); } else if (esBateria) { editarUbicacionFpcBateria(tipoLimpio); } else { editarUbicacionFpc(tipoLimpio); } }, 300); }} style={{ background: 'transparent', border: 'none', color: '#eab308', cursor: 'pointer', fontWeight: 'bold' }}>Cambiar Foto</button>
                      <button onClick={() => setImagenFpcVisible(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={24} color="white" /></button>
                    </div>
                  </div>
                  <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', padding: '10px', backgroundColor: '#000' }}>
                    <img src={urlImg} alt={`Vista ${tipoLimpio}`} referrerPolicy="no-referrer" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                  </div>
                </motion.div>
              </motion.div>
            );
          })()
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mostrarAdmin && !libreriaVisible && (
          <motion.div className="no-print" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={estilos.modalOverlay}>
            <motion.div initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ ...estilos.modalCard, ...t.fondoPrincipal, ...t.bordeFantasma, width: '100%', maxWidth: '800px' }}>
              <div style={estilos.modalHeader}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {vistaAdmin === 'formulario' && <button onClick={() => setVistaAdmin('lista')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#0058bc' }}><ArrowLeft size={20} /></button>}
                  <h3 style={{ margin: 0, ...t.textoPrincipal }}>⚙️ Editor de Flujos (Admin)</h3>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                  {estaAutenticado && <button onClick={cerrarSesion} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}><LogOut size={20} /></button>}
                  <button onClick={() => setMostrarAdmin(false)} style={estilos.btnCerrar}><X size={24} /></button>
                </div>
              </div>

              {vistaAdmin === 'login' && (
                <div style={estilos.modalBody}>
                  <form onSubmit={iniciarSesion} style={{ display: 'flex', flexDirection: 'column', gap: '15px', maxWidth: '400px', margin: '0 auto', marginTop: '40px' }}>
                    <h2 style={{ textAlign: 'center', ...t.textoPrincipal }}>Acceso Privado</h2>
                    <div><label style={estilos.labelForm}>Correo</label><input required type="email" style={estilos.inputLigero} value={emailAdmin} onChange={(e) => setEmailAdmin(e.target.value)} /></div>
                    <div><label style={estilos.labelForm}>Contraseña</label><input required type="password" style={estilos.inputLigero} value={passAdmin} onChange={(e) => setPassAdmin(e.target.value)} /></div>
                    {errorLogin && <p style={{ color: '#ef4444', fontWeight: 'bold', textAlign: 'center' }}>{errorLogin}</p>}
                    <button type="submit" style={{ ...estilos.btnPrimarioGuardar, justifyContent: 'center', padding: '15px' }}>Entrar al Sistema</button>
                  </form>
                </div>
              )}

              {vistaAdmin === 'lista' && (
                <div style={estilos.modalBody}>
                  <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
                    <button onClick={prepararNuevoPaso} style={estilos.btnPrimarioGuardar}>+ Nueva Pregunta / Paso</button>
                  </div>
                  <div style={estilos.listaContainer}>
                    {listaPasos.length > 0 ? (
                      listaPasos.map(paso => (
                        <div key={paso.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px', borderBottom: t.bordeFantasma.border }}>
                          <div><strong style={{ color: '#0058bc' }}>{paso.id}</strong><br /><span style={{ fontSize: '0.8rem', color: t.textoSutil.color }}>{paso.pregunta}</span></div>
                          <div style={{ display: 'flex', gap: '5px' }}>
                            <button onClick={() => editarPaso(paso)} style={{ background: 'transparent', border: 'none', color: '#eab308', cursor: 'pointer' }}><Edit size={18} /></button>
                            <button onClick={() => eliminarPaso(paso.id)} style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer' }}><Trash2 size={18} /></button>
                          </div>
                        </div>
                      ))
                    ) : <p>Cargando pasos...</p>}
                  </div>
                </div>
              )}

              {vistaAdmin === 'formulario' && (
                <div style={estilos.modalBody}>
                  <label style={estilos.labelForm}>ID Único</label>
                  <input style={estilos.inputLigero} value={formId} onChange={(e) => setFormId(e.target.value.toLowerCase().replace(/\s+/g, '_'))} readOnly={formId === 'inicio'} />
                  <label style={{ ...estilos.labelForm, marginTop: '15px', display: 'block' }}>Pregunta Principal</label>
                  <textarea style={{ ...estilos.inputLigero, minHeight: '60px' }} value={formPregunta} onChange={(e) => setFormPregunta(e.target.value)} />

                  <div style={{ ...estilos.opcionesContainer, backgroundColor: 'rgba(139, 92, 246, 0.05)', border: '1px solid rgba(139, 92, 246, 0.2)' }}>
                    <h4 style={{ ...t.textoPrincipal, margin: '0 0 10px 0', display: 'flex', alignItems: 'center', gap: '6px', color: '#8b5cf6' }}><Camera size={18} /> Imagen / Plano</h4>
                    <input style={estilos.inputLigero} type="text" placeholder="URL de la imagen..." value={formImgUrl} onChange={(e) => setFormImgUrl(e.target.value)} />
                    <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                      <button onClick={(e) => { e.preventDefault(); setFormImgTipo('microscopio') }} style={{ flex: 1, padding: '8px', borderRadius: '8px', border: 'none', backgroundColor: formImgTipo === 'microscopio' ? '#8b5cf6' : 'rgba(0,0,0,0.05)', color: formImgTipo === 'microscopio' ? 'white' : t.textoSutil.color, cursor: 'pointer' }}>📸 Foto</button>
                      <button onClick={(e) => { e.preventDefault(); setFormImgTipo('esquema') }} style={{ flex: 1, padding: '8px', borderRadius: '8px', border: 'none', backgroundColor: formImgTipo === 'esquema' ? '#8b5cf6' : 'rgba(0,0,0,0.05)', color: formImgTipo === 'esquema' ? 'white' : t.textoSutil.color, cursor: 'pointer' }}>🗺️ Plano</button>
                    </div>
                  </div>

                  <div style={{ ...estilos.opcionesContainer, backgroundColor: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                    <h4 style={{ ...t.textoPrincipal, margin: '0 0 10px 0', display: 'flex', alignItems: 'center', gap: '6px', color: '#ef4444' }}><Monitor size={18} /> Video de YouTube</h4>
                    <input style={estilos.inputLigero} type="text" placeholder="Enlace del video..." value={formVideoUrl} onChange={(e) => setFormVideoUrl(e.target.value)} />
                  </div>

                  <div style={{ ...estilos.opcionesContainer, backgroundColor: 'rgba(234, 179, 8, 0.05)', border: '1px solid rgba(234, 179, 8, 0.2)' }}>
                    <h4 style={{ ...t.textoPrincipal, margin: '0 0 10px 0', color: '#eab308', display: 'flex', alignItems: 'center', gap: '6px' }}><Lightbulb size={18} /> Wiki Técnica (Tips)</h4>
                    {formTabsNota.map((tab, index) => (
                      <div key={index} style={{ display: 'flex', flexDirection: 'column', gap: '5px', marginBottom: '15px', padding: '10px', backgroundColor: 'rgba(0,0,0,0.02)', borderRadius: '8px' }}>
                        <div style={{ display: 'flex', gap: '10px' }}>
                          <input style={{ ...estilos.inputLigero, flex: 1, fontWeight: 'bold' }} placeholder="Título (Ej: Teoría, Precaución)" value={tab.titulo} onChange={(e) => { const n = [...formTabsNota]; n[index].titulo = e.target.value; setFormTabsNota(n); }} />
                          <button onClick={(e) => { e.preventDefault(); const n = [...formTabsNota]; n.splice(index, 1); setFormTabsNota(n); }} style={{ color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer' }}><Trash2 size={18} /></button>
                        </div>
                        <textarea style={{ ...estilos.inputLigero, minHeight: '60px' }} placeholder="Contenido del tip..." value={tab.contenido} onChange={(e) => { const n = [...formTabsNota]; n[index].contenido = e.target.value; setFormTabsNota(n); }} />
                      </div>
                    ))}
                    <button onClick={(e) => { e.preventDefault(); setFormTabsNota([...formTabsNota, { titulo: 'Nueva Pestaña', contenido: '' }]); }} style={{ background: 'transparent', border: 'none', color: '#0058bc', fontWeight: 'bold', cursor: 'pointer' }}>+ Agregar Tip</button>
                  </div>

                  <div style={{ ...estilos.opcionesContainer, backgroundColor: 'rgba(249, 115, 22, 0.05)', border: '1px solid rgba(249, 115, 22, 0.2)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <input type="checkbox" id="esFallaSerie" checked={formEsFallaSerie} onChange={(e) => setFormEsFallaSerie(e.target.checked)} />
                      <label htmlFor="esFallaSerie" style={{ ...t.textoPrincipal, fontWeight: 'bold', color: '#f97316', display: 'flex', alignItems: 'center', gap: '5px' }}><Flame size={18} /> Mostrar en Menú Principal (Falla Crónica)</label>
                    </div>
                    {formEsFallaSerie && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                        <input style={estilos.inputLigero} type="text" placeholder="Título corto (Ej: POCO X3 Pro)" value={formTituloSerie} onChange={(e) => setFormTituloSerie(e.target.value)} />
                        <input style={estilos.inputLigero} type="text" placeholder="Descripción breve" value={formDescSerie} onChange={(e) => setFormDescSerie(e.target.value)} />
                      </div>
                    )}
                  </div>

                  <div style={estilos.checkboxGroup}>
                    <input type="checkbox" id="esFinal" checked={formEsFinal} onChange={(e) => setFormEsFinal(e.target.checked)} />
                    <label htmlFor="esFinal" style={{ fontWeight: 'bold', ...t.textoPrincipal }}>¿Este paso es el final del diagnóstico?</label>
                  </div>

                  {!formEsFinal && (
                    <div style={{ marginTop: '15px' }}>
                      <h4 style={t.textoPrincipal}>Botones de Respuesta (Rutas):</h4>
                      {formOpciones.map((op, i) => (
                        <div key={i} style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
                          <input style={estilos.inputLigero} placeholder="Texto del botón (Ej: Sí)" value={op.texto} onChange={e => handleCambioOpcion(i, 'texto', e.target.value)} />
                          <input style={estilos.inputLigero} placeholder="ID Siguiente (Ej: revisar_bateria)" value={op.siguientePaso} onChange={e => handleCambioOpcion(i, 'siguientePaso', e.target.value.replace(/\s+/g, '_').toLowerCase())} />
                          <button onClick={() => handleQuitarOpcion(i)} style={{ background: 'none', border: 'none', color: 'red', cursor: 'pointer' }}><Trash2 size={18} /></button>
                        </div>
                      ))}
                      <button onClick={handleAgregarOpcion} style={{ color: '#0058bc', background: 'none', border: 'none', fontWeight: 'bold', cursor: 'pointer' }}>+ Agregar ruta</button>
                    </div>
                  )}

                  {mensajeAdmin && <p style={{ color: mensajeAdmin.includes('❌') ? 'red' : 'green', textAlign: 'center', fontWeight: 'bold', marginTop: '15px' }}>{mensajeAdmin}</p>}

                  <button onClick={guardarPasoFirebase} style={{ ...estilos.btnPrimarioGuardar, width: '100%', marginTop: '20px', padding: '15px', justifyContent: 'center' }}>Guardar Paso en la Nube</button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- MODAL 7: TIPS / WIKI TÉCNICA --- */}
      <AnimatePresence>
        {notaVisible && pasoActual?.tabsNota?.length > 0 && (
          <motion.div className="no-print" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={estilos.modalOverlay} onClick={() => setNotaVisible(false)}>
            <motion.div initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ ...estilos.modalCard, ...t.fondoPrincipal, ...t.bordeFantasma, width: '100%', maxWidth: '700px' }} onClick={(e) => e.stopPropagation()}>
              <div style={estilos.modalHeader}>
                <h3 style={{ margin: 0, ...t.textoPrincipal, display: 'flex', alignItems: 'center', gap: '8px' }}><Lightbulb size={20} color="#eab308" /> Wiki Técnica</h3>
                <button onClick={() => setNotaVisible(false)} style={estilos.btnCerrar}><X size={24} /></button>
              </div>
              <div style={{ padding: '15px 20px', borderBottom: '1px solid rgba(0,0,0,0.1)', display: 'flex', gap: '8px', overflowX: 'auto' }}>
                {pasoActual.tabsNota.map((tab, i) => (
                  <button key={i} onClick={() => setTipTabActiva(i)} style={{ padding: '8px 14px', borderRadius: '20px', border: 'none', background: tipTabActiva === i ? '#eab308' : 'rgba(0,0,0,0.05)', color: tipTabActiva === i ? 'white' : t.textoSutil.color, fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap', fontSize: '0.75rem' }}>
                    {tab.titulo}
                  </button>
                ))}
              </div>
              <div style={{ ...estilos.modalBody, maxHeight: '50vh' }}>
                {pasoActual.tabsNota[tipTabActiva] && (
                  <div style={{ whiteSpace: 'pre-wrap', lineHeight: '1.6', fontSize: '0.9rem', ...t.textoPrincipal }}>
                    {pasoActual.tabsNota[tipTabActiva].contenido}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- MODAL 8: VISOR DE IMAGEN (FOTO / PLANO) --- */}
      <AnimatePresence>
        {imgModalVisible && pasoActual?.imgUrl && (
          <motion.div className="no-print" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.95)', zIndex: 3000, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px' }} onClick={() => setImgModalVisible(false)}>
            <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} exit={{ scale: 0.8 }} style={{ width: '95vw', maxWidth: '1000px', height: '80vh', backgroundColor: '#111827', borderRadius: '1.5rem', display: 'flex', flexDirection: 'column', overflow: 'hidden', border: '2px solid #8b5cf6' }} onClick={(e) => e.stopPropagation()}>
              <div style={{ padding: '15px 20px', borderBottom: '1px solid #374151', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'white', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {pasoActual.imgTipo === 'microscopio' ? <Camera size={18} color="#8b5cf6" /> : <Map size={18} color="#8b5cf6" />}
                  {pasoActual.imgTipo === 'microscopio' ? 'Foto de Microscopio' : 'Plano / Esquemático'}
                </span>
                <button onClick={() => setImgModalVisible(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'white' }}><X size={24} /></button>
              </div>
              <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', padding: '10px', backgroundColor: '#000' }}>
                <img src={pasoActual.imgUrl} alt="Imagen de referencia" referrerPolicy="no-referrer" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- MODAL 9: VISOR DE VIDEO --- */}
      <AnimatePresence>
        {videoModalVisible && pasoActual?.videoUrl && (
          <motion.div className="no-print" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.95)', zIndex: 3000, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px' }} onClick={() => setVideoModalVisible(false)}>
            <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} exit={{ scale: 0.8 }} style={{ width: '90vw', maxWidth: '960px', height: '80vh', backgroundColor: '#000', borderRadius: '1.5rem', display: 'flex', flexDirection: 'column', overflow: 'hidden', border: '2px solid #ef4444' }} onClick={(e) => e.stopPropagation()}>
              <div style={{ padding: '15px 20px', borderBottom: '1px solid #374151', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#111827' }}>
                <span style={{ color: 'white', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Play size={18} color="#ef4444" /> Video Tutorial
                </span>
                <button onClick={() => setVideoModalVisible(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'white' }}><X size={24} /></button>
              </div>
              <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' }}>
                <iframe src={obtenerUrlVideo(pasoActual.videoUrl)} title="Video tutorial" style={{ width: '100%', height: '100%', border: 'none' }} allowFullScreen />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- MODAL 10: BITÁCORA (INGRESO DE CASO AVANZADO) --- */}
      <AnimatePresence>
        {bitacoraVisible && (
          <motion.div className="no-print" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={estilos.modalOverlay} onClick={() => setBitacoraVisible(false)}>
            <motion.div initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ ...estilos.modalCard, ...t.fondoPrincipal, ...t.bordeFantasma, width: '100%', maxWidth: '800px', padding: 0, border: 'none', backgroundColor: '#111827' }} onClick={(e) => e.stopPropagation()}>
              <div style={{ position: 'relative' }}>
                <button onClick={() => setBitacoraVisible(false)} style={{ position: 'absolute', top: '16px', right: '20px', zIndex: 1, background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '8px', cursor: 'pointer', color: 'white', display: 'flex', alignItems: 'center', padding: '6px 8px' }}><X size={20} /></button>
                <FormularioIngresoAvanzado formCaso={formCaso} setFormCaso={setFormCaso} guardarBitacora={guardarBitacora} casoEditando={casoEditando} mensajeCaso={mensajeCaso} casosGuardados={casosGuardados} />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- MODAL 11: HISTORIAL DE CASOS --- */}
      <AnimatePresence>
        {historialCasosVisible && (
          <motion.div className="no-print" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={estilos.modalOverlay} onClick={() => setHistorialCasosVisible(false)}>
            <motion.div initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ ...estilos.modalCard, ...t.fondoPrincipal, ...t.bordeFantasma, width: '100%', maxWidth: '800px' }} onClick={(e) => e.stopPropagation()}>
              <div style={estilos.modalHeader}>
                <h3 style={{ margin: 0, ...t.textoPrincipal, display: 'flex', alignItems: 'center', gap: '8px' }}><History size={20} color="#0058bc" /> Historial de Reparaciones</h3>
                <button onClick={() => setHistorialCasosVisible(false)} style={estilos.btnCerrar}><X size={24} /></button>
              </div>
              <div style={estilos.modalBody}>
                {casosGuardados.length === 0 ? (
                  <p style={{ textAlign: 'center', color: t.textoSutil.color, padding: '40px' }}>Aún no hay casos registrados. Usa el botón <strong>INGRESO</strong> para añadir el primero.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {casosGuardados.map(caso => {
                      const tieneUsb = caso.consumoUsb && (caso.consumoUsb.voltaje || caso.consumoUsb.corriente || caso.consumoUsb.comportamiento);
                      const tieneFuente = caso.consumoFuente && (caso.consumoFuente.inicial || caso.consumoFuente.postPower || caso.consumoFuente.comportamiento);
                      const numLineas = (caso.lineasAfectadas || []).length;
                      const numComponentes = (caso.lineasAfectadas || []).reduce((acc, l) => acc + (l.componentes || []).length, 0);
                      const numImagenes = (caso.lineasAfectadas || []).reduce((acc, l) => acc + (l.imagenes || []).length, 0);
                      return (
                        <div key={caso.id} style={{ padding: '14px', borderRadius: '12px', border: t.bordeFantasma.border, ...t.cristalBgItem }}>
                          {/* Header row */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '4px' }}>
                                <span style={{ fontWeight: 'bold', fontSize: '0.9rem', ...t.textoPrincipal }}>{caso.marca} {caso.modelo}</span>
                                <span style={{ fontSize: '0.6rem', color: '#6b7280', backgroundColor: '#1f2937', padding: '2px 8px', borderRadius: '10px' }}>#{caso.id.substring(0, 6).toUpperCase()}</span>
                                <span style={{ fontSize: '0.65rem', color: t.textoSutil.color }}>{new Date(caso.fecha).toLocaleDateString()}</span>
                              </div>
                              <p style={{ fontSize: '0.78rem', color: t.textoSutil.color, margin: '4px 0 8px 0', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{caso.sintomas}</p>
                              {/* Badges de campos avanzados */}
                              <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                                {tieneUsb && (
                                  <span style={{ fontSize: '0.6rem', padding: '2px 7px', borderRadius: '8px', backgroundColor: 'rgba(59,130,246,0.15)', color: '#3b82f6', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '3px' }}>
                                    <Usb size={10} /> USB: {caso.consumoUsb.corriente || caso.consumoUsb.voltaje || '✓'}
                                  </span>
                                )}
                                {tieneFuente && (
                                  <span style={{ fontSize: '0.6rem', padding: '2px 7px', borderRadius: '8px', backgroundColor: 'rgba(249,115,22,0.15)', color: '#f97316', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '3px' }}>
                                    <Zap size={10} /> Fuente: {caso.consumoFuente.inicial || caso.consumoFuente.postPower || '✓'}
                                  </span>
                                )}
                                {numLineas > 0 && (
                                  <span style={{ fontSize: '0.6rem', padding: '2px 7px', borderRadius: '8px', backgroundColor: 'rgba(16,185,129,0.15)', color: '#10b981', fontWeight: 'bold' }}>
                                    ⚡ {numLineas} línea{numLineas !== 1 ? 's' : ''}
                                  </span>
                                )}
                                {numComponentes > 0 && (
                                  <span style={{ fontSize: '0.6rem', padding: '2px 7px', borderRadius: '8px', backgroundColor: 'rgba(139,92,246,0.15)', color: '#8b5cf6', fontWeight: 'bold' }}>
                                    🔧 {numComponentes} comp.
                                  </span>
                                )}
                                {numImagenes > 0 && (
                                  <span style={{ fontSize: '0.6rem', padding: '2px 7px', borderRadius: '8px', backgroundColor: 'rgba(236,72,153,0.15)', color: '#ec4899', fontWeight: 'bold' }}>
                                    📸 {numImagenes} img.
                                  </span>
                                )}
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                              <button onClick={() => { setFormCaso({ marca: caso.marca, modelo: caso.modelo, tecnico: caso.tecnico || 'Marshall Cell', sintomas: caso.sintomas, protocolo: caso.protocolo || '', solucionEmpleada: caso.solucionEmpleada || '', imgUrl: caso.imgUrl || '', estadoReparacion: caso.estadoReparacion || 'Pendiente', hardware: caso.hardware || { cpu: '', memoria: '', pmic: '' }, consumoUsb: caso.consumoUsb || { voltaje: '', corriente: '', comportamiento: '', conBateria: '', sinBateria: '' }, consumoFuente: caso.consumoFuente || { inicial: '', postPower: '', comportamiento: '' }, lineasAfectadas: caso.lineasAfectadas || [] }); setCasoEditando(caso.id); setHistorialCasosVisible(false); setBitacoraVisible(true); }} style={{ background: 'rgba(234, 179, 8, 0.1)', border: '1px solid rgba(234, 179, 8, 0.3)', color: '#eab308', borderRadius: '6px', padding: '6px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center' }} title="Editar"><Edit size={14} /></button>
                              <button onClick={() => abrirReporte(caso)} style={{ background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.3)', color: '#3b82f6', borderRadius: '6px', padding: '6px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center' }} title="Ver reporte"><FileText size={14} /></button>
                              <button onClick={() => eliminarCaso(caso.id)} style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#ef4444', borderRadius: '6px', padding: '6px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center' }} title="Eliminar"><Trash2 size={14} /></button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- MODAL 12: REPORTE DE CASO (VISOR COMPLETO + EXPORT) --- */}
      <AnimatePresence>
        {reporteVisible && casoReporte && (
          <motion.div className="no-print" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={estilos.modalOverlay} onClick={() => setReporteVisible(false)}>
            <motion.div initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ ...estilos.modalCard, ...t.fondoPrincipal, ...t.bordeFantasma, width: '100%', maxWidth: '860px' }} onClick={(e) => e.stopPropagation()}>
              <div style={estilos.modalHeader}>
                <h3 style={{ margin: 0, ...t.textoPrincipal, display: 'flex', alignItems: 'center', gap: '8px' }}><FileText size={20} color="#0058bc" /> Reporte Técnico Completo</h3>
                <button onClick={() => setReporteVisible(false)} style={estilos.btnCerrar}><X size={24} /></button>
              </div>
              <div style={{ ...estilos.modalBody, padding: '0' }}>
                <div style={{ padding: '10px', overflowY: 'auto', maxHeight: '65vh' }}>
                  <VisorReporteAvanzado ref={reporteRef} caso={casoReporte} />
                </div>
                <div style={{ padding: '15px 20px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <button onClick={imprimirReporte} style={{ flex: 1, backgroundColor: '#0058bc', color: 'white', border: 'none', padding: '12px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '0.85rem', minWidth: '140px' }}>
                    <Printer size={18} /> PDF
                  </button>
                  <button onClick={exportarComoImagen} style={{ flex: 1, backgroundColor: '#8b5cf6', color: 'white', border: 'none', padding: '12px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '0.85rem', minWidth: '140px' }}>
                    <ImageIcon size={18} /> Imagen PNG
                  </button>
                  <button onClick={enviarWhatsApp} style={{ flex: 1, backgroundColor: '#25D366', color: 'white', border: 'none', padding: '12px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontSize: '0.85rem', minWidth: '140px' }}>
                    <MessageCircle size={18} /> WhatsApp
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- MODALES DE SEGURIDAD Y CONTROL DE ACCESO RBAC --- */}
      <ModalAutenticacion
        visible={modalAuthAbierto}
        onCerrar={() => setModalAuthAbierto(false)}
        onLoginExitoso={(u, p) => {
          setUsuarioActual(u);
          if (p) setPerfilUsuario(p);
        }}
      />

      <ModalGestionUsuarios
        visible={modalGestionUsuariosAbierto}
        onCerrar={() => setModalGestionUsuariosAbierto(false)}
        usuarioActualUid={usuarioActual?.uid}
      />

      <ModalEstadoUsuario
        perfil={perfilUsuario}
        onRecargarPerfil={recargarPerfilActual}
      />

      {/* --- MÓDULOS MARSHALL MC-METER PRO: EXCLUSIÓN MUTUA DE VISTAS --- */}
      {mostrarOsciloscopioGrande && (
        <MCMeterOsciloscopio
          mcMeter={mcMeter}
          onCerrarYVolverMini={() => {
            setMostrarOsciloscopioGrande(false);
          }}
          modoAvanzado={modoAvanzadoMc}
          setModoAvanzado={setModoAvanzadoMc}
          modeloActivo={modeloActivo}
          onGuardarCurvaGolden={guardarCurvaGoldenEnModelo}
        />
      )}

      {/* --- SUITE DUAL DESACOPLADA (MULTÍMETRO + MC-METER PRO EN ~1/3 COMPACTO) --- */}
      {suiteDualDesacoplada && (
        <MCMeterPopoutWindow
          mode={suiteDualModoDesacoplado === 'pip' ? 'pip' : 'window'}
          onClose={() => setSuiteDualDesacoplada(false)}
          title={suiteDualModoDesacoplado === 'pip' ? 'Marshall Suite Dual — Escritorio (PiP)' : 'Marshall Suite Dual — Mini HUD (OBS)'}
          width={680}
          height={210}
          transparent={false}
        >
          <MarshallSuiteDualHUD
            lecturaUsb={lecturaUsb}
            enviarCmdDmmFn={(cmd) => enviarComandoDMM(dispositivoUsb, cmd)}
            usbConectado={usbConectado}
            conectarMultimetroFn={conectarMultimetroUSB}
            desconectarMultimetroFn={desconectarMultimetroUSB}
            escalaActiva={seccionLibreria === 'ic' ? escalaIc : (seccionLibreria === 'fpc_bateria' ? escalaFpcBateria : escalaFpc)}
            setEscalaFn={(nueva) => {
              if (seccionLibreria === 'ic') setEscalaIc(nueva);
              else if (seccionLibreria === 'fpc_bateria') setEscalaFpcBateria(nueva);
              else setEscalaFpc(nueva);
            }}
            autoHoldActivo={autoHoldActivo}
            toggleAutoHoldFn={() => setAutoHoldActivo(!autoHoldActivo)}
            maxVal={maxLecturaUsb}
            minVal={minLecturaUsb}
            resetMaxMinFn={resetMaxMinLectura}
            mcMeter={mcMeter}
            onAbrirOscilograma={() => setMostrarOsciloscopioGrande(true)}
            onReacoplar={() => setSuiteDualDesacoplada(false)}
            isPopout={true}
            isPip={suiteDualModoDesacoplado === 'pip'}
            colorFondo="dark"
          />
        </MCMeterPopoutWindow>
      )}

      {/* --- MULTÍMETRO DIGITAL DESACOPLADO (PIP ESCRITORIO / POPOUT OBS / FLOTANTE) --- */}
      {multimetroDesacoplado && !suiteDualDesacoplada && (
        multimetroModoDesacoplado === 'inapp' ? (
          <div style={{ position: 'fixed', bottom: '80px', right: '20px', zIndex: 3000, width: '340px' }}>
            <MultimetroMiniHUD
              valor={lecturaUsb.valor}
              unidad={lecturaUsb.unidad}
              prefijo={lecturaUsb.prefijo}
              modoKey={lecturaUsb.modoKey}
              enviarCmdDmmFn={(cmd) => enviarComandoDMM(dispositivoUsb, cmd)}
              conectado={usbConectado}
              conectarFn={conectarMultimetroUSB}
              desconectarFn={desconectarMultimetroUSB}
              escalaActiva={seccionLibreria === 'ic' ? escalaIc : (seccionLibreria === 'fpc_bateria' ? escalaFpcBateria : escalaFpc)}
              setEscalaFn={(nueva) => {
                if (seccionLibreria === 'ic') setEscalaIc(nueva);
                else if (seccionLibreria === 'fpc_bateria') setEscalaFpcBateria(nueva);
                else setEscalaFpc(nueva);
              }}
              autoHoldActivo={autoHoldActivo}
              toggleAutoHoldFn={() => setAutoHoldActivo(!autoHoldActivo)}
              maxVal={maxLecturaUsb}
              minVal={minLecturaUsb}
              resetMaxMinFn={resetMaxMinLectura}
              onReacoplar={() => setMultimetroDesacoplado(false)}
            />
          </div>
        ) : (
          <MCMeterPopoutWindow
            mode={multimetroModoDesacoplado === 'pip' ? 'pip' : 'window'}
            onClose={() => setMultimetroDesacoplado(false)}
            title={multimetroModoDesacoplado === 'pip' ? 'UT61E+ — Escritorio (PiP)' : 'UT61E+ — Multímetro Mini HUD (OBS)'}
            width={350}
            height={180}
            transparent={false}
          >
            <MultimetroMiniHUD
              valor={lecturaUsb.valor}
              unidad={lecturaUsb.unidad}
              prefijo={lecturaUsb.prefijo}
              modoKey={lecturaUsb.modoKey}
              enviarCmdDmmFn={(cmd) => enviarComandoDMM(dispositivoUsb, cmd)}
              conectado={usbConectado}
              conectarFn={conectarMultimetroUSB}
              desconectarFn={desconectarMultimetroUSB}
              escalaActiva={seccionLibreria === 'ic' ? escalaIc : (seccionLibreria === 'fpc_bateria' ? escalaFpcBateria : escalaFpc)}
              setEscalaFn={(nueva) => {
                if (seccionLibreria === 'ic') setEscalaIc(nueva);
                else if (seccionLibreria === 'fpc_bateria') setEscalaFpcBateria(nueva);
                else setEscalaFpc(nueva);
              }}
              autoHoldActivo={autoHoldActivo}
              toggleAutoHoldFn={() => setAutoHoldActivo(!autoHoldActivo)}
              maxVal={maxLecturaUsb}
              minVal={minLecturaUsb}
              resetMaxMinFn={resetMaxMinLectura}
              onReacoplar={() => setMultimetroDesacoplado(false)}
              isPopout={true}
              isPip={multimetroModoDesacoplado === 'pip'}
              colorFondo="dark"
            />
          </MCMeterPopoutWindow>
        )
      )}

      {/* --- MARSHALL MC-METER PRO DESACOPLADO (PIP ESCRITORIO / POPOUT OBS / FLOTANTE) --- */}
      {mcMeterDesacoplado && !mostrarOsciloscopioGrande && !suiteDualDesacoplada && (
        mcMeterModoDesacoplado === 'inapp' ? (
          <MCMeterMiniHUD
            mcMeter={mcMeter}
            isPopout={false}
            isPip={false}
            onAbrirGrande={() => setMostrarOsciloscopioGrande(true)}
            onReacoplar={() => setMcMeterDesacoplado(false)}
            modoAvanzado={modoAvanzadoMc}
            setModoAvanzado={setModoAvanzadoMc}
          />
        ) : (
          <MCMeterPopoutWindow
            mode={mcMeterModoDesacoplado === 'pip' ? 'pip' : 'window'}
            onClose={() => setMcMeterDesacoplado(false)}
            title={mcMeterModoDesacoplado === 'pip' ? 'Marshall MC-Meter Pro — Escritorio (PiP)' : 'Marshall MC-Meter Pro — Mini HUD (OBS)'}
            transparent={false}
          >
            <MCMeterMiniHUD
              mcMeter={mcMeter}
              isPopout={true}
              isPip={mcMeterModoDesacoplado === 'pip'}
              onAbrirGrande={() => setMostrarOsciloscopioGrande(true)}
              onReacoplar={() => setMcMeterDesacoplado(false)}
              modoAvanzado={modoAvanzadoMc}
              setModoAvanzado={setModoAvanzadoMc}
              colorFondoObs="dark"
            />
          </MCMeterPopoutWindow>
        )
      )}
    </div>
  );
}

const estilos = {
  contenedor: { minHeight: '100vh', paddingBottom: '100px', display: 'flex', flexDirection: 'column' }, header: { padding: '16px 0' }, headerInner: { display: 'flex', justifyContent: 'space-between', padding: '0 24px', alignItems: 'center' }, logoTexto: { fontSize: '0.8rem', fontWeight: '800' }, main: { flex: 1, padding: '20px', maxWidth: '900px', margin: '0 auto', width: '100%' }, tarjetaCristal: { width: '100%', borderRadius: '2rem', padding: '40px', display: 'flex', flexDirection: 'column', alignItems: 'center' }, seccionTitulo: { textAlign: 'center', marginBottom: '30px' }, etiquetaPaso: { fontSize: '0.7rem', fontWeight: '800', marginBottom: '10px', display: 'block' }, tituloPregunta: { fontSize: '1.8rem', fontWeight: '800' }, gridOpciones: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '15px', width: '100%' }, btnOpcion: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '15px', borderRadius: '1.2rem', cursor: 'pointer', border: 'none', textAlign: 'left' }, opcionContenido: { display: 'flex', alignItems: 'center', gap: '12px' }, tituloOpcion: { fontSize: '1rem', fontWeight: '700' }, navInferior: { position: 'fixed', bottom: 0, left: 0, right: 0, height: '70px', display: 'flex', justifyContent: 'space-around', alignItems: 'center', zIndex: 1000 }, navBtn: { background: 'none', border: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', cursor: 'pointer' }, navLabel: { fontSize: '0.6rem', fontWeight: '700' }, navBtnCentro: { width: '50px', height: '50px', borderRadius: '50%', background: '#0058bc', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transform: 'translateY(-10px)' }, modalOverlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.8)', zIndex: 2000, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '10px' }, modalCard: { width: '100%', maxWidth: '600px', maxHeight: '90vh', borderRadius: '1.5rem', display: 'flex', flexDirection: 'column', overflow: 'hidden' }, modalHeader: { padding: '15px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(0,0,0,0.1)' }, btnCerrar: { background: 'none', border: 'none', cursor: 'pointer', color: 'gray' }, modalBody: { padding: '20px', overflowY: 'auto', flex: 1 }, btnPrimarioGuardar: { background: '#0058bc', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }, btnHeader: { padding: '6px 12px', borderRadius: '20px', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', outline: 'none' }, inputDark: { width: '100%', padding: '10px', backgroundColor: '#1a1a1a', border: '1px solid #333', borderRadius: '8px', color: 'white', outline: 'none' }, inputLigero: { width: '100%', padding: '10px', backgroundColor: 'rgba(0,0,0,0.05)', border: '1px solid rgba(0,0,0,0.1)', borderRadius: '8px', outline: 'none', marginTop: '5px' }, checkboxGroup: { display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 0', marginTop: '10px' }, opcionesContainer: { padding: '15px', borderRadius: '12px', marginTop: '10px' }, labelForm: { fontSize: '0.8rem', fontWeight: 'bold' },
  dark: { fondoPrincipal: { backgroundColor: '#2f3034' }, cristalBg: { backgroundColor: 'rgba(47, 48, 52, 0.7)' }, cristalBgItem: { backgroundColor: 'rgba(255, 255, 255, 0.03)' }, cristalBgNav: { backgroundColor: 'rgba(47, 48, 52, 0.85)' }, textoPrincipal: { color: '#ffffff' }, textoSutil: { color: '#9ca3af' }, bordeFantasma: { border: '1px solid rgba(255, 255, 255, 0.08)' }, bordeFantasmaBottom: { borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }, bordeFantasmaTop: { borderTop: '1px solid rgba(255, 255, 255, 0.08)' }, hoverBg: 'rgba(255, 255, 255, 0.06)' },
  light: { fondoPrincipal: { backgroundColor: '#faf9fe' }, cristalBg: { backgroundColor: 'rgba(255, 255, 255, 0.8)' }, cristalBgItem: { backgroundColor: 'rgba(255, 255, 255, 1)' }, cristalBgNav: { backgroundColor: 'rgba(250, 249, 254, 0.85)' }, textoPrincipal: { color: '#111827' }, textoSutil: { color: '#6b7280' }, bordeFantasma: { border: '1px solid rgba(0, 0, 0, 0.05)' }, bordeFantasmaBottom: { borderBottom: '1px solid rgba(0, 0, 0, 0.05)' }, bordeFantasmaTop: { borderTop: '1px solid rgba(0, 0, 0, 0.05)' }, hoverBg: 'rgba(0, 88, 188, 0.02)' }
};