// Adapta lo que guardaron versiones anteriores de la app (partida en curso e historial) al formato actual.
// Todo es idempotente: aplicado a datos actuales no cambia nada.
import { ROLES, TEAMS } from "../data/roles.js";
import { SCRIPTS, enabledScriptId } from "../data/scripts.js";
import { causeLabel } from "./logic.js";

const BMR = "bad-moon-rising";
/** Antes el guion se guardaba en `script` con un id corto. */
const OLD_SCRIPT_IDS = { tb: "trouble-brewing", bmr: BMR };
const OLD_ALIGNMENTS = { good: "bien", evil: "mal" };

const known = (roleId) => !!roleId && !!ROLES[roleId];
const teamOfRole = (roleId) => ROLES[roleId]?.team ?? null;
const alignmentOfRole = (roleId) => (teamOfRole(roleId) ? (TEAMS[teamOfRole(roleId)].good ? "bien" : "mal") : null);
const goodOfRole = (roleId) => (teamOfRole(roleId) ? TEAMS[teamOfRole(roleId)].good : null);
const phaseOrder = (night, n) => n * 2 - (night ? 1 : 0);

// ---------------------------------------------------------------------------
// Partida en curso
// ---------------------------------------------------------------------------

/** Roles que ya no existen (el Torpe) y el falso positivo de la Adivina, que se guardaba como id de jugador. */
function migrateRoles(s) {
  for (const key of ["bag", "demonBluffs", "minionBluffs"]) s[key] = (s[key] ?? []).filter((r) => !r || known(r));
  s.bag = s.bag.filter(Boolean);
  for (const key of ["drunkToken", "lunaticRole", "grandchildRole"]) if (!known(s[key])) s[key] = null;
  for (const p of s.players) {
    for (const key of ["role", "drunkAs", "formerRole"]) if (!known(p[key])) p[key] = null;
  }
  if (s.redHerring && !known(s.redHerring)) {
    if (s.players.some((p) => p.id === s.redHerring)) s.redHerringPlayer = s.redHerring;
    s.redHerring = null;
  }
}

/** El Lunático tenía un solo paso ("lunatic"); ahora tiene uno la primera noche y otro según el Demonio que cree ser. */
function migrateLunaticSteps(s) {
  const believed = s.players.find((p) => p.role === "lunatic")?.drunkAs;
  for (const [n, night] of Object.entries(s.nights)) {
    const to = Number(n) === 1 ? "_lunatic_info" : believed ? `_lunatic_${believed}` : null;
    if (!night || !to) continue;
    if (night.stepId === "lunatic") night.stepId = to;
    for (const map of [night.data, night.meta, night.woke]) {
      if (!map?.lunatic) continue;
      map[to] ??= map.lunatic;
      delete map.lunatic;
    }
  }
}

/** Las muertes estaban en cada jugador (death y pastDeaths); ahora hay un registro único con rol y equipo al morir. */
function migrateDeaths(s) {
  const events = [];
  s.players.forEach((p, seat) => {
    const list = [...(p.pastDeaths ?? []), !p.alive && p.death ? p.death : null].filter(Boolean);
    list.forEach((d, i) => {
      const roleId = d.role ?? p.role;
      const id = d.eventId ?? `old-${p.id}-${i}`;
      events.push({
        id,
        playerId: p.id,
        playerName: p.name,
        roleId,
        roleType: teamOfRole(roleId),
        roleName: ROLES[roleId]?.name ?? "sin rol",
        alignment: p.alignment ?? alignmentOfRole(roleId),
        causeCode: d.cause,
        cause: causeLabel(d.cause),
        phase: d.when,
        round: d.n,
        night: d.when === "noche" ? d.n : null,
        day: d.when === "dia" ? d.n : null,
        recordedAt: d.at ?? null,
        ...(d.fake ? { fake: true } : {}),
        ...(d.revived ? { revived: d.revived } : {}),
        seat,
      });
      if (d === p.death) p.death = { ...d, eventId: id };
    });
    delete p.pastDeaths;
  });
  const at = (d) => phaseOrder(d.phase === "noche", d.round);
  s.deathEvents = events
    .sort((a, b) => at(a) - at(b) || (a.recordedAt ?? 0) - (b.recordedAt ?? 0) || a.seat - b.seat)
    .map(({ seat: _seat, ...event }) => event);
}

/** Los cambios de rol tenían { id: jugador, from, to, night: bool, n }. */
function migrateRoleChanges(s) {
  const old = s.roleChanges.filter((c) => !("playerId" in c));
  if (!old.length) return;
  const roleChanges = s.roleChanges.filter((c) => "playerId" in c);
  const playerChangeLog = [];
  // Paso después del cual se avisa el cambio cuando ocurrió de noche: el del Demonio.
  const demonStep = s.scriptId === BMR ? "pukka" : "diablillo";
  old.forEach((c, i) => {
    playerChangeLog.push({
      id: `old-change-${i}`,
      playerId: c.id,
      night: c.night,
      n: c.n,
      kind: "rol",
      fromRole: c.from,
      toRole: c.to,
      fromAlignment: alignmentOfRole(c.from),
      toAlignment: alignmentOfRole(c.to),
      cause: c.cause,
    });
    const night = c.night ? c.n : c.n + 1;
    const afterStepId = c.night ? demonStep : "_dusk";
    // De día se avisa una sola vez, a la noche siguiente, el último rol.
    const pending = c.night ? null : roleChanges.find((x) => x.playerId === c.id && x.night === night && x.afterStepId === "_dusk");
    if (pending) pending.roleId = c.to;
    else roleChanges.push({ id: `old-change-${i}`, playerId: c.id, roleId: c.to, previousRole: c.from, night, afterStepId, at: c.at ?? null, cause: c.cause });
  });
  s.roleChanges = roleChanges;
  s.playerChangeLog = [...playerChangeLog, ...(s.playerChangeLog ?? [])];
}

/** Las ejecuciones no guardaban el rol ni el equipo del ejecutado. */
function migrateExecutions(s) {
  for (const e of s.executions) {
    if ("role" in e) continue;
    const p = s.players.find((x) => x.id === e.id);
    const death = s.deathEvents.find((d) => d.playerId === e.id && d.phase === "dia" && d.round === e.day);
    const role = death?.roleId ?? p?.role ?? null;
    Object.assign(e, {
      role,
      roleType: teamOfRole(role),
      alignment: death?.alignment ?? p?.alignment ?? alignmentOfRole(role),
      cause: death?.causeCode === "virgen" ? "virgen" : "votacion",
      noDeathCause: e.effect === "fool" ? "Habilidad del Bufón" : e.effect === "zombuul" ? "Muerte aparente del Zombuul" : "",
    });
  }
}

/** Completa una partida guardada con los campos actuales. base: estado inicial; newPlayer: jugador por defecto. */
export function migrateState(saved, base, newPlayer) {
  const { script, ...rest } = structuredClone(saved);
  const scriptId = enabledScriptId(rest.scriptId ?? OLD_SCRIPT_IDS[script]);
  const s = {
    ...base,
    ...rest,
    scriptId,
    lastPlayedScriptId: enabledScriptId(rest.lastPlayedScriptId ?? scriptId),
    lastSetupScriptId: enabledScriptId(rest.lastSetupScriptId ?? rest.lastPlayedScriptId ?? scriptId),
    timer: { ...base.timer, ...rest.timer },
  };
  s.players = (rest.players ?? []).map((p) => ({ ...newPlayer(p.name, p.id), ...p, alignment: OLD_ALIGNMENTS[p.alignment] ?? p.alignment ?? null }));
  s.nights ??= {};
  s.roleChanges ??= [];
  s.executions ??= [];

  migrateRoles(s);
  if (s.bag.includes("lunatic") && !s.lunaticRole) {
    s.lunaticRole = s.players.find((p) => p.role === "lunatic")?.drunkAs ?? s.bag.find((r) => teamOfRole(r) === "demonio") ?? null;
  }
  if (s.phase === "game" || s.phase === "end") {
    for (const p of s.players) {
      p.startRole ??= p.formerRole ?? p.role;
      p.startAlignment ??= alignmentOfRole(p.startRole);
    }
    migrateLunaticSteps(s);
    if (!Array.isArray(rest.deathEvents)) migrateDeaths(s);
    migrateRoleChanges(s);
    migrateExecutions(s);
  }
  return s;
}

// ---------------------------------------------------------------------------
// Historial
// ---------------------------------------------------------------------------

/** Completa una partida del historial (registro de gameRecord) guardada con una versión anterior. */
export function migrateRecord(g) {
  if (!OLD_SCRIPT_IDS[g.script]) return g;
  const script = OLD_SCRIPT_IDS[g.script];
  // El Matón cambia de equipo: de él no se puede saber en cuál estaba en ese momento.
  const goodAt = (roleId) => (roleId === "goon" ? null : goodOfRole(roleId));
  const deaths = g.deaths?.map((d) => ({ ...d, roleType: d.roleType ?? teamOfRole(d.role), good: d.good ?? goodAt(d.role) }));
  const record = {
    ...g,
    script,
    scriptName: SCRIPTS.find((x) => x.id === script).name,
    executions: (g.executions ?? []).map((e) => {
      const player = g.players[e.seat - 1];
      const death = deaths?.find((d) => d.seat === e.seat && !d.night && d.n === e.day);
      const role = e.role ?? death?.role ?? player?.finalRole ?? null;
      return {
        ...e,
        role,
        roleType: e.roleType ?? teamOfRole(role),
        good: e.good ?? goodAt(role),
        cause: e.cause ?? (death?.cause === "virgen" ? "virgen" : "votacion"),
      };
    }),
    playerChanges: g.playerChanges ?? (g.roleChanges ?? []).map((c) => ({
      seat: c.seat,
      night: c.night,
      n: c.n,
      kind: "rol",
      fromRole: c.from,
      toRole: c.to,
      fromAlignment: alignmentOfRole(c.from),
      toAlignment: alignmentOfRole(c.to),
      cause: c.cause,
    })),
  };
  if (deaths) record.deaths = deaths;
  return record;
}
