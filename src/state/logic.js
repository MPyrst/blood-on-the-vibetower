import { DEFAULT_SCRIPT, ROLES, SCRIPTS, TEAMS, rolesOfTeam } from "../data/roles.js";

export const scriptOf = (state) => state?.script ?? DEFAULT_SCRIPT;
export const teamOf = (p) => (p?.role ? ROLES[p.role].team : null);
/** Alineamiento: el del equipo del rol, salvo que algo lo haya cambiado (p. ej. el Matón). */
export const isGood = (p) => (p?.role ? (p.alignment ? p.alignment === "good" : TEAMS[teamOf(p)].good) : null);
export const isEvil = (p) => (p?.role ? !isGood(p) : false);
export const isDemon = (p) => teamOf(p) === "demonio";
export const demonsOf = (state) => state.players.filter(isDemon);
/** Vivo de verdad: el Zombuul que "murió" por 1ª vez cuenta como muerto pero sigue vivo. */
export const isAliveReally = (p) => !!p && (p.alive || !!p.fakeDead);

/** Causas de muerte (p.death.cause), tal como se muestran. */
const CAUSES = {
  ejecucion: "ejecutado",
  demonio: "asesinado por el Demonio",
  cazador: "abatido por el Cazador",
  virgen: "ejecutado por la Virgen",
  starpass: "se mató a sí mismo (Diablillo)",
  asesino: "asesinado por el Asesino",
  padrino: "asesinado por el Padrino",
  chismoso: "muerto por el Chismoso",
  apostador: "perdió su apuesta (Apostador)",
  hijoLuna: "elegido por el Hijo de la Luna",
  hojalatero: "murió (Hojalatero)",
  abuela: "murió junto a su nieto (Abuela)",
  manual: "marcado como muerto",
};
export const causeLabel = (c) => CAUSES[c] ?? c;

/** Fuentes de borrachera activas del jugador (TB: Borracho; BMR: Marinero, Posadero, Matón, Cortesano, Juglar…). */
export function drunkSources(p, state, depth = 0) {
  if (!p) return [];
  const out = [];
  if (p.role === "borracho") out.push("borracho");
  for (const d of p.drunk ?? []) {
    // El Cortesano: si muere o queda borracho/envenenado, su elegido se despeja mientras tanto.
    if (d.by && state && depth < 3) {
      const by = state.players.find((x) => x.id === d.by);
      if (!by || !by.alive || isImpaired(by, state, depth + 1)) continue;
    }
    out.push(d.source);
  }
  if (state?.minstrel && p.id !== state.minstrel.by) out.push("minstrel");
  return out;
}
export const isDrunk = (p, state) => drunkSources(p, state).length > 0;
/** Borracho o envenenado: la habilidad no funciona y la info puede ser falsa. */
export const isImpaired = (p, state, depth = 0) => !!p && (!!p.poisoned || drunkSources(p, state, depth).length > 0);
export const impairedLabel = (p, state) => {
  const drunk = isDrunk(p, state);
  return drunk && p.poisoned ? "borracho y envenenado" : drunk ? "borracho" : p?.poisoned ? "envenenado" : "sobrio";
};

export const byId = (state, id) => state.players.find((p) => p.id === id);
export const nameOf = (state, id) => byId(state, id)?.name ?? "—";
export const roleName = (id) => (id ? ROLES[id]?.name : "—");
export const alivePlayers = (state) => state.players.filter((p) => p.alive);
export const playersWithRole = (state, roleId) => state.players.filter((p) => p.role === roleId);
export const inPlay = (state, roleId) => state.players.some((p) => p.role === roleId);

/** Jugadores que "creen" tener ese rol: el titular real o el Borracho que cree serlo. */
export const holdersOf = (state, roleId) =>
  state.players.filter((p) => p.role === roleId || (p.role === "borracho" && p.drunkAs === roleId));

/** Rol que el jugador cree tener (el Borracho cree que es su civil). */
export const believedRole = (p) => (p?.role === "borracho" && p.drunkAs ? p.drunkAs : p?.role);

export const votesNeeded = (state) => Math.ceil(alivePlayers(state).length / 2);

/** Pares de jugadores malvados sentados juntos (ronda circular, vivos o muertos). */
export function chefPairs(state) {
  const ps = state.players;
  const n = ps.length;
  if (n < 2) return 0;
  let pairs = 0;
  for (let i = 0; i < n; i++) {
    if (isEvil(ps[i]) && isEvil(ps[(i + 1) % n])) pairs++;
  }
  return pairs;
}

/** Vecinos vivos más cercanos a cada lado. */
export function aliveNeighbors(state, id) {
  const ps = state.players;
  const n = ps.length;
  const i = ps.findIndex((p) => p.id === id);
  if (i < 0) return [];
  const found = [];
  for (let k = 1; k < n; k++) {
    const p = ps[(i - k + n) % n];
    if (p.alive && p.id !== id) {
      found.push(p);
      break;
    }
  }
  for (let k = 1; k < n; k++) {
    const p = ps[(i + k) % n];
    if (p.alive && p.id !== id) {
      if (!found.some((f) => f.id === p.id)) found.push(p);
      break;
    }
  }
  return found;
}

export function empathCount(state, id) {
  return aliveNeighbors(state, id).filter(isEvil).length;
}

/**
 * Falso positivo de la Adivina. En la preparación se elige por rol (state.redHerring), porque todavía
 * no se repartieron los roles; al empezar la partida pasa a ser un jugador (state.redHerringPlayer).
 */
export const isRedHerring = (state, p) =>
  !!p && ((!!state.redHerring && state.redHerring === p.role) || (!!state.redHerringPlayer && state.redHerringPlayer === p.id));

export function fortuneResult(state, ids) {
  return ids.some((id) => {
    const p = byId(state, id);
    return !!p && (p.role === "diablillo" || isRedHerring(state, p));
  });
}

export const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/**
 * Roles buenos del guion que no están en la bolsa ni como falso rol del Borracho.
 * Se usa la bolsa (y no los jugadores) porque los bluffs se eligen antes de repartir los roles.
 */
export function goodRolesNotInPlay(state) {
  const used = new Set([...state.bag, state.drunkToken].filter(Boolean));
  const script = scriptOf(state);
  return [...rolesOfTeam("civil", script), ...rolesOfTeam("forastero", script)].filter((r) => !used.has(r));
}

/** Roles que no sirven como bluff: quien los tiene no sabe que los tiene (Borracho, Lunático). */
export const UNBLUFFABLE = ["borracho", "lunatic"];

/**
 * Sugerencia para Lavandera / Bibliotecario / Investigador.
 * Si quien recibe la info está borracho/envenenado se sugiere info falsa.
 */
export function suggestPingInfo(state, team, receiverId) {
  const receiver = byId(state, receiverId);
  const others = state.players.filter((p) => p.id !== receiverId);
  const impaired = isImpaired(receiver, state);
  const targets = others.filter((p) => teamOf(p) === team);
  if (!impaired) {
    if (!targets.length) return { none: true };
    const t = pick(targets);
    const decoy = pick(others.filter((p) => p.id !== t.id));
    const pair = shuffle([t.id, decoy?.id].filter(Boolean));
    return { p1: pair[0], p2: pair[1], role: t.role };
  }
  // Info falsa: un rol del equipo y 2 jugadores que no lo tienen.
  const role = pick(rolesOfTeam(team, scriptOf(state)));
  const pair = shuffle(others.filter((p) => p.role !== role)).slice(0, 2);
  return { p1: pair[0]?.id, p2: pair[1]?.id, role, fake: true };
}

// ---------------------------------------------------------------------------
// Orden de la noche
// ---------------------------------------------------------------------------

export const diedThisNight = (state, n) =>
  state.players.filter((p) => !p.alive && p.death?.when === "noche" && p.death?.n === n);

/** Quienes murieron (o "murieron", como el Zombuul) durante el día d. */
export const diedOnDay = (state, d) => state.players.filter((p) => p.death?.when === "dia" && p.death?.n === d);

/** Datos que cargó el Moderador en un paso de la noche n. */
export const nightData = (state, n, stepId) => state.nights?.[n]?.data?.[stepId] ?? {};

/** Cuántos jugadores elige el Lunático según el Demonio que cree ser. */
export const LUNATIC_PICKS = { zombuul: 1, pukka: 1, shabaloth: 2, po: 3 };

/**
 * Reglas de BMR para saber si un paso se despierta esta noche.
 * Devuelve { active, skipReason, storyteller } (storyteller = el Moderador actúa sin despertar a nadie).
 */
function bmrStepRules(state, id, holders, n) {
  const alive = holders.filter(isAliveReally);
  const anyAlive = alive.length > 0;
  const dead = { active: false, skipReason: "Muerto: no se despierta" };
  const spent = { active: false, skipReason: "Ya usó su habilidad" };
  switch (id) {
    case "courtier":
    case "professor":
    case "assassin":
      if (!anyAlive) return dead;
      if (alive.every((p) => p.spent)) return spent;
      return { active: true };
    case "zombuul": {
      if (!anyAlive) return dead;
      const died = diedOnDay(state, n - 1);
      if (died.length) return { active: false, skipReason: `Hoy murió alguien (${died.map((p) => p.name).join(", ")}): no se despierta` };
      return { active: true };
    }
    case "lunatic": {
      if (!anyAlive) return dead;
      const believed = alive[0].drunkAs;
      if (n > 1 && believed === "zombuul" && diedOnDay(state, n - 1).length)
        return { active: false, skipReason: "Cree ser el Zombuul y hoy murió alguien: no se despierta" };
      return { active: true };
    }
    case "godfather": {
      if (!anyAlive) return dead;
      if (n === 1) return { active: true };
      const outs = diedOnDay(state, n - 1).filter((p) => teamOf(p) === "forastero");
      if (!outs.length) return { active: false, skipReason: "Hoy no murió ningún Forastero" };
      return { active: true };
    }
    case "gossip":
      if (!anyAlive) return { active: false, skipReason: "El Chismoso está muerto", storyteller: true };
      if (state.gossipTrue !== n - 1) return { active: false, skipReason: "Hoy no hizo una declaración verdadera", storyteller: true };
      return { active: true, storyteller: true };
    case "tinker":
      if (!anyAlive) return { ...dead, storyteller: true };
      return { active: true, storyteller: true };
    case "moonchild": {
      const mc = state.moonchild;
      if (!mc?.target || mc.day == null || mc.day > n - 1)
        return { active: false, skipReason: "No hay elección pendiente del Hijo de la Luna", storyteller: true };
      return { active: true, storyteller: true };
    }
    default:
      return anyAlive ? { active: true } : dead;
  }
}

/**
 * Pasos de la noche n. Cada paso: { id, role, holders, title, active, skipReason, storyteller }.
 * Los roles que no están en juego no aparecen; los que no despiertan se muestran tachados.
 */
export function nightSteps(state, n) {
  const script = SCRIPTS[scriptOf(state)] ?? SCRIPTS[DEFAULT_SCRIPT];
  const order = n === 1 ? script.firstNight : script.otherNights;
  const bmr = scriptOf(state) === "bmr";
  const steps = [];
  const evil = state.players.filter(isEvil);

  for (const id of order) {
    if (id === "_dusk") {
      steps.push({ id, title: "Anochecer", icon: "🌙", active: true });
      continue;
    }
    if (id === "_dawn") {
      steps.push({ id, title: "Amanecer", icon: "🌅", active: true });
      continue;
    }
    if (id === "_minions") {
      const minions = state.players.filter((p) => teamOf(p) === "minion");
      if (!minions.length) continue;
      steps.push({
        id,
        title: "Reconocimiento del Mal",
        icon: "😈👥",
        holders: minions.map((p) => p.id),
        active: true,
      });
      continue;
    }
    if (id === "_demon") {
      const demons = demonsOf(state);
      if (!demons.length) continue;
      steps.push({
        id,
        title: "Info del Demonio",
        icon: "😈",
        holders: demons.map((p) => p.id),
        active: true,
      });
      continue;
    }
    if (id === "_minion_bluffs") {
      const minions = state.players.filter((p) => teamOf(p) === "minion");
      if (!minions.length || !inPlay(state, "buchon")) continue;

      steps.push({
        id,
        title: "Info de los Minions",
        icon: "👥",
        holders: minions.map((p) => p.id),
        active: true,
      });
      continue;
    }
    if (id === "_newdemon") {
      if (!state.pendingNewDemon) continue;
      steps.push({
        id,
        title: "Nuevo Demonio",
        icon: "💋",
        holders: [state.pendingNewDemon],
        active: true,
      });
      continue;
    }

    // Pasos de rol
    const holders = holdersOf(state, id);
    if (!holders.length) continue;
    const role = ROLES[id];
    let active = holders.some((p) => p.alive);
    let skipReason = active ? null : "Muerto: no se despierta";
    let storyteller = false;

    if (bmr) {
      ({ active, skipReason = null, storyteller = false } = bmrStepRules(state, id, holders, n));
    }

    if (id === "criador") {
      const died = holders.some((p) => !p.alive && p.death?.when === "noche" && p.death?.n === n);
      active = died;
      skipReason = died ? null : "Solo se despierta si murió esta noche.";
    }
    if (id === "sepulturero" && active) {
      const ex = state.lastExecution;
      if (!ex || ex.day !== n - 1) {
        active = false;
        skipReason = "Hoy no hubo ejecución.";
      }
    }
    if (id === "diablillo" && evil.length === 0) active = false;

    steps.push({
      id,
      role: id,
      title: role.name,
      icon: role.icon,
      holders: holders.map((p) => p.id),
      active,
      skipReason,
      storyteller,
    });
  }
  return steps;
}

/** Condiciones de victoria derivadas del estado (además de las que disparan alertas). */
export function winCheck(state) {
  if (state.phase !== "game") return null;
  if (state.winner) return state.winner;
  const demons = demonsOf(state);
  // Con la Mente Maestra activa, la muerte del Demonio no termina la partida hasta el día extra.
  if (demons.length && demons.every((p) => !isAliveReally(p)) && !state.mastermind) {
    return { team: "bien", reason: "El Demonio está muerto." };
  }
  const alive = state.players.filter(isAliveReally);
  if (alive.length <= 2 && alive.some(isDemon)) {
    return { team: "mal", reason: "Quedan solo 2 jugadores vivos y uno es el Demonio." };
  }
  return null;
}

export const phaseLabel = (state) =>
  state.phase === "end" ? "Fin de la partida" : state.phase !== "game" ? "Preparación" : state.isNight ? `Noche ${state.night}` : `Día ${state.day}`;
