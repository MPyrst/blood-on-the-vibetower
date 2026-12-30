// Partidas e historial guardados con la versión anterior (guiones "tb" y "bmr"): tienen que seguir abriéndose.
// tests/fixtures/old-saves.json se generó jugando partidas con esa versión.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createServer } from "vite";
import { nightSteps, winCheck } from "../src/state/logic.js";
import { exportFiles, gameRecord } from "../src/state/metrics.js";
import { aggregateHistory, createHistoryPdf } from "../src/state/historyPdf.js";
import { loadHistory, saveGame } from "../src/state/history.js";

const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: "custom" });
const { initialState, loadState, newPlayer, reducer } = await server.ssrLoadModule("/src/state/store.jsx");
await server.close();

const fixtures = JSON.parse(fs.readFileSync(new URL("./fixtures/old-saves.json", import.meta.url), "utf8"));
const storage = new Map();
globalThis.localStorage = { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, String(v)), removeItem: (k) => storage.delete(k) };

const load = (state, options) => {
  storage.set("botc-moderador:v1", JSON.stringify({ schema: 1, state }));
  return loadState(options);
};
const table = (records, name) => {
  const [header, ...rows] = exportFiles(records).find((f) => f.name === name).data.replace(/^\uFEFF/, "").trim().split(/\r?\n/).map((l) => l.split(","));
  return rows.map((row) => Object.fromEntries(header.map((h, i) => [h, row[i]])));
};

test("cada partida vieja conserva su script, sus jugadores y su fase", () => {
  for (const [name, old] of Object.entries(fixtures.saves)) {
    const s = load(old);
    assert.equal(s.scriptId, old.script === "bmr" ? "bad-moon-rising" : "trouble-brewing", name);
    assert.equal("script" in s, false, name);
    assert.deepEqual(s.players.map((p) => [p.id, p.name, p.role, p.alive]), old.players.map((p) => [p.id, p.name, p.role, p.alive]), name);
    assert.deepEqual([s.phase, s.isNight, s.night, s.day], [old.phase, old.isNight, old.night, old.day], name);
    assert.equal(s.moderator, "Persona de prueba");
  }
});

test("volver a cargar una partida ya adaptada no la cambia", () => {
  for (const [name, old] of Object.entries(fixtures.saves)) {
    const once = load(old);
    assert.deepEqual(load(once), once, name);
  }
});

test("las muertes, los cambios de rol y las ejecuciones viejas llegan al registro", () => {
  const record = gameRecord(load(fixtures.saves.tbEnd));
  assert.deepEqual(record.deaths.map((d) => [d.seat, d.night, d.n, d.cause, d.role]), [
    [7, false, 1, "ejecucion", "chef"],
    [6, true, 2, "starpass", "diablillo"],
    [5, false, 2, "ejecucion", "diablillo"],
  ]);
  assert.deepEqual(record.executions.map((e) => [e.seat, e.role, e.good]), [[7, "chef", true], [5, "diablillo", false]]);
  assert.deepEqual(record.playerChanges.map((c) => [c.seat, c.fromRole, c.toRole, c.night, c.n]), [[5, "mujer", "diablillo", true, 2]]);
  assert.deepEqual(record.roleChanges.map((c) => [c.seat, c.from, c.to, c.night, c.n]), [[5, "mujer", "diablillo", true, 2]]);
  assert.equal(record.players[4].startRole, "mujer");
  assert.equal(record.players[4].startGood, false);
});

test("una muerte seguida de resurrección se conserva y el Matón mantiene su equipo", () => {
  const s = load(fixtures.saves.bmrEnd);
  assert.equal(s.players.find((p) => p.role === "goon").alignment, "mal");
  const record = gameRecord(s);
  const revived = record.deaths.find((d) => d.seat === 3);
  assert.equal(revived.cause, "demonio");
  assert.deepEqual([revived.revived.night, revived.revived.n], [true, 2]);
  assert.equal(table([record], "resurrecciones.csv").length, 1);
});

test("una noche de BMR a medias sigue en el paso del Lunático y se puede terminar", () => {
  const first = load(fixtures.saves.bmrNight1);
  assert.equal(first.nights[1].stepId, "_lunatic_info");
  assert.equal(first.nights[1].data._lunatic_info.m1, "p1");
  assert.ok(nightSteps(first, 1).some((step) => step.id === "_lunatic_info"));

  let s = load(fixtures.saves.bmrNight2);
  assert.equal(s.nights[2].data._lunatic_pukka.c1, "p5");
  s = reducer(s, { type: "START_DAY" });
  assert.equal(s.isNight, false);
  s = reducer(s, { type: "EXECUTE", id: "p6" });
  assert.equal(winCheck(s)?.team, "bien");
  s = reducer(s, { type: "FINISH_GAME" });
  assert.equal(s.phase, "end");
  assert.equal(gameRecord(s).deaths.length, 2);
});

test("una partida de TB vieja se puede seguir jugando hasta el final", () => {
  let s = load(fixtures.saves.tbDay2);
  s = reducer(s, { type: "START_NIGHT" });
  assert.equal(s.night, 3);
  assert.ok(nightSteps(s, 3).some((step) => step.id === "diablillo" && step.active));
  assert.equal(nightSteps(s, 3).some((step) => step.roleChange), false);
  s = reducer(s, { type: "START_DAY" });
  s = reducer(s, { type: "EXECUTE", id: "p5" });
  assert.equal(winCheck(s)?.team, "bien");
});

test("el historial viejo se exporta a CSV y a PDF", () => {
  // Control: es un historial viejo de verdad, sin los datos que se agregaron después.
  assert.deepEqual(fixtures.history.map((g) => g.script), ["tb", "bmr"]);
  assert.equal(fixtures.history[0].phases[0].statusAtStart, undefined);
  storage.set("botc-moderador:history:v1", JSON.stringify(fixtures.history));
  const history = loadHistory();
  assert.deepEqual(history.map((g) => g.script), ["trouble-brewing", "bad-moon-rising"]);
  assert.deepEqual(table(history, "partidas.csv").map((r) => r.script), ["Trouble Brewing + Buchón - Mayordomo", "Bad Moon Rising"]);
  assert.equal(table(history, "ejecuciones.csv")[0].rol_al_ejecutar, "Chef");
  assert.equal(table(history, "cambios_de_roles_y_alineacion.csv")[0].rol_nuevo, "Diablillo");
  assert.ok(table(history, "estados_por_fase.csv").length > 0);
  const summary = aggregateHistory(history);
  assert.equal(summary.totalGames, 2);
  assert.ok(summary.absentRoles.includes("zombuul"));
  assert.equal(Buffer.from(createHistoryPdf(history)).subarray(0, 5).toString(), "%PDF-");
  // Guardar una partida nueva no pierde las viejas.
  saveGame(gameRecord(load(fixtures.saves.tbEnd)));
  assert.equal(loadHistory().length, 2);
});

test("las causas de muerte de Bad Moon Rising se exportan con texto y no con su código", () => {
  let s = load(fixtures.saves.bmrNight2);
  s = reducer(s, { type: "RESOLVE_DEATH", id: "p1", cause: "hijoLuna", effect: "kill", stepId: "moonchild", key: "target" });
  assert.ok(table([gameRecord(s)], "muertes.csv").some((d) => d.causa === "elegido por la Hija de la Luna"));
});

test("los roles que ya no existen y el falso positivo guardado por jugador se adaptan", () => {
  const old = structuredClone(fixtures.saves.tbDay1);
  old.bag.push("torpe");
  old.players[1].drunkAs = "torpe";
  old.redHerring = "p7";
  old.redHerringPlayer = null;
  const s = load(old);
  assert.equal(s.bag.includes("torpe"), false);
  assert.equal(s.players[1].drunkAs, null);
  assert.deepEqual([s.redHerring, s.redHerringPlayer], [null, "p7"]);
});

test("el timer solo se reinicia al abrir la app y si no está corriendo", () => {
  const paused = { ...initialState(), timer: { minutes: 3, endsAt: null, remaining: 60_000, firedAt: null } };
  assert.equal(load(paused, { freshTimer: true }).timer.remaining, 300_000);
  assert.equal(load(paused).timer.remaining, 60_000, "al sincronizar con otra pestaña no cambia");
  const endsAt = Date.now() + 60_000;
  const running = { ...paused, timer: { ...paused.timer, endsAt } };
  assert.equal(load(running, { freshTimer: true }).timer.endsAt, endsAt);
});

test("el Moderador puede terminar la partida sin una victoria detectada", () => {
  const state = initialState();
  state.scriptId = "bad-moon-rising";
  state.phase = "roles";
  state.players = ["sailor", "fool", "goon", "po", "professor"].map((role, i) => ({ ...newPlayer(`J${i}`, `p${i}`), role }));
  let s = reducer(state, { type: "START_GAME" });
  assert.equal(reducer(s, { type: "FINISH_GAME" }), s, "sin victoria ni decisión no termina");
  s = reducer(s, { type: "FINISH_GAME", team: "mal", reason: "  " });
  assert.equal(s.phase, "end");
  assert.deepEqual(s.result, { team: "mal", reason: "Lo decidió el Moderador." });
  assert.ok(s.endedAt);
});

test("volver a la noche no deja un día de más ni datos viejos en las fases", () => {
  const state = initialState();
  state.phase = "roles";
  state.players = ["chef", "monje", "alcalde", "mujer", "diablillo"].map((role, i) => ({ ...newPlayer(`J${i}`, `p${i}`), role }));
  let s = reducer(state, { type: "START_GAME" });
  s = reducer(s, { type: "START_DAY" });
  s = reducer(s, { type: "RESUME_NIGHT" });
  assert.deepEqual(s.phaseLog.map((ph) => [ph.night, ph.n]), [[true, 1]]);
  s = reducer(s, { type: "KILL", id: "p0", cause: "manual" });
  s = reducer(s, { type: "START_DAY" });
  assert.deepEqual(s.phaseLog.map((ph) => [ph.night, ph.n, ph.aliveAtStart]), [[true, 1, 5], [false, 1, 4]]);
  s = reducer(s, { type: "START_NIGHT" });
  s = reducer(s, { type: "RESUME_DAY" });
  assert.deepEqual(s.phaseLog.map((ph) => [ph.night, ph.n]), [[true, 1], [false, 1]]);
});
