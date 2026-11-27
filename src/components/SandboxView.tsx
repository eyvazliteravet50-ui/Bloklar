import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Scale } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { PulleyType, SimulationSnapshot } from '../types/physics';
import { computePulleyDynamics, formatNum } from '../utils/physicsEngine';
import { soundFX } from '../utils/sound';
import { PulleyStage } from './PulleyStage';

interface GraphPoint {
  t: number;
  hLoad: number;
  hRope: number;
  vLoad: number;
  vRope: number;
  aLoad: number;
  aRope: number;
}

export const SandboxView: React.FC = () => {
  const [pulleyType, setPulleyType] = useState<PulleyType>('movable');
  const [motionMode, setMotionMode] = useState<'dynamic' | 'kinematic'>('dynamic');
  const [massKg, setMassKg] = useState<number>(6);
  const [pulleyMassKg, setPulleyMassKg] = useState<number>(0);
  const [forceN, setForceN] = useState<number>(36);
  const [constVLoad, setConstVLoad] = useState<number>(1.2);

  const [showVectors, setShowVectors] = useState(true);
  const [showRopeMarkers, setShowRopeMarkers] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [history, setHistory] = useState<GraphPoint[]>([
    { t: 0, hLoad: 0, hRope: 0, vLoad: 0, vRope: 0, aLoad: 0.67, aRope: 1.33 },
  ]);

  const g = 10;
  const ratio = pulleyType === 'fixed' ? 1 : 2;
  const dyn = computePulleyDynamics({
    pulleyType,
    massKg,
    pulleyMassKg: pulleyType === 'fixed' ? 0 : pulleyMassKg,
    forceN: motionMode === 'kinematic' ? ((massKg + (pulleyType === 'fixed' ? 0 : pulleyMassKg)) * g) / ratio : forceN,
    g,
  });

  const buildIdleSnapshot = useCallback((): SimulationSnapshot => {
    const activeForce = motionMode === 'kinematic' ? dyn.equilibriumForceN : forceN;
    return {
      elapsedSec: 0,
      loadHeightM: 0,
      ropeDisplacementM: 0,
      loadVelocity: motionMode === 'kinematic' ? constVLoad : 0,
      ropeVelocity: motionMode === 'kinematic' ? constVLoad * ratio : 0,
      loadAccel: motionMode === 'dynamic' ? dyn.loadAccel : 0,
      ropeAccel: motionMode === 'dynamic' ? dyn.ropeAccel : 0,
      loadWeightN: dyn.loadWeightN,
      appliedForceN: activeForce,
      equilibriumForceN: dyn.equilibriumForceN,
      statusLabel:
        motionMode === 'kinematic'
          ? `Bərabərsürətli (v_ip = ${ratio}·v_yük)`
          : dyn.stateLabel,
    };
  }, [constVLoad, dyn, forceN, motionMode, ratio]);

  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(buildIdleSnapshot);

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
    setIsRunning(false);
  }, []);

  const buildInitialHistory = useCallback((): GraphPoint[] => {
    const aLoadInit = motionMode === 'dynamic' ? Number(dyn.loadAccel.toFixed(2)) : 0;
    const aRopeInit = motionMode === 'dynamic' ? Number(dyn.ropeAccel.toFixed(2)) : 0;
    const vLoadInit = motionMode === 'kinematic' ? Number(constVLoad.toFixed(2)) : 0;
    const vRopeInit = motionMode === 'kinematic' ? Number((constVLoad * ratio).toFixed(2)) : 0;
    return [
      {
        t: 0,
        hLoad: 0,
        hRope: 0,
        vLoad: vLoadInit,
        vRope: vRopeInit,
        aLoad: aLoadInit,
        aRope: aRopeInit,
      },
    ];
  }, [constVLoad, dyn.loadAccel, dyn.ropeAccel, motionMode, ratio]);

  const resetSandbox = useCallback(() => {
    stopAnimation();
    setHistory(buildInitialHistory());
    setSnapshot(buildIdleSnapshot());
  }, [buildIdleSnapshot, buildInitialHistory, stopAnimation]);

  // Sync idle snapshot & initial chart point when sliders change while stopped
  useEffect(() => {
    if (!isRunning && history.length <= 1) {
      setSnapshot(buildIdleSnapshot());
      setHistory(buildInitialHistory());
    }
  }, [buildIdleSnapshot, buildInitialHistory, history.length, isRunning]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handlePlayPause = () => {
    soundFX.playClick();
    if (isRunning) {
      stopAnimation();
      return;
    }

    if (motionMode === 'dynamic' && dyn.loadAccel <= 0) {
      setSnapshot(buildIdleSnapshot());
      return;
    }

    // Restart if already near top
    let startElapsed = snapshot.elapsedSec;
    if (snapshot.loadHeightM >= 3.9 || snapshot.ropeDisplacementM >= 7.8) {
      startElapsed = 0;
      setHistory(buildInitialHistory());
    }

    setIsRunning(true);
    let elapsed = startElapsed;
    let lastPointT = startElapsed;

    const step = (ts: number) => {
      if (lastTsRef.current === null) lastTsRef.current = ts;
      const dt = Math.min(0.05, (ts - lastTsRef.current) / 1000);
      lastTsRef.current = ts;
      elapsed += dt;

      let hLoad = 0;
      let hRope = 0;
      let vLoad = 0;
      let vRope = 0;
      const aLoad = motionMode === 'dynamic' ? dyn.loadAccel : 0;
      const aRope = motionMode === 'dynamic' ? dyn.ropeAccel : 0;

      if (motionMode === 'kinematic') {
        hLoad = constVLoad * elapsed;
        hRope = constVLoad * ratio * elapsed;
        vLoad = constVLoad;
        vRope = constVLoad * ratio;
      } else {
        hLoad = 0.5 * dyn.loadAccel * elapsed * elapsed;
        hRope = 0.5 * dyn.ropeAccel * elapsed * elapsed;
        vLoad = dyn.loadAccel * elapsed;
        vRope = dyn.ropeAccel * elapsed;
      }

      if (elapsed - lastPointT >= 0.08) {
        lastPointT = elapsed;
        setHistory((prev) => [
          ...prev.slice(-60),
          {
            t: Number(elapsed.toFixed(2)),
            hLoad: Number(hLoad.toFixed(2)),
            hRope: Number(hRope.toFixed(2)),
            vLoad: Number(vLoad.toFixed(2)),
            vRope: Number(vRope.toFixed(2)),
            aLoad: Number(aLoad.toFixed(2)),
            aRope: Number(aRope.toFixed(2)),
          },
        ]);
      }

      if (hLoad >= 4.0 || hRope >= 8.0 || elapsed >= 5.0) {
        const finalH = Math.min(4.0, hLoad);
        const finalR = Math.min(8.0, finalH * ratio);
        setHistory((prev) => [
          ...prev.slice(-60),
          {
            t: Number(elapsed.toFixed(2)),
            hLoad: Number(finalH.toFixed(2)),
            hRope: Number(finalR.toFixed(2)),
            vLoad: Number(vLoad.toFixed(2)),
            vRope: Number(vRope.toFixed(2)),
            aLoad: Number(aLoad.toFixed(2)),
            aRope: Number(aRope.toFixed(2)),
          },
        ]);
        setSnapshot({
          elapsedSec: elapsed,
          loadHeightM: finalH,
          ropeDisplacementM: finalR,
          loadVelocity: vLoad,
          ropeVelocity: vRope,
          loadAccel: aLoad,
          ropeAccel: aRope,
          loadWeightN: dyn.loadWeightN,
          appliedForceN: motionMode === 'kinematic' ? dyn.equilibriumForceN : forceN,
          equilibriumForceN: dyn.equilibriumForceN,
          statusLabel: 'Maksimum hündürlüyə çatdı',
        });
        stopAnimation();
        return;
      }

      setSnapshot({
        elapsedSec: elapsed,
        loadHeightM: hLoad,
        ropeDisplacementM: hRope,
        loadVelocity: vLoad,
        ropeVelocity: vRope,
        loadAccel: motionMode === 'dynamic' ? dyn.loadAccel : 0,
        ropeAccel: motionMode === 'dynamic' ? dyn.ropeAccel : 0,
        loadWeightN: dyn.loadWeightN,
        appliedForceN: motionMode === 'kinematic' ? dyn.equilibriumForceN : forceN,
        equilibriumForceN: dyn.equilibriumForceN,
        statusLabel:
          motionMode === 'kinematic'
            ? `Bərabərsürətli (v_ip = ${ratio}·v_yük)`
            : dyn.stateLabel,
      });

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const handleSetEquilibrium = () => {
    soundFX.playClick();
    stopAnimation();
    setForceN(dyn.equilibriumForceN);
    setHistory(buildInitialHistory());
  };

  // Build SVG chart path for h_load(t) & h_rope(t)
  const chartW = 360;
  const chartH = 140;
  const padL = 34;
  const padB = 22;
  const padT = 12;
  const padR = 14;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const maxT = Math.max(2, ...history.map((p) => p.t));
  const maxY = 8;

  const toX = (t: number) => padL + (t / maxT) * plotW;
  const toY = (h: number) => padT + plotH - (Math.min(maxY, h) / maxY) * plotH;

  const loadPath = history
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.t).toFixed(1)} ${toY(p.hLoad).toFixed(1)}`)
    .join(' ');
  const ropePath = history
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.t).toFixed(1)} ${toY(p.hRope).toFixed(1)}`)
    .join(' ');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Stage */}
      <div className="lg:col-span-7 space-y-4">
        <PulleyStage
          pulleyType={pulleyType}
          massKg={massKg}
          pulleyMassKg={pulleyType === 'fixed' ? 0 : pulleyMassKg}
          snapshot={snapshot}
          isRunning={isRunning}
          onPlayPause={handlePlayPause}
          onReset={() => {
            soundFX.playClick();
            resetSandbox();
          }}
          showVectors={showVectors}
          onToggleVectors={() => setShowVectors((v) => !v)}
          showRopeMarkers={showRopeMarkers}
          onToggleRopeMarkers={() => setShowRopeMarkers((v) => !v)}
        />

        {/* Real-time Metrics Recharts Chart (Velocity & Acceleration over time) */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-display font-bold text-slate-900">
                Real-time Metrics
              </h3>
              <p className="text-xs text-slate-500">
                Yükün və ipin sürəti (v) və təcili (a) zaman üzrə
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-slate-600">
              <span>v_yük={formatNum(snapshot.loadVelocity, 2)} m/s</span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span>a_yük={formatNum(snapshot.loadAccel, 2)} m/s²</span>
            </div>
          </div>

          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="t"
                  type="number"
                  domain={[0, 'dataMax']}
                  tickFormatter={(val) => `${formatNum(Number(val), 1)}s`}
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                  stroke="#CBD5E1"
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                  stroke="#CBD5E1"
                  domain={[0, 'auto']}
                />
                <Tooltip
                  labelFormatter={(label) => `t = ${formatNum(Number(label), 2)} san`}
                  formatter={(value, name) => {
                    const num = Number(value);
                    const isAccel = String(name).includes('a_');
                    return [`${formatNum(num, 2)} ${isAccel ? 'm/s²' : 'm/s'}`, String(name)];
                  }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '11px', fontFamily: 'IBM Plex Mono, monospace', paddingTop: '6px' }}
                />
                <Line
                  type="monotone"
                  dataKey="vLoad"
                  name="v_yük (m/s)"
                  stroke="#0284C7"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="vRope"
                  name="v_ip (m/s)"
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="aLoad"
                  name="a_yük (m/s²)"
                  stroke="#D97706"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="aRope"
                  name="a_ip (m/s²)"
                  stroke="#6366F1"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Right: Controls & Real-Time Graph */}
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-lg font-display font-bold text-slate-900">
              Təcrübə Parametrləri
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Blok növünü və parametrləri dəyişib yük ilə ipin hərəkətini müqayisə et.
            </p>
          </div>

          {/* Pulley Type Segmented Selector */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-700">Blok sistemi</div>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'fixed', label: 'Tərpənməz' },
                  { id: 'movable', label: 'Tərpənən' },
                  { id: 'compound', label: 'Qarışıq' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    stopAnimation();
                    setPulleyType(opt.id);
                    setHistory(buildInitialHistory());
                  }}
                  className={`px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    pulleyType === opt.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Motion Mode Segmented Selector */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-700">Hərəkət rejimi</div>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  stopAnimation();
                  setMotionMode('dynamic');
                  setHistory(buildInitialHistory());
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  motionMode === 'dynamic'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Qüvvə ilə (Təcilli)
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  stopAnimation();
                  setMotionMode('kinematic');
                  setHistory(buildInitialHistory());
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  motionMode === 'kinematic'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sabit sürətlə
              </button>
            </div>
          </div>

          {/* Mass Slider */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="sb-mass" className="font-semibold text-slate-700">
                Yükün kütləsi (m)
              </label>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {massKg} kq · P = {massKg * g} N
              </span>
            </div>
            <input
              id="sb-mass"
              type="range"
              min={1}
              max={16}
              step={1}
              value={massKg}
              onChange={(e) => {
                stopAnimation();
                setMassKg(Number(e.target.value));
                setHistory(buildInitialHistory());
              }}
              className="w-full h-2 bg-slate-200 rounded-lg cursor-pointer"
            />
          </div>

          {/* Pulley Mass Slider (for Movable & Compound) */}
          {pulleyType !== 'fixed' && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="sb-pmass" className="font-semibold text-slate-700">
                  Tərpənən blokun kütləsi (m_blok)
                </label>
                <span className="font-mono font-semibold text-sky-700 tabular-nums">
                  {pulleyMassKg} kq {pulleyMassKg === 0 ? '(ideal)' : `(P_b = ${pulleyMassKg * g} N)`}
                </span>
              </div>
              <input
                id="sb-pmass"
                type="range"
                min={0}
                max={4}
                step={1}
                value={pulleyMassKg}
                onChange={(e) => {
                  stopAnimation();
                  setPulleyMassKg(Number(e.target.value));
                  setHistory(buildInitialHistory());
                }}
                className="w-full h-2 bg-slate-200 rounded-lg cursor-pointer"
              />
            </div>
          )}

          {/* Force or Velocity Slider */}
          {motionMode === 'dynamic' ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="sb-force" className="font-semibold text-slate-700">
                  İpə tətbiq olunan qüvvə (F)
                </label>
                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {formatNum(forceN, 1)} N
                </span>
              </div>
              <input
                id="sb-force"
                type="range"
                min={5}
                max={180}
                step={1}
                value={forceN}
                onChange={(e) => {
                  stopAnimation();
                  setForceN(Number(e.target.value));
                  setHistory(buildInitialHistory());
                }}
                className="w-full h-2 bg-slate-200 rounded-lg cursor-pointer"
              />
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                  Tarazlıq qüvvəsi: {formatNum(dyn.equilibriumForceN, 1)} N
                </span>
                <button
                  type="button"
                  onClick={handleSetEquilibrium}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-md border border-sky-200 transition-colors whitespace-nowrap"
                >
                  <Scale className="w-3 h-3" />
                  Tarazlığa gətir
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="sb-vel" className="font-semibold text-slate-700">
                  Yükün qalxma sürəti (v_yük)
                </label>
                <span className="font-mono font-semibold text-sky-700 tabular-nums">
                  {formatNum(constVLoad, 1)} m/s · v_ip = {formatNum(constVLoad * ratio, 1)} m/s
                </span>
              </div>
              <input
                id="sb-vel"
                type="range"
                min={0.5}
                max={2.5}
                step={0.1}
                value={constVLoad}
                onChange={(e) => {
                  stopAnimation();
                  setConstVLoad(Number(e.target.value));
                  setHistory(buildInitialHistory());
                }}
                className="w-full h-2 bg-slate-200 rounded-lg cursor-pointer"
              />
            </div>
          )}

          {/* Physics Summary Readout */}
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-600">Qüvvədə qazanc:</span>
              <span className="font-mono font-semibold text-slate-900">
                {ratio} dəfə {ratio === 1 ? '(istiqaməti dəyişir)' : '(F = P_cəmi / 2)'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Məsafə / Sürət / Təcil nisbəti:</span>
              <span className="font-mono font-semibold text-emerald-700">
                h_ip = {ratio}·h_yük · v_ip = {ratio}·v_yük · a_ip = {ratio}·a_yük
              </span>
            </div>
          </div>
        </div>

        {/* Live h(t) Comparison Chart */}
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs font-semibold text-slate-800">
              Yerdəyişmə Qrafiki: h_yük vs h_ip
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono">
              <span className="text-amber-700 font-semibold">— h_yük</span>
              <span className="text-emerald-700 font-semibold">— h_ip</span>
            </div>
          </div>

          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-auto block">
            {/* Axes */}
            <line x1={padL} y1={padT} x2={padL} y2={chartH - padB} stroke="#CBD5E1" strokeWidth="1" />
            <line x1={padL} y1={chartH - padB} x2={chartW - padR} y2={chartH - padB} stroke="#CBD5E1" strokeWidth="1" />

            {[0, 2, 4, 6, 8].map((val) => {
              const y = toY(val);
              return (
                <g key={val}>
                  <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="#F1F5F9" strokeWidth="1" />
                  <text x={padL - 5} y={y + 3} textAnchor="end" className="fill-slate-400 text-[9px] font-mono">
                    {val}m
                  </text>
                </g>
              );
            })}

            {/* Lines */}
            {history.length > 1 && (
              <>
                <path d={ropePath} fill="none" stroke="#059669" strokeWidth="2.5" strokeLinecap="round" />
                <path d={loadPath} fill="none" stroke="#D97706" strokeWidth="2.5" strokeLinecap="round" />
              </>
            )}

            <text x={chartW - padR} y={chartH - 5} textAnchor="end" className="fill-slate-400 text-[9px] font-mono">
              Zaman t (san)
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
};
