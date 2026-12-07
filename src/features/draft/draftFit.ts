import { ChampProfile, getChampionArchetypes } from "../../data/champions";

export function draftFit(candidate: ChampProfile, allies: ChampProfile[], enemies: ChampProfile[]) {
  const reasons: string[] = [];
  const styles = getChampionArchetypes(candidate);
  const ad = allies.reduce((sum, ally) => sum + ally.ad, 0);
  const ap = allies.reduce((sum, ally) => sum + ally.ap, 0);
  if (allies.some((ally) => ally.id === "Yasuo") && candidate.knockup) reasons.push("Синергия с Ясуо: подброс под ультимейт");
  if (enemies.some((enemy) => enemy.assassin) && (styles.includes("protect") || candidate.cc >= 2)) reasons.push("Против дайва: защита союзников или контроль");
  if (enemies.some((enemy) => enemy.armorStacker) && candidate.ap > candidate.ad) reasons.push("Против брони: добавляет магический урон");
  if (ad > ap * 2 && candidate.ap > candidate.ad) reasons.push("Разнообразит преимущественно физический урон");
  if (ap > ad * 2 && candidate.ad > candidate.ap) reasons.push("Разнообразит преимущественно магический урон");
  if (!allies.some((ally) => ally.frontline) && candidate.frontline) reasons.push("Добавляет фронтлайн");
  if (candidate.cc >= 2) reasons.push("Добавляет контроль для начала или срыва боя");
  if (styles.includes("engage")) reasons.push("Даёт способ инициировать бой");
  if (styles.includes("protect") || candidate.heal) reasons.push("Может защищать союзников в бою");
  return reasons;
}

export function compositionGaps(team: ChampProfile[]) {
  if (!team.length) return ["Добавьте пики для оценки состава"];
  const gaps: string[] = [];
  if (!team.some((champion) => champion.frontline)) gaps.push("Фронтлайн пока не просматривается");
  if (!team.some((champion) => champion.cc >= 2)) gaps.push("Мало выраженного контроля");
  if (!team.some((champion) => getChampionArchetypes(champion).includes("engage"))) gaps.push("Нет явного инициатора");
  if (!team.some((champion) => champion.heal || getChampionArchetypes(champion).includes("protect"))) gaps.push("Мало защиты союзников");
  const ad = team.reduce((sum, champion) => sum + champion.ad, 0);
  const ap = team.reduce((sum, champion) => sum + champion.ap, 0);
  if (ad > ap * 3) gaps.push("Перекос в физический урон");
  if (ap > ad * 3) gaps.push("Перекос в магический урон");
  return gaps.length ? gaps : ["По имеющимся профилям выраженных пробелов нет"];
}
