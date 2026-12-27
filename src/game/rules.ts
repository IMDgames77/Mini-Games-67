export type RarityId = 'common' | 'rare' | 'epic' | 'legend' | 'mythic';
export type ShopCategory = 'sk' | 'hat' | 'tr' | 'em' | 'kt' | 'wp';
export type GameMode = 'LOBBY' | 'HEADBALL' | 'LONEWOLF' | 'RACING' | 'DEVROOM';

export interface RarityMeta {
  label: string;
  cssClass: string;
  color: string;
}

export const RARITY: Record<RarityId, RarityMeta> = {
  common: { label: 'شائع', cssClass: 'r-common', color: '#a1887f' },
  rare: { label: 'نادر', cssClass: 'r-rare', color: '#42a5f5' },
  epic: { label: 'ملحمي', cssClass: 'r-epic', color: '#ba68c8' },
  legend: { label: 'أسطوري', cssClass: 'r-legend', color: '#ffd54f' },
  mythic: { label: 'خرافي', cssClass: 'r-mythic', color: '#4dd0e1' },
};

export interface SkinItem {
  c: number;
  n: string;
  tp: string;
  r: RarityId;
  p: number;
  gemPrice?: number;
  glbPath?: string;
  rigProfile?: 'standard' | 'stylized' | 'mixamo' | 'soccerBoy';
  fallbackProcedural?: boolean;
}

export interface WeaponSkinItem {
  n: string;
  r: RarityId;
  p: number;
  gemPrice?: number;
  c: number;
  def?: number;
  m: number;
  e?: number;
  dmgMul?: number;
  fireRateMul?: number;
  spreadMul?: number;
  statDmg?: number;
  statStability?: number;
  glbWeaponName?: string;
  effect?: 'none' | 'glow' | 'neon' | 'fire' | 'ice' | 'gold';
}

export interface BasicCosmeticItem {
  n: string;
  r: RarityId;
  p: number;
  gemPrice?: number;
  c: number;
  glbPath?: string;
  fitMode?: 'cap' | 'crown' | 'wizard' | 'fullMask';
  speedMul?: number;
  nitroMul?: number;
  handlingMul?: number;
  statSpeed?: number;
  statTurbo?: number;
  statHandling?: number;
}

export const SKINS: SkinItem[] = [
  { c: 0xff5252, n: 'فايبر الأحمر', tp: 'b', r: 'common', p: 0 },
  { c: 0x0284c7, n: 'فتى التيربو', tp: 'b', r: 'common', p: 220 },
  { c: 0x16a34a, n: 'نجم الملعب', tp: 'b', r: 'rare', p: 480 },
  { c: 0x00897b, n: 'المتحدي 456', tp: 'p456', r: 'rare', p: 560 },
  { c: 0xdc143c, n: 'الحارس المقنّع', tp: 'guard', r: 'epic', p: 1150 },
  { c: 0xffd740, n: 'الإمبراطور الذهبي', tp: 'b', r: 'legend', p: 2200 },
  { c: 0xb88655, n: 'كابيبارا', tp: 'capy', r: 'legend', p: 2350 },
  { c: 0xffeb3b, n: 'رجل الموزة', tp: 'banana', r: 'legend', p: 2400 },
  { c: 0xff3d00, n: 'تنين النار', tp: 'dragon', r: 'mythic', p: 0, gemPrice: 110 },
  { c: 0x263238, n: 'سيد الظلال', tp: 'ninja', r: 'epic', p: 1250 },
  { c: 0xffffff, n: 'باندا', tp: 'panda', r: 'rare', p: 590 },
  { c: 0x90a4ae, n: 'روبوت', tp: 'robot', r: 'legend', p: 2550 },
  { c: 0xb71c1c, n: 'كابتن قرصان', tp: 'pirate', r: 'epic', p: 1320 },
  { c: 0x4dd0e1, n: 'فارس جليدي', tp: 'valkyrie', r: 'mythic', p: 0, gemPrice: 120 },
  { c: 0xe11d48, n: 'ساموراي النيون', tp: 'samurai', r: 'epic', p: 1400 },
  { c: 0xf8fafc, n: 'رائد الفضاء', tp: 'astronaut', r: 'legend', p: 2650 },
  { c: 0x7c3aed, n: 'ساحر الظل', tp: 'wizard', r: 'mythic', p: 0, gemPrice: 130 },
  { c: 0x0ea5e9, n: 'متسابق التيربو', tp: 'racer', r: 'rare', p: 620 },
  { c: 0x8b6f47, n: 'كوماندوز الصحراء', tp: 'commando', r: 'rare', p: 580 },
  { c: 0x38bdf8, n: 'الشبح التكتيكي', tp: 'ghost', r: 'epic', p: 1380 },
  { c: 0xf59e0b, n: 'الفرعون الذهبي', tp: 'pharaoh', r: 'legend', p: 2750 },
  { c: 0x06b6d4, n: 'فارس السايبر', tp: 'cyber', r: 'mythic', p: 0, gemPrice: 115 },
  { c: 0x6366f1, n: 'كابتن الميكا', tp: 'mecha', r: 'legend', p: 2850 },
  { c: 0xa855f7, n: 'نمر الظل', tp: 'panther', r: 'mythic', p: 0, gemPrice: 140 },
  { c: 0x9ca3af, n: 'نجمة الساحة', tp: 'starGirl', r: 'legend', p: 0, gemPrice: 65, glbPath: '/models/skins/stadium_star.glb', rigProfile: 'stylized', fallbackProcedural: true },
  { c: 0x18181b, n: 'فتى الروكستار', tp: 'rockstar', r: 'legend', p: 0, gemPrice: 65, glbPath: '/models/skins/rockstar.glb', rigProfile: 'stylized', fallbackProcedural: true },
  { c: 0xa50044, n: 'موهبة الملعب', tp: 'yamalStar', r: 'legend', p: 0, gemPrice: 75, glbPath: '/models/skins/soccer_boy_with_stand.glb', rigProfile: 'soccerBoy', fallbackProcedural: true },
  { c: 0x38bdf8, n: 'روكستار الأزرق', tp: 'blueRockstar', r: 'legend', p: 0, gemPrice: 75, glbPath: '/models/skins/chibi_rockstar.glb', rigProfile: 'mixamo', fallbackProcedural: true },
  { c: 0x67e8f9, n: 'فتاة الشتاء', tp: 'winterGirl', r: 'legend', p: 0, gemPrice: 85, glbPath: '/models/skins/winter_girl.glb', rigProfile: 'standard', fallbackProcedural: true },
  { c: 0x475569, n: 'العميل التكتيكي V2', tp: 'tacticalAgent', r: 'mythic', p: 0, gemPrice: 135, glbPath: '/models/skins/tactical_agent_v2.glb', rigProfile: 'standard', fallbackProcedural: true },
  { c: 0x06b6d4, n: 'أرنب السايبر', tp: 'cyberRabbit', r: 'mythic', p: 0, gemPrice: 125, glbPath: '/models/skins/cyber_rabbit.glb', rigProfile: 'standard', fallbackProcedural: true },
  { c: 0x22c55e, n: 'الهداف رقم 9', tp: 'footballer9', r: 'legend', p: 0, gemPrice: 85, glbPath: '/models/skins/footballer_9_chibi_v2.glb', rigProfile: 'standard', fallbackProcedural: true },
  { c: 0x1e1b4b, n: 'نينجا الظل', tp: 'shadowNinja', r: 'mythic', p: 0, gemPrice: 130, glbPath: '/models/skins/shadow_ninja.glb', rigProfile: 'standard', fallbackProcedural: true },
];

export const WEAPON_SKINS: WeaponSkinItem[] = [
  { n: 'كلاسيك', r: 'common', p: 0, c: 0xff7043, def: 1, m: 0.4, dmgMul: 1.0, fireRateMul: 1.0, spreadMul: 1.0, statDmg: 68, statStability: 74 },
  { n: 'غابة', r: 'common', p: 240, c: 0x558b2f, m: 0.3, dmgMul: 1.04, fireRateMul: 1.02, spreadMul: 0.92, statDmg: 72, statStability: 80 },
  { n: 'صحراء', r: 'rare', p: 460, c: 0xc9a66b, m: 0.3, dmgMul: 1.08, fireRateMul: 1.03, spreadMul: 0.88, statDmg: 76, statStability: 84 },
  { n: 'نيون', r: 'epic', p: 980, c: 0x00e5ff, m: 0.6, e: 0x00bcd4, dmgMul: 1.12, fireRateMul: 1.07, spreadMul: 0.86, statDmg: 82, statStability: 86 },
  { n: 'ذهبي', r: 'legend', p: 2100, c: 0xffc400, m: 1, e: 0x553300, dmgMul: 1.16, fireRateMul: 1.08, spreadMul: 0.84, statDmg: 88, statStability: 88 },
  { n: 'ناري', r: 'legend', p: 2250, c: 0xff3d00, m: 0.5, e: 0xff3d00, dmgMul: 1.2, fireRateMul: 1.09, spreadMul: 0.85, statDmg: 92, statStability: 85 },
  { n: 'جليدي', r: 'mythic', p: 0, gemPrice: 95, c: 0x80deea, m: 0.8, e: 0x4dd0e1, dmgMul: 1.22, fireRateMul: 1.12, spreadMul: 0.78, statDmg: 94, statStability: 94 },
  { n: 'بنفسجي طاقي', r: 'epic', p: 1120, c: 0xaa00ff, m: 0.7, e: 0x7b1fa2, dmgMul: 1.14, fireRateMul: 1.1, spreadMul: 0.82, statDmg: 84, statStability: 90 },
  { n: 'تنين قرمزي', r: 'mythic', p: 0, gemPrice: 105, c: 0xff1744, m: 0.85, e: 0xb71c1c, dmgMul: 1.26, fireRateMul: 1.14, spreadMul: 0.76, statDmg: 98, statStability: 95 },
  { n: 'تكتيك أزرق', r: 'rare', p: 540, c: 0x2596be, m: 0.72, e: 0x0ea5e9, dmgMul: 1.11, fireRateMul: 1.06, spreadMul: 0.85, statDmg: 81, statStability: 89 },
  { n: 'كربون ناري', r: 'epic', p: 1200, c: 0x1e293b, m: 0.86, e: 0xf97316, dmgMul: 1.16, fireRateMul: 1.1, spreadMul: 0.8, statDmg: 87, statStability: 91 },
  { n: 'دمشق الملكي', r: 'legend', p: 2450, c: 0xfacc15, m: 0.94, e: 0x78350f, dmgMul: 1.23, fireRateMul: 1.11, spreadMul: 0.77, statDmg: 95, statStability: 92 },
  { n: 'قلب الزمرد', r: 'mythic', p: 0, gemPrice: 115, c: 0x10b981, m: 0.88, e: 0x34d399, dmgMul: 1.28, fireRateMul: 1.15, spreadMul: 0.74, statDmg: 99, statStability: 96 },
  { n: 'AK-47 الجمر', r: 'legend', p: 2300, c: 0xff5722, m: 0.78, e: 0xff6d00, dmgMul: 1.22, fireRateMul: 1.1, spreadMul: 0.82, statDmg: 93, statStability: 86, glbWeaponName: 'AK47', effect: 'fire' },
  { n: 'SCAR-H الذهبي', r: 'legend', p: 2550, c: 0xffc400, m: 0.95, e: 0xffab00, dmgMul: 1.24, fireRateMul: 1.11, spreadMul: 0.8, statDmg: 94, statStability: 90, glbWeaponName: 'ScarH', effect: 'gold' },
  { n: 'AWP الجليد', r: 'mythic', p: 0, gemPrice: 120, c: 0x38bdf8, m: 0.86, e: 0x0ea5e9, dmgMul: 1.32, fireRateMul: 1.05, spreadMul: 0.7, statDmg: 100, statStability: 96, glbWeaponName: 'L115_Awp', effect: 'ice' },
  { n: 'MP5K النيون', r: 'epic', p: 1180, c: 0xa855f7, m: 0.72, e: 0xd946ef, dmgMul: 1.14, fireRateMul: 1.18, spreadMul: 0.84, statDmg: 83, statStability: 92, glbWeaponName: 'Mp5K', effect: 'neon' },
  { n: 'M16A4 الزمرد', r: 'epic', p: 1290, c: 0x10b981, m: 0.76, e: 0x34d399, dmgMul: 1.18, fireRateMul: 1.12, spreadMul: 0.82, statDmg: 88, statStability: 93, glbWeaponName: 'M16A4', effect: 'glow' },
  { n: 'Minigun الأسطوري', r: 'mythic', p: 0, gemPrice: 135, c: 0xf43f5e, m: 0.9, e: 0xff1744, dmgMul: 1.3, fireRateMul: 1.24, spreadMul: 0.86, statDmg: 99, statStability: 88, glbWeaponName: 'Minigun', effect: 'fire' },
  { n: 'Barrett السماوي', r: 'mythic', p: 0, gemPrice: 130, c: 0x00e5ff, m: 0.88, e: 0x22d3ee, dmgMul: 1.34, fireRateMul: 1.04, spreadMul: 0.68, statDmg: 100, statStability: 97, glbWeaponName: 'Barett', effect: 'ice' },
  { n: 'Deagle الملكي', r: 'legend', p: 2050, c: 0xfacc15, m: 0.95, e: 0xf59e0b, dmgMul: 1.21, fireRateMul: 1.08, spreadMul: 0.79, statDmg: 91, statStability: 91, glbWeaponName: 'Deagle', effect: 'gold' },
];

export const HATS: BasicCosmeticItem[] = [
  { n: 'بدون', r: 'common', p: 0, c: 0x90a4ae },
  { n: 'تاج ملكي', r: 'legend', p: 1950, c: 0xffc400 },
  { n: 'عصابة نينجا', r: 'rare', p: 420, c: 0xd50000 },
  { n: 'نظارة سايبر', r: 'epic', p: 960, c: 0x00e5ff },
  { n: 'برتقالة', r: 'rare', p: 440, c: 0xff9100 },
  { n: 'قبعة قرصان', r: 'epic', p: 1050, c: 0x4a148c },
  { n: 'خوذة فارس', r: 'legend', p: 2150, c: 0x4dd0e1 },
  { n: 'خوذة فضاء', r: 'legend', p: 2000, c: 0xe0f7fa },
  { n: 'خوذة ساموراي', r: 'epic', p: 1120, c: 0xdc2626 },
  { n: 'كاب بيسبول', r: 'rare', p: 460, c: 0xef4444, glbPath: '/models/hats/baseball_cap_01_package.glb', fitMode: 'cap' },
  { n: 'قبعة القطة', r: 'epic', p: 990, c: 0xf472b6, glbPath: '/models/hats/cat_cap.glb', fitMode: 'cap' },
  { n: 'قبعة المهرج', r: 'rare', p: 490, c: 0xf97316, glbPath: '/models/hats/clown_hat.glb', fitMode: 'cap' },
  { n: 'تاج الساحة', r: 'legend', p: 2250, c: 0xfacc15, glbPath: '/models/hats/fall_guys_crown.glb', fitMode: 'crown' },
  { n: 'قبعة كلاسيك', r: 'common', p: 220, c: 0x64748b, glbPath: '/models/hats/hat.glb', fitMode: 'cap' },
  { n: 'قبعة القرون', r: 'epic', p: 1080, c: 0xa855f7, glbPath: '/models/hats/horn_cap.glb', fitMode: 'cap' },
  { n: 'قبعة الساحرة', r: 'legend', p: 2400, c: 0x7c3aed, glbPath: '/models/hats/megumins_hat.glb', fitMode: 'wizard' },
  { n: 'ماسك الدوج', r: 'mythic', p: 0, gemPrice: 95, c: 0xf59e0b, glbPath: '/models/hats/roblox_doge_hat.glb', fitMode: 'fullMask' },
];

export type TrailShapeId =
  | 'none'
  | 'ember'
  | 'crystal'
  | 'star'
  | 'leaf'
  | 'nebula'
  | 'bolt'
  | 'rainbow'
  | 'heart'
  | 'ring'
  | 'sakura'
  | 'toxic'
  | 'diamond'
  | 'bubble';

export interface TrailCosmeticItem extends BasicCosmeticItem {
  shape?: TrailShapeId;
  secondary?: number;
}

export const TRAILS: TrailCosmeticItem[] = [
  { n: 'بدون', r: 'common', p: 0, c: 0x90a4ae, shape: 'none' },
  { n: 'أثر ناري', r: 'rare', p: 380, c: 0xff4444, secondary: 0xffab00, shape: 'ember' },
  { n: 'أثر سماوي', r: 'epic', p: 880, c: 0x44ddff, secondary: 0xe0f7fa, shape: 'crystal' },
  { n: 'أثر ذهبي', r: 'legend', p: 1850, c: 0xffd700, secondary: 0xfff59d, shape: 'star' },
  { n: 'أثر الزمرد', r: 'rare', p: 420, c: 0x10b981, secondary: 0x6ee7b7, shape: 'leaf' },
  { n: 'أثر المجرة', r: 'epic', p: 980, c: 0xa855f7, secondary: 0xec4899, shape: 'nebula' },
  { n: 'برق سماوي', r: 'legend', p: 2100, c: 0x00e5ff, secondary: 0xffffff, shape: 'bolt' },
  { n: 'قوس قزح', r: 'mythic', p: 0, gemPrice: 80, c: 0xff4081, secondary: 0xffea00, shape: 'rainbow' },
  { n: 'قلوب وردية', r: 'rare', p: 440, c: 0xf43f5e, secondary: 0xfda4af, shape: 'heart' },
  { n: 'حلقات سايبر', r: 'epic', p: 1050, c: 0x38bdf8, secondary: 0x818cf8, shape: 'ring' },
  { n: 'بتلات الكرز', r: 'epic', p: 1020, c: 0xf9a8d4, secondary: 0xfde68a, shape: 'sakura' },
  { n: 'سم النيون', r: 'rare', p: 460, c: 0x84cc16, secondary: 0x22c55e, shape: 'toxic' },
  { n: 'ألماس ملكي', r: 'legend', p: 2200, c: 0x67e8f9, secondary: 0xfef08a, shape: 'diamond' },
  { n: 'فقاعات الطاقة', r: 'mythic', p: 0, gemPrice: 85, c: 0xc084fc, secondary: 0x38bdf8, shape: 'bubble' },
];

export type EmoteStyleId =
  | 'wave'
  | 'sui'
  | 'yamal'
  | 'neymar'
  | 'mbappe'
  | 'floss'
  | 'dancer'
  | 'backflip'
  | 'crown'
  | 'laugh'
  | 'swag'
  | 'hype'
  | 'balltricks'
  | 'alors'
  | 'festive'
  | 'captain'
  | 'groove'
  | 'boogie';

export interface EmoteItem extends BasicCosmeticItem {
  style: EmoteStyleId;
  audioUrl?: string;
  durationSec?: number;
}

export const EMOTES: EmoteItem[] = [
  { n: 'موجة البطل', r: 'common', p: 0, c: 0x38bdf8, style: 'wave', durationSec: 2.6 },
  { n: 'احتفال سيييي!', r: 'legend', p: 1950, c: 0xffd740, style: 'sui', durationSec: 2.4 },
  { n: 'يامال 304', r: 'epic', p: 1050, c: 0xf43f5e, style: 'yamal', durationSec: 3.2 },
  { n: 'سامبا نيمار', r: 'epic', p: 1100, c: 0xfacc15, style: 'neymar', durationSec: 3.2 },
  { n: 'وقفة مبابي', r: 'rare', p: 490, c: 0x60a5fa, style: 'mbappe', durationSec: 3.0 },
  { n: 'رقصة الفلوس', r: 'epic', p: 1180, c: 0x22c55e, style: 'floss', durationSec: 3.0 },
  { n: 'رقصة النصر', r: 'legend', p: 2050, c: 0xa855f7, style: 'dancer', durationSec: 3.4 },
  { n: 'شقلبة خلفية', r: 'mythic', p: 0, gemPrice: 90, c: 0x06b6d4, style: 'backflip', durationSec: 1.9 },
  { n: 'التحية الملكية', r: 'rare', p: 520, c: 0xf59e0b, style: 'crown', durationSec: 3.0 },
  { n: 'ضحكة التحدي', r: 'rare', p: 440, c: 0xfb7185, style: 'laugh', durationSec: 2.6 },
  {
    n: 'رقصة الفخامة',
    r: 'legend',
    p: 2250,
    c: 0xfacc15,
    style: 'swag',
    audioUrl: '/assets/emotes/emote_swag.mp3',
    durationSec: 16.58,
  },
  {
    n: 'رقصة النجم',
    r: 'mythic',
    p: 0,
    gemPrice: 95,
    c: 0x3b82f6,
    style: 'hype',
    audioUrl: '/assets/emotes/emote_hype.mp3',
    durationSec: 14.88,
  },
  {
    n: 'مهارة الكرة',
    r: 'legend',
    p: 2400,
    c: 0x10b981,
    style: 'balltricks',
    audioUrl: '/assets/emotes/emote_balltricks.mp3',
    durationSec: 19.48,
  },
  {
    n: 'رقصة ألوور',
    r: 'legend',
    p: 2300,
    c: 0x38bdf8,
    style: 'alors',
    audioUrl: '/assets/emotes/emote_alors.mp3',
    durationSec: 26.01,
  },
  {
    n: 'رقصة النجمة',
    r: 'mythic',
    p: 0,
    gemPrice: 105,
    c: 0xf472b6,
    style: 'festive',
    audioUrl: '/assets/emotes/emote_festive.mp3',
    durationSec: 15.02,
  },
  {
    n: 'رقصة الكابتن',
    r: 'legend',
    p: 2350,
    c: 0xef4444,
    style: 'captain',
    audioUrl: '/assets/emotes/emote_captain.mp3',
    durationSec: 13.79,
  },
  {
    n: 'رقصة الإيقاع',
    r: 'mythic',
    p: 0,
    gemPrice: 100,
    c: 0x0ea5e9,
    style: 'groove',
    audioUrl: '/assets/emotes/emote_groove.mp3',
    durationSec: 33.43,
  },
  {
    n: 'بوجي داون',
    r: 'legend',
    p: 2450,
    c: 0xa855f7,
    style: 'boogie',
    audioUrl: '/assets/emotes/emote_boogie.mp3',
    durationSec: 11.22,
  },
];

export function pickRandomOwnedGoalEmoteAudio(
  ownedKeys: string[],
  emotes: EmoteItem[] = EMOTES,
  rand: () => number = Math.random
): string | null {
  const candidates: string[] = [];
  for (let i = 0; i < emotes.length; i++) {
    const em = emotes[i];
    if (em?.audioUrl && ownedKeys.includes(`em${i}`)) {
      candidates.push(em.audioUrl);
    }
  }
  if (candidates.length === 0) return null;
  const r = Math.max(0, Math.min(0.999999, rand()));
  return candidates[Math.floor(r * candidates.length)] ?? candidates[0];
}

export const KARTS: BasicCosmeticItem[] = [
  { n: 'كارت برتقالي', r: 'common', p: 0, c: 0xff3d00, speedMul: 1.0, nitroMul: 1.0, handlingMul: 1.0, statSpeed: 70, statTurbo: 68, statHandling: 74 },
  { n: 'كارت سماوي', r: 'rare', p: 520, c: 0x00b0ff, speedMul: 1.04, nitroMul: 1.05, handlingMul: 1.12, statSpeed: 76, statTurbo: 75, statHandling: 88 },
  { n: 'كارت نيون', r: 'epic', p: 1150, c: 0x76ff03, speedMul: 1.07, nitroMul: 1.14, handlingMul: 1.08, statSpeed: 82, statTurbo: 88, statHandling: 84 },
  { n: 'كارت ذهبي', r: 'legend', p: 2200, c: 0xffea00, speedMul: 1.1, nitroMul: 1.15, handlingMul: 1.14, statSpeed: 89, statTurbo: 90, statHandling: 91 },
  { n: 'كارت خرافي', r: 'mythic', p: 0, gemPrice: 110, c: 0xd500f9, speedMul: 1.14, nitroMul: 1.22, handlingMul: 1.18, statSpeed: 96, statTurbo: 98, statHandling: 96 },
  { n: 'كارت صاروخي', r: 'epic', p: 1320, c: 0xff1744, speedMul: 1.13, nitroMul: 1.19, handlingMul: 1.06, statSpeed: 94, statTurbo: 95, statHandling: 82 },
  { n: 'باغي الصحراء', r: 'rare', p: 590, c: 0xd97706, speedMul: 1.06, nitroMul: 1.1, handlingMul: 1.16, statSpeed: 81, statTurbo: 82, statHandling: 92 },
  { n: 'هايبر سايبر', r: 'epic', p: 1450, c: 0x06b6d4, speedMul: 1.12, nitroMul: 1.18, handlingMul: 1.12, statSpeed: 91, statTurbo: 93, statHandling: 89 },
  { n: 'دراغون GT', r: 'legend', p: 2650, c: 0xef4444, speedMul: 1.15, nitroMul: 1.2, handlingMul: 1.15, statSpeed: 97, statTurbo: 96, statHandling: 93 },
  { n: 'جيت الأيوني', r: 'mythic', p: 0, gemPrice: 130, c: 0x38bdf8, speedMul: 1.17, nitroMul: 1.25, handlingMul: 1.2, statSpeed: 99, statTurbo: 100, statHandling: 98 },
];

export const TRAIL_COLORS = [
  0,
  0xff4444,
  0x44ddff,
  0xffd700,
  0x10b981,
  0xa855f7,
  0x00e5ff,
  0xff4081,
  0xf43f5e,
  0x38bdf8,
  0xf9a8d4,
  0x84cc16,
  0x67e8f9,
  0xc084fc,
];

export interface ShopTabDef {
  cat: ShopCategory;
  label: string;
  items: Array<{ n: string; r: RarityId; p: number; gemPrice?: number; c: number; tp?: string; style?: EmoteStyleId; shape?: TrailShapeId }>;
  icon: string;
}

export const SHOP_TABS: ShopTabDef[] = [
  { cat: 'sk', label: 'سكنات', items: SKINS, icon: 'face' },
  { cat: 'hat', label: 'قبعات', items: HATS, icon: 'hat' },
  { cat: 'em', label: 'حركات', items: EMOTES, icon: 'emote' },
  { cat: 'tr', label: 'آثار', items: TRAILS, icon: 'spark' },
  { cat: 'kt', label: 'كارتات', items: KARTS, icon: 'kart' },
  { cat: 'wp', label: 'أسلحة', items: WEAPON_SKINS, icon: 'ar' },
];

export interface MissionDef {
  k: string;
  n: string;
  g: number;
  r: number;
  ic: string;
}

export const MAX_DAILY_MISSION_REFRESHES = 3;

export const MISSION_POOL: MissionDef[] = [
  { k: 'goal', n: 'سجّل 4 أهداف في كرة القدم', g: 4, r: 30, ic: 'boot' },
  { k: 'kill', n: 'اقضِ على 6 أعداء', g: 6, r: 35, ic: 'aim' },
  { k: 'coins', n: 'اجمع 80 عملة', g: 80, r: 40, ic: 'coin' },
  { k: 'turbo', n: 'استخدم التيربو 4 مرات', g: 4, r: 30, ic: 'bolt' },
  { k: 'win_RACING', n: 'افز بسباق كارت', g: 1, r: 50, ic: 'trophy' },
  { k: 'rcoin', n: 'اجمع 15 عملة في السباق', g: 15, r: 30, ic: 'coin' },
  { k: 'win_HEADBALL', n: 'افز بمباراة كرة قدم', g: 1, r: 40, ic: 'trophy' },
  { k: 'win_LONEWOLF', n: 'افز في كلاش سكواد', g: 1, r: 45, ic: 'trophy' },
  { k: 'play', n: 'العب 4 مباريات', g: 4, r: 35, ic: 'bolt' },
];

export interface AchievementDef {
  id: string;
  k: keyof PlayerStats;
  g: number;
  n: string;
  r: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'w5', k: 'win', g: 5, n: 'افز 5 مرات', r: 5 },
  { id: 'w20', k: 'win', g: 20, n: 'افز 20 مرة', r: 15 },
  { id: 'k50', k: 'kill', g: 50, n: 'اقضِ على 50 عدواً', r: 5 },
  { id: 'k200', k: 'kill', g: 200, n: 'اقضِ على 200 عدو', r: 15 },
  { id: 'g25', k: 'goal', g: 25, n: 'سجّل 25 هدفاً', r: 8 },
  { id: 'p30', k: 'play', g: 30, n: 'العب 30 مباراة', r: 10 },
];

export interface PlayerStats {
  goal: number;
  kill: number;
  win: number;
  play: number;
  rcoin: number;
}

export interface DailyChallengeSlot {
  i: number;
  p: number;
  c: number;
}

export interface DailyChallengesState {
  d: string;
  l: DailyChallengeSlot[];
  r?: number;
}

export interface LoginStreakState {
  d: string;
  s: number;
}

export type ControllerAimCurve = 'linear' | 'smooth' | 'snappy';

export interface ControllerSettings {
  deadzone: number;
  aimCurve: ControllerAimCurve;
  invertY: boolean;
  vibration: boolean;
  aimAssist: boolean;
  dpadEmotes: boolean;
}

export const DEFAULT_CONTROLLER_CFG: ControllerSettings = {
  deadzone: 0.14,
  aimCurve: 'smooth',
  invertY: false,
  vibration: true,
  aimAssist: true,
  dpadEmotes: true,
};

export type SoccerMatchType = 'solo' | 'local2p' | 'online';
export type SoccerQuickChatId = 'fire' | 'clap' | 'laugh' | 'shield';
export type SoccerEmoteIconId = SoccerQuickChatId | 'freeze' | 'angry' | 'cheer';
export type GraphicsQuality = 'low' | 'medium' | 'ultra';
export type GuardMaskShape = 'circle' | 'triangle' | 'square';

export interface SoccerQuickChatDef {
  id: SoccerQuickChatId;
  icon: SoccerEmoteIconId;
  badge: string;
  accent: string;
  bg: string;
  label: string;
  dpadDir: 'up' | 'right' | 'down' | 'left';
  keyHint: string;
}

export const SOCCER_QUICK_CHATS: Record<SoccerQuickChatId, SoccerQuickChatDef> = {
  fire: {
    id: 'fire',
    icon: 'fire',
    badge: 'صاروخ!',
    accent: '#ff6d00',
    bg: 'rgba(255, 109, 0, 0.22)',
    label: 'تسديدة صاروخية!',
    dpadDir: 'up',
    keyHint: '1',
  },
  clap: {
    id: 'clap',
    icon: 'clap',
    badge: 'رائع!',
    accent: '#ffd54f',
    bg: 'rgba(255, 213, 79, 0.22)',
    label: 'ضربة رائعة!',
    dpadDir: 'right',
    keyHint: '2',
  },
  laugh: {
    id: 'laugh',
    icon: 'laugh',
    badge: 'أوبس!',
    accent: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.22)',
    label: 'أوبس!',
    dpadDir: 'down',
    keyHint: '3',
  },
  shield: {
    id: 'shield',
    icon: 'shield',
    badge: 'حائط!',
    accent: '#4ade80',
    bg: 'rgba(74, 222, 128, 0.22)',
    label: 'دفاع حديدي!',
    dpadDir: 'left',
    keyHint: '4',
  },
};

export interface PlayerSaveData {
  displayName: string;
  coins: number;
  gems: number;
  xp: number;
  sk: number;
  hat: number;
  tr: number;
  em: number;
  kt: number;
  wp: number;
  own: string[];
  snd: number;
  gq: number;
  graphicsQuality?: GraphicsQuality;
  anthemEnabled?: boolean;
  anthemVolume?: number;
  guardMaskShape?: GuardMaskShape;
  sens: number;
  df: number;
  st: PlayerStats;
  ac: Record<string, number>;
  ch: DailyChallengesState;
  lg: LoginStreakState;
  soccerStreak?: number;
  soccerArena?: 'classic' | 'night' | 'ice' | 'auto';
  controllerCfg: ControllerSettings;
}

export function resolveGraphicsQuality(
  save?: Pick<PlayerSaveData, 'gq' | 'graphicsQuality'> | null
): GraphicsQuality {
  if (
    save?.graphicsQuality === 'low' ||
    save?.graphicsQuality === 'medium' ||
    save?.graphicsQuality === 'ultra'
  ) {
    return save.graphicsQuality;
  }
  return save?.gq === 0 ? 'low' : 'ultra';
}

export const clamp = (v: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, v));

export const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export const getDateKey = (date = new Date()): string => date.toISOString().slice(0, 10);

export const getYesterdayKey = (now = Date.now()): string =>
  new Date(now - 86_400_000).toISOString().slice(0, 10);

export function createDefaultSaveData(displayName = 'بطل الساحة', today = getDateKey()): PlayerSaveData {
  return {
    displayName,
    coins: 250,
    gems: 10,
    xp: 0,
    sk: 0,
    hat: 0,
    tr: 0,
    em: 0,
    kt: 0,
    wp: 0,
    own: ['sk0', 'hat0', 'tr0', 'em0', 'kt0', 'wp0'],
    snd: 1,
    gq: 1,
    graphicsQuality: 'ultra',
    anthemEnabled: true,
    anthemVolume: 0.85,
    guardMaskShape: 'triangle',
    sens: 1,
    df: 1,
    st: { goal: 0, kill: 0, win: 0, play: 0, rcoin: 0 },
    ac: {},
    ch: {
      d: today,
      l: [
        { i: 0, p: 0, c: 0 },
        { i: 1, p: 0, c: 0 },
        { i: 2, p: 0, c: 0 },
      ],
      r: MAX_DAILY_MISSION_REFRESHES,
    },
    lg: { d: today, s: 1 },
    soccerStreak: 0,
    soccerArena: 'classic',
    controllerCfg: { ...DEFAULT_CONTROLLER_CFG },
  };
}

export function sanitizeSaveData(raw: Partial<PlayerSaveData> | null | undefined, fallbackName = 'بطل الساحة'): PlayerSaveData {
  const today = getDateKey();
  const base = createDefaultSaveData(fallbackName, today);
  const src = raw ?? {};
  const nameRaw = typeof src.displayName === 'string' ? src.displayName.trim() : '';
  const normalizedName = nameRaw === 'بطل الفاصوليا' ? '' : nameRaw;
  const displayName = (normalizedName || fallbackName).slice(0, 40);

  const ownSet = new Set<string>(['sk0', 'hat0', 'tr0', 'em0', 'kt0', 'wp0']);
  if (Array.isArray(src.own)) {
    for (const item of src.own) {
      if (typeof item === 'string' && item.length > 0 && item.length <= 16 && ownSet.size < 160) {
        ownSet.add(item);
      }
    }
  }

  const stSrc = src.st ?? base.st;
  const st: PlayerStats = {
    goal: clamp(Math.trunc(Number(stSrc.goal) || 0), 0, 1_000_000),
    kill: clamp(Math.trunc(Number(stSrc.kill) || 0), 0, 1_000_000),
    win: clamp(Math.trunc(Number(stSrc.win) || 0), 0, 1_000_000),
    play: clamp(Math.trunc(Number(stSrc.play) || 0), 0, 1_000_000),
    rcoin: clamp(Math.trunc(Number(stSrc.rcoin) || 0), 0, 1_000_000),
  };

  const ac: Record<string, number> = {};
  if (src.ac && typeof src.ac === 'object') {
    for (const a of ACHIEVEMENTS) {
      if (src.ac[a.id]) ac[a.id] = 1;
    }
  }

  const chSrc = src.ch;
  const chList: DailyChallengeSlot[] =
    chSrc && Array.isArray(chSrc.l)
      ? chSrc.l.slice(0, 3).map((slot) => {
          const idx = clamp(Math.trunc(Number(slot?.i) || 0), 0, MISSION_POOL.length - 1);
          const maxGoal = MISSION_POOL[idx].g;
          return {
            i: idx,
            p: clamp(Math.trunc(Number(slot?.p) || 0), 0, maxGoal),
            c: slot?.c ? 1 : 0,
          };
        })
      : base.ch.l;

  return {
    displayName,
    coins: clamp(Math.trunc(Number(src.coins ?? base.coins)), 0, 10_000_000),
    gems: clamp(Math.trunc(Number(src.gems ?? base.gems)), 0, 1_000_000),
    xp: clamp(Math.trunc(Number(src.xp ?? base.xp)), 0, 10_000_000),
    sk: clamp(Math.trunc(Number(src.sk ?? 0)), 0, SKINS.length - 1),
    hat: clamp(Math.trunc(Number(src.hat ?? 0)), 0, HATS.length - 1),
    tr: clamp(Math.trunc(Number(src.tr ?? 0)), 0, TRAILS.length - 1),
    em: clamp(Math.trunc(Number(src.em ?? 0)), 0, EMOTES.length - 1),
    kt: clamp(Math.trunc(Number(src.kt ?? 0)), 0, KARTS.length - 1),
    wp: clamp(Math.trunc(Number(src.wp ?? 0)), 0, WEAPON_SKINS.length - 1),
    own: [...ownSet],
    snd: src.snd === 0 ? 0 : 1,
    gq: src.graphicsQuality === 'low' || (src.graphicsQuality === undefined && src.gq === 0) ? 0 : 1,
    graphicsQuality: resolveGraphicsQuality({
      gq: src.gq === 0 ? 0 : 1,
      graphicsQuality: src.graphicsQuality,
    }),
    anthemEnabled: src.anthemEnabled === undefined ? true : Boolean(src.anthemEnabled),
    anthemVolume: Number(clamp(Number(src.anthemVolume ?? 0.85), 0, 1).toFixed(2)),
    guardMaskShape:
      src.guardMaskShape === 'circle' || src.guardMaskShape === 'square' || src.guardMaskShape === 'triangle'
        ? src.guardMaskShape
        : 'triangle',
    sens: Number(clamp(Number(src.sens ?? 1), 0.4, 2.0).toFixed(2)),
    df: clamp(Math.trunc(Number(src.df ?? 1)), 0, 2),
    st,
    ac,
    ch: {
      d: typeof chSrc?.d === 'string' && chSrc.d.length >= 1 && chSrc.d.length <= 12 ? chSrc.d : today,
      l: chList,
      r: clamp(
        Math.trunc(Number(chSrc?.r ?? MAX_DAILY_MISSION_REFRESHES)),
        0,
        MAX_DAILY_MISSION_REFRESHES
      ),
    },
    lg: {
      d: typeof src.lg?.d === 'string' && src.lg.d.length <= 12 ? src.lg.d : '',
      s: clamp(Math.trunc(Number(src.lg?.s ?? 0)), 0, 9999),
    },
    soccerStreak: clamp(Math.trunc(Number(src.soccerStreak ?? 0)), 0, 999),
    soccerArena:
      src.soccerArena === 'night' || src.soccerArena === 'ice' || src.soccerArena === 'auto'
        ? src.soccerArena
        : 'classic',
    controllerCfg: {
      deadzone: Number(clamp(Number(src.controllerCfg?.deadzone ?? DEFAULT_CONTROLLER_CFG.deadzone), 0.05, 0.3).toFixed(2)),
      aimCurve:
        src.controllerCfg?.aimCurve === 'linear' ||
        src.controllerCfg?.aimCurve === 'snappy' ||
        src.controllerCfg?.aimCurve === 'smooth'
          ? src.controllerCfg.aimCurve
          : DEFAULT_CONTROLLER_CFG.aimCurve,
      invertY: Boolean(src.controllerCfg?.invertY ?? DEFAULT_CONTROLLER_CFG.invertY),
      vibration: src.controllerCfg?.vibration === undefined ? DEFAULT_CONTROLLER_CFG.vibration : Boolean(src.controllerCfg.vibration),
      aimAssist: src.controllerCfg?.aimAssist === undefined ? DEFAULT_CONTROLLER_CFG.aimAssist : Boolean(src.controllerCfg.aimAssist),
      dpadEmotes: src.controllerCfg?.dpadEmotes === undefined ? DEFAULT_CONTROLLER_CFG.dpadEmotes : Boolean(src.controllerCfg.dpadEmotes),
    },
  };
}

export function getLevelInfo(xp: number): { level: number; progressPct: number } {
  const safeXp = Math.max(0, Math.trunc(xp || 0));
  return {
    level: 1 + Math.floor(safeXp / 100),
    progressPct: safeXp % 100,
  };
}

export function applyDailyInit(
  data: PlayerSaveData,
  today = getDateKey(),
  yesterday = getYesterdayKey(),
  rng: () => number = Math.random
): { data: PlayerSaveData; dailyBonus: number } {
  const next = sanitizeSaveData(data, data.displayName);
  let dailyBonus = 0;

  if (next.ch.d !== today || next.ch.l.length === 0) {
    const indices = [...MISSION_POOL.keys()].sort(() => rng() - 0.5).slice(0, 3);
    next.ch = {
      d: today,
      l: indices.map((i) => ({ i, p: 0, c: 0 })),
      r: MAX_DAILY_MISSION_REFRESHES,
    };
  }

  if (next.lg.d !== today) {
    const streak = next.lg.d === yesterday ? next.lg.s + 1 : 1;
    next.lg = { d: today, s: streak };
    dailyBonus = 20 * Math.min(streak, 7);
    next.coins += dailyBonus;
  }

  return { data: next, dailyBonus };
}

export function countClaimableRewards(data: PlayerSaveData): number {
  const chCount = data.ch.l.filter((slot) => {
    const m = MISSION_POOL[slot.i];
    return Boolean(m) && !slot.c && slot.p >= m.g;
  }).length;
  const achCount = ACHIEVEMENTS.filter(
    (ach) => !data.ac[ach.id] && (data.st[ach.k] || 0) >= ach.g
  ).length;
  return chCount + achCount;
}

export function recordChallengeEventWithDiff(
  data: PlayerSaveData,
  eventKey: string,
  amount = 1
): { data: PlayerSaveData; newlyCompletedSlots: number[] } {
  const next: PlayerSaveData = {
    ...data,
    st: { ...data.st },
    ch: {
      d: data.ch.d,
      l: data.ch.l.map((slot) => ({ ...slot })),
      r: data.ch.r ?? MAX_DAILY_MISSION_REFRESHES,
    },
  };

  const statKey = (eventKey.startsWith('win_') ? 'win' : eventKey) as keyof PlayerStats;
  if (statKey in next.st) {
    next.st[statKey] = clamp((next.st[statKey] || 0) + amount, 0, 1_000_000);
  }

  const newlyCompletedSlots: number[] = [];
  next.ch.l.forEach((slot, idx) => {
    const mission = MISSION_POOL[slot.i];
    if (!slot.c && mission && mission.k === eventKey) {
      const wasDone = slot.p >= mission.g;
      slot.p = Math.min(mission.g, slot.p + amount);
      if (!wasDone && slot.p >= mission.g) {
        newlyCompletedSlots.push(idx);
      }
    }
  });

  return { data: next, newlyCompletedSlots };
}

export function recordChallengeEvent(
  data: PlayerSaveData,
  eventKey: string,
  amount = 1
): PlayerSaveData {
  return recordChallengeEventWithDiff(data, eventKey, amount).data;
}

export function purchaseShopItem(
  data: PlayerSaveData,
  cat: ShopCategory,
  index: number
): { ok: boolean; reason?: 'owned' | 'insufficient_coins' | 'insufficient_gems' | 'invalid'; data: PlayerSaveData } {
  const tab = SHOP_TABS.find((t) => t.cat === cat);
  if (!tab || index < 0 || index >= tab.items.length) {
    return { ok: false, reason: 'invalid', data };
  }
  const key = `${cat}${index}`;
  if (data.own.includes(key)) {
    return {
      ok: false,
      reason: 'owned',
      data: { ...data, [cat]: index },
    };
  }
  const item = tab.items[index];
  if (item.gemPrice && item.gemPrice > 0) {
    if (data.gems < item.gemPrice) {
      return { ok: false, reason: 'insufficient_gems', data };
    }
    return {
      ok: true,
      data: {
        ...data,
        gems: data.gems - item.gemPrice,
        own: [...data.own, key],
        [cat]: index,
      },
    };
  }
  if (data.coins < item.p) {
    return { ok: false, reason: 'insufficient_coins', data };
  }
  return {
    ok: true,
    data: {
      ...data,
      coins: data.coins - item.p,
      own: [...data.own, key],
      [cat]: index,
    },
  };
}

export function convertGemsToCoins(
  data: PlayerSaveData,
  gemsToSpend = 1
): { ok: boolean; coinsAdded: number; data: PlayerSaveData } {
  const spend = Math.max(1, Math.trunc(gemsToSpend));
  if (data.gems < spend) {
    return { ok: false, coinsAdded: 0, data };
  }
  const coinsAdded = spend * 25;
  return {
    ok: true,
    coinsAdded,
    data: {
      ...data,
      gems: data.gems - spend,
      coins: clamp(data.coins + coinsAdded, 0, 10_000_000),
    },
  };
}

export function equipShopItem(
  data: PlayerSaveData,
  cat: ShopCategory,
  index: number
): { ok: boolean; data: PlayerSaveData } {
  const key = `${cat}${index}`;
  if (!data.own.includes(key)) {
    return { ok: false, data };
  }
  return { ok: true, data: { ...data, [cat]: index } };
}

export function claimDailyChallenge(
  data: PlayerSaveData,
  slotIndex: number
): { ok: boolean; rewardCoins: number; rewardXp: number; data: PlayerSaveData } {
  const slot = data.ch.l[slotIndex];
  if (!slot) return { ok: false, rewardCoins: 0, rewardXp: 0, data };
  const mission = MISSION_POOL[slot.i];
  if (!mission || slot.c || slot.p < mission.g) {
    return { ok: false, rewardCoins: 0, rewardXp: 0, data };
  }
  const nextList = data.ch.l.map((item, idx) => (idx === slotIndex ? { ...item, c: 1 } : item));
  return {
    ok: true,
    rewardCoins: mission.r,
    rewardXp: 20,
    data: {
      ...data,
      coins: data.coins + mission.r,
      xp: data.xp + 20,
      ch: { ...data.ch, l: nextList },
    },
  };
}

export function claimAchievement(
  data: PlayerSaveData,
  achId: string
): { ok: boolean; rewardGems: number; data: PlayerSaveData } {
  const ach = ACHIEVEMENTS.find((a) => a.id === achId);
  if (!ach || data.ac[ach.id] || (data.st[ach.k] || 0) < ach.g) {
    return { ok: false, rewardGems: 0, data };
  }
  return {
    ok: true,
    rewardGems: ach.r,
    data: {
      ...data,
      gems: data.gems + ach.r,
      ac: { ...data.ac, [ach.id]: 1 },
    },
  };
}

export function claimAllRewards(data: PlayerSaveData): {
  ok: boolean;
  coinsAdded: number;
  gemsAdded: number;
  xpAdded: number;
  claimedCount: number;
  data: PlayerSaveData;
} {
  let coinsAdded = 0;
  let gemsAdded = 0;
  let xpAdded = 0;
  let claimedCount = 0;

  const nextList = data.ch.l.map((slot) => {
    const mission = MISSION_POOL[slot.i];
    if (mission && !slot.c && slot.p >= mission.g) {
      coinsAdded += mission.r;
      xpAdded += 20;
      claimedCount++;
      return { ...slot, c: 1 };
    }
    return slot;
  });

  const nextAc = { ...data.ac };
  for (const ach of ACHIEVEMENTS) {
    if (!nextAc[ach.id] && (data.st[ach.k] || 0) >= ach.g) {
      gemsAdded += ach.r;
      claimedCount++;
      nextAc[ach.id] = 1;
    }
  }

  if (claimedCount === 0) {
    return { ok: false, coinsAdded: 0, gemsAdded: 0, xpAdded: 0, claimedCount: 0, data };
  }

  return {
    ok: true,
    coinsAdded,
    gemsAdded,
    xpAdded,
    claimedCount,
    data: {
      ...data,
      coins: data.coins + coinsAdded,
      gems: data.gems + gemsAdded,
      xp: data.xp + xpAdded,
      ac: nextAc,
      ch: {
        ...data.ch,
        l: nextList,
      },
    },
  };
}

export function replaceDailyChallenge(
  data: PlayerSaveData,
  slotIndex: number,
  rng: () => number = Math.random
): {
  ok: boolean;
  refreshesLeft: number;
  newMissionIndex: number;
  data: PlayerSaveData;
} {
  const currentRefreshes = clamp(
    Math.trunc(Number(data.ch.r ?? MAX_DAILY_MISSION_REFRESHES)),
    0,
    MAX_DAILY_MISSION_REFRESHES
  );
  const slot = data.ch.l[slotIndex];
  if (!slot || !slot.c || currentRefreshes <= 0) {
    return { ok: false, refreshesLeft: currentRefreshes, newMissionIndex: slot?.i ?? 0, data };
  }

  const usedIndices = new Set(data.ch.l.map((s) => s.i));
  let candidates = [...MISSION_POOL.keys()].filter((idx) => !usedIndices.has(idx));
  if (candidates.length === 0) {
    candidates = [...MISSION_POOL.keys()].filter((idx) => idx !== slot.i);
  }
  const pickedIdx =
    candidates[Math.min(candidates.length - 1, Math.max(0, Math.floor(rng() * candidates.length)))] ?? 0;

  const nextRefreshes = currentRefreshes - 1;
  const nextList = data.ch.l.map((item, idx) =>
    idx === slotIndex ? { i: pickedIdx, p: 0, c: 0 } : item
  );

  return {
    ok: true,
    refreshesLeft: nextRefreshes,
    newMissionIndex: pickedIdx,
    data: {
      ...data,
      ch: {
        ...data.ch,
        l: nextList,
        r: nextRefreshes,
      },
    },
  };
}

export function applyMatchReward(
  data: PlayerSaveData,
  mode: Exclude<GameMode, 'LOBBY'>,
  coinsEarned: number,
  gemsEarned: number,
  won: boolean
): { data: PlayerSaveData; xpEarned: number; leveledUp: boolean; levelUpGems: number } {
  const xpEarned = 40 + (won ? 30 : 0);
  const prevLevel = Math.floor((data.xp || 0) / 100);
  const nextXp = (data.xp || 0) + xpEarned;
  const nextLevel = Math.floor(nextXp / 100);
  const leveledUp = nextLevel > prevLevel;
  const levelUpGems = leveledUp ? (nextLevel - prevLevel) * 3 : 0;

  let next: PlayerSaveData = {
    ...data,
    coins: data.coins + Math.max(0, coinsEarned),
    gems: data.gems + Math.max(0, gemsEarned) + levelUpGems,
    xp: nextXp,
  };
  next = recordChallengeEvent(next, 'play', 1);
  if (coinsEarned > 0) {
    next = recordChallengeEvent(next, 'coins', coinsEarned);
  }
  if (won) {
    next = recordChallengeEvent(next, `win_${mode}`, 1);
  }
  return { data: next, xpEarned, leveledUp, levelUpGems };
}

export function mergeCloudAndLocalSave(
  cloud: PlayerSaveData,
  local: PlayerSaveData
): PlayerSaveData {
  const ownUnion = new Set<string>([...cloud.own, ...local.own]);
  const acUnion: Record<string, number> = { ...cloud.ac, ...local.ac };

  return sanitizeSaveData(
    {
      ...cloud,
      displayName: cloud.displayName || local.displayName,
      coins: Math.max(cloud.coins, local.coins),
      gems: Math.max(cloud.gems, local.gems),
      xp: Math.max(cloud.xp, local.xp),
      own: [...ownUnion].slice(0, 160),
      st: {
        goal: Math.max(cloud.st.goal, local.st.goal),
        kill: Math.max(cloud.st.kill, local.st.kill),
        win: Math.max(cloud.st.win, local.st.win),
        play: Math.max(cloud.st.play, local.st.play),
        rcoin: Math.max(cloud.st.rcoin, local.st.rcoin),
      },
      ac: acUnion,
      graphicsQuality: local.graphicsQuality ?? cloud.graphicsQuality ?? 'ultra',
      anthemEnabled: local.anthemEnabled ?? cloud.anthemEnabled ?? true,
      anthemVolume: local.anthemVolume ?? cloud.anthemVolume ?? 0.85,
      guardMaskShape: local.guardMaskShape ?? cloud.guardMaskShape ?? 'triangle',
      soccerStreak: Math.max(cloud.soccerStreak ?? 0, local.soccerStreak ?? 0),
      soccerArena: cloud.soccerArena ?? local.soccerArena ?? 'classic',
      controllerCfg: local.controllerCfg ?? cloud.controllerCfg ?? { ...DEFAULT_CONTROLLER_CFG },
    },
    cloud.displayName
  );
}

export function formatTimerMMSS(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function computeKartPosition(progs: number[], playerIdx = 0): number {
  const target = progs[playerIdx] ?? 0;
  let ahead = 0;
  for (let i = 0; i < progs.length; i++) {
    if (i !== playerIdx && progs[i] > target) ahead++;
  }
  return ahead + 1;
}

export type BotTacticalDecision = 'cover' | 'retreat' | 'flank' | 'strafe' | 'advance';

export function chooseBotTacticalAction(params: {
  hp: number;
  maxHp: number;
  distToPlayer: number;
  canSeePlayer: boolean;
  elapsedSinceHurt: number;
  archetype: 'rusher' | 'kiter' | 'flanker';
}): BotTacticalDecision {
  const hpRatio = params.maxHp > 0 ? params.hp / params.maxHp : 1;
  if (hpRatio < 0.38 || (params.elapsedSinceHurt < 1.1 && hpRatio < 0.72)) {
    return 'cover';
  }
  if (!params.canSeePlayer) {
    return params.archetype === 'flanker' ? 'flank' : 'advance';
  }
  if (params.archetype === 'kiter' && params.distToPlayer < 10) {
    return 'retreat';
  }
  if (params.archetype === 'rusher' && params.distToPlayer > 7) {
    return 'advance';
  }
  if (params.archetype === 'flanker' && params.distToPlayer > 6) {
    return 'flank';
  }
  return 'strafe';
}

export function computeBombBlastImpact(params: {
  distToBlast: number;
  blastRadius?: number;
  hasShield: boolean;
}): { hit: boolean; spinTime: number; shieldBroken: boolean } {
  const radius = params.blastRadius ?? 4.6;
  if (params.distToBlast > radius) {
    return { hit: false, spinTime: 0, shieldBroken: false };
  }
  if (params.hasShield) {
    return { hit: false, spinTime: 0, shieldBroken: true };
  }
  const proximity = clamp(1 - params.distToBlast / radius, 0.25, 1);
  return {
    hit: true,
    spinTime: Number((0.9 + proximity * 0.75).toFixed(2)),
    shieldBroken: false,
  };
}

export function resolveSoccerGoal(params: {
  ballX: number;
  ballY: number;
  pitchHalfLength: number;
  leftGoalHeight: number;
  rightGoalHeight: number;
}): { scored: 'player' | 'ai' | null; hitRoof: boolean; hitWallAbove: boolean } {
  const ax = Math.abs(params.ballX);
  const sg = Math.sign(params.ballX);
  const goalH = sg > 0 ? params.rightGoalHeight : params.leftGoalHeight;

  if (ax > params.pitchHalfLength + 0.35 && params.ballY <= goalH - 0.2) {
    return {
      scored: sg > 0 ? 'player' : 'ai',
      hitRoof: false,
      hitWallAbove: false,
    };
  }
  if (ax > params.pitchHalfLength - 0.55 && params.ballY > goalH - 0.2 && params.ballY <= goalH + 1.1) {
    return { scored: null, hitRoof: true, hitWallAbove: false };
  }
  if (ax > params.pitchHalfLength - 0.7 && params.ballY > goalH + 1.1) {
    return { scored: null, hitRoof: false, hitWallAbove: true };
  }
  return { scored: null, hitRoof: false, hitWallAbove: false };
}

export type SoccerAiPersonality = 'wall' | 'striker' | 'trickster';
export type SoccerSuperType = 'fireball' | 'freeze' | 'giant' | 'minigoal';
export type SoccerArenaTheme = 'classic' | 'night' | 'ice';

export function predictSoccerBallX(params: {
  ballX: number;
  ballY: number;
  ballVx: number;
  ballVy: number;
  gravity?: number;
  pitchHalfLength: number;
}): number {
  const g = params.gravity ?? 26;
  const L = params.pitchHalfLength;
  let x = params.ballX;
  let y = params.ballY;
  let vx = params.ballVx;
  let vy = params.ballVy;
  const step = 0.05;
  for (let i = 0; i < 24; i++) {
    vy -= g * step;
    x += vx * step;
    y += vy * step;
    if (y <= 0.7) {
      y = 0.7;
      vy = Math.abs(vy) * 0.78;
    }
    if (x > L - 0.7 || x < -L + 0.7) {
      x = clamp(x, -L + 0.7, L - 0.7);
      vx *= -0.8;
    }
    if (y <= 1.75 && i >= 2) {
      return x;
    }
  }
  return clamp(x, -L + 1.2, L - 1.2);
}

export function chooseSoccerAiAction(params: {
  aiX: number;
  aiY: number;
  playerX: number;
  ballX: number;
  ballY: number;
  ballVx: number;
  ballVy: number;
  pitchHalfLength: number;
  personality: SoccerAiPersonality;
  difficulty: number;
  timeLeft: number;
  aiCharge: number;
  playerScore: number;
  aiScore: number;
}): {
  targetX: number;
  speedScale: number;
  wantJump: boolean;
  kickMode: 0 | 1 | 2;
  wantSuper: boolean;
} {
  const L = params.pitchHalfLength;
  const predictedX = predictSoccerBallX({
    ballX: params.ballX,
    ballY: params.ballY,
    ballVx: params.ballVx,
    ballVy: params.ballVy,
    pitchHalfLength: L,
  });
  const df = clamp(params.difficulty, 0, 2);
  // Fairer, less stubborn pacing on Easy/Normal while keeping Hard competitive
  const clutchBoost = params.timeLeft <= 15 && params.aiScore < params.playerScore ? 1.07 : 1;
  const diffBase = [0.68, 0.84, 1.02][df] * clutchBoost;

  // Determine defensive retreat or offensive attack X with gentle recovery slack
  const slack = [1.85, 1.55, 1.28][df];
  let targetX = clamp(predictedX + slack, -L + 2.2, L - 1.7);

  // If ball slipped behind AI toward AI goal, track back at a readable pace
  if (params.ballX > params.aiX + 0.65) {
    targetX = clamp(Math.max(params.ballX + 1.9, L - 2.9), -L + 2.2, L - 1.5);
  } else if (params.personality === 'wall') {
    if (params.ballX < 0.8) {
      targetX = clamp(L * 0.56, 3.0, L - 2.4);
    } else {
      targetX = clamp(Math.max(predictedX + 1.65, 2.2), 2.0, L - 1.6);
    }
  } else if (params.personality === 'striker') {
    targetX = clamp(predictedX + 1.35, -L + 2.6, L - 2.0);
  } else if (params.personality === 'trickster') {
    targetX = clamp(predictedX + (params.ballX > 2 ? 1.55 : 1.2), -L + 2.8, L - 1.8);
  }

  // Danger guard when high ball drops into AI penalty box
  if (params.ballX > L - 4.8 && params.ballY > 2.8 && params.ballVx > 0.5) {
    targetX = clamp(L - 2.1, 2.2, L - 1.4);
  }

  let wantJump = false;
  const jumpWindow = [2.05, 2.4, 2.85][df];
  if (params.ballY > 2.35 && params.ballY < 7.2 && Math.abs(params.ballX - params.aiX) < jumpWindow) {
    if (params.ballVy < 5.5 || params.ballX > params.aiX - 1.35) {
      wantJump = true;
    }
  }

  let kickMode: 0 | 1 | 2 = 0;
  const kickReach = Math.hypot(params.ballX - (params.aiX - 1.4), params.ballY - params.aiY - 0.75);
  const kickDist = [2.05, 2.2, 2.35][df];
  if (kickReach < kickDist && params.ballX <= params.aiX + 0.25) {
    const playerBlockingAhead =
      params.playerX < params.aiX &&
      params.aiX - params.playerX < 4.0 &&
      params.playerX > -L + 3.2;
    if (params.personality === 'trickster' && df >= 1) {
      kickMode = 2; // smart lob over player
    } else if (playerBlockingAhead && df >= 2) {
      kickMode = 2;
    } else {
      kickMode = 1;
    }
  }

  // Only unleash AI Super when losing or in late clutch moments, preventing frustrating spam
  const wantSuper =
    params.aiCharge >= 100 &&
    df >= 1 &&
    (params.aiScore < params.playerScore || params.timeLeft <= 22) &&
    ((params.ballX > 2.5 && params.ballVx > 6.5) || Math.abs(params.aiX - params.ballX) < 3.2);

  return {
    targetX,
    speedScale: diffBase,
    wantJump,
    kickMode,
    wantSuper,
  };
}

export function computeSoccerShotVector(params: {
  direction: number;
  isLob: boolean;
  isSuper: boolean;
  charge01?: number;
  playerVx?: number;
  playerY?: number;
}): { vx: number; vy: number; spinZ: number } {
  const dir = params.direction >= 0 ? 1 : -1;
  const charge = clamp(params.charge01 ?? 0.75, 0.2, 1.2);
  const superMul = params.isSuper ? 1.52 : 1;
  const airBonus = (params.playerY ?? 0) > 0.25 ? 2.4 : 0;
  const momentumBonus = Math.abs(params.playerVx ?? 0) * 0.32;

  if (params.isLob) {
    return {
      vx: dir * (12.8 + charge * 2.2) * superMul,
      vy: 20.5 + charge * 2.5,
      spinZ: dir * 5.2,
    };
  }

  return {
    vx: dir * ((21.5 + charge * 4.5 + momentumBonus) * superMul),
    vy: 4.8 + charge * 1.4 + airBonus,
    spinZ: -dir * (5.5 + charge * 2.5),
  };
}

export function stepBallMagnusSpin(params: {
  vx: number;
  vy: number;
  spinZ: number;
  dt: number;
}): { vx: number; vy: number; spinZ: number } {
  const { dt } = params;
  const magnusScale = 0.024;
  const ax = -params.vy * params.spinZ * magnusScale;
  const ay = params.vx * params.spinZ * magnusScale;
  const drag = Math.exp(-0.045 * dt);
  return {
    vx: (params.vx + ax * dt) * drag,
    vy: (params.vy + ay * dt) * drag,
    spinZ: params.spinZ * Math.exp(-0.85 * dt),
  };
}

export function stepIceFreeze(params: {
  freezeTimer: number;
  mashPressed: boolean;
  dt: number;
}): number {
  if (params.freezeTimer <= 0) return 0;
  const mashReduction = params.mashPressed ? 0.42 : 0;
  return Math.max(0, params.freezeTimer - params.dt - mashReduction);
}

export function computeSoccerStreakBonus(params: {
  baseCoins: number;
  winStreak: number;
}): { totalCoins: number; bonusCoins: number; hasStreakBonus: boolean } {
  const hasStreakBonus = params.winStreak >= 3;
  const totalCoins = hasStreakBonus ? Math.round(params.baseCoins * 1.5) : params.baseCoins;
  return {
    totalCoins,
    bonusCoins: totalCoins - params.baseCoins,
    hasStreakBonus,
  };
}

export const APP_VERSION = '2.4.0';

export type PlayableModeId = Exclude<GameMode, 'LOBBY' | 'DEVROOM'>;

export interface PlayableModeDef {
  id: PlayableModeId;
  title: string;
  subtitle: string;
  loadingStage: string;
  activeBg: string;
  ctaRing: string;
}

export const PLAYABLE_MODES: PlayableModeDef[] = [
  {
    id: 'HEADBALL',
    title: 'سوبر سوكر',
    subtitle: 'كرة رأس وقدرات خارقة',
    loadingStage: 'تجهيز الملعب والكرة والجمهور...',
    activeBg: 'bg-gradient-to-b from-[#2196f3] to-[#0d47a1] border-white ring-2 ring-[#081229]',
    ctaRing: 'ring-4 ring-[#4cc9f0]/75',
  },
  {
    id: 'LONEWOLF',
    title: 'كلاش سكواد 4v4',
    subtitle: '4 ضد 4 · 7 جولات · شراء وتكتيك',
    loadingStage: 'تجهيز ساحة كلاش سكواد 4v4 والزون...',
    activeBg: 'bg-gradient-to-b from-[#ef5350] to-[#b71c1c] border-white ring-2 ring-[#081229]',
    ctaRing: 'ring-4 ring-[#ff6b6b]/75',
  },
  {
    id: 'RACING',
    title: 'سباق الكارت',
    subtitle: 'انجراف وتيربو وقنابل',
    loadingStage: 'تجهيز المضمار والمركبات...',
    activeBg: 'bg-gradient-to-b from-[#ffa726] to-[#e65100] border-white ring-2 ring-[#081229]',
    ctaRing: 'ring-4 ring-[#ffa726]/80',
  },
];

export function compareSemver(a: string, b: string): -1 | 0 | 1 {
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .slice(0, 3)
      .map((n) => {
        const parsed = parseInt(n, 10);
        return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
      });
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function shouldPromptAppUpdate(params: {
  localVersion: string;
  remoteVersion: string | null | undefined;
  localBuildId?: string;
  remoteBuildId?: string | null;
  swWaiting?: boolean;
}): boolean {
  if (params.swWaiting) return true;
  if (params.remoteVersion && compareSemver(params.remoteVersion, params.localVersion) === 1) {
    return true;
  }
  if (
    params.localBuildId &&
    params.remoteBuildId &&
    params.localBuildId !== 'dev' &&
    params.remoteBuildId !== 'dev' &&
    params.localBuildId !== params.remoteBuildId
  ) {
    return true;
  }
  return false;
}

export const DEFAULT_OTA_ORIGIN =
  'https://ais-pre-zhr2z73iphbm66nsld2rkf-722492838451.europe-west3.run.app';

export function resolveOtaVersionUrl(params: {
  isNative: boolean;
  otaOrigin?: string | null;
}): string {
  if (!params.isNative) {
    return '/version.json';
  }
  const cleanOrigin = (params.otaOrigin || DEFAULT_OTA_ORIGIN).trim().replace(/\/+$/, '');
  return `${cleanOrigin}/version.json`;
}

export function shouldDownloadCapacitorOta(params: {
  isNative: boolean;
  localVersion: string;
  localBuildId?: string;
  remoteVersion?: string | null;
  remoteBuildId?: string | null;
  bundleUrl?: string | null;
  alreadyDownloadedVersion?: string | null;
}): boolean {
  if (!params.isNative) return false;
  const url = (params.bundleUrl || '').trim();
  if (!url.startsWith('https://')) return false;
  const hasNewer = shouldPromptAppUpdate({
    localVersion: params.localVersion,
    remoteVersion: params.remoteVersion,
    localBuildId: params.localBuildId,
    remoteBuildId: params.remoteBuildId,
    swWaiting: false,
  });
  if (!hasNewer) return false;
  const targetId = (params.remoteBuildId || params.remoteVersion || '').trim();
  if (targetId && params.alreadyDownloadedVersion === targetId) return false;
  return true;
}

export function shouldFlushPendingCloudSync(params: {
  dirty: boolean;
  isOnline: boolean;
  isSignedIn: boolean;
}): boolean {
  return Boolean(params.dirty && params.isOnline && params.isSignedIn);
}




