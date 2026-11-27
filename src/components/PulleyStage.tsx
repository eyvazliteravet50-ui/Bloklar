import React from 'react';
import { Play, Pause, RotateCcw, Eye, Ruler } from 'lucide-react';
import { PulleyType, SimulationSnapshot } from '../types/physics';
import { formatNum } from '../utils/physicsEngine';

interface PulleyStageProps {
  pulleyType: PulleyType;
  massKg: number;
  pulleyMassKg?: number;
  snapshot: SimulationSnapshot;
  targetHeightM?: number;
  isRunning: boolean;
  onPlayPause: () => void;
  onReset: () => void;
  showVectors: boolean;
  onToggleVectors: () => void;
  showRopeMarkers: boolean;
  onToggleRopeMarkers: () => void;
  compact?: boolean;
}

const PULLEY_LABELS: Record<PulleyType, string> = {
  fixed: 'Tərpənməz Blok',
  movable: 'Tərpənən Blok',
  compound: 'Qarışıq Sistem (Tərpənən + Tərpənməz)',
};

export const PulleyStage: React.FC<PulleyStageProps> = ({
  pulleyType,
  massKg,
  pulleyMassKg = 0,
  snapshot,
  targetHeightM,
  isRunning,
  onPlayPause,
  onReset,
  showVectors,
  onToggleVectors,
  showRopeMarkers,
  onToggleRopeMarkers,
}) => {
  // SVG coordinate constants
  const yCeiling = 34;
  const yFloor = 384;
  const crateW = 64;
  const crateH = 44;
  const loadPxPerM = 34; // 4.5m -> 153px
  const ropePxPerM = 21; // 8m -> 168px

  const clampedLoadH = Math.max(0, Math.min(4.6, snapshot.loadHeightM));
  const clampedRopeD = Math.max(0, Math.min(9.2, snapshot.ropeDisplacementM));

  // Crate bottom rests at yFloor when h_load = 0
  const crateBottomY = yFloor - clampedLoadH * loadPxPerM;
  const crateTopY = crateBottomY - crateH;

  // Target line height on ruler
  const targetLineY =
    targetHeightM !== undefined && targetHeightM > 0
      ? yFloor - crateH - targetHeightM * loadPxPerM
      : null;

  // Compute wheel rotation angles (visual clarity)
  const wheelSpinDegFixed = (clampedRopeD * 140) % 360;
  const wheelSpinDegMovable = (clampedLoadH * 140) % 360;

  // Geometry per pulley type
  const r = 26;
  const fixedCx = 295;
  const fixedCy = 86;

  const movCx = pulleyType === 'compound' ? 243 : 295;
  const movCy = crateTopY - 36;

  const compFixedCx = 295; // movCx + r = 269, compFixedCx - r = 269 -> vertical middle rope!
  const compFixedCy = 86;

  // Pulling handle Y
  const fixedHandleY = Math.min(yFloor - 18, 165 + clampedRopeD * ropePxPerM);
  const movHandleY = Math.max(yCeiling + 38, 265 - clampedRopeD * ropePxPerM);
  const compHandleY = Math.min(yFloor - 18, 165 + clampedRopeD * ropePxPerM);

  // Vector arrow lengths (scaled cleanly)
  const weightArrowLen = Math.min(72, Math.max(26, snapshot.loadWeightN * 0.45));
  const forceArrowLen = Math.min(72, Math.max(22, snapshot.appliedForceN * 0.55));

  // Generate moving marker dots along rope
  const renderRopeMarkers = () => {
    if (!showRopeMarkers) return null;
    const markers: React.ReactNode[] = [];
    const spacingPx = 28;
    const offsetPx = (clampedRopeD * ropePxPerM) % spacingPx;

    if (pulleyType === 'fixed') {
      const leftX = fixedCx - r;
      const rightX = fixedCx + r;
      // Left strand moves UP as rope is pulled down
      const leftShift = (clampedLoadH * loadPxPerM) % spacingPx;
      for (let y = fixedCy + 10; y < crateTopY - 12; y += spacingPx) {
        const yy = y - leftShift;
        if (yy > fixedCy + 4 && yy < crateTopY - 10) {
          markers.push(
            <circle key={`fl-${y}`} cx={leftX} cy={yy} r={3.5} fill="#059669" stroke="#fff" strokeWidth={1} />
          );
        }
      }
      // Right strand moves DOWN
      for (let y = fixedCy + 6; y < fixedHandleY - 8; y += spacingPx) {
        const yy = y + offsetPx;
        if (yy > fixedCy + 4 && yy < fixedHandleY - 6) {
          markers.push(
            <circle key={`fr-${y}`} cx={rightX} cy={yy} r={3.5} fill="#059669" stroke="#fff" strokeWidth={1} />
          );
        }
      }
    } else if (pulleyType === 'movable') {
      const rightX = movCx + r;
      // Right pulling strand moves UP by 2*h_load
      for (let y = movHandleY + 12; y < movCy - 4; y += spacingPx) {
        const yy = y - offsetPx;
        if (yy > movHandleY + 10 && yy < movCy - 4) {
          markers.push(
            <circle key={`mr-${y}`} cx={rightX} cy={yy} r={3.5} fill="#059669" stroke="#fff" strokeWidth={1} />
          );
        }
      }
      // Left anchored strand markers stay fixed to show the pulley rolling along it
      const leftX = movCx - r;
      for (let y = yCeiling + 20; y < movCy - 4; y += spacingPx) {
        markers.push(
          <circle key={`ml-${y}`} cx={leftX} cy={y} r={3} fill="#94a3b8" />
        );
      }
    } else {
      // Compound: left anchored strand static ticks, middle moves up, right moves down
      const leftX = movCx - r;
      for (let y = yCeiling + 20; y < movCy - 4; y += spacingPx) {
        markers.push(<circle key={`cl-${y}`} cx={leftX} cy={y} r={3} fill="#94a3b8" />);
      }
      const midX = movCx + r;
      const midShift = (clampedRopeD * ropePxPerM) % spacingPx;
      for (let y = compFixedCy + 10; y < movCy - 4; y += spacingPx) {
        const yy = y - midShift;
        if (yy > compFixedCy + 4 && yy < movCy - 4) {
          markers.push(
            <circle key={`cm-${y}`} cx={midX} cy={yy} r={3.5} fill="#059669" stroke="#fff" strokeWidth={1} />
          );
        }
      }
      const rightX = compFixedCx + r;
      for (let y = compFixedCy + 8; y < compHandleY - 8; y += spacingPx) {
        const yy = y + offsetPx;
        if (yy > compFixedCy + 4 && yy < compHandleY - 6) {
          markers.push(
            <circle key={`cr-${y}`} cx={rightX} cy={yy} r={3.5} fill="#059669" stroke="#fff" strokeWidth={1} />
          );
        }
      }
    }
    return markers;
  };

  const renderPulleyWheel = (cx: number, cy: number, radius: number, angleDeg: number, isMovable: boolean) => (
    <g transform={`translate(${cx}, ${cy})`}>
      {/* Outer rim */}
      <circle
        r={radius}
        fill={isMovable ? '#E0F2FE' : '#F1F5F9'}
        stroke={isMovable ? '#0284C7' : '#334155'}
        strokeWidth={3}
      />
      {/* Groove ring */}
      <circle r={radius - 5} fill="none" stroke={isMovable ? '#7DD3FC' : '#CBD5E1'} strokeWidth={1.5} />
      {/* Rotating spokes */}
      <g transform={`rotate(${angleDeg})`}>
        <line x1={-(radius - 6)} y1={0} x2={radius - 6} y2={0} stroke={isMovable ? '#0369A1' : '#475569'} strokeWidth={2} />
        <line x1={0} y1={-(radius - 6)} x2={0} y2={radius - 6} stroke={isMovable ? '#0369A1' : '#475569'} strokeWidth={2} />
        <circle cx={radius - 10} cy={0} r={2.5} fill="#0284C7" />
      </g>
      {/* Center axle */}
      <circle r={5.5} fill="#0F172A" />
      <circle r={2} fill="#FFFFFF" />
    </g>
  );

  const crateCenterX = pulleyType === 'fixed' ? fixedCx - r : movCx;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
      {/* Stage Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/70">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-800">
          <span className="font-display font-semibold">{PULLEY_LABELS[pulleyType]}</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="text-xs font-mono text-slate-600 tabular-nums">
            {snapshot.statusLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleVectors}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showVectors
                ? 'bg-sky-50 border-sky-200 text-sky-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Qüvvə vektorları
          </button>
          <button
            type="button"
            onClick={onToggleRopeMarkers}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showRopeMarkers
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
            İp işarələri
          </button>
        </div>
      </div>

      {/* SVG Physics Canvas */}
      <div className="relative bg-slate-50/40">
        <svg
          viewBox="0 0 600 420"
          className="w-full h-auto max-h-[430px] select-none block"
          role="img"
          aria-label="Blok fizikası interaktiv simulyasiya səhnəsi"
        >
          <defs>
            <pattern id="lab-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#E2E8F0" strokeWidth="0.7" />
            </pattern>
            <marker id="arrow-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#D97706" />
            </marker>
            <marker id="arrow-emerald" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#059669" />
            </marker>
            <marker id="arrow-sky" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#0284C7" />
            </marker>
          </defs>

          {/* Grid Background */}
          <rect x="0" y="0" width="600" height="420" fill="url(#lab-grid)" />

          {/* Left Height Ruler (0m - 4m) */}
          <g transform="translate(56, 0)">
            <line x1="0" y1={yFloor} x2="0" y2={yFloor - 4.5 * loadPxPerM} stroke="#64748B" strokeWidth="1.5" />
            {[0, 1, 2, 3, 4].map((m) => {
              const yTick = yFloor - m * loadPxPerM;
              return (
                <g key={m}>
                  <line x1="-6" y1={yTick} x2="6" y2={yTick} stroke="#475569" strokeWidth="1.5" />
                  <text
                    x="-12"
                    y={yTick + 4}
                    textAnchor="end"
                    className="fill-slate-600 text-[11px] font-mono tabular-nums"
                  >
                    {m} m
                  </text>
                </g>
              );
            })}
            <text x="-12" y={yFloor - 4.5 * loadPxPerM - 10} textAnchor="end" className="fill-slate-500 text-[10px] font-medium">
              h_yük
            </text>
          </g>

          {/* Target Height Dashed Marker */}
          {targetLineY !== null && (
            <g>
              <line
                x1="70"
                y1={targetLineY + crateH}
                x2="420"
                y2={targetLineY + crateH}
                stroke="#0284C7"
                strokeWidth="1.5"
                strokeDasharray="6 4"
              />
              <rect x="424" y={targetLineY + crateH - 11} width="108" height="22" rx="4" fill="#E0F2FE" stroke="#BAE6FD" />
              <text
                x="478"
                y={targetLineY + crateH + 4}
                textAnchor="middle"
                className="fill-sky-800 text-[11px] font-mono font-medium tabular-nums"
              >
                Hədəf: {formatNum(targetHeightM!, 1)} m
              </text>
            </g>
          )}

          {/* Floor Platform */}
          <rect x="40" y={yFloor} width="520" height="10" rx="2" fill="#CBD5E1" />
          <line x1="40" y1={yFloor} x2="560" y2={yFloor} stroke="#64748B" strokeWidth="2" />

          {/* Ceiling Support Beam */}
          <rect x="130" y={18} width="320" height="16" rx="3" fill="#334155" />
          {[150, 200, 250, 300, 350, 400].map((bx) => (
            <line key={bx} x1={bx} y1={18} x2={bx + 8} y2={8} stroke="#64748B" strokeWidth="1.5" />
          ))}

          {/* === PULLEY MECHANISM RENDERING === */}
          {pulleyType === 'fixed' && (
            <g>
              {/* Ceiling bracket */}
              <line x1={fixedCx} y1={yCeiling} x2={fixedCx} y2={fixedCy} stroke="#334155" strokeWidth="6" strokeLinecap="round" />
              {/* Rope */}
              <path
                d={`M ${fixedCx - r} ${crateTopY - 12} L ${fixedCx - r} ${fixedCy} A ${r} ${r} 0 0 1 ${fixedCx + r} ${fixedCy} L ${fixedCx + r} ${fixedHandleY}`}
                fill="none"
                stroke="#B45309"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              {renderPulleyWheel(fixedCx, fixedCy, r, wheelSpinDegFixed, false)}
              {/* Pulling Handle */}
              <g transform={`translate(${fixedCx + r}, ${fixedHandleY})`}>
                <circle r="6" fill="#059669" />
                <rect x="-18" y="6" width="36" height="12" rx="4" fill="#059669" />
                <text x="26" y="15" className="fill-emerald-800 text-[11px] font-mono font-semibold tabular-nums">
                  h_ip = {formatNum(snapshot.ropeDisplacementM, 1)} m
                </text>
              </g>
            </g>
          )}

          {pulleyType === 'movable' && (
            <g>
              {/* Ceiling anchor hook */}
              <circle cx={movCx - r} cy={yCeiling + 4} r="5" fill="#0F172A" />
              {/* Rope: ceiling -> under movable pulley -> up to pulling handle */}
              <path
                d={`M ${movCx - r} ${yCeiling + 4} L ${movCx - r} ${movCy} A ${r} ${r} 0 0 0 ${movCx + r} ${movCy} L ${movCx + r} ${movHandleY}`}
                fill="none"
                stroke="#B45309"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              {/* Movable pulley wheel */}
              {renderPulleyWheel(movCx, movCy, r, wheelSpinDegMovable, true)}
              {/* Yoke connecting movable axle down to crate */}
              <line x1={movCx} y1={movCy} x2={movCx} y2={crateTopY} stroke="#334155" strokeWidth="4" />
              {pulleyMassKg > 0 && (
                <text x={movCx - 34} y={movCy + 4} textAnchor="end" className="fill-sky-700 text-[10px] font-mono font-medium">
                  m_blok={pulleyMassKg}kq
                </text>
              )}
              {/* Pulling handle (pulls UP) */}
              <g transform={`translate(${movCx + r}, ${movHandleY})`}>
                <circle r="6" fill="#059669" />
                <rect x="-18" y="-18" width="36" height="12" rx="4" fill="#059669" />
                <text x="26" y="-8" className="fill-emerald-800 text-[11px] font-mono font-semibold tabular-nums">
                  h_ip = {formatNum(snapshot.ropeDisplacementM, 1)} m
                </text>
              </g>
            </g>
          )}

          {pulleyType === 'compound' && (
            <g>
              {/* Anchor hook on left */}
              <circle cx={movCx - r} cy={yCeiling + 4} r="5" fill="#0F172A" />
              {/* Fixed pulley ceiling bracket */}
              <line x1={compFixedCx} y1={yCeiling} x2={compFixedCx} y2={compFixedCy} stroke="#334155" strokeWidth="6" strokeLinecap="round" />
              {/* Rope: anchor -> under movable -> up & over fixed -> down to handle */}
              <path
                d={`M ${movCx - r} ${yCeiling + 4} L ${movCx - r} ${movCy} A ${r} ${r} 0 0 0 ${movCx + r} ${movCy} L ${compFixedCx - r} ${compFixedCy} A ${r} ${r} 0 0 1 ${compFixedCx + r} ${compFixedCy} L ${compFixedCx + r} ${compHandleY}`}
                fill="none"
                stroke="#B45309"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              {renderPulleyWheel(movCx, movCy, r, wheelSpinDegMovable, true)}
              {renderPulleyWheel(compFixedCx, compFixedCy, r, wheelSpinDegFixed, false)}
              {/* Yoke connecting movable axle down to crate */}
              <line x1={movCx} y1={movCy} x2={movCx} y2={crateTopY} stroke="#334155" strokeWidth="4" />
              {/* Pulling handle (pulls DOWN) */}
              <g transform={`translate(${compFixedCx + r}, ${compHandleY})`}>
                <circle r="6" fill="#059669" />
                <rect x="-18" y="6" width="36" height="12" rx="4" fill="#059669" />
                <text x="26" y="15" className="fill-emerald-800 text-[11px] font-mono font-semibold tabular-nums">
                  h_ip = {formatNum(snapshot.ropeDisplacementM, 1)} m
                </text>
              </g>
            </g>
          )}

          {/* Moving Rope Markers */}
          {renderRopeMarkers()}

          {/* Load Crate */}
          <g transform={`translate(${crateCenterX - crateW / 2}, ${crateTopY})`}>
            {/* Top hook eye */}
            <circle cx={crateW / 2} cy={-6} r="5" fill="none" stroke="#334155" strokeWidth="3" />
            {/* Crate body */}
            <rect
              x="0"
              y="0"
              width={crateW}
              height={crateH}
              rx="6"
              fill="#F59E0B"
              stroke="#B45309"
              strokeWidth="2"
            />
            <rect x="5" y="5" width={crateW - 10} height={crateH - 10} rx="3" fill="#FEF3C7" fillOpacity="0.35" />
            <text
              x={crateW / 2}
              y={crateH / 2 + 5}
              textAnchor="middle"
              className="fill-slate-900 text-xs font-mono font-semibold tabular-nums"
            >
              {massKg} kq
            </text>
          </g>

          {/* Load height label next to crate */}
          <text
            x={crateCenterX - crateW / 2 - 10}
            y={crateTopY + crateH / 2 + 4}
            textAnchor="end"
            className="fill-amber-800 text-[11px] font-mono font-semibold tabular-nums"
          >
            h = {formatNum(snapshot.loadHeightM, 1)} m
          </text>

          {/* === FORCE VECTORS === */}
          {showVectors && (
            <g>
              {/* Weight Vector P (downward from crate bottom) */}
              <line
                x1={crateCenterX}
                y1={crateBottomY + 2}
                x2={crateCenterX}
                y2={Math.min(412, crateBottomY + 2 + weightArrowLen)}
                stroke="#D97706"
                strokeWidth="3"
                markerEnd="url(#arrow-amber)"
              />
              <text
                x={crateCenterX + 8}
                y={Math.min(410, crateBottomY + 20)}
                className="fill-amber-700 text-[11px] font-mono font-semibold tabular-nums"
              >
                P = {formatNum(snapshot.loadWeightN, 0)} N
              </text>

              {/* Applied Force Vector F */}
              {pulleyType === 'movable' ? (
                <g>
                  <line
                    x1={movCx + r}
                    y1={movHandleY - 20}
                    x2={movCx + r}
                    y2={Math.max(24, movHandleY - 20 - forceArrowLen)}
                    stroke="#059669"
                    strokeWidth="3"
                    markerEnd="url(#arrow-emerald)"
                  />
                  <text
                    x={movCx + r + 10}
                    y={Math.max(36, movHandleY - 34)}
                    className="fill-emerald-700 text-[11px] font-mono font-semibold tabular-nums"
                  >
                    F = {formatNum(snapshot.appliedForceN, 1)} N
                  </text>
                  {/* Tension annotations on two supporting strands */}
                  <text x={movCx - r - 8} y={movCy - 45} textAnchor="end" className="fill-sky-700 text-[10px] font-mono">
                    T={formatNum(snapshot.appliedForceN, 1)}N
                  </text>
                  <text x={movCx + r + 8} y={movCy - 45} className="fill-sky-700 text-[10px] font-mono">
                    T={formatNum(snapshot.appliedForceN, 1)}N
                  </text>
                </g>
              ) : (
                <g>
                  {(() => {
                    const hx = pulleyType === 'fixed' ? fixedCx + r : compFixedCx + r;
                    const hy = pulleyType === 'fixed' ? fixedHandleY : compHandleY;
                    return (
                      <>
                        <line
                          x1={hx}
                          y1={hy + 20}
                          x2={hx}
                          y2={Math.min(414, hy + 20 + forceArrowLen)}
                          stroke="#059669"
                          strokeWidth="3"
                          markerEnd="url(#arrow-emerald)"
                        />
                        <text
                          x={hx + 10}
                          y={Math.min(410, hy + 38)}
                          className="fill-emerald-700 text-[11px] font-mono font-semibold tabular-nums"
                        >
                          F = {formatNum(snapshot.appliedForceN, 1)} N
                        </text>
                      </>
                    );
                  })()}
                  {pulleyType === 'compound' && (
                    <>
                      <text x={movCx - r - 8} y={movCy - 45} textAnchor="end" className="fill-sky-700 text-[10px] font-mono">
                        T={formatNum(snapshot.appliedForceN, 1)}N
                      </text>
                      <text x={movCx + r + 8} y={movCy - 45} className="fill-sky-700 text-[10px] font-mono">
                        T={formatNum(snapshot.appliedForceN, 1)}N
                      </text>
                    </>
                  )}
                </g>
              )}

              {/* Load Velocity vector if moving */}
              {snapshot.loadVelocity > 0.05 && (
                <g>
                  <line
                    x1={crateCenterX - crateW / 2 - 14}
                    y1={crateTopY + 12}
                    x2={crateCenterX - crateW / 2 - 14}
                    y2={Math.max(44, crateTopY - 24)}
                    stroke="#0284C7"
                    strokeWidth="2.5"
                    markerEnd="url(#arrow-sky)"
                  />
                  <text
                    x={crateCenterX - crateW / 2 - 20}
                    y={Math.max(54, crateTopY - 12)}
                    textAnchor="end"
                    className="fill-sky-700 text-[10px] font-mono font-semibold tabular-nums"
                  >
                    v={formatNum(snapshot.loadVelocity, 1)} m/s
                  </text>
                </g>
              )}
            </g>
          )}
        </svg>

        {/* Playback Controls Overlay Bar (clean bottom dock inside stage) */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-white border-t border-slate-200">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPlayPause}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isRunning ? 'Fasilə' : 'Hərəkəti başlat'}
            </button>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Əvvələ qaytar
            </button>
          </div>
          <div className="text-xs font-mono text-slate-500 tabular-nums">
            Zaman t = {formatNum(snapshot.elapsedSec, 1)} san
          </div>
        </div>
      </div>

      {/* Live 6+2 Physical Quantities Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-slate-200 border-t border-slate-200">
        <div className="bg-white px-3.5 py-2.5">
          <div className="text-[11px] text-slate-500">Yükün çəkisi (P)</div>
          <div className="text-sm font-mono font-semibold text-amber-700 tabular-nums">
            {formatNum(snapshot.loadWeightN, 1)} N
          </div>
        </div>
        <div className="bg-white px-3.5 py-2.5">
          <div className="text-[11px] text-slate-500">Tətbiq olunan qüvvə (F)</div>
          <div className="text-sm font-mono font-semibold text-emerald-700 tabular-nums">
            {formatNum(snapshot.appliedForceN, 1)} N
          </div>
        </div>
        <div className="bg-white px-3.5 py-2.5">
          <div className="text-[11px] text-slate-500">Yükün hündürlüyü (h_yük)</div>
          <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
            {formatNum(snapshot.loadHeightM, 2)} m
          </div>
        </div>
        <div className="bg-white px-3.5 py-2.5">
          <div className="text-[11px] text-slate-500">İpin məsafəsi (h_ip)</div>
          <div className="text-sm font-mono font-semibold text-emerald-700 tabular-nums">
            {formatNum(snapshot.ropeDisplacementM, 2)} m
          </div>
        </div>
        <div className="bg-white px-3.5 py-2.5">
          <div className="text-[11px] text-slate-500">Yükün sürəti (v_yük)</div>
          <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
            {formatNum(snapshot.loadVelocity, 2)} m/s
          </div>
        </div>
        <div className="bg-white px-3.5 py-2.5">
          <div className="text-[11px] text-slate-500">İpin sürəti (v_ip)</div>
          <div className="text-sm font-mono font-semibold text-emerald-700 tabular-nums">
            {formatNum(snapshot.ropeVelocity, 2)} m/s
          </div>
        </div>
        <div className="bg-white px-3.5 py-2.5">
          <div className="text-[11px] text-slate-500">Yükün təcili (a_yük)</div>
          <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums">
            {formatNum(snapshot.loadAccel, 2)} m/s²
          </div>
        </div>
        <div className="bg-white px-3.5 py-2.5">
          <div className="text-[11px] text-slate-500">İpin təcili (a_ip)</div>
          <div className="text-sm font-mono font-semibold text-emerald-700 tabular-nums">
            {formatNum(snapshot.ropeAccel, 2)} m/s²
          </div>
        </div>
      </div>
    </div>
  );
};
