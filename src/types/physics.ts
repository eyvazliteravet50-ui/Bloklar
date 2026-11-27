export type PulleyType = 'fixed' | 'movable' | 'compound';

export type AppTab = 'game' | 'sandbox' | 'guide';

export type VariableKey =
  | 'P'
  | 'F'
  | 'h_load'
  | 'h_rope'
  | 'v_load'
  | 'v_rope'
  | 'a_load'
  | 'a_rope';

export interface MissionField {
  key: VariableKey;
  label: string;
  symbol: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  expected: number;
  tolerance?: number;
  hint: string;
}

export interface GivenParam {
  symbol: string;
  label: string;
  value: string;
}

export interface Mission {
  id: number;
  title: string;
  category: string;
  pulleyType: PulleyType;
  scenario: string;
  given: GivenParam[];
  fields: MissionField[];
  /** Base physics parameters for simulating the mission */
  physics: {
    massKg: number;
    pulleyMassKg: number;
    g: number;
    /** Simulation mode: 'dynamic' computes acceleration from F; 'kinematic' moves at fixed v & target h */
    mode: 'dynamic' | 'kinematic';
    /** Fixed force if not entered by user */
    fixedForceN?: number;
    /** Fixed load velocity if kinematic mode and not entered by user */
    fixedVLoad?: number;
    /** Target load height (m) for mission visualization */
    targetHeightM: number;
    /** Duration (s) of test animation */
    durationSec: number;
  };
  formulaSummary: string;
  successNote: string;
}

export interface SimulationSnapshot {
  elapsedSec: number;
  loadHeightM: number;
  ropeDisplacementM: number;
  loadVelocity: number;
  ropeVelocity: number;
  loadAccel: number;
  ropeAccel: number;
  loadWeightN: number;
  appliedForceN: number;
  equilibriumForceN: number;
  statusLabel: string;
}
