// Roles de Bad Moon Rising. Referencia: https://wiki.bloodontheclocktower.com/Bad_Moon_Rising
// Los ids están en inglés (código); los nombres y textos, en español (UI).

export const BMR_ROLES = {
  // ---------- CIVILES ----------
  grandmother: {
    name: "Abuela",
    team: "civil",
    icon: "👵",
    ability: "Empieza sabiendo quién es un jugador bueno (su nieto) y su rol. Si el Demonio mata al nieto, ella también muere.",
  },
  sailor: {
    name: "Marinero",
    team: "civil",
    icon: "⚓",
    ability: "Cada noche elige a un jugador vivo: él o el Marinero queda borracho hasta el atardecer. No puede morir (si está sobrio).",
  },
  chambermaid: {
    name: "Mucama",
    team: "civil",
    icon: "🧹",
    ability: "Cada noche elige 2 jugadores vivos (no ella): sabe cuántos se despertaron esa noche por su propia habilidad.",
  },
  exorcist: {
    name: "Exorcista",
    team: "civil",
    icon: "✝️",
    ability: "Cada noche (salvo la 1ª) elige a un jugador (distinto al de anoche): si es el Demonio, sabe quién es el Exorcista y no actúa esa noche.",
  },
  innkeeper: {
    name: "Posadero",
    team: "civil",
    icon: "🛏️",
    ability: "Cada noche (salvo la 1ª) elige 2 jugadores: no pueden morir esa noche, pero 1 queda borracho hasta el atardecer.",
  },
  gambler: {
    name: "Apostador",
    team: "civil",
    icon: "🎲",
    ability: "Cada noche (salvo la 1ª) elige un jugador y adivina su rol: si se equivoca, muere.",
  },
  gossip: {
    name: "Chismoso",
    team: "civil",
    icon: "💬",
    ability: "Cada día puede hacer una declaración pública. Esa noche, si era verdad, muere un jugador (lo elige el Moderador).",
  },
  courtier: {
    name: "Cortesano",
    team: "civil",
    icon: "🎭",
    ability: "1 vez por partida, de noche, elige un PERSONAJE: queda borracho 3 noches y 3 días.",
  },
  professor: {
    name: "Profesor",
    team: "civil",
    icon: "🎓",
    ability: "1 vez por partida, de noche (salvo la 1ª), elige a un jugador muerto: si es CIVIL, revive.",
  },
  minstrel: {
    name: "Juglar",
    team: "civil",
    icon: "🪕",
    ability: "Si un MINION muere ejecutado, todos los demás quedan borrachos hasta el atardecer de mañana.",
  },
  tealady: {
    name: "Señora del Té",
    team: "civil",
    icon: "☕",
    ability: "Si sus 2 vecinos vivos son buenos, ellos no pueden morir.",
  },
  pacifist: {
    name: "Pacifista",
    team: "civil",
    icon: "☮️",
    ability: "Los jugadores buenos ejecutados podrían no morir (decide el Moderador).",
  },
  fool: {
    name: "Bufón",
    team: "civil",
    icon: "🃏",
    ability: "La 1ª vez que muere, no muere.",
  },

  // ---------- FORASTEROS ----------
  tinker: {
    name: "Hojalatero",
    team: "forastero",
    icon: "🔧",
    ability: "Podría morir en cualquier momento (decide el Moderador).",
  },
  moonchild: {
    name: "Hijo de la Luna",
    team: "forastero",
    icon: "🌙",
    ability: "Cuando se entera de que murió, elige públicamente a un jugador vivo. Esa noche, si es bueno, muere.",
  },
  goon: {
    name: "Matón",
    team: "forastero",
    icon: "🥊",
    ability: "Cada noche, el 1er jugador que lo elige con su habilidad queda borracho hasta el atardecer. El Matón pasa a tener su alineamiento.",
  },
  lunatic: {
    name: "Lunático",
    team: "forastero",
    icon: "🌀",
    ability: "Cree que es el Demonio, pero no lo es. El Demonio sabe quién es y a quién elige de noche.",
  },

  // ---------- MINIONS ----------
  godfather: {
    name: "Padrino",
    team: "minion",
    icon: "🤵",
    ability: "Empieza sabiendo qué Forasteros hay en juego. Si uno murió hoy, esa noche elige a un jugador: muere. [−1 o +1 FORASTERO]",
  },
  devilsadvocate: {
    name: "Abogado del Diablo",
    team: "minion",
    icon: "⚖️",
    ability: "Cada noche elige a un jugador vivo (distinto al de anoche): si mañana lo ejecutan, no muere.",
  },
  assassin: {
    name: "Asesino",
    team: "minion",
    icon: "🗡️",
    ability: "1 vez por partida, de noche (salvo la 1ª), elige a un jugador: muere, aunque por algún motivo no pudiera morir.",
  },
  mastermind: {
    name: "Mente Maestra",
    team: "minion",
    icon: "🧠",
    ability: "Si el Demonio muere ejecutado (y eso terminaría la partida), se juega 1 día más. Si ese día ejecutan a alguien, su equipo pierde.",
  },

  // ---------- DEMONIOS ----------
  zombuul: {
    name: "Zombuul",
    team: "demonio",
    icon: "🧟",
    ability: "Cada noche (salvo la 1ª), si hoy no murió nadie, elige a un jugador: muere. La 1ª vez que muere, sigue vivo pero cuenta como muerto.",
  },
  pukka: {
    name: "Pukka",
    team: "demonio",
    icon: "🐍",
    ability: "Cada noche elige a un jugador: queda envenenado. El envenenado anterior muere y queda sano.",
  },
  shabaloth: {
    name: "Shabaloth",
    team: "demonio",
    icon: "👹",
    ability: "Cada noche (salvo la 1ª) elige 2 jugadores: mueren. Un muerto que eligió anoche podría ser regurgitado (revive).",
  },
  po: {
    name: "Po",
    team: "demonio",
    icon: "🔥",
    ability: "Cada noche (salvo la 1ª) puede elegir a un jugador: muere. Si la última vez no eligió a nadie, esta noche elige a 3.",
  },
};

// Orden oficial de la noche (datos de bra1n/townsquare). Los pasos con "_" son del Moderador.
export const BMR_FIRST_NIGHT = [
  "_dusk",
  "_minions",
  "lunatic",
  "_demon",
  "sailor",
  "courtier",
  "godfather",
  "devilsadvocate",
  "pukka",
  "grandmother",
  "chambermaid",
  "_dawn",
];

export const BMR_OTHER_NIGHTS = [
  "_dusk",
  "sailor",
  "courtier",
  "innkeeper",
  "gambler",
  "devilsadvocate",
  "lunatic",
  "exorcist",
  "zombuul",
  "pukka",
  "shabaloth",
  "po",
  "assassin",
  "godfather",
  "gossip",
  "professor",
  "tinker",
  "moonchild",
  "chambermaid",
  "_dawn",
];
