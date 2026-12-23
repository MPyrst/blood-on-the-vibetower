import { Alert, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@streamuilib/react";
import { ArrowRight, Dices, Eraser, Play, Shuffle, Undo2 } from "lucide-react";
import { useStore } from "../state/store.jsx";
import { ROLES, SCRIPTS, distribution, distributionsFor, rolesOfTeam, scriptRoleIds } from "../data/roles.js";
import { UNBLUFFABLE, goodRolesNotInPlay, isGood, pick, scriptOf, shuffle } from "../state/logic.js";
import SeatCircle from "./SeatCircle.jsx";
import { CountPill, RoleChip, RoleGrid, RoleSelect } from "./ui.jsx";
import { GameInfoFields } from "./GameInfo.jsx";

const STEPS = [
  { id: "bag", label: "Set-up" },
  { id: "extras", label: "Preparar roles" },
  { id: "assign", label: "Asignar roles" },
];

/** Demonio de la bolsa (el que cree ser el Lunático). */
const bagDemonOf = (bag) => bag.find((r) => ROLES[r].team === "demonio");

/** Roles buenos de la bolsa, salvo `except` (candidatos a falso positivo de la Adivina o a nieto de la Abuela). */
const goodBagRoles = (bag, except) => bag.filter((r) => r !== except && isGood({ role: r }));

/**
 * Estado de la preparación. Todo lo que elige el Moderador se define antes de repartir los roles,
 * así que lo que depende de un jugador (falso positivo, nieto) se elige por rol.
 */
function setupStatus(state) {
  const { bag } = state;
  const needsDrunkToken = bag.includes("borracho") && (!state.drunkToken || bag.includes(state.drunkToken));
  const bagReady = bag.length === state.players.length && !!bagDemonOf(bag) && !needsDrunkToken;

  const redHerringCandidates = goodBagRoles(bag, "adivina");
  const grandchildCandidates = goodBagRoles(bag, "grandmother");
  const missingRedHerring = bag.includes("adivina") && !redHerringCandidates.includes(state.redHerring);
  const missingGrandchild = bag.includes("grandmother") && !grandchildCandidates.includes(state.grandchildRole);
  const missingDemonBluffs = (state.demonBluffs ?? []).filter(Boolean).length < 3;
  const missingMinionBluffs = bag.includes("buchon") && (state.minionBluffs ?? []).filter(Boolean).length < 3;

  const missing = [];
  if (missingRedHerring) missing.push("el falso positivo de la Adivina");
  if (missingGrandchild) missing.push("el nieto de la Abuela");
  if (missingDemonBluffs) missing.push("los 3 roles para el Demonio");
  if (missingMinionBluffs) missing.push("los 3 roles del Buchón");

  return {
    bagReady,
    prepared: bagReady && missing.length === 0,
    missing,
    missingRedHerring,
    missingGrandchild,
    missingBluffs: missingDemonBluffs || missingMinionBluffs,
    redHerringCandidates,
    grandchildCandidates,
  };
}

export default function SetupRoles({ settings, onNewGame }) {
  const { state, dispatch } = useStore();
  const step = state.setupStep;
  const set = (key, value) => dispatch({ type: "SET", key, value });
  const { bagReady, prepared } = setupStatus(state);
  // Con la bolsa ya armada, volver a la ronda o al Set-up implica empezar una nueva partida.
  const pastBag = step === "extras" || step === "assign";

  const isDisabled = (id) =>
    (step === "bag" && id === "assign") || (step === "bag" && id === "extras" && !bagReady) || (step === "extras" && id === "assign" && !prepared);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onClick={() => (pastBag ? onNewGame() : set("phase", "seats"))}>
          1 · Ronda de jugadores
        </Button>
        {STEPS.map((s, i) => (
          <Button
            key={s.id}
            size="sm"
            variant={step === s.id ? "primary" : "secondary"}
            disabled={isDisabled(s.id)}
            onClick={() => (pastBag && s.id === "bag" ? onNewGame() : set("setupStep", s.id))}
          >
            {i + 2} · {s.label}
          </Button>
        ))}
      </div>
      {step === "bag" && <BagStep />}
      {step === "extras" && <ExtrasStep />}
      {step === "assign" && <AssignStep settings={settings} />}
    </div>
  );
}

// ---------------------------------------------------------------------------

function BagStep() {
  const { state, dispatch } = useStore();
  const n = state.players.length;
  const script = scriptOf(state);
  const bmr = script === "bmr";
  const counts = { civil: 0, forastero: 0, minion: 0, demonio: 0 };
  for (const r of state.bag) counts[ROLES[r].team]++;
  const dists = distributionsFor(n, state.bag, script);
  const matches = (d) => Object.keys(counts).every((t) => counts[t] === d[t]);
  const dist = dists.find(matches) ?? dists[0];
  const ok = dists.some(matches);
  const { bagReady } = setupStatus(state);
  const civilsNotInBag = rolesOfTeam("civil", script).filter((r) => !state.bag.includes(r));
  const bagDemon = bagDemonOf(state.bag);

  const randomBag = () => {
    const minions = shuffle(rolesOfTeam("minion", script)).slice(0, distribution(n).minion);
    const d = pick(distributionsFor(n, minions, script));
    const forasteros = shuffle(rolesOfTeam("forastero", script)).slice(0, d.forastero);
    const civiles = shuffle(rolesOfTeam("civil", script)).slice(0, d.civil);
    const demon = pick(rolesOfTeam("demonio", script));
    const bag = [demon, ...minions, ...forasteros, ...civiles];
    dispatch({ type: "SET", key: "bag", value: bag });
    const free = rolesOfTeam("civil", script).filter((r) => !bag.includes(r));
    dispatch({ type: "SET", key: "drunkToken", value: bag.includes("borracho") ? pick(free) : null });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Card>
        <CardHeader>
          <CardTitle as="h2">2 · Selección de roles · {SCRIPTS[script].name}</CardTitle>
          <CardDescription>
            Elegí los {n} roles que van a estar presentes.{" "}
            {bmr
              ? "Elegí 1 DEMONIO. Con el Padrino se agrega o se quita 1 FORASTERO (vos elegís). El Lunático saca una ficha de Demonio."
              : "Con el Barón se agregan 2 FORASTEROS y se quitan 2 CIVILES."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RoleGrid
            roles={scriptRoleIds(script)}
            isActive={(r) => state.bag.includes(r)}
            onPick={(r) => dispatch({ type: "BAG_TOGGLE", roleId: r })}
            subFor={(r) =>
              r === "borracho" && state.drunkToken
                ? `como ${ROLES[state.drunkToken].name}`
                : r === "lunatic" && bagDemon
                  ? `cree ser ${ROLES[bagDemon].name}`
                  : null
            }
          />
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <Card tone={ok ? "lime" : "paper"}>
          <CardHeader>
            <CardTitle>Set-Up para {n} jugadores</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="grid grid-cols-4 gap-2">
              <CountPill label="Civ" value={counts.civil} expected={dist.civil} />
              <CountPill label="For" value={counts.forastero} expected={dist.forastero} />
              <CountPill label="Min" value={counts.minion} expected={dist.minion} />
              <CountPill label="Dem" value={counts.demonio} expected={dist.demonio} />
            </div>
            <div className="text-sm text-ink-muted">
              En la bolsa: {state.bag.length} / {n}
              {dists.length > 1 && ` · Con el Padrino: ${dists.map((d) => d.forastero).join(" o ")} forasteros`}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="blue" size="sm" onClick={randomBag}>
                <Dices /> Bolsa al azar
              </Button>
              <Button variant="secondary" size="sm" onClick={() => (dispatch({ type: "SET", key: "bag", value: [] }), dispatch({ type: "SET", key: "drunkToken", value: null }))}>
                <Eraser /> Vaciar
              </Button>
            </div>
          </CardContent>
        </Card>

        {state.bag.includes("borracho") && (
          <Card tone="violet">
            <CardHeader>
              <CardTitle>🍺 Borracho</CardTitle>
              <CardDescription>¿Qué rol de CIVIL (que no está presente en el set-up) va a sacar el Borracho creyendo que es su rol?</CardDescription>
            </CardHeader>
            <CardContent className="flex gap-2">
              <RoleSelect
                label="Civil que cree ser el Borracho"
                roles={civilsNotInBag}
                value={state.drunkToken}
                onChange={(v) => dispatch({ type: "SET", key: "drunkToken", value: v })}
                className="flex-1"
              />
              <Button size="icon" variant="secondary" aria-label="Sugerir civil" onClick={() => dispatch({ type: "SET", key: "drunkToken", value: pick(civilsNotInBag) })}>
                <Shuffle />
              </Button>
            </CardContent>
          </Card>
        )}

        {state.bag.length === n && !ok && <Alert tone="warning">La bolsa no coincide con la tabla. Podés seguir igual si es a propósito.</Alert>}

        <Button size="lg" disabled={!bagReady} onClick={() => dispatch({ type: "SET", key: "setupStep", value: "extras" })}>
          Siguiente <ArrowRight />
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

/** Tarjeta para elegir por rol a un jugador del Bien (falso positivo de la Adivina, nieto de la Abuela). */
function GoodRoleChoice({ title, description, label, roles, value, onChange, tone = "blue" }) {
  return (
    <Card tone={tone}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex gap-2">
        <div className="flex-1">
          <RoleSelect label={label} roles={roles} value={value} onChange={onChange} />
        </div>
        <Button size="icon" variant="secondary" aria-label="Elegir al azar" disabled={!roles.length} onClick={() => onChange(pick(roles) ?? null)}>
          <Shuffle />
        </Button>
      </CardContent>
    </Card>
  );
}

function ExtrasStep() {
  const { state, dispatch } = useStore();
  const set = (key, value) => dispatch({ type: "SET", key, value });
  const { prepared, redHerringCandidates, grandchildCandidates } = setupStatus(state);
  const bluffPool = goodRolesNotInPlay(state).filter((r) => !UNBLUFFABLE.includes(r));

  const suggestBluffs = (key) => set(key, shuffle(bluffPool).slice(0, 3));
  const setBluff = (key, i, v) => {
    const arr = [...(state[key] ?? [])];
    arr[i] = v;
    set(key, arr);
  };

  const bluffEditor = (key, title, desc, tone) => (
    <Card tone={tone}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{desc}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {[0, 1, 2].map((i) => (
          <RoleSelect
            key={i}
            label={`${title} ${i + 1}`}
            roles={bluffPool.filter((r) => r === state[key]?.[i] || !(state[key] ?? []).includes(r))}
            value={state[key]?.[i]}
            onChange={(v) => setBluff(key, i, v)}
          />
        ))}
        <Button size="sm" variant="secondary" onClick={() => suggestBluffs(key)}>
          <Shuffle /> Sugerir 3 al azar
        </Button>
      </CardContent>
    </Card>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
        {state.bag.includes("adivina") && (
          <GoodRoleChoice
            title="🔮 Falso positivo de la Adivina"
            description="Un jugador del equipo del Bien, que la Adivina verá como Falso Positivo toda la partida."
            label="Falso positivo"
            roles={redHerringCandidates}
            value={state.redHerring}
            onChange={(v) => set("redHerring", v)}
          />
        )}
        {state.bag.includes("grandmother") && (
          <GoodRoleChoice
            title="👵 Nieto de la Abuela"
            description="Un jugador del equipo del Bien. La Abuela lo conoce desde la 1ª noche; si el Demonio lo mata, ella también muere."
            label="Nieto de la Abuela"
            roles={grandchildCandidates}
            value={state.grandchildRole}
            onChange={(v) => set("grandchildRole", v)}
          />
        )}
        {bluffEditor("demonBluffs", "😈 Roles (bluffs) para el Demonio", "3 roles del equipo del Bien que NO están en juego. Se muestran al Demonio la 1ª noche.", "pink")}
        {state.bag.includes("buchon") &&
          bluffEditor("minionBluffs", "🗣️ Roles (bluffs) para los Minions (efecto Buchón)", "3 roles del equipo del Bien que NO están en juego. Se muestran a cada Minion la 1ª noche.", "orange")}
      </div>

      <div className="flex flex-col gap-4">
        <Button size="lg" disabled={!prepared} onClick={() => set("setupStep", "assign")}>
          Siguiente <ArrowRight />
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function AssignStep({ settings }) {
  const { state, dispatch } = useStore();
  const set = (key, value) => dispatch({ type: "SET", key, value });
  const current = state.players[state.assignIndex] ?? state.players[0];
  const owner = (r) => state.players.find((p) => p.role === r);
  const assigned = state.players.filter((p) => p.role).length;
  const all = assigned === state.players.length;
  const { missing, missingRedHerring, missingGrandchild, missingBluffs, redHerringCandidates, grandchildCandidates } = setupStatus(state);
  const bagDemon = bagDemonOf(state.bag);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_500px]">
      <div className="min-w-0 lg:mt-0 lg:[&>div]:max-h-[calc(100dvh-100px)]">
        <SeatCircle
          state={state}
          colorByTeam
          selected={current ? { [current.id]: "ahora" } : {}}
          onSeatClick={(id) => set("assignIndex", state.players.findIndex((p) => p.id === id))}
          onMove={(fromId, toId) => dispatch({ type: "MOVE_PLAYER", fromId, toId, mode: settings.moveMode })}
        >
          <div className="text-3xl font-black">
            {assigned}/{state.players.length}
          </div>
          <div className="text-sm text-ink-muted">roles asignados</div>
        </SeatCircle>
      </div>

      <div className="flex flex-col gap-4 lg:-mt-5">
        <Card tone="lime">
          <CardHeader>
            <CardTitle as="h2">
              Asiento {state.assignIndex + 1}: {current?.name}
            </CardTitle>
            <CardDescription>
              {all ? "¡Roles asignados! Si es necesario, tocá un asiento para modificarlo." : "Al asignar un rol, se pasa al siguiente jugador de la ronda."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {current?.role && (
              <div className="flex items-center justify-between gap-2 border border-ink bg-paper-raised p-2">
                <span>
                  Tiene: <RoleChip roleId={current.role} />
                  {["borracho", "lunatic"].includes(current.role) && current.drunkAs && <span className="text-sm"> (cree ser {ROLES[current.drunkAs].name})</span>}
                </span>
                <Button size="sm" variant="secondary" onClick={() => dispatch({ type: "UNASSIGN", playerId: current.id })}>
                  <Undo2 /> Quitar
                </Button>
              </div>
            )}
            <RoleGrid
              roles={state.bag}
              colorByTeam
              isActive={(r) => current?.role === r}
              isDisabled={(r) => owner(r) && owner(r).id !== current?.id}
              onPick={(r) => current && dispatch({ type: "ASSIGN", playerId: current.id, roleId: r })}
              labelFor={(r) =>
                r === "borracho" && state.drunkToken
                  ? `Borracho (${ROLES[state.drunkToken].name})`
                  : r === "lunatic" && bagDemon
                    ? `Lunático (${ROLES[bagDemon].name})`
                    : ROLES[r].name
              }
              subFor={(r) => (owner(r) ? `✓ ${owner(r).name}` : null)}
            />
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-2">
          <Button variant="blue" onClick={() => dispatch({ type: "AUTO_ASSIGN" })} disabled={all}>
            <Dices /> Repartir el resto al azar
          </Button>
        </div>

        {missingRedHerring && (
          <Alert tone="warning">
            {state.redHerring ? "El falso positivo seleccionado ya no es válido. Elegí otro rol:" : "Todavía no elegiste el falso positivo de la Adivina:"}
            <RoleSelect label="Falso positivo" roles={redHerringCandidates} value={state.redHerring} onChange={(v) => set("redHerring", v)} />
          </Alert>
        )}
        {missingGrandchild && (
          <Alert tone="warning">
            {state.grandchildRole ? "El nieto seleccionado ya no es válido. Elegí otro rol:" : "Todavía no elegiste el nieto de la Abuela:"}
            <RoleSelect label="Nieto de la Abuela" roles={grandchildCandidates} value={state.grandchildRole} onChange={(v) => set("grandchildRole", v)} />
          </Alert>
        )}
        {missingBluffs && <Alert tone="warning">Faltan los bluffs: elegilos en «3 · Preparar roles».</Alert>}

        <Card>
          <CardHeader className="pb-2">
            <CardTitle as="h2">Datos de la partida</CardTitle>
            <CardDescription>Opcional. Salen en las métricas; se pueden corregir al terminar.</CardDescription>
          </CardHeader>
          <CardContent>
            <GameInfoFields />
          </CardContent>
        </Card>

        <Button size="lg" disabled={!all || missing.length > 0} onClick={() => dispatch({ type: "START_GAME" })}>
          <Play /> Comenzar partida (Noche 1)
        </Button>
      </div>
    </div>
  );
}
