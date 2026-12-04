// Sonidos generados con Web Audio (sin archivos externos).
let ctx = null;

/** Llamar desde un gesto del usuario para habilitar el audio en el navegador. */
export function unlockAudio() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
  } catch {
    /* sin audio */
  }
}

function tone(freq, start, dur, type = "square", gain = 0.18) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + 0.01);
  g.gain.setValueAtTime(gain, start + dur - 0.03);
  g.gain.linearRampToValueAtTime(0, start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(start);
  o.stop(start + dur + 0.02);
}

/** Alarma de fin de tiempo: campanadas de reloj + pitidos. */
export function playAlarm() {
  unlockAudio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.05;
  for (let r = 0; r < 3; r++) {
    const base = t + r * 1.1;
    tone(880, base, 0.18);
    tone(880, base + 0.25, 0.18);
    tone(1320, base + 0.5, 0.35);
  }
  // Campanada grave final
  tone(220, t + 3.4, 1.4, "sine", 0.35);
  tone(440, t + 3.4, 1.4, "sine", 0.12);
}

export function playTick() {
  unlockAudio();
  if (!ctx) return;
  tone(660, ctx.currentTime + 0.01, 0.08, "sine", 0.12);
}
