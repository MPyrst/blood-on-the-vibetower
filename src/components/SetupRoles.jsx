import { Alert, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@streamuilib/react";
import { ArrowLeft, ArrowRight, Dices, Eraser, Play, Shuffle, Undo2 } from "lucide-react";
import { useStore } from "../state/store.jsx";
import { ROLES, SCRIPTS, distribution, distributionsFor, rolesOfTeam, scriptRoleIds } from "../data/roles.js";
import { goodRolesNotInPlay, holdersOf, inPlay, isGood, pick, scriptOf, shuffle } from "../state/logic.js";
import SeatCircle from "./SeatCircle.jsx";
import { CountPill, PlayerSelect, RoleChip, RoleGrid, RoleSelect, TeamBadge } from "./ui.jsx";

const STEPS = [
  { id: "bag", label: "Bolsa" },
  { id: "assign", label: "Asignar" },
  { id: "extras", label: "Preparar" },
];

export default function SetupRoles({ settings }) {
  const { state, dispatch } = useStore();
  const step = state.setupStep;
  const set = (key, value) => dispatch({ type: "SET", key, value });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onClick={() => set("phase", "seats")}>
          <ArrowLeft /> Ronda
        </Button>
        {STEPS.map((s, i) => (
          <Button key={s.id} size="sm" variant={step === s.id ? "primary" : "secondary"} onClick={() => set("setupStep", s.id)}>
            {i + 2} · {s.label}
          </Button>
        ))}
      </div>
      {step === "bag" && <BagStep />}
      {step === "assign" && <AssignStep settings={settings} />}
      {step === "extras" && <ExtrasStep />}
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
  const needsDrunkToken = state.bag.includes("borracho") && !state.drunkToken;
  const civilsNotInBag = rolesOfTeam("civil", script).filter((r) => !state.bag.includes(r));
  const bagDemon = state.bag.find((r) => ROLES[r].team === "demonio");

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
          <CardTitle as="h2">2 · Armar la bolsa de roles · {SCRIPTS[script].name}</CardTitle>
          <CardDescription>
            Elegí los {n} roles que van a la bolsa.{" "}
            {bmr
              ? "Elegí 1 Demonio. Con el Padrino se agrega o se quita 1 forastero (vos elegís). El Lunático saca una ficha de Demonio."
              : "Con el Barón se agregan 2 forasteros y se quitan 2 civiles."}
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
            <CardTitle>Distribución para {n} jugadores</CardTitle>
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
              <CardTitle>🍺 Ficha del Borracho</CardTitle>
              <CardDescription>¿Qué ficha de CIVIL (que no está en la bolsa) va a sacar el Borracho creyendo que es suya?</CardDescription>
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

        {!bagDemon && state.bag.length > 0 && <Alert tone="warning">Falta el Demonio en la bolsa.</Alert>}
        {state.bag.length === n && !ok && <Alert tone="warning">La bolsa no coincide con la tabla. Podés seguir igual si es a propósito.</Alert>}

        <Button
          size="lg"
          disabled={state.bag.length !== n || !bagDemon || needsDrunkToken}
          onClick={() => dispatch({ type: "SET", key: "setupStep", value: "assign" })}
        >
          Siguiente: asignar <ArrowRight />
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function AssignStep({ settings }) {
  const { state, dispatch } = useStore();
  const current = state.players[state.assignIndex] ?? state.players[0];
  const owner = (r) => state.players.find((p) => p.role === r);
  const assigned = state.players.filter((p) => p.role).length;
  const all = assigned === state.players.length;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_440px]">
      <div className="min-w-0">
        <SeatCircle
          state={state}
          selected={current ? { [current.id]: "ahora" } : {}}
          onSeatClick={(id) => dispatch({ type: "SET", key: "assignIndex", value: state.players.findIndex((p) => p.id === id) })}
          onMove={(fromId, toId) => dispatch({ type: "MOVE_PLAYER", fromId, toId, mode: settings.moveMode })}
        >
          <div className="text-3xl font-black">
            {assigned}/{state.players.length}
          </div>
          <div className="text-sm text-ink-muted">roles asignados</div>
        </SeatCircle>
      </div>

      <div className="flex flex-col gap-4">
        <Card tone="lime">
          <CardHeader>
            <CardTitle as="h2">
              Asiento {state.assignIndex + 1}: {current?.name}
            </CardTitle>
            <CardDescription>
              ¿Qué ficha sacó? Al elegirla se pasa al siguiente jugador de la ronda. Tocá un asiento para corregirlo.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {current?.role && (
              <div className="flex items-center justify-between gap-2 border-2 border-ink bg-paper-raised p-2">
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
              isActive={(r) => current?.role === r}
              isDisabled={(r) => owner(r) && owner(r).id !== current?.id}
              onPick={(r) => current && dispatch({ type: "ASSIGN", playerId: current.id, roleId: r })}
              labelFor={(r) => {
                if (r === "borracho" && state.drunkToken) return `${ROLES[state.drunkToken].name} → Borracho`;
                const demon = state.bag.find((x) => ROLES[x].team === "demonio");
                if (r === "lunatic" && demon) return `${ROLES[demon].name} → Lunático`;
                return ROLES[r].name;
              }}
              subFor={(r) => (owner(r) ? `✓ ${owner(r).name}` : null)}
            />
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-2">
          <Button variant="blue" onClick={() => dispatch({ type: "AUTO_ASSIGN" })} disabled={all}>
            <Dices /> Repartir el resto al azar
          </Button>
        </div>
        <Button size="lg" disabled={!all} onClick={() => dispatch({ type: "SET", key: "setupStep", value: "extras" })}>
          Siguiente: preparar <ArrowRight />
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function ExtrasStep() {
  const { state, dispatch } = useStore();
  const set = (key, value) => dispatch({ type: "SET", key, value });
  const notInPlay = goodRolesNotInPlay(state);
  const hasFT = holdersOf(state, "adivina").length > 0;
  const hasBuchon = inPlay(state, "buchon");
  const grandmother = holdersOf(state, "grandmother")[0];
  const grandchildCandidates = state.players.filter((p) => p.id !== grandmother?.id && isGood(p));
  const redHerringCandidates = state.players.filter((p) => p.role !== "diablillo" && isGood(p));

  const suggestBluffs = (key) => set(key, shuffle(notInPlay).slice(0, 3));
  const setBluff = (key, i, v) => {
    const arr = [...(state[key] ?? [])];
    arr[i] = v;
    set(key, arr);
  };

  const missing = [];
  if (hasFT && !state.redHerring) missing.push("el falso positivo de la Adivina");
  if ((state.demonBluffs ?? []).filter(Boolean).length < 3) missing.push("los 3 roles para el Demonio");
  if (hasBuchon && (state.minionBluffs ?? []).filter(Boolean).length < 3) missing.push("los 3 roles del Buchón");
  if (grandmother && !state.grandchild) missing.push("el nieto de la Abuela");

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
            roles={notInPlay.filter((r) => r === state[key]?.[i] || !(state[key] ?? []).includes(r))}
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
        {hasFT && (
          <Card tone="blue">
            <CardHeader>
              <CardTitle>🔮 Falso positivo de la Adivina</CardTitle>
              <CardDescription>Un jugador (que no es el Demonio) que la Adivina verá como Demonio toda la partida.</CardDescription>
            </CardHeader>
            <CardContent className="flex gap-2">
              <PlayerSelect
                state={state}
                label="Falso positivo"
                filter={(p) => p.role !== "diablillo"}
                value={state.redHerring}
                onChange={(v) => set("redHerring", v)}
                className="flex-1"
              />
              <Button size="icon" variant="secondary" aria-label="Elegir al azar" onClick={() => set("redHerring", pick(redHerringCandidates)?.id ?? null)}>
                <Shuffle />
              </Button>
            </CardContent>
          </Card>
        )}
        {grandmother && (
          <Card tone="blue">
            <CardHeader>
              <CardTitle>👵 Nieto de la Abuela</CardTitle>
              <CardDescription>Un jugador bueno (Civil o Forastero). La Abuela lo conoce desde la 1ª noche; si el Demonio lo mata, ella también muere.</CardDescription>
            </CardHeader>
            <CardContent className="flex gap-2">
              <PlayerSelect
                state={state}
                label="Nieto"
                filter={(p) => grandchildCandidates.includes(p)}
                value={state.grandchild}
                onChange={(v) => set("grandchild", v)}
                className="flex-1"
              />
              <Button size="icon" variant="secondary" aria-label="Elegir al azar" onClick={() => set("grandchild", pick(grandchildCandidates)?.id ?? null)}>
                <Shuffle />
              </Button>
            </CardContent>
          </Card>
        )}
        {bluffEditor("demonBluffs", "😈 Roles para el Demonio", "3 roles buenos que NO están en juego. Se muestran al Demonio la 1ª noche para que se haga pasar.", "pink")}
        {hasBuchon &&
          bluffEditor("minionBluffs", "🗣️ Roles del Buchón (para Minions)", "3 roles buenos que no están en juego, que se informan a cada Minion la 1ª noche.", "orange")}
      </div>

      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Resumen del grimorio</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="flex flex-col gap-1">
              {state.players.map((p, i) => (
                <li key={p.id} className="flex items-center justify-between gap-2 border-b border-ink/15 py-1 text-sm">
                  <span>
                    <span className="font-bold text-ink-muted">{i + 1}.</span> {p.name}
                  </span>
                  <span className="flex items-center gap-2">
                    <RoleChip roleId={p.role} />
                    {["borracho", "lunatic"].includes(p.role) && <span className="text-xs text-ink-muted">(cree: {ROLES[p.drunkAs]?.name ?? "?"})</span>}
                    <TeamBadge team={ROLES[p.role]?.team} />
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-3 flex gap-3 text-sm font-semibold">
              <span className="text-ink">Buenos: {state.players.filter(isGood).length}</span>
              <span>Malos: {state.players.filter((p) => !isGood(p)).length}</span>
            </div>
          </CardContent>
        </Card>
        {missing.length > 0 && <Alert tone="info">Falta definir: {missing.join(", ")}. Podés empezar igual.</Alert>}
        <Button size="lg" onClick={() => dispatch({ type: "START_GAME" })}>
          <Play /> Comenzar partida (Noche 1)
        </Button>
      </div>
    </div>
  );
}

