import { PulleyType } from '../types/physics';

export interface DynamicsInput {
  pulleyType: PulleyType;
  massKg: number;
  pulleyMassKg?: number;
  forceN: number;
  g?: number;
}

export interface DynamicsResult {
  ratio: 1 | 2;
  loadWeightN: number;
  pulleyWeightN: number;
  totalWeightN: number;
  equilibriumForceN: number;
  netForceOnAssemblyN: number;
  loadAccel: number;
  ropeAccel: number;
  state: 'lifting' | 'equilibrium' | 'too_weak';
  stateLabel: string;
}

/**
 * Computes exact Newtonian pulley dynamics.
 * - Fixed pulley: ratio = 1, T = F, m*a = F - m*g
 * - Movable / Compound pulley: ratio = 2, 2T = 2F upward, (m + m_p)*a = 2F - (m + m_p)*g
 */
export function computePulleyDynamics({
  pulleyType,
  massKg,
  pulleyMassKg = 0,
  forceN,
  g = 10,
}: DynamicsInput): DynamicsResult {
  const ratio: 1 | 2 = pulleyType === 'fixed' ? 1 : 2;
  const effectivePulleyMass = pulleyType === 'fixed' ? 0 : pulleyMassKg;
  const loadWeightN = massKg * g;
  const pulleyWeightN = effectivePulleyMass * g;
  const totalWeightN = loadWeightN + pulleyWeightN;
  const equilibriumForceN = totalWeightN / ratio;

  const upwardPullN = ratio * forceN;
  const netForceOnAssemblyN = upwardPullN - totalWeightN;
  const totalMovingMass = massKg + effectivePulleyMass;

  // Tolerance for floating point equilibrium
  if (Math.abs(netForceOnAssemblyN) < 0.01) {
    return {
      ratio,
      loadWeightN,
      pulleyWeightN,
      totalWeightN,
      equilibriumForceN,
      netForceOnAssemblyN: 0,
      loadAccel: 0,
      ropeAccel: 0,
      state: 'equilibrium',
      stateLabel: 'Tarazlıq (a = 0)',
    };
  }

  if (netForceOnAssemblyN > 0) {
    const loadAccel = netForceOnAssemblyN / totalMovingMass;
    return {
      ratio,
      loadWeightN,
      pulleyWeightN,
      totalWeightN,
      equilibriumForceN,
      netForceOnAssemblyN,
      loadAccel,
      ropeAccel: loadAccel * ratio,
      state: 'lifting',
      stateLabel: 'Yuxarı təcilli hərəkət',
    };
  }

  // If force < equilibrium, starting from floor means it cannot lift
  return {
    ratio,
    loadWeightN,
    pulleyWeightN,
    totalWeightN,
    equilibriumForceN,
    netForceOnAssemblyN,
    loadAccel: 0,
    ropeAccel: 0,
    state: 'too_weak',
    stateLabel: 'Qüvvə çatmır (Yük qalxmır)',
  };
}

export function formatNum(val: number, decimals = 1): string {
  const rounded = Math.round(val * Math.pow(10, decimals)) / Math.pow(10, decimals);
  if (Object.is(rounded, -0)) return '0';
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(decimals);
}
