export type ClashRoundPhase = 'BUY' | 'COMBAT' | 'ROUND_END';
export type ClashTeam = 'blue' | 'red';

export interface ClashShopWeaponDef {
  id: string;
  wepIdx: number;
  name: string;
  shortName: string;
  cost: number;
  tag: string;
  colorHex: string;
}

export const CS_WIN_ROUNDS = 4;
export const CS_MAX_ROUNDS = 7;
export const CS_BUY_DURATION = 12;
export const CS_COMBAT_DURATION = 75;
export const CS_ZONE_START_REMAINING = 37.5;
export const CS_ZONE_START_RADIUS = 56;
export const CS_ZONE_MIN_RADIUS = 6;
export const CS_ZONE_DPS = 8;
export const CS_START_CASH = 500;
export const CS_WIN_REWARD = 1500;
export const CS_LOSS_REWARD = 1000;
export const CS_KILL_REWARD = 200;
export const CS_ARMOR_COST = 400;
export const CS_ARMOR_GAIN = 60;
export const CS_ARMOR_MAX = 80;
export const CS_MEDKIT_COST = 250;
export const CS_MEDKIT_HEAL = 45;
export const CS_REVIVE_DURATION = 2.5;
export const CS_REVIVE_HP = 45;
export const CS_BLEED_DPS = 9;
export const CS_SPAWN_BARRIER_Z = 24;

export const CS_SHOP_WEAPONS: ClashShopWeaponDef[] = [
  { id: 'g18', wepIdx: 0, name: 'G18-S تكتيكي', shortName: 'G18-S', cost: 0, tag: 'أساسي', colorHex: '#94a3b8' },
  { id: 'mp5', wepIdx: 1, name: 'MP5 رشاش سريع', shortName: 'MP5', cost: 650, tag: 'قريب', colorHex: '#38bdf8' },
  { id: 'm1014', wepIdx: 2, name: 'M1014 شوتقن', shortName: 'M1014', cost: 950, tag: 'انفجار', colorHex: '#fb923c' },
  { id: 'scar', wepIdx: 4, name: 'SCAR-L هجومي', shortName: 'SCAR-L', cost: 1250, tag: 'متوازن', colorHex: '#4ade80' },
  { id: 'awm', wepIdx: 3, name: 'AWM قناص ثقيل', shortName: 'AWM', cost: 1650, tag: 'بعيد', colorHex: '#facc15' },
  { id: 'plasma', wepIdx: 5, name: 'PLASMA-X ليزر', shortName: 'PLASMA', cost: 2100, tag: 'خرافي', colorHex: '#c084fc' },
];

export interface ClashMatchState {
  round: number;
  blueRounds: number;
  redRounds: number;
  phase: ClashRoundPhase;
  cash: number;
  primaryWepIdx: number;
  armor: number;
  hp: number;
  maxHp: number;
  matchWinner: ClashTeam | null;
}

export function createInitialClashMatch(): ClashMatchState {
  return {
    round: 1,
    blueRounds: 0,
    redRounds: 0,
    phase: 'BUY',
    cash: CS_START_CASH,
    primaryWepIdx: 0,
    armor: 0,
    hp: 100,
    maxHp: 100,
    matchWinner: null,
  };
}

export function purchaseClashItem(
  state: ClashMatchState,
  itemId: string
): {
  ok: boolean;
  reason?: 'not_buy_phase' | 'insufficient_cash' | 'already_equipped' | 'full_armor' | 'full_hp' | 'invalid';
  state: ClashMatchState;
} {
  if (state.phase !== 'BUY') {
    return { ok: false, reason: 'not_buy_phase', state };
  }

  if (itemId === 'armor') {
    if (state.armor >= CS_ARMOR_MAX) {
      return { ok: false, reason: 'full_armor', state };
    }
    if (state.cash < CS_ARMOR_COST) {
      return { ok: false, reason: 'insufficient_cash', state };
    }
    return {
      ok: true,
      state: {
        ...state,
        cash: state.cash - CS_ARMOR_COST,
        armor: Math.min(CS_ARMOR_MAX, state.armor + CS_ARMOR_GAIN),
      },
    };
  }

  if (itemId === 'medkit') {
    if (state.hp >= state.maxHp) {
      return { ok: false, reason: 'full_hp', state };
    }
    if (state.cash < CS_MEDKIT_COST) {
      return { ok: false, reason: 'insufficient_cash', state };
    }
    return {
      ok: true,
      state: {
        ...state,
        cash: state.cash - CS_MEDKIT_COST,
        hp: Math.min(state.maxHp, state.hp + CS_MEDKIT_HEAL),
      },
    };
  }

  const wep = CS_SHOP_WEAPONS.find((w) => w.id === itemId);
  if (!wep) {
    return { ok: false, reason: 'invalid', state };
  }
  if (state.primaryWepIdx === wep.wepIdx) {
    return { ok: false, reason: 'already_equipped', state };
  }
  if (state.cash < wep.cost) {
    return { ok: false, reason: 'insufficient_cash', state };
  }

  return {
    ok: true,
    state: {
      ...state,
      cash: state.cash - wep.cost,
      primaryWepIdx: wep.wepIdx,
    },
  };
}

export function resolveClashRoundEnd(
  state: ClashMatchState,
  winner: ClashTeam,
  playerSurvived: boolean
): {
  matchOver: boolean;
  matchWinner: ClashTeam | null;
  cashAwarded: number;
  state: ClashMatchState;
} {
  const blueRounds = state.blueRounds + (winner === 'blue' ? 1 : 0);
  const redRounds = state.redRounds + (winner === 'red' ? 1 : 0);
  const matchWinner: ClashTeam | null =
    blueRounds >= CS_WIN_ROUNDS ? 'blue' : redRounds >= CS_WIN_ROUNDS ? 'red' : null;
  const matchOver = matchWinner !== null;
  const cashAwarded = winner === 'blue' ? CS_WIN_REWARD : CS_LOSS_REWARD;

  const nextState: ClashMatchState = {
    round: matchOver ? state.round : state.round + 1,
    blueRounds,
    redRounds,
    phase: matchOver ? 'ROUND_END' : 'BUY',
    cash: state.cash + cashAwarded,
    primaryWepIdx: playerSurvived ? state.primaryWepIdx : 0,
    armor: playerSurvived ? state.armor : 0,
    hp: state.maxHp,
    maxHp: state.maxHp,
    matchWinner,
  };

  return {
    matchOver,
    matchWinner,
    cashAwarded,
    state: nextState,
  };
}

export function computeSafeZoneRadius(combatTimeLeft: number): number {
  if (combatTimeLeft >= CS_ZONE_START_REMAINING) {
    return CS_ZONE_START_RADIUS;
  }
  const progress = Math.max(0, Math.min(1, 1 - combatTimeLeft / CS_ZONE_START_REMAINING));
  return CS_ZONE_START_RADIUS - (CS_ZONE_START_RADIUS - CS_ZONE_MIN_RADIUS) * progress;
}

export function applySafeZoneDamage(
  hp: number,
  distFromCenter: number,
  zoneRadius: number,
  dt: number,
  dps = CS_ZONE_DPS
): { hp: number; outsideZone: boolean; dmgApplied: number } {
  if (distFromCenter <= zoneRadius || hp <= 0 || dt <= 0) {
    return { hp, outsideZone: false, dmgApplied: 0 };
  }
  const dmgApplied = dps * dt;
  return {
    hp: Math.max(0, hp - dmgApplied),
    outsideZone: true,
    dmgApplied,
  };
}

export function canReviveTeammate(
  reviver: { x: number; z: number; hp: number; knocked: boolean; team: ClashTeam },
  target: { x: number; z: number; knocked: boolean; alive: boolean; team: ClashTeam },
  maxDist = 3.2
): boolean {
  if (reviver.knocked || reviver.hp <= 0) return false;
  if (!target.alive || !target.knocked) return false;
  if (reviver.team !== target.team) return false;
  return Math.hypot(reviver.x - target.x, reviver.z - target.z) <= maxDist;
}
