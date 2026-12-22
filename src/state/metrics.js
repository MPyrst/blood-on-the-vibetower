// Métricas de una partida terminada: el resumen que se muestra al final, se guarda en el historial y se exporta a CSV.
import { ROLES, SCRIPTS, TEAMS } from "../data/roles.js";
import { causeLabel, isAliveReally, isGood, scriptOf } from "./logic.js";

export const RECORD_VERSION = 1;

const teamOfRole = (roleId) => (roleId ? (ROLES[roleId]?.team ?? null) : null);
const goodOfRole = (roleId) => (teamOfRole(roleId) ? TEAMS[teamOfRole(roleId)].good : null);

/** Orden cronológico de las fases: Noche 1 < Día 1 < Noche 2 < … */
export const phaseOrder = (night, n) => n * 2 - (night ? 1 : 0);
export const phaseName = (night, n) => `${night ? "Noche" : "Día"} ${n}`;

/** Duración de cada fase a partir de cuándo empezó cada una; la última dura hasta el final de la partida. */
function phaseDurations(phaseLog = [], endedAt) {
  return phaseLog.map((ph, i) => {
    const end = phaseLog[i + 1]?.at ?? endedAt;
    return { night: ph.night, n: ph.n, ms: end && ph.at ? Math.max(0, end - ph.at) : null };
  });
}

/**
 * Resumen de la partida terminada (state.phase === "end"). Es un objeto plano y estable:
 * se guarda tal cual en el historial, así que no debe depender de cómo está armado el estado.
 */
export function gameRecord(state) {
  const winner = state.result?.team ?? null;
  const script = scriptOf(state);
  const executions = state.executions ?? [];
  const phases = phaseDurations(state.phaseLog, state.endedAt);
  const sum = (night) => phases.filter((p) => p.night === night && p.ms != null).reduce((t, p) => t + p.ms, 0);

  const players = state.players.map((p, i) => {
    // Partidas empezadas antes de que existieran las métricas: el rol inicial se deduce.
    const startRole = p.startRole ?? p.formerRole ?? p.role;
    const finalGood = isGood(p);
    const alive = isAliveReally(p);
    const executed = executions.find((e) => e.id === p.id);
    return {
      seat: i + 1,
      name: p.name,
      startRole,
      finalRole: p.role,
      believedRole: p.startDrunkAs ?? p.drunkAs ?? null, // Borracho y Lunático: el rol que creían tener
      startGood: goodOfRole(startRole),
      finalGood,
      won: winner && finalGood != null ? finalGood === (winner === "bien") : null,
      alive,
      death: !alive && p.death ? { night: p.death.when === "noche", n: p.death.n, cause: p.death.cause } : null,
      executedDay: executed?.day ?? null,
    };
  });

  return {
    v: RECORD_VERSION,
    id: state.gameId,
    script,
    scriptName: SCRIPTS[script].name,
    startedAt: state.startedAt ?? null,
    endedAt: state.endedAt ?? null,
    durationMs: state.startedAt && state.endedAt ? state.endedAt - state.startedAt : null,
    nightsMs: phases.length ? sum(true) : null,
    daysMs: phases.length ? sum(false) : null,
    nights: state.night,
    days: state.day,
    winner,
    reason: state.result?.reason ?? "",
    executions: executions.map((e) => ({ day: e.day, seat: state.players.findIndex((p) => p.id === e.id) + 1, effect: e.effect })),
    phases,
    players,
  };
}

// ---------------------------------------------------------------------------
// Formato
// ---------------------------------------------------------------------------

const pad = (n) => String(n).padStart(2, "0");

/** "2026-12-22 21:35" en hora local: lo entienden Excel, Google Sheets y pandas. */
export function isoLocal(ms) {
  if (!ms) return "";
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const minutesOf = (ms) => (ms == null ? null : Math.round(ms / 60000));

/** "1 h 05 min", "48 min" o "—". */
export function formatDuration(ms) {
  if (ms == null) return "—";
  const total = Math.round(ms / 60000);
  const h = Math.floor(total / 60);
  return h ? `${h} h ${pad(total % 60)} min` : `${total} min`;
}

const yesNo = (v) => (v == null ? "" : v ? 1 : 0);
const goodLabel = (good) => (good == null ? "" : good ? "Bien" : "Mal");
const roleLabel = (roleId) => (roleId ? (ROLES[roleId]?.name ?? roleId) : "");
const typeLabel = (roleId) => (teamOfRole(roleId) ? TEAMS[teamOfRole(roleId)].label : "");

// ---------------------------------------------------------------------------
// CSV: una fila por jugador; los datos de la partida se repiten en cada fila
// para poder filtrar y agrupar sin cruzar tablas.
// ---------------------------------------------------------------------------

const COLUMNS = [
  ["partida_id", (g) => g.id],
  ["guion", (g) => g.scriptName],
  ["inicio", (g) => isoLocal(g.startedAt)],
  ["fin", (g) => isoLocal(g.endedAt)],
  ["duracion_min", (g) => minutesOf(g.durationMs)],
  ["duracion_noches_min", (g) => minutesOf(g.nightsMs)],
  ["duracion_dias_min", (g) => minutesOf(g.daysMs)],
  ["jugadores", (g) => g.players.length],
  ["noches", (g) => g.nights],
  ["dias", (g) => g.days],
  ["ejecuciones", (g) => g.executions.length],
  ["equipo_ganador", (g) => (g.winner ? goodLabel(g.winner === "bien") : "")],
  ["motivo_fin", (g) => g.reason],
  ["asiento", (g, p) => p.seat],
  ["jugador", (g, p) => p.name],
  ["rol_inicial", (g, p) => roleLabel(p.startRole)],
  ["tipo_inicial", (g, p) => typeLabel(p.startRole)],
  ["rol_final", (g, p) => roleLabel(p.finalRole)],
  ["tipo_final", (g, p) => typeLabel(p.finalRole)],
  ["creia_ser", (g, p) => roleLabel(p.believedRole)],
  ["equipo_inicial", (g, p) => goodLabel(p.startGood)],
  ["equipo_final", (g, p) => goodLabel(p.finalGood)],
  ["gano", (g, p) => yesNo(p.won)],
  ["vivo_al_final", (g, p) => yesNo(p.alive)],
  ["murio_en", (g, p) => (p.death ? phaseName(p.death.night, p.death.n) : "")],
  ["causa_muerte", (g, p) => (p.death ? causeLabel(p.death.cause) : "")],
  ["ejecutado_dia", (g, p) => p.executedDay ?? ""],
];

export const CSV_HEADER = COLUMNS.map(([name]) => name);

/** Filas (sin encabezado) de una o varias partidas. */
export function recordRows(records) {
  return records.flatMap((g) => g.players.map((p) => COLUMNS.map(([, get]) => get(g, p))));
}

/** Nombre de archivo: botc-tb-2026-12-22-2135.csv */
export function csvFileName(record) {
  const stamp = isoLocal(record.endedAt ?? Date.now()).replace(" ", "-").replace(":", "");
  return `botc-${record.script}-${stamp}.csv`;
}
