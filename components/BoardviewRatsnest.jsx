// components/BoardviewRatsnest.jsx
// Trazado vectorial ligero estilo "Borneo Hardware Solutions" (Ratsnest 0-bytes en Firestore).
// Calcula en vivo las rutas que unen los pads que comparten el mismo netName en la cara visible.
import React, { useMemo } from 'react';
import { normalizarNetName, esRedPropagable } from '../utils/boardviewNetUtils';

/**
 * Ordena una lista de puntos (pads) mediante vecino más cercano (Nearest Neighbor)
 * para minimizar cruces visuales al trazar el hilo continuo de la pista.
 */
function ordenarPorVecinoMasCercano(puntos) {
  if (puntos.length <= 2) return puntos;
  const pendientes = [...puntos];
  // Empezar desde el punto más a la izquierda (o arriba en empate)
  pendientes.sort((a, b) => (a.x - b.x) || (a.y - b.y));
  const ordenados = [pendientes.shift()];

  while (pendientes.length > 0) {
    const ultimo = ordenados[ordenados.length - 1];
    let mejorIdx = 0;
    let mejorDist = Infinity;
    for (let i = 0; i < pendientes.length; i++) {
      const dx = pendientes[i].x - ultimo.x;
      const dy = pendientes[i].y - ultimo.y;
      const dist = dx * dx + dy * dy;
      if (dist < mejorDist) {
        mejorDist = dist;
        mejorIdx = i;
      }
    }
    ordenados.push(pendientes.splice(mejorIdx, 1)[0]);
  }
  return ordenados;
}

/**
 * Genera una ruta SVG suave (curva cuadrática ligera o segmento recto) entre puntos ordenados
 */
function construirPathSuave(puntos) {
  if (puntos.length < 2) return '';
  if (puntos.length === 2) {
    return `M ${puntos[0].x} ${puntos[0].y} L ${puntos[1].x} ${puntos[1].y}`;
  }
  let d = `M ${puntos[0].x} ${puntos[0].y}`;
  for (let i = 1; i < puntos.length - 1; i++) {
    const curr = puntos[i];
    const next = puntos[i + 1];
    const midX = (curr.x + next.x) / 2;
    const midY = (curr.y + next.y) / 2;
    d += ` Q ${curr.x} ${curr.y} ${midX} ${midY}`;
  }
  const last = puntos[puntos.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

export default function BoardviewRatsnest({
  componentesVisibles = [],
  activeNetName = null,
  modoHilos = 'activo', // 'off' | 'activo' | 'todos'
  obtenerCategoriaInfo
}) {
  const rutas = useMemo(() => {
    if (modoHilos === 'off' || !Array.isArray(componentesVisibles) || componentesVisibles.length === 0) {
      return [];
    }

    const activeNorm = activeNetName && esRedPropagable(activeNetName)
      ? normalizarNetName(activeNetName)
      : null;

    if (modoHilos === 'activo' && !activeNorm) {
      return [];
    }

    // Agrupar pads por netName normalizado
    const grupos = new Map();
    componentesVisibles.forEach(comp => {
      if (!comp || !Array.isArray(comp.pads)) return;
      comp.pads.forEach(pad => {
        if (!pad || !esRedPropagable(pad.netName)) return;
        const netNorm = normalizarNetName(pad.netName);
        if (modoHilos === 'activo' && netNorm !== activeNorm) return;

        if (!grupos.has(netNorm)) {
          const catInfo = obtenerCategoriaInfo ? obtenerCategoriaInfo(pad.netName || pad.tipo, pad) : null;
          grupos.set(netNorm, {
            netNorm,
            netLabel: pad.netName,
            color: catInfo?.color || '#00ffff',
            esActiva: netNorm === activeNorm,
            puntos: []
          });
        }

        grupos.get(netNorm).puntos.push({
          x: comp.x + pad.x_rel + pad.w / 2,
          y: comp.y + pad.y_rel + pad.h / 2,
          compId: comp.id,
          padId: pad.id
        });
      });
    });

    const resultado = [];
    grupos.forEach(grupo => {
      if (grupo.puntos.length < 2) return;
      const ordenados = ordenarPorVecinoMasCercano(grupo.puntos);
      const pathD = construirPathSuave(ordenados);
      resultado.push({
        ...grupo,
        puntos: ordenados,
        pathD
      });
    });

    // Dibujar primero las inactivas y al final la red activa para que quede encima
    resultado.sort((a, b) => Number(a.esActiva) - Number(b.esActiva));
    return resultado;
  }, [componentesVisibles, activeNetName, modoHilos, obtenerCategoriaInfo]);

  if (rutas.length === 0) return null;

  return (
    <g className="boardview-ratsnest-layer" style={{ pointerEvents: 'none' }}>
      {rutas.map(ruta => {
        const strokeColor = ruta.esActiva ? '#00ffff' : ruta.color;
        const opacity = ruta.esActiva ? 0.95 : (modoHilos === 'todos' ? 0.65 : 0.85);
        const strokeWidth = ruta.esActiva ? 2.4 : 1.7;

        return (
          <g key={ruta.netNorm} opacity={opacity}>
            {/* Contorno oscuro de contraste para que el hilo sea 100% visible sobre cobre o placa brillante */}
            <path
              d={ruta.pathD}
              fill="none"
              stroke="#000000"
              strokeWidth={strokeWidth + 2}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              opacity={0.75}
            />
            {/* Hilo de color de la línea (estilo Borneo) */}
            <path
              d={ruta.pathD}
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeDasharray={ruta.esActiva ? '7, 4' : 'none'}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              style={ruta.esActiva ? { filter: 'drop-shadow(0 0 4px rgba(0,255,255,0.8))' } : undefined}
            />
            {/* Nodos de anclaje en cada pad unido */}
            {ruta.puntos.map((pt, idx) => (
              <circle
                key={`${ruta.netNorm}_${pt.compId}_${pt.padId}_${idx}`}
                cx={pt.x}
                cy={pt.y}
                r={ruta.esActiva ? 2.5 : 1.8}
                fill={strokeColor}
                stroke="#000000"
                strokeWidth="0.9"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
        );
      })}
    </g>
  );
}
