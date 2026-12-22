// Historial de partidas terminadas (en este dispositivo), para exportarlas juntas.
// Se guarda aparte de la partida en curso: "Nueva partida" no lo borra.

const HISTORY_KEY = "botc-moderador:history:v1";
const MAX_GAMES = 200;

export function loadHistory() {
  try {
    const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(list) ? list.filter((g) => g?.id && Array.isArray(g.players)) : [];
  } catch {
    return [];
  }
}

function saveHistory(list) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(-MAX_GAMES)));
    return true;
  } catch (e) {
    console.error("No se pudo guardar el historial de partidas", e);
    return false;
  }
}

/** Guarda (o reemplaza, si ya estaba) una partida terminada. */
export const saveGame = (record) => record?.id && saveHistory([...loadHistory().filter((g) => g.id !== record.id), record]);

export const removeGame = (id) => saveHistory(loadHistory().filter((g) => g.id !== id));

export const clearHistory = () => saveHistory([]);
