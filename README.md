# Sangre en la Torre del Reloj · Asistente del Moderador

App solo front-end (React + Vite + [StreamUI](https://streamui.org) / Tailwind v4) para moderar partidas. Tiene dos guiones:

- **Trouble Brewing + Buchón - Mayordomo (versión del grupo):** Trouble Brewing con el Buchón y sin el Mayordomo.
- **Bad Moon Rising:** los 25 roles del guion oficial ([wiki](https://wiki.bloodontheclocktower.com/Bad_Moon_Rising)), con nombres en español.

El guion se elige en el primer paso, al empezar una nueva partida o en la pantalla del final. Las partidas guardadas antes de que existiera Bad Moon Rising se abren como Trouble Brewing.

## Uso

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # genera dist/ (se puede abrir con npm run preview)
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

1. **Ronda de jugadores:** elegís el guion (Trouble Brewing o Bad Moon Rising; cambiarlo vacía la bolsa) y cargás los nombres uno por uno o pegás una lista. No se puede seguir con nombres repetidos. Los asientos forman una herradura abierta hacia el Moderador y se reordenan arrastrando, con mouse o con el dedo. Podés elegir si al soltar se intercambian o se inserta el jugador.
2. **Set-up:** elegís los roles presentes, o usás "Bolsa al azar". Se controla contra la tabla de `Reglas.pdf`. En TB el Barón suma 2 forasteros y resta 2 civiles, y si hay Borracho elegís qué rol de civil (que no esté en juego) cree tener. En BMR el Padrino suma o resta 1 forastero (se aceptan las dos opciones) y el Lunático saca una ficha del Demonio que está en la bolsa.
3. **Preparar roles:** antes de repartir se elige todo lo que decide el Moderador: el falso positivo de la Adivina y el nieto de la Abuela (BMR) se eligen por rol, y al empezar la partida pasan al jugador que lo tiene; los 3 bluffs del Demonio y, si hay Buchón, los 3 de los Minions. El Borracho y el Lunático no se ofrecen como bluff. Todo tiene un botón para sugerir al azar, y no se puede seguir sin completarlo.
4. **Asignar roles:** recorrés la ronda en orden y tocás el rol que sacó cada jugador. Pasa sola al siguiente asiento. Desde acá se empieza la partida.

Una vez armado el Set-up, volver a la ronda o al Set-up pide empezar una nueva partida.

## Noche

- Muestra los pasos en orden. Solo aparecen los roles en juego, y los que no se despiertan se saltean solos: muertos, Sepulturero sin ejecución, Criador que no murió esa noche. Los jugadores que actúan se resaltan en la ronda.
- Orden del grupo en TB: el Espía se despierta después del Envenenador, y el Sepulturero antes que la Empática y la Adivina.
- 1ª noche: el Demonio y los Minions se despiertan juntos para reconocerse; después el Demonio ve sus 3 bluffs y, si hay Buchón, cada Minion ve los suyos en un paso aparte.
- Elegís a los jugadores tocándolos en la ronda.
- Muestra los datos para que el Moderador arme la información: los vecinos vivos de la Empática con sus roles, el falso positivo de la Adivina, el rol del ejecutado (Sepulturero) y del elegido (Criador). Para Lavandera, Bibliotecario e Investigador se eligen los 2 jugadores y el rol a mostrar.
- Si quien recibe la información está borracho o envenenado, avisa. También recuerda cuándo el Recluso o el Espía pueden registrarse como otro rol.
- Si muere el Envenenador (o deja de serlo), se termina su veneno; lo mismo con la protección del Monje esa noche.
- Para el ataque del Diablillo tiene en cuenta al Monje, al Soldado y al Alcalde (con la opción de redirigir el ataque). Si se elige a sí mismo, pide qué Minion pasa a ser el Diablillo.
- El botón "Mostrar al jugador" abre la pantalla completa en negro con letra gigante.
- Se avanza con ← y →.

### Noche en Bad Moon Rising

- Usa el orden oficial de la noche (datos de [bra1n/townsquare](https://github.com/bra1n/townsquare)).
- **Muertes con protecciones:** cada vez que alguien podría morir, la app revisa al Marinero sobrio, a los vecinos de la Señora del Té, a los protegidos del Posadero, al Bufón (1ª muerte) y al Zombuul (1ª muerte: sigue vivo pero cuenta como muerto). El Asesino ignora todas las protecciones. La app sugiere el resultado y vos confirmás, o elegís el otro. Cada resultado se puede deshacer.
- **Borrachera temporal:** la del Marinero, el Posadero y el Matón dura hasta el atardecer, la del Cortesano 3 noches y 3 días, y la del Juglar hasta el atardecer de mañana. Se termina sola. La del Cortesano se suspende mientras el Cortesano esté borracho, envenenado o muerto.
- **Matón:** el 1er jugador que lo elige cada noche queda borracho y el Matón pasa a su alineamiento (la app avisa si hay que despertarlo).
- **Demonios:** el Zombuul solo despierta si ese día no murió nadie. El Pukka envenena, y el envenenado anterior muere a la noche siguiente. El Shabaloth mata a 2 y puede regurgitar a un muerto de la noche anterior. El Po, si no eligió a nadie, la próxima vez elige a 3. Si el Exorcista elige al Demonio, este no actúa (pero el veneno del Pukka igual mata).
- **Lunático:** la 1ª noche se lo despierta como Demonio, con «Minions» y roles falsos. Las otras noches elige como el Demonio que cree ser, y sus elecciones se le muestran al Demonio real.
- **Padrino, Chismoso, Hijo de la Luna, Hojalatero:** sus pasos aparecen solo cuando corresponde (murió un Forastero de día, el Chismoso dijo algo verdadero, el Hijo de la Luna eligió a alguien, o vos querés matar al Hojalatero).
- **Mucama:** cuenta quién se despertó por su propia habilidad a medida que avanzás por los pasos.
- **Abuela:** si el Demonio mata a su nieto, ella muere sola.
- La sobriedad de quien actúa se fija con su 1ª elección del paso: corregir un toque equivocado no la cambia.

## Día

La nominación y la votación se hacen en la mesa, sin la app. La app solo registra el resultado.

- **Ejecución:** botón "Ejecutar a un jugador", después tocás al jugador en la ronda (o en la lista) y confirmás. Muestra cuántos votos hacen falta (50% de los vivos o más; un empate no ejecuta a nadie). Se puede deshacer, y al deshacer también se revierte la conversión de la Mujer Escarlata si la ejecución la había provocado.
- **Timer:** minutos configurables (atajos de 3 a 8), con una melodía corta al terminar. Al iniciarlo pasa a pantalla completa con los vivos y los votos para ejecutar (vista para los jugadores); "MOSTRAR TABLERO" vuelve a la ronda. Al abrir la app arranca en 5 minutos, pero si estaba corriendo sigue aunque recargues la página.
- Alertas automáticas para Santo, Alcalde, Mujer Escarlata y las condiciones de victoria.
- También se puede ejecutar a un jugador muerto ("Mostrar muertos"): cuenta como ejecución, pero no muere de nuevo.

### Día en Bad Moon Rising

- Antes de confirmar una ejecución, la app avisa si el jugador no muere (Abogado del Diablo, Señora del Té, Marinero, Bufón) o si podés salvarlo por la Pacifista. Si sobrevive, te recuerda anunciar «fue ejecutado, pero no muere» sin decir por qué.
- **Juglar:** si muere ejecutado un Minion, todos los demás quedan borrachos hasta el atardecer de mañana.
- **Mente Maestra:** si ejecutan al Demonio, la partida sigue un día más. Ese día, si ejecutan a alguien, pierde su equipo, y si no hay ejecución gana el Bien.
- Tarjetas para el **Chismoso** (marcar si dijo algo verdadero), el **Hijo de la Luna** (a quién eligió al morir) y el **Hojalatero** (matarlo cuando quieras).
- En la ficha de cada jugador podés cambiar a mano el alineamiento, la borrachera y si ya usó su habilidad.

## Fin de la partida

- Cuando la app detecta un ganador, el aviso tiene el botón "Terminar y ver métricas". Para terminar a mano (por ejemplo, si el grupo decide cortar), está el botón **🏁 Terminar** del encabezado: elegís qué equipo ganó y el motivo.
- La pantalla del final muestra el resultado, la duración, los días y noches jugados, los sobrevivientes, las ejecuciones, cada jugador (rol inicial y final, equipo, si ganó y cómo terminó), cuánto duró cada noche y cada día con sus muertes, las muertes y ejecuciones en orden, quién eligió a quién cada noche y el historial completo.
- **Quién moderó y dónde se jugó:** se cargan antes de empezar (en «Asignar roles», junto a "Comenzar partida") y se pueden corregir en la pantalla del final. Pasan solos a la partida siguiente y sugieren los valores de partidas anteriores, para escribirlos siempre igual.
- **Exportar:** baja un ZIP con 6 tablas CSV (ver abajo). "Exportar historial" baja todas las partidas guardadas en un mismo ZIP, con las mismas tablas.
- Las partidas terminadas quedan en un historial del navegador (las últimas 200, hasta ~2 MB para no quitarle lugar a la partida en curso; si no entran, se borran las más viejas y la app avisa). "Nueva partida" no lo borra; para vaciarlo está "Borrar historial…".

### Tablas exportadas

Cada tabla tiene una fila por observación y todas se unen por `partida_id` (y por `asiento` para los jugadores). Así se pueden cruzar en pandas (`merge`), Power Query o tablas dinámicas sin columnas repetidas ni vacías. Los archivos están en UTF-8 con BOM, separados por comas (si Excel lo abre todo en una columna, usá Datos → Desde texto/CSV). Sí/no va como 1/0; las fechas, como `2026-12-22 21:35:08` en hora local.

- `partidas.csv`, una fila por partida: `partida_id`, `guion`, `moderador`, `lugar`, `inicio`, `fin`, `duracion_min`, `duracion_noches_min`, `duracion_dias_min`, `jugadores`, `civiles`, `forasteros`, `minions`, `demonios` (al empezar), `noches`, `dias`, `ejecuciones`, `ejecutados_buenos`, `ejecutados_malos`, `muertes`, `muertes_noche`, `muertes_dia`, `vivos_al_final`, `equipo_ganador`, `motivo_fin`, `demonio_inicial`, `demonio_inicial_jugador`, `demonio_final_jugador`, `cambios_de_demonio` (pases del Diablillo y Mujer Escarlata), `primer_muerto`, `falso_positivo` (de la Adivina), `nieto` (de la Abuela), `bluffs_demonio`, `bluffs_minions`.
- `jugadores.csv`, una fila por jugador (el CSV de antes, con los datos de la partida repetidos para filtrar sin cruzar tablas): `partida_id` … `motivo_fin`, `asiento`, `jugador`, `rol_inicial`, `tipo_inicial`, `rol_final`, `tipo_final`, `creia_ser` (Borracho y Lunático), `equipo_inicial`, `equipo_final`, `gano`, `vivo_al_final`, `murio_en`, `causa_muerte`, `ejecutado_dia`, y al final `revivio`, `cambio_rol_en`, `causa_cambio_rol`, `veces_elegido_noche`, `veces_atacado_demonio`, `veces_envenenado`, `veces_protegido`.
- `fases.csv`, una fila por noche o día: `orden`, `fase`, `tipo_fase`, `numero_fase`, `inicio`, `fin`, `duracion_seg`, `vivos_al_inicio`, `muertes`, `muertos`, `ejecutado`, `acciones_nocturnas`, `eventos`.
- `muertes.csv`, una fila por muerte, también las de quien después revivió: `orden`, `fase`, `tipo_fase`, `numero_fase`, `hora`, `seg_desde_inicio`, `asiento`, `jugador`, `rol` (al morir), `tipo_rol`, `equipo`, `causa`, `falsa` (el Zombuul «muere» pero sigue vivo), `revivio_en`. Las muertes que se deshacen o se corrigen a mano no aparecen; `falsa` = 1 no cuenta en `muertes` de las otras tablas.
- `acciones_nocturnas.csv`, una fila por jugador elegido en cada paso de la noche: `noche`, `orden_paso`, `paso` (el rol que se despierta), `hora`, `seg_desde_inicio`, `actor_asiento`, `actor`, `actor_rol` (el real: «Borracho» si creía ser el Monje), `actor_equipo`, `actor_sobrio`, `eleccion` (`objetivo`, `A`/`B`/`C`, `anterior` para el envenenado previo del Pukka…), `objetivo_asiento`, `objetivo`, `objetivo_rol`, `objetivo_tipo`, `objetivo_equipo` (roles al momento de elegir), `objetivo_vivo`, `resultado` (muere, no muere, protegido, envenenado, borracho, acertó/falló, pase del Demonio, sin efecto…), `detalle` (rol mostrado, rol adivinado, número de la Mucama…). Solo están las elecciones que se cargaron en la app: los pasos que solo dan información (Empática, Chef, Espía, Sepulturero) no tienen fila.
- `eventos.csv`, una fila por entrada del Historial: `orden`, `fase`, `tipo_fase`, `numero_fase`, `hora`, `seg_desde_inicio`, `tipo` (fase, muerte, salvado, revive, veneno, borrachera, cambio_rol, habilidad, ejecucion, correccion, fin, otro), `texto`.

Las partidas terminadas antes de esta versión salen con las tablas nuevas vacías o incompletas (sin acciones nocturnas, eventos ni horas).
- "Volver a la partida" la reabre si la terminaste por error (y la saca del historial hasta que la vuelvas a terminar).
- Desde la misma pantalla se empieza la próxima partida, eligiendo el guion.

## En cualquier momento

- Colores por tipo de rol (Civil, Forastero, Minion, Demonio) e íconos de estado (envenenado, borracho, falso positivo, protegido…) alrededor de cada asiento.
- Ficha de cada jugador con notas.
- Pestañas de Grimorio (lista con cambios rápidos) e Historial.
- Modo oscuro.
- La partida se guarda en el navegador (`localStorage`) con cada cambio, así que un F5 no pierde nada. También se sincroniza entre pestañas.
- "Nueva partida" pregunta el guion de la próxima partida y si mantener la misma ronda con roles nuevos o borrar todo. Si la partida en curso no se terminó, avisa que no va a quedar en el historial.

## Decisiones de diseño

- Con 5 o 6 jugadores, la regla oficial omite que Minions y Demonio se conozcan. Los PDFs no dicen nada, así que el paso queda activo y aparece una nota para que el Moderador decida.
- La tabla llega a 15 jugadores. Si son más, los extras se cuentan como civiles y la app avisa (todavía no hay Viajantes).
- BMR: la wiki no tiene traducción oficial al español, así que los nombres de los roles son propios (Abuela, Marinero, Mucama…). Los demonios conservan su nombre.
- BMR: las decisiones que el reglamento deja al Moderador (Pacifista, Hojalatero, regurgitar con el Shabaloth, a quién emborracha el Marinero o el Posadero) se sugieren, pero las confirmás vos.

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
