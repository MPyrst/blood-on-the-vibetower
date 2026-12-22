import { useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, cn } from "@streamuilib/react";
import { ChevronLeft, ChevronRight, Sun, Undo2 } from "lucide-react";
import { useStore } from "../state/store.jsx";
import { ROLES, rolesOfTeam } from "../data/roles.js";
import {
  aliveNeighbors,
  byId,
  demonsOf,
  diedThisNight,
  inPlay,
  isAliveReally,
  isDemon,
  isDrunk,
  isImpaired,
  isRedHerring,
  nameOf,
  nightSteps,
  roleName,
  scriptOf,
  teamOf,
} from "../state/logic.js";
import { PlayerSelect, RoleChip, RoleSelect } from "./ui.jsx";
import { ImpairedNote, Instruction, ShowButton, SlotPicker } from "./nightUi.jsx";
import { BmrDawnNotes, BmrDuskNotes, BmrStepBody, GOON_TRIGGER_STEPS, LunaticDemonInfo, bmrMarks, bmrSlots, poCharged } from "./BmrNight.jsx";

const TB_SLOTS = {
  envenenador: ["target"],
  monje: ["target"],
  diablillo: ["target"],
  criador: ["target"],
  adivina: ["p1", "p2"],
  lavandera: ["p1", "p2"],
  bibliotecario: ["p1", "p2"],
  investigador: ["p1", "p2"],
};
const SLOT_LABEL = { target: "🎯", p1: "A", p2: "B", p3: "C" };
const slotLabel = (k) => SLOT_LABEL[k] ?? k.slice(1);

/** Jugadores a elegir en el paso (tocando la ronda). */
function slotsFor(state, step, d, n) {
  if (!step) return null;
  if (scriptOf(state) === "bmr" && !step.id.startsWith("_")) {
    const keys = bmrSlots(state, step, d, n);
    return keys.length ? keys : null;
  }
  return TB_SLOTS[step.id] ?? null;
}
const PING_TEAM = { lavandera: "civil", bibliotecario: "forastero", investigador: "minion" };

export function useNight() {
  const { state } = useStore();
  const n = state.night;
  const steps = useMemo(() => nightSteps(state, n), [state, n]);
  const savedNight = state.nights[n];
  // El paso se recuerda por id: la lista puede cambiar durante la noche (p. ej. si el Diablillo se mata).
  const savedStepIndex = savedNight?.stepId ? steps.findIndex((s) => s.id === savedNight.stepId) : -1;
  const idx = savedStepIndex >= 0 ? savedStepIndex : Math.min(savedNight?.step ?? 0, Math.max(steps.length - 1, 0));
  const data = savedNight?.data ?? {};
  return { n, steps, idx, step: steps[idx], data };
}

/**
 * Quiénes actúan en el paso. En un paso de Demonio, solo los Demonios vivos (tras un pase del Diablillo
 * el anterior sigue teniendo el rol, pero está muerto). En el reconocimiento del Mal, el Demonio y los Minions.
 */
function stepActors(state, step) {
  if (!step) return [];
  const holders = (step.holders ?? []).map((id) => byId(state, id)).filter(Boolean);
  if (step.id === "_minions") return [...demonsOf(state).filter(isAliveReally), ...holders];
  if (step.role && isDemon({ role: step.role })) return holders.filter(isAliveReally);
  return holders;
}

/** Marcas para la ronda durante la noche. */
export function nightDecorations(state, step, data) {
  const highlight = stepActors(state, step).map((p) => p.id);
  const selected = {};
  const marks = {};
  const add = (id, mark) => id && (marks[id] ??= []).push(mark);
  for (const k of slotsFor(state, step, data[step?.id] ?? {}, state.night) ?? []) {
    const id = data[step.id]?.[k];
    if (id) selected[id] = selected[id] ? `${selected[id]}${slotLabel(k)}` : slotLabel(k);
  }
  add(data.monje?.target, ["✝️", "Protegido por el Monje esta noche"]);
  add(data.diablillo?.target, ["😈", "Atacado por el Diablillo esta noche"]);
  if (scriptOf(state) === "bmr") bmrMarks(state, state.night, add);
  return { highlight, selected, marks };
}

export default function NightAssistant({ setPicker, onShow }) {
  const { state, dispatch } = useStore();
  const { n, steps, idx, step, data } = useNight();
  const [slot, setSlot] = useState(null);
  const d = data[step?.id] ?? {};
  const patch = (p) => dispatch({ type: "NIGHT_DATA", stepId: step.id, patch: p });

  const keys = slotsFor(state, step, d, n);
  const keysSig = keys?.join(",");

  // Slot activo para elegir jugadores tocando la ronda
  useEffect(() => {
    if (!keys || !step.active) return setSlot(null);
    const empty = keys.find((k) => !d[k]);
    setSlot(empty ?? keys[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step?.id, step?.active, keysSig]);

  const choose = (key, id) => {
    if (step.id === "diablillo" && d.resolved) return;
    if (d[`res_${key}`]) return; // ya se resolvió esa muerte: primero deshacer
    if (step.id === "envenenador") dispatch({ type: "POISON", targetId: id });

    // BMR: quién elige está sobrio al elegir; el Matón emborracha al primero que lo elige.
    const actor = (step.holders ?? []).map((h) => byId(state, h)).find(isAliveReally);
    let goonHit = false;
    if (scriptOf(state) === "bmr" && actor && GOON_TRIGGER_STEPS.has(step.id)) {
      const t = byId(state, id);
      const firstChoice = !state.nights[n]?.goon;
      if (t?.role === "goon" && t.alive && !isImpaired(t, state) && firstChoice) {
        const chooserIds = step.holders.filter((h) => isAliveReally(byId(state, h)));
        dispatch({ type: "GOON_CHOSEN", goonId: t.id, chooserIds, stepId: step.id });
        goonHit = true;
      }
    }
    // La sobriedad se decide con la 1ª elección del paso: corregir la elección no la re-evalúa
    // (si no, un toque equivocado —p. ej. el Pukka eligiéndose a sí mismo— contaminaría la corrección).
    const sober = !actor ? undefined : goonHit ? false : (d.sober ?? !isImpaired(actor, state));
    if (step.id === "pukka" && sober) dispatch({ type: "PUKKA_POISON", targetId: id });
    if (step.id === "po") dispatch({ type: "PO_ACT", mode: poCharged(state, d) ? "three" : "one" });

    patch({ [key]: id, ...(sober === undefined ? {} : { sober }) });
    const next = keys[keys.indexOf(key) + 1];
    setSlot(next ?? key);
  };

  useEffect(() => {
    if (!slot) return setPicker(null);
    setPicker(() => (id) => choose(slot, id));
    return () => setPicker(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot, step?.id, d.resolved, state.poisonTarget, state]);

  const go = (dir) => {
    let j = idx + dir;
    while (j > 0 && j < steps.length - 1 && !steps[j].active) j += dir;
    j = Math.max(0, Math.min(steps.length - 1, j));
    dispatch({ type: "NIGHT_GOTO", step: j, stepId: steps[j].id });
  };

  // Atajos de teclado: ← →
  useEffect(() => {
    const onKey = (e) => {
      const t = e.target;
      if (t.closest?.("input, select, textarea, dialog[open]")) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!step) return null;
  const holders = stepActors(state, step);
  const isLast = idx === steps.length - 1;

  return (
    <div className="flex flex-col gap-3">
      {/* Línea de pasos */}
      <div className="flex flex-wrap gap-1.5" role="list" aria-label="Orden de la noche">
        {steps.map((s, i) => (
          <button
            key={s.id}
            role="listitem"
            type="button"
            onClick={() => dispatch({ type: "NIGHT_GOTO", step: i, stepId: s.id })}
            title={s.skipReason ?? s.title}
            className={cn(
              "flex cursor-pointer items-center gap-1 border border-ink px-1.5 py-0.5 text-xs font-semibold",
              i === idx ? "bg-lime text-on-bright shadow-brutal-sm" : i < idx ? "bg-paper-sunken" : "bg-paper-raised",
              !s.active && "line-through opacity-45",
            )}
          >
            <span aria-hidden>{s.icon}</span>
            {s.title}
            {i < idx && s.active && " ✓"}
          </button>
        ))}
      </div>

      <Card tone={step.active ? "paper" : "paper"} className={cn(!step.active && "opacity-70")}>
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <CardTitle as="h2" className="text-2xl">
              <span aria-hidden>{step.icon}</span> {step.title}
            </CardTitle>
            <Badge tone="violet">
              {idx + 1}/{steps.length}
            </Badge>
          </div>
          {holders.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {holders.map((p) => (
                <HolderTag key={p.id} p={p} stepRole={step.role} state={state} />
              ))}
            </div>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {!step.active ? (
            <Alert tone="info" title={step.storyteller ? "No aplica" : "No se despierta"}>
              {step.skipReason ?? "Este paso no aplica esta noche."}
            </Alert>
          ) : (
            <StepBody step={step} d={d} patch={patch} slot={slot} setSlot={setSlot} choose={choose} onShow={onShow} holders={holders} n={n} />
          )}
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <Button variant="secondary" size="lg" onClick={() => go(-1)} disabled={idx === 0} aria-label="Paso anterior">
          <ChevronLeft />
        </Button>
        {isLast ? (
          <Button size="lg" className="flex-1" onClick={() => dispatch({ type: "START_DAY" })}>
            <Sun /> Comenzar Día {n}
          </Button>
        ) : (
          <Button size="lg" className="flex-1" onClick={() => go(1)}>
            Siguiente <ChevronRight />
          </Button>
        )}
      </div>
      <p className="text-center text-xs text-ink-muted">Atajos: ← → · Tocá los asientos de la ronda para elegir jugadores.</p>
    </div>
  );
}

function HolderTag({ p, stepRole, state }) {
  const drunkVersion = p.role === "borracho" && stepRole && p.drunkAs === stepRole;
  const bmrDrunk = scriptOf(state) === "bmr" && isDrunk(p, state);
  return (
    <span className={cn("inline-flex items-center gap-1 border border-ink px-2 py-0.5 text-sm font-bold", p.alive ? "bg-paper-raised" : "bg-paper-sunken line-through")}>
      {p.name}
      {(drunkVersion || bmrDrunk) && <Badge tone="violet">🍺 BORRACHO</Badge>}
      {p.poisoned && <Badge tone="lime">🧪 ENVENENADO</Badge>}
      {p.fakeDead ? "🧟" : !p.alive && "💀"}
    </span>
  );
}

function RegistrationNote({ state, kinds = ["recluso", "espia"] }) {
  const notes = [];
  if (kinds.includes("recluso") && inPlay(state, "recluso")) {
    notes.push(
      <>
        el <strong>Recluso</strong> puede registrarse como Minion/Demonio
      </>,
    );
  }
  if (kinds.includes("espia") && inPlay(state, "espia")) {
    notes.push(
      <>
        el <strong>Espía</strong> puede registrarse como Civil/Forastero
      </>,
    );
  }
  if (!notes.length) return null;
  return (
    <div className="text-xs text-ink-muted">
      {notes.map((note, index) => (
        <p key={index}>ℹ️ Recordá: {note}.</p>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------

function StepBody({ step, d, patch, slot, setSlot, choose, onShow, holders, n }) {
  const { state } = useStore();
  const alive = holders.filter((p) => p.alive);
  const sp = { state, d, slot, setSlot, choose };
  const bmr = scriptOf(state) === "bmr";

  switch (step.id) {
    case "_dusk": {
      const poisoned = state.players.filter((p) => p.poisoned);
      return (
        <>
          <Instruction>¡Todos los jugadores cierran los ojos!</Instruction>
          <ul className="list-disc pl-5 text-sm">
            {poisoned.length > 0 && <li>Envenenados ahora: {poisoned.map((p) => p.name).join(", ")}</li>}
            {n === 1 && <li>1ª noche: No hay asesinatos{bmr && inPlay(state, "pukka") ? " (el Pukka solo envenena)" : ""}.</li>}
            {bmr && <BmrDuskNotes state={state} />}
          </ul>
        </>
      );
    }

    case "_minions": {
      const demons = holders.filter(isDemon);
      const minions = holders.filter((p) => teamOf(p) === "minion");
      return (
        <>
          <Instruction>
            Despertá al Demonio (<b>{demons.map((p) => p.name).join(", ")}</b>) y a los Minions (<b>{minions.map((p) => p.name).join(", ")}</b>). Que se
            reconozcan entre sí.
          </Instruction>
          {inPlay(state, "lunatic") && <p className="text-xs text-ink-muted">🌀 Los Minions ven al Demonio real, no al Lunático.</p>}
          {state.players.length < 7 && <p className="text-xs text-ink-muted">ℹ️ Regla oficial: con 5-6 jugadores este paso suele omitirse. Decidís vos.</p>}
        </>
      );
    }

    case "_demon": {
      const bluffs = (state.demonBluffs ?? []).filter(Boolean);
      const lunatics = state.players.filter((p) => p.role === "lunatic");
      return (
        <>
          <Instruction>
            Despertá al Demonio. Mostrale 3 roles del Bien que no están en juego.
          </Instruction>
          <div className="grid gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center justify-between border border-ink bg-paper-sunken px-3 py-2">
                <span className="font-medium">{bluffs[i] ? <RoleChip roleId={bluffs[i]} /> : "Sin definir"}</span>
                <span className="text-sm text-ink-muted">Bluff {i + 1}</span>
              </div>
            ))}
          </div>
          {bmr && <LunaticDemonInfo state={state} />}
          <ShowButton
            onShow={onShow}
            content={{
              title: "Roles que NO están en juego",
              big: bluffs.length ? bluffs.map(roleName).join(" · ") : "No se definieron los 3 bluffs",
              lines: bmr ? lunatics.map((p) => `🌀 Lunático: ${p.name}`) : [],
            }}
          />
        </>
      );
    }

    case "_minion_bluffs": {
      const bluffs = (state.minionBluffs ?? []).filter(Boolean);
      return (
        <>
          <Instruction>Despertá a cada Minion por separado y mostrale 3 roles del Bien que no están en juego.</Instruction>
          <ShowButton
            onShow={onShow}
            content={{
              title: "Roles que NO están en juego",
              big: bluffs.length ? bluffs.map(roleName).join(" · ") : "No se definieron los 3 bluffs",
              lines: [],
            }}
          />
        </>
      );
    }

    case "envenenador": {
      return (
        <>
          <Instruction>Despertá al Envenenador.</Instruction>
          <SlotPicker {...sp} label="Envenena a" k="target" />
          {d.target && <Alert tone="success">🧪 {nameOf(state, d.target)} queda envenenado.<br /> (El veneno anterior se quitó.)</Alert>}
          <ImpairedNote players={alive} />
        </>
      );
    }

    case "monje": {
      const monkIds = holders.map((p) => p.id);
      return (
        <>
          <Instruction>Despertá al Monje. Que señale a un jugador (no a sí mismo) para protegerlo del Demonio.</Instruction>
          <SlotPicker {...sp} label="Protege a" k="target" filter={(p) => !monkIds.includes(p.id)} />
          <ImpairedNote players={alive} />
        </>
      );
    }

    case "_newdemon": {
      const p = byId(state, state.pendingNewDemon);
      return (
        <>
          <Instruction>
            Despertá a <b>{p?.name}</b> y mostrale que ahora es el <b>Diablillo</b>.
          </Instruction>
          <ShowButton onShow={onShow} content={{ title: "Ahora sos", big: "😈 Diablillo", lines: [] }} />
        </>
      );
    }

    case "diablillo":
      return <ImpStep {...sp} d={d} patch={patch} holders={holders} onShow={onShow} n={n} />;

    case "criador": {
      const target = byId(state, d.target);
      return (
        <>
          <Instruction>El Criador de Cuervos murió esta noche: despertalo.</Instruction>
          <SlotPicker {...sp} label="Elige a" k="target" />
          {target && (
            <div className="flex items-center justify-between gap-2">
              <span>
                Rol real: <RoleChip roleId={target.role} />
              </span>
              <ShowButton onShow={onShow} content={{ title: target.name, big: `${ROLES[target.role].icon} ${roleName(target.role)}`, lines: [] }} label="Mostrar" />
            </div>
          )}
          <RegistrationNote state={state} />
          <ImpairedNote players={holders} />
        </>
      );
    }

    case "empatica": {
      return (
        <>
          <Instruction>Despertá a la Empática.</Instruction>
          {alive.map((p) => {
            const nb = aliveNeighbors(state, p.id);
            return (
              <div key={p.id} className="flex flex-col gap-2 border border-ink bg-paper-sunken p-3">
                <div className="text-sm">
                  Vecinos vivos de {p.name}:
                  <ul className="list-disc pl-5">
                    {nb.map((x) => (
                      <li key={x.id}>
                        <b>{x.name} ({roleName(x.role)})</b>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
          <RegistrationNote state={state} />
          <ImpairedNote players={alive} />
        </>
      );
    }

    case "adivina": {
      const redHerringPlayers = state.players.filter((p) => isRedHerring(state, p));
      return (
        <>
          <Instruction>Despertá a la Adivina.</Instruction>
          {redHerringPlayers.length > 0 && (
            <div className="flex flex-col gap-2 border border-ink bg-paper-sunken p-3">
              <div className="text-sm">
                🔮 Falso positivo:
                {redHerringPlayers.map((p) => (
                  <div key={p.id}>
                    <b>{p.name} ({roleName(p.role)})</b>
                  </div>
                ))}
              </div>
            </div>
          )}
          <RegistrationNote state={state} kinds={["recluso"]} />
          <ImpairedNote players={alive} />
        </>
      );
    }

    case "sepulturero": {
      const ex = byId(state, state.lastExecution?.id);
      return (
        <>
          <Instruction>Despertá al Sepulturero. Mostrale la carta del rol del jugador ejecutado hoy.</Instruction>
          {ex && (
            <div className="flex items-center justify-between gap-2">
              <span>
                {ex.name}: <RoleChip roleId={ex.role} />
              </span>
              <ShowButton onShow={onShow} content={{ title: `${ex.name} era`, big: `${ROLES[ex.role].icon} ${roleName(ex.role)}`, lines: [] }} label="Mostrar" />
            </div>
          )}
          <RegistrationNote state={state} />
          <ImpairedNote players={alive} />
        </>
      );
    }

    case "espia":
      return (
        <>
          <Instruction>Despertá al Espía y mostrale el tablero.</Instruction>
        </>
      );

    case "chef": {
      return (
        <>
          <Instruction>Despertá al Chef.</Instruction>
          <RegistrationNote state={state} />
          <ImpairedNote players={alive} />
        </>
      );
    }

    case "lavandera":
    case "bibliotecario":
    case "investigador": {
      const team = PING_TEAM[step.id];
      const receiver = alive[0];
      const noneLib = step.id === "bibliotecario" && !state.players.some((p) => teamOf(p) === "forastero" && p.id !== receiver?.id) && !d.role;
      const roles = rolesOfTeam(team, scriptOf(state));
      const label = { civil: "CIVIL", forastero: "FORASTERO", minion: "MINION" }[team];
      return (
        <>
          <Instruction>
            Despertá al {ROLES[step.id].name}. Señalale 2 jugadores y mostrale la ficha de un {label}: uno de los dos lo tiene.
          </Instruction>
          {noneLib && <Alert tone="info">No hay forasteros en juego: mostrale <b>0</b>.</Alert>}
          <SlotPicker {...sp} label="Jugador A" k="p1" filter={(p) => p.id !== receiver?.id} />
          <SlotPicker {...sp} label="Jugador B" k="p2" filter={(p) => p.id !== receiver?.id} />
          <RoleSelect label="Rol a mostrar" roles={roles} value={d.role} onChange={(v) => patch({ role: v })} />
          {(d.p1 || d.p2) && (
            <p className="text-xs text-ink-muted">
              Reales: {[d.p1, d.p2].filter(Boolean).map((id) => `${nameOf(state, id)} = ${roleName(byId(state, id)?.role)}`).join(" · ")}
            </p>
          )}
          <ShowButton
            onShow={onShow}
            content={
              noneLib
                ? { title: "Forasteros en juego", big: "0", lines: [] }
                : { title: "Uno de ellos es", big: d.role ? `${ROLES[d.role].icon} ${roleName(d.role)}` : "—", lines: [[d.p1, d.p2].filter(Boolean).map((id) => nameOf(state, id)).join("  ·  ")] }
            }
          />
          <RegistrationNote state={state} kinds={step.id === "investigador" ? ["recluso"] : step.id === "lavandera" || step.id === "bibliotecario" ? ["espia"] : []} />
          <ImpairedNote players={alive} />
        </>
      );
    }

    case "_dawn": {
      const dead = diedThisNight(state, n);
      return (
        <>
          <Instruction>¡Pedí a todos que abran los ojos!<br /> Y anunciá quién murió. 🌹</Instruction>
          {n === 1 ? (
            <Alert tone="success">1ª noche: nadie muere.</Alert>
          ) : dead.length ? (
            <Alert tone="danger" title="Murieron esta noche">
              {dead.map((p) => p.name).join(", ")}
            </Alert>
          ) : (
            <Alert tone="success">Nadie murió esta noche.</Alert>
          )}
          {bmr && <BmrDawnNotes state={state} n={n} />}
        </>
      );
    }
    default:
      return bmr ? <BmrStepBody step={step} d={d} patch={patch} sp={sp} onShow={onShow} holders={holders} n={n} /> : null;
  }
}

// ---------------------------------------------------------------------------

function ImpStep({ state, d, slot, setSlot, choose, patch, holders, onShow, n }) {
  const { dispatch } = useStore();
  const imp = holders.find((p) => p.alive) ?? holders[0];
  const target = byId(state, d.target);
  const [redirect, setRedirect] = useState(null);
  const [newDemon, setNewDemon] = useState(null);

  if (!imp) return null;

  const monkData = state.nights[n]?.data?.monje;
  const monk = state.players.find((p) => p.role === "monje" && p.alive);
  let suggestion = null;
  let canDie = true;
  if (target) {
    if (isImpaired(imp, state)) {
      suggestion = "El Diablillo está envenenado: nadie muere.";
      canDie = false;
    } else if (target.id === imp.id) {
      suggestion = null;
    } else if (!target.alive) {
      suggestion = "Ese jugador ya está muerto.";
      canDie = false;
    } else if (monk && !isImpaired(monk, state) && monkData?.target === target.id) {
      suggestion = `Protegido por el Monje (${monk.name}): no muere.`;
      canDie = false;
    } else if (target.role === "soldado" && !target.poisoned) {
      suggestion = "Es el Soldado: no muere.";
      canDie = false;
    } else if (target.role === "alcalde" && !target.poisoned) {
      suggestion = "Es el Alcalde: podrías redirigir el ataque a otro jugador.";
    } else {
      suggestion = `${target.name} muere.`;
    }
  }

  const resolve = (victimId, text) => {
    if (victimId) dispatch({ type: "KILL", id: victimId, cause: "demonio" });
    patch({ resolved: true, victim: victimId ?? null, text });
  };

  if (d.resolved) {
    return (
      <>
        <Alert tone="warning" title="Ataque resuelto">
          {d.text}
        </Alert>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            if (d.victim && !byId(state, d.victim)?.alive) dispatch({ type: "TOGGLE_ALIVE", id: d.victim });
            patch({ resolved: false, victim: null, text: null, newDemon: null });
          }}
        >
          <Undo2 /> Deshacer {d.newDemon ? "(revisá roles a mano)" : ""}
        </Button>
      </>
    );
  }

  const minions = state.players.filter((p) => p.alive && teamOf(p) === "minion" && p.id !== imp.id);
  const sortedMinions = [...minions].sort((a, b) => (b.role === "mujer") - (a.role === "mujer"));

  return (
    <>
      <Instruction>Despertá al Diablillo.</Instruction>
      <SlotPicker state={state} d={d} slot={slot} setSlot={setSlot} choose={choose} label="Ataca a" k="target" />
      {monkData?.target && <p className="text-xs text-ink-muted">✝️ Monje protegió a {nameOf(state, monkData.target)}.</p>}
      {suggestion && <Alert tone={canDie ? "warning" : "info"}>{suggestion}</Alert>}

      {target && target.id === imp.id && !imp.poisoned ? (
        <div className="flex flex-col gap-2 border border-ink bg-pink-soft p-3">
          <span className="text-sm font-bold">¿Qué Minion se convierte en Diablillo?</span>
          <PlayerSelect state={state} label="Nuevo Diablillo" value={newDemon ?? sortedMinions[0]?.id} onChange={setNewDemon} filter={(p) => minions.includes(p)} showRole />
          <Button
            variant="pink"
            disabled={!minions.length}
            onClick={() => {
              const nd = newDemon ?? sortedMinions[0]?.id;
              dispatch({ type: "STARPASS", impId: imp.id, newId: nd });
              patch({ resolved: true, victim: imp.id, newDemon: nd, text: `${imp.name} se suicidó. ${nameOf(state, nd)} es el nuevo Diablillo.` });
            }}
          >
            Confirmar pase del Diablillo
          </Button>
          {!minions.length && <span className="text-sm">No hay Minions vivos.</span>}
        </div>
      ) : (
        target && (
          <div className="flex flex-wrap gap-2">
            {target.alive && (
              <Button variant={canDie ? "pink" : "secondary"} onClick={() => resolve(target.id, `${target.name} muere.`)}>
                💀 Muere {target.name}
              </Button>
            )}
            <Button variant={!canDie ? "pink" : "secondary"} onClick={() => resolve(null, "Nadie muere esta noche.")}>
              Nadie muere
            </Button>
          </div>
        )
      )}

      {target?.role === "alcalde" && !target.poisoned && (
        <div className="flex items-center gap-2">
          <PlayerSelect state={state} label="Redirigir a" value={redirect} onChange={setRedirect} filter={(p) => p.alive && p.id !== target.id} placeholder="— redirigir a —" className="flex-1" />
          <Button size="sm" disabled={!redirect} onClick={() => resolve(redirect, `Ataque al Alcalde redirigido: muere ${nameOf(state, redirect)}.`)}>
            Redirigir
          </Button>
        </div>
      )}
    </>
  );
}
