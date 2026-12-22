// Roles de Trouble Brewing (versión del grupo: con Buchón, sin Mayordomo) y de Bad Moon Rising.
import { BMR_FIRST_NIGHT, BMR_OTHER_NIGHTS, BMR_ROLES } from "./rolesBmr.js";

/**
 * color: fondo de las fichas y asientos de cada tipo de rol.
 * text: color del texto sobre ese fondo, elegido por contraste (blanco o casi negro).
 */
export const TEAMS = {
  civil: {
    label: "Civil",
    plural: "Civiles",
    good: true,
    color: "rgb(90, 90, 235)",
    text: "#ffffff",
  },
  forastero: {
    label: "Forastero",
    plural: "Forasteros",
    good: true,
    color: "rgb(162, 207, 240)",
    text: "#171717",
  },
  minion: {
    label: "Minion",
    plural: "Minions",
    good: false,
    color: "rgb(243, 116, 90)",
    text: "#171717",
  },
  demonio: {
    label: "Demonio",
    plural: "Demonios",
    good: false,
    color: "rgb(243, 58, 21)",
    text: "#ffffff",
  },
};

export const TEAM_ORDER = ["civil", "forastero", "minion", "demonio"];

const TB_ROLES = {
  // ---------- CIVILES ----------
  chef: {
    name: "Chef",
    team: "civil",
    icon: "👨‍🍳",
    ability:
      "1ª noche: sabe cuántos pares de jugadores del Mal están sentados juntos (3 malos seguidos = 2 pares).",
  },
  investigador: {
    name: "Investigador",
    team: "civil",
    icon: "🔎",
    ability: "1ª noche: se le señalan 2 jugadores y un rol de MINION. Uno de ellos lo tiene.",
  },
  lavandera: {
    name: "Lavandera",
    team: "civil",
    icon: "🧺",
    ability: "1ª noche: se le señalan 2 jugadores y un rol de CIVIL. Uno de ellos lo tiene.",
  },
  bibliotecario: {
    name: "Bibliotecario",
    team: "civil",
    icon: "📚",
    ability:
      "1ª noche: se le señalan 2 jugadores y un rol de FORASTERO. Uno de ellos lo tiene. Si no hay forasteros, se le indica 0.",
  },
  empatica: {
    name: "Empática",
    team: "civil",
    icon: "💞",
    ability: "Cada noche: cuántos de sus 2 vecinos vivos son del Mal. Actúa después del Demonio.",
  },
  adivina: {
    name: "Adivina",
    team: "civil",
    icon: "🔮",
    ability:
      "Cada noche elige 2 jugadores: se le dice si uno es el DEMONIO. Hay un falso positivo fijo (no Demonio) toda la partida.",
  },
  sepulturero: {
    name: "Sepulturero",
    team: "civil",
    icon: "⚰️",
    ability: "Cada noche (salvo la 1ª): si alguien fue ejecutado hoy, sabe qué rol tenía.",
  },
  alcalde: {
    name: "Alcalde",
    team: "civil",
    icon: "🎩",
    ability:
      "Si quedan 3 vivos (él incluido) y no hubo ejecución ese día, gana su equipo. Si muere de noche, el Moderador puede redirigir el ataque.",
  },
  monje: {
    name: "Monje",
    team: "civil",
    icon: "✝️",
    ability: "Cada noche (salvo la 1ª) protege a un jugador (no a sí mismo) del DEMONIO.",
  },
  cazador: {
    name: "Cazador",
    team: "civil",
    icon: "🏹",
    ability: "1 vez por partida, de día, señala públicamente a un jugador: si es el Demonio, muere.",
  },
  criador: {
    name: "Criador de Cuervos",
    team: "civil",
    icon: "🐦",
    ability: "Si muere de noche, esa noche se despierta, elige un jugador y aprende su rol.",
  },
  soldado: {
    name: "Soldado",
    team: "civil",
    icon: "🛡️",
    ability: "Está protegido del ataque del DEMONIO.",
  },
  virgen: {
    name: "Virgen",
    team: "civil",
    icon: "🙏",
    ability:
      "La 1ª vez que la nominan, si quien nomina es CIVIL, ese civil es ejecutado al instante y termina el día.",
  },

  // ---------- FORASTEROS ----------
  borracho: {
    name: "Borracho",
    team: "forastero",
    icon: "🍺",
    ability: "Cree que es un CIVIL, pero no lo es. Está borracho toda la partida.",
  },
  buchon: {
    name: "Buchón",
    team: "forastero",
    icon: "🗣️",
    ability:
      "Su presencia hace que, la 1ª noche, a cada MINION se le informen 3 roles buenos que no están en juego.",
  },
  recluso: {
    name: "Recluso",
    team: "forastero",
    icon: "🕯️",
    ability: "Podría registrarse como MINION o DEMONIO ante habilidades, incluso muerto.",
  },
  santo: {
    name: "Santo",
    team: "forastero",
    icon: "😇",
    ability: "Si es ejecutado, el equipo del Bien pierde inmediatamente.",
  },

  // ---------- MINIONS ----------
  baron: {
    name: "Barón",
    team: "minion",
    icon: "⚔️",
    ability: "[+2 FORASTEROS] (se agregan 2 forasteros y se quitan 2 civiles).",
  },
  envenenador: {
    name: "Envenenador",
    team: "minion",
    icon: "🧪",
    ability: "Cada noche envenena a un jugador: queda envenenado esa noche y el día siguiente.",
  },
  espia: {
    name: "Espía",
    team: "minion",
    icon: "🕵️",
    ability:
      "Cada noche ve el grimorio. Podría registrarse como CIVIL o FORASTERO, incluso muerto.",
  },
  mujer: {
    name: "Mujer Escarlata",
    team: "minion",
    icon: "💋",
    ability:
      "Si hay 5+ vivos y el DEMONIO muere, ella se convierte en el nuevo Demonio y la partida sigue.",
  },

  // ---------- DEMONIO ----------
  diablillo: {
    name: "Diablillo",
    team: "demonio",
    icon: "😈",
    ability:
      "Cada noche (salvo la 1ª) elige a alguien que muere. Si se elige a sí mismo, un MINION se vuelve Diablillo.",
  },
};

const TB_FIRST_NIGHT = [
  "_dusk",
  "_minions",
  "_demon",
  "_minion_bluffs",
  "envenenador",
  "espia",
  "lavandera",
  "bibliotecario",
  "investigador",
  "chef",
  "empatica",
  "adivina",
  "_dawn",
];

const TB_OTHER_NIGHTS = [
  "_dusk",
  "envenenador",
  "monje",
  "espia",
  "_newdemon",
  "diablillo",
  "criador",
  "sepulturero",
  "empatica",
  "adivina",
  "_dawn",
];

/** Guiones disponibles. "tb" es el valor por defecto (partidas guardadas antes de BMR). */
export const SCRIPTS = {
  tb: {
    name: "Trouble Brewing",
    label: "Trouble Brewing + Buchón - Mayordomo",
    subtitle: "Versión del grupo: con Buchón, sin Mayordomo",
    icon: "🍺",
    firstNight: TB_FIRST_NIGHT,
    otherNights: TB_OTHER_NIGHTS,
  },
  bmr: {
    name: "Bad Moon Rising",
    label: "Bad Moon Rising",
    subtitle: "Muertes, protecciones y demonios raros",
    icon: "🌕",
    firstNight: BMR_FIRST_NIGHT,
    otherNights: BMR_OTHER_NIGHTS,
  },
};
export const SCRIPT_IDS = Object.keys(SCRIPTS);
export const DEFAULT_SCRIPT = "tb";

const tag = (roles, script) => Object.fromEntries(Object.entries(roles).map(([id, r]) => [id, { ...r, script }]));

export const ROLES = { ...tag(TB_ROLES, "tb"), ...tag(BMR_ROLES, "bmr") };

export const ROLE_IDS = Object.keys(ROLES);

/** Roles de un guion (por defecto, Trouble Brewing). */
export const scriptRoleIds = (script = DEFAULT_SCRIPT) => ROLE_IDS.filter((id) => ROLES[id].script === (script ?? DEFAULT_SCRIPT));

export const rolesOfTeam = (team, script = DEFAULT_SCRIPT) => scriptRoleIds(script).filter((id) => ROLES[id].team === team);

/** Tabla de distribución de Reglas.pdf. */
const TABLE = {
  5: [3, 0, 1, 1],
  6: [3, 1, 1, 1],
  7: [5, 0, 1, 1],
  8: [5, 1, 1, 1],
  9: [5, 2, 1, 1],
  10: [7, 0, 2, 1],
  11: [7, 1, 2, 1],
  12: [7, 2, 2, 1],
  13: [9, 0, 3, 1],
  14: [9, 1, 3, 1],
  15: [9, 2, 3, 1],
};

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 20;

/** Cantidades esperadas por equipo. Con Barón: +2 forasteros, −2 civiles. */
export function distribution(count, withBaron = false) {
  if (count < MIN_PLAYERS) return null;
  let row = TABLE[Math.min(count, 15)];
  let [civil, forastero, minion, demonio] = row;
  if (count > 15) civil += count - 15; // fuera de tabla: los extra van como civiles
  if (withBaron) {
    civil -= 2;
    forastero += 2;
  }
  return { civil, forastero, minion, demonio };
}

/**
 * Distribuciones válidas para una bolsa según su guion.
 * TB: el Barón suma 2 forasteros. BMR: el Padrino suma o resta 1 forastero (a elección del Moderador).
 */
export function distributionsFor(count, bag = [], script = DEFAULT_SCRIPT) {
  if (count < MIN_PLAYERS) return [];
  if (script !== "bmr") return [distribution(count, bag.includes("baron"))];
  const base = distribution(count);
  if (!bag.includes("godfather")) return [base];
  const options = [];
  if (base.forastero > 0) options.push({ ...base, civil: base.civil + 1, forastero: base.forastero - 1 });
  options.push({ ...base, civil: base.civil - 1, forastero: base.forastero + 1 });
  return options;
}
