# Sangre en la Torre del Reloj · Asistente del Moderador

App solo front-end (React + Vite + [StreamUI](https://streamui.org) / Tailwind v4) para moderar partidas. Tiene tres guiones:

- **Trouble Brewing + Buchón - Mayordomo (versión del grupo):** Trouble Brewing con el Buchón y sin el Mayordomo. Es el que viene elegido.
- **Trouble Brewing:** el guion original, con el Mayordomo y sin el Buchón.
- **Bad Moon Rising:** los 25 roles del guion oficial ([wiki](https://wiki.bloodontheclocktower.com/Bad_Moon_Rising)), con nombres en español.

El guion se elige en el Set-up. Las partidas y el historial guardados con versiones anteriores de la app se convierten solos al abrirla.

## Uso

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # genera dist/ (se puede abrir con npm run preview)
npm test         # pruebas automáticas (reglas, métricas y partidas guardadas viejas)
```

## Publicar en GitHub Pages

El workflow [.github/workflows/deploy.yml](.github/workflows/deploy.yml) compila y publica la app con cada push a `main`. No hace falta subir `dist/`.

**Qué se sube:** todo el proyecto menos `node_modules/`, `dist/` y los PDFs, que ya están excluidos en `.gitignore` (el repo es público y la app no los necesita).

**Primera vez:**
1. Crear un repo **público** en GitHub, por ejemplo `torre-del-reloj`, sin README.
2. En esta carpeta:
   ```bash
   git init
   git add .
   git status        # revisar que no aparezcan PDFs ni node_modules
   git commit -m "App moderador Torre del Reloj"
   git branch -M main
   git remote add origin https://github.com/USUARIO/torre-del-reloj.git
   git push -u origin main
   ```
3. En el repo: **Settings → Pages → Build and deployment → Source: "GitHub Actions"**.
4. En la pestaña **Actions**, esperar a que el workflow termine en verde. La app queda en `https://USUARIO.github.io/torre-del-reloj/`.

**Para actualizar:** `git add .`, `git commit -m "..."` y `git push`.

### Modo offline e instalación en el celular

La app es una PWA: después de abrirla una vez con conexión, carga sin internet. Se puede instalar como app:
- **Android (Chrome):** menú ⋮ → "Instalar app".
- **iPhone (Safari):** Compartir → "Agregar a inicio".

Cómo funciona: `public/sw.js` (service worker, solo activo en el build publicado), `public/manifest.webmanifest` y los íconos de `public/`. Las páginas se piden primero a la red, así que cada deploy nuevo se ve enseguida. Si no, alcanza con cerrar y reabrir la pestaña una vez.

**A tener en cuenta:**
- Cada dispositivo guarda su propia partida en su navegador: el celular y la compu no comparten estado.
- Cambiar de URL (otro repo o dominio) arranca con una partida vacía.

## Preparación

1. **Ronda de jugadores:** cargás los nombres uno por uno o pegás una lista. No se puede seguir con nombres repetidos. Los asientos forman una herradura abierta hacia el Moderador y se reordenan arrastrando, con mouse o con el dedo. Podés elegir si al soltar se intercambian o se inserta el jugador. Desde acá también se puede exportar o eliminar el historial.
2. **Set-up:** elegís el guion (cambiarlo vacía la bolsa), quién modera y dónde se juega (los dos datos son obligatorios; con "Otro" se escriben a mano) y los roles presentes. Los roles se eligen uno por uno, con "Set-up al azar" o desde el **catálogo de set-ups**, que se filtra por cantidad de jugadores, rol y autor. Se controla contra la tabla de `Reglas.pdf`. En TB el Barón suma 2 forasteros y resta 2 civiles, y si hay Borracho elegís qué rol de civil (que no esté en juego) cree tener. En BMR elegís si el Padrino suma o resta 1 forastero y qué Demonio cree ser el Lunático.
3. **Preparar roles:** antes de repartir se elige todo lo que decide el Moderador: el falso positivo de la Adivina y el nieto de la Abuela (BMR) se eligen por rol, y al empezar la partida pasan al jugador que lo tiene; los 3 bluffs del Demonio y, si hay Buchón, los de los Minions (iguales para todos o distintos para cada uno). También se prepara qué se les va a mostrar la 1ª noche a la Lavandera, el Bibliotecario y el Investigador. El Borracho y el Lunático no se ofrecen como bluff. Todo tiene un botón para sugerir al azar, y no se puede seguir sin completarlo.
4. **Asignar roles:** recorrés la ronda en orden y tocás el rol que sacó cada jugador. Pasa sola al siguiente asiento. Desde acá se empieza la partida.

Una vez armado el Set-up, volver a la ronda o al Set-up pide empezar una nueva partida.

## Noche

- Muestra los pasos en orden. Solo aparecen los roles en juego, y los que no se despiertan se saltean solos: muertos, Sepulturero sin ejecución, Criador que no murió esa noche. Los jugadores que actúan se resaltan en la ronda.
- Orden del grupo en TB: el Espía se despierta después del Envenenador, y el Sepulturero antes que la Empática y la Adivina.
- 1ª noche: el Demonio y los Minions se despiertan juntos para reconocerse; después el Demonio ve sus 3 bluffs y, si hay Buchón, cada Minion ve los suyos en un paso aparte.
- Elegís a los jugadores tocándolos en la ronda.
- Calcula la información del Chef, la Empática, la Adivina y, en BMR, la Sirvienta. Si hay más de una respuesta posible (por el Recluso o el Espía, o porque quien la recibe está borracho o envenenado), elegís cuál mostrar y queda registrada. También muestra el rol del ejecutado (Sepulturero) y del elegido (Criador). Para Lavandera, Bibliotecario e Investigador usa lo que se preparó antes de empezar.
- Si quien recibe la información está borracho o envenenado, avisa. También recuerda cuándo el Recluso o el Espía pueden registrarse como otro rol.
- Si muere el Envenenador (o deja de serlo), se termina su veneno; lo mismo con la protección del Monje esa noche.
- Para el ataque del Diablillo tiene en cuenta al Monje, al Soldado y al Alcalde (con la opción de redirigir el ataque). Si se elige a sí mismo, pide qué Minion pasa a ser el Diablillo.
- El botón "Mostrar al jugador" abre la pantalla completa en negro con letra gigante.
- Se avanza con ← y →. Si falta una elección obligatoria, no deja pasar al paso siguiente.
- **Música:** suena sola de noche y se apaga de día (botón "Música" del encabezado). Si el navegador la bloquea, el botón pide un toque para activarla. El archivo es `public/audio/Noche Sonido.mp3`: pesa unos 95 MB y no se guarda para usar sin conexión.

### Noche en Bad Moon Rising

- Usa el orden oficial de la noche (datos de [bra1n/townsquare](https://github.com/bra1n/townsquare)).
- **Muertes con protecciones:** cada vez que alguien podría morir, la app revisa al Marinero sobrio, a los vecinos de la Dama del Té, a los protegidos del Posadero, al Bufón (1ª muerte) y al Zombuul (1ª muerte: sigue vivo pero cuenta como muerto). El Asesino ignora todas las protecciones. La app sugiere el resultado y vos confirmás, o elegís el otro. Cada resultado se puede deshacer.
- **Borrachera temporal:** la del Marinero, el Posadero y el Matón dura hasta el atardecer, la del Cortesano 3 noches y 3 días, y la del Juglar hasta el atardecer de mañana. Se termina sola. La del Cortesano se suspende mientras el Cortesano esté borracho, envenenado o muerto.
- **Matón:** el 1er jugador que lo elige cada noche queda borracho y el Matón pasa a su alineamiento (la app avisa si hay que despertarlo).
- **Demonios:** el Zombuul solo despierta si ese día no murió nadie. El Pukka envenena, y el envenenado anterior muere a la noche siguiente. El Shabaloth mata a 2 y puede regurgitar a un muerto de la noche anterior. El Po, si no eligió a nadie, la próxima vez elige a 3. Si el Exorcista elige al Demonio, este no actúa (pero el veneno del Pukka igual mata).
- **Lunático:** la 1ª noche se lo despierta como Demonio, con «Minions» y roles falsos. Las otras noches elige como el Demonio que cree ser, y sus elecciones se le muestran al Demonio real.
- **Padrino, Chismoso, Hija de la Luna, Tinker:** sus pasos aparecen solo cuando corresponde (murió un Forastero de día, el Chismoso dijo algo verdadero, la Hija de la Luna eligió a alguien, o vos querés matar al Tinker).
- **Sirvienta:** cuenta quién se despertó por su propia habilidad a medida que avanzás por los pasos.
- **Abuela:** si el Demonio mata a su nieto, ella muere sola.
- La sobriedad de quien actúa se fija con su 1ª elección del paso: corregir un toque equivocado no la cambia.

## Día

La nominación y la votación se hacen en la mesa, sin la app. La app solo registra el resultado.

- **Ejecución:** botón "Ejecutar a un jugador", después tocás al jugador en la ronda (o en la lista) y confirmás. Muestra cuántos votos hacen falta (50% de los vivos o más; un empate no ejecuta a nadie). Se puede deshacer, y al deshacer también se revierte la conversión de la Mujer Escarlata si la ejecución la había provocado.
- **Habilidades de día** (con el botón, o con ← y →): la Virgen (quién la nominó), el Cazador (a quién le dispara) y el Amo que eligió el Mayordomo.
- **Timer:** minutos configurables (atajos de 3 a 8), con una melodía corta al terminar. Al iniciarlo pasa a pantalla completa con los vivos y los votos para ejecutar (vista para los jugadores); "MOSTRAR TABLERO" vuelve a la ronda. Al abrir la app arranca en 5 minutos, pero si estaba corriendo sigue aunque recargues la página.
- Alertas automáticas para Santo, Alcalde, Mujer Escarlata y las condiciones de victoria.
- También se puede ejecutar a un jugador muerto: cuenta como ejecución, pero no muere de nuevo.

### Día en Bad Moon Rising

- Antes de confirmar una ejecución, la app avisa si el jugador no muere (Abogado del Diablo, Dama del Té, Marinero, Bufón) o si podés salvarlo por la Pacifista. Si sobrevive, te recuerda anunciar «fue ejecutado, pero no muere» sin decir por qué.
- **Juglar:** si muere ejecutado un Minion, todos los demás quedan borrachos hasta el atardecer de mañana.
- **Mastermind:** si ejecutan al Demonio, la partida sigue un día más. Ese día, si ejecutan a alguien, pierde su equipo, y si no hay ejecución gana el Bien.
- Tarjetas para el **Chismoso** (marcar si dijo algo verdadero), la **Hija de la Luna** (a quién eligió al morir) y el **Tinker** (matarlo cuando quieras).
- En la ficha de cada jugador podés cambiar a mano el alineamiento, la borrachera y si ya usó su habilidad.

## Fin de la partida

- Cuando la app detecta un ganador, la partida se guarda sola en el historial y el aviso muestra el botón "Finalizar partida y ver métricas". Para terminar a mano (por ejemplo, si el grupo decide cortar), está el botón **Terminar** del encabezado: elegís qué equipo ganó y el motivo.
- La pantalla del final muestra el resultado, la duración, los días y noches jugados, los sobrevivientes, las ejecuciones, cada jugador (rol inicial y final, equipo, si ganó y cómo terminó), cuánto duró cada noche y cada día con sus muertes, las muertes y ejecuciones en orden, quién eligió a quién cada noche y el historial completo.
- **Exportar:** "Exportar esta partida" baja un ZIP con 12 tablas CSV (ver abajo) y una guía, `LEEME.txt`. "Exportar historial" baja lo mismo con todas las partidas guardadas, más un PDF con las estadísticas.
- Las partidas terminadas quedan en un historial del navegador (las últimas 200, hasta ~2 MB para no quitarle lugar a la partida en curso; si no entran, se borran las más viejas y la app avisa). "Nueva partida" no lo borra; para borrar todo o solo esta partida está "Eliminar historial…".

### Tablas exportadas

Cada tabla tiene una fila por observación y todas se unen por `partida_id` (y por `asiento` para los jugadores). Así se pueden cruzar en pandas (`merge`), Power Query o tablas dinámicas. Los archivos están en UTF-8 con BOM, separados por comas (si Excel lo abre todo en una columna, usá Datos → Desde texto/CSV). Sí/no va como 1/0. `partida_id` es la fecha y hora de inicio, por ejemplo `2026_12_22__21_35_08-123`. Las columnas de cada tabla están en el `LEEME.txt` del ZIP.

| Tabla | Una fila por |
|---|---|
| `partidas.csv` | partida |
| `jugadores.csv` | jugador, con su rol y equipo al empezar y al terminar |
| `fases.csv` | noche o día |
| `muertes.csv` | muerte, también las de quien después revivió |
| `resurrecciones.csv` | resurrección |
| `ejecuciones.csv` | ejecución, también si el jugador no murió |
| `acciones_nocturnas.csv` | elección u objetivo de cada paso de la noche |
| `acciones_diurnas.csv` | habilidad de día (Cazador, Virgen, Hija de la Luna, Chismoso, Tinker) |
| `eventos.csv` | mensaje del Historial |
| `cambios_de_estado.csv` | comienzo o fin de un veneno o una borrachera |
| `estados_por_fase.csv` | jugador en cada noche o día, con su estado |
| `cambios_de_roles_y_alineacion.csv` | cambio de rol o de equipo |

Las partidas terminadas con versiones anteriores salen con los datos que se registraban en ese momento, así que algunas tablas quedan vacías o incompletas.

## En cualquier momento

- Colores por tipo de rol (Civil, Forastero, Minion, Demonio) e íconos de estado (envenenado, borracho, falso positivo, protegido…) alrededor de cada asiento.
- Ficha de cada jugador (tocando su asiento) para corregir a mano el rol, el equipo y los estados.
- Pestaña de Historial con todo lo que pasó en la partida.
- Modo oscuro.
- La partida se guarda en el navegador (`localStorage`) con cada cambio, así que un F5 no pierde nada. También se sincroniza entre pestañas.
- "Nueva partida" pregunta si mantener la misma ronda con roles nuevos o borrar todo. Si la partida en curso no se terminó, no queda en el historial.

## Decisiones de diseño

- Con 5 o 6 jugadores, la regla oficial omite que Minions y Demonio se conozcan. Los PDFs no dicen nada, así que el paso queda activo y aparece una nota para que el Moderador decida.
- La tabla llega a 15 jugadores. Si son más, los extras se cuentan como civiles y la app avisa (todavía no hay Viajantes).
- BMR: la wiki no tiene traducción oficial al español, así que los nombres de los roles son propios (Abuela, Marinero, Sirvienta…). Los demonios, el Mastermind y el Tinker conservan su nombre.
- BMR: las decisiones que el reglamento deja al Moderador (Pacifista, Tinker, regurgitar con el Shabaloth, a quién emborracha el Marinero o el Posadero) se sugieren, pero las confirmás vos.

## Dependencias

Se aplicó la regla de los 7 días: cada versión fijada se publicó hace al menos 7 días. Cuatro versiones nuevas eran demasiado recientes al momento de instalar (04/12/2026), así que se fijó la última versión anterior de cada una:

| Paquete | Pedido | Usado | Publicada | Motivo |
|---|---|---|---|---|
| vite | 8.4.1 (la última) | 8.4.0 | 26/11/2026 | 8.4.1 salió hace menos de 7 días |
| @vitejs/plugin-react | 6.3.1 (la última) | 6.3.0 | 09/11/2026 | 6.3.1 salió hace menos de 7 días |
| lucide-react | 1.87.0 (la última) | 1.81.0 | 26/11/2026 | 1.82 a 1.87 salieron hace menos de 7 días |
| playwright-core (solo para las pruebas, fuera del proyecto) | 1.65.2 (la última) | 1.65.1 | 13/11/2026 | 1.65.2 salió hace menos de 7 días |

El resto está en su última versión, publicada hace más de 7 días: React 19.3.1, Tailwind 4.3.5 y @streamuilib/react 0.6.0.

Las GitHub Actions del workflow también están fijadas a versiones exactas de 7 días o más: `actions/checkout@v7.0.1`, `actions/setup-node@v7.1.0` (en lugar de la v7.2.0, publicada el 02/12/2026), `actions/configure-pages@v6.0.0`, `actions/upload-pages-artifact@v5.0.0` y `actions/deploy-pages@v5.0.1`.
