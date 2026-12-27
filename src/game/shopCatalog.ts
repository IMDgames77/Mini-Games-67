import {
  EMOTES,
  HATS,
  SKINS,
  TRAILS,
  WEAPON_SKINS,
  type PlayerSaveData,
  type RarityId,
  type ShopCategory,
} from './rules';

export const SHOP_STORAGE_KEY = 'ba6_shop_v1';

export type ShopSectionTab = 'offers' | 'catalog' | 'wheels' | 'bundles' | 'free' | 'gems' | 'extras';

export interface ShopRewardItem {
  kind: 'skin' | 'emote' | 'hat' | 'trail' | 'weapon' | 'coins' | 'gems';
  index?: number;
  amount?: number;
  label: string;
}

export interface ShopOfferDef {
  id: string;
  section: 'offers' | 'bundles' | 'gems' | 'extras';
  title: string;
  subtitle: string;
  description: string;
  rarity: RarityId;
  badge?: string;
  discountPct?: number;
  stockLimit?: number;
  priceCurrency: 'coins' | 'gems' | 'free';
  price: number;
  originalPrice?: number;
  theme: 'orange' | 'cyan' | 'purple' | 'gold' | 'emerald' | 'pink';
  expiresCycleHours: number;
  previewTarget?: { cat: ShopCategory; index: number };
  rewards: ShopRewardItem[];
}

export interface ShopWheelSlice {
  id: string;
  label: string;
  weight: number;
  color: string;
  rarity: RarityId;
  reward: ShopRewardItem;
}

export interface ShopWheelDef {
  id: string;
  title: string;
  subtitle: string;
  costCurrency: 'coins' | 'gems' | 'free';
  cost: number;
  cooldownHours?: number;
  theme: 'blue' | 'purple' | 'gold' | 'emerald';
  badge?: string;
  slices: ShopWheelSlice[];
}

export interface ShopPersistedState {
  claimedOffers: Record<string, number>;
  dailyFreeClaimAt: number;
  freeWheelClaimAt: number;
  wheelSpins: Record<string, number>;
  cycleEpochMs: number;
}

export function createDefaultShopState(nowMs = Date.now()): ShopPersistedState {
  return {
    claimedOffers: {},
    dailyFreeClaimAt: 0,
    freeWheelClaimAt: 0,
    wheelSpins: {},
    cycleEpochMs: nowMs,
  };
}

export function loadShopState(nowMs = Date.now()): ShopPersistedState {
  if (typeof localStorage === 'undefined') return createDefaultShopState(nowMs);
  try {
    const raw = localStorage.getItem(SHOP_STORAGE_KEY);
    if (!raw) return createDefaultShopState(nowMs);
    const parsed = JSON.parse(raw) as Partial<ShopPersistedState>;
    return {
      claimedOffers: parsed.claimedOffers && typeof parsed.claimedOffers === 'object' ? parsed.claimedOffers : {},
      dailyFreeClaimAt: typeof parsed.dailyFreeClaimAt === 'number' ? parsed.dailyFreeClaimAt : 0,
      freeWheelClaimAt: typeof parsed.freeWheelClaimAt === 'number' ? parsed.freeWheelClaimAt : 0,
      wheelSpins: parsed.wheelSpins && typeof parsed.wheelSpins === 'object' ? parsed.wheelSpins : {},
      cycleEpochMs: typeof parsed.cycleEpochMs === 'number' ? parsed.cycleEpochMs : nowMs,
    };
  } catch {
    return createDefaultShopState(nowMs);
  }
}

export function saveShopState(state: ShopPersistedState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SHOP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export const DAILY_FREE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const FREE_WHEEL_COOLDOWN_MS = 12 * 60 * 60 * 1000;

export function getOfferRemainingMs(offer: ShopOfferDef, cycleEpochMs: number, nowMs = Date.now()): number {
  const periodMs = Math.max(1, offer.expiresCycleHours) * 60 * 60 * 1000;
  const elapsed = Math.max(0, nowMs - cycleEpochMs);
  const rem = periodMs - (elapsed % periodMs);
  return rem;
}

export function formatCountdownHMS(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function canClaimCooldown(lastClaimMs: number, cooldownMs: number, nowMs = Date.now()): boolean {
  if (lastClaimMs <= 0) return true;
  return nowMs - lastClaimMs >= cooldownMs;
}

export const SHOP_OFFERS: ShopOfferDef[] = [
  {
    id: 'offer_winter_girl',
    section: 'offers',
    title: 'فتاة الشتاء',
    subtitle: 'سكن GLB أنيق متكامل',
    description: 'سكن فتاة الشتاء الكامل مع دعم كامل لجميع الحركات والرقصات وتركيب القبعات والأقنعة.',
    rarity: 'legend',
    badge: 'مميز',
    priceCurrency: 'gems',
    price: 85,
    stockLimit: 1,
    theme: 'cyan',
    expiresCycleHours: 48,
    previewTarget: { cat: 'sk', index: 28 },
    rewards: [{ kind: 'skin', index: 28, label: 'فتاة الشتاء' }],
  },
  {
    id: 'offer_tactical_agent',
    section: 'offers',
    title: 'العميل التكتيكي V2',
    subtitle: 'سكن خرافي قتالي GLB',
    description: 'العميل التكتيكي المطوّر بالكامل مع جميع الحركات القتالية والرقصات وتركيب القبعات والأقنعة.',
    rarity: 'mythic',
    badge: 'حصري',
    priceCurrency: 'gems',
    price: 115,
    originalPrice: 135,
    discountPct: 15,
    stockLimit: 1,
    theme: 'cyan',
    expiresCycleHours: 48,
    previewTarget: { cat: 'sk', index: 29 },
    rewards: [{ kind: 'skin', index: 29, label: 'العميل التكتيكي V2' }],
  },
  {
    id: 'offer_doge_mask',
    section: 'offers',
    title: 'ماسك الدوج',
    subtitle: 'قناع كامل للرأس GLB',
    description: 'قناع دوج روبلوكس يغطي كامل الرأس بشكل مثالي ويعمل على جميع السكنات وGLB بدون تشويه.',
    rarity: 'mythic',
    badge: 'ماسك',
    priceCurrency: 'gems',
    price: 95,
    stockLimit: 1,
    theme: 'gold',
    expiresCycleHours: 48,
    previewTarget: { cat: 'hat', index: 16 },
    rewards: [{ kind: 'hat', index: 16, label: 'ماسك الدوج' }],
  },
  {
    id: 'offer_awp_ice',
    section: 'offers',
    title: 'AWP الجليد',
    subtitle: 'قناص GLB بتأثير جليدي',
    description: 'قناص L115 AWP الحقيقي بتأثيرات جليدية نيونية لامعة وألوان عالية الوضوح.',
    rarity: 'mythic',
    badge: 'سلاح GLB',
    priceCurrency: 'gems',
    price: 120,
    stockLimit: 1,
    theme: 'cyan',
    expiresCycleHours: 48,
    previewTarget: { cat: 'wp', index: 15 },
    rewards: [{ kind: 'weapon', index: 15, label: 'AWP الجليد' }],
  },
  {
    id: 'offer_yamal_star',
    section: 'offers',
    title: 'موهبة الملعب',
    subtitle: 'سكن أسطوري بتفاصيل فائقة',
    description: 'شعر كيرلي فيد ثلاثي الأبعاد، قميص أزرق وأحمر منقسم بشعار ذهبي وحذاء كرة احترافي.',
    rarity: 'legend',
    badge: 'حصري',
    priceCurrency: 'gems',
    price: 75,
    stockLimit: 1,
    theme: 'cyan',
    expiresCycleHours: 48,
    previewTarget: { cat: 'sk', index: 26 },
    rewards: [{ kind: 'skin', index: 26, label: 'موهبة الملعب' }],
  },
  {
    id: 'offer_blue_rockstar',
    section: 'offers',
    title: 'روكستار الأزرق',
    subtitle: 'هودي أزرق وسماعات بيضاء',
    description: 'هودي سحاب سماوي برسومات ROCKSTAR، سماعات سلكية بيضاء، جينز باغي بسلسلة فضية وشعر أنمي متدرج.',
    rarity: 'legend',
    badge: 'جديد',
    priceCurrency: 'gems',
    price: 75,
    stockLimit: 1,
    theme: 'cyan',
    expiresCycleHours: 48,
    previewTarget: { cat: 'sk', index: 27 },
    rewards: [{ kind: 'skin', index: 27, label: 'روكستار الأزرق' }],
  },
  {
    id: 'offer_boogie_emote',
    section: 'offers',
    title: 'بوجي داون',
    subtitle: 'رقصة كلاسيكية بموسيقى',
    description: 'رقصة البوجي داون الكاملة مع القفز وحركة الأيدي المتبادلة والموسيقى الأصلية.',
    rarity: 'legend',
    badge: 'موسيقي',
    priceCurrency: 'coins',
    price: 2450,
    stockLimit: 1,
    theme: 'purple',
    expiresCycleHours: 24,
    previewTarget: { cat: 'em', index: 17 },
    rewards: [{ kind: 'emote', index: 17, label: 'بوجي داون' }],
  },
  {
    id: 'offer_groove_emote',
    section: 'offers',
    title: 'رقصة الإيقاع',
    subtitle: 'رقصة أنمي إيقاعية',
    description: 'انسيابية الورك مع حركات الكتف السريعة والموسيقى المتزامنة بالكامل.',
    rarity: 'mythic',
    badge: 'نادر',
    priceCurrency: 'gems',
    price: 100,
    stockLimit: 1,
    theme: 'cyan',
    expiresCycleHours: 24,
    previewTarget: { cat: 'em', index: 16 },
    rewards: [{ kind: 'emote', index: 16, label: 'رقصة الإيقاع' }],
  },
  {
    id: 'offer_captain_emote',
    section: 'offers',
    title: 'رقصة الكابتن',
    subtitle: 'قفزة وحماس ملكي',
    description: 'قفزات القرفصاء المرحة والتلويح الإيقاعي بالذراعين مع الموسيقى الأصلية.',
    rarity: 'legend',
    badge: 'حماسي',
    priceCurrency: 'coins',
    price: 2350,
    stockLimit: 1,
    theme: 'orange',
    expiresCycleHours: 24,
    previewTarget: { cat: 'em', index: 15 },
    rewards: [{ kind: 'emote', index: 15, label: 'رقصة الكابتن' }],
  },
  {
    id: 'offer_star_girl',
    section: 'offers',
    title: 'نجمة الساحة',
    subtitle: 'سكن أسطوري جديد كلياً',
    description: 'شعر أشقر متموج بملامح أنمي واضحة، تيشيرت رمادي برباط وجينز أزرق مع حذاء رياضي أحمر وأبيض.',
    rarity: 'legend',
    badge: 'عرض اليوم',
    priceCurrency: 'gems',
    price: 55,
    originalPrice: 65,
    discountPct: 15,
    stockLimit: 1,
    theme: 'pink',
    expiresCycleHours: 48,
    previewTarget: { cat: 'sk', index: 24 },
    rewards: [{ kind: 'skin', index: 24, label: 'نجمة الساحة' }],
  },
  {
    id: 'offer_rockstar',
    section: 'offers',
    title: 'فتى الروكستار',
    subtitle: 'سكن أسطوري بطابع الشارع',
    description: 'شعر أسود شائك بعيون أرجوانية لامعة، هودي سحاب أسود برسومات فضية وجينز داكن وحذاء سكيت.',
    rarity: 'legend',
    badge: 'مميز',
    priceCurrency: 'gems',
    price: 65,
    stockLimit: 1,
    theme: 'purple',
    expiresCycleHours: 48,
    previewTarget: { cat: 'sk', index: 25 },
    rewards: [{ kind: 'skin', index: 25, label: 'فتى الروكستار' }],
  },
  {
    id: 'offer_alors_emote',
    section: 'offers',
    title: 'رقصة ألوور',
    subtitle: 'رقصة موسيقية أصلية',
    description: 'حركة إيقاعية ناعمة متزامنة مع الموسيقى الأصلية وتستمر بدون توقف في اللوبي.',
    rarity: 'legend',
    badge: 'موسيقي',
    stockLimit: 1,
    priceCurrency: 'coins',
    price: 2300,
    theme: 'cyan',
    expiresCycleHours: 24,
    previewTarget: { cat: 'em', index: 13 },
    rewards: [{ kind: 'emote', index: 13, label: 'رقصة ألوور' }],
  },
  {
    id: 'offer_festive_emote',
    section: 'offers',
    title: 'رقصة النجمة',
    subtitle: 'رقصة احتفالية بموسيقى',
    description: 'إشارة يد لطيفة متبوعة بقفزات نشيطة وتلويح سريع بالأذرع مع الموسيقى الحماسية الأصلية.',
    rarity: 'mythic',
    badge: 'حصري',
    stockLimit: 1,
    priceCurrency: 'gems',
    price: 105,
    theme: 'gold',
    expiresCycleHours: 24,
    previewTarget: { cat: 'em', index: 14 },
    rewards: [{ kind: 'emote', index: 14, label: 'رقصة النجمة' }],
  },
  {
    id: 'bundle_star_pack',
    section: 'bundles',
    title: 'حزمة نجمة الساحة',
    subtitle: 'سكن + رقصة النجمة + عملات',
    description: 'احصل على سكن نجمة الساحة مع رقصة النجمة الأصلية و 500 عملة ذهبية بسعر خاص.',
    rarity: 'mythic',
    badge: 'متبقي 1',
    discountPct: 45,
    stockLimit: 1,
    priceCurrency: 'gems',
    price: 18,
    originalPrice: 33,
    theme: 'pink',
    expiresCycleHours: 72,
    previewTarget: { cat: 'sk', index: 24 },
    rewards: [
      { kind: 'skin', index: 24, label: 'نجمة الساحة' },
      { kind: 'emote', index: 14, label: 'رقصة النجمة' },
      { kind: 'coins', amount: 500, label: '500 عملة' },
    ],
  },
  {
    id: 'bundle_rock_pack',
    section: 'bundles',
    title: 'حزمة الروكستار',
    subtitle: 'سكن + رقصة ألوور + عملات',
    description: 'سكن فتى الروكستار مع رقصة ألوور الموسيقية و 450 عملة ذهبية لإطلالة كاملة.',
    rarity: 'legend',
    badge: '-40%',
    discountPct: 40,
    stockLimit: 1,
    priceCurrency: 'gems',
    price: 16,
    originalPrice: 27,
    theme: 'purple',
    expiresCycleHours: 72,
    previewTarget: { cat: 'sk', index: 25 },
    rewards: [
      { kind: 'skin', index: 25, label: 'فتى الروكستار' },
      { kind: 'emote', index: 13, label: 'رقصة ألوور' },
      { kind: 'coins', amount: 450, label: '450 عملة' },
    ],
  },
  {
    id: 'bundle_champion_starter',
    section: 'bundles',
    title: 'حزمة البطل الذهبية',
    subtitle: 'تاج ملكي + أثر ذهبي + 350 عملة',
    description: 'تاج ملكي لامع مع أثر النجوم الذهبي ورصيد إضافي للانطلاق في كل البطولات.',
    rarity: 'legend',
    badge: 'عرض قوي',
    discountPct: 50,
    stockLimit: 1,
    priceCurrency: 'coins',
    price: 220,
    originalPrice: 440,
    theme: 'gold',
    expiresCycleHours: 48,
    previewTarget: { cat: 'hat', index: 1 },
    rewards: [
      { kind: 'hat', index: 1, label: 'تاج ملكي' },
      { kind: 'trail', index: 3, label: 'أثر ذهبي' },
      { kind: 'coins', amount: 150, label: '150 عملة' },
    ],
  },
  {
    id: 'gems_pack_1',
    section: 'gems',
    title: 'حفنة جواهر (5)',
    subtitle: 'مقابل عملاتك الذهبية',
    description: 'استبدل 125 عملة ذهبية بـ 5 جواهر لامعة فوراً.',
    rarity: 'rare',
    badge: 'سريع',
    priceCurrency: 'coins',
    price: 125,
    theme: 'cyan',
    expiresCycleHours: 24,
    rewards: [{ kind: 'gems', amount: 5, label: '5 جواهر' }],
  },
  {
    id: 'gems_pack_2',
    section: 'gems',
    title: 'كيس جواهر (12)',
    subtitle: 'وفر أكثر عند الاستبدال',
    description: 'احصل على 12 جوهرة مقابل 280 عملة ذهبية فقط.',
    rarity: 'epic',
    badge: 'الأفضل',
    discountPct: 10,
    priceCurrency: 'coins',
    price: 280,
    originalPrice: 300,
    theme: 'purple',
    expiresCycleHours: 24,
    rewards: [{ kind: 'gems', amount: 12, label: '12 جوهرة' }],
  },
  {
    id: 'gems_to_coins',
    section: 'gems',
    title: 'صندوق عملات (300)',
    subtitle: 'تحويل سريع من الجواهر',
    description: 'حوّل 8 جواهر إلى 300 عملة ذهبية لشراء السكنات والرقصات.',
    rarity: 'legend',
    priceCurrency: 'gems',
    price: 8,
    theme: 'gold',
    expiresCycleHours: 24,
    rewards: [{ kind: 'coins', amount: 300, label: '300 عملة' }],
  },
  {
    id: 'extra_starter_box',
    section: 'extras',
    title: 'صندوق البداية',
    subtitle: 'دفعة عملات + جوهرة واحدة',
    description: 'صندوق تعزيز يحتوي على 220 عملة وجوهرة لتسريع تقدمك في الأرينا.',
    rarity: 'rare',
    badge: 'يومي',
    stockLimit: 1,
    priceCurrency: 'coins',
    price: 90,
    theme: 'emerald',
    expiresCycleHours: 24,
    rewards: [
      { kind: 'coins', amount: 220, label: '220 عملة' },
      { kind: 'gems', amount: 1, label: 'جوهرة' },
    ],
  },
  {
    id: 'extra_aura_box',
    section: 'extras',
    title: 'صندوق الهالة السماوية',
    subtitle: 'أثر برق سماوي + 3 جواهر',
    description: 'تأثير برق سماوي يرافق بطلك في الملعب والسباق مع جواهر إضافية.',
    rarity: 'epic',
    badge: 'مميز',
    stockLimit: 1,
    priceCurrency: 'gems',
    price: 9,
    theme: 'cyan',
    expiresCycleHours: 48,
    previewTarget: { cat: 'tr', index: 6 },
    rewards: [
      { kind: 'trail', index: 6, label: 'برق سماوي' },
      { kind: 'gems', amount: 3, label: '3 جواهر' },
    ],
  },
];

export const SHOP_WHEELS: ShopWheelDef[] = [
  {
    id: 'wheel_lucky',
    title: 'العجلة المحظوظة',
    subtitle: 'لفة مجانية كل 12 ساعة!',
    costCurrency: 'free',
    cost: 0,
    cooldownHours: 12,
    theme: 'emerald',
    badge: 'مجاني',
    slices: [
      { id: 'l1', label: '60 عملة', weight: 32, color: '#10b981', rarity: 'common', reward: { kind: 'coins', amount: 60, label: '60 عملة' } },
      { id: 'l2', label: '120 عملة', weight: 24, color: '#0ea5e9', rarity: 'rare', reward: { kind: 'coins', amount: 120, label: '120 عملة' } },
      { id: 'l3', label: '2 جواهر', weight: 16, color: '#a855f7', rarity: 'epic', reward: { kind: 'gems', amount: 2, label: '2 جواهر' } },
      { id: 'l4', label: '90 عملة', weight: 18, color: '#22c55e', rarity: 'common', reward: { kind: 'coins', amount: 90, label: '90 عملة' } },
      { id: 'l5', label: '4 جواهر', weight: 7, color: '#f59e0b', rarity: 'legend', reward: { kind: 'gems', amount: 4, label: '4 جواهر' } },
      { id: 'l6', label: 'أثر قلوب', weight: 3, color: '#ec4899', rarity: 'mythic', reward: { kind: 'trail', index: 8, label: 'قلوب وردية' } },
    ],
  },
  {
    id: 'wheel_epic',
    title: 'العجلة الملحمية',
    subtitle: 'فرصة عالية للرقصات والعملات',
    costCurrency: 'coins',
    cost: 120,
    theme: 'purple',
    badge: 'الأكثر طلباً',
    slices: [
      { id: 'e1', label: '150 عملة', weight: 28, color: '#6366f1', rarity: 'rare', reward: { kind: 'coins', amount: 150, label: '150 عملة' } },
      { id: 'e2', label: '5 جواهر', weight: 20, color: '#a855f7', rarity: 'epic', reward: { kind: 'gems', amount: 5, label: '5 جواهر' } },
      { id: 'e3', label: 'رقصة ألوور', weight: 10, color: '#0ea5e9', rarity: 'legend', reward: { kind: 'emote', index: 13, label: 'رقصة ألوور' } },
      { id: 'e4', label: '240 عملة', weight: 20, color: '#ec4899', rarity: 'epic', reward: { kind: 'coins', amount: 240, label: '240 عملة' } },
      { id: 'e5', label: 'يامال 304', weight: 12, color: '#f43f5e', rarity: 'epic', reward: { kind: 'emote', index: 2, label: 'يامال 304' } },
      { id: 'e6', label: '10 جواهر', weight: 10, color: '#f59e0b', rarity: 'legend', reward: { kind: 'gems', amount: 10, label: '10 جواهر' } },
    ],
  },
  {
    id: 'wheel_legend',
    title: 'العجلة الأسطورية',
    subtitle: 'سكنات نجمة الساحة والروكستار!',
    costCurrency: 'gems',
    cost: 6,
    theme: 'gold',
    badge: 'أسطوري',
    slices: [
      { id: 'g1', label: 'نجمة الساحة', weight: 14, color: '#ec4899', rarity: 'legend', reward: { kind: 'skin', index: 24, label: 'نجمة الساحة' } },
      { id: 'g2', label: 'فتى الروكستار', weight: 14, color: '#7c3aed', rarity: 'legend', reward: { kind: 'skin', index: 25, label: 'فتى الروكستار' } },
      { id: 'g3', label: 'رقصة النجمة', weight: 16, color: '#f59e0b', rarity: 'mythic', reward: { kind: 'emote', index: 14, label: 'رقصة النجمة' } },
      { id: 'g4', label: '450 عملة', weight: 24, color: '#0ea5e9', rarity: 'epic', reward: { kind: 'coins', amount: 450, label: '450 عملة' } },
      { id: 'g5', label: '12 جوهرة', weight: 18, color: '#10b981', rarity: 'legend', reward: { kind: 'gems', amount: 12, label: '12 جوهرة' } },
      { id: 'g6', label: 'برق سماوي', weight: 14, color: '#06b6d4', rarity: 'legend', reward: { kind: 'trail', index: 6, label: 'برق سماوي' } },
    ],
  },
];

export function rollWheelReward(
  wheel: ShopWheelDef,
  rand: () => number = Math.random
): { slice: ShopWheelSlice; index: number } {
  const total = wheel.slices.reduce((sum, s) => sum + Math.max(0, s.weight), 0);
  if (total <= 0) return { slice: wheel.slices[0], index: 0 };
  const target = Math.max(0, Math.min(0.999999, rand())) * total;
  let acc = 0;
  for (let i = 0; i < wheel.slices.length; i++) {
    acc += Math.max(0, wheel.slices[i].weight);
    if (target <= acc) return { slice: wheel.slices[i], index: i };
  }
  const last = wheel.slices.length - 1;
  return { slice: wheel.slices[last], index: last };
}

export function getWheelOddsPct(wheel: ShopWheelDef): Array<{ slice: ShopWheelSlice; pct: number }> {
  const total = wheel.slices.reduce((sum, s) => sum + Math.max(0, s.weight), 0) || 1;
  return wheel.slices.map((slice) => ({
    slice,
    pct: Math.round((slice.weight / total) * 1000) / 10,
  }));
}

export function rewardKeyOf(reward: ShopRewardItem): string | null {
  if (reward.kind === 'skin' && typeof reward.index === 'number') return `sk${reward.index}`;
  if (reward.kind === 'hat' && typeof reward.index === 'number') return `hat${reward.index}`;
  if (reward.kind === 'trail' && typeof reward.index === 'number') return `tr${reward.index}`;
  if (reward.kind === 'emote' && typeof reward.index === 'number') return `em${reward.index}`;
  if (reward.kind === 'weapon' && typeof reward.index === 'number') return `wp${reward.index}`;
  return null;
}

export function isOfferFullyOwned(offer: ShopOfferDef, ownedKeys: string[]): boolean {
  const cosmeticKeys = offer.rewards.map(rewardKeyOf).filter((k): k is string => Boolean(k));
  if (cosmeticKeys.length === 0) return false;
  return cosmeticKeys.every((k) => ownedKeys.includes(k));
}

export function applyShopRewardsToSave(
  save: PlayerSaveData,
  rewards: ShopRewardItem[],
  equipFirst = false
): { next: PlayerSaveData; granted: string[]; duplicateBonusCoins: number } {
  const ownSet = new Set(save.own);
  let coins = save.coins;
  let gems = save.gems;
  let sk = save.sk;
  let hat = save.hat;
  let tr = save.tr;
  let em = save.em ?? 0;
  let wp = save.wp ?? 0;
  let duplicateBonusCoins = 0;
  const granted: string[] = [];

  for (const r of rewards) {
    if (r.kind === 'coins') {
      const amt = Math.max(0, Math.floor(r.amount ?? 0));
      coins += amt;
      granted.push(`${amt} عملة`);
    } else if (r.kind === 'gems') {
      const amt = Math.max(0, Math.floor(r.amount ?? 0));
      gems += amt;
      granted.push(`${amt} جوهرة`);
    } else if (r.kind === 'skin' && typeof r.index === 'number' && SKINS[r.index]) {
      const k = `sk${r.index}`;
      if (ownSet.has(k)) {
        coins += 120;
        duplicateBonusCoins += 120;
        granted.push(`${SKINS[r.index].n} (+120 تعويض)`);
      } else {
        ownSet.add(k);
        if (equipFirst) sk = r.index;
        granted.push(SKINS[r.index].n);
      }
    } else if (r.kind === 'hat' && typeof r.index === 'number' && HATS[r.index]) {
      const k = `hat${r.index}`;
      if (ownSet.has(k)) {
        coins += 70;
        duplicateBonusCoins += 70;
        granted.push(`${HATS[r.index].n} (+70 تعويض)`);
      } else {
        ownSet.add(k);
        if (equipFirst) hat = r.index;
        granted.push(HATS[r.index].n);
      }
    } else if (r.kind === 'trail' && typeof r.index === 'number' && TRAILS[r.index]) {
      const k = `tr${r.index}`;
      if (ownSet.has(k)) {
        coins += 80;
        duplicateBonusCoins += 80;
        granted.push(`${TRAILS[r.index].n} (+80 تعويض)`);
      } else {
        ownSet.add(k);
        if (equipFirst) tr = r.index;
        granted.push(TRAILS[r.index].n);
      }
    } else if (r.kind === 'emote' && typeof r.index === 'number' && EMOTES[r.index]) {
      const k = `em${r.index}`;
      if (ownSet.has(k)) {
        coins += 100;
        duplicateBonusCoins += 100;
        granted.push(`${EMOTES[r.index].n} (+100 تعويض)`);
      } else {
        ownSet.add(k);
        if (equipFirst) em = r.index;
        granted.push(EMOTES[r.index].n);
      }
    } else if (r.kind === 'weapon' && typeof r.index === 'number' && WEAPON_SKINS[r.index]) {
      const k = `wp${r.index}`;
      if (ownSet.has(k)) {
        coins += 110;
        duplicateBonusCoins += 110;
        granted.push(`${WEAPON_SKINS[r.index].n} (+110 تعويض)`);
      } else {
        ownSet.add(k);
        if (equipFirst) wp = r.index;
        granted.push(WEAPON_SKINS[r.index].n);
      }
    }
  }

  return {
    next: { ...save, coins, gems, sk, hat, tr, em, wp, own: Array.from(ownSet) },
    granted,
    duplicateBonusCoins,
  };
}
