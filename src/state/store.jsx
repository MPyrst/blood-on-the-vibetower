import { createContext, useContext, useEffect, useReducer, useRef } from "react";
import { DEFAULT_SCRIPT, ROLES, SCRIPT_IDS } from "../data/roles.js";
import {
  byId,
  demonsOf,
  holdersOf,
  isAliveReally,
  isDemon,
  isGood,
  isImpaired,
  nightSteps,
  teamOf,
  alivePlayers,
  causeLabel,
  shuffle,
} from "./logic.js";
import { deathCheck, exorcistBlocks } from "./bmr.js";

// ---------------------------------------------------------------------------
// Estado inicial
// ---------------------------------------------------------------------------

const STORAGE_KEY = "botc-moderador:v1";
const SETTINGS_KEY = "botc-moderador:settings:v1";
const SCHEMA = 1;
const DEFAULT_TIMER_MINUTES = 5;

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const newPlayer = (name, id = uid()) => ({
  id,
  name,
  role: null,
  drunkAs: null,
  formerRole: null,
  alive: true,
  poisoned: false,
  notes: "",
  death: null,
  // BMR
  alignment: null, // "good" | "evil" si cambió (Matón)
  drunk: [], // [{ source, until, by }] until = noche en cuyo atardecer se termina
  spent: false, // ya usó su habilidad (Bufón, Cortesano, Profesor, Asesino, Zombuul)
  fakeDead: false, // Zombuul: cuenta como muerto pero está vivo
  // Métricas: rol con el que empezó la partida (puede cambiar: Diablillo, Mujer Escarlata…)
  startRole: null,
  startDrunkAs: null,
  pastDeaths: [], // muertes anteriores a una resurrección (Profesor, Shabaloth) o la «muerte» del Zombuul
});

export function initialState(timerMinutes = DEFAULT_TIMER_MINUTES) {
  return {
    script: DEFAULT_SCRIPT, // "tb" | "bmr"
    phase: "seats", // seats → roles → game → end
    setupStep: "bag", // bag → extras → assign
    players: [],
    bag: [],
    drunkToken: null,
    assignIndex: 0,
    redHerring: null, // preparación: rol elegido como falso positivo de la Adivina
    redHerringPlayer: null, // partida: jugador que es el falso positivo
    demonBluffs: [],
    minionBluffs: [],
    isNight: true,
    night: 0,
    day: 0,
    nights: {},
    lastExecution: null,
    pendingNewDemon: null,
    poisonTarget: null,
    poisonerId: null,
    virginUsed: false,
    slayerUsed: false,
    winner: null,
    // BMR
    grandchildRole: null, // preparación: rol del nieto de la Abuela
    grandchild: null, // partida: jugador que es el nieto
    pukkaTarget: null,
    poCharged: false,
    minstrel: null, // { until, by }
    gossipTrue: null, // día en que el Chismoso dijo algo verdadero
    moonchild: null, // { id, target, good, day }
    mastermind: null, // { day } día en que se ejecutó al Demonio
    alerts: [],
    log: [],
    timer: { minutes: timerMinutes, endsAt: null, remaining: timerMinutes * 60000, firedAt: null },
    // Métricas de la partida (se exportan a CSV al terminar)
    moderator: "", // quién modera (pasa a la partida siguiente)
    location: "", // dónde se juega (pasa a la partida siguiente)
    gameId: null,
    startedAt: null, // ms
    endedAt: null, // ms
    phaseLog: [], // [{ night, n, at }]: cuándo empezó cada noche y cada día
    executions: [], // [{ day, id, effect, at }]
    roleChanges: [], // [{ id, from, to, night, n, at, cause }]
    result: null, // { team: "bien" | "mal", reason } al terminar la partida
  };
}

// ---------------------------------------------------------------------------
// Helpers que mutan un borrador (el reducer clona el estado antes)
// ---------------------------------------------------------------------------

const stamp = (s) => (s.phase === "end" ? "Fin" : s.phase !== "game" ? "Prep" : s.isNight ? `N${s.night}` : `D${s.day}`);

/** Métricas: marca el comienzo de una noche o un día. */
const markPhase = (s) => s.phaseLog.push({ night: s.isNight, n: s.isNight ? s.night : s.day, at: Date.now() });

/**
 * Entrada del Historial. kind (para las métricas): fase, muerte, salvado, revive, veneno, borrachera,
 * cambio_rol, habilidad, ejecucion, correccion, fin u otro.
 */
function log(s, text, kind = "otro") {
  s.log.push({ id: uid(), at: stamp(s), t: Date.now(), kind, text });
  if (s.log.length > 400) s.log.splice(0, s.log.length - 400);
}

function alert(s, tone, title, text, actions) {
  s.alerts.push({ id: uid(), tone, title, text, actions });
}

const deathStamp = (s, cause, extra = {}) => ({ when: s.isNight ? "noche" : "dia", n: s.isNight ? s.night : s.day, cause, at: Date.now(), ...extra });

/** Métricas: cambio de rol durante la partida (pase del Diablillo, Mujer Escarlata, cambio manual). */
function changeRole(s, p, to, cause) {
  const from = p.role;
  p.role = to;
  if (s.phase !== "game" || from === to) return;
  s.roleChanges ??= [];
  const last = s.roleChanges.findLast((c) => c.id === p.id);
  // Corregir a mano el último cambio (volver al rol anterior) lo borra en vez de sumar otro.
  if (cause === "manual" && last && last.to === from && last.from === to) {
    s.roleChanges.splice(s.roleChanges.lastIndexOf(last), 1);
    return;
  }
  s.roleChanges.push({ id: p.id, from, to, night: s.isNight, n: s.isNight ? s.night : s.day, at: Date.now(), cause });
}

/** Métricas: una muerte que deja de ser la actual (resucitó o el Zombuul muere de verdad) queda registrada aparte. */
function archiveDeath(p, revived) {
  if (!p.death) return;
  p.pastDeaths = [...(p.pastDeaths ?? []), { ...p.death, revived: revived ?? null }];
}

function kill(s, id, cause = "manual") {
  const p = byId(s, id);
  if (!p || !isAliveReally(p)) return;
  const aliveBefore = alivePlayers(s).length;
  const wasFake = p.fakeDead;
  if (wasFake) archiveDeath(p);
  p.alive = false;
  p.fakeDead = false;
  p.death = deathStamp(s, cause, { role: p.role });
  log(s, `💀 ${p.name} (${ROLES[p.role]?.name ?? "sin rol"}) — ${causeLabel(cause)}${wasFake ? " (esta vez muere de verdad)" : ""}`, "muerte");

  if (cause === "ejecucion" || cause === "virgen") s.lastExecution = { id, day: s.day };
  // Las ejecuciones normales se registran en EXECUTE (también las que no matan); la de la Virgen, acá.
  if (cause === "virgen") s.executions.push({ day: s.day, id, effect: "kill", at: Date.now() });

  clearRoleEffects(s, p);

  if (p.role === "diablillo" && cause !== "starpass") {
    const sw = s.players.find((x) => x.alive && x.role === "mujer");
    if (sw && aliveBefore >= 5) {
      if (sw.poisoned) {
        alert(s, "warning", "Mujer Escarlata envenenada", `${sw.name} está envenenada: NO se convierte en Demonio.`);
      } else {
        sw.formerRole = "mujer";
        changeRole(s, sw, "diablillo", "mujer");
        if (!s.isNight) s.pendingNewDemon = sw.id;
        log(s, `💋 ${sw.name} (Mujer Escarlata) es el nuevo Diablillo.`, "cambio_rol");
        alert(
          s,
          "info",
          "La Mujer Escarlata es el nuevo Demonio",
          `${sw.name} se convierte en Diablillo y la partida continúa. ` +
            (s.isNight ? "Despertala ahora y mostrale que es el Diablillo." : "Se le avisará esta noche."),
        );
      }
    }
  }

  if (p.role === "santo" && (cause === "ejecucion" || cause === "virgen")) {
    if (isImpaired(p, s)) {
      alert(s, "warning", "Santo ejecutado… pero envenenado", `${p.name} estaba envenenado: no pasa nada.`);
    } else {
      s.winner = { team: "mal", reason: `El Santo (${p.name}) fue ejecutado.` };
      alert(s, "danger", "¡Gana el Mal!", `El Santo (${p.name}) fue ejecutado.`);
    }
  }

  afterDeathBmr(s, p, cause);
}

/** Efectos de BMR que se disparan cuando alguien muere. */
function afterDeathBmr(s, p, cause) {
  // Abuela: si el Demonio mata a su nieto, ella también muere.
  if (cause === "demonio" && s.grandchild === p.id) {
    for (const gm of holdersOf(s, "grandmother").filter((x) => x.alive)) {
      if (isImpaired(gm, s)) {
        alert(s, "info", "Abuela borracha/envenenada", `El Demonio mató al nieto, pero ${gm.name} está borracha/envenenada: no muere.`);
        continue;
      }
      const check = deathCheck(s, gm.id, "abuela");
      if (check.effect === "none" || check.verdict === "survives") {
        if (check.effect !== "none") applyDeath(s, gm.id, "abuela", check.effect);
        alert(s, "info", "La Abuela no muere", `El Demonio mató al nieto de ${gm.name}. ${check.reason}`);
      } else {
        applyDeath(s, gm.id, "abuela", check.effect);
        alert(s, "warning", "Murió la Abuela", `El Demonio mató a su nieto (${p.name}): ${gm.name} también muere.`);
      }
    }
  }

  // Juglar: un Minion muere ejecutado → todos los demás borrachos hasta el atardecer de mañana.
  if (cause === "ejecucion" && teamOf(p) === "minion") {
    const minstrel = holdersOf(s, "minstrel").find((x) => x.alive && x.id !== p.id);
    if (minstrel && !isImpaired(minstrel, s)) {
      s.minstrel = { until: s.day + 2, by: minstrel.id, day: s.day };
      log(s, `🪕 Juglar: ejecutaron a un Minion. Todos menos ${minstrel.name} quedan borrachos hasta el atardecer de mañana.`, "borrachera");
      alert(s, "warning", "🪕 ¡Todos borrachos! (Juglar)", `Ejecutaron a un Minion (${p.name}). Todos los jugadores, menos el Juglar, quedan borrachos hasta el atardecer de mañana (Noche ${s.day + 1} incluida).`);
    } else if (minstrel) {
      alert(s, "info", "Juglar borracho/envenenado", `Ejecutaron a un Minion, pero ${minstrel.name} está borracho/envenenado: no pasa nada.`);
    }
  }

  // Mente Maestra: el Demonio muere ejecutado → se juega 1 día más.
  if (cause === "ejecucion" && isDemon(p) && !s.mastermind && !s.winner) {
    const otherDemonAlive = s.players.some((x) => x.id !== p.id && isDemon(x) && isAliveReally(x));
    const mm = holdersOf(s, "mastermind").find((x) => x.alive);
    if (!otherDemonAlive && mm) {
      if (isImpaired(mm, s)) {
        alert(s, "info", "Mente Maestra borracha/envenenada", `${mm.name} está borracha/envenenada: la partida termina normalmente.`);
      } else {
        s.mastermind = { day: s.day };
        log(s, `🧠 Mente Maestra: el Demonio fue ejecutado. Se juega 1 día más.`, "habilidad");
        alert(
          s,
          "danger",
          "🧠 ¡La Mente Maestra sigue en juego!",
          `No anuncies que terminó la partida: anunciá solo la muerte de ${p.name}. Se juega una noche y un día más. Si mañana ejecutan a alguien, su equipo pierde. Si no hay ejecución, gana el Bien.`,
        );
      }
    }
  }

  // Hijo de la Luna: al enterarse de su muerte elige públicamente a un jugador vivo.
  if (p.role === "moonchild") {
    s.moonchild = { id: p.id, target: null, good: null, day: null };
    alert(
      s,
      "info",
      "🌙 Murió el Hijo de la Luna",
      `Cuando ${p.name} se entere de que murió (${s.isNight ? "al amanecer" : "ahora"}), debe elegir públicamente a un jugador vivo. Registralo en el panel del día.`,
    );
  }
}

/** Aplica el resultado de un intento de muerte (ver deathCheck). */
function applyDeath(s, id, cause, effect) {
  const p = byId(s, id);
  if (!p) return;
  if (effect === "kill") return kill(s, id, cause);
  if (effect === "fool") {
    p.spent = true;
    log(s, `🃏 ${p.name} (Bufón) no muere: pierde su habilidad.`, "salvado");
  } else if (effect === "zombuul") {
    p.alive = false;
    p.fakeDead = true;
    p.spent = true;
    p.death = deathStamp(s, cause, { fake: true, role: p.role });
    log(s, `🧟 ${p.name} (Zombuul) "muere": sigue vivo pero cuenta como muerto.`, "muerte");
  } else {
    log(s, `🛡️ ${p.name} sobrevive (${causeLabel(cause)}).`, "salvado");
  }
}

/**
 * Vuelve a la vida. real: resucitó por una habilidad (Profesor, Shabaloth) y la muerte cuenta en las métricas;
 * si no, es una corrección del Moderador y la muerte se borra.
 */
function revive(s, id, text, { real = false } = {}) {
  const p = byId(s, id);
  if (!p) return;
  if (real) archiveDeath(p, { night: s.isNight, n: s.isNight ? s.night : s.day, at: Date.now() });
  p.alive = true;
  p.fakeDead = false;
  p.death = null;
  p.spent = false; // recupera su habilidad, incluso las de 1 vez por partida
  if (text) log(s, text, real ? "revive" : "correccion");
}

function addDrunk(s, id, source, until, by = null) {
  const p = byId(s, id);
  if (!p) return;
  p.drunk = (p.drunk ?? []).filter((d) => d.source !== source);
  p.drunk.push({ source, until, by });
}
function removeDrunk(s, id, source) {
  const p = byId(s, id);
  if (p) p.drunk = (p.drunk ?? []).filter((d) => d.source !== source);
}

function nightDataDraft(s, stepId) {
  s.nights[s.night] ??= { step: 0, data: {} };
  noteStep(s, stepId);
  return (s.nights[s.night].data[stepId] ??= {});
}

/** Claves de los datos de la noche que guardan a un jugador elegido (ver slotsFor en NightAssistant). */
const PICK_KEY = /^(target|p\d|m\d|c\d)$/;

/**
 * Métricas: guarda aparte (night.meta) quién actuó en el paso y qué rol tenía cada jugador elegido
 * en el momento de elegirlo, porque los roles pueden cambiar después (pase del Diablillo…).
 */
function noteStep(s, stepId, patch = {}) {
  if (!stepId || stepId.startsWith("_")) return;
  const night = (s.nights[s.night] ??= { step: 0, data: {} });
  const meta = ((night.meta ??= {})[stepId] ??= {});
  const now = Date.now();
  if (!meta.by) {
    const step = nightSteps(s, s.night).find((st) => st.id === stepId);
    const holders = (step?.holders ?? []).map((id) => byId(s, id)).filter(Boolean);
    const actors = holders.filter(isAliveReally);
    meta.at = now;
    // El Criador de Cuervos o el Hijo de la Luna actúan muertos.
    meta.by = (actors.length ? actors : holders).map((p) => ({ id: p.id, role: p.role }));
  }
  for (const [k, v] of Object.entries(patch)) {
    const t = PICK_KEY.test(k) ? byId(s, v) : null;
    if (t) (meta.picks ??= {})[k] = { id: t.id, role: t.role, alive: isAliveReally(t), at: now };
  }
}

/** Rol que cree tener quien saca la ficha (Borracho → civil; Lunático → el Demonio de la bolsa). */
function believedToken(s, roleId) {
  if (roleId === "borracho") return s.drunkToken;
  if (roleId === "lunatic") return s.bag.find((r) => ROLES[r]?.team === "demonio") ?? demonsOf(s)[0]?.role ?? null;
  return null;
}

/** Efectos que duran mientras el rol actúa y se terminan si muere o deja de tener ese rol. */
function clearRoleEffects(s, p) {
  if (!p) return;

  const clearEffects = {
    envenenador: () => {
      // Solo el Envenenador que envenenó (en partidas guardadas antes de poisonerId no se sabe quién fue).
      if (!s.poisonTarget || (s.poisonerId && s.poisonerId !== p.id)) return;

      const t = byId(s, s.poisonTarget);
      if (t) t.poisoned = false;

      s.poisonTarget = null;
      s.poisonerId = null;
      log(s, "🧪 El Envenenador dejó de tener su efecto: se termina el veneno.", "veneno");
    },

    monje: () => {
      // Su protección dura la noche en curso; de día ya no hay nada que terminar.
      const monkData = s.isNight ? s.nights?.[s.night]?.data?.monje : null;
      if (!monkData?.target) return;

      monkData.target = null;
      log(s, "✝️ El Monje dejó de tener su efecto: se termina la protección.", "habilidad");
    },

    pukka: () => {
      if (!s.pukkaTarget) return;

      const t = byId(s, s.pukkaTarget);
      if (t) t.poisoned = false;

      s.pukkaTarget = null;
      log(s, "🐍 El Pukka dejó de tener su efecto: se termina su veneno.", "veneno");
    },
  };

  clearEffects[p.role]?.();
}

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------

function reducer(state, action) {
  if (action.type === "HYDRATE") return action.state;
  const s = structuredClone(state);

  switch (action.type) {
    // ----- Ronda -----
    case "ADD_PLAYERS": {
      for (const name of action.names) {
        const n = name.trim();
        if (n) s.players.push(newPlayer(n));
      }
      return s;
    }
    case "REMOVE_PLAYER":
      s.players = s.players.filter((p) => p.id !== action.id);
      return s;
    case "RENAME": {
      const p = byId(s, action.id);
      if (p) p.name = action.name;
      return s;
    }
    case "MOVE_PLAYER": {
      const from = s.players.findIndex((p) => p.id === action.fromId);
      const to = s.players.findIndex((p) => p.id === action.toId);
      if (from < 0 || to < 0 || from === to) return state;
      if (action.mode === "insert") {
        const [p] = s.players.splice(from, 1);
        s.players.splice(to, 0, p);
      } else {
        [s.players[from], s.players[to]] = [s.players[to], s.players[from]];
      }
      return s;
    }
    case "ROTATE_SEATS": {
      if (s.players.length) s.players.unshift(s.players.pop());
      return s;
    }

    // ----- Setup genérico -----
    case "SET":
      s[action.key] = action.value;
      return s;

    case "SET_SCRIPT": {
      if (!["seats", "roles"].includes(s.phase) || s.script === action.script) return state;
      s.script = action.script;
      s.bag = [];
      s.drunkToken = null;
      s.redHerring = null;
      s.redHerringPlayer = null;
      s.grandchildRole = null;
      s.grandchild = null;
      s.demonBluffs = [];
      s.minionBluffs = [];
      s.assignIndex = 0;
      s.setupStep = "bag";
      for (const p of s.players) {
        p.role = null;
        p.drunkAs = null;
      }
      return s;
    }

    case "BAG_TOGGLE": {
      const i = s.bag.indexOf(action.roleId);
      if (i >= 0) {
        s.bag.splice(i, 1);
        if (action.roleId === "borracho") s.drunkToken = null;
      } else s.bag.push(action.roleId);
      return s;
    }

    case "ASSIGN": {
      for (const p of s.players) {
        if (p.role === action.roleId) {
          p.role = null;
          p.drunkAs = null;
        }
      }
      const p = byId(s, action.playerId);
      p.role = action.roleId;
      p.drunkAs = believedToken(s, action.roleId);
      const idx = s.players.findIndex((x) => x.id === action.playerId);
      const n = s.players.length;
      let next = idx;
      for (let k = 1; k <= n; k++) {
        const j = (idx + k) % n;
        if (!s.players[j].role) {
          next = j;
          break;
        }
      }
      s.assignIndex = next;
      return s;
    }
    case "UNASSIGN": {
      const p = byId(s, action.playerId);
      if (p) {
        p.role = null;
        p.drunkAs = null;
      }
      return s;
    }
    case "AUTO_ASSIGN": {
      const used = new Set(s.players.map((p) => p.role).filter(Boolean));
      const left = shuffle(s.bag.filter((r) => !used.has(r)));
      for (const p of s.players) {
        if (!p.role && left.length) {
          p.role = left.pop();
          p.drunkAs = believedToken(s, p.role);
        }
      }
      return s;
    }

    case "START_GAME": {
      s.phase = "game";
      s.isNight = true;
      s.night = 1;
      s.day = 0;
      s.nights = { 1: { step: 0, data: {} } };
      s.log = [];
      // En la preparación se eligen por rol (los roles todavía no estaban repartidos); en la partida, por jugador.
      const holderOf = (roleId) => s.players.find((p) => p.role === roleId)?.id ?? null;
      if (s.redHerring) s.redHerringPlayer = holderOf(s.redHerring);
      if (s.grandchildRole) s.grandchild = holderOf(s.grandchildRole);
      s.redHerring = null;
      s.grandchildRole = null;
      s.gameId = uid();
      s.startedAt = Date.now();
      s.endedAt = null;
      s.result = null;
      s.executions = [];
      s.roleChanges = [];
      s.phaseLog = [];
      markPhase(s);
      for (const p of s.players) {
        p.startRole = p.role;
        p.startDrunkAs = p.drunkAs;
        p.pastDeaths = [];
      }
      log(s, `🎲 Comienza la partida con ${s.players.length} jugadores.`, "fase");
      return s;
    }

    // ----- Noche -----
    case "NIGHT_GOTO": {
      s.nights[s.night] ??= { step: 0, data: {} };
      const night = s.nights[s.night];
      const steps = nightSteps(state, s.night);
      // El paso actual se busca por id: la lista de pasos puede cambiar durante la noche (p. ej. si el Diablillo se mata).
      const saved = night.stepId ? steps.findIndex((st) => st.id === night.stepId) : -1;
      const from = saved >= 0 ? saved : night.step;
      // Para la Mucama: al avanzar, se registra quién se despertó por su propia habilidad.
      for (let i = from; i < Math.min(action.step, steps.length); i++) {
        const st = steps[i];
        if (!st?.active || !st.role || st.storyteller) continue;
        if (isDemon({ role: st.role }) && exorcistBlocks(state, s.night)) continue; // lo despertó el Exorcista
        night.woke ??= {};
        night.woke[st.id] = st.holders.filter((id) => {
          const p = byId(state, id);
          return p && (isAliveReally(p) || (p.death?.when === "noche" && p.death?.n === s.night));
        });
      }
      night.step = action.step;
      night.stepId = action.stepId ?? steps[action.step]?.id ?? null;
      return s;
    }
    case "NIGHT_DATA": {
      s.nights[s.night] ??= { step: 0, data: {} };
      const d = s.nights[s.night].data;
      d[action.stepId] = { ...(d[action.stepId] ?? {}), ...action.patch };
      noteStep(s, action.stepId, action.patch);
      return s;
    }
    case "POISON": {
      if (s.poisonTarget && s.poisonTarget !== action.targetId) {
        const prev = byId(s, s.poisonTarget);
        if (prev) prev.poisoned = false;
      }
      const poisoner = s.players.find((p) => p.alive && p.role === "envenenador");
      s.poisonTarget = action.targetId ?? null;
      s.poisonerId = poisoner?.id ?? null;
      const t = byId(s, action.targetId);
      if (t) {
        t.poisoned = true;
        log(s, `🧪 ${t.name} fue envenenado.`, "veneno");
      }
      return s;
    }
    case "KILL":
      kill(s, action.id, action.cause);
      return s;

    // ----- BMR: muertes con protecciones -----
    case "RESOLVE_DEATH": {
      const { id, cause, effect, stepId, key, text, after = {} } = action;
      applyDeath(s, id, cause, effect);
      if (after.spend) {
        const sp = byId(s, after.spend);
        if (sp) sp.spent = true;
      }
      if (after.unpoison) {
        const up = byId(s, after.unpoison);
        if (up && s.pukkaTarget !== up.id) up.poisoned = false;
        if (after.clearPukka && s.pukkaTarget === after.unpoison) {
          if (up) up.poisoned = false;
          s.pukkaTarget = null;
        }
      }
      if (after.clearMoonchild) s.moonchild = null;
      if (stepId) nightDataDraft(s, stepId)[`res_${key}`] = { id, effect, text: text ?? null };
      return s;
    }
    case "UNDO_DEATH": {
      const { id, effect, stepId, key } = action;
      const p = byId(s, id);
      if (p && effect === "kill" && !p.alive) revive(s, id, `↩️ Se deshizo la muerte de ${p.name}.`);
      if (p && effect === "fool") p.spent = false;
      if (p && effect === "zombuul" && p.fakeDead) {
        p.alive = true;
        p.fakeDead = false;
        p.spent = false;
        p.death = null;
      }
      if (stepId) delete nightDataDraft(s, stepId)[`res_${key}`];
      return s;
    }
    case "REVIVE": {
      const p = byId(s, action.id);
      if (p) revive(s, p.id, action.text ?? `✨ ${p.name} vuelve a la vida.`, { real: true });
      return s;
    }
    case "SPEND": {
      const p = byId(s, action.id);
      if (p) p.spent = action.value ?? true;
      return s;
    }
    case "DRUNK_ADD":
      addDrunk(s, action.id, action.source, action.until ?? null, action.by ?? null);
      return s;
    case "DRUNK_REMOVE":
      removeDrunk(s, action.id, action.source);
      return s;
    case "TOGGLE_DRUNK": {
      const p = byId(s, action.id);
      if (!p) return state;
      if ((p.drunk ?? []).some((d) => d.source === "manual")) removeDrunk(s, p.id, "manual");
      else addDrunk(s, p.id, "manual", null);
      return s;
    }
    case "SET_ALIGNMENT": {
      const p = byId(s, action.id);
      if (p) p.alignment = action.alignment;
      return s;
    }
    case "GOON_CHOSEN": {
      // Solo cuenta el 1er jugador que elige al Matón cada noche.
      s.nights[s.night] ??= { step: 0, data: {} };
      const night = s.nights[s.night];
      const goon = byId(s, action.goonId);
      if (night.goon || !goon) return state;
      night.goon = { stepId: action.stepId, by: action.chooserIds };
      const choosers = action.chooserIds.map((cid) => byId(s, cid)).filter(Boolean);
      for (const c of choosers) addDrunk(s, c.id, "goon", s.night + 1);
      const chooser = choosers[0];
      if (!chooser) return s;
      const before = isGood(goon);
      goon.alignment = isGood(chooser) ? "good" : "evil";
      const after = isGood(goon);
      log(s, `🥊 ${chooser.name} eligió al Matón (${goon.name}): queda borracho hasta el atardecer. El Matón es ${after ? "Bueno" : "Malvado"}.`, "borrachera");
      alert(
        s,
        "warning",
        "🥊 Eligieron al Matón",
        `${choosers.map((c) => c.name).join(", ")} ${choosers.length > 1 ? "quedan borrachos" : "queda borracho"} hasta el atardecer: su habilidad de esta noche no funciona.` +
          (before !== after ? ` El Matón (${goon.name}) cambia de alineamiento: despertalo y mostrale pulgar ${after ? "arriba (Bueno)" : "abajo (Malvado)"}.` : " El Matón no cambia de alineamiento."),
      );
      return s;
    }
    case "PUKKA_POISON": {
      const d = nightDataDraft(s, "pukka");
      if (!("prev" in d)) d.prev = s.pukkaTarget ?? null;
      const current = byId(s, s.pukkaTarget);
      if (current && current.id !== d.prev && current.id !== action.targetId) current.poisoned = false; // corrigió la elección
      const t = byId(s, action.targetId);
      if (t) {
        t.poisoned = true;
        s.pukkaTarget = t.id;
        log(s, `🐍 El Pukka envenena a ${t.name}.`, "veneno");
      }
      return s;
    }
    case "PO_ACT": {
      const d = nightDataDraft(s, "po");
      if (!("wasCharged" in d)) d.wasCharged = !!s.poCharged;
      d.mode = action.mode;
      s.poCharged = action.mode === "none";
      if (action.mode === "none") log(s, "🔥 El Po no elige a nadie: la próxima vez elige a 3.", "habilidad");
      return s;
    }
    case "COURTIER_USE": {
      const c = byId(s, action.courtierId);
      if (!c) return state;
      c.spent = true;
      const d = nightDataDraft(s, "courtier");
      d.role = action.roleId;
      d.used = true;
      const sober = !isImpaired(c, s);
      const targets = s.players.filter((p) => p.role === action.roleId);
      if (sober && targets.length) {
        addDrunk(s, targets[0].id, "courtier", s.night + 3, c.id);
        log(s, `🎭 Cortesano: ${targets[0].name} (${ROLES[action.roleId].name}) queda borracho 3 noches y 3 días.`, "borrachera");
      } else {
        log(s, `🎭 Cortesano eligió ${ROLES[action.roleId]?.name ?? "—"}: ${sober ? "no está en juego" : "estaba borracho/envenenado"}, no pasa nada.`, "habilidad");
      }
      return s;
    }
    case "PROFESSOR_USE": {
      const prof = byId(s, action.professorId);
      const t = byId(s, action.targetId);
      if (!prof || !t) return state;
      prof.spent = true;
      const d = nightDataDraft(s, "professor");
      d.used = true;
      d.target = t.id;
      if (!isImpaired(prof, s) && teamOf(t) === "civil" && !isAliveReally(t)) {
        revive(s, t.id, `🎓 El Profesor revive a ${t.name} (${ROLES[t.role].name}).`, { real: true });
        d.revived = t.id;
      } else {
        log(s, `🎓 El Profesor eligió a ${t.name}: no revive.`, "habilidad");
      }
      return s;
    }
    case "MOONCHILD_CHOOSE": {
      const t = byId(s, action.targetId);
      if (!s.moonchild || !t) return state;
      s.moonchild.target = t.id;
      s.moonchild.good = !!isGood(t);
      s.moonchild.day = s.day;
      log(s, `🌙 El Hijo de la Luna eligió a ${t.name}.`, "habilidad");
      return s;
    }
    case "GOSSIP_TRUE":
      s.gossipTrue = action.value ? s.day : null;
      if (action.value) log(s, "💬 El Chismoso hizo una declaración verdadera: esta noche muere alguien.", "habilidad");
      return s;
    case "STARPASS": {
      kill(s, action.impId, "starpass");
      const np = byId(s, action.newId);
      if (np) {
        clearRoleEffects(s, np);
        np.formerRole = np.role;
        changeRole(s, np, "diablillo", "starpass");
        log(s, `😈 ${np.name} (${ROLES[np.formerRole]?.name}) es el nuevo Diablillo.`, "cambio_rol");
      }
      return s;
    }
    case "START_DAY": {
      s.isNight = false;
      s.day = s.night;
      s.pendingNewDemon = null;
      s.timer = { ...s.timer, endsAt: null, remaining: s.timer.minutes * 60000, firedAt: null };
      markPhase(s);
      log(s, `☀️ Amanece: Día ${s.day}.`, "fase");
      return s;
    }
    case "START_NIGHT": {
      const alive = alivePlayers(s);
      const mayor = alive.find((p) => p.role === "alcalde");
      const executedToday = s.lastExecution?.day === s.day;
      if (!s.winner && s.mastermind && s.day >= s.mastermind.day + 1 && !executedToday) {
        s.winner = { team: "bien", reason: "Nadie fue ejecutado en el día extra de la Mente Maestra." };
        alert(s, "success", "¡Gana el Bien! (Mente Maestra)", s.winner.reason);
        log(s, `🏁 Gana el Bien: ${s.winner.reason}`, "fin");
        return s;
      }
      if (!s.winner && alive.length === 3 && mayor && !executedToday) {
        if (isImpaired(mayor, s)) {
          alert(s, "warning", "Alcalde envenenado", "Quedan 3 vivos sin ejecución, pero el Alcalde está envenenado/borracho: no gana.");
        } else {
          s.winner = { team: "bien", reason: `Quedaron 3 vivos sin ejecución y el Alcalde (${mayor.name}) sigue vivo.` };
          alert(s, "success", "¡Gana el Bien! (Alcalde)", s.winner.reason);
          return s;
        }
      }
      s.isNight = true;
      s.night = s.day + 1;
      s.nights[s.night] ??= { step: 0, data: {} };
      s.timer = { ...s.timer, endsAt: null, remaining: s.timer.minutes * 60000, firedAt: null };
      markPhase(s);
      log(s, `🌙 Cae la noche ${s.night}.`, "fase");
      // Al atardecer se termina la borrachera "hasta el atardecer" (Marinero, Posadero, Matón, Cortesano, Juglar).
      for (const p of s.players) {
        const before = (p.drunk ?? []).length;
        p.drunk = (p.drunk ?? []).filter((d) => d.until == null || d.until > s.night);
        if (p.drunk.length < before) log(s, `🍺 ${p.name} vuelve a estar sobrio.`, "borrachera");
      }
      if (s.minstrel && s.minstrel.until <= s.night) {
        s.minstrel = null;
        log(s, "🪕 Termina la borrachera del Juglar.", "borrachera");
      }
      return s;
    }
    case "RESUME_NIGHT": {
      s.isNight = true;
      // Volver a la noche deshace el amanecer: ese día no cuenta como fase aparte.
      const last = s.phaseLog.at(-1);
      if (last && !last.night && last.n === s.day) s.phaseLog.pop();
      return s;
    }

    // ----- Día: ejecución (nominaciones y votos se hacen fuera de la app) -----
    case "EXECUTE": {
      const p = byId(s, action.id);
      if (!p) return state;
      const effect = action.effect ?? "kill";
      // Día extra de la Mente Maestra: el equipo del ejecutado pierde (muera o no).
      if (s.mastermind && s.day >= s.mastermind.day + 1 && !s.winner) {
        const good = isGood(p);
        s.winner = { team: good ? "mal" : "bien", reason: `Mente Maestra: ejecutaron a ${p.name} (${good ? "bueno" : "malvado"}) en el día extra.` };
        alert(s, good ? "danger" : "success", good ? "¡Gana el Mal! (Mente Maestra)" : "¡Gana el Bien! (Mente Maestra)", s.winner.reason);
      }
      const wasAlive = isAliveReally(p);
      if (wasAlive) applyDeath(s, p.id, "ejecucion", effect);
      else log(s, `⚖️ ${p.name} (ya muerto) fue ejecutado.`, "ejecucion");
      s.lastExecution = { id: p.id, day: s.day, effect: wasAlive ? effect : "none" };
      s.executions.push({ ...s.lastExecution, at: Date.now() });
      return s;
    }
    case "UNDO_EXECUTION": {
      const ex = s.lastExecution;
      if (!ex || ex.day !== s.day) return state;
      const p = byId(s, ex.id);
      const effect = ex.effect ?? "kill";
      if (p && effect === "kill" && !p.alive && p.death?.cause === "ejecucion" && p.death?.n === s.day) {
        p.alive = true;
        p.death = null;
      }
      if (p && effect === "fool") p.spent = false;
      if (p && effect === "zombuul" && p.fakeDead) {
        p.alive = true;
        p.fakeDead = false;
        p.spent = false;
        p.death = null;
      }
      if (s.minstrel?.day === s.day) s.minstrel = null;
      if (s.mastermind?.day === s.day) s.mastermind = null;
      // Revertir la conversión de la Mujer Escarlata provocada por esta ejecución.
      const sw = byId(s, s.pendingNewDemon);
      if (p?.role === "diablillo" && sw?.formerRole === "mujer") {
        sw.role = "mujer";
        sw.formerRole = null;
        s.pendingNewDemon = null;
        const change = (s.roleChanges ?? []).findLast((c) => c.id === sw.id && c.cause === "mujer");
        if (change) s.roleChanges.splice(s.roleChanges.indexOf(change), 1);
      }
      if (s.winner?.reason?.includes(p?.name)) s.winner = null;
      s.executions = s.executions.filter((e) => !(e.day === ex.day && e.id === ex.id));
      s.lastExecution = null;
      log(s, `↩️ Se deshizo la ejecución de ${p?.name}.`, "correccion");
      return s;
    }
    case "VIRGIN_NOMINATED": {
      const nominator = byId(s, action.nominator);
      const virgin = s.players.find((p) => p.role === "virgen");
      if (!nominator || !virgin || s.virginUsed) return state;
      s.virginUsed = true;
      log(s, `🕊️ ${nominator.name} nominó a la Virgen (${virgin.name}).`, "habilidad");
      if (isImpaired(virgin, s)) {
        alert(s, "info", "Virgen envenenada", "Su habilidad no funciona: la nominación sigue normalmente.");
      } else if (teamOf(nominator) === "civil") {
        alert(s, "danger", "¡La Virgen!", `${nominator.name} es CIVIL: es ejecutado inmediatamente y termina el día.`);
        kill(s, nominator.id, "virgen");
      } else if (nominator.role === "espia") {
        alert(s, "warning", "Virgen nominada por el Espía", `${nominator.name} es Espía: podría registrarse como Civil. Vos decidís.`, [
          { label: "Registra como civil: ejecutar", variant: "pink", action: { type: "VIRGIN_EXECUTE", id: nominator.id } },
          { label: "No pasa nada", variant: "secondary" },
        ]);
      } else {
        alert(s, "info", "Virgen nominada", `${nominator.name} no es Civil: no pasa nada, sigue la votación. (La habilidad ya se usó.)`);
      }
      return s;
    }
    case "VIRGIN_EXECUTE":
      kill(s, action.id, "virgen");
      return s;
    case "SLAYER": {
      const slayer = byId(s, action.slayerId);
      const target = byId(s, action.targetId);
      s.slayerUsed = true;
      log(s, `🏹 ${slayer.name} dispara a ${target.name}.`, "habilidad");
      if (isImpaired(slayer, s)) {
        alert(s, "info", "Cazador", `${slayer.name} está ${slayer.role === "borracho" ? "borracho" : "envenenado"}: no pasa nada.`);
      } else if (target.role === "diablillo") {
        alert(s, "success", "¡Le dio al Demonio!", `${target.name} era el Diablillo y muere.`);
        kill(s, target.id, "cazador");
      } else if (target.role === "recluso") {
        alert(s, "warning", "Disparo al Recluso", `${target.name} es el Recluso: podría registrarse como Demonio.`, [
          { label: "Registra como Demonio: muere", variant: "pink", action: { type: "KILL", id: target.id, cause: "cazador" } },
          { label: "No pasa nada", variant: "secondary" },
        ]);
      } else {
        alert(s, "info", "Cazador", `${target.name} no es el Demonio: no pasa nada.`);
      }
      return s;
    }

    // ----- Edición de jugadores -----
    case "TOGGLE_ALIVE": {
      const p = byId(s, action.id);
      if (!p) return state;
      if (p.alive) kill(s, p.id, "manual");
      else {
        p.alive = true;
        p.fakeDead = false;
        p.death = null;
        log(s, `↩️ ${p.name} vuelve a estar vivo.`, "correccion");
      }
      return s;
    }
    case "TOGGLE_POISON": {
      const p = byId(s, action.id);
      p.poisoned = !p.poisoned;
      if (!p.poisoned && s.poisonTarget === p.id) s.poisonTarget = null;
      if (!p.poisoned && s.pukkaTarget === p.id) s.pukkaTarget = null;
      return s;
    }
    case "SET_NOTE": {
      const p = byId(s, action.id);
      p.notes = action.notes;
      return s;
    }
    case "CHANGE_ROLE": {
      const p = byId(s, action.id);
      const prevRole = p.role;
      if (prevRole !== action.roleId) clearRoleEffects(s, p);
      changeRole(s, p, action.roleId, "manual");
      p.drunkAs = ["borracho", "lunatic"].includes(action.roleId)
        ? (action.drunkAs ?? (prevRole === action.roleId ? p.drunkAs : null) ?? believedToken(s, action.roleId))
        : null;
      return s;
    }
    case "SET_DRUNK_AS": {
      const p = byId(s, action.id);
      p.drunkAs = action.roleId;
      return s;
    }

    // ----- Otros -----
    case "SET_WINNER":
      s.winner = action.winner;
      if (action.winner) log(s, `🏁 Gana el ${action.winner.team === "bien" ? "Bien" : "Mal"}: ${action.winner.reason}`, "fin");
      return s;
    case "DISMISS_ALERT":
      s.alerts = s.alerts.filter((a) => a.id !== action.id);
      return s;
    case "LOG":
      log(s, action.text, action.kind);
      return s;

    // ----- Timer -----
    case "TIMER_SET": {
      const m = Math.max(0.5, Math.min(120, Number(action.minutes) || 1));
      s.timer = { minutes: m, endsAt: null, remaining: m * 60000, firedAt: null };
      return s;
    }
    case "TIMER_START":
      if (s.timer.endsAt) return state;
      s.timer.endsAt = Date.now() + (s.timer.remaining > 0 ? s.timer.remaining : s.timer.minutes * 60000);
      s.timer.firedAt = null;
      return s;
    case "TIMER_PAUSE":
      if (!s.timer.endsAt) return state;
      s.timer.remaining = Math.max(0, s.timer.endsAt - Date.now());
      s.timer.endsAt = null;
      return s;
    case "TIMER_RESET":
      s.timer = { ...s.timer, endsAt: null, remaining: s.timer.minutes * 60000, firedAt: null };
      return s;
    case "TIMER_ADD":
      if (s.timer.endsAt) s.timer.endsAt = Math.max(Date.now(), s.timer.endsAt) + action.ms;
      else s.timer.remaining = Math.max(0, s.timer.remaining) + action.ms;
      s.timer.firedAt = null;
      return s;
    case "TIMER_FIRED":
      s.timer.firedAt = action.at;
      s.timer.endsAt = null;
      s.timer.remaining = 0;
      return s;

    // ----- Fin de la partida -----
    case "FINISH_GAME": {
      if (s.phase !== "game" || !["bien", "mal"].includes(action.team)) return state;
      const reason = action.reason?.trim() || "Lo decidió el moderador.";
      s.phase = "end";
      s.result = { team: action.team, reason };
      s.gameId ??= uid(); // partidas empezadas antes de que existieran las métricas
      s.endedAt = Date.now();
      s.timer = { ...s.timer, endsAt: null, remaining: s.timer.minutes * 60000, firedAt: null };
      log(s, `🏁 Fin de la partida: gana el ${action.team === "bien" ? "Bien" : "Mal"}. ${reason}`, "fin");
      return s;
    }
    case "REOPEN_GAME": {
      if (s.phase !== "end") return state;
      s.phase = "game";
      s.result = null;
      s.endedAt = null;
      log(s, "↩️ Se reabrió la partida.", "correccion");
      return s;
    }

    case "NEW_GAME": {
      const fresh = initialState(s.timer.minutes);
      fresh.script = SCRIPT_IDS.includes(action.script) ? action.script : (s.script ?? DEFAULT_SCRIPT);
      // Casi siempre modera la misma persona en el mismo lugar: se conservan (se cambian antes de empezar).
      fresh.moderator = s.moderator ?? "";
      fresh.location = s.location ?? "";
      if (action.keepPlayers && s.players.length) {
        fresh.players = s.players.map((p) => newPlayer(p.name, p.id));
        fresh.phase = "roles";
      }
      return fresh;
    }
    default:
      console.warn("Acción desconocida", action);
      return state;
  }
}

// ---------------------------------------------------------------------------
// Persistencia: localStorage con esquema versionado, escritura inmediata,
// flush en pagehide, recuperación ante datos corruptos y sincronía entre pestañas.
// ---------------------------------------------------------------------------

/**
 * Adapta partidas guardadas con versiones anteriores:
 * - roles que ya no existen (el Torpe) se quitan de la bolsa, los bluffs y los jugadores;
 * - el falso positivo de la Adivina se guardaba como id de jugador en redHerring.
 */
function migrateRoles(state) {
  const known = (r) => !!r && !!ROLES[r];
  state.bag = (state.bag ?? []).filter(known);
  state.demonBluffs = (state.demonBluffs ?? []).filter(known);
  state.minionBluffs = (state.minionBluffs ?? []).filter(known);
  if (!known(state.drunkToken)) state.drunkToken = null;
  for (const p of state.players) {
    if (p.role && !known(p.role)) p.role = null;
    if (p.drunkAs && !known(p.drunkAs)) p.drunkAs = null;
    if (p.formerRole && !known(p.formerRole)) p.formerRole = null;
  }
  if (state.redHerring && !known(state.redHerring)) {
    if (state.players.some((p) => p.id === state.redHerring)) state.redHerringPlayer = state.redHerring;
    state.redHerring = null;
  }
}

/** freshTimer: al abrir la app (no al sincronizar con otra pestaña) el timer vuelve a 5 min si no está corriendo. */
function loadState({ freshTimer = false } = {}) {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const env = JSON.parse(raw);
    if (env?.schema !== SCHEMA || typeof env.state !== "object") throw new Error("schema");
    // Se completan campos faltantes con los valores por defecto.
    const base = initialState();
    const saved = env.state;
    // Partidas guardadas antes de BMR: se completan los campos nuevos (guion "tb" por defecto).
    const players = (saved.players ?? []).map((p) => ({ ...newPlayer(p.name, p.id), ...p }));
    const state = { ...base, ...saved, players, timer: { ...base.timer, ...saved.timer } };
    migrateRoles(state);
    // Al abrir la app el timer arranca en 5 min, salvo que esté corriendo (sigue aunque recargues).
    if (freshTimer && !state.timer.endsAt) state.timer = base.timer;
    return state;
  } catch (e) {
    try {
      localStorage.setItem(`${STORAGE_KEY}:corrupt:${Date.now()}`, raw);
    } catch {
      /* sin espacio */
    }
    console.error("No se pudo leer la partida guardada; se empieza de cero.", e);
    return null;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ schema: SCHEMA, savedAt: Date.now(), state }));
    return true;
  } catch (e) {
    console.error("No se pudo guardar la partida", e);
    return false;
  }
}

export function loadSettings() {
  try {
    return { dark: false, moveMode: "swap", ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") };
  } catch {
    return { dark: false, moveMode: "swap" };
  }
}
export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* noop */
  }
}

// ---------------------------------------------------------------------------
// Contexto
// ---------------------------------------------------------------------------

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => loadState({ freshTimer: true }) ?? initialState());
  const latest = useRef(state);
  // Último estado que ya está en localStorage (leído o escrito): evita reescrituras
  // innecesarias y que una pestaña pise datos más nuevos de otra.
  const persisted = useRef(state);

  useEffect(() => {
    latest.current = state;
    if (state === persisted.current) return;
    if (saveState(state)) persisted.current = state;
  }, [state]);

  useEffect(() => {
    const flush = () => {
      if (latest.current !== persisted.current && saveState(latest.current)) persisted.current = latest.current;
    };
    const onStorage = (e) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      const next = loadState();
      if (next) {
        persisted.current = next;
        dispatch({ type: "HYDRATE", state: next });
      }
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return <StoreContext.Provider value={{ state, dispatch }}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);

