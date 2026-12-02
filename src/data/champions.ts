export type RoleId = "TOP" | "JGL" | "MID" | "BOT" | "SUP";
export type PhaseId = "BAN" | "BLIND" | "COUNTER";

export const DEFAULT_DDRAGON_VER = "14.23.1";

export const champImg = (id: string, ver = DEFAULT_DDRAGON_VER) =>
  `https://ddragon.leagueoflegends.com/cdn/${ver}/img/champion/${id}.png`;
export const itemImg = (id: number, ver = DEFAULT_DDRAGON_VER) =>
  `https://ddragon.leagueoflegends.com/cdn/${ver}/img/item/${id}.png`;
export const spellImg = (id: string, ver = DEFAULT_DDRAGON_VER) =>
  `https://ddragon.leagueoflegends.com/cdn/${ver}/img/spell/${id}.png`;

export interface RoleMeta {
  id: RoleId;
  label: string;
  short: string;
  idx: number;
}

export const ROLES: RoleMeta[] = [
  { id: "TOP", label: "Топ", short: "TOP", idx: 0 },
  { id: "JGL", label: "Лес", short: "JGL", idx: 1 },
  { id: "MID", label: "Мид", short: "MID", idx: 2 },
  { id: "BOT", label: "Бот", short: "ADC", idx: 3 },
  { id: "SUP", label: "Сап", short: "SUP", idx: 4 },
];

export const PHASES: { id: PhaseId; label: string }[] = [
  { id: "BAN", label: "Фаза банов" },
  { id: "BLIND", label: "Blind Pick" },
  { id: "COUNTER", label: "Counter Pick" },
];

export const ITEMS: Record<number, { id: number; name: string }> = {
  1055: { id: 1055, name: "Клинок Дорана" },
  1056: { id: 1056, name: "Кольцо Дорана" },
  1054: { id: 1054, name: "Щит Дорана" },
  1101: { id: 1101, name: "Огневолк" },
  1103: { id: 1103, name: "Мохоспин" },
  3865: { id: 3865, name: "Атлас мира" },
  3078: { id: 3078, name: "Тройственный союз" },
  6631: { id: 6631, name: "Костолом" },
  3071: { id: 3071, name: "Чёрная секира" },
  6692: { id: 6692, name: "Затмение" },
  3142: { id: 3142, name: "Клинок Йомуу" },
  6694: { id: 6694, name: "Злоба Серильды" },
  3036: { id: 3036, name: "Поклон Доминика" },
  3033: { id: 3033, name: "Напоминание о смерти" },
  3165: { id: 3165, name: "Мореллономикон" },
  3157: { id: 3157, name: "Песочные часы Жони" },
  3068: { id: 3068, name: "Эгида солнца" },
  3110: { id: 3110, name: "Ледяное сердце" },
  3075: { id: 3075, name: "Шипованный доспех" },
  3065: { id: 3065, name: "Облачение духов" },
  3156: { id: 3156, name: "Зев Малмортиуса" },
  3089: { id: 3089, name: "Шляпа Рабадона" },
  6655: { id: 6655, name: "Компаньон Людена" },
  3118: { id: 3118, name: "Злобность" },
  3153: { id: 3153, name: "Клинок падшего короля" },
  3031: { id: 3031, name: "Грань Бесконечности" },
  6672: { id: 6672, name: "Убийца кракенов" },
  3190: { id: 3190, name: "Медальон Солари" },
  3109: { id: 3109, name: "Клятва рыцаря" },
  3050: { id: 3050, name: "Слияние Зика" },
  3504: { id: 3504, name: "Пылающая кадильница" },
  6617: { id: 6617, name: "Лунный камень" },
  4629: { id: 4629, name: "Космический ускоритель" },
  3152: { id: 3152, name: "Ракетный ремень" },
  6653: { id: 6653, name: "Мучения Лиандри" },
  6610: { id: 6610, name: "Расколотое небо" },
  3053: { id: 3053, name: "Испытание Стерака" },
  6665: { id: 6665, name: "Джак'Шо" },
  3124: { id: 3124, name: "Клинок Гинсу" },
};

export const SPELLS: Record<string, { id: string; name: string }> = {
  Flash: { id: "SummonerFlash", name: "Скачок" },
  Ignite: { id: "SummonerDot", name: "Воспламенение" },
  Teleport: { id: "SummonerTeleport", name: "Телепорт" },
  Smite: { id: "SummonerSmite", name: "Кара" },
  Heal: { id: "SummonerHeal", name: "Исцеление" },
  Exhaust: { id: "SummonerExhaust", name: "Изнурение" },
  Barrier: { id: "SummonerBarrier", name: "Барьер" },
  Ghost: { id: "SummonerHaste", name: "Призрак" },
};

export type RuneTree = "Точность" | "Доминация" | "Колдовство" | "Храбрость" | "Вдохновение";

export const TREE_COLORS: Record<RuneTree, { border: string; text: string; bg: string }> = {
  Точность: { border: "border-[#C89B3C]/50", text: "text-[#E5C16C]", bg: "bg-[#C89B3C]/15" },
  Доминация: { border: "border-[#FF4655]/50", text: "text-[#FF6B78]", bg: "bg-[#FF4655]/15" },
  Колдовство: { border: "border-[#00F0FF]/50", text: "text-[#67F5FF]", bg: "bg-[#00F0FF]/15" },
  Храбрость: { border: "border-emerald-400/50", text: "text-emerald-300", bg: "bg-emerald-500/15" },
  Вдохновение: { border: "border-sky-400/50", text: "text-sky-300", bg: "bg-sky-500/15" },
};

export interface ChampRunes {
  primaryTree: RuneTree;
  keystone: string;
  primary: [string, string, string];
  secondaryTree: RuneTree;
  secondary: [string, string];
}

export type ArchetypeId = "engage" | "poke" | "disengage" | "splitpush" | "protect";

export interface ChampProfile {
  id: string;
  name: string;
  roleClass: string;
  roles: RoleId[];
  archetypes?: ArchetypeId[];
  ad: number;
  ap: number;
  frontline: boolean;
  cc: number;
  ranged: boolean;
  melee: boolean;
  knockup: boolean;
  heal: boolean;
  armorStacker: boolean;
  assassin: boolean;
  blindScore: number;
  blindWR: number;
  defaultPool: boolean;
  tier: "S+" | "S" | "A";
  blindReasons: [string, string];
  counters: Record<string, { wr: number; metric: string; reasons: [string, string] }>;
  runes: ChampRunes;
  spells: {
    default: [string, string, string];
    aggressive?: [string, string, string];
    defensive?: [string, string, string];
  };
  build: {
    starter: number;
    first: number;
    second: number;
  };
}

export const CHAMPIONS: ChampProfile[] = [
  {
    id: "Darius",
    name: "Darius",
    roleClass: "Воин",
    roles: ["TOP"],
    ad: 96,
    ap: 4,
    frontline: true,
    cc: 1,
    ranged: false,
    melee: true,
    knockup: false,
    heal: true,
    armorStacker: false,
    assassin: false,
    blindScore: 76,
    blindWR: 50.8,
    defaultPool: true,
    tier: "S",
    blindReasons: ["Доминирует 1v1", "Сноуболл с 1 ур."],
    counters: {
      Malphite: { wr: 53.6, metric: "+380g @ 15м", reasons: ["Пробивает броню E", "Выигрывает затяжные"] },
      Garen: { wr: 54.4, metric: "54.4% WR vs Garen", reasons: ["Сильнее до 6 ур.", "Контроль волны"] },
      Renekton: { wr: 52.8, metric: "+290g @ 15м", reasons: ["Наказывает за рывки", "Сильнее в 5 стаках"] },
    },
    runes: {
      primaryTree: "Точность",
      keystone: "Завоеватель",
      primary: ["Триумф", "Легенда: рвение", "Последний рубеж"],
      secondaryTree: "Колдовство",
      secondary: ["Сияющий плащ", "Быстрота"],
    },
    spells: { default: ["Flash", "Ghost", "Призрак для кайта и ресетов в тимфайте"] },
    build: { starter: 1055, first: 3078, second: 3053 },
  },
  {
    id: "Garen",
    name: "Garen",
    roleClass: "Воин",
    roles: ["TOP"],
    ad: 88,
    ap: 12,
    frontline: true,
    cc: 1,
    ranged: false,
    melee: true,
    knockup: false,
    heal: true,
    armorStacker: false,
    assassin: false,
    blindScore: 81,
    blindWR: 51.9,
    defaultPool: false,
    tier: "A",
    blindReasons: ["Простой и надёжный", "Сустейн пассивкой"],
    counters: {
      Jax: { wr: 53.5, metric: "53.5% WR vs Jax", reasons: ["E крутится сквозь стан", "Добивание с R"] },
      Aatrox: { wr: 52.1, metric: "+240g @ 15м", reasons: ["Молчание сбивает Q", "Быстрый пуш линии"] },
    },
    runes: {
      primaryTree: "Точность",
      keystone: "Завоеватель",
      primary: ["Триумф", "Легенда: ускорение", "Последний рубеж"],
      secondaryTree: "Храбрость",
      secondary: ["Накопление", "Разрастание"],
    },
    spells: { default: ["Flash", "Ignite", "Игнайт для килл-потенциала на 6 ур."] },
    build: { starter: 1054, first: 6631, second: 3071 },
  },
  {
    id: "Malphite",
    name: "Malphite",
    roleClass: "Танк",
    roles: ["TOP"],
    ad: 15,
    ap: 85,
    frontline: true,
    cc: 3,
    ranged: false,
    melee: true,
    knockup: true,
    heal: false,
    armorStacker: true,
    assassin: false,
    blindScore: 74,
    blindWR: 51.3,
    defaultPool: true,
    tier: "S",
    blindReasons: ["Ульт решает драки", "Безопасный фарм Q"],
    counters: {
      Jax: { wr: 56.4, metric: "56.4% WR vs Jax", reasons: ["Режет скорость атаки", "Стакает броню"] },
      Renekton: { wr: 54.2, metric: "54.2% WR vs Renekton", reasons: ["Переживает бурст", "Полезнее в тимфайте"] },
      Aatrox: { wr: 53.8, metric: "+260g @ 15м", reasons: ["Броня против физ. урона", "Сильный тимфайт"] },
    },
    runes: {
      primaryTree: "Храбрость",
      keystone: "Хватка нежити",
      primary: ["Снос", "Костяная пластина", "Разрастание"],
      secondaryTree: "Вдохновение",
      secondary: ["Доставка печений", "Космическое знание"],
    },
    spells: { default: ["Flash", "Teleport", "Телепорт для макро и инициации на боте"] },
    build: { starter: 1054, first: 3068, second: 3110 },
  },
  {
    id: "Renekton",
    name: "Renekton",
    roleClass: "Воин",
    roles: ["TOP"],
    ad: 94,
    ap: 6,
    frontline: true,
    cc: 2,
    ranged: false,
    melee: true,
    knockup: false,
    heal: true,
    armorStacker: false,
    assassin: false,
    blindScore: 86,
    blindWR: 52.1,
    defaultPool: true,
    tier: "S",
    blindReasons: ["Сильный Blind Pick", "Стан под ганк лесника"],
    counters: {
      Yasuo: { wr: 55.2, metric: "55.2% WR vs Yasuo", reasons: ["Ломает щит W", "Переживает размены"] },
      Jax: { wr: 52.9, metric: "+310g @ 15м", reasons: ["Сустейн через Q", "Контроль приоритета"] },
    },
    runes: {
      primaryTree: "Точность",
      keystone: "Решительное наступление",
      primary: ["Триумф", "Легенда: рвение", "Последний рубеж"],
      secondaryTree: "Храбрость",
      secondary: ["Костяная пластина", "Разрастание"],
    },
    spells: {
      default: ["Flash", "Teleport", "Телепорт для давления на сайде"],
      aggressive: ["Flash", "Ignite", "Игнайт для доминации до 6 ур."],
    },
    build: { starter: 1055, first: 6692, second: 3071 },
  },
  {
    id: "Aatrox",
    name: "Aatrox",
    roleClass: "Воин",
    roles: ["TOP"],
    ad: 95,
    ap: 5,
    frontline: true,
    cc: 2,
    ranged: false,
    melee: true,
    knockup: true,
    heal: true,
    armorStacker: false,
    assassin: false,
    blindScore: 89,
    blindWR: 52.6,
    defaultPool: true,
    tier: "S+",
    blindReasons: ["Нет жестких контров", "Мощный отхил в 5v5"],
    counters: {
      Malphite: { wr: 52.2, metric: "+280g @ 15м", reasons: ["Фармит и поукает Q", "Сустейн на линии"] },
      Darius: { wr: 52.9, metric: "52.9% WR vs Darius", reasons: ["Кайтит через E+Q", "Не даёт набить 5 стаков"] },
    },
    runes: {
      primaryTree: "Точность",
      keystone: "Завоеватель",
      primary: ["Триумф", "Легенда: ускорение", "Последний рубеж"],
      secondaryTree: "Храбрость",
      secondary: ["Второе дыхание", "Оживление"],
    },
    spells: { default: ["Flash", "Teleport", "Телепорт для флангов в тимфайте"] },
    build: { starter: 1054, first: 6610, second: 3071 },
  },
  {
    id: "Jax",
    name: "Jax",
    roleClass: "Воин",
    roles: ["TOP", "JGL"],
    ad: 78,
    ap: 22,
    frontline: true,
    cc: 2,
    ranged: false,
    melee: true,
    knockup: false,
    heal: false,
    armorStacker: false,
    assassin: false,
    blindScore: 79,
    blindWR: 51.4,
    defaultPool: false,
    tier: "S",
    blindReasons: ["Скейл в лейт-сплит", "Блок автоатак E"],
    counters: {
      Vayne: { wr: 54.0, metric: "+350g @ 15м", reasons: ["Блокирует W Вейн", "Сокращает дистанцию Q"] },
      Yasuo: { wr: 54.7, metric: "54.7% WR vs Yasuo", reasons: ["Контрит автоатаки", "Сильнее в дуэлях"] },
    },
    runes: {
      primaryTree: "Точность",
      keystone: "Смертельный темп",
      primary: ["Триумф", "Легенда: рвение", "Последний рубеж"],
      secondaryTree: "Вдохновение",
      secondary: ["Магическая обувь", "Доставка печений"],
    },
    spells: { default: ["Flash", "Teleport", "Телепорт для сплит-пуша"] },
    build: { starter: 1055, first: 3078, second: 6610 },
  },
  {
    id: "LeeSin",
    name: "Lee Sin",
    roleClass: "Воин",
    roles: ["JGL"],
    ad: 90,
    ap: 10,
    frontline: true,
    cc: 2,
    ranged: false,
    melee: true,
    knockup: true,
    heal: false,
    armorStacker: false,
    assassin: false,
    blindScore: 85,
    blindWR: 51.8,
    defaultPool: true,
    tier: "S",
    blindReasons: ["Ранний темп и ганки", "Пинок R в тимфайте"],
    counters: {
      Viego: { wr: 53.7, metric: "53.7% WR vs Viego", reasons: ["Доминирует в 2v2", "Ворует крабов и темп"] },
      Sejuani: { wr: 52.4, metric: "+410g @ 15м", reasons: ["Агрессивный инвейд", "Быстрые ганки до 6"] },
    },
    runes: {
      primaryTree: "Точность",
      keystone: "Завоеватель",
      primary: ["Триумф", "Легенда: рвение", "Удар милосердия"],
      secondaryTree: "Вдохновение",
      secondary: ["Магическая обувь", "Космическое знание"],
    },
    spells: { default: ["Flash", "Smite", "Стандарт для инсека и контроля объектов"] },
    build: { starter: 1101, first: 6692, second: 6610 },
  },
  {
    id: "Sejuani",
    name: "Sejuani",
    roleClass: "Танк",
    roles: ["JGL"],
    ad: 20,
    ap: 80,
    frontline: true,
    cc: 3,
    ranged: false,
    melee: true,
    knockup: true,
    heal: false,
    armorStacker: true,
    assassin: false,
    blindScore: 87,
    blindWR: 52.5,
    defaultPool: true,
    tier: "S",
    blindReasons: ["Тонна контроля (CC)", "Синергия с милишниками"],
    counters: {
      LeeSin: { wr: 53.1, metric: "53.1% WR vs Lee Sin", reasons: ["Переживает бурст", "Сильнее в 5v5 драках"] },
      Viego: { wr: 54.0, metric: "54.0% WR vs Viego", reasons: ["Выключает из драки CC", "Даёт фронтлайн"] },
    },
    runes: {
      primaryTree: "Храбрость",
      keystone: "Дрожь земли",
      primary: ["Живой источник", "Накопление", "Разрастание"],
      secondaryTree: "Точность",
      secondary: ["Триумф", "Легенда: рвение"],
    },
    spells: { default: ["Flash", "Smite", "Скачок + Q для внезапной инициации"] },
    build: { starter: 1103, first: 3068, second: 6665 },
  },
  {
    id: "Viego",
    name: "Viego",
    roleClass: "Воин",
    roles: ["JGL"],
    ad: 92,
    ap: 8,
    frontline: false,
    cc: 1,
    ranged: false,
    melee: true,
    knockup: false,
    heal: true,
    armorStacker: false,
    assassin: false,
    blindScore: 80,
    blindWR: 51.2,
    defaultPool: false,
    tier: "S+",
    blindReasons: ["Сбросы в тимфайтах", "Быстрая зачистка леса"],
    counters: {
      Sejuani: { wr: 52.1, metric: "+320g @ 15м", reasons: ["Пробивает % HP уроном", "Быстрый темп фарма"] },
    },
    runes: {
      primaryTree: "Точность",
      keystone: "Завоеватель",
      primary: ["Триумф", "Легенда: рвение", "Удар милосердия"],
      secondaryTree: "Вдохновение",
      secondary: ["Магическая обувь", "Космическое знание"],
    },
    spells: { default: ["Flash", "Smite", "Для контроля объектов и эскейпа"] },
    build: { starter: 1101, first: 3078, second: 6610 },
  },
  {
    id: "Ahri",
    name: "Ahri",
    roleClass: "Маг",
    roles: ["MID"],
    ad: 8,
    ap: 92,
    frontline: false,
    cc: 2,
    ranged: true,
    melee: false,
    knockup: false,
    heal: true,
    armorStacker: false,
    assassin: false,
    blindScore: 91,
    blindWR: 53.1,
    defaultPool: true,
    tier: "S+",
    blindReasons: ["Топ-1 Blind на миде", "Сейв ультой + роумы"],
    counters: {
      Zed: { wr: 53.8, metric: "53.8% WR vs Zed", reasons: ["Чарм сбивает ульт R", "Сейвится рывками"] },
      Sylas: { wr: 52.6, metric: "+240g @ 15м", reasons: ["Перепушивает линию", "Кайтит в драках"] },
    },
    runes: {
      primaryTree: "Доминация",
      keystone: "Казнь электричеством",
      primary: ["Вкус крови", "Коллекция глаз", "Абсолютный охотник"],
      secondaryTree: "Колдовство",
      secondary: ["Поток маны", "Превосходство"],
    },
    spells: {
      default: ["Flash", "Teleport", "Телепорт для стабильного фарма и роумов"],
      aggressive: ["Flash", "Ignite", "Игнайт для килл-потенциала на линии"],
    },
    build: { starter: 1056, first: 3118, second: 4629 },
  },
  {
    id: "Zed",
    name: "Zed",
    roleClass: "Убийца",
    roles: ["MID"],
    ad: 96,
    ap: 4,
    frontline: false,
    cc: 0,
    ranged: false,
    melee: true,
    knockup: false,
    heal: false,
    armorStacker: false,
    assassin: true,
    blindScore: 73,
    blindWR: 50.4,
    defaultPool: false,
    tier: "S",
    blindReasons: ["Высокий бурст с 6 ур.", "Безопасный фарм Q"],
    counters: {
      Orianna: { wr: 52.9, metric: "+340g @ 15м", reasons: ["Доджит ульт тенью", "Ваншотит на 6 ур."] },
      Syndra: { wr: 53.4, metric: "53.4% WR vs Syndra", reasons: ["Наказывает за отсутствие эскейпа", "Сильные роумы"] },
    },
    runes: {
      primaryTree: "Доминация",
      keystone: "Казнь электричеством",
      primary: ["Вкус крови", "Коллекция глаз", "Абсолютный охотник"],
      secondaryTree: "Точность",
      secondary: ["Присутствие духа", "Удар милосердия"],
    },
    spells: { default: ["Flash", "Ignite", "Игнайт для гарантированного килла с R"] },
    build: { starter: 1055, first: 3142, second: 6694 },
  },
  {
    id: "Yasuo",
    name: "Yasuo",
    roleClass: "Воин",
    roles: ["MID", "TOP"],
    ad: 90,
    ap: 10,
    frontline: false,
    cc: 2,
    ranged: false,
    melee: true,
    knockup: true,
    heal: false,
    armorStacker: false,
    assassin: false,
    blindScore: 72,
    blindWR: 50.1,
    defaultPool: false,
    tier: "A",
    blindReasons: ["Стена ветра vs поук", "Огромный ДПС в лейте"],
    counters: {
      Orianna: { wr: 53.1, metric: "+310g @ 15м", reasons: ["Блокирует шар стеной", "Агрессивный олл-ин"] },
      Lux: { wr: 54.5, metric: "54.5% WR vs Lux", reasons: ["Стена контрит всё комбо", "Легко догоняет через E"] },
    },
    runes: {
      primaryTree: "Точность",
      keystone: "Смертельный темп",
      primary: ["Триумф", "Легенда: рвение", "Последний рубеж"],
      secondaryTree: "Храбрость",
      secondary: ["Костяная пластина", "Разрастание"],
    },
    spells: { default: ["Flash", "Ignite", "Игнайт для давления на линии 1v1"] },
    build: { starter: 1055, first: 3153, second: 3031 },
  },
  {
    id: "Orianna",
    name: "Orianna",
    roleClass: "Маг",
    roles: ["MID"],
    ad: 6,
    ap: 94,
    frontline: false,
    cc: 2,
    ranged: true,
    melee: false,
    knockup: true,
    heal: false,
    armorStacker: false,
    assassin: false,
    blindScore: 88,
    blindWR: 52.3,
    defaultPool: true,
    tier: "S",
    blindReasons: ["Контроль зоны шаром", "Сильный ульт в 5v5"],
    counters: {
      Sylas: { wr: 53.3, metric: "+290g @ 15м", reasons: ["Зонит от крипов", "Стабильный перефарм"] },
      Malphite: { wr: 54.0, metric: "+360g @ 15м", reasons: ["Ломает поуком на линии", "Ульт в инициацию"] },
    },
    runes: {
      primaryTree: "Колдовство",
      keystone: "Призыв Пушинки",
      primary: ["Поток маны", "Превосходство", "Ожог"],
      secondaryTree: "Вдохновение",
      secondary: ["Доставка печений", "Космическое знание"],
    },
    spells: { default: ["Flash", "Teleport", "Телепорт для идеального темпа на миде"] },
    build: { starter: 1056, first: 6655, second: 3089 },
  },
  {
    id: "Sylas",
    name: "Sylas",
    roleClass: "Маг",
    roles: ["MID", "TOP"],
    ad: 8,
    ap: 92,
    frontline: true,
    cc: 2,
    ranged: false,
    melee: true,
    knockup: true,
    heal: true,
    armorStacker: false,
    assassin: false,
    blindScore: 82,
    blindWR: 51.7,
    defaultPool: true,
    tier: "S+",
    blindReasons: ["Сильные 2v2 с лесником", "Ворует топ-ульты"],
    counters: {
      Zed: { wr: 54.8, metric: "54.8% WR vs Zed", reasons: ["Переживает прокаст W", "Доминация до 6 ур."] },
      Malphite: { wr: 57.1, metric: "57.1% WR vs Malphite", reasons: ["Ворует лучший ульт", "Пробивает маг. уроном"] },
      Yasuo: { wr: 53.4, metric: "+370g @ 15м", reasons: ["Перебивает в ближнем", "Отхил через W"] },
    },
    runes: {
      primaryTree: "Точность",
      keystone: "Завоеватель",
      primary: ["Присутствие духа", "Легенда: ускорение", "Последний рубеж"],
      secondaryTree: "Храбрость",
      secondary: ["Второе дыхание", "Неустрашимость"],
    },
    spells: {
      default: ["Flash", "Teleport", "Телепорт для скейла и сайдлейна"],
      aggressive: ["Flash", "Ignite", "Игнайт для килл-потенциала на 3 ур."],
    },
    build: { starter: 1056, first: 3152, second: 4629 },
  },
  {
    id: "Syndra",
    name: "Syndra",
    roleClass: "Маг",
    roles: ["MID"],
    ad: 5,
    ap: 95,
    frontline: false,
    cc: 2,
    ranged: true,
    melee: false,
    knockup: false,
    heal: false,
    armorStacker: false,
    assassin: false,
    blindScore: 84,
    blindWR: 52.0,
    defaultPool: false,
    tier: "S",
    blindReasons: ["Отталкивание E от ганков", "Мощный ваншот с R"],
    counters: {
      Orianna: { wr: 52.5, metric: "+220g @ 15м", reasons: ["Перебивает дальностью", "Стан сквозь волну"] },
    },
    runes: {
      primaryTree: "Колдовство",
      keystone: "Магическая комета",
      primary: ["Поток маны", "Превосходство", "Надвигающаяся буря"],
      secondaryTree: "Вдохновение",
      secondary: ["Тройной тоник", "Космическое знание"],
    },
    spells: { default: ["Flash", "Teleport", "Телепорт для стабильного фарма сфер"] },
    build: { starter: 1056, first: 6655, second: 3089 },
  },
  {
    id: "Lux",
    name: "Lux",
    roleClass: "Маг",
    roles: ["MID", "SUP"],
    ad: 5,
    ap: 95,
    frontline: false,
    cc: 2,
    ranged: true,
    melee: false,
    knockup: false,
    heal: false,
    armorStacker: false,
    assassin: false,
    blindScore: 78,
    blindWR: 51.1,
    defaultPool: true,
    tier: "A",
    blindReasons: ["Безопасный поук издали", "Быстрая зачистка R"],
    counters: {
      Thresh: { wr: 52.8, metric: "+280g @ 15м", reasons: ["Перебивает дальностью", "Зонит на линии"] },
      Nautilus: { wr: 52.4, metric: "52.4% WR vs Nautilus", reasons: ["Поукает из-за крипов", "Ловит рутом Q"] },
    },
    runes: {
      primaryTree: "Колдовство",
      keystone: "Магическая комета",
      primary: ["Поток маны", "Превосходство", "Ожог"],
      secondaryTree: "Доминация",
      secondary: ["Дешёвый выстрел", "Абсолютный охотник"],
    },
    spells: { default: ["Flash", "Barrier", "Барьер против ассасинов и дайвов"] },
    build: { starter: 1056, first: 6655, second: 3089 },
  },
  {
    id: "Jinx",
    name: "Jinx",
    roleClass: "Стрелок",
    roles: ["BOT"],
    ad: 96,
    ap: 4,
    frontline: false,
    cc: 1,
    ranged: true,
    melee: false,
    knockup: false,
    heal: false,
    armorStacker: false,
    assassin: false,
    blindScore: 85,
    blindWR: 52.4,
    defaultPool: true,
    tier: "S+",
    blindReasons: ["Гиперкерри в 5v5", "Безопасная дальность Q"],
    counters: {
      Vayne: { wr: 53.9, metric: "53.9% WR vs Vayne", reasons: ["Огромная разница в рендже", "Давит линию пушем"] },
      Kaisa: { wr: 52.6, metric: "+310g @ 15м", reasons: ["Поук ракетами Q", "Сильнее в поздней игре"] },
    },
    runes: {
      primaryTree: "Точность",
      keystone: "Смертельный темп",
      primary: ["Присутствие духа", "Легенда: родословная", "Удар милосердия"],
      secondaryTree: "Вдохновение",
      secondary: ["Магическая обувь", "Доставка печений"],
    },
    spells: { default: ["Flash", "Barrier", "Барьер для выживания в тимфайтах"] },
    build: { starter: 1055, first: 6672, second: 3031 },
  },
  {
    id: "Vayne",
    name: "Vayne",
    roleClass: "Стрелок",
    roles: ["BOT", "TOP"],
    ad: 92,
    ap: 8,
    frontline: false,
    cc: 1,
    ranged: true,
    melee: false,
    knockup: false,
    heal: false,
    armorStacker: false,
    assassin: false,
    blindScore: 71,
    blindWR: 50.3,
    defaultPool: false,
    tier: "A",
    blindReasons: ["Убивает любых танков", "Мобильность с Q+R"],
    counters: {
      Malphite: { wr: 55.6, metric: "+460g @ 15м", reasons: ["Чистый урон W", "Доминация 1v1 на топе"] },
      Kaisa: { wr: 52.2, metric: "52.2% WR vs Kai'Sa", reasons: ["Сильнее в дуэли с R", "Переигрывает невидимостью"] },
    },
    runes: {
      primaryTree: "Точность",
      keystone: "Смертельный темп",
      primary: ["Триумф", "Легенда: рвение", "Последний рубеж"],
      secondaryTree: "Храбрость",
      secondary: ["Накопление", "Разрастание"],
    },
    spells: { default: ["Flash", "Ghost", "Призрак для кайта фронтлайна"] },
    build: { starter: 1055, first: 3153, second: 3124 },
  },
  {
    id: "Kaisa",
    name: "Kai'Sa",
    roleClass: "Стрелок",
    roles: ["BOT"],
    ad: 62,
    ap: 38,
    frontline: false,
    cc: 0,
    ranged: true,
    melee: false,
    knockup: false,
    heal: false,
    armorStacker: false,
    assassin: false,
    blindScore: 87,
    blindWR: 52.2,
    defaultPool: true,
    tier: "S",
    blindReasons: ["Гибридный AD+AP урон", "Самосейв через E+R"],
    counters: {
      Caitlyn: { wr: 51.8, metric: "+190g @ 15м", reasons: ["Олл-ин с саппортом", "Сильнее на 2 слотах"] },
      Jinx: { wr: 52.4, metric: "52.4% WR vs Jinx", reasons: ["Наказывает за отсутствие эскейпа", "Бурст с 2 слотов"] },
    },
    runes: {
      primaryTree: "Точность",
      keystone: "Решительное наступление",
      primary: ["Присутствие духа", "Легенда: родословная", "Удар милосердия"],
      secondaryTree: "Вдохновение",
      secondary: ["Магическая обувь", "Доставка печений"],
    },
    spells: { default: ["Flash", "Barrier", "Барьер для агрессивных дайвов с R"] },
    build: { starter: 1055, first: 6672, second: 3124 },
  },
  {
    id: "Caitlyn",
    name: "Caitlyn",
    roleClass: "Стрелок",
    roles: ["BOT"],
    ad: 96,
    ap: 4,
    frontline: false,
    cc: 1,
    ranged: true,
    melee: false,
    knockup: false,
    heal: false,
    armorStacker: false,
    assassin: false,
    blindScore: 83,
    blindWR: 51.6,
    defaultPool: false,
    tier: "S",
    blindReasons: ["Макс. дальность атаки", "Быстрый снос башен"],
    counters: {
      Vayne: { wr: 55.4, metric: "+490g @ 15м", reasons: ["Выдавливает с линии", "Забирает пластины"] },
      Jinx: { wr: 52.3, metric: "+280g @ 15м", reasons: ["Доминирует до 11 мин", "Контроль ловушками"] },
    },
    runes: {
      primaryTree: "Точность",
      keystone: "Искусное лавирование",
      primary: ["Присутствие духа", "Легенда: родословная", "Удар милосердия"],
      secondaryTree: "Колдовство",
      secondary: ["Абсолютный фокус", "Надвигающаяся буря"],
    },
    spells: { default: ["Flash", "Heal", "Исцеление для трейдов 2v2 на боте"] },
    build: { starter: 1055, first: 3031, second: 3036 },
  },
  {
    id: "Thresh",
    name: "Thresh",
    roleClass: "Поддержка",
    roles: ["SUP"],
    ad: 18,
    ap: 82,
    frontline: true,
    cc: 3,
    ranged: true,
    melee: false,
    knockup: true,
    heal: false,
    armorStacker: false,
    assassin: false,
    blindScore: 89,
    blindWR: 52.5,
    defaultPool: true,
    tier: "S+",
    blindReasons: ["Фонарь спасает керри", "Инициация + пил E"],
    counters: {
      Leona: { wr: 54.6, metric: "54.6% WR vs Leona", reasons: ["Сбивает E Леоны плетью", "Сейвит керри фонарём"] },
      Nautilus: { wr: 53.2, metric: "+240g @ 15м", reasons: ["Прерывает хук E", "Гибкость в файте"] },
    },
    runes: {
      primaryTree: "Храбрость",
      keystone: "Дрожь земли",
      primary: ["Живой источник", "Костяная пластина", "Неустрашимость"],
      secondaryTree: "Вдохновение",
      secondary: ["Доставка печений", "Космическое знание"],
    },
    spells: {
      default: ["Flash", "Ignite", "Игнайт для давления и килла на 2 ур."],
      defensive: ["Flash", "Exhaust", "Изнурение против ассасинов и гиперкерри"],
    },
    build: { starter: 3865, first: 3190, second: 3109 },
  },
  {
    id: "Leona",
    name: "Leona",
    roleClass: "Танк",
    roles: ["SUP"],
    ad: 15,
    ap: 85,
    frontline: true,
    cc: 3,
    ranged: false,
    melee: true,
    knockup: false,
    heal: false,
    armorStacker: true,
    assassin: false,
    blindScore: 82,
    blindWR: 51.9,
    defaultPool: false,
    tier: "S",
    blindReasons: ["Жёсткий чейн-CC", "Огромная танковость W"],
    counters: {
      Lux: { wr: 54.2, metric: "54.2% WR vs Lux", reasons: ["Наказывает за шаг вперёд", "Ваншот комбо с 2 ур."] },
      Lulu: { wr: 52.7, metric: "+220g @ 15м", reasons: ["Хард-инициация с 6 ур.", "Танкует урон в драке"] },
    },
    runes: {
      primaryTree: "Храбрость",
      keystone: "Дрожь земли",
      primary: ["Живой источник", "Костяная пластина", "Разрастание"],
      secondaryTree: "Вдохновение",
      secondary: ["Хекстековый скачок", "Космическое знание"],
    },
    spells: { default: ["Flash", "Ignite", "Игнайт для гарантированного килла 2v2"] },
    build: { starter: 3865, first: 3190, second: 3050 },
  },
  {
    id: "Nautilus",
    name: "Nautilus",
    roleClass: "Танк",
    roles: ["SUP"],
    ad: 15,
    ap: 85,
    frontline: true,
    cc: 3,
    ranged: false,
    melee: true,
    knockup: true,
    heal: false,
    armorStacker: true,
    assassin: false,
    blindScore: 84,
    blindWR: 52.0,
    defaultPool: true,
    tier: "S",
    blindReasons: ["Надёжный поинт-клик R", "Сильный роум по карте"],
    counters: {
      Lulu: { wr: 53.5, metric: "53.5% WR vs Lulu", reasons: ["Ловит хуком с 1 ур.", "Ломает эндчантера"] },
    },
    runes: {
      primaryTree: "Храбрость",
      keystone: "Дрожь земли",
      primary: ["Живой источник", "Костяная пластина", "Разрастание"],
      secondaryTree: "Вдохновение",
      secondary: ["Доставка печений", "Космическое знание"],
    },
    spells: { default: ["Flash", "Ignite", "Игнайт для раннего доминирования на боте"] },
    build: { starter: 3865, first: 3190, second: 3109 },
  },
  {
    id: "Lulu",
    name: "Lulu",
    roleClass: "Поддержка",
    roles: ["SUP"],
    ad: 5,
    ap: 95,
    frontline: false,
    cc: 2,
    ranged: true,
    melee: false,
    knockup: true,
    heal: true,
    armorStacker: false,
    assassin: false,
    blindScore: 83,
    blindWR: 51.8,
    defaultPool: true,
    tier: "S",
    blindReasons: ["Полиморф выключает керри", "Сейв ультой от дайва"],
    counters: {
      Thresh: { wr: 52.1, metric: "+180g @ 15м", reasons: ["Баффает гиперкерри", "Контрит дайв полиморфом"] },
    },
    runes: {
      primaryTree: "Колдовство",
      keystone: "Призыв Пушинки",
      primary: ["Поток маны", "Превосходство", "Ожог"],
      secondaryTree: "Храбрость",
      secondary: ["Костяная пластина", "Оживление"],
    },
    spells: { default: ["Flash", "Exhaust", "Изнурение против дайвов (Zed / Lee Sin)"] },
    build: { starter: 3865, first: 6617, second: 3504 },
  },
];

export const CHAMP_MAP: Record<string, ChampProfile> = Object.fromEntries(
  CHAMPIONS.map((c) => [c.id, c])
);

export interface DdragonChampInfo {
  id: string;
  key: number;
  name: string;
  tags: string[];
}

export interface DdragonCatalog {
  version: string;
  byKey: Record<number, DdragonChampInfo>;
  byId: Record<string, DdragonChampInfo>;
  list: DdragonChampInfo[];
}

export async function fetchLiveDdragonCatalog(): Promise<DdragonCatalog | null> {
  try {
    const vRes = await fetch("https://ddragon.leagueoflegends.com/api/versions.json");
    const versions = (await vRes.json()) as string[];
    const version = versions?.[0] || DEFAULT_DDRAGON_VER;

    const cRes = await fetch(
      `https://ddragon.leagueoflegends.com/cdn/${version}/data/ru_RU/champion.json`
    );
    const json = await cRes.json();
    const data = json?.data as Record<string, { id: string; key: string; name: string; tags: string[] }>;
    if (!data) return null;

    const byKey: Record<number, DdragonChampInfo> = {};
    const byId: Record<string, DdragonChampInfo> = {};
    const list: DdragonChampInfo[] = [];

    for (const raw of Object.values(data)) {
      const info: DdragonChampInfo = {
        id: raw.id,
        key: Number(raw.key),
        name: raw.name,
        tags: raw.tags || [],
      };
      byKey[info.key] = info;
      byId[info.id] = info;
      list.push(info);
    }

    list.sort((a, b) => a.name.localeCompare(b.name));
    return { version, byKey, byId, list };
  } catch {
    return null;
  }
}

/**
 * Resolves any champion ID (even outside our 24 core meta picks) into a ChampProfile
 * using live Data Dragon tags so team AD/AP/Frontline/CC math stays accurate in real lobbies.
 */
export function resolveChampProfile(
  id: string | null,
  catalog: DdragonCatalog | null,
  userPool: Set<string>
): ChampProfile | null {
  if (!id) return null;
  const known = CHAMP_MAP[id];
  if (known) {
    return { ...known, defaultPool: userPool.has(known.id) };
  }
  const dd = catalog?.byId[id];
  const tags = dd?.tags || ["Fighter"];
  const isMage = tags.includes("Mage");
  const isTank = tags.includes("Tank");
  const isMarksman = tags.includes("Marksman");
  const isAssassin = tags.includes("Assassin");
  const isSupport = tags.includes("Support");

  const classRunes: ChampRunes = isMage
    ? {
        primaryTree: "Колдовство",
        keystone: "Магическая комета",
        primary: ["Поток маны", "Превосходство", "Ожог"],
        secondaryTree: "Доминация",
        secondary: ["Дешёвый выстрел", "Абсолютный охотник"],
      }
    : isMarksman
      ? {
          primaryTree: "Точность",
          keystone: "Смертельный темп",
          primary: ["Присутствие духа", "Легенда: родословная", "Удар милосердия"],
          secondaryTree: "Вдохновение",
          secondary: ["Магическая обувь", "Доставка печений"],
        }
      : isAssassin
        ? {
            primaryTree: "Доминация",
            keystone: "Казнь электричеством",
            primary: ["Вкус крови", "Коллекция глаз", "Абсолютный охотник"],
            secondaryTree: "Точность",
            secondary: ["Присутствие духа", "Удар милосердия"],
          }
        : isSupport && !isTank
          ? {
              primaryTree: "Колдовство",
              keystone: "Призыв Пушинки",
              primary: ["Поток маны", "Превосходство", "Ожог"],
              secondaryTree: "Храбрость",
              secondary: ["Костяная пластина", "Оживление"],
            }
          : isTank
            ? {
                primaryTree: "Храбрость",
                keystone: "Хватка нежити",
                primary: ["Снос", "Костяная пластина", "Разрастание"],
                secondaryTree: "Вдохновение",
                secondary: ["Доставка печений", "Космическое знание"],
              }
            : {
                primaryTree: "Точность",
                keystone: "Завоеватель",
                primary: ["Триумф", "Легенда: рвение", "Последний рубеж"],
                secondaryTree: "Храбрость",
                secondary: ["Костяная пластина", "Разрастание"],
              };

  const classSpells: [string, string, string] = isMarksman
    ? ["Flash", "Barrier", "Барьер для выживания в тимфайтах"]
    : isAssassin
      ? ["Flash", "Ignite", "Игнайт для килл-потенциала на линии"]
      : isSupport
        ? ["Flash", "Exhaust", "Изнурение для защиты керри"]
        : ["Flash", "Teleport", "Телепорт для контроля карты и темпа"];

  const classBuild = isMage
    ? { starter: 1056, first: 6655, second: 3089 }
    : isMarksman
      ? { starter: 1055, first: 6672, second: 3031 }
      : isAssassin
        ? { starter: 1055, first: 3142, second: 6694 }
        : isSupport
          ? { starter: 3865, first: isTank ? 3190 : 6617, second: isTank ? 3109 : 3504 }
          : isTank
            ? { starter: 1054, first: 3068, second: 3075 }
            : { starter: 1055, first: 3078, second: 3071 };

  return {
    id,
    name: dd?.name || id,
    roleClass: isTank ? "Танк" : isMage ? "Маг" : isMarksman ? "Стрелок" : isAssassin ? "Убийца" : isSupport ? "Поддержка" : "Воин",
    roles: ["TOP", "JGL", "MID", "BOT", "SUP"],
    ad: isMage || isSupport ? 15 : 88,
    ap: isMage || isSupport ? 85 : 12,
    frontline: isTank || tags.includes("Fighter"),
    cc: isTank || isSupport ? 3 : isMage ? 2 : 1,
    ranged: isMarksman || isMage || isSupport,
    melee: !(isMarksman || isMage || isSupport),
    knockup: isTank,
    heal: isSupport,
    armorStacker: isTank,
    assassin: isAssassin,
    blindScore: 75,
    blindWR: 50.5,
    defaultPool: userPool.has(id),
    tier: "A",
    blindReasons: ["Пик из Data Dragon", "Адаптирован по классу"],
    counters: {},
    runes: classRunes,
    spells: { default: classSpells },
    build: classBuild,
  };
}

const ARCHETYPE_BY_ID: Record<string, ArchetypeId[]> = {
  Malphite: ["engage"],
  Ornn: ["engage", "protect"],
  Sejuani: ["engage"],
  Leona: ["engage"],
  Nautilus: ["engage"],
  Alistar: ["engage", "disengage"],
  Rell: ["engage"],
  Amumu: ["engage"],
  JarvanIV: ["engage"],
  Vi: ["engage"],
  Hecarim: ["engage"],
  Zac: ["engage"],
  Fiora: ["splitpush"],
  Jax: ["splitpush"],
  Yorick: ["splitpush"],
  Tryndamere: ["splitpush"],
  Camille: ["splitpush", "engage"],
  Trundle: ["splitpush"],
  Aatrox: ["engage", "splitpush"],
  Darius: ["splitpush"],
  Renekton: ["engage"],
  Garen: ["splitpush"],
  Lux: ["poke", "disengage"],
  Xerath: ["poke"],
  Velkoz: ["poke"],
  Ziggs: ["poke"],
  Ezreal: ["poke"],
  Caitlyn: ["poke", "disengage"],
  Varus: ["poke", "engage"],
  Jayce: ["poke", "splitpush"],
  Orianna: ["protect", "poke"],
  Viktor: ["poke", "disengage"],
  Ahri: ["engage", "poke"],
  Lulu: ["protect", "disengage"],
  Janna: ["disengage", "protect"],
  Braum: ["disengage", "protect"],
  Thresh: ["disengage", "engage"],
  Milio: ["protect", "disengage"],
  Nami: ["disengage", "protect"],
  Soraka: ["protect"],
  Sona: ["protect"],
  Yuumi: ["protect"],
  Gragas: ["disengage", "engage"],
  Poppy: ["disengage", "protect"],
  Morgana: ["disengage", "protect"],
};

export function getChampionArchetypes(champ: ChampProfile): ArchetypeId[] {
  if (champ.archetypes?.length) return champ.archetypes;
  if (ARCHETYPE_BY_ID[champ.id]) return ARCHETYPE_BY_ID[champ.id];

  const out: ArchetypeId[] = [];
  if (champ.frontline && champ.cc >= 2) out.push("engage");
  else if (champ.frontline && champ.melee) out.push("splitpush");
  if (champ.ranged && champ.ap >= 70) out.push("poke");
  if (champ.roleClass === "Поддержка" && !champ.frontline) out.push("protect", "disengage");
  if (champ.roleClass === "Стрелок") out.push("protect");
  if (out.length === 0) out.push(champ.assassin ? "splitpush" : "engage");
  return out;
}
