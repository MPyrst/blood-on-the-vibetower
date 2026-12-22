import { Badge, Select, cn } from "@streamuilib/react";
import { ROLES, SCRIPTS, SCRIPT_IDS, TEAMS, TEAM_ORDER, ROLE_IDS } from "../data/roles.js";

/** Fondo y texto con el color de un tipo de rol (civil, forastero, minion, demonio). */
export const teamStyle = (team) => (team ? { backgroundColor: TEAMS[team].color, color: TEAMS[team].text } : undefined);

export function TeamBadge({ team, className }) {
  if (!team) return null;

  return (
    <Badge className={className} style={teamStyle(team)}>
      {TEAMS[team].label}
    </Badge>
  );
}

/** Botones para elegir el guion (Trouble Brewing o Bad Moon Rising). */
export function ScriptOptions({ value, onChange, className }) {
  return (
    <div className={cn("grid grid-cols-2 gap-2", className)}>
      {SCRIPT_IDS.map((id) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={cn(
            "flex cursor-pointer flex-col items-start border border-ink px-2 py-2 text-left shadow-brutal-sm",
            value === id ? "bg-lime text-on-bright" : "bg-paper-raised",
          )}
        >
          <span className="font-black">
            <span aria-hidden>{SCRIPTS[id].icon}</span> {SCRIPTS[id].name}
          </span>
          <span className="text-xs">{SCRIPTS[id].subtitle}</span>
        </button>
      ))}
    </div>
  );
}

export function RoleChip({ roleId, className, showTeam = false }) {
  if (!roleId) return <span className="text-ink-muted">—</span>;
  const r = ROLES[roleId];
  return (
    <span className={cn("inline-flex items-center gap-1 font-semibold", className)}>
      <span aria-hidden>{r.icon}</span>
      {r.name}
      {showTeam && <TeamBadge team={r.team} className="ml-1" />}
    </span>
  );
}

export function PlayerSelect({ state, value, onChange, label, filter = () => true, placeholder = "— elegir jugador —", className, showRole = false }) {
  return (
    <Select
      aria-label={label}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
      frameClassName={className}
      className="h-10"
    >
      <option value="">{placeholder}</option>
      {state.players.filter(filter).map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}{showRole && p.role ? ` - (${ROLES[p.role]?.name ?? p.role})` : ""}
          {p.alive ? "" : " 💀"}
        </option>
      ))}
    </Select>
  );
}

export function RoleSelect({ value, onChange, label, roles = ROLE_IDS, placeholder = "— elegir rol —", className }) {
  return (
    <Select aria-label={label} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} frameClassName={className} className="h-10">
      <option value="">{placeholder}</option>
      {TEAM_ORDER.map((t) => {
        const list = roles.filter((r) => ROLES[r].team === t);
        if (!list.length) return null;
        return (
          <optgroup key={t} label={TEAMS[t].plural}>
            {list.map((r) => (
              <option key={r} value={r}>
                {ROLES[r].icon} {ROLES[r].name}
              </option>
            ))}
          </optgroup>
        );
      })}
    </Select>
  );
}

/** Grilla de botones de rol, agrupada por equipo. */
export function RoleGrid({ roles = ROLE_IDS, isActive, isDisabled, onPick, labelFor, subFor, colorByTeam = false }) {
  return (
    <div className="flex flex-col gap-3">
      {TEAM_ORDER.map((t) => {
        const list = roles.filter((r) => ROLES[r].team === t);
        if (!list.length) return null;
        return (
          <div key={t}>
            <div className="mb-1.5 flex items-center gap-2 text-xs font-bold tracking-wide uppercase">
              <TeamBadge team={t} />
            </div>
            <div className="grid grid-cols-4 gap-2">
              {list.map((r) => {
                const active = isActive?.(r);
                const disabled = isDisabled?.(r);
                return (
                  <button
                    key={r}
                    type="button"
                    disabled={disabled}
                    onClick={() => onPick(r)}
                    title={ROLES[r].ability}
                    className={cn(
                      "flex min-h-12 cursor-pointer flex-col items-start justify-center border border-ink px-2 py-1.5 text-left text-sm font-semibold shadow-brutal-sm transition-[translate,box-shadow] duration-100",
                      "hover:-translate-x-px hover:-translate-y-px hover:shadow-brutal active:translate-x-0.5 active:translate-y-0.5 active:shadow-none",
                      "disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none disabled:hover:translate-0",
                      !active && !colorByTeam && "bg-paper-raised",
                    )}
                    style={active || colorByTeam ? teamStyle(t) : undefined}
                  >
                    <span>
                      <span aria-hidden>{ROLES[r].icon}</span> {labelFor ? labelFor(r) : ROLES[r].name}
                    </span>
                    {subFor?.(r) && <span className="text-xs font-normal opacity-75">{subFor(r)}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Contador "actual / esperado" con color. */
export function CountPill({ label, value, expected, tone }) {
  const ok = value === expected;
  return (
    <div className={cn("flex flex-col items-center border border-ink px-3 py-1.5 shadow-brutal-sm", ok ? "bg-lime-soft" : "bg-orange-soft")}>
      <span className="text-xs font-bold uppercase">{label}</span>
      <span className="text-xl font-black">
        {value}
        <span className="text-sm font-semibold text-ink-muted">/{expected}</span>
      </span>
    </div>
  );
}
