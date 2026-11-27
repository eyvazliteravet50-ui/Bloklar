import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Lightbulb,
  ArrowRight,
  Minus,
  Plus,
  Play,
  Trophy,
} from 'lucide-react';
import { MISSIONS } from '../data/missions';
import { Mission, MissionField, SimulationSnapshot } from '../types/physics';
import { computePulleyDynamics, formatNum } from '../utils/physicsEngine';
import { soundFX } from '../utils/sound';
import { PulleyStage } from './PulleyStage';

interface GameViewProps {
  completedIds: number[];
  score: number;
  onCompleteMission: (missionId: number, points: number) => void;
}

function buildInitialValues(mission: Mission): Record<string, number> {
  const vals: Record<string, number> = {};
  mission.fields.forEach((f) => {
    vals[f.key] = f.min;
  });
  return vals;
}

function buildRestSnapshot(mission: Mission, values: Record<string, number>): SimulationSnapshot {
  const { massKg, pulleyMassKg, g, fixedForceN, mode, fixedVLoad } = mission.physics;
  const ratio = mission.pulleyType === 'fixed' ? 1 : 2;
  const loadWeightN = values['P'] !== undefined ? values['P'] : massKg * g;
  const appliedForceN =
    values['F'] !== undefined
      ? values['F']
      : fixedForceN !== undefined
      ? fixedForceN
      : (massKg * g) / ratio;

  const dyn = computePulleyDynamics({
    pulleyType: mission.pulleyType,
    massKg,
    pulleyMassKg,
    forceN: appliedForceN,
    g,
  });

  return {
    elapsedSec: 0,
    loadHeightM: 0,
    ropeDisplacementM: 0,
    loadVelocity: mode === 'kinematic' ? fixedVLoad ?? 0 : 0,
    ropeVelocity: mode === 'kinematic' ? (fixedVLoad ?? 0) * ratio : 0,
    loadAccel: dyn.loadAccel,
    ropeAccel: dyn.ropeAccel,
    loadWeightN: massKg * g,
    appliedForceN,
    equilibriumForceN: dyn.equilibriumForceN,
    statusLabel: 'Hazır · Cavabları daxil et',
  };
}

export const GameView: React.FC<GameViewProps> = ({
  completedIds,
  score,
  onCompleteMission,
}) => {
  const [missionIdx, setMissionIdx] = useState<number>(() => {
    const firstUnfinished = MISSIONS.findIndex((m) => !completedIds.includes(m.id));
    return firstUnfinished >= 0 ? firstUnfinished : 0;
  });

  const mission = MISSIONS[missionIdx];
  const [inputs, setInputs] = useState<Record<string, number>>(() => buildInitialValues(mission));
  const [showVectors, setShowVectors] = useState(true);
  const [showRopeMarkers, setShowRopeMarkers] = useState(true);
  const [showHint, setShowHint] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: 'idle' | 'success' | 'error';
    message: string;
    wrongKeys?: string[];
  }>({ type: 'idle', message: '' });

  const [isRunning, setIsRunning] = useState(false);
  const [snapshot, setSnapshot] = useState<SimulationSnapshot>(() =>
    buildRestSnapshot(mission, buildInitialValues(mission))
  );

  // Animation state refs
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const simParamsRef = useRef<{
    mode: 'kinematic' | 'dynamic';
    loadAccel: number;
    ropeAccel: number;
    vLoadConst: number;
    vRopeConst: number;
    maxLoadH: number;
    maxRopeD: number;
    appliedForceN: number;
    loadWeightN: number;
    equilibriumForceN: number;
    statusLabel: string;
  }>({
    mode: 'kinematic',
    loadAccel: 0,
    ropeAccel: 0,
    vLoadConst: 1.5,
    vRopeConst: 1.5,
    maxLoadH: 3,
    maxRopeD: 3,
    appliedForceN: 40,
    loadWeightN: 40,
    equilibriumForceN: 40,
    statusLabel: 'Hazır',
  });

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
    setIsRunning(false);
  }, []);

  const resetMissionState = useCallback(
    (targetMission: Mission) => {
      stopAnimation();
      const initVals = buildInitialValues(targetMission);
      setInputs(initVals);
      setShowHint(false);
      setFeedback({ type: 'idle', message: '' });
      setSnapshot(buildRestSnapshot(targetMission, initVals));
    },
    [stopAnimation]
  );

  const selectMission = (idx: number) => {
    soundFX.playClick();
    setMissionIdx(idx);
    resetMissionState(MISSIONS[idx]);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const startSimulationWithParams = (customVals: Record<string, number>, isCorrectRun: boolean) => {
    stopAnimation();
    const ratio = mission.pulleyType === 'fixed' ? 1 : 2;
    const { massKg, pulleyMassKg, g, fixedForceN, mode, fixedVLoad, targetHeightM } =
      mission.physics;

    const trueWeight = massKg * g;
    const appliedF =
      customVals['F'] !== undefined
        ? customVals['F']
        : fixedForceN !== undefined
        ? fixedForceN
        : trueWeight / ratio;

    const dyn = computePulleyDynamics({
      pulleyType: mission.pulleyType,
      massKg,
      pulleyMassKg,
      forceN: appliedF,
      g,
    });

    let simMode = mode;
    let loadAccel = dyn.loadAccel;
    let ropeAccel = dyn.ropeAccel;
    let vLoadConst = fixedVLoad ?? 1.5;
    let vRopeConst = vLoadConst * ratio;
    let maxLoadH = targetHeightM;
    let maxRopeD = targetHeightM * ratio;
    let statusLabel = isCorrectRun ? 'Doğru işləyir' : dyn.stateLabel;

    // If user entered F in a steady-lifting mission (1 or 3), simulate real physics response to their F!
    if (customVals['F'] !== undefined && mode === 'kinematic') {
      if (appliedF < dyn.equilibriumForceN - 0.5) {
        simMode = 'dynamic';
        loadAccel = 0;
        ropeAccel = 0;
        vLoadConst = 0;
        vRopeConst = 0;
        maxLoadH = 0;
        maxRopeD = 0;
        statusLabel = 'Qüvvə çatmır (Yük qalxmır)';
      } else if (appliedF > dyn.equilibriumForceN + 0.5) {
        simMode = 'dynamic';
        statusLabel = 'Qüvvə çoxdur (Təcilli qalxır)';
      } else {
        simMode = 'kinematic';
        statusLabel = 'Bərabərsürətli qalxma';
      }
    }

    // If user entered h_rope / v_rope in kinematic mission (2 or 4), animate rope up to their entered distance
    if (!isCorrectRun && mode === 'kinematic' && customVals['h_rope'] !== undefined) {
      const enteredHRope = Math.max(0.2, customVals['h_rope']);
      maxRopeD = Math.min(8.5, enteredHRope);
      maxLoadH = maxRopeD / ratio;
      vRopeConst = Math.max(0.5, customVals['v_rope'] ?? vRopeConst);
      vLoadConst = vRopeConst / ratio;
    }

    // If user entered acceleration in Mission 5, 6, 7, 8, still run real physics so they see true motion!
    if (mode === 'dynamic') {
      statusLabel = isCorrectRun ? 'Təcilli hərəkət (Doğru)' : dyn.stateLabel;
    }

    simParamsRef.current = {
      mode: simMode,
      loadAccel,
      ropeAccel,
      vLoadConst,
      vRopeConst,
      maxLoadH,
      maxRopeD,
      appliedForceN: appliedF,
      loadWeightN: trueWeight,
      equilibriumForceN: dyn.equilibriumForceN,
      statusLabel,
    };

    // Reset snapshot to t=0 before starting loop
    setSnapshot({
      elapsedSec: 0,
      loadHeightM: 0,
      ropeDisplacementM: 0,
      loadVelocity: simMode === 'kinematic' ? vLoadConst : 0,
      ropeVelocity: simMode === 'kinematic' ? vRopeConst : 0,
      loadAccel: simMode === 'dynamic' ? loadAccel : 0,
      ropeAccel: simMode === 'dynamic' ? ropeAccel : 0,
      loadWeightN: trueWeight,
      appliedForceN: appliedF,
      equilibriumForceN: dyn.equilibriumForceN,
      statusLabel,
    });

    // If force is too weak, don't loop forever — just show 0 motion state cleanly
    if (simMode === 'dynamic' && loadAccel <= 0) {
      return;
    }

    setIsRunning(true);
    let elapsed = 0;

    const step = (ts: number) => {
      if (lastTsRef.current === null) {
        lastTsRef.current = ts;
      }
      const dt = Math.min(0.05, (ts - lastTsRef.current) / 1000);
      lastTsRef.current = ts;
      elapsed += dt;

      const p = simParamsRef.current;
      let hLoad = 0;
      let hRope = 0;
      let vLoad = 0;
      let vRope = 0;

      if (p.mode === 'kinematic') {
        hLoad = p.vLoadConst * elapsed;
        hRope = p.vRopeConst * elapsed;
        vLoad = p.vLoadConst;
        vRope = p.vRopeConst;
      } else {
        hLoad = 0.5 * p.loadAccel * elapsed * elapsed;
        hRope = 0.5 * p.ropeAccel * elapsed * elapsed;
        vLoad = p.loadAccel * elapsed;
        vRope = p.ropeAccel * elapsed;
      }

      const reachedTarget = hLoad >= p.maxLoadH || hRope >= p.maxRopeD || elapsed >= 4.5;
      if (reachedTarget) {
        const finalHLoad = Math.min(hLoad, p.maxLoadH);
        const finalHRope = finalHLoad * ratio;
        setSnapshot({
          elapsedSec: elapsed,
          loadHeightM: finalHLoad,
          ropeDisplacementM: finalHRope,
          loadVelocity: vLoad,
          ropeVelocity: vRope,
          loadAccel: p.mode === 'dynamic' ? p.loadAccel : 0,
          ropeAccel: p.mode === 'dynamic' ? p.ropeAccel : 0,
          loadWeightN: p.loadWeightN,
          appliedForceN: p.appliedForceN,
          equilibriumForceN: p.equilibriumForceN,
          statusLabel: p.statusLabel,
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
        loadAccel: p.mode === 'dynamic' ? p.loadAccel : 0,
        ropeAccel: p.mode === 'dynamic' ? p.ropeAccel : 0,
        loadWeightN: p.loadWeightN,
        appliedForceN: p.appliedForceN,
        equilibriumForceN: p.equilibriumForceN,
        statusLabel: p.statusLabel,
      });

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const handleFieldChange = (field: MissionField, rawVal: number) => {
    const clamped = Math.max(field.min, Math.min(field.max, rawVal));
    const rounded = Math.round(clamped * 100) / 100;
    setInputs((prev) => ({ ...prev, [field.key]: rounded }));
    if (feedback.type !== 'idle') {
      setFeedback({ type: 'idle', message: '' });
    }
  };

  const handleCheckAndRun = (e: React.FormEvent) => {
    e.preventDefault();
    const wrongFields = mission.fields.filter((f) => {
      const val = inputs[f.key] ?? 0;
      const tol = f.tolerance ?? 0.2;
      return Math.abs(val - f.expected) > tol;
    });

    if (wrongFields.length === 0) {
      soundFX.playSuccess();
      const earned = showHint ? 75 : 100;
      onCompleteMission(mission.id, earned);
      setFeedback({
        type: 'success',
        message: mission.successNote,
      });
      startSimulationWithParams(inputs, true);
    } else {
      soundFX.playError();
      const firstWrong = wrongFields[0];
      setFeedback({
        type: 'error',
        message: `${firstWrong.label} (${firstWrong.symbol}) dəqiq deyil. Simulyasiyaya bax və ipucudan istifadə et: ${firstWrong.hint}`,
        wrongKeys: wrongFields.map((f) => f.key),
      });
      startSimulationWithParams(inputs, false);
    }
  };

  const handlePlayPause = () => {
    soundFX.playClick();
    if (isRunning) {
      stopAnimation();
    } else {
      startSimulationWithParams(inputs, feedback.type === 'success');
    }
  };

  const allCompleted = completedIds.length === MISSIONS.length;

  return (
    <div className="space-y-5">
      {/* Mission Progress Strip */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {MISSIONS.map((m, idx) => {
            const isDone = completedIds.includes(m.id);
            const isCurrent = idx === missionIdx;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => selectMission(idx)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isCurrent
                    ? 'bg-sky-600 text-white'
                    : isDone
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {isDone && !isCurrent && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                <span>Missiya {m.id}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600 font-medium tabular-nums whitespace-nowrap">
          <span>Tamamlanıb: {completedIds.length} / {MISSIONS.length}</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="text-sky-700 font-semibold">{score} Xal</span>
        </div>
      </div>

      {/* Main Two-Zone Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Zone: Interactive Pulley Stage (~58%) */}
        <div className="lg:col-span-7">
          <PulleyStage
            pulleyType={mission.pulleyType}
            massKg={mission.physics.massKg}
            pulleyMassKg={mission.physics.pulleyMassKg}
            snapshot={snapshot}
            targetHeightM={mission.physics.targetHeightM}
            isRunning={isRunning}
            onPlayPause={handlePlayPause}
            onReset={() => {
              soundFX.playClick();
              setSnapshot(buildRestSnapshot(mission, inputs));
              stopAnimation();
            }}
            showVectors={showVectors}
            onToggleVectors={() => setShowVectors((v) => !v)}
            showRopeMarkers={showRopeMarkers}
            onToggleRopeMarkers={() => setShowRopeMarkers((v) => !v)}
          />
        </div>

        {/* Right Zone: Mission Task & Interactive Answers (~42%) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          {/* Mission Header */}
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-sky-700">
              Missiya {mission.id} / {MISSIONS.length} · {mission.category}
            </div>
            <h2 className="text-xl font-display font-bold text-slate-900 leading-snug">
              {mission.title}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {mission.scenario}
            </p>
          </div>

          {/* Given Physical Data */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
            <div className="text-xs font-semibold text-slate-700 mb-2">Verilənlər</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
              {mission.given.map((item) => (
                <div key={item.symbol} className="flex items-center justify-between text-xs py-0.5">
                  <span className="text-slate-600">
                    {item.label} (<span className="font-mono font-medium text-slate-800">{item.symbol}</span>)
                  </span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Inputs Form */}
          <form onSubmit={handleCheckAndRun} className="space-y-4">
            {mission.fields.map((field) => {
              const currentVal = inputs[field.key] ?? field.min;
              const isWrong = feedback.wrongKeys?.includes(field.key);
              const isSuccess = feedback.type === 'success';

              return (
                <div
                  key={field.key}
                  className={`p-3.5 rounded-lg border transition-colors ${
                    isSuccess
                      ? 'border-emerald-300 bg-emerald-50/40'
                      : isWrong
                      ? 'border-amber-300 bg-amber-50/40'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <label
                      htmlFor={`field-${field.key}`}
                      className="text-sm font-semibold text-slate-800"
                    >
                      {field.label}{' '}
                      <span className="font-mono text-sky-700">({field.symbol})</span>
                    </label>
                    <span className="text-xs font-mono text-slate-500">{field.unit}</span>
                  </div>

                  {/* Stepper + Numeric Input */}
                  <div className="flex items-center gap-2 mb-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        handleFieldChange(field, currentVal - field.step);
                      }}
                      aria-label={`${field.label} azalt`}
                      className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors shrink-0"
                    >
                      <Minus className="w-4 h-4" />
                    </button>

                    <div className="relative flex-1">
                      <input
                        id={`field-${field.key}`}
                        type="number"
                        step={field.step}
                        min={field.min}
                        max={field.max}
                        value={currentVal}
                        onChange={(e) => handleFieldChange(field, parseFloat(e.target.value) || 0)}
                        className="w-full h-10 px-3 pr-12 text-center font-mono text-base font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 tabular-nums"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500 pointer-events-none">
                        {field.unit}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        handleFieldChange(field, currentVal + field.step);
                      }}
                      aria-label={`${field.label} artır`}
                      className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Slider */}
                  <input
                    type="range"
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    value={currentVal}
                    onChange={(e) => handleFieldChange(field, parseFloat(e.target.value))}
                    aria-label={`${field.label} sürüşdürücüsü`}
                    className="w-full h-2 bg-slate-200 rounded-lg cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                    <span>{field.min} {field.unit}</span>
                    <span>{formatNum((field.min + field.max) / 2, 0)} {field.unit}</span>
                    <span>{field.max} {field.unit}</span>
                  </div>
                </div>
              );
            })}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                Yoxla və İşə Sal
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setShowHint((h) => !h);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Lightbulb className="w-4 h-4 text-amber-600" />
                {showHint ? 'İpucunu gizlət' : 'İpucu'}
              </button>
            </div>
          </form>

          {/* Optional Hint Box */}
          {showHint && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1.5">
              <div className="font-semibold flex items-center gap-1.5">
                <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
                Fizika ipucu
              </div>
              {mission.fields.map((f) => (
                <p key={f.key} className="leading-relaxed">
                  <span className="font-mono font-semibold">{f.symbol}:</span> {f.hint}
                </p>
              ))}
            </div>
          )}

          {/* Live Feedback Banner */}
          {feedback.type !== 'idle' && (
            <div
              className={`p-4 rounded-lg border space-y-3 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1.5 text-sm">
                  <div className="font-semibold">
                    {feedback.type === 'success' ? 'Doğru cavab!' : 'Yenidən yoxla'}
                  </div>
                  <p className="text-xs leading-relaxed opacity-90">{feedback.message}</p>
                  {feedback.type === 'success' && (
                    <div className="pt-1 font-mono text-xs font-semibold text-emerald-800">
                      Düstur: {mission.formulaSummary}
                    </div>
                  )}
                </div>
              </div>

              {feedback.type === 'success' && missionIdx < MISSIONS.length - 1 && (
                <button
                  type="button"
                  onClick={() => selectMission(missionIdx + 1)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  Növbəti Missiyaya Keç
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              {feedback.type === 'success' && missionIdx === MISSIONS.length - 1 && allCompleted && (
                <div className="flex items-center gap-2 pt-1 text-xs font-semibold text-emerald-800">
                  <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
                  Bütün 8 missiya uğurla tamamlandı! Təcrübə Laboratoriyasında öz sistemini qur.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
