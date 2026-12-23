import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, cn } from "@streamuilib/react";
import { Download, Flag, Undo2 } from "lucide-react";
import { useStore } from "../state/store.jsx";
import { causeLabel, roleName, winCheck } from "../state/logic.js";
import {
  deathsOf,
  eventPhase,
  exportFileName,
  exportFiles,
  formatDuration,
  gameRecord,
  isoLocal,
  phaseName,
  phaseOrder,
  phaseStats,
  slotLabel,
} from "../state/metrics.js";
import { clearHistory, loadHistory, removeGame, saveGame } from "../state/history.js";
import { makeZip } from "../lib/zip.js";
import { downloadBlob } from "../lib/download.js";
import { ROLES, SCRIPTS, TEAMS } from "../data/roles.js";
import { NewGameForm } from "./NewGame.jsx";
import { GameInfoFields } from "./GameInfo.jsx";
import { teamStyle } from "./ui.jsx";

// Bien y Mal se pintan con el color de civiles y de demonios.
const sideTeam = (good) => (good ? "civil" : "demonio");
const sideLabel = (good) => (good ? "Bien" : "Mal");

/** Para terminar la partida a mano: quién ganó y por qué (si la app detectó un ganador, viene propuesto). */
export function FinishGameForm({ onClose }) {
  const { state, dispatch } = useStore();
  const detected = winCheck(state);
  const [team, setTeam] = useState(detected?.team ?? null);
  const [reason, setReason] = useState(detected?.reason ?? "");

  const pick = (t) => {
    setTeam(t);
    if (detected && t !== detected.team && reason === detected.reason) setReason("");
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Equipo ganador">
        {["bien", "mal"].map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={team === t}
            onClick={() => pick(t)}
            style={team === t ? teamStyle(sideTeam(t === "bien")) : undefined}
            className={cn("cursor-pointer border border-ink px-3 py-3 text-lg font-black shadow-brutal-sm", team !== t && "bg-paper-raised")}
          >
            {t === "bien" ? "😇 Ganó el Bien" : "😈 Ganó el Mal"}
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Motivo
        <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="p. ej. ejecutaron al Demonio" className="h-10" />
      </label>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          disabled={!team}
          onClick={() => {
            dispatch({ type: "FINISH_GAME", team, reason });
            onClose();
          }}
        >
          <Flag /> Terminar y ver métricas
        </Button>
      </div>
    </div>
  );
}

/** Pantalla del final: resultado, métricas, exportación a CSV y nueva partida. */
export default function GameOver() {
  const { state, dispatch } = useStore();
  const record = useMemo(() => gameRecord(state), [state]);
  const [history, setHistory] = useState(loadHistory);
  const [confirmClear, setConfirmClear] = useState(false);
  // Partidas viejas que se borraron del historial por falta de espacio (null: esta no se pudo guardar).
  const [trimmed, setTrimmed] = useState(0);

  // Al terminar, la partida se guarda en el historial (una vez por cierre, aunque el estado siga cambiando),
  // y otra vez si se corrige quién moderó o dónde se jugó.
  const saved = useRef(null);
  useEffect(() => {
    const key = JSON.stringify([record.id, record.endedAt, record.moderator, record.location]);
    if (saved.current === key) return;
    saved.current = key;
    setTrimmed(saveGame(record));
    setHistory(loadHistory());
  }, [record]);

  const exportGame = () => downloadBlob(exportFileName(record), makeZip(exportFiles([record])));
  const exportHistory = () => downloadBlob(`botc-historial-${isoLocal(Date.now()).slice(0, 10)}.zip`, makeZip(exportFiles(history)));
  const reopen = () => {
    removeGame(record.id);
    dispatch({ type: "REOPEN_GAME" });
  };

  return (
    <div className="grid gap-6 pb-8 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div className="flex min-w-0 flex-col gap-4">
        <ResultBanner record={record} />
        <KpiRow record={record} />
        <PlayersTable record={record} />
        <div className="grid gap-4 md:grid-cols-2">
          <PhaseDurations record={record} />
          <Timeline record={record} />
        </div>
        <NightActions record={record} />
        <EventLog record={record} />
      </div>

      <aside className="flex min-w-0 flex-col gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle as="h2">Exportar</CardTitle>
            <CardDescription>
              Un ZIP con 6 tablas CSV unidas por <code>partida_id</code>: partidas, jugadores, fases, muertes, acciones nocturnas y eventos.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <GameInfoFields className="mb-1" />
            <Button size="lg" onClick={exportGame}>
              <Download /> Exportar esta partida
            </Button>
            <Button variant="secondary" disabled={!history.length} onClick={exportHistory}>
              <Download /> Exportar historial ({history.length} {history.length === 1 ? "partida" : "partidas"})
            </Button>
            <p className="text-xs text-ink-muted">Las partidas terminadas quedan guardadas en este dispositivo (las últimas 200).</p>
            {trimmed === null ? (
              <p className="text-xs font-semibold">⚠️ No hay espacio en el navegador: esta partida no quedó en el historial. Exportala ahora.</p>
            ) : (
              trimmed > 0 && (
                <p className="text-xs font-semibold">
                  ⚠️ El historial se quedó sin espacio: se borraron {trimmed === 1 ? "la partida más vieja" : `las ${trimmed} partidas más viejas`}. Exportalo
                  cada tanto para no perder datos.
                </p>
              )
            )}
            {history.length > 0 &&
              (confirmClear ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold">¿Borrar las {history.length} partidas guardadas?</span>
                  <Button
                    size="sm"
                    variant="pink"
                    onClick={() => {
                      clearHistory();
                      setHistory([]);
                      setConfirmClear(false);
                    }}
                  >
                    Sí, borrar
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setConfirmClear(false)}>
                    Cancelar
                  </Button>
                </div>
              ) : (
                <button type="button" className="cursor-pointer self-start text-xs underline" onClick={() => setConfirmClear(true)}>
                  Borrar historial…
                </button>
              ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle as="h2">Nueva partida</CardTitle>
          </CardHeader>
          <CardContent>
            <NewGameForm />
          </CardContent>
        </Card>

        <div className="flex flex-col gap-1">
          <Button variant="secondary" onClick={reopen}>
            <Undo2 /> Volver a la partida
          </Button>
          <span className="text-center text-xs text-ink-muted">Si la terminaste por error. Se quita del historial hasta que la vuelvas a terminar.</span>
        </div>
      </aside>
    </div>
  );
}

// ---------------------------------------------------------------------------

function ResultBanner({ record }) {
  const good = record.winner === "bien";
  const day = record.endedAt ? new Date(record.endedAt).toLocaleDateString("es-AR") : null;
  const time = (ms) => (ms ? new Date(ms).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) : "?");
  return (
    <div className="flex flex-col gap-1 border border-ink px-5 py-4 shadow-brutal-sm" style={teamStyle(sideTeam(good))}>
      <h2 className="text-3xl font-black">🏆 ¡Ganó el {sideLabel(good)}!</h2>
      <p className="text-lg">{record.reason}</p>
      <p className="text-sm">
        {SCRIPTS[record.script].icon} {record.scriptName}
        {day && ` · ${day} · ${time(record.startedAt)} a ${time(record.endedAt)}`}
        {record.location && ` · ${record.location}`}
        {record.moderator && ` · Moderó ${record.moderator}`}
      </p>
    </div>
  );
}

function StatTile({ label, value, detail }) {
  return (
    <div className="flex flex-col border border-ink bg-paper-raised px-3 py-2 shadow-brutal-sm">
      <span className="text-sm text-ink-muted">{label}</span>
      <span className="text-3xl leading-tight font-black">{value}</span>
      {detail && <span className="text-xs text-ink-muted">{detail}</span>}
    </div>
  );
}

function KpiRow({ record }) {
  const alive = record.players.filter((p) => p.alive).length;
  const died = record.executions.filter((e) => e.effect === "kill").length;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatTile label="Duración" value={formatDuration(record.durationMs)} />
      <StatTile label="Días" value={record.days} detail={`${record.nights} ${record.nights === 1 ? "noche" : "noches"}`} />
      <StatTile label="Sobrevivientes" value={`${alive}/${record.players.length}`} />
      <StatTile label="Ejecuciones" value={record.executions.length} detail={record.executions.length ? `${died} con muerte` : null} />
    </div>
  );
}

function SideTag({ good }) {
  if (good == null) return <span className="text-ink-muted">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-block size-3 border border-ink" style={{ backgroundColor: TEAMS[sideTeam(good)].color }} aria-hidden />
      {sideLabel(good)}
    </span>
  );
}

const icon = (roleId) => ROLES[roleId]?.icon ?? "";

function PlayersTable({ record }) {
  const sides = [true, false].map((good) => {
    const list = record.players.filter((p) => p.finalGood === good);
    const alive = list.filter((p) => p.alive).length;
    return `${sideLabel(good)}: ${list.length} (${alive} ${alive === 1 ? "vivo" : "vivos"})`;
  });
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle as="h2">Jugadores</CardTitle>
        <CardDescription>{sides.join(" · ")}</CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-ink text-left text-xs text-ink-muted uppercase">
              <th className="py-1.5 pr-2 font-semibold">#</th>
              <th className="py-1.5 pr-2 font-semibold">Jugador</th>
              <th className="py-1.5 pr-2 font-semibold">Rol</th>
              <th className="py-1.5 pr-2 font-semibold">Equipo</th>
              <th className="py-1.5 pr-2 font-semibold">Resultado</th>
              <th className="py-1.5 font-semibold">Al final</th>
            </tr>
          </thead>
          <tbody>
            {record.players.map((p) => (
              <tr key={p.seat} className="border-b border-ink/15 align-top">
                <td className="py-1.5 pr-2 text-ink-muted tabular-nums">{p.seat}</td>
                <td className="py-1.5 pr-2 font-semibold">{p.name}</td>
                <td className="py-1.5 pr-2">
                  {icon(p.startRole)} {roleName(p.startRole)}
                  {p.finalRole !== p.startRole && (
                    <>
                      {" → "}
                      {icon(p.finalRole)} {roleName(p.finalRole)}
                    </>
                  )}
                  {p.believedRole && <span className="text-ink-muted"> (creía ser {roleName(p.believedRole)})</span>}
                </td>
                <td className="py-1.5 pr-2">
                  <SideTag good={p.finalGood} />
                  {p.startGood != null && p.finalGood !== p.startGood && <span className="text-ink-muted"> (antes {sideLabel(p.startGood)})</span>}
                </td>
                <td className="py-1.5 pr-2 font-semibold">{p.won == null ? "—" : p.won ? "🏆 Ganó" : "Perdió"}</td>
                <td className="py-1.5">{p.alive ? "Vivo" : p.death ? `💀 ${phaseName(p.death.night, p.death.n)}: ${causeLabel(p.death.cause)}` : "💀 Muerto"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

const shortMinutes = (ms) => (ms < 60000 ? "<1 min" : `${Math.round(ms / 60000)} min`);

/** Una barra por fase, en orden: cuánto duró cada noche y cada día, y cuántos murieron. */
function PhaseDurations({ record }) {
  const phases = phaseStats(record).filter((p) => p.ms != null);
  const max = Math.max(0, ...phases.map((p) => p.ms));
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle as="h2">Duración y muertes por fase</CardTitle>
        {phases.length > 0 && (
          <CardDescription>
            Noches: {formatDuration(record.nightsMs)} · Días: {formatDuration(record.daysMs)}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent>
        {!phases.length ? (
          <p className="text-sm text-ink-muted">Sin tiempos: la partida empezó antes de que la app los registrara.</p>
        ) : (
          <ol className="flex flex-col gap-1.5">
            {phases.map((ph) => {
              const names = ph.deaths.map((d) => record.players[d.seat - 1]?.name).join(", ");
              return (
                <li
                  key={`${ph.night}-${ph.n}`}
                  className="grid grid-cols-[5.5rem_minmax(0,1fr)_3.5rem_2.25rem] items-center gap-2 text-sm"
                  title={`${phaseName(ph.night, ph.n)}: ${formatDuration(ph.ms)}${names ? ` · murieron: ${names}` : ""}`}
                >
                  <span className="whitespace-nowrap">
                    <span aria-hidden>{ph.night ? "🌙" : "☀️"}</span> {phaseName(ph.night, ph.n)}
                  </span>
                  <span className="block h-3">
                    <span
                      className="block h-3 rounded-r-[4px]"
                      style={{ width: `${max ? (ph.ms / max) * 100 : 0}%`, minWidth: ph.ms ? 2 : 0, backgroundColor: "var(--chart-1)" }}
                    />
                  </span>
                  <span className="text-right tabular-nums">{shortMinutes(ph.ms)}</span>
                  <span className="text-right whitespace-nowrap tabular-nums">
                    {ph.deaths.length > 0 && (
                      <>
                        <span aria-hidden>💀</span>
                        <span className="sr-only">muertes: </span>
                        {ph.deaths.length}
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

const EXECUTION_NOTE = {
  fool: "no murió (Bufón)",
  zombuul: "«murió» pero sigue vivo (Zombuul)",
  none: "no murió",
};

/** Muertes y ejecuciones en orden: Noche 1, Día 1, Noche 2… (también las de quien después revivió). */
function Timeline({ record }) {
  const bySeat = (seat) => record.players[seat - 1];
  const events = [
    ...record.executions.map((e) => {
      const p = bySeat(e.seat);
      const note = EXECUTION_NOTE[e.effect];
      return {
        order: phaseOrder(false, e.day),
        at: e.at ?? 0,
        phase: phaseName(false, e.day),
        icon: "⚖️",
        text: `${p?.name ?? "?"} (${roleName(p?.finalRole)}) fue ejecutado${note ? ` y ${note}` : ""}`,
      };
    }),
    // Las muertes por ejecución ya están arriba.
    ...deathsOf(record)
      .filter((d) => !["ejecucion", "virgen"].includes(d.cause))
      .map((d) => {
        const extra = d.fake ? " (sigue vivo: Zombuul)" : d.revived ? ` · revivió en la ${phaseName(d.revived.night, d.revived.n)}` : "";
        return {
          order: phaseOrder(d.night, d.n),
          at: d.at ?? 0,
          phase: phaseName(d.night, d.n),
          icon: d.fake ? "🧟" : "💀",
          text: `${bySeat(d.seat)?.name ?? "?"} (${roleName(d.role)}): ${causeLabel(d.cause)}${extra}`,
        };
      }),
  ].sort((a, b) => a.order - b.order || a.at - b.at);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle as="h2">Muertes y ejecuciones</CardTitle>
      </CardHeader>
      <CardContent>
        {!events.length ? (
          <p className="text-sm text-ink-muted">Nadie murió ni fue ejecutado.</p>
        ) : (
          <ol className="flex flex-col gap-1">
            {events.map((ev, i) => (
              <li key={i} className="flex gap-2 border-b border-ink/15 py-1 text-sm">
                <span className="w-16 shrink-0 font-semibold whitespace-nowrap">{ev.phase}</span>
                <span>
                  <span aria-hidden>{ev.icon}</span> {ev.text}
                </span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

/** Pasos seguidos de la misma noche y el mismo rol se muestran en una línea. */
function groupBySteps(actions) {
  const groups = [];
  for (const a of actions) {
    const last = groups.at(-1);
    if (last && last.night === a.night && last.step === a.step) last.items.push(a);
    else groups.push({ night: a.night, step: a.step, actor: a.actor, actorRole: a.actorRole, sober: a.sober, items: [a] });
  }
  return groups;
}

/** Quién eligió a quién cada noche (lo mismo que acciones_nocturnas.csv). */
function NightActions({ record }) {
  const actions = record.nightActions ?? [];
  const nights = [...new Set(actions.map((a) => a.night))];
  const name = (seat) => record.players[seat - 1]?.name ?? "?";
  const target = (a) => {
    if (a.slot === "nadie") return "nadie";
    const who = a.target ? name(a.target) : "—";
    const slot = a.slot === "target" ? "" : `${slotLabel(a.slot)}: `;
    return `${slot}${who}${a.result ? ` (${a.result})` : ""}`;
  };
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle as="h2">Acciones nocturnas</CardTitle>
        <CardDescription>Quién eligió a quién cada noche.</CardDescription>
      </CardHeader>
      <CardContent>
        {!actions.length ? (
          <p className="text-sm text-ink-muted">No se registraron elecciones de noche.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {nights.map((n) => (
              <section key={n} className="flex flex-col gap-1">
                <h3 className="text-sm font-black">🌙 Noche {n}</h3>
                <ul className="flex flex-col">
                  {groupBySteps(actions.filter((a) => a.night === n)).map((g, i) => {
                    const details = [...new Set(g.items.map((a) => a.detail).filter(Boolean))];
                    return (
                      <li key={i} className="border-b border-ink/15 py-1 text-sm">
                        <span aria-hidden>{icon(g.step)}</span> <b>{roleName(g.step)}</b>
                        {g.actor && (
                          <>
                            {" "}
                            ({name(g.actor)}
                            {g.actorRole && g.actorRole !== g.step && `, ${roleName(g.actorRole)}`})
                          </>
                        )}
                        {g.sober === false && <span title="Borracho o envenenado al elegir"> 🍺</span>}
                        {" → "}
                        {g.items.map(target).join(", ")}
                        {details.length > 0 && <span className="text-ink-muted"> · {details.join(" · ")}</span>}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** El Historial de la partida, desplegable (lo mismo que eventos.csv). */
function EventLog({ record }) {
  const events = record.events ?? [];
  if (!events.length) return null;
  return (
    <Card>
      <CardContent className="pt-4">
        <details>
          <summary className="cursor-pointer text-lg font-black">Historial completo ({events.length} eventos)</summary>
          <ol className="mt-2 flex max-h-[60vh] flex-col gap-1 overflow-auto">
            {events.map((e, i) => (
              <li key={i} className="flex gap-2 border-b border-ink/15 py-1 text-sm">
                <span className="w-24 shrink-0 font-semibold whitespace-nowrap">{eventPhase(e)}</span>
                <span>{e.text}</span>
              </li>
            ))}
          </ol>
        </details>
      </CardContent>
    </Card>
  );
}
