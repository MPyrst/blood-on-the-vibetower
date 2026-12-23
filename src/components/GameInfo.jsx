// Quién modera y dónde se juega: se guardan con la partida y salen en partidas.csv y jugadores.csv.
import { useId, useMemo, useState } from "react";
import { Input, cn } from "@streamuilib/react";
import { useStore } from "../state/store.jsx";
import { loadHistory } from "../state/history.js";

const FIELDS = [
  { field: "moderator", label: "Modera", placeholder: "Quién modera" },
  { field: "location", label: "Lugar", placeholder: "Dónde se juega" },
];

/** Valores de partidas anteriores: se sugieren para que se escriban siempre igual (si no, no se pueden agrupar). */
const pastValues = (field) =>
  [...new Set(loadHistory().map((g) => g[field]?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));

export function GameInfoFields({ className }) {
  const { state } = useStore();
  return (
    <div className={cn("grid gap-2 sm:grid-cols-2", className)}>
      {FIELDS.map((f) => (
        // La key reinicia el campo si el valor cambia desde afuera (otra pestaña, nueva partida).
        <GameInfoInput key={`${f.field}:${state[f.field] ?? ""}`} {...f} />
      ))}
    </div>
  );
}

/** Se guarda al salir del campo o con Enter, no en cada tecla: en la pantalla final cada cambio vuelve a guardar el historial. */
function GameInfoInput({ field, label, placeholder }) {
  const { state, dispatch } = useStore();
  const saved = state[field] ?? "";
  const [value, setValue] = useState(saved);
  const options = useMemo(() => pastValues(field), [field]);
  const listId = useId();
  const commit = () => {
    const v = value.trim();
    if (v !== saved) dispatch({ type: "SET", key: field, value: v });
    else if (v !== value) setValue(v);
  };
  return (
    <label className="flex flex-col gap-1 text-sm font-semibold">
      {label}
      <Input
        value={value}
        placeholder={placeholder}
        list={listId}
        autoComplete="off"
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="h-10"
      />
      <datalist id={listId}>
        {options.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </label>
  );
}
