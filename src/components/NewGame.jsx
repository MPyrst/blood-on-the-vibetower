import { useState } from "react";
import { Alert, Button } from "@streamuilib/react";
import { useStore } from "../state/store.jsx";
import { scriptOf } from "../state/logic.js";
import { ScriptOptions } from "./ui.jsx";

/** Nueva partida: se elige el guion y si se conserva la ronda. */
export function NewGameForm({ onDone, onCancel }) {
  const { state, dispatch } = useStore();
  const [script, setScript] = useState(() => scriptOf(state));
  const start = (keepPlayers) => {
    dispatch({ type: "NEW_GAME", keepPlayers, script });
    onDone?.();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Guion de la próxima partida</span>
        <ScriptOptions value={script} onChange={setScript} />
      </div>
      {state.phase === "game" && (
        <Alert tone="warning">La partida en curso no terminó: no se guarda en el historial. Para guardarla, primero usá 🏁 Terminar.</Alert>
      )}
      <p className="text-sm">
        <b>Misma ronda</b> conserva los nombres de los jugadores y el orden de asientos (después podés reacomodarlos).
        <br />
        <b>Borrar todo</b> vuelve a cargar la ronda desde cero.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button disabled={!state.players.length} onClick={() => start(true)}>
          Misma ronda
        </Button>
        <Button variant="pink" onClick={() => start(false)}>
          Borrar todo
        </Button>
      </div>
    </div>
  );
}
