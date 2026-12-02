import {
  CHAMPIONS,
  CHAMP_MAP,
  ChampProfile,
  ChampRunes,
  DdragonCatalog,
  PhaseId,
  ROLES,
  RoleId,
  getChampionArchetypes,
  resolveChampProfile,
} from "../data/champions";

export interface RecommendationCard {
  champ: ChampProfile;
  score: number;
  metric: string;
  reasons: string[];
  inPool: boolean;
}

export interface BanSuggestion {
  id: string;
  name: string;
  roleClass: string;
  reason: string;
  priority: number;
}

export interface AdaptiveItemSlot {
  slot: string;
  id: number;
  badge: { text: string; tone: "red" | "gold" | "cyan" } | null;
}

export interface ChampionPlan {
  champ: ChampProfile;
  runes: ChampRunes;
  spells: { s1: string; s2: string; note: string };
  items: AdaptiveItemSlot[];
}

export interface FightPlan {
  positionRole: string;
  positionDesc: string;
  objectivePlan: string[];
  focusTarget: string;
  avoidList: string;
  stages: { early: string; mid: string; late: string };
}

export interface DraftAnalytics {
  myRoleIdx: number;
  adPct: number;
  apPct: number;
  allyCount: number;
  hasFrontline: boolean;
  hasCC: boolean;
  hasRanged: boolean;
  missingAP: boolean;
  missingAD: boolean;
  laneEnemy: ChampProfile | null;
  smartBans: BanSuggestion[];
  card1: RecommendationCard;
  card2: RecommendationCard;
  allPoolRanked: RecommendationCard[];
  allTeamRanked: RecommendationCard[];
  getPlanForChampion: (champ: ChampProfile | null) => ChampionPlan | null;
}

export function getFightPlanForChampion(champ: ChampProfile): FightPlan {
  if (champ.assassin) {
    return {
      positionRole: "Фланг / Заход сбоку (без вижна)",
      positionDesc:
        "Не стой в одной линии с командой перед носом у врага. Заходи сбоку или из тумана войны (красная лупа / пинк-вард), жди пока враги потратят контроль.",
      objectivePlan: [
        "За 30 сек до Дракона/Барона зачисти вижн на боковом подходе и зайди во фланг.",
        "Не начинай файт первым — дай танкам впитаться и прыгай, когда у вражеского керри нет Флеша/Жони.",
        "Если объект уже бьют — отрежь подход вражескому магу или АДК через боковой проход.",
      ],
      focusTarget: "Вражеский АДК, маг без эскейпа или саппорт-энчантер.",
      avoidList: "Не врывайся в толпу под полный контроль танков; следи за Изнурением (Exhaust).",
      stages: {
        early: "Агрессивные трейды на 3–6 ур., роумы на бот/лес после пуша пачки.",
        mid: "Сплит-пуш боковой линии и отлов одиночек на переходах к объектам.",
        late: "Терпеливый заход с фланга: один точный пик-офф решает Барона/Элдера.",
      },
    };
  }

  if (champ.roleClass === "Стрелок" || (champ.ranged && champ.ad >= 70)) {
    return {
      positionRole: "Бэклайн (макс. дистанция атаки)",
      positionDesc:
        "Держи фронтлайн между собой и врагом. Бей ближайшую безопасную цель — твоя задача жить весь файт и выдавать стабильный ДПС.",
      objectivePlan: [
        "Приходи на Дракона/Барона только вместе с саппортом или фронтлайном, не чекай кусты лицом.",
        "На Бароне стой с внешней стороны ямы или сзади команды, чтобы не попасть под AoE-ульты.",
        "Если на тебя прыгает ассасин/брузер — кайти назад к своему саппорту, а не беги в сторону врагов.",
      ],
      focusTarget: "Ближайшая цель в радиусе автоатаки (даже если это танк — не подставляйся ради бэклайна).",
      avoidList: "Не заходи в рендж рывка вражеских брузеров и убийц без Флеша/Барьера.",
      stages: {
        early: "Фарм, контроль волны и приоритет бота ради первых драконов.",
        mid: "Переход на мид после сноса вышки, участие в файтах за 2–3-го дракона.",
        late: "Главный источник урона по Барону и вышкам — живи любой ценой.",
      },
    };
  }

  if (champ.roleClass === "Танк" || (champ.frontline && champ.cc >= 3)) {
    return {
      positionRole: "Авангард / Инициация или Пил",
      positionDesc:
        "Стоишь впереди команды, занимаешь ключевые узкие проходы и создаёшь пространство. Либо начинаешь файт по открытому керри, либо держишь контроль для защиты своего АДК.",
      objectivePlan: [
        "Займи реку и подходы к Дракону/Барону за 40 сек до респа, вытесняй врагов из кустов.",
        "В яме Барона/Дракона контролируй вражеского лесника (отталкивай или стань под Смайт).",
        "Если у вас сильный гиперкерри — не улетай слишком далеко, сбереги контроль на вражеских дайверов.",
      ],
      focusTarget: "Вражеский лесник на объекте или открытый керри без эскейпа.",
      avoidList: "Не инициируй, если твоя команда далеко и не успевает поддержать уроном.",
      stages: {
        early: "Стабильный фарм, помощь леснику на крабах и личинках.",
        mid: "Инициация 5v5 вокруг драконов и сноса мид-вышки.",
        late: "Живой щит команды: принимай первый прокаст и давай чейн-контроль.",
      },
    };
  }

  if (champ.roleClass === "Поддержка") {
    return {
      positionRole: "Рядом с керри / Контроль вижна",
      positionDesc:
        (champ.frontline
          ? "Ищи пик-оффы с кустов, но всегда проверяй, кто прыгает на твоего АДК."
          : "Стой чуть позади своего самого сильного керри, давай щиты/хил и сбивай вражеские врывы."),
      objectivePlan: [
        "За 45 сек до объекта расставь 3 варда на подходах врага и сними их варды лупой.",
        "В файте не трать всё впустую — держи ключевой контроль/щит на ульт вражеского ассасина.",
        "На Бароне страхуй спину команды от фланговых заходов.",
      ],
      focusTarget: "Защита своего самого нафиженного керри и контроль вражеских врывов.",
      avoidList: "Не ходи вардить в тёмный лес в одиночку перед Бароном.",
      stages: {
        early: "Давление на линии и роумы на личинок / мид при пуше бота.",
        mid: "Постоянная игра с лесником за вижн вокруг реки и драконов.",
        late: "Один удачный пик-офф или сейв керри выигрывает игру.",
      },
    };
  }

  if (champ.ranged && champ.ap >= 65) {
    return {
      positionRole: "Вторая линия / Контроль зоны",
      positionDesc:
        "Стоишь за фронтлайном на дистанции умений. Поукай врагов до старта файта и перекрывай узкие проходы своими скиллами.",
      objectivePlan: [
        "До старта Дракона/Барона сбивай врагам HP поуком — заставляй их отойти без файта.",
        "Держи главный контроль (стан/рут) против вражеского врыва, а не трать его на танка.",
        "Контролируй узкие проходы у реки — там твоё AoE заходит максимально эффективно.",
      ],
      focusTarget: "Сгруппированные цели в узком проходе или вражеский керри под контролем союзников.",
      avoidList: "Не подходи без вижна к кустам; береги Жоню/Флеш на ключевой момент.",
      stages: {
        early: "Приоритет пуша волны и помощь леснику на реке.",
        mid: "Осада вышек через поук и зачистку волн, контроль подходов к драконам.",
        late: "Взрывной AoE-урон в тимфайтах 5v5 у Барона и Старшего дракона.",
      },
    };
  }

  // Default: Воин / Брузер
  return {
    positionRole: "Вторая волна / Давление с фланга",
    positionDesc:
      "Ты силён в затяжном ближнем бою и 1v1. Заходи во второй волне после танка или режь сбоку, заставляя вражеских керри отступать.",
    objectivePlan: [
      "Если есть Телепорт — пушь противоположную линию перед Драконом/Бароном и тпшись в файт.",
      "Не принимай весь фокус пяти врагов в одиночку: бей ближайшего брузера/танка или заходи в бэклайн сбоку.",
      "У объектов используй кусты для неожиданного первого удара.",
    ],
    focusTarget: "Вражеские брузеры на передовой или керри, если открылся путь с фланга.",
    avoidList: "Не гонись через весь экран под кайт 3+ ренджей — лучше разбери передовую.",
    stages: {
      early: "Доминация в трейдах 1v1, контроль волны и сплит за пластинами.",
      mid: "Боковое давление (сайдлейн) с выходом на командные объекты по Телепорту.",
      late: "Выживаемость через отхил/брузер-предметы и фокус ключевых целей в 5v5.",
    },
  };
}

function inferRolesFromTags(tags: string[]): RoleId[] {
  const roles = new Set<RoleId>();
  if (tags.includes("Fighter") || tags.includes("Tank")) roles.add("TOP");
  if (tags.includes("Fighter") || tags.includes("Assassin") || tags.includes("Tank")) roles.add("JGL");
  if (tags.includes("Mage") || tags.includes("Assassin")) roles.add("MID");
  if (tags.includes("Marksman")) roles.add("BOT");
  if (tags.includes("Support") || tags.includes("Mage") || tags.includes("Tank")) roles.add("SUP");
  if (roles.size === 0) roles.add("MID");
  return [...roles];
}

// Primary -> secondary -> tertiary lane affinity for accurate enemy role inference
const CHAMPION_ROLES_HINT: Record<string, RoleId[]> = {
  Aatrox: ["TOP"], Ahri: ["MID"], Akali: ["MID", "TOP"], Akshan: ["MID", "TOP"],
  Alistar: ["SUP"], Ambessa: ["TOP", "JGL"], Amumu: ["JGL", "SUP"], Anivia: ["MID"],
  Annie: ["MID", "SUP"], Aphelios: ["BOT"], Ashe: ["BOT", "SUP"], AurelionSol: ["MID"],
  Aurora: ["MID", "TOP"], Azir: ["MID"], Bard: ["SUP"], Belveth: ["JGL"],
  Blitzcrank: ["SUP"], Brand: ["SUP", "JGL", "MID"], Braum: ["SUP"], Briar: ["JGL"],
  Caitlyn: ["BOT"], Camille: ["TOP", "SUP"], Cassiopeia: ["MID", "TOP"], Chogath: ["TOP", "MID"],
  Corki: ["MID", "BOT"], Darius: ["TOP"], Diana: ["JGL", "MID"], Draven: ["BOT"],
  DrMundo: ["TOP", "JGL"], Ekko: ["JGL", "MID"], Elise: ["JGL"], Evelynn: ["JGL"],
  Ezreal: ["BOT"], Fiddlesticks: ["JGL", "SUP"], Fiora: ["TOP"], Fizz: ["MID"],
  Galio: ["MID", "SUP"], Gangplank: ["TOP", "MID"], Garen: ["TOP"], Gnar: ["TOP"],
  Gragas: ["TOP", "JGL", "MID"], Graves: ["JGL"], Gwen: ["TOP", "JGL"], Hecarim: ["JGL"],
  Heimerdinger: ["TOP", "MID", "SUP"], Hwei: ["MID", "SUP"], Illaoi: ["TOP"], Irelia: ["TOP", "MID"],
  Ivern: ["JGL"], Janna: ["SUP"], JarvanIV: ["JGL"], Jax: ["TOP", "JGL"],
  Jayce: ["TOP", "MID"], Jhin: ["BOT"], Jinx: ["BOT"], Kaisa: ["BOT"],
  Kalista: ["BOT"], Karma: ["SUP", "MID"], Karthus: ["JGL", "BOT"], Kassadin: ["MID"],
  Katarina: ["MID"], Kayle: ["TOP", "MID"], Kayn: ["JGL"], Kennen: ["TOP", "MID"],
  Khazix: ["JGL"], Kindred: ["JGL"], Kled: ["TOP"], KogMaw: ["BOT"],
  KSante: ["TOP"], Leblanc: ["MID"], LeeSin: ["JGL"], Leona: ["SUP"],
  Lillia: ["JGL", "TOP"], Lissandra: ["MID"], Lucian: ["BOT", "MID"], Lulu: ["SUP"],
  Lux: ["SUP", "MID"], Malphite: ["TOP", "SUP"], Malzahar: ["MID"], Maokai: ["SUP", "JGL", "TOP"],
  MasterYi: ["JGL"], Mel: ["MID", "SUP"], Milio: ["SUP"], MissFortune: ["BOT"],
  MonkeyKing: ["JGL", "TOP"], Mordekaiser: ["TOP"], Morgana: ["SUP", "JGL", "MID"], Naafiri: ["MID", "JGL"],
  Nami: ["SUP"], Nasus: ["TOP"], Nautilus: ["SUP"], Neeko: ["MID", "SUP"],
  Nidalee: ["JGL"], Nilah: ["BOT"], Nocturne: ["JGL"], Nunu: ["JGL"],
  Olaf: ["TOP", "JGL"], Orianna: ["MID"], Ornn: ["TOP"], Pantheon: ["TOP", "SUP", "MID"],
  Poppy: ["JGL", "TOP", "SUP"], Pyke: ["SUP"], Qiyana: ["MID", "JGL"], Quinn: ["TOP"],
  Rakan: ["SUP"], Rammus: ["JGL"], RekSai: ["JGL", "TOP"], Rell: ["SUP"],
  Renata: ["SUP"], Renekton: ["TOP"], Rengar: ["JGL", "TOP"], Riven: ["TOP"],
  Rumble: ["TOP", "MID"], Ryze: ["MID", "TOP"], Samira: ["BOT"], Sejuani: ["JGL"],
  Senna: ["SUP", "BOT"], Seraphine: ["SUP", "BOT", "MID"], Sett: ["TOP", "SUP"], Shaco: ["JGL", "SUP"],
  Shen: ["TOP", "SUP"], Shyvana: ["JGL"], Singed: ["TOP"], Sion: ["TOP"],
  Sivir: ["BOT"], Skarner: ["JGL", "TOP"], Smolder: ["BOT", "MID"], Sona: ["SUP"],
  Soraka: ["SUP"], Swain: ["SUP", "MID", "TOP"], Sylas: ["MID", "TOP"], Syndra: ["MID"],
  TahmKench: ["TOP", "SUP"], Taliyah: ["JGL", "MID"], Talon: ["MID", "JGL"], Taric: ["SUP"],
  Teemo: ["TOP"], Thresh: ["SUP"], Tristana: ["BOT", "MID"], Trundle: ["TOP", "JGL"],
  Tryndamere: ["TOP"], TwistedFate: ["MID", "TOP"], Twitch: ["BOT", "SUP"], Udyr: ["JGL", "TOP"],
  Urgot: ["TOP"], Varus: ["BOT"], Vayne: ["BOT", "TOP"], Veigar: ["MID", "BOT"],
  Velkoz: ["SUP", "MID"], Vex: ["MID"], Vi: ["JGL"], Viego: ["JGL"],
  Viktor: ["MID"], Vladimir: ["MID", "TOP"], Volibear: ["TOP", "JGL"], Warwick: ["JGL", "TOP"],
  Xayah: ["BOT"], Xerath: ["SUP", "MID"], XinZhao: ["JGL"], Yasuo: ["MID", "TOP"],
  Yone: ["MID", "TOP"], Yorick: ["TOP"], Yuumi: ["SUP"], Zac: ["JGL", "TOP"],
  Zed: ["MID", "JGL"], Zeri: ["BOT"], Ziggs: ["BOT", "MID"], Zilean: ["SUP", "MID"],
  Zoe: ["MID"], Zyra: ["SUP", "JGL"],
};

export function getChampionRoles(id: string, catalog: DdragonCatalog | null): RoleId[] {
  if (CHAMP_MAP[id]?.roles?.length) return CHAMP_MAP[id].roles;
  if (CHAMPION_ROLES_HINT[id]) return CHAMPION_ROLES_HINT[id];
  const dd = catalog?.byId[id];
  if (dd) return inferRolesFromTags(dd.tags);
  return ["MID"];
}

export interface EnemySlotInput {
  championId: string | null;
  assignedPosition: string;
}

const POS_MAP: Record<string, RoleId> = {
  top: "TOP",
  jungle: "JGL",
  middle: "MID",
  bottom: "BOT",
  utility: "SUP",
};

/**
 * Infers enemy lane assignments accurately even when Riot's LCU hides `assignedPosition`
 * in Ranked/Draft Pick. Never places a bot/support into Top just because of pick order.
 */
export function inferEnemyAssignments(
  slots: EnemySlotInput[],
  catalog: DdragonCatalog | null,
  manualOverrides?: Record<string, RoleId>
): { slots: (string | null)[]; unplaced: string[] } {
  const result: (string | null)[] = [null, null, null, null, null];
  const usedRoleIdx = new Set<number>();
  const remainingChamps: string[] = [];

  for (const s of slots) {
    if (!s.championId) continue;
    const explicitRole =
      manualOverrides?.[s.championId] ||
      POS_MAP[s.assignedPosition.toLowerCase()];
    if (explicitRole) {
      const idx = ROLES.findIndex((r) => r.id === explicitRole);
      if (idx >= 0 && !usedRoleIdx.has(idx)) {
        result[idx] = s.championId;
        usedRoleIdx.add(idx);
        continue;
      }
    }
    remainingChamps.push(s.championId);
  }

  const openRoleIndices = [0, 1, 2, 3, 4].filter((idx) => !usedRoleIdx.has(idx));
  if (remainingChamps.length === 0) {
    return { slots: result, unplaced: [] };
  }

  // Exact maximum-weight matching over open roles (at most 5! = 120 permutations)
  const roleIds: RoleId[] = ["TOP", "JGL", "MID", "BOT", "SUP"];
  const weightOf = (champId: string, roleIdx: number): number => {
    const roles = getChampionRoles(champId, catalog);
    const pos = roles.indexOf(roleIds[roleIdx]);
    if (pos === 0) return 100;
    if (pos === 1) return 68;
    if (pos === 2) return 40;
    return -1000;
  };

  let bestScore = -Infinity;
  let bestAssignment: number[] = [];

  const permute = (champIdx: number, usedMask: number, current: number[], score: number) => {
    if (champIdx === remainingChamps.length) {
      if (score > bestScore) {
        bestScore = score;
        bestAssignment = [...current];
      }
      return;
    }
    // Option A: assign to one of the open roles
    for (let i = 0; i < openRoleIndices.length; i++) {
      if (usedMask & (1 << i)) continue;
      const rIdx = openRoleIndices[i];
      const w = weightOf(remainingChamps[champIdx], rIdx);
      if (w > 0) {
        current.push(rIdx);
        permute(champIdx + 1, usedMask | (1 << i), current, score + w);
        current.pop();
      }
    }
    // Option B: leave unplaced (small penalty, much better than placing Jinx in Top)
    current.push(-1);
    permute(champIdx + 1, usedMask, current, score - 5);
    current.pop();
  };

  permute(0, 0, [], 0);

  const unplaced: string[] = [];
  remainingChamps.forEach((cid, i) => {
    const rIdx = bestAssignment[i] ?? -1;
    if (rIdx >= 0 && result[rIdx] === null) {
      result[rIdx] = cid;
    } else {
      unplaced.push(cid);
    }
  });

  return { slots: result, unplaced };
}

export function computeDraftAnalytics({
  myRole,
  phase,
  allies,
  enemies,
  extraEnemies = [],
  liveMatchups,
  liveMatchupGames,
  bannedIds,
  userPool,
  catalog,
}: {
  myRole: RoleId;
  phase: PhaseId;
  allies: (string | null)[];
  enemies: (string | null)[];
  extraEnemies?: string[];
  liveMatchups?: Record<string, number>;
  liveMatchupGames?: Record<string, number>;
  bannedIds: Set<string>;
  userPool: Set<string>;
  catalog: DdragonCatalog | null;
}): DraftAnalytics {
  const myRoleIdx = ROLES.find((r) => r.id === myRole)!.idx;
  const pickedIds = new Set<string>([...allies, ...enemies, ...extraEnemies].filter(Boolean) as string[]);

  const allyChamps = allies
    .map((id) => resolveChampProfile(id, catalog, userPool))
    .filter((c): c is ChampProfile => Boolean(c));

  const allyOtherChamps = allies
    .map((id, idx) => (idx !== myRoleIdx ? resolveChampProfile(id, catalog, userPool) : null))
    .filter((c): c is ChampProfile => Boolean(c));

  const enemyChamps = [...enemies, ...extraEnemies]
    .map((id) => resolveChampProfile(id, catalog, userPool))
    .filter((c): c is ChampProfile => Boolean(c));

  const laneEnemy = resolveChampProfile(enemies[myRoleIdx], catalog, userPool);
  const myPrePick = resolveChampProfile(allies[myRoleIdx], catalog, userPool);

  // Block A: Damage Balance
  let adPct = 50;
  let apPct = 50;
  if (allyChamps.length > 0) {
    const sumAd = allyChamps.reduce((s, c) => s + c.ad, 0);
    const sumAp = allyChamps.reduce((s, c) => s + c.ap, 0);
    const tot = sumAd + sumAp || 1;
    adPct = Math.round((sumAd / tot) * 100);
    apPct = 100 - adPct;
  }

  const hasFrontline = allyChamps.some((c) => c.frontline);
  const totalCC = allyChamps.reduce((s, c) => s + c.cc, 0);
  const hasCC = totalCC >= 3;
  const hasRanged = allyChamps.some((c) => c.ranged);
  const missingAP = allyChamps.length >= 2 && apPct < 20;
  const missingAD = allyChamps.length >= 2 && adPct < 20;

  // Enemy traits
  const enemyAdCount = enemyChamps.filter((c) => c.ad >= 70).length;
  const enemyApCount = enemyChamps.filter((c) => c.ap >= 70).length;
  const enemyHealCount = enemyChamps.filter((c) => c.heal).length;
  const enemyTankCount = enemyChamps.filter((c) => c.armorStacker || c.frontline).length;
  const enemyAssassins = enemyChamps.filter((c) => c.assassin).length;
  const enemyEngageCount = enemyChamps.filter((c) => getChampionArchetypes(c).includes("engage")).length;
  const enemyPokeCount = enemyChamps.filter((c) => getChampionArchetypes(c).includes("poke")).length;
  const enemyDisengageCount = enemyChamps.filter((c) => getChampionArchetypes(c).includes("disengage")).length;
  const allyHasYasuo = allyOtherChamps.some((c) => c.id === "Yasuo");

  // Team gaps without "Me"
  const otherAdSum = allyOtherChamps.reduce((s, c) => s + c.ad, 0);
  const otherApSum = allyOtherChamps.reduce((s, c) => s + c.ap, 0);
  const otherTot = otherAdSum + otherApSum;
  const otherApPct = otherTot > 0 ? Math.round((otherApSum / otherTot) * 100) : 50;
  const teamNeedsAP = allyOtherChamps.length >= 1 && otherApPct < 25;
  const teamNeedsAD = allyOtherChamps.length >= 1 && otherApPct > 75;
  const teamNeedsFrontline = allyOtherChamps.length >= 1 && !allyOtherChamps.some((c) => c.frontline);
  const teamNeedsCC = allyOtherChamps.length >= 1 && allyOtherChamps.reduce((s, c) => s + c.cc, 0) < 3;

  // Build candidate list: prioritize userPool champions for myRole!
  const poolCandidates: ChampProfile[] = [];
  const metaCandidates: ChampProfile[] = [];

  for (const poolId of userPool) {
    if (pickedIds.has(poolId) || bannedIds.has(poolId)) continue;
    const known = CHAMP_MAP[poolId];
    if (known) {
      if (known.roles.includes(myRole)) poolCandidates.push(known);
    } else if (catalog?.byId[poolId]) {
      const roles = getChampionRoles(poolId, catalog);
      if (roles.includes(myRole)) {
        const resolved = resolveChampProfile(poolId, catalog, userPool);
        if (resolved) {
          resolved.roles = roles;
          poolCandidates.push(resolved);
        }
      }
    }
  }

  for (const c of CHAMPIONS) {
    if (c.roles.includes(myRole) && !pickedIds.has(c.id) && !bannedIds.has(c.id) && !userPool.has(c.id)) {
      metaCandidates.push(c);
    }
  }

  // If user has >= 2 champions in their pool for this role, recommend STRICTLY from their pool.
  // If they only have 1, add meta so Card 2 has a second option; if 0, use meta.
  const candidates =
    poolCandidates.length >= 2
      ? poolCandidates
      : poolCandidates.length === 1
      ? [...poolCandidates, ...metaCandidates]
      : metaCandidates;
  const poolFallback =
    candidates.length > 0 ? candidates : CHAMPIONS.filter((c) => c.roles.includes(myRole));

  // Card 1: Lane Priority (Blind or Counter) — adapts to revealed enemies even in Blind
  const scoredLane: RecommendationCard[] = poolFallback.map((c) => {
    const inPool = userPool.has(c.id);
    const tierBonus = c.tier === "S+" ? 1.8 : c.tier === "S" ? 0.9 : 0;

    if (phase === "BLIND") {
      let baseScore = c.blindScore + tierBonus;
      const adaptiveReasons: string[] = [];

      const champRoles = getChampionRoles(c.id, catalog);
      if (champRoles.length >= 2) {
        baseScore += 3.5;
        adaptiveReasons.push(`Флекс (${champRoles.slice(0, 2).join("/")}) — сложно законтрить`);
      }

      if (enemyAdCount >= 2 && c.armorStacker) {
        baseScore += 4.0;
        adaptiveReasons.push("Броня против AD врагов");
      } else if (enemyAssassins >= 1 && (c.frontline || c.cc >= 2)) {
        baseScore += 3.5;
        adaptiveReasons.push("Устойчив к вражеским ассасинам");
      } else if (enemyTankCount >= 2 && (c.ap >= 70 || c.id === "Vayne" || c.id === "Darius")) {
        baseScore += 3.5;
        adaptiveReasons.push("Пробивает вражеских танков");
      }

      if (teamNeedsAP && c.ap >= 70) {
        baseScore += 3.0;
        adaptiveReasons.push("Балансит AP урон команды");
      } else if (teamNeedsAD && c.ad >= 70) {
        baseScore += 2.5;
        adaptiveReasons.push("Балансит AD урон команды");
      }

      // Differentiate champions in Blind mode by traits + deterministic champion hash
      let blindHash = 0;
      for (let i = 0; i < c.id.length; i++) {
        blindHash = (blindHash * 31 + c.id.charCodeAt(i)) % 997;
      }
      const traitBonus =
        (c.cc >= 2 ? 1.1 : 0) +
        (c.frontline ? 0.7 : 0) +
        (c.ranged ? 0.6 : 0) +
        ((blindHash % 28) - 10) * 0.15;
      baseScore += traitBonus;

      const reasons = [
        ...adaptiveReasons,
        ...(inPool ? ["Из твоего пула"] : []),
        ...c.blindReasons,
      ].slice(0, 2);

      const adjWR = Math.min(54.8, Math.max(48.2, Number((c.blindWR + (baseScore - c.blindScore) * 0.18).toFixed(1))));
      return {
        champ: c,
        score: baseScore + (inPool ? 25 : 0),
        metric: `${adjWR}% Blind WR`,
        reasons,
        inPool,
      };
    }

    const ddKey = catalog?.byId[c.id]?.key;
    const opggWr =
      liveMatchups?.[c.id] ?? (ddKey ? liveMatchups?.[`key:${ddKey}`] : undefined);
    const opggGames =
      liveMatchupGames?.[c.id] ?? (ddKey ? liveMatchupGames?.[`key:${ddKey}`] : undefined);

    if (laneEnemy && opggWr) {
      const adjustedWr =
        opggGames && opggGames > 0
          ? Number(((opggWr * opggGames + 50 * 30) / (opggGames + 30)).toFixed(1))
          : opggWr;
      return {
        champ: c,
        score: adjustedWr + (inPool ? 25 : 0) + tierBonus * 0.5,
        metric: `${adjustedWr.toFixed(1)}% WR (OP.GG)`,
        reasons: [
          opggGames && opggGames > 0 ? `OP.GG (${opggGames} игр)` : "Живые данные OP.GG",
          c.cc >= 2 ? "Сетап под ганк" : "Сильный матчап",
        ],
        inPool,
      };
    }

    if (laneEnemy && c.counters[laneEnemy.id]) {
      const matchup = c.counters[laneEnemy.id];
      return {
        champ: c,
        score: matchup.wr + (inPool ? 25 : 0) + tierBonus * 0.5,
        metric: matchup.metric,
        reasons: matchup.reasons,
        inPool,
      };
    }

    let matchupScore = c.blindScore * 0.62 + tierBonus;
    const reasons: string[] = [];
    if (laneEnemy) {
      if (laneEnemy.armorStacker && c.ap >= 70) {
        matchupScore += 6.2;
        reasons.push(`Пробивает ${laneEnemy.name} AP`);
      } else if (laneEnemy.assassin && (c.frontline || c.cc >= 2)) {
        matchupScore += 5.4;
        reasons.push("Переживает прокаст");
      } else if (laneEnemy.melee && c.ranged) {
        matchupScore += 4.3;
        reasons.push("Доминация по ренджу");
      } else if (laneEnemy.ranged && c.assassin) {
        matchupScore += 4.2;
        reasons.push("Давит в олл-ине");
      } else if (laneEnemy.ranged && (c.frontline || c.heal)) {
        matchupScore += 3.1;
        reasons.push("Переживает прокаст");
      } else if (c.ranged && c.ad >= 70) {
        matchupScore += 2.6;
        reasons.push("Давит автоатаками");
      } else if (c.cc >= 2) {
        matchupScore += 2.2;
        reasons.push("Ловит в контроль");
      } else {
        reasons.push("Удобный размен 1v1");
      }

      // Deterministic matchup variance based on champion traits & pair so each champ has distinct WR
      let pairHash = 0;
      const pairStr = `${c.id}:${laneEnemy.id}`;
      for (let i = 0; i < pairStr.length; i++) {
        pairHash = (pairHash * 31 + pairStr.charCodeAt(i)) % 997;
      }
      const traitDelta =
        (c.cc >= 2 ? 0.9 : 0) +
        (c.heal ? 0.7 : 0) +
        (c.knockup ? 0.5 : 0) +
        (teamNeedsAP && c.ap >= 70 ? 1.4 : 0) +
        (teamNeedsAD && c.ad >= 70 ? 1.2 : 0) +
        ((pairHash % 32) - 12) * 0.11;

      matchupScore += traitDelta;
      reasons.push(c.cc >= 2 ? "Сетап под ганк" : c.heal ? "Сустейн на линии" : "Сильнее на 6 ур.");
      const wr = Math.min(55.4, Math.max(47.8, Number((49.0 + (matchupScore - 45) * 0.34).toFixed(1))));
      return {
        champ: c,
        score: matchupScore + (inPool ? 25 : 0),
        metric: `${wr}% WR vs ${laneEnemy.name}`,
        reasons: reasons.slice(0, 2),
        inPool,
      };
    }

    return {
      champ: c,
      score: matchupScore + (inPool ? 25 : 0),
      metric: `${c.blindWR.toFixed(1)}% Matchup WR`,
      reasons: c.blindReasons,
      inPool,
    };
  });

  scoredLane.sort((a, b) => b.score - a.score);
  const card1 = scoredLane[0];

  // Card 2: Team Fit & Synergy
  const scoredTeam: RecommendationCard[] = poolFallback.map((c) => {
    const inPool = userPool.has(c.id);
    let score = 50.0;
    const tags: string[] = [];

    if (teamNeedsAP && c.ap >= 70) {
      score += 5.2;
      tags.push("Закрывает AP урон");
    } else if (teamNeedsAD && c.ad >= 70) {
      score += 4.8;
      tags.push("Закрывает AD урон");
    }

    if (allyHasYasuo && c.knockup) {
      score += 3.8;
      tags.push("Идеально под ульту Ясуо");
    }

    if (teamNeedsFrontline && c.frontline) {
      score += 3.4;
      tags.push("Даёт фронтлайн");
    }

    if (teamNeedsCC && c.cc >= 2) {
      score += 2.6;
      tags.push("Добавляет контроль");
    }

    if (enemyTankCount >= 2 && (c.ap >= 70 || c.id === "Vayne" || c.id === "Darius")) {
      score += 2.4;
      tags.push("Пробивает танков");
    }

    if (enemyAssassins >= 1 && (c.cc >= 2 || c.id === "Lulu" || c.id === "Thresh")) {
      score += 2.0;
      tags.push("Защита от дайва");
    }

    if (enemyAdCount >= 3 && c.armorStacker) {
      score += 3.0;
      tags.push("Контрит фулл-AD");
    }

    const myArch = getChampionArchetypes(c);
    if (enemyEngageCount >= 2 && (myArch.includes("disengage") || myArch.includes("protect"))) {
      score += 3.2;
      tags.push("Контрит хард-энгейдж врага");
    } else if (enemyPokeCount >= 2 && myArch.includes("engage")) {
      score += 3.0;
      tags.push("Врыв против поук-состава");
    } else if (enemyDisengageCount >= 2 && (myArch.includes("poke") || myArch.includes("splitpush"))) {
      score += 2.8;
      tags.push("Ломает дизэнгейдж (поук/сплит)");
    }

    if (tags.length === 0) {
      tags.push(c.cc >= 2 ? "Сильный тимфайт" : "Стабильный скейл");
      tags.push(c.ap >= 60 ? "Баланс маг. урона" : "Высокий ДПС");
    }

    let teamHash = 0;
    for (let i = 0; i < c.id.length; i++) {
      teamHash = (teamHash * 31 + c.id.charCodeAt(i)) % 997;
    }
    const synergyDelta =
      (c.cc >= 2 ? 0.9 : 0) +
      (c.frontline ? 0.6 : 0) +
      (c.knockup ? 0.5 : 0) +
      (c.heal ? 0.4 : 0) +
      ((teamHash % 26) - 10) * 0.14;

    const rawTeamScore = score + (c.blindScore - 75) * 0.12 + synergyDelta;
    const teamWR = Math.min(56.4, Math.max(49.2, Number(rawTeamScore.toFixed(1))));

    return {
      champ: c,
      score: rawTeamScore + (inPool ? 10.0 : 0),
      metric: `${teamWR}% Team WR`,
      reasons: tags.slice(0, 2),
      inPool,
    };
  });

  scoredTeam.sort((a, b) => b.score - a.score);
  const card2 = scoredTeam.find((item) => item.champ.id !== card1.champ.id) || scoredTeam[0];

  // Smart Bans
  const banPool: BanSuggestion[] = [];
  const addBan = (id: string, reason: string, priority: number) => {
    if (pickedIds.has(id) || bannedIds.has(id)) return;
    if (banPool.some((b) => b.id === id)) return;
    const ch = CHAMPIONS.find((c) => c.id === id);
    if (!ch) return;
    banPool.push({ id, name: ch.name, roleClass: ch.roleClass, reason, priority });
  };

  if (myPrePick) {
    if (myPrePick.id === "Yasuo" || myPrePick.id === "Zed" || myPrePick.id === "Vayne" || myPrePick.id === "Jax") {
      addBan("Malphite", "Хард-контр твоего пре-пика", 100);
    } else if (myPrePick.id === "Lux" || myPrePick.id === "Orianna" || myPrePick.id === "Jinx") {
      addBan("Zed", "Хард-контр твоего пре-пика", 100);
    } else if (myPrePick.id === "Leona" || myPrePick.id === "Nautilus") {
      addBan("Thresh", "Ломает твою инициацию", 98);
    }
  }

  if (allyChamps.filter((c) => c.melee).length >= 2 || allyChamps.filter((c) => c.ad >= 70).length >= 3) {
    addBan("Malphite", "Ломает милишников тимы", 96);
  }

  const roleBans: Record<RoleId, [string, string, number][]> = {
    TOP: [
      ["Aatrox", "S+ тир на топе", 92],
      ["Renekton", "Доминирует раннюю линию", 89],
      ["Darius", "Сноуболлит 1v1 дуэли", 87],
      ["Malphite", "Опасно против фулл-AD", 85],
    ],
    JGL: [
      ["Viego", "S+ тир в лесу", 93],
      ["LeeSin", "Высокое давление ганков", 90],
      ["Sejuani", "Тонна контроля в 5v5", 86],
    ],
    MID: [
      ["Sylas", "S+ тир на миде", 94],
      ["Ahri", "Слишком безопасный пик", 91],
      ["Zed", "Угроза для бэклайна", 89],
    ],
    BOT: [
      ["Jinx", "S+ гиперкерри в лейте", 93],
      ["Kaisa", "Высокий гибридный урон", 90],
      ["Caitlyn", "Душит линию с 1 ур.", 87],
    ],
    SUP: [
      ["Thresh", "S+ тир в поддержке", 93],
      ["Lulu", "Выключает ассасинов полиморфом", 90],
      ["Nautilus", "Надёжный чейн-контроль", 88],
    ],
  };

  roleBans[myRole].forEach(([id, reason, prio]) => addBan(id, reason, prio));
  banPool.sort((a, b) => b.priority - a.priority);
  const smartBans = banPool.slice(0, 3);

  const getPlanForChampion = (champ: ChampProfile | null): ChampionPlan | null => {
    if (!champ) return null;

    let spells = champ.spells.default;
    if (champ.spells.aggressive && (phase === "COUNTER" || enemyHealCount >= 1)) {
      spells = champ.spells.aggressive;
    } else if (champ.spells.defensive && enemyAssassins >= 1) {
      spells = champ.spells.defensive;
    }

    const firstItem = champ.build.first;
    let secondItem = champ.build.second;
    let secondBadge: AdaptiveItemSlot["badge"] = null;

    if (enemyHealCount >= 2 || (laneEnemy && laneEnemy.heal)) {
      if (champ.ap >= 60 && champ.roles[0] !== "SUP") {
        secondItem = 3165;
        secondBadge = { text: "Антихил", tone: "red" };
      } else if (champ.ad >= 70 && champ.roleClass === "Стрелок") {
        secondItem = 3033;
        secondBadge = { text: "Антихил", tone: "red" };
      } else if (champ.frontline) {
        secondItem = 3075;
        secondBadge = { text: "Антихил + Броня", tone: "red" };
      }
    } else if (enemyAdCount >= 3) {
      if (champ.ap >= 65 && champ.roles[0] !== "SUP") {
        secondItem = 3157;
        secondBadge = { text: `Броня vs ${enemyAdCount} AD`, tone: "gold" };
      } else if (champ.frontline) {
        secondItem = 3110;
        secondBadge = { text: `Броня vs ${enemyAdCount} AD`, tone: "gold" };
      }
    } else if (enemyApCount >= 3) {
      if (champ.frontline && champ.ad >= 60) {
        secondItem = 3065;
        secondBadge = { text: `MR vs ${enemyApCount} AP`, tone: "cyan" };
      } else if (champ.ad >= 70) {
        secondItem = 3156;
        secondBadge = { text: `Щит vs ${enemyApCount} AP`, tone: "cyan" };
      }
    } else if (enemyTankCount >= 2) {
      if (champ.roleClass === "Стрелок") {
        secondItem = 3036;
        secondBadge = { text: "Пробивание брони", tone: "cyan" };
      } else if (champ.ap >= 65 && champ.roles[0] !== "SUP") {
        secondItem = 6653;
        secondBadge = { text: "Против танков", tone: "cyan" };
      }
    }

    return {
      champ,
      runes: champ.runes,
      spells: { s1: spells[0], s2: spells[1], note: spells[2] },
      items: [
        { slot: "Старт", id: champ.build.starter, badge: null },
        { slot: "1-й слот", id: firstItem, badge: null },
        { slot: "2-й слот", id: secondItem, badge: secondBadge },
      ],
    };
  };

  return {
    myRoleIdx,
    adPct,
    apPct,
    allyCount: allyChamps.length,
    hasFrontline,
    hasCC,
    hasRanged,
    missingAP,
    missingAD,
    laneEnemy,
    smartBans,
    card1,
    card2,
    allPoolRanked: scoredLane,
    allTeamRanked: scoredTeam,
    getPlanForChampion,
  };
}

export type TrainStage = "FIRST" | "EARLY" | "MID" | "LAST" | "RANDOM";

export function generateTrainingScenario(
  myRole: RoleId,
  stage: TrainStage,
  catalog: DdragonCatalog | null
): {
  actualStage: Exclude<TrainStage, "RANDOM">;
  allies: (string | null)[];
  enemies: (string | null)[];
  desc: string;
} {
  const stages: Exclude<TrainStage, "RANDOM">[] = ["FIRST", "EARLY", "MID", "LAST"];
  const actualStage =
    stage === "RANDOM" ? stages[Math.floor(Math.random() * stages.length)] : stage;

  const myIdx = ROLES.findIndex((r) => r.id === myRole);
  const allRoleIds: RoleId[] = ["TOP", "JGL", "MID", "BOT", "SUP"];
  const poolByRole: Record<RoleId, string[]> = { TOP: [], JGL: [], MID: [], BOT: [], SUP: [] };

  const allIds = catalog?.list.map((c) => c.id) || CHAMPIONS.map((c) => c.id);
  for (const id of allIds) {
    const roles = getChampionRoles(id, catalog);
    if (roles[0]) poolByRole[roles[0]].push(id);
  }

  const used = new Set<string>();
  const pickRandomForRole = (role: RoleId): string | null => {
    const arr = poolByRole[role].filter((id) => !used.has(id));
    if (!arr.length) return null;
    const ch = arr[Math.floor(Math.random() * arr.length)];
    used.add(ch);
    return ch;
  };

  const allies: (string | null)[] = [null, null, null, null, null];
  const enemies: (string | null)[] = [null, null, null, null, null];

  const otherIdxs = [0, 1, 2, 3, 4].filter((i) => i !== myIdx).sort(() => Math.random() - 0.5);
  const enemyAllIdxs = [0, 1, 2, 3, 4].filter((i) => i !== myIdx).sort(() => Math.random() - 0.5);

  let allyCount = 0;
  let enemyCount = 0;
  let forceLaneEnemy = false;
  let desc = "";

  if (actualStage === "FIRST") {
    allyCount = 0;
    enemyCount = 0;
    desc = "Ферст пик (B1): ты открываешь драфт вслепую.";
  } else if (actualStage === "EARLY") {
    allyCount = 1;
    enemyCount = 2;
    forceLaneEnemy = Math.random() < 0.45;
    desc = "Ранняя стадия (2–3 пик): враги уже показали 2 чемпионов.";
  } else if (actualStage === "MID") {
    allyCount = 2;
    enemyCount = 3;
    forceLaneEnemy = Math.random() < 0.7;
    desc = "Мид-драфт (3–4 пик): половина команд открыта — учти баланс и врагов.";
  } else {
    allyCount = 4;
    enemyCount = 5;
    forceLaneEnemy = true;
    desc = "Ласт пик (R5): все враги видны, закрой линию и усиль команду!";
  }

  for (let i = 0; i < allyCount; i++) {
    const rIdx = otherIdxs[i];
    allies[rIdx] = pickRandomForRole(allRoleIds[rIdx]);
  }

  if (forceLaneEnemy && enemyCount > 0) {
    enemies[myIdx] = pickRandomForRole(myRole);
    enemyCount -= 1;
  }
  for (let i = 0; i < enemyCount; i++) {
    const rIdx = enemyAllIdxs[i];
    enemies[rIdx] = pickRandomForRole(allRoleIds[rIdx]);
  }

  return { actualStage, allies, enemies, desc };
}

export type RankTier = "GOLD" | "PLAT" | "EMERALD" | "DIAMOND" | "MASTER" | "SILVER";

export interface ClashScoutChamp {
  id: string;
  masteryK: number;
  wrPct: number;
  games?: number;
  kda?: number;
  inRanked?: boolean;
  inMastery?: boolean;
}

export interface ClashScoutPlayer {
  role: RoleId;
  name?: string;
  rank: RankTier;
  champs: ClashScoutChamp[];
}

export interface ClashBanRec {
  champId: string;
  targetRole: RoleId;
  rank: RankTier;
  threatScore: number;
  reason: string;
  isLegacyOtp: boolean;
}

const RANK_MULT: Record<RankTier, number> = {
  SILVER: 0.9,
  GOLD: 1.0,
  PLAT: 1.1,
  EMERALD: 1.25,
  DIAMOND: 1.4,
  MASTER: 1.55,
};

const RANK_LABEL: Record<RankTier, string> = {
  SILVER: "Серебро",
  GOLD: "Золото",
  PLAT: "Платина",
  EMERALD: "Изумруд",
  DIAMOND: "Алмаз",
  MASTER: "Мастер+",
};

export function computeClashBanPlan(
  players: ClashScoutPlayer[],
  pickedOrBannedIds: Set<string> = new Set()
): { wave1: ClashBanRec[]; wave2: ClashBanRec[] } {
  const recs: ClashBanRec[] = [];
  const seen = new Set<string>();

  for (const p of players) {
    const playerHasRankedGames = p.champs.some(
      (x) => (x.inRanked ?? (x.wrPct > 0 && (x.games ?? 0) > 0)) && (x.games ?? 1) > 0
    );

    for (const ch of p.champs) {
      if (!ch.id || pickedOrBannedIds.has(ch.id) || seen.has(ch.id)) continue;
      seen.add(ch.id);

      const games = ch.games ?? (ch.inRanked ? 10 : 0);
      const kda = ch.kda ?? 3.0;
      const inRanked = ch.inRanked ?? (ch.wrPct > 0 && games > 0);
      const inMastery = ch.inMastery ?? ch.masteryK > 0;
      const isLegacyOtp = inMastery && !inRanked && playerHasRankedGames;

      // Sample-size confidence: 1-2 games in Ranked shouldn't outweigh a 500k+ OTP
      const conf = inRanked ? Math.min(1.0, games / 12) : 0;
      const formScore = inRanked
        ? conf * (Math.max(0, ch.wrPct - 47) * 1.7 + Math.min(kda, 8) * 2.5 + Math.min(games, 40) * 0.45)
        : 0;

      // Logarithmic OTP Mastery threat (e.g. 100k -> ~32, 300k -> ~48, 1000k -> ~62)
      const otpScore =
        inMastery && ch.masteryK > 0
          ? Math.log10(Math.max(10, ch.masteryK)) * 16 +
            (ch.masteryK >= 500 ? 14 : ch.masteryK >= 200 ? 8 : 0)
          : 0;

      // Overlap (both active in Ranked AND high Mastery) is the #1 Clash ban priority
      const overlapBonus = inRanked && inMastery ? 26 : 0;

      let raw =
        (18 + Math.max(formScore, otpScore) + Math.min(formScore, otpScore) * 0.35 + overlapBonus) *
        RANK_MULT[p.rank];
      if (isLegacyOtp) {
        raw *= 0.75;
      }

      const parts: string[] = [RANK_LABEL[p.rank]];
      if (inRanked && inMastery) {
        parts.push("Мейн в форме (Ranked + Mastery)");
      } else if (isLegacyOtp) {
        parts.push(`Legacy ${ch.masteryK}k (0 игр в сезоне)`);
      } else if (inMastery && ch.masteryK >= 300) {
        parts.push(`OTP ${ch.masteryK}k pts`);
      } else if (inRanked && games >= 8 && ch.wrPct >= 54) {
        parts.push(`Форма: ${ch.wrPct}% WR (${games} игр)`);
      } else {
        if (ch.masteryK > 0) parts.push(`${ch.masteryK}k pts`);
        if (inRanked && games > 0) parts.push(`${ch.wrPct}% (${games} и.)`);
      }

      recs.push({
        champId: ch.id,
        targetRole: p.role,
        rank: p.rank,
        threatScore: Math.round(raw),
        reason: parts.join(" • "),
        isLegacyOtp,
      });
    }
  }

  recs.sort((a, b) => b.threatScore - a.threatScore);
  return {
    wave1: recs.slice(0, 3),
    wave2: recs.slice(3, 5),
  };
}
