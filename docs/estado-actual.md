# Estado actual — changelog vivo

Orden cronológico inverso. Cada entrada documenta motivo de negocio, alcance acotado, detalle técnico, bugs encontrados de paso y qué quedó verificado vs. sin verificar (ver sección 6 de `claude/stack-y-patrones-base.md` en el frontend). La primera entrada del archivo no reconstruyó retroactivamente el historial de sesiones previas (scaffold inicial, refactor a features, fix de vulnerabilidades, alta de `AudioTrack`).

---

## 2026-12-23 — CI del backend con Postgres real: migraciones y pruebas con base de datos (backend)

**Motivo:** el error de producción en que la app mostraba 95 canciones de 108 (la consulta paginada de `GET /canciones` ordenaba también por `links.order`: cada link contaba como una fila y el total y las tandas salían mal) pasó el CI porque ninguna prueba usaba una base real. Es el caso que la decisión de agosto (entrada "CI", Opción A: sin Postgres) dejaba abierto: "queda como mejora futura si alguna vez algo roto llega a producción sin detectarse". Esta entrada la reemplaza.

**Cambios:**
- `.github/workflows/ci.yml`: el job (que mantiene su nombre, `tsc + lint + build`, porque `main` lo exige por nombre) levanta un servicio `postgres:16-alpine` vacío, corre `typeorm migration:run` sobre él (lo mismo que hace el Build Command de Render) y después `npm run test:integration`.
- Pruebas con base real: `*.int.spec.ts` al lado del archivo que prueban, con su propia config (`vitest.integration.config.ts`, con `unplugin-swc` para que los decoradores emitan metadata) y el script `npm run test:integration`. `npm test` (unitarias) las excluye y sigue sin base de datos.
- Las pruebas solo corren con `RUN_DB_TESTS=1` (lo pone el script y el CI). Crean sus filas con un prefijo y las borran al terminar. Ayudante: `src/test/integration-db.ts`.
- Pruebas nuevas: `songs.service.int.spec.ts` (230 canciones con la misma fecha de alta, 60 con 6 links creados en desorden: el total es el de canciones, las tandas de 100 las traen todas sin repetir y los links vuelven ordenados) y `roles-permisos.int.spec.ts` (permisos que dejan las migraciones: Músico ve canciones, listas y estadísticas pero no Equipo ni Roles).

**Verificado:** en un Postgres 16 local vacío, las migraciones corren completas y las 4 pruebas pasan. **La prueba de canciones falla con el error viejo** (puesto de nuevo el orden por `links.order`: trae 50 de 230 canciones), así que sí lo habría atrapado. `tsc`, lint y las 110 pruebas unitarias siguen pasando.

**Para correrlas a mano:** con un Postgres descartable (nunca el de producción), `DB_*` apuntando a él, `npm run build && npx typeorm migration:run -d dist/config/data-source.js && npm run test:integration`.

**Lo que no cubre:** una migración que rompe por los datos que ya existen en producción (un `NOT NULL` sin default sobre filas viejas) — con base vacía no se ve. Tampoco verifica que las entidades y las migraciones coincidan (`typeorm schema:log`): hoy hay diferencias de nombre en las claves foráneas, y esa verificación fallaría desde el primer día. El script `test:e2e` apunta a un `vitest.e2e.config.ts` que no existe.

---

## 2026-10-28 — Reproductor completo en celular: más compacto y "Repetir tramo" visible (frontend)

**Pedido de Pablo:** el panel de "Repetir tramo" se veía mal abajo; el reproductor de abajo se veía muy cuadrado y muy grande; y el botón "Reproducir" ocupaba una fila entera.

**Causa de "Repetir tramo" (`FullPlayer.tsx`):** al efecto de vidrio de la barra de controles le había puesto `overflow-hidden`, que recortaba cualquier panel que se abre hacia arriba. También pasaba en computadora. El brillo ahora va en su propia capa recortada (`-z-10`) y la barra ya no recorta.

**Cambios:**
- **Barra de controles (celular):** flota con esquinas redondeadas (`mx-2 mb-2 rounded-2xl`) y baja de ~220 a 90 px: play de 48 px, anterior/siguiente más chicos, y *Repetir* y *Repetir tramo* pasan a la fila de arriba como íconos (a la izquierda, simétricos con *aleatorio*), en vez de ocupar una fila propia. Desde `md` queda como antes (pegada abajo, con volumen y la fila de "Repetir" con texto).
- **Panel del tramo (`RepeatControls.tsx`):** props nuevas `align` ("start" lo pega al borde izquierdo, para los íconos de la izquierda) y `hideRange` (no muestra "0:36–1:10" al lado del botón: no entraba). El panel se limita al ancho de la pantalla.
- **Título (celular):** el botón grande "Reproducir/Pausar" pasa a ser un ícono redondo de play/pausa y el corazón, en la misma fila que el título (que se acorta con "…"). Desde `md` sigue el botón con texto.

**Verificado:** capturas en Chrome con emulación de celular a 375 y 320 px (barra 90 px; panel completo y dentro de la pantalla) y a 1280 px; tsc, 210 tests, lint con las reglas del CI y `vite build`. **No probado en un teléfono real.**

---

## 2026-10-28 — Revisión en iPhone chico: sin desbordes y sin zoom automático (frontend)

**Pedido de Pablo:** un integrante con un iPhone de pantalla más chica veía la app "con zoom" al entrar y tenía que hacer pinch para verla bien. Revisar que se vea bien en todos los tamaños de celular.

**Cómo se revisó:** Chrome (Puppeteer, fuera del proyecto) con emulación de celular a 320, 375, 390 y 430 px y la API simulada. Se midió, en las 11 pantallas y en 14 recorridos (abrir una lista, "Nueva lista" con el generador, abrir/editar un integrante, filtros, "Subir canción", reproductor completo, letras y acordes en vivo, menú lateral), si algún elemento pasa del ancho de la pantalla. Cuando pasa, el navegador agranda el viewport y achica la página (innerWidth 320 → 600): es lo que se ve como "zoom" en iPhone. El primer detector comparaba contra ese ancho ya agrandado y no veía nada; se corrigió para comparar con el ancho real del teléfono, y se comprobó que sí detecta un elemento forzado de 600 px.

**Encontrado y corregido:**
- **Desbordes a 320 px** (iPhone SE de primera generación y similares): Equipo (tarjetas de integrantes), Estadísticas (títulos de canciones sin `minmax(0,1fr)`) e Instalar (las tres pestañas, que ahora ocultan el ícono por debajo de 400 px).
- **Anotaciones (Acordes):** el campo y "Publicar" no entraban a 320 px (`min-w-0` / `shrink-0`).
- **Zoom automático de Safari:** 12 campos de 12–14 px (buscadores, selects, fechas, textareas). Safari de iPhone hace zoom al tocar un campo con letra menor a 16 px y no vuelve solo. `styles.css`: en pantallas táctiles o de menos de 768 px, todos los campos de texto van a 16 px.

**Resultado:** sin desborde en las 11 pantallas y los 14 recorridos a 320, 375, 390 y 430 px (resp. 320–390 en los recorridos), y 0 campos con letra menor a 16 px.

**No verificado:** en un iPhone real ni en Safari (se probó con el motor de Chrome); la API era simulada, con títulos largos a propósito pero no los datos reales. Si en un teléfono real sigue pasando, hace falta una captura de la pantalla y el modelo.

**Verificado:** tsc, 210 tests, lint con las reglas del CI y `vite build`.

---

## 2026-10-28 — Equipo: página de un integrante en celular (frontend)

**Pedido de Pablo:** al entrar a un integrante en Equipo y Roles, en el celular se veía cortado (foto y nombre fuera de pantalla) y el modal "Editar integrante" aparecía corrido.

**Causa (`EquipoPage.tsx`):** la grilla del detalle no tenía columnas definidas en celular, así que la columna tomaba el ancho del texto más largo ("Participación reciente", con los títulos de las canciones). La página quedaba más ancha que la pantalla y los modales, centrados en ese ancho, se veían corridos. Es el mismo problema que ya hubo en Listas.

**Cambio:** grilla con `minmax(0,1fr)` (en compu, `320px` + `minmax(0,1fr)`), `min-w-0` en las dos tarjetas, y el email, el título de la lista y la fecha ya no estiran la fila (el email se corta con "…").

**Verificado:** tsc y lint con las reglas del CI. **Sin verificar en pantalla.**

---

## 2026-10-25 — Botones de copiar dentro de la tarjeta del equipo (frontend)

**Pedido de Pablo:** "Copiar equipo" quedaba afuera del contenedor (se dedujo: en pantallas angostas, donde los dos botones lado a lado no entraban).

**Cambio (`SetlistDetail.tsx`):** la fila de botones hace `flex-wrap` y cada botón tiene `min-w-fit`: si "Copiar canciones" y "Copiar equipo" no entran juntos, el segundo baja a otra fila en vez de sobresalir.

**Verificado:** tsc y lint con las reglas del CI. **Sin verificar en pantalla** (no llegó la captura; el diagnóstico es una deducción).

---

## 2026-10-25 — Duración de la lista sin la ofrenda (frontend)

**Pedido de Pablo:** se tocan las 3 alabanzas y las 2 adoraciones, y la ofrenda al terminar la reunión; por eso la ofrenda no tiene que sumar a la duración total de la lista.

**Cambio:** `lib/sections.ts`, `beforeOffering(items, type)`: con secciones guardadas, saca las de la sección "ofrenda"; en Evento Especial cuenta todo; en listas anteriores a las secciones, la última canción es la ofrenda (igual que en "Copiar"); una lista de una sola canción no queda vacía. La usan la tarjeta de la lista (`SetlistCard`) y el orden del servicio de "Nueva lista" (`NewSetlistModal`); el texto de ayuda de la duración lo aclara. El contador "N canciones" sigue contando todas.

**Verificado:** tsc, 210 tests (4 nuevos) y lint con las reglas del CI. **Sin verificar en pantalla.**

---

## 2026-10-25 — Reproductor completo en desktop: controles cortados (frontend)

**Pedido de Pablo:** en desktop se rompía la barra de controles del reproductor completo (se veía la mitad) y el título de arriba quedaba cortado.

**Causa (`FullPlayer.tsx`):** la tarjeta de la izquierda tiene una altura máxima (`lg:max-h-full`) y es una columna flex. Cuando falta lugar, el navegador achica a los hijos con `overflow-hidden` por debajo de su contenido: el encabezado del tema (ya lo tenía) y la barra de controles, a la que le puse `overflow-hidden` para el brillo de vidrio. Con `min-height: auto` ya no se protegían. Solo en desktop porque en celular la lista tiene su propia altura máxima (`55vh`).

**Cambio:** `shrink-0` en el encabezado y en la barra de controles, así solo se achica la lista.

**Verificado:** tsc y lint. **Sin verificar en pantalla.**

---

## 2026-10-23 — Ver el equipo de una lista sin el módulo "Equipo" (backend + frontend)

**Pedido de Pablo:** que los músicos no vean el módulo "Equipo y Roles" pero sí a los músicos asignados a cada lista.

**Causa:** el módulo y la lista de usuarios (`GET /equipo`, que alimenta `users` en la app) usan el mismo permiso, `equipo:read`. Sin él, `users` queda vacío y el equipo de una lista no se podía mostrar (la app solo guardaba los ids).

**Backend:** `GET/POST/PATCH /setlists` devuelven el líder y el equipo recortados (`setlists/public-team.ts`, `withPublicTeam`): id, nombre, foto (`avatarKey`, color, iniciales) e instrumentos. Ya no salen el email ni los roles, que antes viajaban en cada lista a cualquiera con permiso de ver listas.

**Frontend:** `Setlist.team` guarda esos datos (`mapSetlist`). `teamMemberOf` usa la lista de usuarios si está cargada y, si no, el integrante que viene con la lista. Lo usan las tarjetas (fotos), el detalle (equipo asignado) y "Copiar equipo". Sin usuarios cargados el detalle muestra al integrante sin su rol (la lista no lo trae).

**Paso manual (no es código): sacar el módulo a los músicos.** En "Roles y Permisos", quitarle a Músico los permisos del módulo Equipo (`equipo:read`). Con eso desaparece del menú y se bloquea la URL. Tiene que tener `setlist:read` para ver las listas con su equipo.

**Pendiente / ojo:** otras pantallas que usan la lista de usuarios y que un músico sin `equipo:read` va a ver sin nombres: autor de las anotaciones (Acordes), nota de las "próximas a sacar" en Inicio y el historial de una canción en Estadísticas.

**Deploy:** no hay migración. Primero el backend, después el frontend; con un backend viejo el equipo se sigue viendo por la lista de usuarios, como hasta ahora.

**Verificado:** backend: tsc, lint y 110 tests (3 nuevos). Frontend: tsc, 206 tests (5 nuevos), lint con las reglas del CI y `vite build`. **Sin verificar en pantalla** ni con un usuario músico real.

---

## 2026-10-23 — Detalle de lista: "Copiar canciones" junto a "Copiar equipo" (frontend)

**Pedido de Pablo:** poner el botón de copiar las canciones al lado de "Copiar equipo" y sacarlo del encabezado.

**Cambio (`SetlistDetail.tsx`):** se sacó "Copiar lista" del encabezado (quedan eliminar y PDF). Debajo de las notas del equipo hay dos botones iguales, "Copiar canciones" y "Copiar equipo", uno al lado del otro. El mensaje de las canciones no cambió.

**Verificado:** tsc y lint (con los finales de línea del CI). **Sin verificar en pantalla.**

---

## 2026-10-23 — Generador de listas y canciones "enganchadas" (backend + frontend)

**Pedido de Pablo:** generar listas aleatorias o de un tema, con canciones con secuencia y que hace mucho no se tocan, para rotar el repertorio. La lista es de 3 alabanzas, 2 adoraciones y 1 ofrenda. Algunas canciones son "enganchados" (un audio con 3 o 4 temas): no pueden contar como una alabanza. Se detectan por la duración (alabanza de más de 10 minutos, del primer track o, si no hay, de YouTube) y se pidió que sea un boolean.

**Backend:** `songs.enganchado` (boolean nullable; migración `1761000000000-AddSongEnganchado`), en el DTO como opcional. `true`/`false` = decidido; `null` = sin evaluar.

**Frontend:**
- `canciones/lib/medley.ts`: `medleyFromDuration` (solo alabanzas; más de 600 s) y `resolveMedley` (usa lo decidido; si no, mide con `sequenceDuration`). Las adoraciones nunca son enganchado.
- Edición de canción (`UploadModal`): selector "Enganchado" con Automático / Sí / No.
- `setlists/lib/generator.ts` (con tests): sorteo con pesos. Candidatas: canciones con secuencia (y del tema elegido). Peso = días desde que se tocó por última vez (nunca tocada = 365, el tope); no se sugiere lo tocado hace menos de 14 días si hay otras; el peso baja si ya hay una del mismo artista. Un enganchado ocupa 2 lugares de las 3 alabanzas y entra a lo sumo uno por lista; la ofrenda nunca es un enganchado. Si no alcanzan canciones del tema, completa con otras y lo avisa. `lastPlayedBySong` saca la última vez de las fechas de las listas.
- `NewSetlistModal`: panel "Sugerir una lista" (tema o al azar, "Generar lista" / "Generar de nuevo"), que carga las canciones y sus secciones. Cada canción tiene un 🎲 para cambiarla por otra del mismo tipo. El enganchado se mide solo al sortear y se guarda en la canción (si quien arma la lista puede editar canciones).

**Supuestos a confirmar:** un enganchado cuenta como 2 alabanzas (`MEDLEY_SLOTS`); la ofrenda sale de las alabanzas; "hace mucho" = más días sin tocarse, con tope de un año; 14 días de descanso. Cuándo se tocó sale de las listas cargadas en la app (no cuentan listas eliminadas ni anteriores a la app). La ofrenda, si cambia a Evento Especial, deja de tener sección.

**Deploy:** primero el backend (migración), después el frontend. Con `forbidNonWhitelisted`, un backend viejo rechazaría `enganchado` al editar una canción.

**Verificado:** backend: tsc, lint y 107 tests. Frontend: tsc, 201 tests (23 nuevos), lint con las reglas del CI y `vite build`. **Sin verificar en pantalla** ni contra la base real.

---

## 2026-10-23 — Nueva lista: tipo por defecto "Culto Domingo a la tarde" (frontend)

**Pedido de Pablo:** que "Nueva lista" venga con "Culto Domingo a la tarde" elegido (antes, "a la mañana").

**Cambio (`NewSetlistModal.tsx`):** el tipo inicial pasa a "Culto Domingo a la tarde". La hora por defecto del campo de fecha sigue en 10:30 (no se tocó).

**Verificado:** tsc. **Sin verificar en pantalla.**

---

## 2026-10-23 — Listas: editar y eliminar antes de la fecha, bloqueadas después (frontend)

**Pedido de Pablo:** una lista que todavía no se tocó se tiene que poder editar (cambiar la fecha, sumar o sacar integrantes) y eliminar del todo. Una que ya se tocó no se modifica ni se elimina. Sacar el botón de "pasar al historial": pasa sola cuando llega la fecha.

**Regla (`lib/setlist-status.ts`, `isPlayed`):** una lista "ya se tocó" desde el día DESPUÉS de su fecha (la del domingo sigue editable todo el domingo). Antes pasaban al historial las que estaban marcadas así a mano o con fecha vencida; ahora solo cuenta la fecha: Próximos = fecha de hoy en adelante, Historial = fecha pasada.

**Cambio:**
- `SetlistCard`: se sacó el botón de mandar al historial (y la prop `onToggleUpcoming`).
- `SetlistsPage`: pasa al detalle `canEdit` (permiso de editar y no se tocó), `canDelete` (permiso de eliminar y no se tocó) y `locked`. Eliminar llama a `removeSetlist` (nuevo en `useApp` y en `SetlistsService.deleteSetlist`; el backend ya tenía `DELETE /setlists/:id`, que es baja lógica).
- `SetlistDetail`: con `canEdit` aparece "Fecha y hora" (solo de hoy en adelante; si el título era la fecha, la sigue), una ✕ por integrante para sacarlo y "+ Agregar integrante…" (líderes y músicos activos; si toca un solo instrumento se marca solo). Con `canDelete`, un botón de tacho en el encabezado, con confirmación. Si la lista ya se tocó, un aviso "Esta lista ya se tocó: no se puede modificar ni eliminar". "Copiar" y el PDF siguen funcionando.
- Helpers nuevos: `date-title.ts` y `assignable.ts` (los usa también `NewSetlistModal`).

**Pendiente / ojo:** el bloqueo es solo del frontend; el backend sigue aceptando editar una lista pasada si alguien llama a la API directo. Las listas anteriores que estaban marcadas a mano como historial pero con fecha futura vuelven a aparecer en Próximos.

**Verificado:** tsc, 188 tests (8 nuevos), lint sin errores (con los finales de línea del CI) y `vite build`. **Sin verificar en pantalla.**

---

## 2026-10-15 — Canciones: "Filtros" en la fila del buscador (frontend)

**Pedido de Pablo:** poner el botón de filtros a la derecha, en la misma línea que el buscador.

**Cambio (`EscucharPage.tsx`):** el botón "Filtros" pasa a la fila del buscador, después del selector de vista, con la misma altura (40 px). En celular muestra solo el ícono (y el contador si hay filtros activos). La fila de pastillas de filtros activos solo aparece cuando hay alguno.

**Verificado:** tsc. **Sin verificar en pantalla.**

---

## 2026-10-15 — Historial: buscar por canción para saber cuándo se tocó (frontend)

**Pedido de Pablo:** que el buscador del historial encuentre listas por nombre de canción, para saber cuándo se tocó. También pidió sacar el cartel "Solo líderes pueden crear listas de canciones".

**Cambio:**
- `SetlistsPage.tsx`: el historial filtra por nombre de la lista **o** por canción (sin acentos ni mayúsculas, `matchesSearch`). Si alguna lista coincide por canción, arriba aparece "Se tocó en N listas. La última vez: domingo, 11 de octubre de 2026" (por fecha del servicio). El placeholder pasa a "Buscar lista o canción…".
- `SetlistCard.tsx`: prop nueva `highlightSong`. En el historial, las canciones que coinciden con la búsqueda se marcan en dorado en la línea de canciones.
- Se sacó el `LockedHint` "Solo líderes pueden crear listas de canciones" del encabezado: quien no puede crear simplemente no ve el botón "Nueva lista".

**Verificado:** tsc, 182 tests y lint. **Sin verificar en pantalla.**

---

## 2026-10-15 — Listas predefinidas solo para líderes y admins (backend + frontend)

**Pedido de Pablo:** las listas predefinidas solo las pueden ver líderes y admins.

**Cambio:**
- **Backend** (`setlist-templates.controller.ts`): `GET /setlist-templates` pasa a pedir `setlist:write` (el mismo permiso que crear listas) en vez de `setlist:read`. Así un músico tampoco las obtiene llamando a la API.
- **Frontend** (`SetlistsPage.tsx`): la sección "Listas predefinidas" y su carga solo están con `can("createSetlist")` (= `setlist:write`). Los demás no la ven ni la piden.

Esto deja sin efecto, para quien no es líder ni admin, lo de "abrir una predefinida para ver sus canciones" de hoy. Los líderes la siguen pudiendo abrir.

**Verificado:** backend: tsc y 107 tests. Frontend: tsc y lint. **Sin verificar en pantalla.**

---

## 2026-10-15 — Menú lateral: fijo solo en compu, ☰ en tablet (frontend)

**Pedido de Pablo:** en tablet el menú lateral ocupaba lugar. Primero se probó un menú angosto de íconos que se abría al pasar el mouse. No le gustó cómo se veía y pidió que en tablet se use el ☰, como en el celular, y que en compu quede abierto y fijo.

**Cambio:** el corte pasa de `lg` (1024 px) a `xl` (1280 px). Desde `xl`, menú fijo de 272 px (`AppLayout`). Debajo, el botón ☰ y el menú deslizable del celular (`MobileSidebar`, `xl:hidden`). Se ajustaron el padding del contenido (`xl:pl-[272px]`), el `MiniPlayer` (`xl:left-[288px]`) y las partículas de Inicio (`xl:left-[272px]`). Se descartó la versión angosta: `Sidebar.tsx` volvió a como estaba antes, sin la prop `collapsible`.

**Verificado:** tsc. **Sin verificar en pantalla.**

---

## 2026-10-15 — Letras/Acordes en tablet: la lista se pliega (frontend)

**Pedido de Pablo:** en una tablet se veían el menú, la lista de canciones y la hoja en tres columnas, y la hoja quedaba muy angosta.

**Cambio (`AcordesPage.tsx`, `LetrasPage.tsx`):** la lista de canciones fija al costado aparece recién desde `xl` (1280 px) en vez de `lg` (1024 px). En tablet se comporta como en celular: buscador arriba y la lista se despliega al tocarlo, y la hoja usa todo el ancho que deja el menú. En Acordes, los botones de reproducir y pistas de la tarjeta de la canción también se muestran hasta `xl`, porque sin la lista visible es desde donde se reproduce.

**Verificado:** tsc. **Sin verificar en pantalla.**

---

## 2026-10-15 — Letras/Acordes desde una lista: el buscador no abre el teclado (frontend)

**Pedido de Pablo:** al entrar a Letras o Acordes desde una lista, el buscador muestra solo las 5 o 6 canciones de la lista. No hace falta escribir, así que no quiere que se abra el teclado del celular.

**Cambio (`AcordesPage.tsx`, `LetrasPage.tsx`):** con `songIds` (se entró desde una lista), el input queda `readOnly` con `inputMode="none"`: tocarlo despliega las canciones sin abrir el teclado. El placeholder pasa a "Canciones de la lista". Sin lista, el buscador sigue como siempre.

**Verificado:** tsc. **Sin verificar en pantalla** (lo del teclado solo se puede probar en un celular).

---

## 2026-10-15 — Detalle de lista sin selector de tono (frontend)

**Pedido de Pablo:** sacar el selector de tonalidad de cada canción en el detalle de la lista.

**Cambio (`SetlistDetail.tsx`):** se sacó el `select` de tono (y el import de `KEYS`). El tono de cada canción en la lista (`item.key`) se sigue guardando como venía (el de la predefinida o el original). "Copiar lista" lo sigue mostrando entre paréntesis si difiere del original, y el PDF también.

**Verificado:** tsc. **Sin verificar en pantalla.**

---

## 2026-10-15 — Tarjeta de lista sin "Lidera …" (frontend)

**Pedido de Pablo:** sacar "Lidera …" de las tarjetas de Listas.

**Cambio (`SetlistCard.tsx`):** se sacó la línea. Mostraba quién creó la lista (`leaderId` = quien la arma); estaba desde antes, no era de un cambio reciente. La fila de fotos del equipo solo aparece si la lista tiene equipo. Antes quedaba un hueco vacío.

**Verificado:** tsc. **Sin verificar en pantalla.**

---

## 2026-10-15 — Acordes: tono y letra en la misma fila en pantallas chicas (frontend)

**Pedido de Pablo:** en un celular chico, "Tono" y "Letra" quedaban uno debajo del otro y "En vivo" se partía en dos líneas.

**Cambio (`AcordesPage.tsx`):** tono y letra van juntos en una fila que no se parte. En pantallas chicas la etiqueta va arriba del control y los controles son un poco más angostos; desde `sm` quedan como antes (etiqueta al lado). Los botones En vivo / PDF / Editar llevan `whitespace-nowrap`.

**Verificado:** tsc. **Sin verificar en pantalla.**

---

## 2026-10-15 — "Copiar equipo" y notas del líder (backend + frontend)

**Pedido de Pablo:** además de copiar la lista de canciones, copiar el equipo asignado para esa fecha con el formato que pega el líder en el grupo (instrumento: nombre, Voces en viñetas, Sonido y Multimedia), y sumarle las notas que escribe ("Todos debemos estudiar los temas…").

**Backend:** `Setlist.notes` (text nullable, migración `1760900000000-AddSetlistNotes`). Va en el DTO como opcional, con hasta 4000 caracteres. Al guardar se recorta, y si queda vacío pasa a null.

**Frontend:**
- `setlists/lib/team-whatsapp.ts` (nuevo, con tests): `teamToWhatsapp`. Título de la lista en negrita; un renglón por instrumento en el orden de `INSTRUMENTS`, también los vacíos ("Bajo:"), para completar como en el mensaje del líder; "*Voces:*" en viñetas; "Sonido:" y "Multimedia:"; y las notas al final. Nombres de pila.
- `SetlistDetail`: el botón "Copiar" pasa a ser "Copiar lista". Debajo del equipo hay un cuadro "Notas para el equipo", editable por quien puede editar (se guarda al salir del cuadro) y de solo lectura para el resto, y el botón "Copiar equipo".
- Tipos, servicio y `useApp.updateSetlist` mandan y leen `notes`.

**Deploy:** primero el backend (migración), después el frontend. Con `forbidNonWhitelisted`, un backend viejo rechazaría `notes` al editar una lista.

**Verificado:** backend: tsc, lint y 107 tests. Frontend: tsc, 182 tests (2 nuevos) y lint sin errores. **Sin verificar en pantalla** ni contra la base real.

---

## 2026-10-15 — Nueva lista: el título con fecha sigue a la fecha (frontend)

**Pedido de Pablo:** al partir de una predefinida llamada "Domingo 04/10" y cambiar la fecha al 25/10, el nombre quedaba "Domingo 04/10".

**Causa y cambio (`NewSetlistModal.tsx`):** el título dejaba de seguir a la fecha si venía de una predefinida o si se había escrito a mano. Ahora, si el título es solo una fecha con el formato de siempre ("Domingo 04/10", ver `isDateTitle`), se sigue actualizando al cambiar la fecha, aunque venga de una predefinida o se haya escrito así. Un título propio ("Santa Cena", "Ensayo general") se respeta como antes.

**Verificado:** tsc. **Sin verificar en pantalla.**

---

## 2026-10-15 — Listas: predefinidas que se abren y lista asignada destacada (frontend)

**Pedido de Pablo:** que se pueda ver el contenido de una lista predefinida, porque hay gente que entra solo para verla. Y que, cuando entra un músico, se destaque la lista en la que está asignado.

**Cambio:**
- `SetlistsPage.tsx`: tocar el nombre de una lista predefinida la abre (con una flecha que gira): se ven sus canciones por sección (Alabanzas / Adoración / Ofrenda, con `groupBySection`) y el tono de cada una. Tocar de nuevo la cierra. Funciona para cualquiera que pueda leer listas; "Ponerle fecha" y eliminar siguen siendo solo para quien puede crear. Dice "canción" en singular si hay una sola.
- `SetlistCard.tsx`: si el usuario está en el equipo de la lista, la tarjeta tiene borde y fondo dorados, un brillo, y la etiqueta "Estás asignado · Voz, Teclado" (con lo que toca en esa lista). En Historial no se atenúa.

**Verificado:** tsc y 180 tests. **Sin verificar en pantalla.**

---

## 2026-10-15 — Nueva lista: equipo elegido por instrumento (frontend)

**Pedido de Pablo:** dividir "Equipo asignado" por instrumento: "Voces" con los nombres para elegir, "Guitarra eléctrica" con los suyos, y así.

**Cambio (`NewSetlistModal.tsx`):**
- Un grupo por instrumento, en el orden de `INSTRUMENTS` ("Voz" se muestra como "Voces"). Cada grupo lista a los líderes y músicos activos que lo tienen cargado; solo aparecen los grupos con alguien.
- Tocar un nombre lo asigna a ese instrumento en esta lista (`teamInstruments`) y lo suma al equipo. Si se le sacan todos los instrumentos, sale del equipo. Una persona puede estar en varios grupos.
- Los que no tienen instrumentos cargados van en "Sin instrumentos cargados", donde se los suma o saca del equipo sin instrumento.
- Reemplaza a la fila de nombres y al bloque "X toca:".
- Quien arma la lista ya no entra al equipo por defecto si es admin (los admins no se asignan y no aparecen en la lista).

**Verificado:** tsc y 180 tests. **Sin verificar en pantalla.**

---

## 2026-10-15 — Orden del servicio dividido en Alabanzas / Adoración / Ofrenda (backend + frontend)

**Pedido de Pablo:** que las listas se armen como las arman sus líderes. En Cultos y Ensayos el orden del servicio se divide en Alabanzas, Adoración y Ofrenda. Al agregar una canción va sola a la sección de su tipo, pero se puede cambiar (por ejemplo, pasar una alabanza a la ofrenda). En Evento Especial, una canción detrás de otra, sin secciones. Las listas predefinidas también guardan la sección. Las canciones sin tipo van a Alabanzas.

**Backend:**
- `SetlistItem.section`: varchar nullable, con valor `alabanza`, `adoracion` u `ofrenda` (`SETLIST_SECTIONS`). Migración `1760800000000-AddSetlistItemSection`.
- `SetlistItemDto.section`: opcional, validado con `@IsIn`.
- `SetlistsService` (create/update) la guarda. Las predefinidas la guardan en su jsonb `items` (`toItems`).
- null = sin sección: Evento Especial, o listas anteriores.

**Frontend:**
- `setlists/lib/sections.ts` (nuevo, con tests): `usesSections(type)` (todo menos Evento Especial), `defaultSection` (Adoración → adoracion; el resto, incluso sin tipo, → alabanza), `sectionOf` (la guardada o la del tipo), `groupBySection` e `itemsForType`. Este último, al guardar con secciones, ordena por sección y le pone la suya a cada ítem; en Evento Especial la quita.
- `NewSetlistModal`: el orden del servicio muestra los tres títulos con sus canciones y numeración corrida. Cada canción tiene un desplegable para cambiar de sección (más fácil que arrastrar en el celular). Se puede arrastrar dentro de una sección, a otra canción (pasa a su sección) o al título de una sección. Una sección vacía muestra "Sin canciones…". Al guardar, `itemsForType`.
- `SetlistDetail`: títulos de sección; las listas anteriores se muestran agrupadas por el tipo de cada canción. Con permiso de edición, cada canción tiene el desplegable de sección; mover, cambiar tono o quitar guardan ordenado por sección.
- "Copiar" (`whatsapp.ts`): con secciones guardadas usa esas. Listas anteriores, la deducción de antes (la última canción es la ofrenda). Evento Especial, sin títulos.
- PDF (`lib/pdf.ts`): títulos de sección en dorado y numeración corrida.
- Tipos, servicios y `useApp.updateSetlist` mandan y leen `section`.

**Deploy:** primero el backend (con la migración) y después el frontend. Un backend sin la columna rechazaría `section` en el DTO (whitelist) si el frontend nuevo llega antes.

**Verificado:** backend: tsc, lint y 107 tests. Frontend: tsc, 180 tests (5 nuevos de secciones y 2 de WhatsApp) y `vite build`. **Sin verificar en pantalla** ni contra la base real (la migración no se corrió en local).

---

## 2026-10-15 — Listas predefinidas: explicación en una burbuja "?" (frontend)

**Pedido de Pablo:** la explicación debajo de "Listas predefinidas" ocupaba mucho lugar. Quiere un "?" al lado del título que la muestre en una burbuja.

**Cambio:** componente nuevo `components/common/HelpBubble.tsx`: un ícono "?" que abre un `Popover` de vidrio con el texto, y se cierra tocando afuera. En `SetlistsPage.tsx` el párrafo pasa a la burbuja al lado del título. El componente se puede reusar en otras secciones con explicación.

**Verificado:** tsc y lint. **Sin verificar en pantalla.**

---

## 2026-10-15 — Nueva lista: filtro de alabanzas / adoraciones (frontend)

**Pedido de Pablo:** un desplegable a la derecha del buscador de canciones para filtrar por alabanzas o adoraciones.

**Cambio (`NewSetlistModal.tsx`):** al lado del buscador hay un `select` con "Todas" y los tipos de las canciones cargadas ("Alabanza" se muestra como "Alabanzas" y "Adoración" como "Adoraciones"). Filtra los resultados junto con la búsqueda y se pone dorado si hay un tipo elegido. Los tipos salen de las canciones ya cargadas, sin pedirlos al backend.

**Verificado:** tsc y 173 tests. **Sin verificar en pantalla.**

---

## 2026-10-15 — Duración de la lista: primer track, si no YouTube (frontend)

**Pedido de Pablo:** la duración total de una lista se calcula con la duración del primer track subido de cada canción. Si la canción no tiene tracks, con la duración del video de YouTube.

**Cambio (`canciones/lib/sequence-duration.ts`):** `sequenceDuration` sigue este orden: 1) el primer track (menor `order`); 2) si no hay o no se pudo leer, el audio principal; 3) si no, `song.duration`, solo si la canción tiene `youtubeVideoId` y la duración es mayor que 0 (`youtubeDuration`). Antes iba primero el audio principal y nunca usaba YouTube, así que esas canciones contaban como "sin duración". Se actualizaron los textos de ayuda de `ListDuration.tsx`.

**Supuesto:** el pedido no mencionaba el audio principal; quedó como segunda opción, antes de YouTube. Supone que `song.duration` es la duración del video.

**Verificado:** test nuevo de `youtubeDuration`, 173 tests y tsc. **Sin verificar en pantalla.**

---

## 2026-10-15 — Nueva lista: equipo solo con líderes y músicos, y sus instrumentos (frontend)

**Pedido de Pablo:** en "Equipo asignado" solo tienen que aparecer líderes y músicos, nunca los admins. Y para cada integrante, solo los instrumentos que tiene asignados.

**Cambio (`NewSetlistModal.tsx`):**
- Lista para elegir: activos, que no sean admin (`isAdmin`) y con rol Líder o Músico, con o sin tilde y sin importar mayúsculas. Antes un admin veía a todos (`visibleTeam`).
- "X toca:" muestra solo `u.instruments`. Antes, si no tenía ninguno cargado, se mostraban todos (`INSTRUMENTS`). Ahora, sin instrumentos aparece "No tiene instrumentos cargados. Se cargan desde Equipo."

**Ojo:** un integrante que sea admin y también músico no aparece, porque el pedido fue excluir a los admins. Los rangos se reconocen por el nombre del rol ("Líder", "Músico"); si se renombran, hay que actualizar el filtro.

**Verificado:** tsc y 172 tests. **Sin verificar en pantalla.**

---

## 2026-10-15 — Detalle de lista: sin íconos por canción y sin desbordarse (frontend)

**Pedido de Pablo:** al abrir una lista en el celular la pantalla se veía mal (corrida hacia un costado), y no usa los íconos ♪ y T de cada canción.

**Cambio (`SetlistDetail.tsx`):**
- Se sacaron los botones "Abrir acordes" (♪) y "Abrir letra" (T) de cada fila. Tocar la canción la sigue abriendo según "Abrir canciones como: Acordes / Letras".
- La grilla usa `minmax(0,1fr)` y la tarjeta `min-w-0`. Antes, un título largo con `truncate` ensanchaba la columna y la página en celular, igual que pasaba con las tarjetas de Listas. El tono y el tacho llevan `shrink-0`.

**Verificado:** tsc y lint. **Sin verificar en pantalla.**

---

## 2026-10-15 — Listas: tarjeta reacomodada para celulares chicos (frontend)

**Pedido de Pablo:** en un celular chico, la tarjeta de la lista se rompía. El tipo de evento se partía en dos líneas y el título y la fecha quedaban en una franja angosta, porque "6 canciones" y los dos botones ocupaban una columna a la derecha.

**Cambio (`SetlistCard.tsx`):**
- **Arriba:** el tipo de evento en una línea (se corta con "…") y los botones (guardar como predefinida, próximas) a la derecha.
- **Debajo, a todo el ancho:** el título, la fecha (con mayúscula inicial) y una línea con "N canciones" (singular si es una) y la duración.

**Verificado:** tsc y lint. **Sin verificar en pantalla.**

---

## 2026-10-15 — Nueva lista: buscador arriba al tocarlo y resultados justo debajo (frontend)

**Pedido de Pablo:** en celular, al tocar el buscador el teclado tapa media pantalla. Quiere que el buscador quede primero y las canciones encontradas justo debajo, con las sugeridas en otro lado.

**Cambio (`NewSetlistModal.tsx`):**
- Al enfocar el buscador, a los 300 ms (cuando el teclado ya achicó la pantalla) el modal se desplaza hasta dejar el buscador arriba (`scrollIntoView` con `block: "start"`).
- La lista de resultados va pegada debajo del buscador. "Menos tocadas (últimos 5 meses)" y "Sugeridas para rotar" pasan abajo de los resultados, antes de "Orden del servicio".

**Verificado:** tsc y 172 tests. **Sin verificar en pantalla** (el desplazamiento con el teclado solo se puede probar en un celular).

---

## 2026-10-15 — Nueva lista: en celular ocupa toda la pantalla (frontend)

**Pedido de Pablo:** primer ajuste del modal "Nueva lista de canciones": que llegue hasta arriba.

**Cambio (`NewSetlistModal.tsx`):** en celular el modal ocupa toda la pantalla (`h-dvh`, respeta el área segura de arriba), en vez de ser una hoja que llegaba al 92 % con la página asomando arriba. Desde `sm` sigue siendo un recuadro centrado con borde y esquinas redondeadas.

**Verificado:** tsc y lint. **Sin verificar en pantalla.**

---

## 2026-10-13 — Letras y Acordes: partículas detrás del buscador (frontend)

**Pedido de Pablo:** partículas doradas detrás de la lista del buscador ("Saltar a canción…").

**Cambio:** componente nuevo `components/common/GoldParticles.tsx` (9 partículas fijas sobre un sombreado dorado radial tenue arriba a la izquierda y abajo a la derecha, agregado a pedido de Pablo porque las partículas solas se veían sueltas; reusa `hero-particle`, quietas con "reducir movimiento"). Va de fondo en el panel del buscador de `AcordesPage.tsx` y de `LetrasPage.tsx`; el panel y su lista llevan `relative` para quedar encima de las partículas.

**Verificado:** tsc y lint. **Sin verificar en pantalla.**

---

## 2026-10-13 — Reproductor completo: brillo dorado, partículas y controles en vidrio (frontend)

**Pedido de Pablo:** en el reproductor a pantalla completa, sumar un sombreado dorado y partículas arriba, y mejorar con vidrio la barra de controles de abajo.

**Cambio (`FullPlayer.tsx`):**
- **Encabezado de la canción:** un brillo dorado radial desde arriba a la izquierda y 7 partículas doradas que flotan (reusa `hero-particle` de Inicio, que se queda quieta con "reducir movimiento"). El círculo decorativo grande ahora tiene un borde dorado tenue.
- **Barra de controles:** vidrio (`bg-card/55`, `backdrop-blur-2xl`, saturación), borde claro arriba, sombra hacia arriba y un brillo dorado tenue desde abajo.

**Verificado:** tsc y lint. **Sin verificar en pantalla.**

---

## 2026-10-13 — Canciones: tarjetas con detalles dorados (frontend)

**Pedido de Pablo:** llevar el estilo dorado de Inicio a la vista de tarjetas de Canciones.

**Cambio (`EscucharPage.tsx`, vista de tarjetas):**
- **La que suena:** borde dorado, un degradado dorado tenue arriba, un brillo dorado alrededor, el título en degradado dorado y un ecualizador dorado sobre la portada (quieto en pausa).
- **Al pasar el mouse:** la tarjeta sube con un brillo dorado suave, la portada se agranda apenas y aparece un botón ▶︎ dorado encima.
- Las tarjetas entran con una animación escalonada y tienen esquinas más redondeadas.
- **Abajo:** solo la duración, sin el tono, igual que en el listado. Antes "F# · 13:41" se partía en dos líneas.

**Verificado:** tsc y lint. **Sin verificar en pantalla.**

---

## 2026-10-13 — Inicio: portada rediseñada (frontend)

**Pedido de Pablo:** mejorar la portada de Inicio, que le gustaba pero se sentía mejorable.

**Cambio (`InicioPage.tsx`, `styles.css`):**
- **Fondo:** cielo oscuro con un resplandor dorado desde arriba ("cielos abiertos") y un toque violeta al centro, en vez del degradado anterior. Suma 10 partículas doradas fijas que suben y se desvanecen despacio.
- **Logo:** grande y centrado (144–176 px), con un halo dorado que "respira" cada 5 s. Antes era chico al lado del título en celular.
- **Título:** centrado en una línea ("Cielos *Abiertos*", dorado), "Ministerio de Adoración" y la frase "Adorando en espíritu y en verdad" en cursiva. Se sacó la segunda oración.
- **Próxima lista:** una tarjeta de vidrio dentro de la portada, con nombre, fecha, cantidad de canciones y cuenta regresiva ("hoy", "mañana", "en N días"). Lleva a Listas. Solo aparece si el usuario puede ver listas y hay una de hoy en adelante. Reemplaza a los botones "Ir a Acordes" y "Ver listas", que ya están en el menú. La tarjeta "Próxima lista" de abajo sigue igual.
- **Animaciones:** `hero-halo` y `hero-particle` en `styles.css`. Con `prefers-reduced-motion` quedan quietas.
- **Partículas que suben (pedido posterior de Pablo):** una capa fija detrás de todo el contenido de Inicio, con 12 partículas doradas que suben desde abajo de la pantalla hasta arriba en 16–23 s, balanceándose apenas. Pasan por detrás de la portada y las tarjetas, que van en `relative`. En compu la capa empieza después del menú lateral. Con `prefers-reduced-motion` no se muestran (`rising-particle` en `styles.css`).

**Aviso (datos, no código):** la próxima lista del 11/10 se llama "Domingo 04/10". El nombre no se actualizó al cambiarle la fecha.

**Verificado:** tsc, lint y `vite build`. **Sin verificar en pantalla.**

---

## 2026-10-13 — Equipo: botón "Bajas" más compacto (frontend)

**Pedido de Pablo:** acomodar el botón "Mostrar dados de baja", que en el celular quedaba solo en una segunda fila, a la derecha.

**Cambio (`EquipoPage.tsx`):** el botón pasa a ser "Bajas" con un ícono (`UserX`) y entra en la misma fila que los filtros de rol. Se pone rojo cuando está activo. El texto completo ("Mostrar/Ocultar dados de baja") queda como `title`, y el estado se expone con `aria-pressed`.

**Verificado:** tsc y lint. **Sin verificar en pantalla.**

---

## 2026-10-13 — Encabezado: las acciones bajan de fila si no entran (frontend)

**Pedido de Pablo:** en Estadísticas, en el celular, el título del encabezado quedaba cortado ("Estadí…") por los controles de Mes/Rango y el selector de mes.

**Cambio (`AppLayout.tsx`):** la fila del encabezado hace `flex-wrap` y el título tiene un ancho mínimo (`min-w-40`). Si las acciones de la página no entran al lado, bajan a una segunda fila en vez de cortar el título. En las páginas con acciones chicas (el "+" de Canciones, por ejemplo) no cambia nada, porque entran al lado.

**Verificado:** tsc y lint. **Sin verificar en pantalla.**

---

## 2026-10-13 — Listas en celular: la página ya no se ensancha (frontend)

**Pedido de Pablo:** la pantalla de Listas no se adaptaba al celular: la página quedaba más ancha que la pantalla y se desplazaba de costado.

**Causa:** la última línea de cada tarjeta (los títulos de las canciones unidos por "·") usa `truncate`, pero la tarjeta estaba en una grilla sin columnas definidas en celular. La columna crecía al ancho de esa línea entera, así que una lista con muchas canciones estiraba toda la página.

**Cambio:** `SetlistsPage.tsx`: las tres grillas (predefinidas, próximas, historial) usan `grid-cols-[minmax(0,1fr)]` en celular. `SetlistCard.tsx`: la tarjeta lleva `min-w-0`, el título hace salto de línea si es largo y "Lidera …" se corta con "…".

**Verificado:** tsc y lint. **Sin verificar en pantalla.**

---

## 2026-10-13 — Canciones: filtros rediseñados (frontend)

**Pedido de Pablo:** los filtros (desplegables nativos "Tipo: todos", "Secuencia: todas", "Tema: todos") se veían muy básicos, y en el celular el de Tema se cortaba.

**Cambio (`EscucharPage.tsx`):**
- Buscador y selector de vista en una fila, con estilo vidrio y 40 px de alto.
- Abajo, un botón **"Filtros"** de vidrio con un contador dorado de filtros activos. Abre un panel de vidrio que sube desde abajo en el celular y aparece centrado en la computadora. Cada grupo (Tipo, Secuencia, Tema) se elige con pastillas, con "Todos" para no filtrar; tocar la pastilla elegida la desmarca. Abajo del panel están "Limpiar" y "Ver N canciones".
- Los filtros activos se muestran como pastillas doradas al lado del botón, con ✕ para quitarlos de un toque.
- `FilterGroup` reemplaza a `filterSelectClass`. La lógica de filtrado no cambió: sigue siendo un tema a la vez.

**Verificado:** tsc, 172 tests y lint. **Sin verificar en pantalla.**

---

## 2026-10-13 — Encabezado con el brillo dorado del menú (frontend)

**Pedido de Pablo:** sumar al encabezado de las páginas el brillo dorado sutil del menú lateral.

**Cambio (`AppLayout.tsx`):** el encabezado lleva el mismo círculo `bg-primary/10` con `blur-3xl` arriba a la izquierda, recortado por el borde del encabezado (`overflow-hidden`).

**Verificado:** tsc. **Sin verificar en pantalla.**

---

## 2026-10-13 — Lista de Canciones con más estilo (frontend)

**Pedido de Pablo:** la lista de Canciones se veía muy básica.

**Cambio (`EscucharPage.tsx`, vista de lista):**
- **Portada:** más grande en celular (56 px, esquinas redondeadas). Al pasar el mouse aparece ▶︎ encima.
- **Canción que suena:** fondo de vidrio, una barra dorada con brillo a la izquierda y, sobre la portada, un ecualizador animado (reusa la animación `eq-bar` del reproductor). En pausa las barras quedan quietas.
- **A la derecha (celular):** la duración, al lado del botón "⋯", como en un reproductor (el tono se sacó a pedido de Pablo).
- **Temas (celular):** texto chico "Fe · Restauración" (hasta 2) en vez de pastillas con "+N".
- Las filas entran con una animación escalonada corta. Más espacio entre filas y el título en negrita.
- La vista de computadora (columnas) solo cambia en el fondo de la fila activa y la barra dorada.

**Verificado:** tsc, 172 tests y lint. **Sin verificar en pantalla.**

---

## 2026-10-13 — Menú lateral con estilo vidrio (frontend)

**Pedido de Pablo:** llevar el estilo vidrio del reproductor también al menú lateral.

**Cambio (`Sidebar.tsx`, `AppLayout.tsx`):**
- Fondo translúcido (`bg-sidebar/65`) con desenfoque fuerte y un brillo dorado tenue arriba a la izquierda. El borde derecho pasa a ser una línea blanca sutil.
- El ítem activo es una tarjeta de vidrio: fondo blanco al 6 %, aro sutil y reflejo arriba. Al pasar el mouse, un fondo blanco al 4 %.
- El perfil y "Cerrar sesión" quedan en una tarjeta de vidrio redondeada en vez de separados por una línea.
- En el celular, el fondo que oscurece la pantalla al abrir el menú pasa a ser más liviano (negro al 45 % + desenfoque), así se nota el vidrio del panel.

**Verificado:** tsc y lint. **Sin verificar en pantalla.**

---

## 2026-10-13 — Acordes: controles de la canción reordenados (frontend)

**Pedido de Pablo:** no le gustaba cómo se veían los íconos de la tarjeta de la canción. Estaban mezclados ("En vivo" y PDF al lado del tono, "Editar" solo en una fila) y cada uno tenía un estilo distinto.

**Cambio (`AcordesPage.tsx`):** la tarjeta queda en tres bloques separados por una línea:
1. **La canción:** título y datos a la izquierda; favorito, pistas y play (estos dos, solo en celular) a la derecha.
2. **Cómo se ve la hoja:** "Tono − G +" y "Letra − 12px +", con etiqueta, y el selector "Letra + acordes / Solo acordes" (a lo ancho en celular).
3. **Acciones:** En vivo (dorado, la principal), PDF y Editar con el mismo estilo de ícono + texto. Mientras se edita, en este lugar aparecen "Pasar el texto a…", Cancelar y Guardar.

Todos los controles miden lo mismo de alto (`h-10`) y tienen el mismo borde redondeado. No cambió ninguna funcionalidad.

**Verificado:** tsc, 172 tests y lint. **Sin verificar en pantalla.**

---

## 2026-10-13 — Pantalla completa de Letras y Acordes: anterior/siguiente y girar (frontend)

**Pedido de Pablo:** al entrar a la pantalla completa desde una lista, pasar a la canción anterior o siguiente sin salir, buscarla y volver a entrar. También un botón para girar la pantalla. Además pidió sacar el cartel "Para salir de la pantalla completa, arrastrá".

**Cambio:**
- `components/common/ListNav.tsx` (nuevo): botones ‹ › arriba a la izquierda, solo si se entró desde una lista (`songIds`). Se desactivan en la primera y la última canción. `listNeighbors` arma los callbacks a partir del orden de la lista.
- `LetrasPage.tsx`: ya no sale de la pantalla completa al cambiar de canción.
- En las dos pantallas, el contenedor lleva `key={song.id}`, así cada canción arranca desde arriba.
- Botón girar (`lib/screen-orientation.ts`): alterna vertical ↔ horizontal con `screen.orientation.lock`. Solo aparece en pantallas táctiles con soporte (Chrome en Android, con la pantalla completa del navegador activa). En iPhone no existe y no se muestra. Al salir de la pantalla completa se suelta el bloqueo (`exitBrowserFullscreen`).

**No se hizo:** el cartel "Para salir de la pantalla completa…" lo muestra Chrome cada vez que una página pide pantalla completa, y ninguna página web lo puede ocultar.

**Verificado:** tsc, 172 tests y lint sin errores en los archivos tocados. **Sin verificar en pantalla** (girar solo se puede probar en un celular Android).

---

## 2026-10-13 — Reproductor de abajo con estilo vidrio (frontend)

**Pedido de Pablo:** un reproductor tipo "glass" como el de una maqueta que le gustó: una píldora flotante translúcida.

**Cambio (`MiniPlayer.tsx`):** el reproductor deja de ser una barra pegada al borde y pasa a flotar, separado de los costados y de abajo (respeta el área segura del celular). Es translúcido (`bg-card/55`), con desenfoque fuerte, borde claro sutil y sombra.
- **En celular:** píldora redondeada con portada circular, título y artista ocupando el espacio libre, favorito, pistas relacionadas (si hay), un botón nuevo para abrir el reproductor completo y el play dorado más grande.
- **Desde `sm`:** barra flotante con esquinas redondeadas y los mismos controles de antes.

El padding inferior de las páginas (`pb-32`) sigue alcanzando.

**Verificado:** tsc y 172 tests. **Sin verificar en pantalla.**

---

## 2026-10-13 — Video flotante chico sin franjas negras (frontend)

**Pedido de Pablo:** la ventanita flotante del video se veía con un contorno negro, como si el video no la llenara.

**Causa:** la ventana chica es un cuadrado de 200×200 (el mínimo que exige YouTube para el reproductor embebido), y un video 16:9 adentro queda con franjas negras arriba y abajo. Algunos videos además traen franjas negras propias en la imagen; esas no se pueden quitar.

**Cambio (`FloatingVideoFrame.tsx`):** en la ventana chica, el video se agranda hasta cubrir el cuadrado y se recortan los costados. El iframe mide 356×200, así que sigue cumpliendo el mínimo de YouTube. La ventana grande (16:9) y la pantalla completa no cambian. El div que envuelve al video es siempre el mismo y solo cambian sus clases, para que el iframe no se vuelva a crear (ni se corte el video) al agrandar o achicar.

**Verificado:** tsc. **Sin verificar en pantalla.**

---

## 2026-10-13 — Portadas de YouTube en mejor calidad (frontend)

**Pedido de Pablo:** mejorar la calidad de las portadas.

**Causa:** las canciones con video usan la miniatura de YouTube. En los listados era `mqdefault` (320×180). Recortada en cuadrado quedaban 180×180, y en celulares de alta densidad se veía borrosa.

**Cambio (`ui-bits.tsx`, `FullPlayer.tsx`):** en los listados ahora se usa `hqdefault` (480×360, la tienen todos los videos). En las portadas grandes se usa `maxresdefault` (1280×720), con `hqdefault` de respaldo: `Cover` tiene una prop nueva, `hd`, que por defecto vale `true` con `size="lg"`, y el reproductor completo la activa. Las portadas subidas a mano no cambian: se muestran tal cual se subieron.

**Verificado:** tsc y 172 tests. **Sin verificar en pantalla.**

---

## 2026-10-13 — Nueva lista: se pueden agregar canciones sin secuencia (frontend)

**Pedido de Pablo:** en el celular no encontraba una canción al armar una lista. La causa no era el celular: el buscador solo mostraba canciones con secuencia (al menos un audio). Si hay que tocar una canción sin audio, se tiene que poder agregar igual.

**Cambio (`NewSetlistModal.tsx`):** el buscador muestra todas las canciones. Las que no tienen secuencia llevan "· Sin secuencia" al lado del artista. Las "Sugeridas para rotar" ahora sí filtran por secuencia, que era la intención y no se estaba aplicando. El filtro "Menos tocadas" sigue ordenando sobre el resultado de la búsqueda.

**Verificado:** tsc y 172 tests. **Sin verificar en pantalla.**

---

## 2026-10-10 — El reproductor ya no tapa el final de las páginas (frontend)

**Pedido de Pablo:** en Acordes, el reproductor de abajo tapaba la caja de "Anotaciones del equipo".

**Causa y cambio (`AppLayout.tsx`):** el contenido tenía `py-6 sm:py-8` y además `pb-32` cuando hay reproductor. Desde el breakpoint `sm`, `sm:py-8` pisaba el `pb-32` (las variantes responsive van después en el CSS), así que el final de cualquier página quedaba debajo del reproductor. Ahora el padding de arriba es `pt-6 sm:pt-8` y el de abajo lo maneja solo `pb-32` / `pb-16`, en todos los tamaños.

**Verificado:** tsc. **Sin verificar en pantalla.**

---

## 2026-10-10 — Solo acordes: un "-" al final del renglón une con el renglón siguiente (frontend)

**Pedido de Pablo:** con "Tú[A/C#],-" y "[C] Y cada día…" en el renglón siguiente, se mostraba "| A/C# | C |". Lo correcto es "| A/C# - C |": el "-" une los acordes aunque haya un salto de línea entre ellos.

**Cambio (`lib/chords.ts`):** `lineBars` ahora avisa si el renglón termina con "-" después de su último acorde. Cuando es así, `packChartRows` une ese compás con el primero del renglón siguiente (los renglones vacíos en el medio no cortan). Solo pasa en "Solo acordes" y en los tramos que se acomodan en filas de 4.

**Efecto en canciones existentes:** en el coro de "Al estar ante ti", "en la cru[Bm]z -" ahora queda "Bm - A" (antes eran "Bm" y "A" en compases separados). Se actualizó ese test. Si ese "-" no era de acordes, hay que sacarlo de la letra.

**Verificado:** test nuevo con el caso del pedido, 172 tests y tsc. **Sin verificar en pantalla.**

---

## 2026-10-10 — Reproductor: "Pistas relacionadas" aparece con animación (frontend)

**Pedido de Pablo:** que el desplegable de audios del reproductor de abajo aparezca animado.

**Cambio (`MiniPlayer.tsx`):** el panel entra con fundido, un leve zoom y un pequeño desplazamiento hacia arriba (200 ms), desde la esquina inferior derecha, cerca del botón que lo abre. Usa las clases `animate-in` que ya usa el resto de la app. El cierre sigue siendo inmediato.

**Verificado:** tsc. **Sin verificar en pantalla.**

---

## 2026-10-10 — Acordes: una marca arriba del acorde ya no baja la línea (frontend)

**Pedido de Pablo:** con `['A/C#]` en la letra, en "Letra + acordes" ese acorde y su letra bajaban un renglón y se rompía la línea.

**Causa y cambio (`ChordSheet.tsx`):** lo de arriba del acorde (comillas o `[-…-X]`) ocupaba una fila extra solo en su columna. Ahora se dibuja en posición absoluta sobre el acorde y el renglón entero reserva ese alto (`paddingTop`), así todo queda alineado. "Solo acordes" no cambia.

**Verificado:** tsc y 171 tests. Lint sin errores nuevos en el archivo. **Sin verificar en pantalla.**

---

## 2026-10-09 — Workflow de GitHub Actions que despierta Render a la mañana (backend)

**Pedido de Pablo:** el backend está en Render free y se duerme tras ~15 min sin tráfico. El primer ping de cron-job.org a la mañana recibe la página de carga de Render (HTML largo): cron-job.org la aborta por tamaño (`output too large`; con HEAD, 502) y el servicio nunca termina de arrancar. Hacía falta un arranque externo que espere la carga completa.

**Cambio:** `.github/workflows/wake-render.yml`. Se dispara todos los días a las 10:50 UTC (7:50 hora Argentina; hasta el 12/10 era 10:30 UTC) y a mano con `workflow_dispatch`. Tiene un solo paso con curl contra `/api/ping`: hasta 9 intentos de máximo 30 s cada uno, con 20 s de espera entre intentos (unos 3 min en total). Solo cuenta como éxito si el cuerpo trae `"status":"ok"`. La página de carga, un 502/503 o un timeout se reintentan. Si se agotan los intentos, el job falla y GitHub avisa por mail. Tiene `permissions: {}` y `timeout-minutes: 5`, y no usa secretos, checkout ni base de datos. **cron-job.org sigue haciendo el mantenimiento durante el día.** Este workflow solo cubre el arranque.

**Qué tener en cuenta:** los `schedule` solo corren desde `main` (no se activa hasta mergear) y GitHub puede demorar unos minutos en dispararlos. **Por qué 7:50 y no 7:30:** Render se duerme a los ~15 min sin tráfico y el primer ping de cron-job.org es a las 8:00. Con 7:30 quedaban 30 min de hueco y el backend volvía a dormirse antes de ese ping. La ventana entre el despertar y el primer ping tiene que ser menor a 15 min. Si GitHub lo dispara tarde y se pasa de las 8:00, el workflow igual lo despierta. GitHub desactiva los workflows programados tras **60 días sin actividad en el repo**. Si pasa eso, se reactiva desde la pestaña Actions o con cualquier commit. No interfiere con el CI: no corre en push ni en PR, así que no agrega checks a la protección de `main`. El repo es público, así que no consume minutos pagos.

**Verificado:** el YAML parsea con js-yaml (no hay actionlint). El script extraído del YAML termina con exit 1 contra una URL que no devuelve `"status":"ok"` y con exit 0 contra el backend real (estaba dormido: timeout en el intento 1, respondió en el 2). **Pendiente (Pablo):** mergear y probarlo con Run workflow en Actions.

---

## 2026-10-09 — Acordes: favoritos primero al entrar (frontend)

**Pedido de Pablo:** igual que en Letras, que al entrar a Acordes aparezcan primero los favoritos. Antes se abría directamente la primera canción.

**Cambio (`AcordesPage.tsx`):** si se entra sin canción pedida (`songId`), sin venir de una lista (`songIds`) y el usuario tiene favoritos, se ve "Tus favoritos": portada, título, artista y tono. Tocar una abre sus acordes. Mientras tanto, ninguna canción del listado de la izquierda queda resaltada. Sin favoritos (ej. invitados), se abre la primera canción como antes.

**Verificado:** tsc, eslint, 171 tests y build. **Sin verificar:** en el navegador; lo prueba Pablo.

---

## 2026-10-09 — Los admins solo los ven los admins (backend + frontend)

**Pedido de Pablo:** el Líder (y cualquiera con permiso de ver Equipo que no sea admin) no tiene que ver a los usuarios admin, ni en la pantalla Equipo ni al asignar gente a una lista.

**Criterio de "admin":** tener un rol con permiso `rol:write` (administrar roles), no el nombre del rol (criterio ya establecido). En la base local: Ana Ferrari y Martín Álvarez.

**Backend (`UsersService.findAll`):** `GET /equipo` agrega `isAdmin` a cada usuario (no es columna). Sale de una consulta a `user_roles` + `role_permissions`.

**Frontend:** `equipo/lib/visible-team.ts` (`visibleTeam`). Si quien mira no tiene `rol:write`, se sacan los admins:
- en Equipo (lista, contador y filtros de rol);
- en el equipo para elegir de Nueva lista de canciones (el líder es siempre quien la crea).

Los nombres que ya figuran (líder de una lista, equipo, autor de una nota) se siguen mostrando. Si no, esas listas y notas quedarían sin nombre.

**A tener en cuenta:** es un ocultamiento de pantalla. `GET /equipo` igual devuelve a los admins (con `isAdmin`), porque se necesitan para mostrar esos nombres. Si hace falta que no lleguen los datos (ej. el email), hay que recortarlos en el backend para quien no es admin.

**Verificado:** back: 107 tests, tsc y build; la consulta de admins probada contra la base local. Front: 2 tests de `visibleTeam`, 171 tests, tsc, eslint y build. **Sin verificar:** entrando como Líder; lo prueba Pablo. **Deploy:** backend primero.

---

## 2026-10-09 — Letras: favoritos en vez de últimas subidas (frontend)

**Pedido de Pablo:** en Letras, sin canción elegida, se mostraban las últimas canciones subidas, que no aportan. Mostrar la lista de favoritos, con el mismo formato de lista.

**Cambio (`LetrasPage.tsx`):** el bloque pasa a ser "Tus favoritos" (corazón), con todas las canciones marcadas como favoritas en el orden en que se marcaron. Tocar una abre su letra. Sin favoritos, explica cómo agregarlos.

**Verificado:** tsc, eslint, 169 tests y build. **Sin verificar:** en el navegador; lo prueba Pablo.

---

## 2026-10-09 — Fix: Listas de canciones se rompía en celular (frontend)

**Reportado por Pablo:** en celular, la pantalla de Listas se desbordaba hacia el costado: las tarjetas quedaban corridas y cortadas.

**Causa (`SetlistCard.tsx`):** la duración total ("≈ 13 min (sin 1)"), agregada en la columna de la derecha junto a la cantidad de canciones y los botones, no entraba. Se partía en renglones y empujaba la tarjeta más allá del ancho de la pantalla. La columna izquierda tampoco podía achicarse.

**Cambio:** la duración pasa a la columna izquierda, debajo de la fecha, en un solo renglón (`whitespace-nowrap` en `ListDuration`). La columna izquierda se puede achicar (`min-w-0 flex-1`) y la derecha (cantidad y botones) no (`shrink-0`).

**Verificado:** tsc, eslint, tests y build. **Sin verificar:** en el celular; lo prueba Pablo.

---

## 2026-10-09 — Acciones de la canción: se cierran tocando afuera (frontend)

**Pedido de Pablo:** el panel de acciones ("⋯") tiene que cerrarse solo al tocar en cualquier lado que no sea el panel.

**Cambio (`EscucharPage.tsx`):** con un panel abierto, un `pointerdown` fuera de él (`data-actions-panel`) lo cierra. Ese mismo toque no reproduce la canción si cae sobre otra fila: `playRow` ignora el click de la fila durante 600 ms después de cerrar, para no hacer sonar una canción sin querer. Tocar el "⋯" de otra canción cierra el panel abierto y abre el nuevo.

**Verificado:** tsc, eslint, 169 tests y build. **Sin verificar:** en el celular; lo prueba Pablo.

---

## 2026-10-09 — Canciones en celular: acciones detrás de un botón "⋯" (frontend)

**Pedido de Pablo:** en celular, los 6 íconos de cada canción (cohete, corazón, pistas, links, editar, reproducir) ocupaban media fila y achicaban el título. Que haya un solo ícono y, al tocarlo, que los demás entren con una animación hacia la izquierda.

**Cambio (`EscucharPage.tsx`, vista lista):**
- Debajo de `md`, cada fila muestra solo "⋯".
- Al tocarlo, las acciones aparecen sobre la fila, pegadas a la derecha, entrando desde la derecha (deslizan + fade, 300 ms), con fondo de tarjeta, sombra hacia la izquierda y una ✕ para cerrar.
- Una fila abierta por vez: abrir otra cierra la anterior.
- Los toques en las acciones no reproducen la canción. Tocar la fila sigue reproduciéndola.
- En compu no cambia (acciones siempre a la vista).

**Verificado:** tsc, eslint, 169 tests y build. **Sin verificar:** la animación en el celular; lo prueba Pablo.

---

## 2026-10-09 — Filtros de Canciones ordenados en celular (frontend)

**Pedido de Pablo:** en celular el buscador, los 3 filtros y el botón de vista quedaban desparramados en 3 renglones. Ordenarlo para que se vea mejor.

**Cambio (`EscucharPage.tsx`):**
- **Celular**, en dos filas: el buscador con el botón de vista (lista/tarjetas) a la derecha, y debajo los 3 filtros en una sola fila que se desliza de costado si no entran.
- Los textos de los filtros se acortaron ("Tipo: todos", "Secuencia: todas", "Tema: todos"). Al elegir uno se ve el valor elegido, en dorado como antes.
- **Compu:** todo en una fila, con el botón de vista al final.

**Verificado:** tsc, eslint, 169 tests y build. **Sin verificar:** en el celular; lo prueba Pablo.

---

## 2026-10-09 — Fix: en celular los temas se metían debajo de los íconos (frontend)

**Reportado por Pablo:** en Canciones, en celular, los temas debajo del artista se superponían con los íconos de la derecha (cohete, corazón).

**Causa:** dos temas no entraban en el ancho. `TagList` no recortaba, y un tema largo ("Espíritu Santo") se partía en dos renglones y se agrandaba.

**Cambio:**
- `TagChip` nunca se corta en dos renglones ni se achica (`whitespace-nowrap`, `shrink-0`).
- `TagList` no se pasa de su lugar (`overflow-hidden`).
- En Canciones, en celular (menos de `sm`), debajo del artista va 1 tema y "+N" con la burbuja. En pantallas medianas, 2, como antes.

**Verificado:** tsc, eslint, 169 tests y build. **Sin verificar:** en el celular; lo prueba Pablo.

---

## 2026-10-09 — Duración total de cada lista de canciones (frontend)

**Pedido de Pablo:** mostrar cuánto dura tocar toda la lista, en las tarjetas de Listas y al crear una. No con la duración de YouTube sino con la de la secuencia de cada canción (muchas se acortan respecto del original: la secuencia subida es la duración real).

**Cambio:** `canciones/lib/sequence-duration.ts`.
- **Secuencia de una canción:** el audio principal o, si no hay, la primera pista (por `order`).
- **Duración:** se lee de los metadatos del archivo (`readAudioDuration`, sin bajarlo entero) y se recuerda por key, en memoria y en `localStorage`. El archivo de una key no cambia. Si falla no se guarda y se reintenta. Los pedidos simultáneos de la misma key se juntan en uno.
- `useListDuration` suma la lista y cuenta las canciones de las que no se pudo saber.
- `ListDuration` muestra "≈ 24 min" (o "1 h 07 min") con un reloj, "(sin N)" si faltan algunas, y "Calculando…" mientras lee.
- Va en `SetlistCard` (Próximos e Historial, debajo de la cantidad de canciones) y en Nueva lista de canciones, al lado de la cantidad.
- No se usa `song.duration`, que puede venir de YouTube.

**Verificado:** test de `formatListDuration`, 169 tests, tsc, eslint y build. **Sin verificar:** con los audios reales en el navegador; lo prueba Pablo. La primera vez que se abre Listas tarda un poco por canción (lee los metadatos); después queda guardado.

---

## 2026-10-09 — Fix: Acordes/Letras desordenaban la lista de canciones (frontend)

**Reportado por Pablo:** al abrir una lista de canciones en Acordes (o Letras) y tocar la segunda, esa canción pasaba arriba y la lista quedaba desordenada. El equipo sigue el orden de la lista mientras toca y se puede perder.

**Causa (`AcordesPage.tsx`, `LetrasPage.tsx`):** con `songIds` (venir desde una lista) se filtraban las canciones pero en el orden general del repertorio, no en el de la lista. Además la canción abierta siempre se movía primera (pensado para "Recientes").

**Cambio:** con `songIds`, las canciones van en el orden de la lista (el de `songIds`, que arma `SetlistDetail` desde `items`), y la abierta no se mueve. El título del listado dice "Orden de la lista" en vez de "Recientes". Sin lista no cambia nada.

**Verificado:** tsc, eslint, 168 tests y build. **Sin verificar:** en el navegador; lo prueba Pablo.

---

## 2026-10-09 — Lista de canciones más alta en Acordes y Letras (frontend)

**Pedido de Pablo:** en compu, la lista de canciones de la izquierda quedaba corta y dejaba un espacio negro debajo. Que llegue más abajo, en Acordes y en Letras.

**Cambio (`AcordesPage.tsx`, `LetrasPage.tsx`):** desde `lg`, la lista mide como máximo el alto de la pantalla menos el encabezado (`100vh - 7.5rem`, con `sticky top-24`). Antes medía 70% del alto (y el listado de adentro 65%). El listado de adentro ocupa todo ese alto y se desplaza ahí. En celular no cambia (55% del alto, plegable).

**Verificado:** tsc, eslint y build. **Sin verificar:** a ojo; lo prueba Pablo.

---

## 2026-10-09 — Los invitados no ven las próximas a sacar (frontend)

**Pedido de Pablo:** quienes entran como invitados no tienen que ver la próxima canción a sacar. Antes la veían: cargan las mismas canciones que el resto, con `esProxima`.

**Cambio (`InicioPage.tsx`):** para invitados, la lista de próximas queda vacía, así que no aparece la sección y las tarjetas van a lo largo como siempre. El botón del cohete en Canciones ya era solo para quien edita canciones.

**A tener en cuenta:** la API igual devuelve `esProxima` y `proximaDesde` en las canciones para un invitado. Solo se ocultan en la pantalla. Si hace falta que no lleguen, hay que filtrarlos en el backend.

**Verificado:** tsc, eslint y build. **Sin verificar:** entrando como invitado; lo prueba Pablo.

---

## 2026-10-09 — Inicio: últimas subidas al lado del post (frontend)

**Pedido de Pablo:** con una sola próxima a sacar, debajo de las 4 tarjetas de la derecha quedaba un hueco al lado del post. Que ahí vayan las últimas canciones subidas.

**Cambio (`InicioPage.tsx`):** con 1 próxima, la lista "Últimas canciones subidas" pasa a la columna de la derecha, debajo de las tarjetas. Con varias o ninguna, queda abajo como antes. Sus temas ahora usan `TagList` (2 y "+N" con burbuja), así no se desborda en la columna angosta.

**Verificado:** tsc, eslint, tests y build. **Sin verificar:** a ojo; lo prueba Pablo.

---

## 2026-10-08 — Inicio: las tarjetas al lado del post cuando hay una sola próxima (frontend)

**Pedido de Pablo:** con una sola próxima a sacar, en compu quedaba vacía la mitad derecha. Propuesta aceptada: subir ahí las 4 tarjetas (Próxima lista, Canción del mes, Últimas subidas, Tus favoritos). Sin próximas, las 4 a lo largo como siempre.

**Cambio (`InicioPage.tsx`, `ProximasSection.tsx`):**
- **1 próxima:** desde `lg`, una grilla de 2 columnas. A la izquierda va el post (con una sola columna adentro) y a la derecha las 4 tarjetas en 2×2, alineadas con el post, debajo del título.
- **Varias:** los posts llenan la fila (2, o 3 en `2xl`) y las tarjetas van abajo, de a 4.
- **Ninguna:** las 4 tarjetas a lo largo, como antes.
- **Celular:** todo en una columna, sin cambios.

**Verificado:** tsc, eslint, tests y build. **Sin verificar:** a ojo; lo prueba Pablo.

---

## 2026-10-08 — Próximas a sacar como un post (frontend)

**Pedido de Pablo:** la tarjeta compacta con paneles no le gustó. La quiere como un post, llamativa: la portada grande pero no tanto, de acordes solo la tonalidad, de letra una animación que muestre un poco como si se estuviera cantando, y un apartado para la nota del equipo si la hay.

**Cambio (`ProximasSection.tsx` + `styles.css`):** cada canción es un post.
- **Encabezado:** logo, "Cielos Abiertos", "Próxima a sacar · desde el 8 de octubre" y un punto dorado que late.
- **Portada** 16:10 con degradé. Encima van el título, el artista, el chip "Tono D" y un play redondo dorado.
- **Letra cantándose** (`SingingLyrics`): de las primeras 8 líneas, una por vez cada 2,8 s. La actual se pinta de dorado de izquierda a derecha (`karaoke-fill`, clip-path animado), con la anterior arriba y la siguiente asomando abajo, tenues. Con "reducir movimiento" del sistema no hay pintado.
- **Nota del equipo:** la más reciente, con su autor, solo si hay.
- Abajo, los botones Escuchar y Acordes.
- Se sacaron los paneles de acordes, links y pistas.
- **Disposición:** en celular, carrusel (86% de ancho) o una sola. En compu, 2 por fila (3 en `2xl`), así un post solo no ocupa toda la pantalla.

**Verificado:** tsc, eslint, 168 tests y build. **Sin verificar:** la animación a ojo; lo prueba Pablo.

---

## 2026-10-08 — Secuencia = audio cargado; solo esas canciones en estadísticas y listas (frontend)

**Pedido de Pablo:**
- Al lado de "Más tocadas" del mes, otra igual con las de los últimos 3 meses.
- Muy importante: todas las estadísticas son solo de canciones con **secuencia**. Las listas de canciones se arman con canciones con secuencia, y las sugerencias (cuando se hagan) también tienen que tenerla.
- "Secuencia" = al menos un audio cargado. Un link no cuenta.

**Cambio:**
- `canciones/lib/sequence.ts`: `hasSequence(song)` = audio principal cargado o al menos una pista. Es la única regla para todo.
- **Estadísticas:**
  - Los cálculos, el historial por canción y los rankings usan solo canciones con secuencia.
  - "Más tocadas" pasa a ser un componente (`TopCard`). Al lado va "Más tocadas · últimos 3 meses" (fijo, sin importar el mes elegido). El historial por canción queda abajo, a todo el ancho.
- **Canciones:** la columna y el filtro "Secuencia" usan `hasSequence`. Antes miraban solo las pistas: una canción con solo audio principal aparecía con "-" (lo que había reportado Pablo).
- **Nueva lista de canciones:** el buscador ofrece solo canciones con secuencia. Las listas que ya existen no cambian.

**Verificado:** test nuevo de `hasSequence`, 168 tests, tsc, eslint y build. **Sin verificar:** en el navegador; lo prueba Pablo.

---

## 2026-10-08 — Estadísticas: veces que se tocó cada canción, por mes o rango (frontend)

**Contexto:** Estadísticas estaba todo en 0. Sumaba con `song_play_stats` (`POST /canciones/:id/reproducir`), pero el frontend nunca llamaba a ese endpoint. **Pedido de Pablo:** no le sirven las escuchas en la app. Quiere las canciones más tocadas en un mes o en un rango de meses. Más adelante, que la app use eso para sugerir canciones (pendiente de definir).

**Cambio (`lib/stats.ts` + `EstadisticasPage.tsx`):**
- `playsFromSetlists` arma `playsByMonth` de cada canción con las listas que ya pasaron al historial (`isPlayedSetlist`: pasada a mano o desde el día después de su fecha). Cuenta una vez por lista, en el mes de su fecha. Así los cálculos que ya había siguen sirviendo.
- Arriba, "Mes" (un mes) o "Rango" (desde y hasta). Los meses van desde la lista pasada más vieja (o un año atrás) hasta el actual. Antes estaban fijos en el código (2025-09 a 2026-09).
- **Más tocadas** del período: lista con barras, en lugar del gráfico de barras con nombres inclinados que no se leía en celular.
- **Por tema** del período.
- **Canciones tocadas por mes** (último año).
- **Más tocadas de siempre.**
- Se sacó la comparativa fija 2025 vs 2026.

`song_play_stats` y `/reproducir` quedan sin uso (no se borraron).

**Verificado:** 4 tests nuevos (cuenta por lista pasada y no las futuras, el día después de la fecha, meses de un rango, más tocadas en un rango), 167 tests, tsc, eslint y build. **Sin verificar:** con las listas reales en el navegador; lo prueba Pablo.

---

## 2026-10-08 — Letras en vivo: dos columnas sin apretar la letra (frontend)

**Pedido de Pablo:** en celular, en dos columnas la letra se apretaba para entrar en la pantalla (renglones cortados en pedacitos). Las columnas tienen que ir lado a lado con la letra a su tamaño, y desplazarse con el dedo o alejarse pellizcando para ver la de al lado.

**Cambio (`LetrasPage.tsx`):** en dos columnas ya no se usan columnas CSS (que se adaptan al ancho). Las secciones se reparten en dos columnas lado a lado, sin partir ninguna sección, con una cantidad de renglones parecida (los títulos cuentan 2). Los renglones no se cortan (`whitespace-pre`) y el bloque mide lo que mida la letra (`w-max`). La pantalla completa se desplaza en los dos sentidos (`overflow-auto`), y con `items-center-safe` el bloque queda centrado si entra o arranca desde el borde izquierdo si es más ancho, sin quedar cortado. El pellizco (que ya existía) cambia el tamaño de la letra. Una columna no cambia.

**Verificado:** tsc, eslint, 163 tests y build. **Sin verificar:** en el celular; lo prueba Pablo.

---

## 2026-10-08 — Próximas a sacar: tarjeta compacta con lo necesario para prepararla (frontend)

**Pedido de Pablo:** la tarjeta ocupaba mucho de la pantalla (portada gigante). Achicarla y sumar parte de la letra, los acordes, las anotaciones del equipo (puede que se acorte o se toque en otro tono), los links y las pistas.

**Cambio (`ProximasSection.tsx`):**
- **Encabezado compacto:** portada chica (80px; 96px en `sm`), etiqueta "Próxima a sacar", título, artista y tono · compás · BPM · desde cuándo. Los botones Escuchar y Acordes van a la derecha en compu, y debajo a ancho completo en celular.
- **Debajo, paneles** (uno por fila en celular, 2 en `sm`, 4 en `xl`). Solo aparecen los que tienen contenido:
  - Letra: las primeras 4 líneas.
  - Acordes en el tono: los de la canción, sin repetir, hasta 12.
  - Notas del equipo: las 2 últimas, con su autor.
  - Links y pistas: los links abren en otra pestaña, con el ícono de YouTube si corresponde.
- Las notas, los links y las pistas se piden al mostrar la tarjeta. Si el usuario no tiene permiso, ese panel no aparece.
- Si son varias canciones: carrusel en celular (88% del ancho) y una debajo de otra en compu.

**Verificado:** tsc, eslint, 163 tests y build. **Sin verificar:** a ojo; lo prueba Pablo.

---

## 2026-10-08 — Nombre de las listas predefinidas (frontend)

**Pedido de Pablo:** al guardar una lista como predefinida, que no quede con el nombre de la lista original ("Domingo 04/10"). Poder ponerle otro nombre, o que se cree uno automático incremental.

**Cambio (`SetlistsPage.tsx`):** el botón de guardar como predefinida abre un modal con el nombre. Viene completo con uno automático (`nextTemplateName`: "Lista 1", "Lista 2"…, el siguiente al número más alto ya usado) y seleccionado, para escribir encima. Enter guarda y Escape cancela. Las predefinidas que ya existían no cambian de nombre.

**Verificado:** 2 tests nuevos, 163 tests, tsc, eslint y build. **Sin verificar:** en el navegador; lo prueba Pablo.

---

## 2026-10-08 — Más tocadas: el play abajo (frontend)

**Pedido de Pablo:** en "Más tocadas este mes" (Inicio), el botón de play no tiene que ir sobre la portada sino abajo.

**Cambio (`InicioPage.tsx`):** el play pasa a la fila de abajo de cada tarjeta, al lado del corazón (32px, dorado), y siempre visible. Antes aparecía solo al pasar el mouse, así que en celular casi no se veía.

**Verificado:** tsc, eslint y build. **Sin verificar:** a ojo; lo prueba Pablo.

---

## 2026-10-08 — Fix: íconos de Acciones pisados; confirmación de "próxima a sacar" (frontend)

**Reportado por Pablo:** en Canciones, los íconos de Acciones se pisaban con la duración. Pidió además un modal de confirmación al tocar "próxima a sacar".

**Causa:** el botón del cohete se sumó a la columna Acciones, que seguía en 140px.

**Cambio:** la columna Acciones pasa a 176px (encabezado y filas, en las dos grillas: `md` y `2xl`). `ProximaButton` ahora abre un modal para confirmar, tanto al marcar como al quitar, con la canción y qué va a pasar. Se dibuja con un portal en `body`: las tarjetas de celular tienen `transform`, y un `fixed` adentro quedaba encerrado en la tarjeta. Los toques dentro del modal no llegan a la fila (que reproduce).

**Verificado:** tsc, eslint, 161 tests y build. **Sin verificar:** a ojo; lo prueba Pablo.

---

## 2026-10-08 — Temas en una línea con burbuja (frontend)

**Pedido de Pablo:** en Canciones, una canción con muchos temas agrandaba la fila. Mostrar dos temas y "…". Los demás, en una burbuja animada al pasar el mouse (compu) o al tocar (celular).

**Cambio:** `components/common/TagList.tsx` (nuevo):
- Muestra los 2 primeros temas y un "+N" con los que faltan, siempre en una sola línea.
- "+N" abre una burbuja (Popover de Radix) con todos los temas. Con mouse, se abre al pasar y se cierra al salir (con 150ms de respiro para llegar a la burbuja). En celular se abre y cierra tocando. No dispara la reproducción de la fila.
- Animación: la burbuja nace desde el "+N" (zoom + fade), y los temas aparecen de a uno con un pequeño rebote (40ms entre cada uno).
- Se usa en la columna Temas (pantallas muy anchas) y, donde esa columna no se ve (celular y pantallas medianas), debajo del artista.

**Verificado:** tsc, eslint, 161 tests y build. **Sin verificar:** la animación a ojo; lo prueba Pablo.

---

## 2026-10-08 — Fix: "crack" al cambiar de canción; fuera el botón Duraciones de YouTube (frontend)

**Reportado por Pablo:** al pasar de un audio a otro mientras se escucha, el sonido "crashea" un poco. Además pidió sacar el botón "Duraciones de YouTube" (no se usa más).

**Causa (`MiniPlayer.tsx`):** al cambiar de canción, la URL del audio se ponía en null de inmediato. El `<audio>` perdía el `src` de golpe, sin pasar por el fundido de play/pausa.

**Cambio:** la URL resuelta se guarda junto con su key (`resolved: { key, url }`). Al cambiar de canción, el `<audio>` conserva la anterior. Como todavía no está lista la de la canción actual, el efecto de play/pausa la baja con el fundido y la pausa. Cuando llega la URL nueva, el `src` cambia con el audio ya en silencio y arranca con fundido de subida. Mientras la anterior baja, no mueve la barra de progreso de la nueva. En Canciones se quitó el botón "Duraciones de YouTube" (`syncYoutubeDurations`). Queda la actualización automática de la duración al agregar un link de YouTube en Links relacionados.

**Verificado:** tsc, eslint, 161 tests y build. **Sin verificar:** a oído; lo prueba Pablo.

---

## 2026-10-08 — "Próximas a sacar" en Inicio (backend + frontend)

**Pedido de Pablo:** marcar canciones como "próxima a sacar" (pueden ser varias) y destacarlas en Inicio. Dejan de ser próximas solas cuando una lista de canciones que las tiene llega a su fecha y pasa al historial. Inicio lindo y pensado para celular (lo usan casi todos ahí).

**Backend:** columna `songs.proxima_desde` (timestamptz, null), migración `AddSongProximaDesde`. `proximaASacar: boolean` en el DTO (marcar toma la fecha de hoy; desmarcar la deja en null; mismo permiso que editar una canción). `esProxima` se calcula al leer (`SongsService.withEsProxima`, en `findAll` y `findById`): marcada y sin ninguna lista (no borrada) que la tenga, con fecha desde el día de la marca, que ya haya pasado al historial. Historial = igual que la pantalla de listas: pasada a mano (`is_upcoming = false`) o desde el día después de su fecha, en hora de Argentina. Calculado y no con un proceso programado porque en Render gratis el backend se duerme. Las listas viejas (de antes de la marca) no cuentan. Las plantillas están en otra tabla y no cuentan.

**Frontend:** botón de cohete (`ProximaButton`) en cada canción de Escuchar (lista de compu y tarjetas de celular), y switch "Próxima a sacar" en Editar canción (solo se manda si cambió, para no renovar la fecha). En Inicio, `ProximasSection`, justo debajo de la portada:
- En celular, tarjetas grandes que se pasan deslizando de costado (snap; la siguiente asoma), o una sola de ancho completo.
- En compu, una grilla.
- Cada tarjeta: portada grande fundida con la tarjeta, la etiqueta "Próxima a sacar" con un punto que late, título, artista, tono/compás/BPM, "desde el 8 de octubre", y los botones Escuchar/Pausar y Acordes.
- Si no hay ninguna, la sección no aparece. Las más recientes van primero.

**Verificado:** back: 3 tests nuevos de `esProxima` (sin marca no consulta, marcada sin tocar, marcada y tocada), 107 tests, tsc, oxlint y build. Front: tsc, eslint, 161 tests y build. **Sin verificar:** la consulta SQL contra una base real y la migración (Docker apagado), y el diseño a ojo. **Deploy:** backend primero (migración), después el front.

---

## 2026-10-08 — Nombre propio del audio principal (backend + frontend)

**Pedido de Pablo:** poder editar el nombre del audio que se sube en Editar canción (no solo el de las pistas). Y sacar el aviso "¿Más audios de la canción…? Subilos en Pistas".

**Backend:** columna `songs.audio_name` (varchar, null), migración `AddSongAudioName`. `audioName` en el DTO (opcional, hasta 120 caracteres; vacío → null). Al eliminar el audio principal se borra también su nombre.

**Frontend:** en Editar canción, debajo del archivo de audio (cuando hay uno cargado o elegido), un campo "Nombre del audio". Al elegir un archivo se completa con su nombre (`trackNameFromFile`), y se puede cambiar. Vacío = se muestra el título de la canción, como antes. Se usa en la fila "Audio principal" de Pistas y en el reproductor (Pistas relacionadas y el nombre del audio que suena). Se quitó el aviso de Pistas que se había agregado en la entrada anterior.

**Verificado:** back: 104 tests, tsc, oxlint y build. Front: tsc, eslint, 161 tests y build. **Sin verificar:** la migración no se corrió en local (Docker apagado), ni el flujo en el navegador. **Deploy:** backend primero (la migración corre sola en el build de Render), después el front.

---

## 2026-10-08 — Portada: en celular el logo va al lado del título (frontend)

**Pedido de Pablo:** en celular, el logo arriba de "Cielos Abiertos" ocupaba mucho alto. Lo quiere a la derecha del título.

**Cambio (`InicioPage.tsx`):** debajo de `lg` el logo va a la derecha de "Cielos / Abiertos", en la misma fila, centrado en el espacio libre que queda a la derecha del título (ajuste pedido después) (96px; 128px en `sm`, `icon-192.png`). En compu sigue grande a la derecha del bloque (`icon-512.png`, solo desde `lg`).

**Verificado:** tsc, eslint y build. **Sin verificar:** a ojo en el celular; lo prueba Pablo.

---

## 2026-10-08 — Pistas muestra también el audio principal (frontend)

**Reportado por Pablo:** en "Pistas adicionales" decía "Sin pistas adicionales todavía" aunque la canción tenía audio subido.

**Causa:** la ventana solo listaba las pistas adicionales. El audio principal (el que se sube en Editar canción) no aparecía.

**Cambio (`AudioTracksModal.tsx`):** si la canción tiene audio principal y no es ya una de las pistas, va primero, marcado "Audio principal", con el título de la canción y su botón de escuchar. Se elimina desde Editar canción (es otra confirmación). Si el principal es además una pista ("Usar como principal"), no se repite: ya se ve en la lista con su check.

**Verificado:** tsc, eslint, 161 tests y build. **Sin verificar:** en el navegador; lo prueba Pablo.

---

## 2026-10-08 — Nombre de cada audio al subirlo (frontend)

**Pedido de Pablo:** al subir un audio, poder ponerle su propio nombre: sube varios por canción ("Audio Quién podrá", "Secuencia Batería Quién podrá", "Guitarra Quién podrá"…).

**Criterio:** eso ya es lo que hacen las **Pistas** (cada una con su nombre). El audio principal es uno por canción y se muestra con el título de la canción, así que no se le agregó nombre propio (no hubo migración).

**Cambio:** en Pistas, al elegir el archivo, el nombre se completa con el del archivo si está vacío (`trackNameFromFile`: sin extensión, los `_` como espacios; "¿Quién podrá_.mp3" → "¿Quién podrá"). Se puede editar antes de subir. Ejemplo del placeholder: "Batería, Guitarra, Click y guía". En Editar canción, debajo de Archivo de audio, un aviso explica que los otros audios con nombre se suben en Pistas. Para renombrar después, está el lápiz de cada pista (entrada anterior).

**Verificado:** test nuevo (3 casos), 161 tests, tsc, eslint y build. **Sin verificar:** en el navegador; lo prueba Pablo.

---

## 2026-10-08 — Logo en la portada de Inicio (frontend)

**Pedido de Pablo:** que el logo aparezca en la portada (el bloque "Cielos Abiertos" de Inicio).

**Cambio (`InicioPage.tsx`):** `icon-512.png` redondo con el brillo dorado (`glow`, igual que en el login). En compu (`lg`) va grande a la derecha del texto (288px; 320px en `xl`), donde antes quedaba vacío. En celular y tablet va arriba del título (96px; 128px en `sm`).

**Verificado:** tsc, eslint y build. **Sin verificar:** a ojo en el navegador; lo prueba Pablo.

---

## 2026-10-08 — Búsqueda sin acentos (frontend)

**Pedido de Pablo:** que el buscador encuentre una canción aunque se escriba sin acento ("quien podra" → "¿Quién Podrá?").

**Cambio:** `lib/search.ts` (`normalizeSearch`, `matchesSearch`): compara sin acentos ni mayúsculas (la ñ cuenta como n). Se usa en los 7 buscadores, que filtraban con `toLowerCase().includes`: Escuchar, Acordes, Letras (título y temas), Favoritos, listas de canciones (página y armado de una lista nueva). Todos buscan sobre las canciones ya cargadas, así que el backend no cambia.

**Verificado:** 3 tests nuevos, 160 tests, tsc, eslint y build. **Sin verificar:** en el navegador; lo prueba Pablo.

---

## 2026-10-08 — Logo nuevo de la app (frontend)

**Pedido de Pablo:** usar `public/logo2.jpeg` (clave de sol dorada con paloma, 1254×1254, fondo casi negro) como logo del sistema en todos lados, en lugar del anterior (`icono.jpeg`).

**Cambio:** se regeneraron desde `logo2.jpeg` todos los íconos que salían del logo anterior, con los mismos nombres: `icon-192/512.png` (manifest, sidebar, login, pantalla de carga), `icon-maskable-512.png` (logo al 80% sobre su mismo fondo), `apple-touch-icon.png`, `favicon-96.png` y `favicon.ico` (16/32/48). Como los nombres no cambian, no hubo que tocar el código (solo el comentario de `__root.tsx`). `icono.jpeg` quedó en `public/` sin usar.

**Verificado:** tamaños de cada archivo, el ícono maskable a ojo, y build. **A tener en cuenta:** quien tiene la app instalada ve el ícono nuevo cuando el navegador refresca el manifest (puede tardar hasta un día).

---

## 2026-10-08 — Eliminar audios definitivamente y renombrar pistas (backend + frontend)

**Pedido de Pablo:** poder eliminar definitivamente los audios subidos, confirmando como al eliminar una canción (escribiendo el nombre), y cambiar el nombre del audio.

**Antes:** el audio principal no se podía sacar (solo reemplazar). Borrar una pista sacaba la fila pero dejaba el archivo en el bucket. El audio principal no tiene nombre propio: se guarda con una key automática y se muestra con el título de la canción.

**Backend:** `AudioFilesService` (nuevo). `DELETE /canciones/:id/audio` (`cancion:delete`, el mismo permiso que borrar pistas y links; no hizo falta un permiso nuevo) deja `audioKey` en null y borra el archivo. `DELETE /pistas/:id` ahora también borra el archivo. En los dos casos el archivo se borra solo si ninguna canción (incluidas las dadas de baja) ni pista lo usa, porque "Usar como principal" copia la key de una pista a la canción.

**Frontend:** `ConfirmTypedDeleteModal` (nuevo; mismo diseño que `DeleteSongModal`). En Editar canción, "Eliminar audio" al lado de "Ya tiene audio cargado": se confirma escribiendo el título de la canción. El formulario recuerda que se eliminó, así Guardar no vuelve a poner la key vieja. En Pistas: el tacho pide escribir el nombre de la pista (antes borraba directo), y un lápiz permite renombrarla (Enter guarda, Escape cancela; `PATCH /pistas/:id`, ya existía).

**A tener en cuenta:** reemplazar el audio (subir otro) sigue dejando el archivo viejo en el bucket. Sin cambios en eso.

**Verificado:** back: 4 tests nuevos de `AudioFilesService` (borra si nadie lo usa, no borra si lo usa una pista o una canción, sin audio y 404); 104 tests, tsc, oxlint y build. Front: tsc, eslint, 157 tests y build. **Sin verificar:** contra la API en el navegador; lo prueba Pablo. **Deploy:** backend antes que frontend (endpoint nuevo).

---

## 2026-10-06 — Play y pausa con fundido del volumen (frontend)

**Pedido de Pablo:** que al dar play o pausa el sonido no se corte ni arranque de golpe, sino que baje o suba bien rápido.

**Cambio:** `lib/fade.ts` (`fadeVolume`, `FADE_MS = 250`) lleva el volumen de un valor a otro cuadro a cuadro. Audio (`MiniPlayer.tsx`): play arranca en 0 y sube hasta el volumen elegido. Pausa baja a 0 y recién ahí pausa (y deja el volumen como estaba). YouTube (`YoutubeStage.tsx`): lo mismo con `setVolume`/`pauseVideo`. Si se toca play mientras está bajando, se da vuelta desde donde quedó, sin cortes. Mover el volumen durante un fundido no lo pisa. Pasa con el botón de cualquier lado (mini reproductor, pantalla completa, listas), porque todos cambian `isPlaying`.

**Verificado:** 2 tests de `fadeVolume`, 157 tests, tsc, eslint y build. **Sin verificar:** a oído en el navegador; lo prueba Pablo.

---

## 2026-10-06 — Editor de acordes más alto (frontend)

**Pedido de Pablo:** agrandar hacia abajo el cuadro de edición de Acordes (quedaba en 420px y la vista previa al lado era mucho más alta).

**Cambio (`AcordesPage.tsx`):** en compu (`xl`) el editor tiene como mínimo el alto de la pantalla menos el encabezado (`100vh - 8rem`, igual que la vista previa). En celular y tablet, al menos 60% del alto de la pantalla (nunca menos de 420px). Sigue creciendo con el texto como antes.

**Verificado:** tsc, eslint y build. **Sin verificar:** a ojo en el navegador; lo prueba Pablo.

---

## 2026-10-06 — Fix: las comillas de arriba del acorde no se veían en Solo acordes (frontend)

**Reportado por Pablo:** en Letra + acordes las comillas (`['''Bm]`) salían arriba del acorde, pero en Solo acordes no aparecían.

**Causa (`ChordSheet.tsx`):** las filas de compases (`| Bm - A/C# | D |`) se dibujan como texto y no miraban lo de arriba del acorde. Pasaba en todo Solo acordes y en las líneas sin letra de Letra + acordes (ej. la INTRO).

**Cambio:** lo de arriba del acorde va en el renglón chico de arriba de los compases (el mismo de las notas "(…)"), sin flecha, justo sobre la columna donde empieza su acorde. Al encolumnar los compases con los de los otros renglones, se corre junto con su acorde. Solo acordes dibuja siempre como compases (antes, una fila con algo arriba se dibujaba como letra).

**Verificado:** tsc, eslint, 155 tests y build. Además se renderizó la hoja a HTML con la intro de Pablo: `'''` en la columna de Bm y `'` en la de A/C#, encolumnado con el coro. **Sin verificar:** a ojo en el navegador; lo prueba Pablo.

---

## 2026-10-06 — Solo acordes: las notas "(…)" no cortan la repetición (frontend)

**Pedido de Pablo:** al detectar vueltas repetidas (`:]`, `x3`), ignorar lo que está entre paréntesis: si los acordes son iguales, es repetición aunque una línea tenga una nota. Y la nota tiene que verse justo arriba del acorde al que se refiere.

**Antes:** una línea con una nota "(…)" cortaba el tramo de `packChartRows`: se mostraba suelta y el patrón no se detectaba.

**Cambio (`lib/chords.ts`):** los compases se arman como `{ key, pairs }`: las repeticiones se buscan solo por `key` (los acordes). Las notas viajan con su compás: van con el acorde de antes (`[Bm](interludio)` → arriba de Bm; si está antes del primer acorde de la línea, con ese). Al escribir una vuelta una sola vez, se juntan las notas de todas sus repeticiones, sin repetir. De paso, lo de arriba del acorde (`['''Bm]`, `[-|||-G]`) ya no se pierde al armar las filas. Siguen cortando el tramo las líneas con `:]` escrito a mano o con marcas (`x3`, `Sube Tono`).

**A tener en cuenta:** una fila con nota no se encolumna con las demás (ya pasaba antes con las notas).

**Verificado:** 2 tests nuevos (el coro de Pablo con `(interludio)` y las comillas al armar filas). Se ajustó el test que esperaba que una nota cortara el tramo. 155 tests, tsc, eslint y build. **Sin verificar:** en el navegador; lo prueba Pablo.

---

## 2026-10-06 — Comillas arriba del acorde y atajo de comilla (frontend)

**Pedido de Pablo:** escribir comillas al lado de un acorde (`['''Bm]`) y que se vean arriba del acorde. Y un atajo para la comilla en el editor.

**Cambio (`lib/chords.ts`):** las comillas pegadas al acorde, antes o después (`[''Bm]` o `[Bm'']`), se interpretan como la marca de arriba que ya existía con guiones (`[-''-Bm]`): el acorde se transpone y las comillas quedan arriba, en Letra + acordes y en Solo acordes. Acepta comillas rectas y las curvas que pone el teclado del celular. Atajo nuevo `'` en el editor, después de `:]`.

**Verificado:** test nuevo (antes, después, comilla curva, transposición), 153 tests, tsc, eslint y build. **Sin verificar:** en el navegador; lo prueba Pablo.

---

## 2026-10-06 — Fix: el BPM no se podía borrar al cargar o editar una canción (frontend)

**Reportado por Pablo:** en el celular, al borrar el BPM para poner por ejemplo 85, quedaba un 1 que no se iba.

**Causa:** `UploadModal.tsx` guardaba el BPM como número con `Number(valor) || 1`: el campo vacío volvía a 1 en cada tecla.

**Cambio:** el BPM se guarda como texto mientras se escribe y se convierte a número (redondeado) al guardar. Guardar queda deshabilitado si el BPM está vacío o en 0.

**Verificado:** tsc, eslint y 152 tests. **Sin verificar:** en el celular; lo prueba Pablo.

---

## 2026-10-06 — Acordes en celular: reproducir y pistas relacionadas al lado del título (frontend)

**Pedido de Pablo:** en el celular la lista de canciones de Acordes queda plegada, así que el botón de reproducir solo aparecía al abrir el buscador, medio escondido.

**Cambio:** debajo de `lg`, al lado del nombre (junto al corazón) hay un botón redondo de reproducir/pausar y, si la canción tiene pistas (`trackCount > 0`), un botón de pistas relacionadas. Ese botón reproduce la canción si no es la actual y abre el desplegable "Pistas relacionadas" del mini reproductor, que es el que ya existía: no se duplica la lógica de cambiar de pista. El desplegable se abre con un evento de ventana (`OPEN_RELATED_TRACKS_EVENT`, exportado por `MiniPlayer.tsx`). En compu no cambia nada.

**Verificado:** tsc, eslint, tests y build. **Sin verificar:** en el navegador o en el celular (acá no hay navegador para probar); lo prueba Pablo.

---

## 2026-10-06 — Fix: en celular, insertar una sección o acorde bajaba la página (frontend)

**Reportado por Pablo:** al editar acordes en el celular, cada vez que tocaba un atajo de sección o de acorde la página bajaba hasta la vista previa y había que volver a subir.

**Causa:** `insertAtCursor` (`AcordesPage.tsx`) vuelve a enfocar el textarea con `focus()`, y en celular eso desplaza toda la página para mostrar el campo. Se restauraba el scroll interno del textarea, pero no el de la página.

**Cambio:** `focus({ preventScroll: true })` y se vuelve a la posición de la página que había antes de insertar (`window.scrollTo`).

**Verificado:** tsc, eslint, 152 tests y build. **Sin verificar:** en un celular real (el teclado virtual no se puede simular acá); lo prueba Pablo.

---

## 2026-10-06 — `GET /api/ping` para mantener despierto el backend (backend)

**Pedido de Pablo:** Render (plan gratis) duerme el backend tras 15 min sin tráfico. Un cron de cron-job.org va a pegarle cada 10 min en los horarios de uso del equipo. No puede usar `/api/health` porque ese hace `SELECT 1` y despertaría Neon (free, 100 CU-horas por mes).

**Cambio:** `src/ping.controller.ts`: `@Public() GET /api/ping` → `{ "status": "ok" }`, sin inyectar nada (ni TypeORM ni Terminus). Registrado en `AppModule`. `/api/health` sin cambios.

**Guards / rate limit / logs:** los dos guards globales (`JwtAuthGuard`, `PermissionsGuard`) devuelven `true` de entrada con `@Public()`. No hay rate limit. **Si algún día se agrega un throttler, `/api/ping` necesita `@SkipThrottle()`.** No hay logging de requests, así que el ping no suma líneas en los logs de Render. No hace falta excluirlo.

**Verificado:** 2 tests nuevos (respuesta y metadata pública), 100 tests en total, tsc, oxlint y build. En local, con `logging: true` puesto en TypeORM solo para la prueba (revertido antes del commit): `/api/ping` → 200 sin ninguna línea `query:`; `/api/health` → 200 con `query: SELECT 1`. **Pendiente (Pablo):** deploy; Health Check Path de Render → `/api/ping`; los 3 jobs de cron-job.org (mar/mié/dom, 9:50 y de 10:00 a 21:30 cada 10 min, hora de Buenos Aires) con alertas recién tras varios fallos seguidos.

---

## 2026-10-05 — Fix: el lint del CI fallaba por formato en chords (frontend)

**Reportado por Pablo:** no podía hacer el PR: "tsc + lint + build" fallaba en Lint con 4 errores de Prettier en `src/lib/chords.ts` y `chords.spec.ts` (de los cambios de compases).

**Causa:** al verificar el lint en local se filtraban las líneas con `␍` (ruido del checkout CRLF de Windows) y esos errores reales también contenían saltos de línea en el mensaje, así que quedaban ocultos; además `npx prettier` suelto formateaba distinto que el Prettier que corre dentro de eslint.

**Cambio:** `eslint --fix` sobre esos dos archivos. **Forma de verificar de acá en adelante:** correr `tsc`, `npm run lint`, tests y build sobre un checkout limpio con LF (`git -c core.autocrlf=false worktree add`), igual que el CI.

**Verificado así:** tsc OK, lint 0 errores (las 11 advertencias de siempre), 152 tests, build OK.
---

## 2026-10-03 — Instrumentos: qué toca cada miembro y qué toca en cada lista (backend + frontend)

**Pedido de Pablo:** asignar a cada usuario los instrumentos que toca (puede ser más de uno), al crearlo o editarlo, para después decir en cada lista de canciones qué toca cada uno (ej. Sofía, guitarra). Valores fijos: Guitarra eléctrica, Guitarra acústica, Teclado, Voz, Percusión, Batería, Bajo, Sonido, Multimedia.

**Backend:** `modules/users/instruments.ts` (`INSTRUMENTS`). `users.instruments` (`text[]`, default `{}`), en `CreateUserDto`/`UpdateUserDto` (`/equipo`) con `@IsIn(INSTRUMENTS, { each })`, opcional. `setlists.team_instruments` (`jsonb`, default `{}`, `{ [userId]: instrumentos }`), en `CreateSetlistDto`/`UpdateSetlistDto`; `cleanTeamInstruments` (en `setlists/team-instruments.ts`) valida en el servicio: instrumento desconocido o formato inválido → 400; descarta a quien no está en el equipo (si se lo saca del equipo, se va su instrumento), repetidos y listas vacías. Migración `AddInstruments` (sin CHECK: los valores se validan en la API para poder sumar instrumentos sin migración).

**Frontend:** `InstrumentPicker` (chips, varios). Alta y edición de miembro: "Instrumentos que toca"; el detalle del miembro los muestra. Nueva lista: por cada miembro del equipo, "X toca:" con sus instrumentos (todos si no tiene cargados); si toca uno solo se marca solo. Detalle de la lista: "Equipo asignado" muestra lo que toca cada uno en esa lista (si no tiene nada, su rol) y quien puede editar lo cambia con el lápiz.

**Verificado:** back 98 tests (nuevos: DTO de usuario con instrumentos, `cleanTeamInstruments`), tsc, oxlint; front 151 tests, tsc, lint. Migración corrida en local. En el navegador contra la base local: Sofía guardada con Guitarra eléctrica + Voz (su detalle los muestra); nueva lista con Sofía → solo le ofrece esos dos, se guarda `{ Sofía: [Guitarra eléctrica] }`; en el detalle se ve y con el lápiz se agrega Voz (queda guardado). Lista de prueba borrada y Sofía devuelta sin instrumentos. **En producción:** deploy del backend (la migración corre sola en Render) antes del front.
---

## 2026-10-03 — "Setlists" pasa a llamarse "Listas de canciones" (frontend)

**Pedido de Pablo:** en vez de "Setlists", "Listas de canciones".

**Cambio (solo textos visibles):** menú, título de la página (y pestaña del navegador), "Nueva lista" / "Nueva lista de canciones" / "Crear lista", Inicio ("Ver listas", "Próxima lista"), avisos ("Solo líderes pueden crear listas de canciones", "…modificar esta lista", "Volver a listas de canciones"), al eliminar una canción ("se saca de 2 listas de canciones"), etiqueta del permiso en Roles y Permisos, descripciones. **No se tocaron** la ruta `/setlists`, los endpoints ni los nombres internos (links y datos siguen igual).

**Verificado en el navegador:** menú, página y modal con los textos nuevos; ninguna aparición de "setlist" en el texto de la página. 151 tests, tsc.
---

## 2026-10-03 — Nuevo setlist: título por defecto con la fecha (frontend)

**Pedido de Pablo:** que el título predeterminado sea la fecha elegida ("Domingo 04/10"), editable; si primero escribió un nombre y después cambia la fecha, que no se lo pise.

**Cambio (`NewSetlistModal`):** el título arranca con `titleForDate(fecha)` (día de la semana + dd/mm) y se actualiza al cambiar la fecha (desplegable o calendario) mientras el usuario no haya escrito uno propio. Escribir un título lo deja fijo; borrarlo entero vuelve a seguir la fecha. Si el setlist sale de una lista predefinida, se respeta su título.

**Verificado en el navegador:** al abrir "Domingo 04/10"; miércoles 14/10 → "Miércoles 14/10"; fecha a mano 25/10 → "Domingo 25/10"; escribir "Santa Cena" y elegir 11/10 → sigue "Santa Cena" (la fecha sí cambia); borrar y elegir 18/10 → "Domingo 18/10".
---

## 2026-10-03 — Nuevo setlist: desplegable de fechas (frontend)

**Pedido de Pablo:** los atajos "Este domingo / Domingo siguiente / Este miércoles / Miércoles siguiente" confundían (dos "siguiente"); que sea un desplegable con los próximos 4 domingos y 4 miércoles.

**Cambio (`NewSetlistModal`):** un `<select>` con dos grupos (Domingos, Miércoles), 4 fechas cada uno ("Domingo 04/10 (este)", "Domingo 11/10"…; "(hoy)" si es ese día). Elegir una cambia la fecha y mantiene la hora elegida; si la fecha del formulario coincide con una opción, queda marcada en dorado.

**Verificado en el navegador** (sábado 03/10): domingos 04, 11, 18, 25/10 y miércoles 07, 14, 21, 28/10; al abrir marca el domingo 04/10; elegir el 3er miércoles → 21/10 10:30; con la hora en 19:30, elegir el 2do domingo → 11/10 19:30.
---

## 2026-10-03 — Reproductor: repetir la canción y repetir un tramo (frontend)

**Pedido de Pablo:** un botón para que la canción se repita, y otro para repetir un tramo en loop (ej. practicar el solo de guitarra de 3:45 a 4:20) hasta sacarlo.

**Cambio:** `RepeatControls` (nuevo), en la pantalla completa (fila debajo de la barra de progreso, para no descentrar anterior/play/siguiente) y en la barra de abajo en compu (solo íconos). **Repetir**: al terminar vuelve al principio en vez de pasar a la siguiente. **Repetir tramo**: panel con Desde / Hasta (`3:45`, también segundos sueltos) y botón "Ahora" para marcar el momento que va sonando; al activarlo salta al inicio del tramo (y arranca si estaba en pausa); al llegar al "Hasta" vuelve al "Desde"; el botón muestra `3:45–4:20` y se quita con la ✕. Funciona con audio subido y con YouTube (`MiniPlayer`: `handleEnded` / `keepInLoop` sobre los controles comunes `media`; `YoutubeStage` expone `play()`). El tramo se borra al cambiar de canción; "Repetir" se mantiene. `lib/time.ts`: `parseTime`, `formatTime`, `validateLoop` (errores en castellano; "Hasta" pasado el final se recorta).

**Verificado:** 15 tests nuevos de `lib/time` (151 en total), tsc, lint. En el navegador con "Desde mi interior" (audio subido; YouTube no reproduce en el navegador de prueba): tramo 0:05–0:08 durante 10 s → tiempo siempre entre 5,01 y 8,13 s y vuelve al inicio; al quitarlo sigue de largo; con Repetir, al llegar al final vuelve a empezar la misma canción. **Sin verificar:** el loop con un video de YouTube real (misma lógica, avisa el tiempo cada 250 ms).
---

## 2026-10-02 — Temas opcionales al crear una canción (backend + frontend)

**Contexto:** Pablo vio en producción que Temas seguía mostrando "Adoración" y "Alabanza". Causa: el commit de la migración `RemoveTipoTags` (`7dd1bd1`) estaba solo en `develop` del backend; `main` (lo que deploya Render) seguía en el merge del PR #7. Se resuelve mergeando `develop` → `main` del backend (la migración corre sola en el Build Command de Render).

**Encontrado de paso:** al crear una canción sin elegir temas, el front mandaba `["Adoración"]` por defecto (`UploadModal`), y el backend exigía al menos un tema (`@ArrayNotEmpty`). Con la migración, ese tema ya no existe: el backend lo descartaba en silencio y la canción quedaba sin temas igual.

**Cambio:** backend `CreateSongDto.tags` acepta lista vacía (sigue siendo obligatorio mandar la lista); front manda los temas elegidos, aunque sean ninguno.

**Verificado:** 2 tests nuevos del DTO (lista vacía aceptada, sin la lista rechazada), 90 back, 136 front, tsc, lint. Contra la base local: canción sin temas ni letra → `201` con `tags: []`, Acordes y Letras la abren, borrada al terminar.
---

## 2026-10-02 — Fix: un coro de 2 compases repetido 3 veces salía con :] en vez de x3 (frontend)

**Reportado por Pablo:** coro `| D - A | E - F#m |` tres veces + `| D - A | E |` se veía `| D - A | E - F#m |:]` / `| D - A | E - F#m | D - A | E |`.

**Causa:** `packChartRows` solo buscaba vueltas de 4 compases o más; esta mide 2. Partía en filas de 4 y la primera fila (la mitad repetida) se mostraba con `:]`.

**Cambio:** `MIN_REPEAT_BARS` 4 → 2 (un solo acorde repetido no cuenta). Se elige la vuelta que cubre más compases seguidos; con empate, la más corta (`x4` antes que `:]`).

**Verificado:** tests nuevos (el coro de Pablo → `| D - A | E - F#m |x3]` + `| D - A | E |`; misma mitad 4 veces → `x4`); los anteriores siguen pasando (136). En el navegador, igual.
---

## 2026-10-02 — Solo acordes: filas de 4 compases; el "-" solo si está escrito (frontend)

**Corrección de Pablo a la entrada de abajo ("1 línea = 1 compás"), que se revirtió** (`git revert`): no quería unir los acordes de una línea; el `-` va solo donde está escrito ("El verso empieza con [A][D], no hay ningún - entre medio"). Lo que quería es que los compases salgan **siempre de a 4 por fila**.

**Cambio (`packChartRows` en `lib/chords.ts`, reemplaza a `mergeRepeatedChartLines` + `joinShortChartLines`):** cada acorde es un compás (unidos solo con `-` escrito); los compases de un tramo (hasta una sección o una línea con notas/marcas/`:]` a mano; las líneas vacías no cortan) se acomodan corridos en filas de 4, sin importar cuántos acordes tenga cada línea de letra. Antes de partir en filas se busca una vuelta de 4 compases o más que se repita seguida: se escribe una vez, en sus filas de 4, con `:]` (o `x3`…) al final, y sigue lo que viene (así el coro de "Al estar ante ti", vuelta de 9 compases, conserva su `:]`). Una fila que repite su mitad se sigue mostrando como antes (`| A | D | A | D |` → `| A | D |:]`).

**Verificado:** tests de las dos funciones viejas reemplazados por 9 de `packChartRows` (verso de Pablo, coro de "Al estar ante ti", líneas de distinto largo, x3, secciones, marcas, `%`); 134 en total. En el navegador con el texto de Pablo: `| A | D | A/C# - F#m | D |:]` / `| A | D | Bm | F#m |` / `| D | E | F#m | D |` / `| A | D |:]`.
---

## 2026-10-02 — [REVERTIDO] Solo acordes: cada línea con letra es un compás (frontend)

**Pedido de Pablo:** que el verso se vea en 4 compases, `| A | D | A/C# - F#m | D |:]`, y no `| A | D | A/C# | F#m |` + `| D |`. Elegido explícitamente: **1 línea de letra = 1 compás**.

**Cambio (`chordsOnly` en `lib/chords.ts`):** en una línea **con letra**, todos sus acordes van unidos con `-` en un mismo compás. Las líneas que ya son solo acordes (`[D] [A] [Em] [Bm]-[A/C#]`, típicas de intros) siguen compás por compás; las marcas (`%`, `x3`, `Sube Tono`) nunca se unen. Las filas de 4 y el `:]` salen solos de lo que ya existía (`joinShortChartLines`, `mergeRepeatedChartLines`).

**Cambia otras canciones (avisado antes de elegir):** ej. "Al estar ante ti": "Digno es el co[G]rdero de[D/F#] Dios" pasa de `| D/F# - G | D/F# |` a `| D/F# - G - D/F# |`; el coro queda en una fila de 4 con `:]`. Se actualizaron 3 tests a la regla nueva y se agregó el verso de Pablo (141 tests).

**Verificado en el navegador** (vista previa, sin guardar): `| A | D | A/C# - F#m | D |:]`; un puente sin repetir sale en filas de 4.
---

## 2026-10-02 — Solo acordes: el coro repetido con un renglón vacío en el medio va con :] (frontend)

**Reportado por Pablo:** en "Al estar ante ti" el coro tiene dos vueltas con los mismos acordes y se mostraba entero dos veces en vez de una con `:]`.

**Causa:** `mergeRepeatedChartLines` cortaba el tramo en cualquier línea vacía, y entre las dos vueltas hay un renglón en blanco.

**Cambio (`lib/chords.ts`):** las líneas vacías ya no cortan el tramo (las secciones y las líneas con notas/marcas sí); si quedan adentro de lo que se juntó, desaparecen. Además, si la vuelta que se repite tiene **más de 4 compases** y termina justo al final de una línea, se deja la primera vuelta **en sus renglones** con `:]` (o `x3`…) al final, en vez de una sola fila que no entra en pantalla. Las repeticiones cortas siguen en una fila (`| D | Bm | G | D - A |x3]`). Se cambió a propósito el test que fijaba que "una línea vacía corta el tramo".

**Verificado:** 140 tests (nuevos: el coro de Pablo y una vuelta larga x3). En el navegador (vista previa, sin guardar): `| D/F# - G | D/F# | G - A/C# | Bm |` / `| A | G - A/C# | D |` / `| Em | A |:]` / `| C | A4 |`.
---

## 2026-10-02 — Solo acordes: x2 / x3 / x4 fuera del compás (frontend)

**Pedido de Pablo:** `| D | A | Em | Bm - A/C# x4 |` — las repeticiones tienen que ir fuera del `|`.

**Cambio (`chordChartSegments` en `ChordSheet`):** un `[x2]`, `[x3]`, `[x4]`… con un compás abierto lo cierra y va afuera, con la misma notación que ya usaban las repeticiones agrupadas y `:]`: `| D | A | Em | Bm - A/C# |x4]` (se sigue alineando con los renglones de arriba). Si la marca está al principio de la línea queda `x2 | G | D |` (antes salía pegado: `x2| G`). Otras marcas (Sube Tono, Baja Tono) no cambian.

**Verificado en el navegador** (vista previa, sin guardar): el intro de Pablo, `| G | D |x2]`, `| Em | C | D |x3]`, `x2 | G | D |`. 138 tests.

---

## 2026-10-02 — Se puede crear una canción sin letra (frontend)

**Pedido de Pablo:** poder crear la canción sin cargar la letra.

**Cambio (`UploadModal`):** la letra deja de ser obligatoria para Guardar (siguen siéndolo nombre, artista y tipo); el campo dice "(opcional)" y "Se puede cargar después". El backend ya aceptaba texto vacío (`@IsString`, columna `NOT NULL` con `""`).

**Verificado contra la base local:** creada una canción sin letra (`POST /canciones` → 201, `chordpro: ""`), Acordes y Letras la abren sin errores, y se borró definitivamente al terminar.
---

## 2026-10-02 — Acordes: pasar el texto a otro tono y guardarlo así (frontend)

**Pedido de Pablo:** el selector de tono solo cambiaba la vista (derecha); el texto que se guarda (izquierda) seguía en el tono original. Quería poder guardar la canción en el tono nuevo.

**Cambio:** editando, si el tono elegido no es el de la canción aparece **"Pasar el texto a {tono}"**: reescribe los acordes del borrador (`transposeChordPro` en `lib/chords.ts`) y ese tono pasa a ser el de partida. **Guardar** manda la letra nueva **y** `key` (si no, la canción quedaría "original C" con acordes en D y se transportaría dos veces). Cancelar vuelve al tono guardado. Solo se tocan acordes: secciones (`[Intro]`), marcas (`[%]`, `[x3]`, `[Sube Tono]`, `[Baja Tono]` — empieza con B) y letra quedan igual; usa el `isChord` del Transportador (reconoce `Am7b5`, `G4`, `(E)`); bemoles o sostenidos según el tono de destino.

**Verificado:** 5 tests nuevos (138 en total), tsc, lint. En el navegador (Guardar interceptado, no se guardó nada): D → +2 → "Pasar el texto a E": `G A F#m G Bm7 A G Em7` → `A B G#m A C#m7 B A F#m7`, selector en E, Guardar manda `key: "E"` con esos acordes; Cancelar vuelve a D.
---

## 2026-10-02 — Fix: "Copiar" del Transportador tiraba la página con el traductor de Chrome (frontend)

**Reportado por Pablo:** a una compañera, en producción, al tocar Copiar en el Transportador le salía "Esta página no se cargó" (la pantalla de error, traducida por Chrome).

**Causa:** problema conocido de React con el traductor de Google: el traductor reemplaza los textos por `<font>` con la traducción; cuando React quiere cambiar "Copiar" por "Copiado" busca el texto original, ya no está, y tira error. Pasaba porque la app se declaraba en inglés (ver la entrada de "Acuerdos").

**Cambio:** (1) de fondo, la app ya pide no traducirse (`translate="no"`, entrada anterior); (2) además el texto del botón va en un `<span key>`, así React reemplaza el elemento entero y no depende del texto. De paso, las páginas de error y de "no encontrada" estaban en inglés (de la plantilla): ahora en español.

**Verificado en el navegador simulando el traductor** (textos reemplazados por `<font>`): con el código anterior la página se cae al tocar Copiar; con el arreglo no, y el portapapeles queda bien en los dos casos. 133 tests, tsc.
---

## 2026-10-02 — Inicio: "Ministerio de Adoración" debajo del título (frontend)

**Pedido de Pablo:** que aparezca "Ministerio de Adoración" en algún lado de Inicio.

**Cambio (`InicioPage`):** debajo de "Cielos Abiertos", en mayúsculas espaciadas (mismo estilo que el login). Verificado en el navegador en compu (1280px) y celular (Pixel 7).
---

## 2026-10-02 — Fix: Chrome traducía la app ("Acordes" → "Acuerdos") (frontend)

**Reportado por Pablo:** a una compañera, en producción, el menú le mostraba "Acuerdos", "Listas de canciones", "Instalar aplicación", "Administración".

**Causa:** el traductor automático de Chrome. La página se declaraba en inglés (`<html lang="en">`, de la plantilla inicial), así que Chrome la traducía "al español".

**Cambio (`__root.tsx`):** `<html lang="es" translate="no">` + `<meta name="google" content="notranslate">`. Un cancionero traducido rompe letras y nombres de acordes.

**Verificado:** el HTML que entrega el servidor trae `lang="es" translate="no"` y el meta. **A tener en cuenta:** a quien ya tiene la traducción activada puede quedarle hasta recargar; si sigue, en Chrome: ⋮ → Traducir → Mostrar original / Nunca traducir este sitio.
---

## 2026-10-02 — Solo acordes: compases centrados en su columna (frontend)

**Pedido de Pablo:** en la vista de compases quedaba mucho espacio a la derecha de los compases cortos; el `%` tenía que verse en el medio.

**Cambio (`ChordSheet`, `alignBars`):** cada columna sigue midiendo lo que su compás más largo en toda la hoja (así los `|` quedan alineados entre renglones), pero el compás ahora va **centrado** en ese ancho en vez de pegado a la izquierda: `|   %    |`, `|  F#m   |`.

**Verificado en el navegador** (vista previa del editor, sin guardar) con el ejemplo de Pablo: `| D  |   Bm   | G  | D - A9 |:]` / `| D  |  F#m   | G  |   %    |:]`.
---

## 2026-10-02 — Adoración y Alabanza dejan de ser temas (backend)

**Pedido de Pablo:** en Temas aparecían "Adoración" y "Alabanza", que son **tipos** de canción (`tipos_cancion`), no temas.

**Cambio:** migración `RemoveTipoTags` borra esos dos de `tags` (sus asignaciones en `song_tags` se van por `ON DELETE CASCADE`) y rehace el `CHECK` con los 34 temas que quedan (lista escrita en la migración; comprobado que es igual a la de la entidad). El **tipo** de cada canción no se toca. Entidad `Tag` sin los dos; `cancionero.ts` y `run-seed.ts` sin ellos en las listas de temas. "Al estar ante ti" solo tenía "Adoración" y quedó sin temas: el test del cancionero ya no exige al menos un tema (no se le inventó uno). El `down` vuelve a crear los dos temas pero **no** las asignaciones borradas.

**Verificado:** 88 tests back, tsc, oxlint; migración corrida en local; en el navegador el filtro y el formulario muestran 34 temas sin los dos, y el filtro de tipos sigue con Adoración y Alabanza. **En producción:** `npm run migration:run` (borra esas asignaciones en las canciones de producción).

---

## 2026-10-02 — Fix: las listas de los desplegables se veían blancas (frontend)

**Reportado por Pablo:** al abrir un filtro (tipo, secuencia, temas) la lista salía blanca con letras doradas.

**Cambio (`styles.css`):** `color-scheme: dark` en `html` (la app es solo oscura: los controles nativos del navegador se dibujan oscuros) y `option` con fondo de tarjeta y texto normal, aunque el filtro esté dorado por tener algo elegido. Arregla los 8 lugares que usan `<select>`.

**Verificado:** estilos calculados en el navegador (`color-scheme: dark`, opción oscura con texto claro). La lista abierta en sí no sale en las capturas automáticas: falta mirarla en Windows.

---

## 2026-10-02 — Ventanita de YouTube más chica: 200×200 (frontend)

**Pedido de Pablo:** achicar más la ventanita del video en el celular, tapaba media lista.

**Cambio (`FLOAT_SMALL` en `useFloatingWindow`):** 260×200 → **200×200**, el mínimo que exige YouTube para el reproductor embebido (más chico deja de reproducir; esconderlo mientras suena va contra sus condiciones). Queda 60px más angosta; el video sigue con franjas negras arriba y abajo. El tamaño grande no cambia.

**Verificado en el navegador (Pixel 7):** reproductor 200×200, ventanita 206×238 con borde y barra; título y los 3 botones entran.
---

## 2026-10-02 — Fix: la letra de una canción nueva arrancaba con texto de ejemplo (frontend)

**Reportado por Pablo:** al crear una canción, el campo de letra venía con `{estrofa 1}` / `[G]Nueva canción del minis[D]terio` y había que borrarlo a mano cada vez.

**Cambio (`UploadModal`):** en alta el campo arranca vacío; el ejemplo pasa a `placeholder` (se ve en gris y desaparece al escribir o pegar). Editar una canción no cambia: carga su letra. La letra sigue siendo obligatoria para guardar.

**Verificado en el navegador:** Subir canción → valor vacío con el placeholder; Editar → conserva la letra.
---

## 2026-10-02 — Fix: controles del reproductor descentrados en celular (frontend)

**Reportado por Pablo:** en el reproductor a pantalla completa, anterior / play / siguiente se veían corridos a la izquierda en el celular.

**Causa y cambio (`FullPlayer`):** la fila tiene volumen a la izquierda (w-40) y aleatorio a la derecha (w-10). En celular el volumen se oculta, así que a la izquierda no quedaba nada y el grupo del medio se corría 20px. Se agregó un hueco de w-10 a la izquierda solo en celular.

**Verificado:** iPhone 14 y 1400px de ancho → el play queda a 0.0px del centro de la fila.
---

## 2026-10-02 — Logo del ministerio como ícono de la app (frontend)

**Pedido de Pablo:** usar el logo (alas, cruz, "Cielos Abiertos") como ícono de la app instalada y de la ventana de Windows. Pablo subió el original en alta calidad como `public/icono.jpeg` (1916×1896).

**Cambio:** todos los íconos salen de `icono.jpeg` sin recortar (completado a cuadrado con negro, achicado de a mitades para que quede nítido): `icon-192/512.png` (manifest, ventana y barra de tareas de Windows), `icon-maskable-512.png` (logo al 80% para que Android lo recorte en círculo sin cortarlo), `apple-touch-icon.png`, `favicon.ico` (16/32/48) y `favicon-96.png` (pestaña). Se borró `music-favicon.svg` (la nota amarilla). El logo también reemplaza la nube del encabezado del sidebar (`icon-192.png`, redondo, 40px). Y el de la pantalla de login (96px, con el brillo dorado). Al abrir la app, la pantalla de carga (mientras se confirma la sesión, `AuthGate`) muestra el logo grande con un pulso en vez de solo el spinner; y el manifest usa fondo negro (`background_color: #000000`) para que la pantalla de inicio que arma Android con el ícono haga juego con el fondo del logo. iPhone no arma pantalla de inicio sola: ahí se ve la pantalla de carga de la app.

**Verificado:** Chromium sin errores de manifest ni de instalabilidad; los 6 archivos se sirven bien. **A tener en cuenta:** quien ya instaló la app ve el ícono nuevo cuando el navegador refresca el manifest (puede tardar hasta un día); a 16px el texto del logo no se lee.

---

## 2026-10-02 — Módulo Instalar app: guía para tenerla en el celular (frontend)

**Pedido de Pablo:** un módulo que vean todos con una guía de cómo instalar la app en el celular, para tener un acceso directo rápido.

**Cambio:** ruta `/instalar` ("Instalar app" en Principal, sin permiso: cualquiera con sesión, invitados incluidos). Pestañas Android (Chrome: ⋮ → Instalar y crear acceso directo), iPhone (Safari: Compartir → Agregar a inicio) y Computadora (Chrome/Edge); abre sola la del dispositivo. Si el navegador ofrece el cartel nativo (`beforeinstallprompt`, escuchado desde que carga la app en `lib/install-prompt.ts`), aparece un botón "Instalar app" directo; si ya se usa instalada, lo dice. **Antes no era instalable de verdad:** no había manifest. Nuevo `public/manifest.webmanifest` (nombre, `standalone`, colores) + íconos PNG 192/512 (maskable) y `apple-touch-icon` 180, hechos desde el favicon; `theme-color` y título para iPhone en el `<head>`.

**Verificado en el navegador:** músico lo ve en el menú del celular; Pixel 7 → pestaña Android, iPhone 14 → iPhone; Chromium: manifest sin errores y **0 errores de instalabilidad**. **Sin verificar:** la instalación real en un celular (headless no muestra el cartel); el botón directo solo aparece en Chrome/Edge/Android, nunca en iPhone.

---

## 2026-10-02 — Módulo Transportador: acordes arriba de la letra → formato del cancionero (backend + frontend)

**Pedido de Pablo:** las canciones de internet traen los acordes en la línea de arriba de la letra; pasarlas a mano al formato del cancionero (`Te al[G]abo`) lleva mucho tiempo. Un módulo donde se pega la canción y sale convertida para copiarla en Acordes. **No guarda nada.** Solo para quien tenga el permiso (hoy, Admin).

**Permiso:** recurso nuevo **`transportador`** (36 permisos en el catálogo); migración `AddTransportadorPermission` se lo da **solo a Admin**. Solo cuenta "read" (abrir el módulo), como en `estadisticas`. Se puede dar a otro rol desde Roles y permisos ("Transportador de acordes"). Los permisos van en el token: hay que volver a iniciar sesión para ver el módulo.

**Frontend:** ruta `/transportador` (ítem "Transportador" en Música, `MODULE_READ_PERMISSION` → `transportador:read`). Conversión en `lib/chords-over-lyrics.ts`: cada acorde entra en la columna donde estaba (tabs → espacios, sin contar la sangría de la letra); acorde pasado el final de la línea va al final; línea de acordes sin letra abajo queda `[G] [D] x2`; encabezados (`Coro:`, `VERSO 1`, `[Intro]`, `Intro: G D Em C`) → `{Coro}`; una línea es de acordes solo si todos sus tokens son acordes o marcas (`|`, `x2`), así "A ti te alabo" no se toma como acordes. Botones Copiar y Limpiar.

**Verificado:** 25 tests nuevos (incluido que el resultado lo lee `parseChordPro` con los mismos acordes y secciones); 133 tests front, 88 back. En el navegador: Admin ve el módulo, convierte el ejemplo de Pablo y Copiar deja el resultado en el portapapeles; Líder no lo ve y por URL le sale "Sección restringida". Migración corrida en local. **Sin verificar:** producción (orden: deploy backend + `npm run migration:run`, después el front, después re-login).

---

## 2026-10-02 — Duración de Canciones desde el video principal de YouTube + columna Acciones (frontend)

**Pedido de Pablo:** la duración de cada canción decía 4:00 (el valor por defecto) en todas; que muestre la del video principal de YouTube. Además el encabezado "Duración" quedaba encima de los botones de acción.

**Cambio:** sin API key de YouTube (decisión de Pablo): `lib/youtube-duration.ts` lee la duración con un player oculto de la IFrame API (de a uno, timeout 10s) y se guarda con `PATCH /canciones/:id { duration }`. Al cambiar el video principal (primer link de YouTube) desde Links se actualiza sola; para las existentes, botón "Duraciones de YouTube" en Canciones (solo `cancion:write`) con progreso. Tabla: "Duración" y "Acciones" pasan a ser columnas separadas.

**Verificado en el navegador (base local):** 4:00 → 4:53, 4:15, 5:27, 13:41…, persiste al recargar; sin video siguen en 4:00. **A tener en cuenta:** es la duración del video completo (una versión en vivo larga da 13:41); el editor de la canción sigue pisando la duración con la del audio subido si se guarda; en producción hay que apretar el botón una vez.

---

## 2026-10-02 — Seguridad: TanStack Start 1.168.60 (CVE-2026-102989) (frontend)

**Motivo:** Vercel bloqueaba el deploy de `develop` por `@tanstack/react-start@1.168.32`: CVE-2026-102989 / GHSA-qx66-fv34-fjm8, XSS reflejado crítico (CVSS 9.3) en respuestas de server functions (`>=1.143.12 <1.168.60`). No se usó `DANGEROUSLY_DEPLOY_VULNERABLE_TANSTACK_START_XSS`.

**Cambio:** `react-start` 1.168.60 (`start-server-core` 1.169.39), `react-router` 1.170.41, `router-plugin` 1.168.42 — los pins exactos de `react-start`/`start-plugin-core`, una sola copia del router en `package-lock.json` y `bun.lock`. Cambio de API: `ErrorComponentProps.error` pasó a `unknown`; el `errorComponent` raíz usa el tipo oficial. Se agregó `CHANGELOG.md` en el front. De paso: `ChordSheet.tsx` sin formatear rompía el lint del CI.

**Verificado:** tsc, build y build con `VERCEL=1`; login, las 8 pantallas, navegación y search params en el navegador. **Encontrado de paso (ya existía, mismo resultado con 1.168.32):** `useApp must be used inside AppProvider` en consola al entrar sin sesión a `/acordes` o `/escuchar`, antes de redirigir a `/login`. Sin arreglar.

---

## 2026-09-26 — Video flotante: aparece arriba del perfil en la barra lateral (frontend)

**Pedido de Pablo:** que la ventanita del video de YouTube aparezca justo arriba del perfil (el hueco vacío de la barra lateral), y que se pueda seguir moviendo con el mouse a donde quiera.

**Cambio (`useFloatingWindow` + `Sidebar`):** el lugar por defecto (hasta que se la arrastra) se calcula desde el bloque del perfil de la barra lateral fija (`data-sidebar-profile`): centrada en la barra, 8px arriba del perfil; se recalcula al agrandar/achicar y al cambiar el tamaño de la ventana. Sin barra lateral (celular, o compu angosta < 1024px) sigue abajo a la derecha. Arrastrarla, los límites de pantalla y el recuerdo de la posición no cambian.

**Verificado en el navegador:** 1440×900 → perfil y 775→900, ventanita x 8→270 · y 529→767 (arriba del perfil, dentro de la barra); arrastrada con el mouse a (900,300) → x 869→1131; 390×844 → abajo a la derecha como antes. **A tener en cuenta:** en pantallas de poca altura (ej. 900px) la ventanita tapa los últimos ítems del menú (Estadísticas, Roles y Permisos) hasta que se la mueve; en la pantalla de Pablo ese espacio está vacío.

---

## 2026-09-26 — Reproductor a pantalla completa: fondo negro, controles pegados a la lista y audios a la derecha (frontend)

**Pedido de Pablo (sobre el rediseño anterior):** sacar el fondo morado y ponerlo negro; subir los controles (con pocos temas quedaban abajo de todo, con un hueco grande); en el espacio vacío debajo de tono/compás/BPM/duración, una lista con scroll de los audios del tema que suena.

**Cambio (`FullPlayer.tsx`):** fondo `bg-black` (antes el degradé `gradient-sky` de Inicio); la tarjeta de la izquierda mide lo que su contenido (hasta el alto de la pantalla): los controles quedan justo debajo del último tema y, con muchos temas, la lista scrollea y los controles siguen visibles; nueva tarjeta **"Audios de este tema"** en la columna derecha (video de YouTube, original, pistas, videos extra; el que suena marcado "Sonando"; tocar uno lo hace sonar), ocupa el resto de la columna con scroll propio (en celular, hasta 16rem). Se quitó el desplegable de audios dentro de la lista (quedaba duplicado).

**Ajuste (pedido de Pablo):** la columna derecha se estiraba hasta abajo de la pantalla aunque la tarjeta de la izquierda terminara antes. Ahora, en compu, la columna derecha **mide lo mismo que la tarjeta izquierda** (se mide con `ResizeObserver`; en celular no aplica) y la lista de audios scrollea adentro. Para que la derecha siempre entre (video + características + al menos 2 audios), la tarjeta izquierda tiene un alto mínimo de 45rem: con pocos temas (ej. pestaña Alabanzas con uno) el espacio sobrante queda en la lista y los controles al pie de la tarjeta. Medido: Todas 68→884 las dos columnas; Alabanzas 68→788 las dos, contenido de la derecha 720 = alto 720 (sin desborde); pantalla de 760px de alto, también iguales.

**Ajuste (pedido de Pablo):** un click en el fondo negro (fuera de las tarjetas y de los botones) cierra el reproductor, igual que la flecha o Escape. Verificado: click en la lista, en la tarjeta de características y en una pestaña → sigue abierto; en el fondo de abajo, a la izquierda y entre las dos columnas → se cierra.

**Verificado en el navegador (1440×900 y 390×844):** fondo negro; controles debajo del último tema; "Audios de este tema" con Video de YouTube (Sonando) · Original · pista "a"; sin desborde en celular; 0 errores. tsc y lint limpios.

---

## 2026-09-26 — Reproductor a pantalla completa rediseñado + Alabanzas/Adoraciones + aleatorio (frontend)

**Pedido de Pablo:** no le gustaba el diseño del reproductor a pantalla completa; eligió un mockup de Figma (reproductor tipo Spotify: tema grande arriba con "Play", pestañas, lista de temas, controles abajo y "Currently Playing" a la derecha), con los colores de la app. Que muestre otras canciones para seguir escuchando, que el tema se pueda desplegar con sus otros audios, poder alternar para que suenen solo alabanzas o solo adoraciones, y modo aleatorio.

**Diseño (`components/layout/FullPlayer.tsx`, nuevo; sale de `MiniPlayer`, que ya tenía 719 líneas):**
- Compu, dos columnas. **Izquierda:** tipo (chip), título grande, artista, temas; "Reproducir/Pausar" (dorado) y favorito; pestañas **Todas / Alabanzas / Adoraciones**; la lista para seguir escuchando (#, portada, título/artista, tono · BPM, duración, favorito; el tema que suena resaltado en dorado con barritas animadas); **el tema actual se despliega** (flecha) con sus audios: video de YouTube, original, pistas y videos extra — elegir uno lo hace sonar; controles fijos abajo (volumen, anterior, play, siguiente, aleatorio, progreso). **Derecha:** "Reproduciendo ahora" con el video (o la portada) + título, y tarjeta de tono / compás / BPM / duración. Círculos decorativos del mockup en el encabezado.
- Celular: una columna — video arriba, características, tema, pestañas, lista (con scroll propio, hasta 55% de la pantalla) y controles fijos abajo.
- La lista se desplaza sola hasta el tema que suena (solo la lista por dentro: con `scrollIntoView` se movía toda la pantalla y en celular el video quedaba fuera de vista — encontrado al probar).
- Se quitó el desplegable "Audio" y el diseño anterior (reemplazado por la lista desplegable).

**Cola (`lib/queue.ts`, funciones puras, 6 tests):** `buildQueue` = canciones reproducibles (audio o YouTube) filtradas por tipo; `pickNext` = siguiente/anterior dando la vuelta; si el tema que suena no es del tipo elegido, el siguiente es el primero de la lista (y la lista lo avisa). **Aleatorio:** siguiente = cualquier otra de la cola (nunca repite la actual); **anterior en aleatorio vuelve a la que sonó antes** (historial de hasta 50), no a otra al azar. El filtro y el aleatorio aplican también a siguiente/anterior de la barra. **Al terminar un tema sigue con el siguiente de la cola** (antes se quedaba en pausa) — audio subido y YouTube.

**Verificado en el navegador (1440×900 y 390×844):** abre con "Desde mi interior" (video en la tarjeta derecha, 366×206; en celular 340×191), lista con los 7 temas reproducibles de la base local, audios desplegados (Video de YouTube · Original · pista "a"); elegir "Original" → suena el audio subido y queda marcado; pestaña Alabanzas → 1 tema (la base local solo tiene una alabanza reproducible) y siguiente vuelve al principio del mismo; aleatorio en Adoraciones → Santo Espíritu → Este es mi deseo → Al Estar Aquí → Cuando levanto mis manos; anterior (doble toque) → Al Estar Aquí; llevar el progreso al final → pasa solo a Santo Espíritu; sin desborde en celular (390px); 0 errores de página. tsc, lint, 104 tests (6 nuevos), build.

**Sin verificar:** con pocas alabanzas reproducibles en la base local, el filtro "Alabanzas" se probó con un solo tema; iPhone real.

---

## 2026-09-26 — Videos de YouTube en una ventanita flotante chica y arrastrable (frontend)

**Pedido de Pablo:** que las pistas relacionadas de YouTube se vean en un mini-reproductor flotante, chico y arrastrable por toda la pantalla (sin salirse), con botón para agrandar y para cerrar, nunca a tamaño completo tapando la letra/acordes; un solo audio a la vez.

**Lo que ya estaba hecho (tickets "Videos de YouTube embebidos" y "YouTube como reproductor principal") y no se tocó:** los links de YouTube de la canción ya son pistas reproducibles; `parseYoutubeVideoId` (watch?v=, youtu.be, embed, shorts, live; 21 tests); iframe oficial; link de YouTube inválido rechazado con mensaje; portada = miniatura del primer link de YouTube; agregar links exige `cancion:write`; el video principal ya pausaba al audio de la app y viceversa.

**Decisión de modelo — se mantiene `SongLink`, no se extiende `AudioTrack` (sin cambios de backend ni migración):** ya se había decidido y aprobado así. Mirando el código de nuevo: los videos ya se cargan como links y el reproductor ya los ofrece como pistas; un discriminador `upload | youtube` en `AudioTrack` obligaría a cargar el mismo video dos veces (como link, que da la portada, y como pista), más una migración y un `audioKey` que para YouTube quedaría vacío. Entre las dos opciones del ticket, si algún día hiciera falta, el discriminador en `AudioTrack` sigue siendo mejor que una entidad separada (misma lista, orden, CRUD y permisos). Permisos: los de `SongLink` — agregar `cancion:write` (igual criterio que `AudioTrack`).

**Decisión de arrastre — implementación propia con Pointer Events, sin biblioteca:** Pointer Events cubren mouse, touch y lápiz con un solo código (react-draggable y similares manejan mouse y touch por separado, y suman una dependencia para ~40 líneas); `setPointerCapture` hace que el arrastre siga aunque el dedo pase sobre el iframe del video (que si no se "come" los eventos); `touch-action: none` solo en la zona de arrastre para que el celular no haga scroll mientras se arrastra. El límite de pantalla es una función pura (`clampToViewport`, 4 tests): margen de 8px, también al agrandar y al girar/cambiar el tamaño de la pantalla.

**Persistencia de la posición — en memoria, no en el navegador ni en el backend:** se mantiene al navegar entre pantallas (el reproductor ya no se desmonta) y la comparten las ventanitas (un video extra se abre donde quedó la última); al recargar vuelve a la esquina de abajo a la derecha — igual que el video, que al recargar también se corta. Guardarla en `localStorage` podía dejarla en un lugar raro al abrir en otro tamaño de pantalla.

**Cambio:**
- `hooks/useFloatingWindow.ts` + `components/common/FloatingVideoFrame.tsx`: ventanita con barra (grip + título para arrastrar; botones abrir reproductor / agrandar-achicar / cerrar). **Chica = 260×200** (YouTube exige que el reproductor embebido mida al menos 200×200px; el video queda con franjas); grande = 16:9 hasta 640px de ancho. Antes, en celular el video ocupaba casi todo el ancho.
- `YoutubeStage` (video principal): usa la ventanita; en la pantalla completa del reproductor la misma ventanita se "clava" sobre la portada, sin barra — misma estructura, así el iframe no se recrea y el video no se reinicia. Cerrar = pausar y ocultar (como antes).
- `YoutubeEmbed` (otros videos de YouTube de la canción): **dejó de ser un modal grande** con fondo oscuro que tapaba todo; ahora es la misma ventanita flotante. Se agregó `playsinline=1` (en iPhone, sin eso el video se abre a pantalla completa nativa).
- **Un solo audio a la vez — lo que faltaba:** si sonaba una pista subida (`AudioTracksModal`) y arrancaba el reproductor principal (Espacio) o un video extra, la pista seguía sonando. `lib/exclusive-audio.ts`: la pista y el video extra avisan por un evento de `window` al empezar a sonar y el otro se pausa; la pista además se pausa cuando arranca el principal. `Song.audioKey` y la subida de pistas no se tocaron.
- Portada con la miniatura de YouTube: ya estaba hecho (ticket de portada), no hacía falta otro.

**Verificado en el navegador (Chromium, 1400×900 y 390×844 con eventos touch reales):**
- Links (Admin): URL `youtube.com/watch?v=abc` → "No reconocemos ese link de YouTube…" y **0 POST**; `youtu.be/…?si=…` → se guarda.
- Reproducir "Desde mi interior" en Letras: ventanita 262×238 abajo a la derecha, al costado de la letra (compu); en celular 262 de 390 de ancho.
- Arrastre (mouse en compu, touch en celular) a (40,120), a más allá de la esquina de arriba a la izquierda, de abajo a la derecha y al centro: siempre queda adentro (x/y mínimos 8; máximos pantalla − tamaño − 8). Agrandar: 642×398 en compu, 376×248 en celular (corrida para no salirse); achicar vuelve a 262×238. Al navegar a Acordes la posición y el video siguen (6 s sonando).
- Un solo audio: abrir un video extra → principal YouTube pausado, extra sonando; elegir el audio subido → extra pausado, audio sonando; pista adicional en `AudioTracksModal` → principal YouTube pausado; Espacio → principal sonando y **pista pausada** (el caso nuevo).
- Permisos: Músico (Camila) ve los links sin formulario ni borrar; `POST /canciones/:id/links` → **403** (Admin → 201). Links de prueba borrados.
- tsc limpio en frontend y backend (backend sin cambios), lint, 98 tests (4 nuevos), build.

**Sin verificar / a mirar en el teléfono real:** en la emulación de Chrome, un toque a "Agrandar" muy seguido de un arrastre a veces no generaba el `click` (los eventos de puntero llegaban, el click no; con una pausa normal de ~1 s andaba casi siempre). Se descartó que fuera la estructura (se separó la zona de arrastre de los botones) y no se pudo confirmar si pasa en un celular real; si pasa, se ve como "hay que tocar dos veces". iPhone/Safari real no probado. En celular la ventanita chica igual tapa una parte de la letra (es lo mínimo que permite YouTube): por eso se puede mover.

---

## 2026-09-26 — Letras: al entrar sin canción, las últimas subidas para elegir (frontend)

**Pedido de Pablo:** al entrar a Letras, en vez de "Seleccioná una canción / La letra aparecerá acá", mostrar ahí mismo las últimas canciones subidas para elegir una.

**Cambio (`LetrasPage.tsx`):** el estado vacío pasa a ser una lista de las 8 primeras canciones disponibles (mismo orden que "Últimas subidas" de Inicio, el que devuelve la API; respeta el filtro `songIds` de un setlist), con portada, título y artista; tocar una abre su letra (no la reproduce, igual que tocar el título en el buscador). Sin canciones → "Todavía no hay canciones".

**Acordes no cambia:** nunca mostró ese mensaje — si no se eligió ninguna, abre directamente la primera canción.

**Verificado:** navegador headless a 390px como invitado: Letras muestra "Últimas canciones subidas" con 8 canciones, sin desborde (390px); tocar "Al Estar Aquí" abre su letra. tsc, lint, 94 tests.

---

## 2026-09-26 — Fix: Inicio se desbordaba en celular (frontend)

**Reporte de Pablo (probado en el celular):** en Inicio la página quedaba más ancha que la pantalla y corrida hacia un costado (hero cortado, tarjetas saliéndose).

**Causa:** la grilla de tarjetas (Próximo setlist / Canción del mes / Últimas subidas / Tus favoritos) no definía columnas debajo de `sm`; la columna implícita toma el ancho de su contenido, y los textos `truncate` (sin salto de línea: "Santo Espíritu · Al Estar Aquí · …") la estiraban. Con las canciones reales (títulos largos) la página medía 630px en un celular de 390px.

**Cambio (`InicioPage.tsx`):** `grid-cols-1` explícito (en Tailwind es `minmax(0, 1fr)`, no crece con el contenido). Desde `sm` no cambia nada.

**Verificado:** navegador headless a 390px como invitado: antes el documento medía 630px de ancho, después 390px, las tarjetas truncan con "…" y el resto de Inicio se ve completo. tsc, lint, 94 tests.

---

## 2026-09-26 — Subir a producción solo algunas canciones: `export-canciones` + `publicar-canciones` (backend)

**Pedido de Pablo:** subir a Neon solo 4 canciones ya corregidas en local (Santo Espíritu — Esperanza de vida; Al Estar Aquí — Marcos Witt ft. Taya; Este es mi deseo — Claudio Freidzon; Santo espíritu — Averly Morillo), sin tocar las otras 57 que sigue corrigiendo.

**Por qué no `songs:import`:** lee `seeds/data/cancionero.ts`, que quedó desactualizado respecto de la base local (ahí "Santo Espíritu" es de Christine D'Clario y "Este es mi deseo" de Hillsong; no tiene links de YouTube) y además da de baja las canciones de prueba. La fuente de verdad pasa a ser la base local.

**Dos scripts, se corren con `node` directo después de `npm run build`** (no con `npm run x -- args`: en Windows npm pasa los argumentos por cmd, que rompe las comillas y convierte el `|` en una tubería):
- `export-canciones.js --solo "Título|Artista" …` — **solo lee** la base local y escribe `seeds/data/publicar-canciones.json` (datos, tipo, temas por nombre, links). Cada `--solo` tiene que coincidir con exactamente una canción activa por título + artista (sin distinguir mayúsculas); si no, no escribe nada. Sin `--solo` no hace nada. Se niega con `DB_SSL=true`.
- `publicar-canciones.js --solo … [--confirmar]` — sin `--confirmar` es **simulación** (lee la base destino, dice qué haría, rollback). Con `--confirmar` solo **inserta** `songs`, `song_tags`, `song_links` en una transacción; nunca modifica ni da de baja. Ya existe (título + artista) → no se toca; mismo título y otro artista → se sube y avisa. Los `--solo` tienen que coincidir exactamente con el archivo (ni uno de más ni de menos). Duración, portada (gradiente) y tono tal cual local; sin audio/pistas/portada subida (estas 4 no tienen).

**Verificado en local:** export de las 4 (61 activas en local); negativos: artista viejo "Christine D'Clario…" → 0 coincidencias, sin `--solo` → error, `DB_SSL=true` → error, `--solo` faltante en publicar → error. Publicar contra la base local → las 4 "ya existe", 0 altas. Base temporal recién migrada con "Santo Espíritu — Christine D'Clario" precargada: simulación no escribe (sigue 1 canción); `--confirmar` → 4 altas con aviso para #1 y #4 (se distinguen por artista); segunda corrida → 0 altas; datos + temas + links de las 4 idénticos a local (md5). Huella md5 de `songs`, `song_tags` y `song_links` locales igual antes y después. tsc, oxlint, 88 tests. **Sin verificar:** el estado real de Neon (lo muestra la simulación que corre Pablo).

---

## 2026-09-26 — Eliminar canción definitivamente (solo Admin) + fix de setlists (backend + frontend)

**Pedido de Pablo:** un botón para **eliminar** una canción (no darla de baja), para ahorrar espacio, borrando todo lo relacionado (letra, acordes, pistas, links…); solo el Admin, con un modal de confirmación donde hay que escribir el título.

**Permiso:** recurso nuevo **`cancion-definitiva`** (32 permisos en el catálogo); migración `AddCancionDefinitivaPermission` se lo da **solo a Admin**. No se usó `cancion:delete` porque también lo tiene el Líder (lo usa para borrar pistas y links), y no se compara por nombre de rol (criterio ya establecido). Solo cuenta la acción "delete" (como en `estadisticas`). Se puede dar a otro rol desde Roles y permisos ("Canciones: eliminar definitivamente").

**Backend:** `DELETE /canciones/:id/definitivo` (`SongPurgeService`), en una transacción: junta las keys de archivos (audio, foto de letra, portada subida, audios de las pistas), **saca la canción de los setlists** (`setlist_items` no deja borrarla), borra la canción — temas, reproducciones, anotaciones, favoritos, pistas y links se van por `ON DELETE CASCADE` — y, ya confirmado, **borra los archivos del bucket** (`StorageService.deleteObjects`; si falla se registra, la canción ya está borrada). Funciona también con canciones dadas de baja. Devuelve `{ deletedFiles, removedFromSetlists }`. `DELETE /canciones/:id` (dar de baja) sigue igual. Tests: orden (setlists antes que la canción), keys sin repetir, 404 sin tocar nada, la ruta exige `cancion-definitiva:delete`. 88 tests.

**Frontend:** en el modal de editar canción, botón "Eliminar canción" (solo con el permiso) → `DeleteSongModal`: lista lo que se borra (incluye de qué setlists se saca, con nombre), y el botón "Eliminar definitivamente" se habilita recién con el título exacto escrito. Al terminar, `removeSong` la saca de la lista, de los setlists y de favoritos, y corta el reproductor si estaba sonando.

**Bug encontrado al verificar, arreglado:** **los setlists no cargaban** si alguno tenía una canción dada de baja: la API devuelve ese ítem con `song: null` y `mapSetlist` hacía `item.song.id`, así que fallaba la carga de todos. Pasaba desde el import del cancionero (dio de baja las 21 de prueba, algunas en setlists de prueba). Ahora esos ítems se omiten. Test nuevo; 94 tests en el frontend.

**Verificado:** API → Líder 403; Admin 200 y 0 filas en la base, archivos 404 en MinIO; repetir → 404. Pantalla (con una canción de prueba con audio real en MinIO, pista, link, favorito y en "Culto de prueba"): el Líder no ve el botón; el modal dice "se saca de 1 setlist: Culto de prueba"; sin título o con título incompleto el botón no se habilita; con el exacto → 200 `{ deletedFiles: 2, removedFromSetlists: 1 }`, la canción desaparece de la lista y de la base (setlist, favorito, links: 0). No quedaron canciones de prueba.

**Deploy:** requiere correr la migración (Render la corre en el build).

---

## 2026-09-26 — Fix: la canción se cortaba al cambiar de módulo (frontend)

**Reporte de Pablo:** reproducir una canción y pasar a otro módulo → se cortaba y volvía a empezar.

**Causa:** el `MiniPlayer` estaba dentro de `AppLayout`, y cada pantalla monta su propio `AppLayout`: navegar desmontaba el reproductor (y el `<audio>` / el iframe de YouTube) y lo volvía a crear desde cero.

**Arreglo:** el `MiniPlayer` se monta una sola vez en `AuthGate` (dentro de `AppProvider`, al lado de las rutas) y se sacó de `AppLayout`. El estado de qué suena ya vivía en `AppProvider`, así que no hubo que tocar nada más. Los modos "En vivo" de Letras/Acordes (z-50) siguen por encima de la barra (z-40).

**Encontrado al verificar, arreglado:** el **video flotante de YouTube tapaba el panel "Pistas relacionadas"** (no se podía elegir una pista mientras sonaba un video). El flotante pasó a z-35: arriba del contenido y del encabezado (z-30), debajo de la barra y su panel (z-40); en pantalla completa sigue arriba (z-55).

**Verificado en el navegador:** YouTube ("Santo Espíritu") sonando mientras se pasa por Letras, Acordes, Inicio y Setlists → sigue sonando sin reiniciarse (3,8 s → 12,2 s); audio subido ("Desde mi interior", elegido desde el panel de pistas con el video flotante visible) por Favoritos, Inicio y Letras → sigue sonando (2,9 s → 9,3 s). 93 tests.

---

## 2026-09-26 — Solo acordes: sección a la izquierda, compases a la derecha (frontend)

**Pedido de Pablo:** ver "Solo acordes" como su hoja de ensayo: "Intro:   | Em | G | D | A |", con cada sección a la izquierda y sus compases a la derecha (antes el título de la sección iba arriba, con renglones en blanco en el medio).

**Cambio (`ChordSheet.tsx`):** en Solo acordes las líneas se agrupan bajo su sección y se dibujan en una grilla de dos columnas (nombre de la sección · sus renglones de compases); las líneas vacías no suman renglones. Las notas del título de una sección ("{Interludio} (Igual a la Intro)") van del lado de los acordes, para no ensanchar toda la columna de secciones. La grilla es del ancho de su contenido, así el ajuste automático del tamaño de letra sigue funcionando. **En celular** (<640px) dos columnas no entran ni con la letra mínima (443px de hoja en 366px), así que ahí la sección va arriba de sus compases, como antes. "Letra + acordes" no cambia. Se sacó el render de cada línea a una función (`renderLine`) compartida por los dos modos.

**Verificado en el navegador:** "El nombre" y "Tus cuerdas de amor" a 1400px (secciones alineadas en una columna, compases a la derecha, "Interludio ↱ Igual a la Intro") y a 400px (sin desborde: hoja 326px en 366px). 93 tests.

**Visto de paso (sin tocar, ya existía):** en Solo acordes el texto suelto de una línea se descarta, por eso "3ro: [Gm] [Bb]" de "El nombre" se ve solo como "| Gm | Bb |" (y se junta con la línea anterior).

---

## 2026-09-26 — YouTube como reproductor principal (frontend)

**Pedido de Pablo:** usar el reproductor de YouTube como reproductor principal. Regla: una canción puede no tener ni audio ni YouTube; **si tiene los dos, suena YouTube**; si no, el audio subido.

**Condición de YouTube que define el diseño:** sus reglas no permiten usar el reproductor **oculto** para escuchar solo el audio (tiene que verse, ~200px mínimo). Por eso:
- en la barra, mientras suena, aparece un **video flotante** (abajo a la derecha, 356×200; en celular casi a lo ancho, arriba de la barra), con botones para abrir la pantalla completa y para pausar (pausado se oculta);
- en la pantalla completa el video ocupa el lugar de la portada.
Es **siempre el mismo iframe** (`YoutubeStage`, en un portal, que se mueve siguiendo el lugar de la portada, también durante la animación): abrir o cerrar la pantalla completa no reinicia el video.

**Cambio (`MiniPlayer.tsx` + `YoutubeStage.tsx` + `lib/youtube-api.ts`):**
- Reproductor oficial por la **IFrame Player API** (`youtube.com/iframe_api`, se carga al montar el reproductor). Nunca se descarga ni procesa audio.
- Los controles de la app manejan video o audio con la misma interfaz: play/pausa, barra de progreso (duración real del video), ±5 s, volver al inicio, volumen, teclado (Espacio, flechas, 0/Home), atrás (un toque al inicio / dos a la anterior) y siguiente. Pausar o reproducir desde los controles propios del video actualiza el botón de la app.
- **Siguiente / anterior** recorren las canciones con audio **o** YouTube (antes solo con audio).
- "Pistas relacionadas" y el desplegable "Audio" suman "Video de YouTube" (activo por defecto si la canción tiene video): se puede pasar al audio subido o a una pista y volver; al cambiar de canción vuelve a YouTube. Otros links de YouTube de la canción siguen abriéndose en el modal embebido.
- Bugs encontrados al probar y arreglados antes de commitear: elegir el audio subido cuando ya era el actual lo pausaba (`play()` alterna); al pasar a la siguiente canción el video nuevo quedaba en pausa (YouTube emite "pausado" al cambiar de video y se tomaba como pausa del usuario → se ignora hasta que el nuevo empieza a sonar).

**Verificado en el navegador** (1400×900 y 400×860): "Desde mi interior" (audio + YouTube) → suena YouTube y el audio subido no; flotante visible 356×200 mientras suena y oculto en pausa; progreso al 50% → el video salta a 3:07; pantalla completa → el mismo video sigue (no se reinicia) en el lugar de la portada; desplegable → audio subido suena y el video se desmonta; volver a YouTube; siguiente → "Santo Espíritu" (link de YouTube cargado por Pablo) arranca solo; Espacio pausa. En celular: flotante arriba de la barra y el video suena. Link de prueba temporal en "Océanos" borrado.

**Ajuste de diseño (pedido de Pablo):** en la pantalla completa con YouTube, el **video va arriba y grande** (a lo ancho, hasta 72rem, limitado por el alto de la pantalla para que todo entre sin scroll) y abajo, en compu, dos columnas: título, artista y temas a la izquierda; tono/compás/BPM/duración y el selector de audio a la derecha; progreso y controles (más grandes: play 80px, atrás/siguiente 44px) a lo ancho. Sin video (portada) queda el diseño de antes. Verificado sin scroll en 1440×768 (video 683×384), 1920×1080 (1072×603) y 400×860.

**Limitaciones (de YouTube, no evitables):** en el celular, con pantalla bloqueada o la app en segundo plano, YouTube corta el sonido (el audio subido no); si el video tiene publicidad, aparece; el flotante tapa parte de la pantalla mientras suena. **Sin verificar:** iPhone/Safari real (política de autoplay más estricta: si el primer play no arrancara, se toca play de nuevo).

---

## 2026-09-26 — Portada desde YouTube (sin subir imágenes), tipo en columna y fix de borrar links (backend + frontend)

**Pedido de Pablo:** (1) en Escuchar, el tipo (Alabanza / Adoración) en su propia columna, no como etiqueta al lado del artista; (2) **cambio de planes con la portada**: usar la miniatura del video de YouTube de la canción y **no permitir subir portadas**, para ahorrar tiempo de carga y almacenamiento.

**Portada:**
- La portada de una canción es la miniatura de su **primer link relacionado de YouTube** (en el orden de los links; los links que no son de YouTube no cuentan). Imagen oficial de `i.ytimg.com`: no se descarga, no se guarda nada.
- Backend: `GET /canciones` y `GET /canciones/:id` incluyen los `links` (ordenados). Frontend: `mapSong` calcula `youtubeVideoId` con el mismo `parseYoutubeVideoId` del reproductor embebido (un link de YouTube roto no cuenta).
- `Cover` (compartido por todos los listados): miniatura de YouTube → portada subida antes (compatibilidad, ya no se puede subir) → gradiente. En listados usa `mqdefault` (16:9, sin franjas, recortada al cuadrado); en la vista grande del reproductor `maxresdefault`, con `mqdefault` de respaldo si el video no la tiene; carga diferida (`loading="lazy"`).
- Al agregar o borrar un link, la portada de la canción se actualiza sin recargar.
- `UploadModal`: se sacó el campo "Portada". **Queda sin tocar en el backend** la columna `cover_key` y la carpeta `portadas` de storage (no molestan; se pueden quitar con una migración si se confirma que no vuelven).

**Tipo en columna:** columna "Tipo" en la tabla de Escuchar (desde md), entre Título/Temas y Secuencia; la etiqueta al lado del artista se sacó.

**Bug encontrado al verificar (existía desde que están los links), arreglado:** borrar un link relacionado lo borraba en la base pero la pantalla mostraba "Failed to execute 'json' on 'Response'…" y el link seguía en la lista: `DELETE /links/:id` responde 200 **sin cuerpo** y `apiRequest` intentaba leerlo como JSON. Ahora una respuesta sin cuerpo no es un error.

**Verificado en el navegador:** encabezado "# · Título · Tipo · Secuencia · Tono/Compás/BPM · Duración"; "Desde mi interior" con la miniatura de su video (cargada, 320px); a "Océanos" se le agregó un link de YouTube → apareció la portada; al borrarlo (sin error) → volvió el gradiente (dato de prueba borrado); el formulario ya no tiene "Portada". 93 tests en el frontend, 85 en el backend.

---

## 2026-09-26 — Cancionero real: `npm run songs:import` + 28 temas nuevos (backend + frontend)

**Pedido de Pablo:** cargar el cancionero real de la iglesia (texto extraído de "Adoraciones", `adoraciones-texto-extraido.txt`) con un script que corre **una sola vez y a mano** (como `admin:create`, no `seed:run`), dando de baja las canciones de prueba. Letra y acordes tal cual el documento; nada se busca ni se completa por fuera.

**Lo que se encontró en el documento (y se charló antes de escribir código):**
- Son **61** canciones (no 54). Solo 9 tienen letra completa con acordes (A quién iré … Creo en ti); las demás son mayormente progresiones por sección ("PLANTILLA") con alguna línea de letra, o sin letra — quedan así, para completar desde la app.
- Buena parte del texto la agregó una **IA** al armar el documento (descripciones, "Busca la letra…", "Rellena la letra aquí…", artistas "usualmente X", temas "sugeridos"). **Los temas y varios artistas son sugerencias de esa IA**, no datos del equipo.

**Decisiones de Pablo:** tipo Adoración salvo 4 Alabanzas (Dios Imparable, Dios es más grande, Exaltado estás, Salmos 108); artista faltante → "Sin especificar"; **sacar todo el texto de la IA dirigido al lector**; **agregar los 28 temas tal cual**, sin fusionar (los ordena él). Por propuesta aceptada: duración 4:00 (el documento no la trae); tonalidad con varias opciones → la de inicio (Al Estar Aquí F#, Hasta que tu gloria Em, Cristo Jesús F, Dios háblame A, Inagotable Amor C#, Tumbas a Jardines B); "usualmente X" → X; dos artistas posibles → "A / B"; Cuan Grande es Dios sin compás → 4/4; Por un momento… BPM "65-70" → 68.

**Temas agregados al catálogo (28, migración `AddCancioneroTags`):** Fe, Rendición, Identidad, Exaltación, Búsqueda, Alabanza, Guerra Espiritual, Avivamiento, Servicio, Victoria, Milagros, Esperanza, Confianza, Testimonio, Fidelidad, Espíritu Santo, Protección, Salvación, Poder, Redención, Majestad, Oración, Reino de Dios, Hambre espiritual, Restauración, Resurrección, Humildad, Consagración. **Razón:** son los que usa el documento; Pablo pidió cargarlos todos sin fusionar para revisarlos él (se había propuesto consolidar a 5, porque muchos son sinónimos y los sugirió la IA). Ojo: el **tema** "Alabanza" convive con el **tipo** "Alabanza". La migración reemplaza el CHECK `CHK_tags_valor` e inserta los 28 (`down` los quita). `GET /tags` ahora también para invitados.

**Frontend:** el catálogo de temas se trae del backend (`GET /tags`) en vez de estar fijo en el frontend: los próximos cambios del catálogo no tocan el frontend. `Tag` pasa a `string`.

**Script `npm run songs:import`** (`seeds/import-cancionero.ts` + datos en `seeds/data/cancionero.ts`):
- Muestra la base destino; todo en una transacción (si algo falla, no guarda nada); verifica que existan los temas y tipos (si no, pide correr las migraciones).
- Da de **baja** (soft delete, como la app) las 21 de prueba por **título + artista exactos**: las 20 del seed demo + "Prueba Multitrack — Test". Soft delete porque 4 estaban en setlists de prueba (`setlist_items` no deja borrar) y así no se toca Setlists.
- Inserta las canciones; **idempotente**: una canción activa con mismo título y artista no se toca; si está **vacía** (sin letra) se completa (caso "A quién iré" local); si ya hay una con el mismo título y otro artista, **no la toca ni la duplica** y avisa "REVISAR A MANO" (caso "Desde mi interior — Hilsson" local, que tiene audio, portada, pista y link reales).
- Bug encontrado al probar, arreglado: "Santo espíritu" (Averly Morillo) y "Santo Espíritu" (Christine D'Clario) tienen el mismo título → la segunda se tomaba como "ya cargada". Ahora las canciones del propio documento no cuentan como cargadas a mano.
- Tests de los datos: 61 canciones sin repetir, todos los temas en el catálogo, exactamente 4 Alabanzas, sin frases de la IA, datos obligatorios completos. 85 tests en el backend.

**Texto de la IA sacado** (si la frase venía antes de acordes, los acordes quedan): "(Rellena la letra aquí…):", "(Progresión completa):", "(Sigue con/la misma progresión/la progresión anotada/…):", "(Continúa con…):", "(Acomoda el resto de la letra…):", "(Busca la letra completa…)", "(En tu documento esta canción tiene…)", "(Nota: En el documento también tienes…)" (Hay una unción), "(Nota: Tienes también el detalle de la Subida…)" (¿Quién podrá?). **Tres que llevaban información musical y se perdió** (revisar contra el original): Tumbas a Jardines "verso 4 E - F# | G#m |"; Tus cuerdas de amor "el verso se repite 4 veces"; Trae aquí el cielo: "[Bm] [%]" es la salida del primer coro de vuelta al verso (quedaron los acordes, sin la aclaración). Se dejaron las notas de interpretación que no le hablan al lector: "(Termina con la progresión del Verso)", "Final = Verso", "(Se repite, luego sube la intensidad)", "(Aquí luego se repite el Coro y el Interludio)", "(Interludio corto antes de subir)", "(Esta progresión circular se repite…)", "(Y va al coro)". También se sacaron números de página, "PLANTILLA"/"LETRA CON ACORDES" y los renglones en blanco de la extracción del PDF.

**Para revisar a mano en la app:** las 3 marcadas "REVISAR" en el documento (Apasionado, Al estar ante ti, Al Estar Aquí); artistas "Sin especificar" (Al estar ante ti, Espíritu santo, En memoria de ti, Salmos 108, Si tú presencia…, Hay una unción, Hasta que tu gloria, Mi refugio, Yo navegaré, Yo me rindo a Él); duraciones (todas 4:00); "Desde mi interior" local no se tocó (el documento dice tono Am, la cargada está en D).

**Bug encontrado al verificar, arreglado (frontend `lib/chords.ts`):** las canciones en **Eb, Ab o Bb** mostraban los acordes con sostenidos (D#, G#, A#) aun sin transponer: `transposeKey` siempre devolvía el nombre con sostenido ("Eb" → "D#") y la hoja decide sostenidos/bemoles por ese nombre. Ahora conserva los nombres de `KEYS` (Eb, Ab, Bb; Ebm, Bbm). Afectaba a El nombre, Lo harás otra vez y Poderoso Dios. Test nuevo; 92 tests en el frontend.

**Verificado en local:** migración + import → 21 bajas, 59 nuevas + "Santo Espíritu" tras el arreglo, "A quién iré" completada → **61 activas**; segunda corrida: 0 nuevas (no duplica). En el navegador: Escuchar lista 61; el filtro de temas trae los nuevos (filtro "Guerra Espiritual" → Dios es más grande); Apasionado en Letra + acordes bien alineada; transponer +1 (F → F#) funciona; El nombre en Solo acordes con Eb/Ab; Cuando levanto mis manos con sus acordes arriba y la letra aparte.

**Producción:** lo corre Pablo, en una terminal nueva con las variables de Neon (ver el mensaje del ticket), después de que el deploy aplique la migración.

---

## 2026-09-26 — Videos de YouTube embebidos desde el reproductor (frontend)

**Pedido de Pablo:** ticket de "pista relacionada de tipo YouTube" (reproducir un video embebido dentro de la app con el iframe oficial, sin extraer ni alojar audio). Al cargar un link de YouTube en "Links relacionados" vio que no aparecía en el reproductor.

**Decisión de modelo (aprobada por Pablo): usar los `SongLink` existentes, no extender `AudioTrack`.** Se había planteado agregar un discriminador `source: "upload" | "youtube"` a `AudioTrack` (recomendado frente a una entidad separada: la lista, el orden, el nombre, el CRUD y los permisos son los mismos). Pero Pablo ya carga los videos como links: con el discriminador habría que cargar el mismo video dos veces (como link y como pista) y sumar migración y columnas. En cambio, **todo link cuya URL sea un video de YouTube se ofrece como pista reproducible**: cero cambios de backend, cero migración, y los links ya cargados funcionan sin volver a cargarlos. Permisos: los mismos de los links (agregar exige `cancion:write`).

**Cambio (solo frontend):**
- `lib/youtube.ts`: `parseYoutubeVideoId` normaliza `youtube.com/watch?v=` (con `&t=`, `&list=`, `m.`/`music.`), `youtu.be/…?si=`, `embed/`, `shorts/`, `live/` y el ID solo; valida 11 caracteres **`A-Za-z0-9-_`** (el ticket decía "alfanuméricos", pero muchos IDs reales tienen `-` o `_`); `null` para links rotos o de otros dominios (incluido `evil.com/youtube.com/…`). 21 tests.
- `YoutubeEmbed`: modal con el iframe oficial `https://www.youtube.com/embed/ID?enablejsapi=1`, sus propios controles; al abrir pausa el reproductor de la app; si el reproductor vuelve a sonar (Espacio), le pide al video `pauseVideo` por la API oficial del iframe (postMessage). Escape o click afuera lo cierra (y el video se corta).
- MiniPlayer: carga los links de la canción; los de YouTube aparecen en "Pistas relacionadas" y en el desplegable "Audio" de la pantalla completa con el ícono de YouTube; elegirlos abre el embed.
- Links relacionados: ícono de YouTube en los links de video; un link que parece de YouTube pero no lleva a un video → "No reconocemos ese link de YouTube — pegá el link del video (youtube.com/watch?v=… o youtu.be/…)." y no se guarda.

**Verificado en el navegador:** "Desde mi interior" con el link que cargó Pablo → aparece en el panel con el ícono; al tocarlo se abre embebido en la app (la página sigue en /escuchar), el iframe carga el video real y el video suena; el audio principal se pausó al abrirlo; Espacio con el video abierto → el audio principal suena y el video queda pausado (verificado en el `<video>` del iframe); Escape cierra. Link roto → mensaje y 0 pedidos POST. Músico (sin `cancion:write`): ve los links pero no el formulario para agregar. 91 tests en el frontend.

**Sin tocar:** `Song.audioKey`, `AudioTrack`, backend. La idea de extender `AudioTrack` con un discriminador queda descartada mientras los videos se carguen como links.

---

## 2026-09-26 — Columna "Secuencia" y filtro con/sin secuencia en Escuchar (backend + frontend)

**Pedido de Pablo:** ver rápido qué canciones tienen secuencia (multitracks = pistas relacionadas / `AudioTrack`): columna "Secuencia" con un check amarillo si tiene y "-" blanco si no, y filtros por con / sin secuencia.

**Backend:** `GET /canciones` y `GET /canciones/:id` devuelven `trackCount` (cantidad de pistas, con `loadRelationCountAndMap`: cuenta sin traer las pistas). `findById` pasó a query builder para poder contarlas; los tests del servicio simulan esa cadena. 80 tests.

**Frontend:**
- `Song.trackCount` (`mapSong`: backend viejo sin el campo → 0).
- Escuchar: columna **Secuencia** (check `text-primary` / "-") y filtro "Con y sin secuencia · Con secuencia · Sin secuencia".
- Al agregar o borrar una pista desde el modal de pistas, la columna se actualiza sin recargar.
- Tabla: el encabezado quedaba desalineado con las filas (cada fila calculaba su propio ancho para las columnas `auto`) → anchos fijos; la columna **Temas** se muestra desde 2xl (1536px) para que las acciones siempre entren. Verificado a 1700, 1300, 1100 y 900px sin scroll horizontal.

**Verificado en el navegador:** 2 checks (Desde mi interior, Prueba Multitrack) y 21 "-"; "Con secuencia" → esas 2; "Sin secuencia" → 21; todas → 23. 70 tests en el frontend.

---

## 2026-09-26 — Tipo de canción: Alabanza / Adoración (backend + frontend)

**Pedido de Pablo:** una clase más en canciones, `TipoCancion`: "Alabanza" (rápidas) y "Adoración" (lentas), **obligatoria** en cada canción y para filtrar. Decisión de Pablo: las canciones existentes quedan todas como **Alabanza** y se corrigen a mano.

**Backend:**
- Entidad `TipoCancion` (tabla `tipos_cancion`: `id`, `nombre` único). Tabla y no lista fija en el código porque "por ahora" son dos: sumar un tipo es cargar una fila. Sin ABM desde la app (se cargan por migración, como los temas).
- Migración `AddTipoCancion`: crea la tabla con Alabanza y Adoración, agrega `songs.tipo_id`, pone todas las canciones existentes en Alabanza y recién ahí la deja `NOT NULL` con clave foránea.
- `Song.tipo` (relación, se devuelve siempre) + `tipoId`; el DTO de alta exige `tipoId` (UUID); en edición es opcional. Un tipo inexistente → 400 (en vez de un error de la base).
- `GET /tipos-cancion` (lectura, invitados incluidos) para el formulario y el filtro.
- `update()` ahora recarga la canción al final (como `create()`) para devolver el tipo con su nombre.
- Seed demo: canciones como Alabanza.
- Tests: DTO (sin tipo → rechazada; id inválido → rechazado; en edición opcional) y servicio (cambiar tipo, tipo inexistente → 400 sin guardar, sin `tipoId` no se toca). 80 tests.

**Frontend:**
- `Song.tipoId` / `Song.tipo` (nombre); `mapSong` tolera un backend sin el campo.
- Formulario de canción: selector "Tipo" obligatorio (en el alta arranca sin elegir; Guardar se habilita recién con tipo).
- Escuchar: filtro "Todos los tipos · Adoración · Alabanza" (la lista viene del backend, aparece aunque ninguna canción tenga ese tipo) y etiqueta del tipo al lado del artista.
- Reproductor a pantalla completa: el tipo junto a los temas.
- El filtrado es en el cliente (como el de temas: la lista ya viene entera); no se agregó `?tipo=` al backend.
- Para no confundir el **tipo** "Adoración" con el **tema** "Adoración", el tipo usa botones grandes y una etiqueta en mayúsculas distinta de los chips de temas.

**Verificado en el navegador:** alta sin tipo → Guardar deshabilitado, con tipo → habilitado; editar "Mi Refugio" a Adoración (PATCH 200 con `tipo.nombre`), filtro Adoración → solo Mi Refugio, Alabanza → 22; después se volvió a dejar en Alabanza (base local: 23 activas en Alabanza). 69 tests en el frontend.

**Deploy:** correr la migración (en Render va en el Build Command) **antes o junto** con el frontend: el formulario nuevo exige un tipo y el backend viejo lo rechazaría como campo desconocido.

---

## 2026-09-26 — Mi perfil: vuelve la subida de foto de perfil, hasta 5MB (frontend)

**Pedido de Pablo:** poder subir foto de perfil desde "Mi perfil", con un máximo de 5MB (se había sacado del formulario el 2026-09-25 hasta implementarla).

**Cambio:** se recuperó la subida que ya existía (revert del commit que la había sacado: URL firmada a la carpeta `avatares`, barra de progreso, `PATCH /auth/me` con `avatarKey`; el backend ya la aceptaba y valida jpg/png/webp del lado del servidor). Ajustes: tope **5MB** (`MAX_AVATAR_BYTES`, con el mismo `validateImageFile` parametrizado de la portada) en vez de los 8MB de la letra; el selector solo ofrece jpg/png/webp; vista previa de la foto elegida antes de guardar; texto de ayuda "jpg, png o webp — hasta 5MB".

**Verificado en el navegador:** `.txt` → "Formato no soportado — subí una imagen jpg, png o webp."; PNG de 6MB → "La imagen supera el límite de 5MB."; imagen válida → vista previa, PATCH 200 con `avatarKey: avatares/…` y la foto se ve en el modal y en el Sidebar. Después se volvió a dejar a Martín sin foto en la base local.

---

## 2026-09-26 — Reproductor a pantalla completa: animación, diseño ancho y selector de audios (frontend)

**Pedido de Pablo:** que la pantalla completa del reproductor suba con una animación, sea más ancha, muestre las características del tema y tenga un desplegable para alternar entre sus audios.

**Cambio (`MiniPlayer.tsx`):**
- Animación: sube desde abajo al abrir (`tw-animate-css`, 300ms) y baja al cerrar (250ms; se desmonta recién al terminar). Aplica a la flecha y a Escape.
- En compu (≥768px) dos columnas: portada grande a la izquierda; título, datos y controles a la derecha. En celular sigue en una columna.
- Características: tarjetas con Tono, Compás, BPM y Duración, y los temas (tags).
- Desplegable "Audio": el original y las pistas relacionadas (las mismas que ya mostraba el panel de la barra); elegir una cambia el audio que suena. Solo aparece si el tema tiene más de un audio.

**Verificado en el navegador** (1400×900 y 400×860, "Desde mi interior"): a los 80ms el panel está a mitad de camino y termina en y=0; al cerrar sigue montado bajando y a los 500ms se desmonta; el desplegable lista "Original — Desde mi interior" y la pista "a", y alterna entre ambos. `tsc` y lint limpios.

---

## 2026-09-26 — Portada de canción (cover art) — backend + frontend

**Pedido de Pablo:** subir una portada (imagen) por canción y mostrarla en lugar del placeholder genérico en todos los listados. Decisiones ya tomadas: campo `coverKey`, tope 5MB, jpg/png/webp sin HEIC, subida por URL firmada, campo dentro del `UploadModal` existente.

**Investigación:** el backend **no tenía** nada de portada real: `Song.cover` es un `varchar NOT NULL` con un **gradiente CSS** que el frontend genera al dar de alta — es el placeholder, y se mantiene como fallback. Foto de letra confirmada sin cambios: 8MB, jpg/png/webp (`image-validation.ts`).

**Backend:**
- Migración `AddSongCoverKey` (`cover_key varchar NULL`); `Song.coverKey`; `coverKey` opcional en el DTO (`null` la quita); `update()` la asigna.
- Storage: carpeta nueva **`portadas`** con whitelist **server-side** jpg/png/webp (no se repitió la deuda de `letras`, que sigue sin whitelist en el backend).
- Tests: `portadas` acepta jpg/png/webp y rechaza HEIC y audio; `update` guarda, quita (null) y no toca la portada si no viene. 73 tests.

**Frontend:**
- **Decisión: `validateImageFile` parametrizado** (`validateImageFile(file, maxBytes = MAX_IMAGE_BYTES)` + `MAX_COVER_BYTES = 5MB`), no un archivo duplicado. Razón: la regla (qué es una imagen válida) es la misma y solo cambia un número; duplicarla haría que el día que se sume un formato haya que acordarse de tocar dos lugares. Distinto de audio vs. imagen, donde las reglas sí son distintas. La llamada de Letras no cambió (usa el default de 8MB); el mensaje de tamaño sale del tope ("…límite de 5MB").
- **`Cover` compartido** (ya existía, solo pintaba el gradiente): ahora resuelve la URL firmada de `coverKey` con cache por key (mismo criterio que `Avatar`) y cae al gradiente si no hay portada o la imagen no carga. Así se actualizan sin tocarlos: MiniPlayer (barra y pantalla completa), Inicio (canción del mes y lista), Escuchar, Letras, y Setlists (detalle y alta — sin tocar archivos de Setlists).
- Lugares que dibujaban el gradiente a mano y pasan a `Cover`: Estadísticas (top 10), Inicio (más tocadas), Acordes (buscador) y **Favoritos** (una línea, aprobado por Pablo: que la portada aparezca igual en todos lados; no toca lógica de Favoritos).
- `UploadModal`: campo "Portada" con vista previa local, cambiar y quitar; se sube por URL firmada al guardar (igual que el audio) y el error se muestra en el campo.
- Tests: `mapSong` con `coverKey` (incluido backend viejo sin el campo → null); `validateImageFile` con los dos topes y formatos. 68 tests.

**Verificado en el navegador real (MinIO local):** `.txt` → "Formato no soportado — subí una imagen jpg, png o webp."; PNG de 6MB → "La imagen supera el límite de 5MB."; portada real subida (PATCH 200, `coverKey: portadas/…`) y vista en Escuchar, MiniPlayer, pantalla completa, Inicio, Letras, Acordes, Favoritos y Estadísticas; las canciones sin portada siguen con el gradiente; "Quitar portada" → `coverKey: null` y vuelve el gradiente. Las dos canciones de prueba quedaron sin portada (como estaban); los 2 archivos de prueba quedaron en MinIO local sin referencia.

**Encontrado de paso (no tocado):**
- `SongsService.update()` **no guarda `compas`**: editar el compás de una canción se ignora en silencio.
- El comentario de `image-validation.ts` dice que es "espejo del whitelist real" de `letras`, pero el backend no valida `letras` (deuda ya documentada en `storage.service.ts`).
- Límite de tamaño solo del lado del cliente (igual que audio/letra): la URL firmada con PUT no restringe tamaño.

**Deploy:** requiere correr la migración (en Render va en el Build Command).

---

## 2026-09-26 — Fix: atajos de acordes en tonos menores (frontend)

**Reporte de Pablo:** "Desde mi interior" está en Dm y la barra "Acordes en Dm" mostraba los de D mayor (D Em Gbm G A Bm Dbdim).

**Causa:** `diatonicChords` le sacaba la "m" al tono y siempre armaba la escala mayor (con bemoles, porque Dm usa bemoles → "Gbm", "Dbdim").

**Arreglo (`lib/chords.ts`):** en tono menor usa la escala menor natural: Dm → Dm Edim F Gm Am Bb C; Em → Em F#dim G Am Bm C D; Bm → Bm C#dim D Em F#m G A. Mayores sin cambios. 2 tests nuevos (64 en total).

**A revisar (datos, no código):** los acordes cargados en "Desde mi interior" (D, A, Em, Bm, A/C#) son de **D mayor**; si la canción es en D, conviene corregir el tono en su ficha (ahora con Dm los atajos van a mostrar los de Dm, y "A/C#" se ve "A/Db").

---

## 2026-09-26 — Letra + acordes: líneas sin letra como compases (frontend)

**Pedido de Pablo:** en "Letra + acordes", un acorde que está solo en una línea (ej. la intro "[A]") se muestra como "| A |"; si está en la letra, queda como está.

**Cambio (`ChordSheet.tsx`):** `isChordOnlyLine` — una línea con acordes y sin letra (solo "-", ":]" o espacios fuera de los acordes; las notas "(…)" no cuentan como letra) se dibuja con el mismo render de compases de "Solo acordes". No se le aplican las uniones de "Solo acordes" (repeticiones, líneas cortas): en "Letra + acordes" cada línea queda en su lugar.

**Verificado en el navegador** ("Desde mi interior"): intro → "| D | A | Em | Bm - A/Db |" ×2 y "| A |"; el verso con letra sin cambios. 62 tests en verde.

**Visto de paso (sin tocar):** "Desde mi interior" tiene tono **Dm** en la base, pero los acordes están escritos en D; como Dm usa bemoles, "A/C#" se muestra "A/Db". O el tono de la canción es D (y hay que corregirlo en la ficha), o la regla de sostenidos/bemoles para tonos menores debería mantener la sensible (C# en Dm).

---

## 2026-09-26 — Fix: editor de acordes desalineado al final (frontend)

**Reporte de Pablo:** en el editor de acordes, abajo de todo "se buguea, no me deja borrar la última línea" ("[VERSO]" se veía en un lugar distinto de donde estaba).

**Causa:** el editor es un `textarea` transparente encima de una capa (`<pre>`) que dibuja los colores. Al final del scroll las dos capas no coincidían: (1) un salto de línea al final del texto el `<pre>` no lo dibuja y el `textarea` sí → la capa de colores era más corta; (2) el `textarea` (elemento en línea) medía 7px menos que su contenedor → la capa de colores podía scrollear distinto. Lo que se veía no era donde estaba el cursor.

**Arreglo (`ChordProEditor.tsx`):** espacio al final del `<pre>` cuando el texto termina en salto de línea; `textarea` como `block`; `scrollbar-gutter: stable` en las dos capas para que la barra de scroll no cambie el ancho de una sola (con barras de Windows visibles, cortaría las líneas largas en otro lugar).

**Verificado en el navegador** (40 líneas largas + "[VERSO]" al final, sin guardar nada): antes, abajo de todo, scroll 4632 vs 4596 y alto 5050 vs 5021; después ancho, alto, alto visible y scroll idénticos en las dos capas.

---

## 2026-09-25 — Solo acordes: repeticiones entre líneas seguidas (frontend)

**Pedido de Pablo:** en "Solo acordes", si varias líneas seguidas repiten los mismos compases (ej. el verso de "A quién iré": "| D | Bm |" / "| G | D - A |" tres veces), mostrarlas una sola vez con el signo de repetición: "| D | Bm | G | D - A |x3]". "Letra + acordes" no cambia.

**Cambio:** `mergeRepeatedChartLines` en `lib/chords.ts`: dentro de un tramo de líneas de acordes "simples" seguidas (una sección, una línea vacía o una línea con ":]", marcas o notas "(…)" cortan el tramo), toma desde cada línea el tramo más largo cuyos compases sean un mismo grupo repetido y lo junta en una línea; esa línea la comprime la lógica que ya existía ("|:]" para 2, "|xN]" para más). Siempre en líneas enteras: si la última vuelta es distinta, se junta lo que se repite y el resto queda como está. De paso, `chartBars` e `isSimpleChartLine` se movieron de `ChordSheet` a `lib/chords.ts` (mismo criterio, ahora compartido y testeado).

**Tests:** 6 nuevos (55 en total): el verso completo de "A quién iré" → una línea con 3 vueltas; dos líneas iguales; última vuelta distinta; líneas distintas; sección/línea vacía cortan; ":]", marcas y notas se respetan.

**Verificado en el navegador:** "A quién iré" en la base local (verso de 4 líneas) → "| D | Bm | G | D - A |:]"; intro y coro sin cambios.

**Ampliación (pedido de Pablo):** dos líneas seguidas de 2 compases cada una van en un mismo renglón: "| Em | % |" + "| G | A |" → "| Em | % | G | A |" (`joinShortChartLines`, se aplica después de juntar repeticiones). Solo líneas "simples" y que no sean una repetición; se juntan de a dos (cuatro líneas cortas → dos renglones); una de 2 compases junto a una de 3 no se junta. 5 tests más (60 en total). No verificado en el navegador con datos reales: en la base local el coro de "A quién iré" tiene notas "(letra...)", que a propósito no se juntan.

**Segunda ampliación:** también las líneas de **1 compás** (lo que está entre "|" es un compás, aunque sea "Bm - A"): "| Bm - A |" + "| G - A/C# |" → "| Bm - A | G - A/C# |". Regla final: líneas cortas (1 o 2 compases) seguidas se suman en un renglón mientras no pase de 4 compases. 62 tests.

**A tener en cuenta:** la comparación es exacta. En la versión de 6 líneas del verso, la última ("…eterni[D]dad? sino [A]Tú, Jesús.") no tiene el "-" entre D y A, así que da "| G | D | A |" (tres compases) y no se considera igual; hay que escribir "sino - [A]Tú" para que salga x3.

---

## 2026-09-25 — Reproductor a pantalla completa en celular (frontend)

**Pedido de Pablo:** en celular, tocar el tema en el reproductor de abajo abre una vista a pantalla completa estilo Spotify (portada y nombre grandes) con canción siguiente y "atrás": un toque vuelve al principio del tema y dos toques seguidos van a la canción anterior.

**Cambio (`MiniPlayer.tsx`, solo frontend):**
- En celular (<640px) tocar la portada o el nombre abre la vista: portada grande, título, artista, favorito, barra de progreso con tiempos, atrás / play-pausa / siguiente y botón para cerrar. En compu tocar el nombre sigue como antes (reanuda).
- La vista va en un portal a `body`: el `backdrop-blur` de la barra hace que un `fixed` de adentro quede encerrado en ella.
- **Siguiente/anterior:** no existe una cola de reproducción, así que recorren el repertorio en el orden de la lista (el de Escuchar), salteando canciones sin audio; circular (después de la última vuelve a la primera).
- **Atrás:** un toque → `currentTime = 0`; otro toque dentro de 1,5 s → canción anterior.
- De paso: con el audio principal sonando, el subtítulo repetía el nombre del tema ("A quién iré · Marcos Witt"); ahora muestra solo el artista (barra y vista completa).

**Verificado con navegador real (400×860, táctil):** en la base local solo 1 canción tiene audio, así que la prueba simuló en el navegador (sin tocar la base) que todas tenían audio y sirvió un audio mudo de 60 s. Resultado: abre a pantalla completa ocupando toda la pantalla; un toque en atrás a los 5,6 s → vuelve a 0,3 s en el mismo tema; siguiente → "Desde mi interior"; doble toque atrás → vuelve a "A quién iré"; cerrar funciona; en 1300px no se abre. `tsc` y lint limpios.

**Ampliación (2026-09-26, pedido de Pablo):** la pantalla completa también se abre en compu al tocar la portada o el nombre del tema (antes, en compu, tocar el nombre reanudaba). Contenido centrado con ancho acotado y portada de hasta 420px (o 55% del alto); **Escape** la cierra. Verificado en 1400×900: abre ocupando toda la pantalla, "siguiente" funciona, Escape cierra; celular sin cambios.

**Sin verificar:** en un celular real con audio real de R2 (reproducción en segundo plano / pantalla bloqueada no se tocó).

---

## 2026-09-25 — Tests unitarios con Vitest en el frontend + tests en el CI (frontend)

**Pedido de Pablo:** testear la lógica aislada y crítica del frontend — transposición de acordes, cálculos de Estadísticas y mapeo de datos de los servicios —, sin tests de componentes React ni end-to-end, y sin repetir lo que ya cubren los tests del backend (permisos). Trabajo en `develop`; `main` solo por PR.

**Qué se testea (49 tests, 5 archivos `*.spec.ts`, co-ubicados):**
- **`lib/chords.ts`**: `transposeChord` (subir/bajar, bemoles en tonalidades con bemoles, entrada con `#` o `b`, calidad del acorde intacta, acordes con bajo `G/B`, vuelta de la octava, ida y vuelta, valores inválidos sin tocar); `transposeKey`, `semitonesBetween`; `diatonicChords` (D → D Em F#m G A Bm C#dim; F → F Gm Am Bb C Dm Edim); `parseChordPro` transpone acordes pero **no** las marcas ("Baja Tono" empieza con B, "x3", "%"), no trata "[CORO]" como acorde y no se cae con corchetes mal cerrados o texto vacío.
- **Estadísticas**: más tocadas por mes (orden, tope 8, meses sin datos = 0), comparativa anual (suma por año, orden por el último año, canción solo con 2025 aparece con 2026 = 0), distribución por tema (una canción con varios temas suma a cada uno), evolución mensual y top 10 histórico.
- **Mapeo**: `mapSong` (tags `{id, valor}` → nombres, `playStats` → `playsByMonth`, sin stats → `{}`, `audioKey`, `addedAt`, compás por defecto 4/4), `mapSetlist` (ítems ordenados por posición sin mutar el original, nota solo si tiene texto, líder/equipo, defaults), `mapAnnotation` (autor → `authorId`, `songId` del parámetro).

**Cambio de código (sin cambio de comportamiento):** los cálculos de Estadísticas vivían dentro de `useMemo` en `EstadisticasPage`; se extrajeron **tal cual** a funciones puras en `features/estadisticas/lib/stats.ts` y la página las llama. `mapSong`/`mapSetlist`/`mapAnnotation` y sus tipos crudos pasaron a `export`.

**Verificación en el navegador:** con reproducciones de prueba cargadas en la base local se sacó una "foto" del DOM (Playwright) de Estadísticas (mes, agosto, año), Canciones, lista y detalle de Setlists y Anotaciones **antes y después** del cambio → idénticas (única diferencia: el atributo `data-tsd-source` de desarrollo, que lleva números de línea del fuente). Los números de la verificación anterior de Estadísticas no estaban en este changelog, así que los datos de los tests son los mismos que se cargaron para esta verificación. Las reproducciones de prueba se borraron después (la tabla estaba vacía).

**Chequeo de que los tests protegen de verdad:** bug metido a propósito en `lib/chords.ts` (un semitono de más) → fallan los tests de transposición; también en la distribución por tema (solo el primer tema) y en `mapSetlist` (sin ordenar) → fallan los suyos. Todo restaurado, 49 en verde.

**Infraestructura:** `vitest.config.ts` propio (alias `@`, `src/**/*.spec.ts`, entorno node) — no carga `vite.config.ts` porque trae los plugins de Lovable/TanStack/Nitro y el guard de `VITE_API_URL`. Script `npm test`. tsc, lint (0 errores) y build pasan; los specs **no** llegan a `.output` (Vite solo empaqueta lo que se importa; verificado).

**CI (frontend):** paso `Tests (vitest)` entre lint y build, y el CI ahora corre también en cada **push a `develop`**. El nombre del job (`tsc + lint + build`) no se cambió, por la protección de `main`.

**Encontrado de paso (no se tocó, pendiente):**
- **"Comparativa 2025 vs 2026" no dibuja barras** aunque haya datos de los dos años — igual antes y después del cambio. Causa probable: los `<Bar>` de Recharts van dentro de un Fragment en el condicional, y Recharts no los reconoce ahí.
- En Estadísticas, los meses (`MONTHS`), los años (`2025`, `2026`) y el mes inicial (`2026-09`) están fijos en el código; en 2027 hay que tocarlos.
- `bun.lock` no se actualizó (bun no está instalado acá); el CI y Vercel usan `package-lock.json`.
- El contenedor Postgres local de Docker apareció **recreado con las variables de Neon** (usuario `neondb_owner`, puerto 5432, que choca con un Postgres nativo de Windows) — probablemente por correr `docker compose`/`npm run dev` en una terminal donde habían quedado exportadas las variables de `admin:create`. Se recreó desde una terminal limpia (puerto 5435, usuario `cielos`, datos intactos). Recomendación: usar una terminal nueva después de correr comandos contra producción.

---

## 2026-09-25 — Tests unitarios con Vitest en el backend + tests en el CI

**Pedido de Pablo:** empezar a testear la lógica aislada y crítica del backend (no end-to-end todavía): permisos efectivos (incluido "propia vs. de todos" de anotaciones), lógica de cálculo sin base de datos y DTOs con reglas de negocio no triviales; sumar los tests al CI. Flujo nuevo: `main` protegida por status checks → se trabaja en `develop` y se entra a `main` por PR.

**Investigación:** Vitest ya estaba instalado y `npm run test` apuntaba a `vitest.unit.config.ts`, que **no existía** (el comando fallaba) y no había ningún test. Se confirmó con una prueba descartable que Vitest compila los decoradores de Nest/class-validator/class-transformer sin configuración extra. En el backend casi no hay cálculo de estadísticas: las agregaciones las hace el frontend; lo único es el conteo de reproducciones por mes.

**Criterio:** tests unitarios **con las dependencias simuladas a mano**, sin levantar Nest ni la base, co-ubicados junto al archivo que testean (`*.spec.ts`), como pide el doc de arquitectura. No se tocó lógica de negocio.

**Qué se testea (69 tests, 11 archivos):**
- **`PermissionsGuard`** (control de acceso de toda la API): sin permiso requerido pasa; `@Public` pasa sin usuario; varios permisos = alcanza uno (OR); sin ninguno 403 con el permiso faltante; invitado en endpoint "solo con sesión" 403 y con `@AllowGuests` pasa; invitado lee pero no escribe.
- **Anotaciones "propia vs. de todos"** (`AnnotationsService` + metadata del controlador): el autor edita/borra la suya sin ser moderador; otro sin `anotacion:update` → 403; moderador edita ajenas; **borrar ajenas exige `anotacion:delete`** (con solo `update` no alcanza); el autor al crear es siempre el de la sesión; 404; y cada endpoint pide "de todos **o** propia" (fija la regla).
- **`AuthorizationService`**: invitado solo con permisos de lectura aunque el rol tenga más; rol Invitado borrado → acceso deshabilitado; `hasAny` (OR); catálogo de 28 permisos sin repetidos.
- **`JwtStrategy.validate`**: los permisos salen **de la base, no del token** (el bug de la revisión de permisos, fijado); usuario dado de baja → 401; invitado con/sin rol.
- **`RolesService`**: el rol Invitado no se asigna ni se renombra; los demás sí.
- **`SongsService.registerPlay`**: suma en el mes existente, crea con 1 en mes nuevo, **mes en UTC** (30/9 23:30 en Argentina cuenta para octubre, mismo criterio que Inicio), 404 sin tocar estadísticas.
- **`StorageService.getUploadUrl`**: tipos de audio/imagen permitidos, key con la carpeta, URL firmada (con el SDK real: firmar es un cálculo local), keys únicas.
- **DTOs** (validados como la API real: `plainToInstance` + `whitelist`/`forbidNonWhitelisted`, helper `src/common/testing/validate-dto.ts`): permisos de un rol (solo del catálogo, sin repetidos, vacío permitido); setlist (sin canciones, canciones anidadas inválidas, tipo de evento, ids de equipo, campos desconocidos); paginación (texto→número, defaults, tope 100, página 0).
- **`validateEnv`**: `DB_SSL` `false` por defecto y `"true"`→`true`; defaults; no arranca sin `JWT_SECRET`/`FRONTEND_URL` ni con un `NODE_ENV` inventado.

**Chequeo de que los tests protegen de verdad:** se metieron a propósito 3 bugs reales (invitado sin filtro de solo lectura; borrar anotaciones ajenas con `update`; permisos leídos del token) → cada uno hizo fallar sus tests; el código se restauró.

**Infraestructura:** `vitest.unit.config.ts` (`src/**/*.spec.ts`, entorno node); el build excluye los `*.spec.ts` (`--ignore`) → 0 tests en `dist`; el watch de desarrollo pasó a un script `build:watch` propio (con el patrón entre comillas, portable a Mac/Linux) que usa `start:dev` — `npm run dev` funciona igual (verificado).

**CI:** paso `Tests (vitest)` entre lint y build; y el CI ahora corre también en cada **push a `develop`** (además de push a `main` y PRs a `main`). El nombre del job (`tsc + lint + build`) **no se cambió a propósito**: la protección de `main` exige ese check por nombre.

**Fuera de alcance (fase futura):** tests end-to-end contra una base real (`test:e2e` sigue apuntando a un `vitest.e2e.config.ts` que no existe); tests del frontend (donde viven las estadísticas y el parser de acordes).

---

## 2026-09-25 — Frontend listo para producción en Vercel (frontend)

**Objetivo:** desplegar el frontend (TanStack Start con SSR) en Vercel desde `main`, apuntando al backend de producción `https://cielosabiertosministerioalabanzasbackend.onrender.com`.

**Investigación:**
- **Variable del backend: `VITE_API_URL`** (la que ya existía), leída solo en `src/lib/api-client.ts`; `storage-client.ts` pasa por el mismo cliente. Valor en Vercel: `https://cielosabiertosministerioalabanzasbackend.onrender.com/api` (con `/api`, sin barra final). Es `VITE_*`: queda fija en el bundle al compilar → tiene que estar antes del build y cambiarla requiere redeploy.
- **SSR en Vercel sin `vercel.json` ni adapter:** `@lovable.dev/vite-tanstack-config` fuera de Lovable solo pasa `defaultPreset: "cloudflare-module"` a Nitro, y la documentación de Nitro establece que los proveedores auto-detectados (Vercel) tienen prioridad sobre `defaultPreset`. Verificado con un build `VERCEL=1` en una copia limpia: Nitro generó `.vercel/output` (Build Output API v3) con el SSR como función serverless `__server.func` y `/assets` con caché inmutable; la URL de Render quedó en el bundle del navegador.
- **Nada más apunta a localhost**: sin WebSockets/EventSource ni otras URLs; el único riesgo era el fallback silencioso a `http://localhost:3000/api` si falta la variable.
- **R2:** el frontend no necesita saber nada de R2 (las URLs firmadas las da el backend), pero el bucket necesita una **política CORS** para el `PUT` desde el navegador.
- **Dos lockfiles** (`bun.lock` de Lovable y `package-lock.json`): con `bun.lock` presente Vercel instalaría con Bun → Install Command `npm ci`, igual que el CI.

**Cambios:**
- `vite.config.ts`: si `VERCEL` está definida y falta `VITE_API_URL`, **el build falla** con un mensaje claro (en vez de publicar una app que llama a localhost). No afecta el desarrollo local ni los builds de Lovable.
- **Mes fijo en Inicio arreglado:** "Canción del mes" y "Más tocadas este mes" usaban `"2026-09"` fijo; ahora `currentMonthKey()` (`src/lib/month.ts`), en UTC igual que el backend al registrar reproducciones.

**Hallazgo, no arreglado (fuera del alcance pedido):** **Estadísticas** tiene el mismo problema — la lista de meses está fija de `2026-01` a `2026-09` con `2026-09` por defecto; desde octubre no se puede elegir el mes actual. Se arregla reusando `currentMonthKey()`.

**Configuración del proyecto en Vercel:** Framework Preset "Other" (o "TanStack Start" si aparece), Build Command `npm run build`, Output Directory vacío (Vercel toma `.vercel/output`), Install Command `npm ci`, Root Directory vacío, Production Branch `main`, variable `VITE_API_URL` (Production y Preview).

**Después del primer deploy (pendiente de Pablo, en este orden):**
1. **`FRONTEND_URL` en Render** = dominio de producción exacto de Vercel (`https://….vercel.app`, sin barra final). Sin esto el login falla por CORS. Los deploys de *preview* (otras URLs) no van a poder loguearse: el backend acepta un solo origen.
2. **CORS del bucket de R2** (Cloudflare → R2 → bucket → Settings → CORS Policy): `AllowedOrigins` = dominio de Vercel (+ `http://localhost:8080`), `AllowedMethods` GET/PUT/HEAD, `AllowedHeaders` Content-Type, `ExposeHeaders` ETag, `MaxAgeSeconds` 3600.
3. **Prueba de punta a punta:** login con el Admin (Network: `POST …onrender.com/api/auth/login` 201, `GET /auth/me` 200); F5 mantiene la sesión; subir una canción con audio (subida firmada a R2 + reproducción); "Entrar como invitado". La primera vez puede tardar 30–60 s (backend gratis despertando).

**Verificado:** build con `VERCEL=1` y sin `VITE_API_URL` → falla con el mensaje; con la variable → `.vercel/output` generado; sin `VERCEL` → build normal (`.output`), como siempre. Inicio en el navegador (backend y frontend locales levantados solo para la prueba y apagados al terminar): "Canción del mes" = Desde mi interior, 8 tarjetas en "Más tocadas este mes". `tsc`, lint y build limpios. **Sin verificar:** el deploy real en Vercel y la conexión contra Render/R2 (los hace Pablo).

---

## 2026-09-25 — Backend listo para producción: Render + Neon + Cloudflare R2

**Objetivo:** poder desplegar el backend en Render (plan gratis), con Postgres en Neon (AWS us-east-2, Ohio) y storage en Cloudflare R2, **sin cambiar el desarrollo local** (Docker + `npm run dev` siguen igual).

**Decisiones de Pablo:** plan gratis de Render → migraciones en el Build Command (no hay Pre-Deploy en el plan gratis); primer Admin con un script que corre él desde su compu; producción arranca con la base vacía (las 22 canciones locales no se migran por ahora); `/api/docs` apagado en producción. Ya tomadas antes: región Ohio, deploy desde `main`, R2 sin tocar código de storage, `FRONTEND_URL` configurable.

**Investigación — lo que rompía el primer deploy:**
1. **Sin SSL hacia Postgres**: Neon lo exige y ni `app.module.ts` ni `data-source.ts` (migraciones) lo configuraban → nueva variable `DB_SSL` (default `false`: el Postgres de Docker no tiene SSL; `true` en Render).
2. **SWC está en devDependencies**: con `NODE_ENV=production` un `npm ci` común no las instala y el build falla (verificado sobre una copia limpia del repo) → el Build Command usa `npm ci --include=dev`.
3. **Base vacía sin ningún usuario**: las migraciones crean roles y temas pero no integrantes → nadie podría iniciar sesión → script `npm run admin:create`. **`seed:run` NUNCA se corre contra producción** (crea usuarios de demo con una contraseña conocida).

**Lo que ya estaba bien:** `GET /api/health` (público, hace ping a la base con Terminus) sirve como health check de Render; `PORT` se lee del entorno (lo pone Render); CORS ya se lee de `FRONTEND_URL`; no hay Dockerfile, y `docker-compose.yml`/`scripts/dev-up.cjs` solo se usan con `npm run dev`; Redis (`QUEUE_REDIS_*`) está declarado pero no se usa en ningún lado; el código de storage funciona igual con R2 (al arrancar intenta verificar/crear el bucket y, si el token de R2 no tiene permiso para eso, solo deja un aviso en el log, no frena el arranque).

**Cambios:** `DB_SSL` (validación, `configuration.ts`, `app.module.ts`, `data-source.ts`); Swagger solo si `NODE_ENV !== "production"`; `src/database/seeds/create-admin.ts` + script `admin:create` (muestra la base destino antes de actuar, no hace nada si ya hay un Admin activo, exige contraseña de ≥10 caracteres, nunca la imprime); `.env.example` con `DB_SSL=false` y un bloque de referencia de las variables de producción (solo nombres).

**Configuración del Web Service en Render:**
- Runtime **Node**, región **Ohio (US East)**, rama **main**, Root Directory vacío.
- **Build Command:** `npm ci --include=dev && npm run build && npm run migration:run` — si una migración falla, falla el build y no se publica la versión nueva.
- **Start Command:** `npm run start:prod`
- **Health Check Path:** `/api/health`
- Node: lo toma de `.nvmrc` (24.15.0) / `engines`.
- **Variables:** `NODE_ENV=production`, `DB_HOST` (host de Neon **sin `-pooler`**: conexión directa, la que Neon recomienda para migraciones), `DB_PORT=5432`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SSL=true`, `JWT_SECRET` (al azar, largo), `S3_ENDPOINT` (`https://<ACCOUNT_ID>.r2.cloudflarestorage.com`, sin el bucket), `S3_REGION=auto`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_FORCE_PATH_STYLE=true`, `FRONTEND_URL` (provisorio hasta tener la URL de Vercel). No se cargan `PORT` ni `QUEUE_REDIS_*`.

**Primer Admin en Neon (una sola vez, desde la compu de Pablo, después del primer deploy):** en una terminal con `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` de Neon y `DB_SSL=true`, más `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` → `npm run admin:create`. Las variables de la terminal tienen prioridad sobre el `.env` local.

**Pendiente para el ticket del frontend:** el navegador sube los audios **directo a R2** con URLs firmadas → el bucket de R2 necesita una **política CORS** que permita `PUT` y `GET` desde el dominio de Vercel (se configura en el panel de Cloudflare cuando exista ese dominio); y actualizar `FRONTEND_URL` en Render con esa URL.

**Seguridad:** en la conversación de este ticket se pegó la cadena de conexión de Neon con la contraseña → se recomendó resetearla en Neon antes de cargarla en Render. No se usó ni se guardó en ningún archivo.

**Verificado (local, simulando producción):** el desarrollo local sigue igual (`/api/health` 200, login, `/api/docs` visible en desarrollo). Sobre una **base vacía temporal**: build + `migration:run` → las **12 migraciones corrieron en orden desde cero** (primera vez que se prueban todas juntas sobre una base nueva, como va a pasar en Neon); `admin:create` crea el Admin, la segunda vez no hace nada, rechaza contraseñas cortas; servidor con `NODE_ENV=production` → health 200, `/api/docs` 404, login del Admin nuevo con 28 permisos, 0 canciones, 8 temas, roles Admin/Invitado/Líder/Músico, invitado OK; log termina en "Nest application successfully started". `DB_SSL=true` contra el Postgres local (sin SSL) → "does not support SSL connections" en la app y en las migraciones (prueba de que el flag llega a las dos conexiones). Base temporal borrada. `tsc`, oxlint y build limpios. **Sin verificar:** la conexión real a Neon y a R2 (depende de las credenciales, que carga Pablo en Render).

---

## 2026-09-25 — "Solo acordes": compases repetidos se abrevian con signo de repetición (frontend)

**Pedido de Pablo:** si en una misma línea se repiten los mismos acordes (ej. estrofa 1: `| F | C - G | F | C - G |`), mostrarlos una sola vez con `|:]` (2 veces), `|x3]` (3), `|x4]` (4).

**Implementación:** `compressRepeats` en `ChordSheet.tsx`, antes de armar la línea de compases: agrupa los acordes en compases (los unidos por `-` van en el mismo) y busca el período más corto que, repetido, forma la línea completa; si se repite 2 veces escribe `|:]`, si N ≥ 3 `|xN]`. **A propósito no se abrevia** una línea que ya tiene `:]`, marcas (`x3`, `Sube Tono`, …) o notas `(…)`: ahí se respeta lo que escribió el usuario. Solo afecta "Solo acordes"; "Letra + acordes" y el PDF no cambian (la letra de cada repetición es distinta).

**Verificado con navegador real** (canción temporal, borrada al terminar): la estrofa exacta de la captura → `| F | C - G |:]`; 3 veces → `| F | C - G |x3]`; `[D] [A]` ×4 → `| D | A |x4]`; sin repetición y con `:]` escrito → sin cambios; con nota → sin abreviar (`↱ suave` arriba de `| F | C | F | C |`). `tsc`, lint y build limpios.

---

## 2026-09-25 — Acceso de invitados sin cuenta (backend + frontend)

**Pedido de Pablo:** un rol "Invitados" que pueda ingresar sin usuario ni contraseña y solo vea canciones, letras, acordes e inicio — sin favoritos, sin setlists, sin crear nada (no tiene usuario).

**Diseño:**
- **Sesión sin usuario:** botón "Entrar como invitado" en el login → `POST /auth/invitado` (público) devuelve un token con `{ sub: "invitado", guest: true }`. No se crea nada en `users`.
- **Qué ve lo define el rol "Invitado"** (migración `1759600000000-AddGuestRole`, arranca con `cancion:read`), configurable desde Roles y Permisos — pero el backend **solo aplica sus permisos de lectura** (`:read`): aunque se le tilde "Eliminar" o "Crear", un invitado nunca escribe. Los permisos se leen en cada pedido (como para cualquier usuario, ver entrada de revisión de permisos).
- **Endpoints "solo con sesión"** (sin `@Permissions`): un invitado solo puede usar los marcados con el nuevo `@AllowGuests()` — `GET /auth/me` y `GET /storage/download-url` (para escuchar audio). Bloqueados: favoritos, mi perfil, cambiar contraseña y **`POST /storage/upload-url`**.
- **Apagar el acceso:** borrar el rol "Invitado" → el botón responde "El acceso de invitados no está habilitado" y las sesiones de invitado abiertas se cortan. El rol **no se puede renombrar** (se busca por nombre) **ni asignar a integrantes** (400), y no aparece en "Agregar miembro" / "Editar integrante". Su tarjeta en Roles y Permisos lo explica.
- Código: `common/authorization/guest.ts` (backend) y `core/auth/guest.ts` (frontend).

**Frontend:** Sidebar/rutas con `canOpenModule` (Favoritos requiere cuenta real, aunque el rol tenga `cancion:read`); sin corazones de favoritos (`FavButton` no se muestra); footer del Sidebar "Invitado" sin perfil y "Salir (iniciar sesión)"; panel de anotaciones en Acordes solo con `anotacion:read`. **`useApp` ahora solo carga lo que el usuario puede ver** (integrantes con `equipo:read`, setlists con `setlist:read`, favoritos solo con cuenta) — de paso, un Músico sin "Ver equipo" ya no genera un 403 al entrar.

**Bug pre-existente arreglado de paso — Inicio se quedaba cargando para siempre** si no había setlists visibles (esperaba `setlists.length > 0`): ahora espera a que terminen de cargar, y cada bloque (próximo setlist, favoritos, "Ver setlists", "Ver estadísticas", canción del mes) se muestra solo si corresponde.

**Hallazgo — `POST /storage/upload-url` no tiene permiso propio:** cualquier usuario logueado (ej. un Músico) puede pedir URLs firmadas de subida al bucket, aunque no pueda asociar el archivo a nada (eso sí pide `cancion:write`, etc.). Se cerró para invitados; para usuarios queda como está — anotado por si se quiere exigir, por ejemplo, `cancion:write` o `equipo:update` según la carpeta.

**Otros a tener en cuenta:** el ▶ de un invitado suma reproducciones a las estadísticas (`POST /canciones/:id/reproducir` pide `cancion:read`), igual que cualquier usuario. El acceso es público: cualquiera con la URL de la app puede entrar como invitado y ver el repertorio.

**Verificado:** API como invitado — puede: `/canciones`, links, `download-url`; no puede (403): setlists, equipo, anotaciones, favoritos, `upload-url`, `PATCH /auth/me`, borrar canción; con el rol tildado con `cancion:delete`, `setlist:read` y `setlist:write` → ve setlists pero no crea ni borra (`/auth/me` devuelve solo los `:read`); asignar/renombrar Invitado → 400; login normal intacto. Navegador real como invitado: entra desde el login, Inicio carga, Sidebar = Inicio | Escuchar y Subir | Letras | Acordes, sin corazones, `/favoritos` `/setlists` `/equipo` `/roles-permisos` → "Sección restringida", Acordes y Letras sin "Editar" ni anotaciones, Escuchar sin "Subir canción", reproducir funciona, perfil deshabilitado, **cero errores de API en toda la sesión**. Regresión: Joaquín (Músico) ve Inicio con próximo setlist y favoritos sin errores; Admin ve la aclaración del rol Invitado y el alta ofrece "Sin rol | Admin | Líder | Músico". Rol Invitado restaurado a `cancion:read`. `tsc`, lint y build limpios en ambos repos. **Al deployar:** `migration:run` en Render y pushear los dos repos juntos.

---

## 2026-09-25 — Favoritos: tarjetas más chicas y abrir en Letra o Acordes (frontend)

**Pedido de Pablo:** achicar las tarjetas de Favoritos y agregar arriba un selector Letra / Acordes, para que al tocar un favorito lo lleve a la letra o a los acordes de esa canción.

**Cambio** (`FavoritosPage.tsx`): grilla con más columnas (3 → 9 según el ancho; ~130px por tarjeta en 1300px, antes ~220px) y botón ▶ más chico. Selector "Abrir en: Letra | Acordes" al lado del buscador; tocar la tarjeta (o Enter con el teclado) navega a `/letras?songId=…` o `/acordes?songId=…`. El corazón y el ▶ no navegan (el ▶ sigue reproduciendo). La elección se recuerda en este navegador (`localStorage`, con try/catch; si no está disponible arranca en Acordes).

**Verificado con navegador real** (Martín, que ya tenía "Desde mi interior" en favoritos — sin cambios de datos): Acordes → `/acordes?songId=…` con la canción abierta; Letra → `/letras?songId=…` mostrando la letra; al volver, el selector recordó "Letra"; ▶ reproduce sin salir de Favoritos. `tsc`, lint y build limpios.

---

## 2026-09-25 — Revisión de permisos: el backend usaba permisos viejos del token; Sidebar y rutas según "Ver" (backend + frontend)

**Reporte de Pablo:** logueado con un usuario Músico veía Equipo (con la lista de integrantes), Estadísticas y Roles y Permisos; le sacó a Músico "Ver" de Equipo y Estadísticas y lo seguía viendo. Pidió revisar toda la parte de permisos y que un módulo con todos los checks apagados no aparezca.

**Causa principal — bug del backend:** `JwtStrategy.validate` devolvía los permisos que venían **dentro del token**, calculados al iniciar sesión (duración 8h). Sacarle un permiso a un rol no tenía efecto para quien ya tenía la sesión abierta hasta que volviera a loguearse; tampoco dar de baja a alguien. Es exactamente el caso de Pablo: Músico arrancó (migración `AddRolesAndPermissions`) con `equipo:read` y `estadisticas:read`, él se los sacó desde la pantalla, y su token seguía teniéndolos.

**Segunda causa — frontend:** el Sidebar mostraba todos los módulos a todos, sin mirar permisos, y no había protección por ruta más allá de "tener sesión" (solo Roles y Permisos tenía su propio "Sección restringida").

**Arreglos:**
- **Backend** (`jwt.strategy.ts`): en cada pedido se verifica que el usuario siga activo (si está dado de baja → 401, sesión cortada) y se leen sus permisos **de la base** (`AuthorizationService.getPermissionsForUser`). Costo: 2 consultas livianas por pedido — aceptable para este volumen. El token sigue firmando la identidad; sus `permissions` ya no se usan para autorizar.
- **Frontend:** `core/auth/module-access.ts` = único mapa "módulo → permiso Ver" (`/escuchar`, `/letras`, `/acordes`, `/favoritos` → `cancion:read`; `/setlists` → `setlist:read`; `/equipo` → `equipo:read`; `/estadisticas` → `estadisticas:read`; `/roles-permisos` → `rol:read`; Inicio para todos). Lo usan el **Sidebar** (solo muestra módulos con su "Ver"; un grupo sin módulos, ej. "Gestión", no aparece) y **AuthGate** (entrar por URL a un módulo sin permiso muestra "Sección restringida"). Criterio: **"Ver" controla la visibilidad** — con todos los checks apagados no hay "Ver", así que el módulo no aparece; un rol con "Crear" pero sin "Ver" tampoco lo ve (el listado de la pantalla necesita `read`).
- AuthGate vuelve a pedir `/auth/me` al volver a la pestaña (`focus`): si un admin cambia los permisos de tu rol, el menú se actualiza sin re-loguear.
- **Roles y Permisos** alineado con el mismo criterio: se ve con `rol:read` (antes pedía `rol:write`), "Nuevo rol" solo con `rol:write`, y sin `rol:update` las tarjetas se ven en solo lectura (checkboxes deshabilitados, sin "Guardar").

**Revisión del backend (sin problemas encontrados):** `JwtAuthGuard` y `PermissionsGuard` están registrados globalmente (`APP_GUARD`); todos los endpoints de canciones, pistas, links, setlists, anotaciones, equipo, roles/permisos y asignación de roles tienen su `@Permissions`. Sin permiso propio, a propósito o por diseño: `/auth/*` (login público, me/perfil/contraseña propios), `/favoritos` (del propio usuario), `/tags` y `/storage` (solo sesión).

**Pendientes encontrados, NO resueltos (decisión de Pablo):**
- **Nombres de integrantes sin `equipo:read`:** los setlists (líder y equipo), las anotaciones (autor) y el modal de nuevo setlist sacan los nombres de la lista de `/equipo`, que requiere `equipo:read`. Un Músico sin ese permiso no ve esos nombres (ya pasaba antes con Joaquín). Opciones: un endpoint liviano de "nombres del equipo" para cualquier usuario con sesión, o incluir los nombres en las respuestas de setlists/anotaciones.
- **Estadísticas** no tiene endpoint propio: se calculan en el cliente con `playStats` que vienen en `/canciones`. `estadisticas:read` solo controla la pantalla; los datos crudos los recibe cualquiera con `cancion:read`.

**Verificado:** API con el **mismo token** de Joaquín (Músico): `/equipo` 403 → agregarle `equipo:read` a Músico → 200 al instante → sacarlo → 403 al instante; integrante dado de baja con sesión abierta → 401. Navegador real: Admin ve los 9 módulos; Líder (`sofia@…`) 8, sin Roles y Permisos (no tiene `rol:read`); Músico (`joaquin@…`) 6, sin el grupo "Gestión", y `/equipo`, `/estadisticas`, `/roles-permisos` por URL → "Sección restringida"; con la sesión de Joaquín abierta, al darle `equipo:read` a Músico y volver a la pestaña apareció "Equipo y Roles". Los permisos de Músico se restauraron exactamente a los originales en todas las pruebas. `tsc`, lint y build limpios en ambos repos. Quedó 1 integrante de prueba dado de baja (`prueba.baja.…`).

---

## 2026-09-25 — Login: mostrar/ocultar contraseña (frontend)

**Pedido de Pablo:** un "ojito" en el campo de contraseña del login para ver lo que se escribió.

**Cambio:** `LoginPage.tsx` — botón con ícono `Eye`/`EyeOff` dentro del campo que alterna `type="password"`/`"text"`; es `type="button"` (no envía el formulario) y tiene `aria-label` ("Mostrar/Ocultar contraseña") y `aria-pressed`. Solo en el login; los campos de "Cambiar contraseña" de Mi perfil no se tocaron.

**Verificado con navegador real:** arranca oculta; el ojito la muestra sin enviar el formulario; tocarlo de nuevo la oculta; el login funciona con la contraseña visible. `tsc`, lint y build limpios.

---

## 2026-09-25 — Equipo: generar contraseña nueva para un integrante (frontend)

**Pedido de Pablo:** si alguien se olvida la contraseña, poder generarle una nueva desde Equipo, **con una confirmación antes de generarla**.

**Investigación previa:** no hizo falta backend — `PATCH /equipo/:id` (permiso `equipo:update`) ya aceptaba `password` en `UpdateUserDto` (valida mínimo 6, la guarda con bcrypt en `UsersService.update`).

**Implementación:**
- `EditMemberModal`: link "Generar contraseña nueva" (solo con `equipo:update` y si el integrante no está dado de baja) → panel de confirmación "¿Generar una contraseña nueva para X? La actual deja de funcionar." con **Cancelar** / **Confirmar y generar**. Al confirmar se genera en el cliente con el mismo `generatePassword()` del alta (12 caracteres, `crypto.getRandomValues`, nunca tipeada por el admin) y se guarda con el PATCH.
- La contraseña se muestra **una sola vez** en el mismo `GeneratedPasswordModal` del alta (con botón Copiar), ahora con título configurable: "Contraseña nueva generada".

**Bug encontrado al verificar, arreglado antes de commitear:** el modal de la contraseña solo se renderizaba en la vista de lista de Equipo, pero "Editar" se abre desde la vista de **detalle** del integrante: la contraseña se cambiaba y **no se mostraba en ningún lado** (quedaba perdida). Ahora `EquipoPage` renderiza ese modal en ambas vistas.

**Sin cambiar, a tener en cuenta:** las sesiones ya abiertas de ese integrante (JWT) siguen válidas hasta que expiren (8h); la contraseña nueva aplica al próximo login. Para "se olvidó la contraseña" no importa; si algún día hace falta cortar sesiones (cuenta comprometida), requiere backend.

**Verificado con navegador real** (integrante de prueba creado por la API y dado de baja al terminar): confirmación visible; **Cancelar** no cambia nada (la contraseña vieja sigue entrando); **Confirmar y generar** muestra "Contraseña nueva generada" con una contraseña de 12 caracteres; login con la nueva ✅, con la vieja ❌. `tsc`, lint y build limpios. Quedaron 3 integrantes de prueba dados de baja (`prueba.reset.…` ×2, `prueba.login.…`), uno por el intento fallido que destapó el bug.

---

## 2026-09-25 — "Mi perfil": se saca la subida de foto de perfil (frontend)

**Pedido de Pablo:** sacar del formulario de "Mi perfil" el ingreso de foto de perfil — todavía no se va a implementar.

**Cambio:** `MiPerfilModal.tsx` sin el botón "Cambiar foto" ni su lógica (archivo elegido, validación, subida con progreso a `avatares`, cancelación). Queda el círculo con las iniciales y el nombre al lado; "Guardar perfil" solo guarda el nombre.

**Alcance, a propósito:** no se tocó el backend — `User.avatarKey` y `UpdateMyProfileDto.avatarKey` siguen existiendo, y el componente `Avatar` sigue mostrando la foto si un usuario ya tiene una cargada (en la base local ninguno). Cuando se implemente, se reactiva solo el formulario.

**Verificado con navegador real:** "Mi perfil" sin "Cambiar foto" ni input de archivo; "Guardar perfil" (con el mismo nombre, sin cambiar datos) muestra "Perfil actualizado.". `tsc`, lint y build limpios.

---

## 2026-09-25 — "Solo acordes": notas "(…)" en un renglón arriba de los compases (frontend)

**Pedido de Pablo (con foto de cómo lo escribe a mano):** en "Solo acordes" la nota no tiene que ir en la misma línea de compases sino **arriba**, en la columna donde se escribió — ej. `_2doVers` sobre `| G |`.

**Implementación:** `ChordSheet`, modo "Solo acordes": la línea de compases (`chordChartSegments`) se arma sin las notas, y cada nota se ubica en un renglón chico encima (70% del alto de línea), en la columna (en `ch`, la fuente es monoespaciada) donde estaba dentro del texto de compases; si dos notas se pisarían, la segunda se corre. Una línea que es solo una nota (`(repetir intro)`) se sigue mostrando como línea normal. "Letra + acordes" no cambia: ahí la nota ya va en la fila de acordes, arriba de la letra.

**Ajuste posterior (pedido de Pablo):** las notas se agrandaron de 55% a **70%** del tamaño de la letra en pantalla (constante `NOTE_SCALE` en `ChordSheet`, que también usa el cálculo de posición) y de 65% a **80%** en el PDF (`NOTE_SCALE_PDF`); el renglón de notas de "Solo acordes" pasó a 85% del alto de línea. Verificado en ambos modos y en el PDF, sin superposiciones.

**Verificado con navegador real** (canción temporal, borrada al terminar), con la línea exacta de la captura de Pablo: `↱ coro` arriba de `| F - C | Am | F - C | Am |:]` después de la segunda F; `↱ 2doVers` sobre `| G |:]` en `| C - G | D | Bm | Em - D | G |:]`. `tsc`, lint y build limpios. PDF sin cambios (no dibuja compases `| |`).

---

## 2026-09-25 — Rol Sudo eliminado; queda solo Admin (backend)

**Pedido de Pablo:** Sudo y Admin son lo mismo; eliminar Sudo y dejar Admin. (Reemplaza la entrada "Rol Sudo (soporte técnico) con todos los permisos del catálogo", más abajo.)

**Investigación previa:** en la base local Sudo y Admin tenían exactamente los mismos 28 permisos (ninguno con uno que el otro no tuviera); Sudo lo tenía solo Ana Ferrari (`ana@cielosabiertos.org`), sin otro rol; ningún código lo trata de forma especial (el frontend no lo menciona; el backend solo en el seed).

**Implementación:** migración `1759500000000-RemoveSudoRole` — antes de borrar el rol, a quien tenía Sudo se le asigna Admin (si no lo tenía) y Admin recibe cualquier permiso que Sudo tuviera y Admin no (en producción los permisos se editan desde la pantalla y podrían haber divergido); después borra Sudo (en cascada se van sus `role_permissions` y `user_roles`). Si no hay Sudo es no-op; si no hubiera Admin, falla en vez de dejar gente sin acceso. El `down()` recrea Sudo con los permisos de Admin pero **no puede saber a quién estaba asignado**. Seed: Ana arranca como Admin. La migración vieja `AddSudoRole` queda en el historial, como corresponde.

**Verificado** (base local, migración corrida): roles Admin (28), Líder (16), Músico (8); Ana con rol Admin y 28 permisos en `/auth/me`; `GET /roles` sin Sudo. `tsc`, oxlint y build limpios. **Al deployar:** requiere `migration:run` en Render.

---

## 2026-09-25 — "En vivo" (Acordes) y "Pantalla completa" (Letras) centrados en la pantalla (frontend)

**Pedido de Pablo:** en esos modos la canción tiene que verse justo en el medio de la pantalla. Se complementa con el pedido anterior (texto alineado a la izquierda): lo que se centra es el **bloque**, y adentro el texto sigue alineado a la izquierda — así los acordes quedan sobre su sílaba.

**Implementación:** en ambos modos el contenido va en un bloque `w-fit max-w-full` con `m-auto` dentro de un contenedor `flex min-h-full flex-col`: centrado horizontal siempre, y vertical cuando la canción es más corta que la pantalla (si es más larga, arranca arriba y se scrollea). En "En vivo" el `ref` del ajuste automático de tamaño (`useFitFontSize`) va en el contenedor de ancho completo y no en el bloque centrado: el bloque cambia de ancho según su contenido, y medirlo haría rebotar el ajuste.

**Verificado con navegador real**, solo lectura sobre "Desde mi interior": "En vivo" en computadora con el mismo margen a ambos lados (443px/443px, 25px); achicando a celular 23px/23px, reajustado a 14px y la línea más ancha entra; Letras en pantalla completa 574px/574px. `tsc`, lint y build limpios.

---

## 2026-09-25 — Acordes: tamaño de letra automático según la pantalla (frontend)

**Pedido de Pablo:** la hoja de acordes arrancaba siempre en 25px; en el celular no entraba y quedaba cortada.

**Implementación:** hook `features/musica/acordes/hooks/useFitFontSize.ts` — cuando cambia la canción, el modo, el tono, la vista (editar / En vivo) o el ancho disponible (girar el celular), arranca en 25px y baja de a 1px midiendo el render real (`[data-chord-sheet]`) hasta que la línea más ancha entra; mínimo 12px (si ni así entra, la tarjeta scrollea horizontal como antes). Iterativo a propósito: una sola medición proporcional no era exacta porque hay partes que no escalan con la letra (márgenes de las notas, títulos). Corre en layout effects, antes de pintar. Se aplica a la vista normal, a la vista previa del editor y a "En vivo".
- **Tamaño manual:** con +/− queda el elegido (se deja de ajustar) hasta cambiar de canción.
- **PDF:** ya no depende de la pantalla — usa 25px (lo de siempre) salvo que se haya elegido un tamaño a mano; si no, desde el celular el PDF salía con letra diminuta.
- **Fuentes web:** la primera medición se hacía con la fuente de reemplazo (más angosta) y el ajuste quedaba corto en la primera visita; se reajusta cuando terminan de cargar las fuentes (`document.fonts`).

**Bug de paso, arreglado:** en el celular la tarjeta de arriba (tono, tamaño) quedaba cortada a la derecha: la columna de la página no tenía `min-w-0`, así que una hoja más ancha que la pantalla la estiraba.

**Verificado con navegador real**, solo lectura sobre "Desde mi interior": celular 390px → 12px, la línea más ancha entra y la página sin scroll horizontal, tarjeta de arriba completa; tablet 820px y computadora → 25px; girar el celular (390→844 de ancho) → 12px→25px; repetido en visita "en frío" (fuentes sin caché). `tsc`, lint y build limpios. **Sin verificar:** en un celular físico (solo emulado por tamaño de ventana), ni el PDF descargado desde un ancho chico.

---

## 2026-09-25 — Letras: solo letra y secciones, sin anotaciones de acordes (frontend)

**Pedido de Pablo:** en Letras no se tienen que ver las anotaciones pensadas para acordes — lo que está entre paréntesis, `:]`, etc. —; solo la letra y las secciones.

**Implementación:** nueva `displayLyricsLines` en `lib/chords.ts`, usada por la vista de Letras y por el PDF de Letras: quita acordes, notas "(…)", `:]`, los `-` sueltos que unen acordes (un guion dentro de una palabra, ej. "Fiel-mente", se conserva), marcas (`%`, `x3`, `Sube Tono`…) y espacios dobles; una línea que solo tenía eso (ej. una línea de solo acordes) no se muestra. `[CORO] (suave)` se muestra como sección "CORO". A propósito **no** se cambió `lyricsLines`/`plainLyrics`, que alimentan el editor de Letras (ver hallazgo).

**⚠️ Hallazgo grave, pre-existente — editar Letras borraba los acordes:** el editor de Letras arranca con `plainLyrics(song.chordpro)` (la letra **sin acordes**) y al Guardar hace `updateSong({ chordpro: draft })`: **cualquier guardado desde Letras reemplaza el chordpro completo por la letra sin acordes** — se pierden acordes, notas y marcas de toda la canción, sin forma de recuperarlos. Verificado leyendo el código (`LetrasPage.tsx`, `handleStartEditing`/`handleSaveLyrics`); en la base local las 22 canciones todavía tienen acordes.

**Resuelto — decisión de Pablo: editar solo desde Acordes.** Se eliminó el editor de Letras (borrador, atajos de sección, guardado) y las funciones que armaban la "letra sin acordes" para editar (`lyricsLines`/`plainLyrics`, sin otros usos). El botón **Editar** de Letras navega a `/acordes?songId=…&editar=true`, que abre directamente el editor de Acordes (canción completa + vista previa en vivo); la ruta `/acordes` acepta el nuevo parámetro opcional `editar` y lo aplica una sola vez, cuando la canción pedida ya cargó. Verificado con navegador real, sin guardar: Letras → Editar abre el editor de Acordes con acordes, notas y vista previa; Cancelar lo cierra.

**Verificado con navegador real**, solo lectura sobre "Desde mi interior": "Tu gracia me levantó, me basta Tu amor" sin "(coro suave)" ni ":]"; secciones INTRO/CORO/PRE-CORO. `tsc`, lint y build limpios. PDF de Letras sin abrir (usa la misma función).

---

## 2026-09-25 — Acordes: modo "En vivo" alineado a la izquierda (frontend)

**Pedido de Pablo:** en "En vivo" la canción se mostraba centrada; tiene que estar alineada a la izquierda.

**Hallazgo al investigar — el centrado además rompía la alineación:** el contenedor de "En vivo" tenía `text-center` y `ChordSheet` recibía `centered` (`justify-center` en cada línea). Con `text-center` heredado, dentro de cada columna acorde/letra el acorde se centraba en vez de quedar a la izquierda, así que **quedaba desplazado de su sílaba**, y el cálculo de posición de las notas (`placeNotes`, que asume acordes alineados a la izquierda) fallaba: en la captura de Pablo `↱ coro suave` quedaba encima de la `C`.

**Cambio:** sin `text-center` en el contenedor de "En vivo" (con más margen lateral en pantallas grandes); en `ChordSheet` el prop `centered` pasó a `dark` y solo pone el texto en blanco — ya no centra nada.

**Verificado con navegador real**, solo lectura sobre "Desde mi interior": "En vivo" alineado a la izquierda, acordes sobre su sílaba, nota sin superponerse. `tsc`, lint y build limpios.

---

## 2026-09-25 — Fix: secciones sin acordes en la primera línea (CORO, PRE-CORO…) se mostraban como acordes (frontend)

**Reporte de Pablo:** en "Solo acordes", INTRO se veía como título (`INTRO:`) pero CORO y PRE-CORO salían como `| CORO |`.

**Causa — bug pre-existente, no introducido por los cambios de hoy:** `parseChordPro` une una "línea de solo acordes" (solo corchetes) con la línea de letra siguiente, para poner el acorde arriba de la letra. `[CORO]` también es "solo corchetes", así que cuando la línea siguiente era letra sin acordes ("Dios eterno…") se unían y `CORO` quedaba tratado como **acorde** de esa letra. INTRO no fallaba porque su línea siguiente empieza con `[F]`. En "Letra + acordes" el síntoma era más sutil: CORO/PRE-CORO se veían en el estilo de acorde (más chico), no de título.

**Fix:** `lib/chords.ts` — una línea que es título de sección (`isSectionLine`: un solo corchete cuyo contenido no es un acorde ni `%`) nunca cuenta como línea de solo acordes. Un acorde solo (`[D]`, `[%]`) sobre una línea de letra se sigue uniendo como antes (verificado).

**Verificado con navegador real**, solo lectura sobre "Desde mi interior": CORO y PRE-CORO como títulos de sección en ambos modos (`INTRO:`, `CORO:`, `PRE-CORO:` en "Solo acordes"). `tsc`, lint y build limpios.

---

## 2026-09-25 — Acordes: notas "(…)" en su posición + atajos `%`, `x3`, `x4`, Sube/Baja Tono (frontend)

**Motivo:** pedido directo de Pablo — las notas entre paréntesis se mostraban siempre al final de la línea (así se implementaron en la entrada "anotaciones con flecha"); tienen que quedar donde se escriben. Además pidió los atajos `[%]`, `[x3]`, `[x4]`, `[Sube Tono]` y `[Baja Tono]`.

**Notas en su posición** (reemplaza el comportamiento "al final de la línea"):
- `lib/chords.ts`: `ChordPair` gana `note?`; `parseChordPro` parte el texto de cada acorde en tramos de texto y notas (`splitNotes`) en vez de sacarlas de la línea. `ParsedLine` de tipo `line` ya no tiene `notes` (las secciones sí, para `[CORO] (suave)`). La unión "línea de solo acordes + línea de letra" ignora las notas al decidir.
- `ChordSheet`: en "Letra + acordes" la nota va **siempre en la fila de los acordes**, del **mismo color que los acordes** y **sin cortar la letra** (dos correcciones de Pablo sobre versiones anteriores: primero iba en la fila de la letra, después ocupaba lugar y dejaba un hueco en la letra). Se dibuja encima de la fila sin ocupar ancho y **la letra nunca se mueve** (tercera corrección de Pablo: la versión anterior corría la columna del acorde siguiente y dejaba un hueco en la letra). `placeNotes`, en caracteres (la fuente es monoespaciada): la nota va donde se escribió; si no entra antes del acorde siguiente, se corre a la izquierda al espacio libre de la fila de acordes; solo si tampoco entra así, se corre **el acorde** (con `left` relativo, sin afectar la letra), en cadena para que los acordes siguientes tampoco se superpongan; en "Solo acordes" el texto de compases se arma por segmentos (`chordChartSegments`) y la nota corta el texto donde se escribió (`| F - ↱ coro suave C | Am |:]`).
- PDF: mismo criterio en dos pasadas (primero letra y columnas de acordes sin notas, después ubicación de notas y corrimiento de acordes) — la letra nunca se mueve.

**Atajos nuevos** (botones en el editor, insertan entre corchetes): `[%]` es un compás más (`| D | % |`); `[x3]`/`[x4]` y las indicaciones con espacios (`Sube Tono`, `Baja Tono`) son **marcas** (`isChartMarker`): no abren compás nuevo (`|:] x3`, `| G Sube Tono | A …`) y **no se transponen** — sin esa guarda, `Baja Tono` empieza con "B" y el transpositor lo convertía en `C#aja Tono`. Acordes reales como `C7sus4`/`Gm7b5` se siguen transponiendo (verificado). Son marcas visuales: "Sube Tono" **no** cambia la tonalidad de los acordes siguientes. Una marca sola en su línea (`[Sube Tono]`) se muestra como título de sección.

**Fix de paso — el pendiente anotado dos entradas abajo:** en "Letra + acordes" las líneas de solo acordes salían pegadas (`BmDA`); con las marcas nuevas quedaba ilegible (`ASube TonoB`). Cada acorde ahora tiene 1ch de margen derecho, que solo se nota cuando el acorde es más ancho que la letra de abajo. Mismo criterio en el PDF.

**Verificado con navegador real** (Playwright, canción temporal borrada al terminar, tu línea real de "Desde mi interior"): nota en su posición en ambos modos, en secciones y en líneas de solo acordes; `%`, `x3`, Sube/Baja Tono como se describe; **PDF descargado y revisado** (antes había quedado sin verificar). `tsc`, lint y build limpios.

**Pendientes del PDF, pre-existentes, no tocados:** en líneas de solo acordes el `:]` sale en un renglón aparte debajo, y el guion `-` se imprime en la letra (en pantalla se oculta).

---

## 2026-09-25 — Acordes: vista previa en vivo al editar (frontend)

**Motivo:** pedido directo de Pablo — al editar, el texto ChordPro crudo no se parece a cómo queda la canción; quiere ver a la derecha, mientras escribe, cómo se va a ver.

**Implementación:** `AcordesPage.tsx` — mientras se edita, el editor y una tarjeta **"Vista previa"** quedan lado a lado (`xl:grid-cols-2`; en pantallas más angostas la vista previa va debajo del editor). La vista previa usa **el mismo** `parseChordPro` + `ChordSheet` que la vista normal, aplicados al borrador sin guardar, y respeta la tonalidad/transposición, el tamaño de letra y el modo (Letra + acordes / Solo acordes) elegidos. Es `sticky` con scroll propio para acompañar el editor en canciones largas.

**Ajuste posterior (pedido de Pablo):** los botones **Guardar**/**Cancelar** quedaban debajo del editor, lejos en canciones largas; pasaron a la tarjeta de arriba de la canción, en el lugar del botón Editar (el error de guardado se muestra arriba del editor). Verificado con navegador real: botón visible sin scroll en una canción de 40+ líneas y guardado persistido en la API (canción temporal, borrada al terminar).

**Verificado con navegador real** (Playwright, 1860px de ancho, canción temporal creada por la API y dada de baja al terminar): la vista previa muestra el contenido existente (incluidas las notas con flecha) y, al escribir una línea nueva en el editor, aparece al instante con sus acordes y su nota. `tsc`, lint y build limpios. Se ve también el hallazgo pre-existente ya anotado (líneas de solo acordes pegadas en "Letra + acordes", ej. `BmDA`) — no es de este cambio.

---

## 2026-09-25 — Alta de integrante con rol del sistema; "rol en el ministerio" eliminado (backend + frontend)

**Motivo:** pedido directo de Pablo — el desplegable de "Agregar miembro" mostraba el rol en el ministerio (Guitarrista, Vocalista…); tiene que mostrar los **roles creados** en Roles y Permisos, porque "no interesa qué clase de músico es". También pidió poder cambiar o quitar el rol desde Equipo.

**Decisiones confirmadas por Pablo:** eliminar `ministryRole` del todo (mismo criterio que `instruments`), y que el alta asigne **un solo rol** con un desplegable (si hace falta más de uno, se agrega desde Editar).

**Hallazgo al investigar:** cambiar o quitar roles desde Equipo **ya existía** — "Editar integrante" tiene la sección "Roles del sistema" con botones marcables (usa `POST/DELETE /equipo/:userId/roles/:roleId`). No se tocó; se verificó que funciona.

**Backend:**
- Migración `1759400000000-DropUserMinistryRole`: `DROP COLUMN ministry_role`. El `down()` recrea la columna con `''` — **los valores que había se pierden**.
- `User`, `CreateUserDto`/`UpdateUserDto`, `UpdateMyProfileDto`, `UsersService` y `/auth/me` sin el campo; seed demo actualizado.
- **A diferencia de `instruments`, esta migración es obligatoria antes de usar el código nuevo:** `ministry_role` era `NOT NULL` **sin default**, así que con el código nuevo y la columna todavía presente, **crear un integrante falla** (el INSERT no manda el campo). Si Render no corre `migration:run` en el deploy, hay que correrla a mano enseguida.

**Frontend:**
- `AddMemberModal`: desplegable con los roles de `GET /roles` (ordenados, opción "Sin rol", preselecciona "Músico" si existe). El integrante se crea y **después** se asigna el rol con el endpoint existente — a propósito no se agregó `roleId` al alta del backend: asignar roles se gobierna con `rol:write`, no con `equipo:write`, y meterlo en el alta habría sido una puerta trasera a ese permiso. Sin `rol:write`, el desplegable no se muestra. Si el alta sale bien pero la asignación falla, se muestra igual la contraseña generada (es la única vez que se ve) con un aviso para asignar el rol desde Editar.
- Se quitó "Rol en el ministerio" de Editar integrante y Mi perfil. Donde se mostraba: tarjetas de Equipo y Sidebar lo pierden (ya tenían al lado el badge del rol del sistema); detalle del integrante y equipo del setlist muestran los roles del sistema (`roleNames`, "Sin rol" si no tiene).
- Filtros de Equipo: ahora por **rol del sistema** (+ "Sin rol" solo si hay integrantes activos sin roles). Reemplaza al filtro por rol en el ministerio de la entrada siguiente.

**⚠️ Orden de deploy:** mismo problema que con `instruments` (`forbidNonWhitelisted`) — pushear los dos repos juntos y correr la migración.

**Verificado con navegador real** (Playwright) contra la API local: filtros `Todos | Admin | Líder | Músico | Sudo | Sin rol`; desplegable del alta con `Sin rol | Admin | Líder | Músico | Sudo` y "Músico" preseleccionado; **alta real** → API devuelve `["Músico"]`; en Editar, cambiar a Líder → `["Líder"]`; quitarlo → `[]`; sin errores de API. Integrante de prueba (`prueba.rol.…@cielosabiertos.org`) dado de baja al final. Migración corrida en la base local. `tsc`, lint y build limpios en los dos repos. **Sin verificar en navegador:** Mi perfil (solo se quitó el input) y el aviso de "no se pudo asignar el rol" (requiere forzar un fallo del endpoint).

---

## 2026-09-25 — "Instrumentos" eliminado como atributo del integrante (backend + frontend)

**Motivo:** pedido directo de Pablo — "Instrumento" no es relevante; el rol en el ministerio (`ministryRole`: Guitarrista, Bajista, Vocalista…) ya cubre esa información.

**Backend:**
- Migración `1759300000000-DropUserInstruments`: `ALTER TABLE users DROP COLUMN instruments`. El `down()` recrea la columna vacía — **los valores que había se pierden**, no son recuperables con el revert.
- `User` sin la columna; `CreateUserDto`/`UpdateUserDto` y `UpdateMyProfileDto` sin el campo; `UsersService.create/update/updateOwnProfile` y `/auth/me` ya no lo leen ni lo devuelven. Seed demo actualizado.

**Frontend:**
- Sin campo "Instrumento" en Agregar miembro, Editar integrante y Mi perfil; tipos (`User`, `AuthUser`, DTOs de Equipo/Perfil) sin `instruments`.
- **Decisión de implementación, no pedida explícitamente:** los filtros de la pantalla Equipo eran por instrumento; al desaparecer el dato, pasaron a filtrar por **rol en el ministerio** (mismo criterio: solo integrantes activos, ordenados alfabéticamente) en vez de eliminarse. Las tarjetas y el detalle ya no muestran la línea/chips de instrumentos.

**⚠️ Orden de deploy — pushear los dos repos juntos:** el backend usa `ValidationPipe` con `forbidNonWhitelisted: true`. Mientras un lado esté deployado y el otro no: backend nuevo + frontend viejo → "Agregar miembro", "Editar" y "Mi perfil" dan 400 (el front viejo manda `instruments`); frontend nuevo + backend viejo → "Agregar miembro" da 400 (el back viejo exige `instruments`). La ventana dura lo que tarde el deploy más lento; el resto de la app no se ve afectado. Además, si Render no corre `migration:run` en el deploy, hay que correrla a mano — aunque sin correrla el código nuevo igual funciona (la columna vieja tiene default y el código ya no la usa).

**Verificado:** migración corrida en la base local (la columna ya no existe); `/api/equipo` y `/api/auth/me` responden 200 sin `instruments`. Con navegador real (Playwright): filtros por rol en Equipo ("Guitarrista" → Joaquín Ruiz y Pablo Chaparro), modal de alta sin el campo, **alta real** de un integrante de prueba (se mostró la contraseña generada) sin errores de API, luego dado de baja (`prueba.sin.instrumento.…@cielosabiertos.org`, rol Vocalista para no ensuciar el desplegable de roles). `tsc`, lint y build limpios en los dos repos. **Sin verificar en navegador:** los modales Editar integrante y Mi perfil (el cambio ahí es solo quitar el input y el campo del payload).

---

## 2026-09-25 — Duración de la canción tomada automáticamente del audio (frontend)

**Motivo:** pedido directo de Pablo — en "Subir / Editar canción" la duración se cargaba a mano; que se complete sola mirando el audio.

**Implementación:** `features/canciones/lib/audio-duration.ts` (`readAudioDuration`, `readFileDuration`) lee solo los **metadatos** del audio con un `<audio preload="metadata">` — no descarga el archivo entero, ni pasa nada por el backend. `UploadModal.tsx`:
- **Al elegir un archivo** (alta o reemplazo): la duración se reemplaza con la del archivo.
- **Al abrir "Editar" en una canción que ya tiene audio:** se lee la duración real desde la URL firmada (`StorageClient.getDownloadUrl`) y se completa el campo, salvo que el usuario ya lo haya tocado a mano mientras cargaba.
- Los campos siguen siendo editables; el texto de ayuda indica "Tomada automáticamente del archivo de audio" y vuelve al texto normal si se corrige a mano. Si el navegador no puede leer la duración (formato no soportado, error de red, 15 s de timeout), queda el valor que había, sin error visible.
- Sin cambios de backend: `duration` sigue siendo un entero en segundos que manda el frontend; recién se persiste al **Guardar**.

**Hallazgo:** las duraciones cargadas a mano no coincidían con el audio real — "Desde mi interior" tiene `300` s (5:00) guardados y su audio dura 6:14. Al abrir "Editar" y guardar se corrige; no se hizo una corrección masiva de las canciones existentes.

**Verificado con navegador real** (Playwright), sin guardar nada: editar "Desde mi interior" → 6 min 14 seg con la ayuda automática; subir canción nueva con un WAV generado de exactamente 83 s → 1 min 23 seg; corregir a mano quita la ayuda automática. La base quedó igual (`duration = 300`). `tsc`, lint y build limpios.

---

## 2026-09-25 — Acordes: anotaciones con flecha `↱` y `|:]` sin espacio (frontend)

**Motivo:** pedido directo de Pablo, con captura de referencia de una hoja de acordes que marca al costado de una línea "↱ coro 2 | E |" en letra chica.

**Implementación:**
- **Sintaxis:** cualquier texto entre paréntesis en la canción, ej. `[D] (coro 2 | E |)`, se muestra al final de esa línea como `↱ coro 2 | E |`, ~55% del tamaño y en color `sky`. Funciona en "Letra + acordes", "Solo acordes", secciones (`[CORO] (suave)`) y líneas que solo tienen la nota (`(repetir intro)`).
- `lib/chords.ts`: `parseChordPro` separa las notas de cada línea antes de parsear acordes (así no rompen la unión "línea de solo acordes + línea de letra") y las expone como `notes: string[]` en `ParsedLine` (secciones y líneas).
- `ChordSheet.tsx`: componente `LineNotes` al final de cada línea/sección. `ChordProEditor.tsx`: los paréntesis se resaltan en azul itálica mientras se edita. `AcordesPage.tsx`: botón **↱ nota** en los atajos, inserta ` ()` con el cursor adentro.
- PDF de Acordes: las notas salen en azul y más chicas, como `-> texto` — las fuentes estándar de jsPDF no tienen el glifo `↱`.
- Fix chico aparte (commit propio): la línea de acordes mostraba `| :]` con un espacio; ahora `|:]`.

**Regla a tener en cuenta:** *cualquier* paréntesis pasa a ser nota, también en una línea de letra (ej. una segunda voz `Digno (digno)` se movería al costado como nota). Se verificó que ninguna de las 22 canciones locales usa paréntesis hoy; no se pudo verificar la base de producción.

**Verificado con navegador real** (Playwright, con capturas) sobre una canción temporal creada por la API y dada de baja al terminar: notas con flecha en ambos modos, en secciones y en línea sola; resaltado y botón en el editor; `|:]` sin espacio. `tsc`, lint y build limpios. **Sin verificar:** el PDF (no se abrió el archivo generado). Dos canciones de prueba quedaron dadas de baja lógica (`ZZ Prueba notas (borrar)`), una de un intento fallido del script.

**Hallazgo de paso, no arreglado — pre-existente:** en "Letra + acordes", una línea de solo acordes (`[Bm] [D] [A] :]`) se ve pegada (`BmDA`), porque cada acorde ocupa el ancho de su texto (un espacio). No lo introdujo este ticket.

---

## 2026-09-24 — CI de verificación (GitHub Actions) en frontend y backend + fix de errores de tipos/lint que ya estaban en `main` del frontend

**Motivo de negocio:** frenar un push roto (tipos, lint o build) antes de que llegue a la rama que dispara el deploy. Es CI de **verificación, no de deploy**: Vercel (frontend) y Render (backend) ya despliegan solos en cada push a `main`, y eso no se tocó.

**Investigación previa (comandos confirmados contra los `package.json` reales, no asumidos):**
- Rama principal: `main` en los dos repos.
- Frontend: lint = `npm run lint` → `eslint .` (con Prettier como regla `prettier/prettier` en nivel error); build = `npm run build` → `vite build`. No hay script de `tsc`, se corre `npx tsc --noEmit`.
- Backend: lint = `npm run lint` → `oxlint .`; build = `npm run build` → `swc src -d dist ...`; `npx tsc --noEmit` para tipos.
- El repo del frontend en GitHub se renombró a `PabloChaparroo/CielosAbiertosMusicFrontEnd`; el remote local todavía apunta al nombre viejo y funciona por redirección.

**Implementación:** `.github/workflows/ci.yml` en cada repo — dispara en `push` y `pull_request` a `main`; `npm ci` (reproducible contra el `package-lock.json`), `tsc --noEmit`, lint, build, en ese orden; el primer paso que falla corta el resto y pone el check en rojo. Node 24 (backend vía `.nvmrc`; el frontend no tiene versión fijada, se usó la misma). `concurrency` cancela corridas viejas de la misma rama/PR. Sin deploy, sin secretos, sin tests nuevos.

**Decisión: Opción A en el backend (sin Postgres en el CI).** Se evaluó la Opción B (servicio `postgres` en el runner + `npm run migration:run`) y se descartó por ahora: correr migraciones contra una base **vacía** detecta errores de SQL u orden, pero no el caso más probable en producción — una migración que rompe **por los datos existentes** (un `NOT NULL` sin default sobre filas viejas, un `CHECK` que viola datos previos). Tampoco habría evitado el incidente ya registrado de migraciones no aplicadas. Queda como mejora futura (≈15 líneas en el YAML) si alguna vez una migración rota llega a producción sin detectarse. Dato no verificable desde el repo: no hay `render.yaml` ni `migrationsRun`, así que no se sabe si Render corre `migration:run` en cada deploy — si lo hace, una migración rota tira el deploy y eso suma a favor de la B.

**Hallazgo: `main` del frontend ya estaba roto antes del CI** (Vercel no lo detecta porque solo corre `vite build`, que no chequea tipos). 11 errores de `tsc` + 7 de lint:
- Arreglado en el commit `39af9f7` del frontend (solo archivos sin cambios pendientes de Pablo): campo `isUpcoming` duplicado en `UpsertSetlistInput`; `validateSearch` de `/acordes` y `/letras` devolvía `songId`/`songIds` como `string | undefined` obligatorios, lo que con `exactOptionalPropertyTypes` obligaba a todo `<Link>` a esas rutas a pasar `search` (así fallaba el de `InicioPage`) — ahora son claves opcionales; formato Prettier en `SetlistDetail` y `GeneratedPasswordModal`.
- Arreglado en el working tree de Pablo, **sin commitear a pedido suyo** (lo junta él con su trabajo pendiente): formato Prettier de `useApp.tsx` y `MiniPlayer.tsx:119` (`current.duration` → `current?.duration || 0`, error introducido por esos mismos cambios pendientes, no presente en `main`). `InicioPage` y `AudioTracksModal` ya tenían el formato corregido en esos cambios.
- Los ~12.000 "errores" de lint que aparecen al correr `eslint` en Windows son CRLF (`core.autocrlf=true`); en el repo los archivos están en LF y en el runner Linux no aparecen.

**Hallazgo documentado — decisión consciente de alcance, no limitación oculta: el CI no frena push directos a `main` ni los commits de Lovable.** El workflow corre y marca rojo, pero Vercel y Render despliegan igual, porque escuchan el push por su cuenta. Los commits que Lovable sincroniza van directo a `main` y también se saltean el control. El CI solo funciona como control visible **si se trabaja con ramas + Pull Requests** (el check rojo aparece en el PR antes de mergear). Recién bloquearía el deploy real si en el futuro se configura **"Auto-Deploy: After CI Checks Pass"** en Render y el equivalente en Vercel (que espere los checks de GitHub antes de promover el deploy). Se dejó fuera de este ticket a propósito: el pedido era verificación, no tocar el deploy.

**Documentación desactualizada señalada, no corregida en este ticket:** `claude/stack-y-patrones-base.md` (frontend) dice que el stack usa oxlint/oxfmt en lugar de ESLint/Prettier; eso vale para el backend, pero el frontend real usa **ESLint + Prettier** (`eslint.config.js` con `eslint-plugin-prettier`). También dice Vite `^7` y el repo tiene Vite 8.

**Verificado en GitHub (corridas reales, no simuladas):**
- Push de los workflows a `main`: backend **verde** (run `36070722646`); frontend **rojo en lint** (run `36070719812`) por los 4 errores de formato que están arreglados pero sin commitear en el working tree de Pablo — `tsc` ya en verde ahí. `main` del frontend queda en rojo hasta que Pablo commitee esos cambios; es el estado real, no un falso positivo.
- Prueba del rojo: rama `ci/prueba-error-tipos` en cada repo con `export const pruebaCi: number = "esto no es un número";` → PR #1 en cada repo → **rojo en el paso `Tipos (tsc --noEmit)`**, exit code 2, lint y build `skipped` (frontend run `36072234543`, backend run `36072254874`).
- Revert del error pusheado al mismo PR → **verde en los 6 pasos** (frontend run `36072362463`, backend run `36072366448`). En la rama del frontend se había sumado el formato Prettier de los 3 archivos pendientes para que la rama pudiera quedar verde; nunca llegó a `main`.
- Limpieza: PRs #1 cerrados **sin mergear** (estado `CLOSED`, al borrar la rama de origen), ramas `ci/prueba-error-tipos` borradas en remoto y local, worktrees temporales eliminados.
- **Sin verificar en navegador:** el cambio de `validateSearch` en `/acordes` y `/letras` es equivalente en comportamiento (clave ausente en vez de `undefined`), pero no se abrió una canción desde un setlist para confirmarlo.

**Dónde mirar de ahora en más:** pestaña **Actions** de cada repo, y el check **"CI / tsc + lint + build"** al pie de cada PR.

---

## 2026-09-24 — Letras, Acordes, compases, favoritos, setlists reutilizables y links relacionados

**Motivo de negocio:** se completó una tanda de mejoras de uso diario para el repertorio: edición controlada de letras/acordes, mejor lectura de secciones y compases, exportaciones PDF más completas, favoritos compactos y filtrables, setlists reutilizables entre reuniones y enlaces externos asociados a cada canción.

### Letras y Acordes

- **Modo lectura por defecto en Letras:** la letra se muestra como texto no editable. El botón **Editar** habilita edición, atajos de secciones y guardado/cancelación.
- **Atajos de secciones:** `INTRO`, `ESTROFA 1`, `ESTROFA 2`, `CORO`, `PRE-CORO`, `PUENTE`, `INTERLUDIO`, `FINAL` y `SOLO`; insertan marcas ChordPro en la posición del cursor.
- Se reconocen `{coro}` y `[coro]`; se muestran en mayúsculas, más grandes y en dorado/naranja.
- Acordes tiene edición persistente, atajos de secciones y acordes diatónicos según la tonalidad seleccionada. Por ejemplo, en `D`: `D`, `Em`, `F#m`, `G`, `A`, `Bm`, `C#dim`.
- El atajo **Tab** inserta separación horizontal. El parser une una línea que solo contiene acordes con la línea de letra siguiente, corrigiendo canciones como “Desde mi interior”.
- Se ajustaron el espaciado entre acordes/letra, el tamaño inicial de Acordes (`25px`) y la vista de pantalla completa.

### PDFs y compás

- Letras y Acordes muestran `Compás 4/4`, `3/4`, `6/8`, etc., en el encabezado del PDF.
- Las secciones del PDF de Letras salen en dorado, mayúsculas y con tamaño mayor.
- Se agregó `Song.compas` en backend/frontend, selector en alta/edición y visualización en listas y encabezados.
- Migración aplicada: `1759000000000-AddSongTimeSignature`; el seed demo carga `4/4`.

### Favoritos y Setlists

- Favoritos ahora usa tarjetas mucho más compactas y un buscador por título o artista.
- Se agregó `Setlist.isUpcoming` para conservar listas reutilizables. Las nuevas nacen como próximas y cada tarjeta permite **Poner en próximas** o **Sacar de próximas** sin duplicar la lista.
- Migración aplicada: `1759100000000-AddSetlistUpcomingStatus`.

### Links relacionados por canción

- Se agregó la entidad uno-a-muchos `SongLink` (`song_links`) con `label`, `url`, `type` opcional y `order`.
- Nuevos endpoints: `GET/POST /canciones/:songId/links` y `PATCH/DELETE /links/:id`, usando los permisos existentes de `cancion`.
- En **Escuchar y Subir** se agregó un botón y modal para ver, abrir, agregar y eliminar links de YouTube, Drive, Spotify u otros.
- Migración aplicada: `1759200000000-AddSongLinks`.

**Incidente corregido:** después de agregar `compas` e `isUpcoming`, `/canciones` y `/setlists` devolvían `500` porque `synchronize` está desactivado y las migraciones no se habían aplicado. Se ejecutó `npm run migration:run` sin borrar datos.

**Verificado:** `tsc --noEmit` y build del backend exitosos; migraciones aplicadas; ESLint del frontend sin errores en las superficies modificadas. No se hizo una verificación visual automatizada completa de todos los breakpoints.

---

## 2026-09-24 — Letra en foto: subida y visualización reales (gap del pedido original cerrado)

**Motivo de negocio:** el diseño original de Letras pedía "texto plano editable o imagen subida, con mock de upload con preview". El toggle Texto/Imagen ya existía en `LetrasPage`, pero el lado "Imagen" era 100% mock — un `<input type="file">` sin `onChange`, que no hacía nada. Este ticket lo cierra con el mismo patrón de audio: URL firmada, el binario nunca pasa por Nest.

**Investigación previa:** `CreateSongDto`/`UpdateSongDto` ya aceptaban `lyricsImageKey?: string` — cero cambio de backend, igual que había pasado con `audioKey`. `StorageService.getUploadUrl` ya soporta `folder: "letras"` (solo se usaba `"audios"` hasta ahora). El toggle Texto/Imagen ya resolvía de antemano la pregunta de "¿reemplaza o convive?": conviven, nunca se pensó como exclusión mutua.

**Decisiones tomadas:**
- **Coexistencia confirmada** (no una decisión nueva, ya estaba en el diseño): el `chordpro` nunca se borra al subir una foto. Único agregado: si la canción ya tiene `lyricsImageKey`, la vista arranca en la pestaña "Imagen" en vez de "Texto" — más útil que forzar siempre la misma pestaña por defecto.
- **Whitelist de imagen deliberadamente sin HEIC:** `image/jpeg`, `image/png`, `image/webp`. HEIC no se soporta a propósito, no por olvido — el `<img>` de visualización no lo puede decodificar en Chrome/Firefox/Edge de escritorio ni en Android (solo Safari/iOS lo hace nativo), y permitir subir un formato que la mitad del equipo no puede ver rompe el propósito completo de la feature.
- **Límite de 8MB** (vs. los 20MB de audio) — una foto de una sola hoja de letra comprime normalmente a 2-6MB en JPEG aunque sea de alta resolución; 8MB da margen sin permitir capturas RAW gigantes por error. Mismo criterio que el de audio: puramente client-side, no hace cumplir nada un `PutObjectCommand` firmado así.
- **Helper de validación separado** (`image-validation.ts`), no generalizado con el de audio (`audio-validation.ts`) — las reglas (tipos, tamaño, mensajes) son realmente distintas entre los dos casos; generalizar hubiera ahorrado poco código a costa de una indirección genérica.
- **Ubicación de la UI: inline en la vista de detalle de `LetrasPage` que ya existía**, no un modal nuevo (a diferencia de multitracks, donde no existía ninguna UI). Se conectó el `input[type=file]` mockeado al flujo real.
- **Exportar a PDF una letra en foto: fuera de alcance, con el botón deshabilitado y explicado, no arreglado a medias.** Embeber la imagen en el PDF (`jsPDF.addImage`) requiere convertirla a data URL vía `<canvas>`, y el bucket de MinIO nunca tuvo configurada una política CORS para permitir ese uso (todo el consumo de URLs firmadas hasta ahora fue directo en `<audio>`/`<img>`, que no tienen esa restricción) — intentarlo ahora podría fallar en el momento de exportar con un error de "tainted canvas" no probado. Se prefirió dejarlo explícitamente para un ticket aparte que primero confirme/configure CORS en MinIO, en vez de arriesgar una feature a medias.

**Detalle técnico:**
- `types/song.ts`: `lyricsImage?: string` → `lyricsImageKey: string | null` — mismo criterio de honestidad que ya se aplicó a `audioKey` (era una key, no una URL, y el opcional escondía el `null` real del backend).
- Nuevo `src/features/canciones/lib/image-validation.ts` (`validateImageFile`, whitelist, `MAX_IMAGE_BYTES`).
- `songs.service.ts`: `CreateSongInput`/`UpdateSongInput` ganan `lyricsImageKey?: string`; `mapSong` mapea el campo directo (ya no lo omite condicionalmente).
- `LetrasPage.tsx`: la vista de detalle se separó en `SongLyricsDetail` (mismo archivo) para poder manejar su propio estado de subida/progreso sin ensuciar el componente de listado. Reusa `StorageClient` tal cual (URL firmada + progreso real por XHR) y `SongsService.updateSong`.

**Hallazgo de paso, no arreglado — pre-existente, no introducido por este ticket:** al verificar, la consola tira un warning de hidratación (`<button> cannot contain a nested <button>`) en el listado de Letras — el card de cada canción es un `<button>` que envuelve a `<FavButton/>`, que también renderiza un `<button>`. Confirmé que esta estructura ya estaba así en el código original, sin tocar; no es parte de este ticket arreglarlo, pero queda anotado por si se decide encarar un ticket de accesibilidad/HTML semántico más adelante (es HTML inválido, aunque hoy no rompe nada visible).

**Verificado con navegador real** (Playwright, con capturas): canción sin `lyricsImageKey` sigue mostrando su texto normal en la pestaña "Texto", y la pestaña "Imagen" muestra el placeholder de "sin foto todavía" en vez de romperse. Archivo no-imagen (`.wav`) rechazado con el mensaje claro, antes de tocar MinIO. Imagen real (PNG de prueba) subida con barra de progreso, persistida como `lyricsImageKey`, y confirmada cargando de verdad desde una URL firmada real (`img.complete === true`, dimensiones reales del archivo, no un `<img>` roto). Tras recargar la página, la vista de detalle abrió directo en la pestaña "Imagen" (por tener `lyricsImageKey`) y la foto siguió ahí. Se revirtió `lyricsImageKey` a `null` al terminar — las 21 canciones reales quedaron exactamente como estaban.

**Alcance respetado:** no se tocó el flujo de audio ni multitracks. No se tocó Setlists, Equipo, Roles y Permisos, Anotaciones, Favoritos, login. Sin OCR.

**Cierre:** con esto se cierra el último gap explícito del pedido original de Letras ("mock de upload con preview" → subida y visualización reales).

---

## 2026-09-24 — Fix chico: "Rol en el ministerio" como desplegable en Agregar miembro

**Motivo:** pedido directo de Pablo sobre el modal "Agregar miembro" (Equipo) — el campo "Rol en el ministerio" era texto libre; pidió que fuera un desplegable con los valores que ya existen en el equipo, no texto libre.

**Implementación:** `AddMemberModal.tsx` arma las opciones a partir de `useApp().users` (ya cargado, sin fetch nuevo) — no es un catálogo fijo en código, son los `ministryRole` que ya tienen los integrantes reales. Se filtran los dados de baja (mismo criterio que ya usa el filtro de instrumentos de `EquipoPage`) porque, al probarlo, aparecía `"Voluntario"` en la lista — arrastrado de dos cuentas de prueba (`test.verificacion@…`, `verificacion.alta2@…`) dadas de baja en el ticket de Equipo y nunca borradas físicamente (softRemove, como corresponde). No era un dato inventado ni un bug de cálculo, pero no tenía sentido ofrecerlo como opción para un alta nueva.

**Verificado con navegador real:** el desplegable muestra los 7 roles de ministerio reales de los integrantes activos (`Bajista`, `Baterista`, `Director de Ministerio`, `Guitarrista`, `Líder de alabanza`, `Sonido`, `Vocalista`), sin `"Voluntario"` de las cuentas de baja.

**Deuda anotada, no resuelta:** `EditMemberModal.tsx` (editar un integrante existente) tiene el mismo campo como texto libre — no se tocó porque no fue parte de este pedido puntual.

---

## 2026-09-24 — "Mi perfil": foto real, edición propia y cambio de contraseña (feature nueva)

**Motivo de negocio:** el ícono de perfil en el Sidebar no hacía nada (era un `<div>` estático). Se pidió una pantalla nueva donde **cualquier** usuario logueado —sin ningún permiso de admin— pueda subir su propia foto real, editar sus propios datos (nombre, ministryRole, instrumentos) y cambiar su propia contraseña. Distinto del ABM de Equipo (admin editando a cualquiera): acá nunca hay un `:id` de por medio, todo opera sobre el usuario autenticado.

**Investigación previa:** `User` no tenía ningún campo de foto real — se agregó `avatarKey` (nullable, migración `AddUserAvatarKey`) con el mismo criterio que `audioKey`/`lyricsImageKey`. No existía ningún endpoint de "mi perfil": `UsersService.update()` (el que usa el ABM de admin) está gateado por `equipo:update`, así que un Músico sin ese permiso no podía usarlo para editarse a sí mismo — hacían falta endpoints nuevos y separados.

**Backend nuevo, sin ningún permiso especial (solo autenticación):**
- `PATCH /auth/me` → `{name?, ministryRole?, instruments?, avatarKey?}`. El DTO (`UpdateMyProfileDto`) **ni siquiera tiene** campos `email`/`roles` — no es que se rechacen, directamente no existen como posibles. Nunca toma un `:id`, siempre opera sobre `@CurrentUser().id`, así que estructuralmente no hay forma de editar a otro usuario con este endpoint.
- `PATCH /auth/me/password` → `{currentPassword, newPassword}`. Verifica `currentPassword` con el mismo `bcrypt.compare` que ya usa `login()` (no se inventó un mecanismo nuevo). Mínimo de `newPassword`: 6 caracteres — se reusó el `@MinLength(6)` que ya regía el alta de usuarios en Equipo, no es una regla nueva.
- Se agregó `"avatares"` como tercera carpeta válida en `StorageService.getUploadUrl` (antes solo `"audios"`/`"letras"`) con su propia whitelist (`image/jpeg`, `image/png`, `image/webp`) — evita mezclar fotos de perfil con fotos de letra bajo el mismo prefijo de S3.

**Inconsistencia de JWT tras cambiar contraseña — señalada, no resuelta técnicamente, con mitigación barata:** el JWT viejo sigue siendo válido hasta las 8hs sin importar que la contraseña haya cambiado (no hay refresh ni invalidación de tokens — misma limitación ya documentada desde el ticket de login). No se agregó ninguna infraestructura nueva para esto. Mitigación: tras un cambio exitoso, la UI muestra *"Por seguridad, te recomendamos cerrar sesión y volver a entrar — tu sesión actual sigue activa con la contraseña anterior hasta que expire sola"* con un botón "Cerrar sesión ahora" — no forzado automáticamente.

**Scope agregado de paso, no un detalle menor — componente `Avatar` compartido:** ningún componente de la app renderizaba una foto real hasta ahora; los 6 sitios que muestran un avatar (`Sidebar`, `EquipoPage` ×2 —card y detalle—, `Annotations`, `SetlistDetail`, `SetlistCard`) pintaban `avatarColor`+`initials` inline, cada uno por su cuenta. Esto **no fue pedido explícitamente así** — fue una decisión de implementación para no duplicar 6 veces la lógica de "resolver `getDownloadUrl` o caer al círculo de color+iniciales". Se creó `Avatar` en `components/common/ui-bits.tsx` (mismo lugar que `RoleBadge`/`Cover`) y se reemplazaron los 6 sitios.
- **Cache en memoria por `avatarKey`, sin necesidad de invalidación manual:** cada subida de foto genera un `avatarKey` nuevo (`randomUUID()` en el backend, igual que `audioKey`/`lyricsImageKey`) — nunca se reusa el mismo key sobreescribiendo el archivo. Confirmado explícitamente antes de implementar la cache: como la key cambia con cada subida, una entrada vieja del `Map` simplemente queda sin referenciarse, nunca desactualizada — no hizo falta ningún mecanismo de invalidación.

**Bug real encontrado y arreglado en el camino — stacking context roto:** el modal `MiPerfilModal`, al principio, se armó anidado dentro de `SidebarContent` (dentro del `<aside className="fixed ...">`). Un elemento `position:fixed` crea su propio stacking context — el modal (también `fixed inset-0 z-50`) quedaba atrapado adentro del stacking context del `<aside>`, así que su `z-50` nunca se comparaba contra el contenido de `<main>` (que pinta después, al mismo nivel que el `<aside>`, y lo tapaba). Se solucionó subiendo el estado del modal a `AppLayout.tsx` y renderizándolo como hermano de `<MiniPlayer/>`, fuera de cualquier ancestro `fixed` — mismo nivel del árbol que ya usa `MiniPlayer` para poder ser `fixed` de verdad contra el viewport.

**Detalle técnico:**
- `types/user.ts`/`auth-store.ts`: `avatarKey: string | null` agregado a `User`/`AuthenticatedUser`.
- `authStore.refresh()` nuevo: re-pega a `/auth/me` siempre (a diferencia de `ensureRestored()`, que solo lo hace una vez) — se llama después de guardar el perfil para que `Sidebar` refleje el cambio sin relogear. Como `useApp().currentUser` prioriza la lista de Equipo (`users`) sobre el snapshot de `authStore`, también se llama `reloadUsers()` en el mismo momento — los dos refrescos hacen falta para que el cambio se vea en todos lados.
- Nuevo `src/features/perfil/services/perfil.service.ts` (`updateMyProfile`, `changeMyPassword`) y `src/features/perfil/components/MiPerfilModal.tsx`.

**Verificado con navegador real** (Playwright, con capturas), logueado como Joaquín (Músico, sin ningún permiso de admin): subida de foto real + edición de nombre, persistidos y reflejados en el Sidebar sin relogear. Campo email deshabilitado con nota explicativa, sin ningún campo de rol del sistema — confirmado que no puede tocar ninguno de los dos desde acá. Cambio de contraseña con la actual incorrecta rechazado con mensaje claro (400); con la correcta, funcionó. Cerré sesión y confirmé que la contraseña vieja ya no sirve (401) y la nueva sí. Confirmé la foto real reflejada en `Sidebar` y en la card de Equipo (no solo en el modal) vía `img.complete`/`naturalWidth` reales, no un `<img>` roto. Se revirtió todo el estado de prueba de Joaquín al final (nombre, instrumentos, `avatarKey` a `NULL` real, contraseña al hash original) — el endpoint de perfil propio no tiene forma de "borrar" una foto ya puesta (solo reemplazarla), mismo patrón ya existente para `audioKey`/`lyricsImageKey`, así que la limpieza de `avatarKey` se hizo por SQL directo.

**Alcance respetado:** no se tocó el ABM de Equipo (edición por admin, baja de usuarios), Setlists, Canciones, Roles y Permisos, Anotaciones, Favoritos, ni la lógica de login/AuthGate.

**Sin verificar:** el caso de sesión con JWT viejo tras cambiar contraseña en una segunda pestaña/dispositivo (documentado como deuda, no ejercitado). Concurrencia de dos guardados de perfil simultáneos del mismo usuario.

---

## 2026-09-24 — Diagnóstico de Estadísticas + guard de loading (frontend)

**Motivo:** verificar si el módulo de Estadísticas (`EstadisticasPage`) seguía funcionando correctamente desde que `Song`/`playStats` pasaron a ser reales, o si había quedado algún bug silencioso de shape/formato heredado del mock.

**Diagnóstico (investigación, no se tocó nada hasta confirmar):** la página ya leía `useApp().songs` real, sin ningún resto de mock. Se verificaron los 5 puntos pedidos inyectando `SongPlayStat` de prueba con meses/cantidades conocidos a propósito (la tabla real está hoy en **0 filas** — no "pocos datos", cero — así que no había forma de confirmar los cálculos solo mirando el gráfico vacío):
- **Más tocadas por mes**, **comparativa anual**, **distribución por tema** y **ranking histórico**: los cuatro dieron exactamente el resultado esperado, tanto replicando la lógica de forma aislada contra la respuesta real de `GET /canciones` como en el navegador real. `Song.tags` ya llega como `string[]` plano (no había desajuste de shape con `{id,valor}[]`) y el formato de `month` del backend (`"2026-09"`, vía `currentMonthKey()`) coincide exactamente con el que ya esperaba el frontend.
- La comparativa anual se va a ver vacía en producción hasta que exista más de un año de historial real — eso es falta de datos, no un cálculo roto (aclarado explícitamente para no confundir un caso con el otro).
- **Guard de carga:** mismo patrón que ya se había encontrado y corregido en `InicioPage`/`AcordesPage`/`SetlistsPage` (asumir `songs` no vacío por costumbre del mock), pero acá **no crasheaba** — ningún `useMemo` de esta página asume un elemento existente (no hay `songs[0]!`), así que con `songs=[]` durante el fetch los gráficos de Recharts simplemente se renderizaban vacíos un instante, sin romper nada. Se agregó igual el mismo guard por consistencia con el resto de los módulos ya parchados, no porque hiciera falta para evitar un crash.

**Fix aplicado (una línea, mismo patrón que `SetlistsPage`, con la salvedad de dónde va):** se agregó `songsLoadState` a la desestructuración y un `if (songsLoadState !== "ready") return <Skeletons rows={5} />` — pero el guard se puso **después** de todos los `useMemo` de la página, no antes (a diferencia de `SetlistsPage`, que no tiene hooks después de su guard). Esto es a propósito: `EstadisticasPage` sí tiene varios `useMemo` que dependen de `songs`, y ponerlos condicionalmente detrás de un `return` temprano violaría la regla de hooks — mismo criterio ya aplicado en `AcordesPage` cuando apareció este mismo problema.

**Verificado:** los cinco cálculos siguieron dando los mismos resultados correctos después de agregar el guard (se re-corrió la verificación con navegador real). Se limpiaron los `SongPlayStat` de prueba al terminar — la tabla volvió a 0 filas.

**Alcance respetado:** no se tocó ningún otro módulo.

---

## 2026-09-24 — Fix: `POST /canciones` no devolvía `playStats` (backend)

**Motivo:** deuda anotada en el ticket de audio real — `POST /canciones` no incluía `playStats` en la respuesta, a diferencia de `GET /canciones`/`GET /canciones/:id`, que sí la cargan. El frontend lo toleraba con `raw.playStats ?? []` en `mapSong`, pero eso era un parche, no una solución — el objetivo acá era que el shape de respuesta fuera consistente entre crear y leer.

**Causa real confirmada (no asumida):** en `SongsService.create()`, el objeto `Song` se arma con `songRepo.create({...})` sin tocar nunca `playStats`, y se devuelve directo el resultado de `save()`. `save()` de TypeORM devuelve el mismo objeto que se le pasó (con los campos generados) — **no autopuebla relaciones que nunca se asignaron**. Como `playStats` nunca se tocó, simplemente no existe en el objeto devuelto ni, por lo tanto, en el JSON de respuesta.

**`PATCH /canciones/:id` no tenía este bug** — confirmado leyendo el código, no asumido: `update()` arranca con `this.findById(id)`, que ya carga `relations: { tags: true, playStats: true }` antes de mutar nada, así que el objeto que termina guardándose y devolviéndose ya trae `playStats` cargado de entrada. Solo hacía falta arreglar `create()`.

**Fix:** después del `save()`, `create()` recarga la entidad vía `this.findById(saved.id)` — el mismo método que ya usa `update()` y que expone `GET /canciones/:id` — en vez de devolver el objeto crudo de `save()`. Esto no parchea solo `playStats`: garantiza que la respuesta de `POST` tenga el mismo shape que `GET` para cualquier relación de `Song`, presente o futura (si mañana se agrega otra relación, no va a volver a divergir). Costo: un `findOne` por PK extra, trivial.

**Alcance respetado:** no se tocó el `?? []` defensivo de `mapSong` en el frontend — sigue siendo una buena defensa aunque el backend ya esté arreglado (tolerar un array vacío nunca está de más). No se tocó Multitracks, Setlists, Equipo, Roles y Permisos, Anotaciones, Favoritos, login.

**Verificado contra la base real:** `POST /canciones` de prueba devolvió `playStats: []` en la respuesta (antes, el campo directamente no existía). `PATCH /canciones/:id` sobre la misma canción siguió devolviendo `playStats: []` sin ningún cambio de comportamiento. Alta real desde la UI ("Escuchar y Subir") sin ningún error de consola — `useApp`/`mapSong` siguen funcionando igual (el `?? []` ahora es un defensivo que nunca hace falta, no uno que tapaba un bug). Se borró la canción de prueba al terminar.

**Deuda resuelta, no solo parchada:** esta era la última pieza pendiente de la lista de gaps del ticket de audio real — el shape de `POST`/`GET`/`PATCH /canciones` es consistente de punta a punta.

---

## 2026-09-24 — UI de multitracks (`AudioTrack`): feature nueva de cero (frontend)

**Motivo de negocio:** `AudioTrack` (pistas adicionales de una canción — click y guía, sin click, solo de un instrumento, etc.) tenía el backend construido de un ticket anterior (`POST/GET /canciones/:songId/pistas`, `PATCH/DELETE /pistas/:id`) pero **nunca existió ninguna UI, ni siquiera mockeada**. Es una feature nueva de cero, no un mock→real.

**Investigación previa:** confirmé el shape real (`{id, label, audioKey, order}`, sin relaciones anidadas en la respuesta) y que los permisos ya habían quedado resueltos con el mismo criterio que después usé en Setlists, sin que hiciera falta re-decidir nada: `POST` → `cancion:write`, `PATCH`/`DELETE` → `cancion:update`/`cancion:delete`, `GET` → `cancion:read`. Se reutilizó `src/lib/storage-client.ts` (subida vía URL firmada + progreso real por XHR) tal cual, sin tocarlo.

**Decisiones tomadas, dos tenían que confirmarse con Pablo antes de construir algo no pedido:**
- **Ubicación de la UI:** modal aparte ("Pistas adicionales"), abierto con un ícono nuevo por fila en "Escuchar y Subir" — no un acordeón inline (la tabla ya está apretada, sobre todo en mobile) ni una sub-sección del `UploadModal` existente (que es sobre metadata de la canción, no sobre este sub-recurso).
- **Reproducción simultánea con el audio principal — pregunta de producto, confirmada explícitamente por Pablo, no asumida:** reproducir una pista pausa el audio principal si estaba sonando (un solo audio a la vez en la app). Implementado sin agregar ninguna API nueva a `useApp`: si `isPlaying` es `true` al arrancar una pista, se llama `toggle()` una vez. **Gap menor conocido, no resuelto:** si el modal de pistas está abierto con una pista sonando y el usuario le pega al play del `MiniPlayer` (que sigue visible, pegado abajo, para la canción ya cargada), ambos audios sonarían a la vez — coordinar la dirección inversa es bastante más trabajo por un caso muy marginal (el modal tapa el listado; solo se dispara tocando específicamente el `MiniPlayer` con el modal todavía abierto).
- **Orden:** no se construyó reorder (no fue pedido). Las pistas se muestran en el orden que ya devuelve el backend (`ORDER BY order ASC`). Único default decidido: al subir una pista nueva se manda `order: pistasActuales.length` en vez de dejar que caiga en el default `0` del backend, que las dejaría todas empatadas.

**Combinación de permisos no verificada, mismo criterio que en Setlists — anotada, no descartada:** `cancion:delete` **nunca se había ejercido en el frontend antes de este ticket** (confirmé por grep: cero usos). Igual que con `setlist:write`/`setlist:update`, confirmé contra el seed real: los 4 roles demo llevan `cancion:write`/`cancion:update`/`cancion:delete` siempre juntos (Admin, Líder y Sudo tienen las cuatro acciones de `cancion`; Músico solo `read`) — ninguno los tiene desacoplados hoy. Si alguien crea desde Roles y Permisos un rol con `cancion:write` pero sin `cancion:delete` (o viceversa), ese escenario no fue probado con un usuario real.

**Detalle técnico:**
- Nuevo `src/features/canciones/lib/audio-validation.ts`: extrae la whitelist de tipos de audio y el límite de 20MB, que hasta ahora vivían duplicados dentro de `UploadModal` — se iban a triplicar con este ticket, así que se sacaron a un helper compartido (`validateAudioFile`) y `UploadModal` se actualizó para usarlo (sin cambiar su comportamiento).
- Nuevos `src/features/canciones/types/audio-track.ts` y `src/features/canciones/services/audio-tracks.service.ts` (`listBySong`, `create`, `remove`).
- Nuevo `src/features/musica/escuchar/components/AudioTracksModal.tsx`: lista + reproducción (un `<audio>` local al modal, no el `audioRef` global de `useApp`) + alta con barra de progreso + borrado, gateado por `can("editSongs")` (alta) y la nueva `can("removeAudioTrack")` (borrado) — un usuario sin esos permisos ve la lista y puede reproducir, sin ver el form ni el ícono de borrar.
- `EscucharPage.tsx`: ícono `Layers` nuevo por fila, visible para cualquiera que vea el listado (no gateado — ver la lista de pistas no requiere más que `cancion:read`, que ya hace falta para llegar a esta pantalla).
- `core/auth/auth-store.ts`: nueva `AppAction` `removeAudioTrack` → `cancion:delete`.

**Verificado con navegador real** (Playwright, con capturas): subidas 2 pistas con nombres distintos a "Océanos" ("Click y guía", "Solo bajo"), ambas aparecieron listadas. Reproducción confirmada de punta a punta (`readyState:4`, `currentTime` avanzando, sin error). Borrado de "Solo bajo": desapareció de inmediato y, tras un refresh real de la página (no solo estado de cliente), siguió sin aparecer — "Click y guía" sí persistió. Logueado como Joaquín (Músico, sin `cancion:write`/`cancion:delete`): ve la pista restante y puede reproducirla, pero no ve el form de alta ni el botón de borrar. Se borró la pista de prueba restante al terminar — "Océanos" quedó sin ninguna pista adicional, igual que las otras 20 canciones reales.

**Alcance respetado:** no se tocó `Song.audioKey`, `UploadModal` (salvo la extracción del helper de validación) ni `MiniPlayer` del flujo principal — la única interacción nueva con ese flujo es la llamada a `toggle()` para pausarlo. No se tocó Setlists, Equipo, Roles y Permisos, Anotaciones, Favoritos, login. No se arregló el bug de `playStats` en `POST /canciones`.

**Sin verificar:** el escenario de permisos desacoplados de arriba. El gap menor de reproducción simultánea en la dirección MiniPlayer→pista. Concurrencia de dos personas subiendo/borrando pistas de la misma canción a la vez.

---

## 2026-09-24 — Audio real: subida y reproducción (gap prioritario resuelto)

**Motivo de negocio:** desde el ticket de Canciones había quedado documentado como gap prioritario que "Escuchar y Subir" permitía dar de alta canciones pero no subir audio real — `StorageService.getDownloadUrl` estaba escrito pero no expuesto, y no había UI de carga de archivo. Este ticket lo cierra.

**Investigación previa:** `StorageService.getUploadUrl(folder, contentType)` ya existía (usado por `POST /storage/upload-url`), sin ninguna validación de tipo ni tamaño. `getDownloadUrl` existía pero sin controller. El DTO de canción ya aceptaba `audioKey?: string` — no hizo falta tocarlo.

**Flujo implementado (URL firmada, el binario nunca pasa por Nest):**
1. El cliente valida tipo (whitelist de audio) y tamaño (≤20MB) antes de pedir nada.
2. `POST /storage/upload-url` con `{folder:"audios", contentType}` — el backend valida `contentType` contra la misma whitelist **antes** de firmar nada (si no matchea, `400` con mensaje claro, nunca un error crudo de S3/MinIO).
3. El browser sube el binario directo a MinIO con esa URL, vía `XMLHttpRequest` (no `fetch`, que no expone progreso de subida) — barra de progreso real, no un spinner.
4. Recién con el `audioKey` confirmado, se manda el alta/edición de la canción (`POST`/`PATCH /canciones`).
5. Reproducción: `GET /storage/download-url?key=...` (nuevo endpoint, `getDownloadUrl` ya escrito) resuelto bajo demanda en `MiniPlayer` cuando cambia la canción actual — nunca precacheado al listar (las URLs firmadas expiran en 1h).

**Decisiones evaluadas explícitamente, no heredadas:**
- **`GET /storage/download-url` sin permiso especial, solo JWT** — confirmado antes de exponerlo así: los 4 roles del seed (incluido Músico) tienen `cancion:read`, `Song` no tiene owner ni flag de visibilidad, y `GET /canciones` no filtra por usuario. No existe ningún caso hoy donde alguien vea una canción en el listado pero no debería poder escucharla — quien puede verla, puede reproducirla. Duplicar `cancion:read` como gate acá sería redundante, no más seguro.
- **Límite de 20MB: solo client-side, y esto tiene una implicancia real, no una limitación abstracta.** Un `PutObjectCommand` firmado así no lleva restricción de tamaño — **cualquiera con las devtools puede editar el `File` antes de la subida o pegarle directo a la URL firmada con un archivo más grande, y el límite de 20MB no lo va a detener.** Hacerlo cumplir de verdad requeriría cambiar a un presigned POST con política `content-length-range`, cambio de arquitectura fuera de alcance para esta app interna de una iglesia. Se acepta el riesgo explícitamente: no hay un actor malicioso realista en este contexto, pero quede escrito que no es una barrera de seguridad.
- **Cierre del modal a mitad de subida cancela, no sigue en segundo plano** — no hay infraestructura de tareas en background en la app, y el `audioKey` recién se manda al backend después de que la subida terminó con éxito, así que cancelar nunca deja una canción con un audio a medio subir. `AbortController` en un `useEffect` de desmontaje cubre también el caso de navegar a otra pantalla sin pasar por el botón de cerrar.
- **Un solo `UploadModal` con `song?: Song` opcional, no dos componentes separados** (a diferencia de Equipo, donde alta y edición sí tenían flujos realmente distintos — contraseña generada vs. no). Acá es el mismo formulario completo en ambos casos, solo cambia el submit (`POST` vs `PATCH`) y la precarga.

**Feature nueva agregada de paso, documentada como tal:** `EscucharPage` no tenía ningún botón de editar una canción existente — se agregó un ícono de lápiz por fila (gateado por `can("editSongs")`) porque la tarea pedía explícitamente poder subir audio "al dar de alta **o editar**", y no había ningún punto de entrada para lo segundo.

**Bugs de infraestructura/backend descubiertos de paso (no introducidos por este ticket, bloqueaban su verificación):**
1. **El bucket de MinIO nunca fue creado** — ni `docker-compose.yml` ni ningún script lo hacían. Nadie lo había notado porque hasta este ticket nadie había intentado subir un archivo real (todas las canciones tenían `audioKey: null`). `getUploadUrl()` firmaba una URL perfectamente válida contra un bucket inexistente, y el `PUT` real a MinIO devolvía 404. Se arregló agregando un chequeo idempotente en `StorageService.onModuleInit()` (`HeadBucketCommand`, y si no existe, `CreateBucketCommand`) — así cualquier entorno nuevo (clonar + `docker compose up`) funciona sin un paso manual extra, sin agregar un contenedor `mc` aparte. No es fatal si falla al bootear (solo loggea un warning).
2. **La respuesta de `POST /canciones` (alta) no incluye `playStats`** — a diferencia de `GET /canciones`, que sí la carga. Al probar el alta real por primera vez con el flujo completo (audio + form), el frontend crasheaba en `mapSong` al hacer `.map()` sobre `undefined`. Es un bug real del `create()` del backend de Canciones (`songRepo.save()` no recarga esa relación), pero **Canciones estaba fuera de alcance en este ticket** — se corrigió únicamente en el mapeo del frontend (`raw.playStats ?? []`), sin tocar el backend de Canciones. Queda pendiente para quien toque ese módulo de nuevo.

**Detalle técnico:**
- `types/song.ts`: `audioUrl: string` → `audioKey: string | null` (ya no se inventa una URL vacía; se guarda la key cruda, honesto con lo que realmente es).
- Nuevo `src/lib/storage-client.ts` (`getUploadUrl`, `getDownloadUrl`, `uploadFileWithProgress` con XHR) — vive en `lib/` por ser infraestructura transversal, no una entidad de dominio.
- `songs.service.ts`: `mapSong` ya no fabrica `audioUrl`; nuevo `SongsService.updateSong(id, dto)`.
- `useApp.tsx`: nuevo `updateSong(song)` (reemplazo local, mismo patrón que `addSong`).
- `UploadModal.tsx`: prop `song?: Song`, campo de audio real con validación de tipo/tamaño, barra de progreso, cancelación por `AbortController`.
- `EscucharPage.tsx`: botón "Editar" por fila.
- `MiniPlayer.tsx`: resuelve `getDownloadUrl` bajo demanda por canción; sin audio (`audioKey: null`) sigue sin sonar, silenciosamente, igual que antes de este ticket.

**Verificado con navegador real** (Playwright, con capturas): archivo no-audio (`.png` renombrado) rechazado con el mensaje claro **antes** de pegarle a MinIO. Archivo `.wav` real (2 segundos, generado localmente) subido con barra de progreso, canción creada con `audioKey` real persistido. Reproducción confirmada de punta a punta: `audio.readyState === 4` (`HAVE_ENOUGH_DATA`), `currentTime` avanzando hasta el final del clip sin ningún error — no un `<audio>` con `src` vacío. Repetí el mismo flujo editando una canción **existente** ("Bendito El Que Viene"): mostró "Todavía sin audio cargado", se le subió el `.wav`, quedó "Ya tiene audio cargado", y se reprodujo igual de bien. Confirmé que canciones con `audioKey: null` siguen sin sonar, sin ningún error visible (mismo comportamiento tolerante de antes). Al terminar, se revirtió `audioKey` de "Bendito El Que Viene" a `null` y se borraron todas las canciones de prueba creadas durante la verificación — las 21 canciones reales quedaron exactamente como estaban, todas con `audioKey: null`.

**Alcance respetado:** no se tocó multitracks, Setlists, Equipo, Roles y Permisos, Anotaciones, Favoritos ni login.

**Sin verificar:** comportamiento en una red realmente lenta/inestable (el ambiente de prueba es local, la barra de progreso se probó pero no bajo condiciones de red adversas). Múltiples subidas concurrentes desde dos sesiones distintas.

---

## 2026-09-24 — Fix: `DELETE /setlists/:id` respondía 500 (backend)

**Motivo:** bug real encontrado en el ticket anterior al limpiar datos de prueba — `DELETE /setlists/:id` devolvía 500 para cualquier setlist con items (todos, porque `items` no puede estar vacío al crear).

**Causa confirmada (no asumida por el resumen del ticket anterior):** `SetlistsService.remove()` llama `this.setlistRepo.softRemove(setlist)` con `setlist.items` ya cargado. `Setlist.items` estaba declarado `@OneToMany(..., { cascade: true })`, y `cascade: true` en TypeORM habilita los cinco tipos de cascada, incluido `"soft-remove"`. Al hacer `softRemove()` del padre, TypeORM intenta cascadear el soft-remove a cada `SetlistItem`, que no extiende `BaseAuditEntity` (no tiene `fecha_hora_baja`) — de ahí el 500 exacto (`Entity "SetlistItem" does not have delete date columns`).

**Decisión evaluada — dos caminos, elegido el de borrado físico de items:**
1. `SetlistItem` pasa a extender `BaseAuditEntity` (requiere migración).
2. **(Elegido)** La baja de un `Setlist` borra físicamente sus items (`remove()`/`delete()`, no soft-delete) y deja el `Setlist` en sí con baja lógica.

Comparé contra el resto del modelo antes de elegir: `Song` (con `BaseAuditEntity`, usa `softRemove()`) tiene `AudioTrack`/`SongPlayStat` como `@OneToMany` **sin cascade** — sus hijos quedan huérfanos-pero-intactos al borrar la canción. `AudioTracksService`, `RolesService` y `FavoritesService` usan `remove()` (borrado físico) porque sus entidades no tienen valor histórico propio ni extienden `BaseAuditEntity`. Confirmé por grep que **nada en el backend ni en el frontend consulta `SetlistItem` fuera de a través de su `Setlist` padre** — no hay reporte ni estadística que dependa de un item de setlist sobreviviendo a la baja de su setlist (`SongPlayStat`, que sí importa para Estadísticas, cuelga de `Song`, rama del modelo completamente distinta, sin relación con `Setlist`/`SetlistItem`). Agregar `BaseAuditEntity` a una entidad que nunca se consulta por sí sola ni se muestra en ningún lado como "dada de baja" es complejidad y migración sin ningún consumidor real — se eligió el borrado físico.

**Implementación (sin migración, sin cambio de schema):**
- `Setlist.items`: `cascade: true` → `cascade: ["insert", "update"]`. Esto es lo que arregla la causa raíz: sin este cambio, aunque se borren los items a mano antes, TypeORM seguiría intentando cascadear soft-remove sobre lo que quede en `setlist.items` en memoria. `create()`/`update()` no se vieron afectados porque ambos dependen únicamente de la cascada de `"insert"` (items siempre son instancias nuevas al guardar), nunca de `"remove"`/`"soft-remove"`.
- `SetlistsService.remove()`: agrega `await this.setlistItemRepo.delete({ setlist: { id } })` antes del `softRemove(setlist)` — mismo idioma que ya usaba `update()` para reemplazar items, no algo nuevo.

**Por qué `team` (M:N con `setlist_team_members`) nunca corrió el mismo riesgo — verificado, no asumido:** `Setlist.team` es un `@ManyToMany(() => User)` **sin ninguna opción de `cascade`** (default `false` en TypeORM cuando no se especifica). Un `ManyToMany` con cascade habilitado cascadearía hacia la entidad relacionada (`User`), no hacia la tabla de join — es decir, si `team` tuviera `cascade: true`, `softRemove(setlist)` intentaría soft-borrar a los `User` del equipo (que sí extienden `BaseAuditEntity`, así que ni siquiera explotaría de la misma forma, pero sería gravísimo: daría de baja usuarios reales solo por haber estado en el equipo de un setlist borrado). Como no hay cascade configurado, TypeORM no intenta ninguna operación sobre `User` ni sobre la tabla de join al hacer `softRemove()` del setlist — simplemente no toca nada de esa relación. Lo confirmé de forma empírica, no solo leyendo el código: creé un setlist de prueba con dos usuarios en el equipo, lo borré con el endpoint ya arreglado, y en la base real: el setlist quedó con `fecha_hora_baja` seteada, sus `setlist_items` quedaron en 0 filas (borrado físico correcto), las 2 filas de `setlist_team_members` **siguieron existiendo** (huérfanas, no se tocaron), y los 2 `User` referenciados siguieron con `fecha_hora_baja` en `null` — completamente intactos.

**Observación menor (no bug), para dejar anotada:** las filas de `setlist_team_members` de un setlist dado de baja quedan huérfanas para siempre (no se limpian, igual que `song_tags` cuando se borra una canción). Es inofensivo hoy porque nada las consulta directamente. Si en el futuro alguien arma un conteo tipo "en cuántos setlists participó este usuario" sumando filas de `setlist_team_members` sin hacer join contra `setlists` y filtrar `fecha_hora_baja IS NULL`, el número va a incluir setlists ya borrados — dejar esto anotado para esa eventual estadística.

**Verificado contra la base real:** creé un setlist de prueba con equipo asignado y un item, confirmé el estado antes de borrar (setlist activo, 1 item, 2 filas de team), llamé `DELETE /setlists/:id` real → **200**, no 500. Confirmé después: `fecha_hora_baja` seteada en el setlist, 0 filas en `setlist_items`, 2 filas huérfanas en `setlist_team_members`, los 2 usuarios sin ningún cambio. Repetí `PATCH /setlists/:id` (reemplazo de items) sobre un segundo setlist de prueba para confirmar que la cascada de `"insert"` sigue funcionando sin regresión — devolvió 200 con el item actualizado. `GET /setlists` no lista ninguno de los dos setlists borrados; `GET /setlists/:id` de uno de ellos devuelve 404. No se tocó "Culto de prueba" (el setlist real preexistente); los dos setlists de prueba de esta verificación quedaron dados de baja lógica, que es exactamente el estado correcto en el que deben quedar (no hizo falta limpieza manual por SQL esta vez).

**Alcance respetado:** no se agregó botón de borrar en la UI (queda para un ticket aparte). No se tocó Canciones, Equipo, Roles y Permisos, Anotaciones, Favoritos, login, ni el resto de la lógica de Setlists ya conectada.

**Sin verificar:** el endpoint de borrado sigue sin tener ninguna UI que lo dispare — este ticket fue exclusivamente el backend.

---

## 2026-09-24 — Setlists conectado al backend real, tablas de alias eliminadas (frontend)

**Motivo de negocio:** Setlists era el último módulo mockeado. Pablo pidió conectarlo por completo — próximos + historial, detalle con items ordenados, alta/edición, drag & drop, equipo asignado, tonalidad por item — y **eliminar las dos tablas de alias temporales** (`MOCK_USER_ID_TO_EMAIL`, `MOCK_SONG_ID_TO_TITLE`) que se habían ido extendiendo en los tickets de Equipo y Canciones, ya que Setlists era lo único que todavía dependía de ellas.

**Investigación previa:** `POST /setlists` crea todo junto en una sola llamada (setlist + items + team anidados en el mismo body) — no hay que crear el setlist primero y agregar items después. El backend asigna `position` automáticamente como el índice del array de `items` que se manda; el cliente nunca envía `position`. No existe ningún endpoint de "solo reordenar" ni de "un item a la vez": el único camino para persistir un reorder es `PATCH /setlists/:id` con el array `items` completo (el service real borra todos los `SetlistItem` del setlist y los recrea con `position = índice`). También confirmé que el backend no garantiza el orden de `items` por `position` en la respuesta de lectura — se vio en datos reales (`position: 1` antes que `position: 0`), así que el frontend ordena siempre client-side después de cada fetch.

**Tablas de alias eliminadas por completo, no solo dejadas de usar:** se borraron `buildMockIdAlias`, `remapSetlists` y sus dos tablas fuente de `useApp.tsx`/`mocks/data.ts`. Con `setlists` ahora real, **`mocks/data.ts` quedó sin ningún export** — se borró el archivo entero (y la carpeta `mocks/`). No queda ningún mock en la aplicación.

**Reorder — comportamiento ante fallo, definido explícitamente:** cada cambio (mover un item, cambiar su tonalidad, sacar una canción) dispara de inmediato un `PATCH` real con el setlist completo — optimista en el cliente, pero persistiendo ya mismo, nunca diferido. Si el `PATCH` falla, `useApp.updateSetlist` revierte el array de setlists al estado previo a la operación y `SetlistDetail` muestra un banner de error inline ("No se pudo guardar el cambio — se revirtió al último estado guardado"). Nunca queda un cambio visualmente aplicado pero no persistido sin avisar — que era el requisito explícito de este ticket.

**Feature nueva agregada de paso, no un ajuste técnico — el multi-select de equipo en `NewSetlistModal`:** antes de este ticket, el modal de alta no tenía ningún selector de equipo: hardcodeaba `teamIds: [currentUser.id]` (el creador quedaba como único integrante, sin forma de agregar a nadie más desde la UI). Se agregó un multi-select real de integrantes activos porque, si no, no había manera de verificar "equipo asignado contra el backend real" — el pedido explícito de este ticket — con datos reales. No es una consecuencia automática de conectar el backend, es una pieza de UI que no existía y se construyó para que hubiera algo concreto que probar.

**Detalle técnico:**
- Nuevo `features/musica/setlists/services/setlists.service.ts`: `listAll()`, `createSetlist(input)`, `updateSetlist(id, input)`, con el mapeo real→frontend (`leader.id`→`leaderId`, `team[].id`→`teamIds`, `items[].song.id`→`songId`, ordenado por `position`) — `SetlistCard`, `SetlistDetail`, `NewSetlistModal` y `pdf.ts` no necesitaron tocarse más allá de lo listado abajo, porque siguen consumiendo el mismo `Setlist`/`SetlistItem` de siempre.
- `useApp.tsx`: `setlists` pasa a fetch real con `loading/ready/error` (mismo patrón que songs/users). `updateSetlist` ahora devuelve `Promise<void>` (antes era síncrono) para que `SetlistDetail` pueda esperar el resultado real y mostrar el error si corresponde.
- Nuevas `AppAction`: `editSetlist`→`setlist:update` (reemplaza a `createSetlist` como gate de edición/reorder en `SetlistDetail` — antes se reusaba el permiso de creación para editar, que era semánticamente incorrecto aunque funcionara igual en la práctica) y `deleteSetlist`→`setlist:delete` (sin uso todavía, no hay botón de borrar setlist en la UI).
- **Combinación no verificada, dejada explícita:** hoy `setlist:write` y `setlist:update` viajan siempre juntos en los tres roles del seed (Admin y Líder tienen los cuatro permisos de `setlist`, Músico ninguno salvo `read`) — nunca se probó qué pasa si alguien desacopla estos permisos desde Roles y Permisos (por ejemplo, un rol con `setlist:write` pero sin `setlist:update`, que podría crear setlists pero no editarlos, o viceversa). El código ya distingue ambos permisos correctamente a nivel de gate, pero ese escenario concreto no se ejercitó con un usuario real.
- Corregido de paso el mismo patrón de bug de loading que ya había aparecido en `InicioPage`/`AcordesPage`: `SetlistsPage` no crasheaba con `setlists` vacío (ya tenía `EmptyState`), pero mostraba "No hay servicios agendados" por un instante antes de que terminara el fetch real — un falso vacío, no un crash. Se agregó `setlistsLoadState` con skeleton, mismo criterio que el resto de los módulos ya conectados.

**Bug de backend descubierto de paso, no arreglado (fuera de alcance, sin UI que lo dispare):** `DELETE /setlists/:id` devuelve 500 (`Entity "SetlistItem" does not have delete date columns`) para cualquier setlist con items — que son todos, porque `items` no puede estar vacío al crear. `Setlist.items` tiene `cascade: true` y el service llama `softRemove()`, que intenta soft-borrar en cascada los `SetlistItem`, pero esa entidad no extiende `BaseAuditEntity` (no tiene `fechaHoraBaja`). Nunca se manifestó antes porque no hay ningún botón de borrar setlist en la UI — lo encontré al intentar limpiar datos de prueba por API al final de este ticket y tuve que borrar directo por SQL. Lo dejo documentado en vez de arreglarlo porque no estaba en el alcance de este ticket y no lo dispara ningún flujo real hoy.

**Verificado con navegador real** (Playwright, con capturas): creé un setlist nuevo con dos canciones reales, tonalidad de un item distinta a su tonalidad original (Océanos: G→F#), y equipo asignado (Sofía como líder + Joaquín agregado desde el multi-select nuevo). Reordené los items con drag & drop. Navegué de nuevo a `/setlists` (equivalente a un refresh real — `SetlistsPage` guarda la selección en estado de componente, no en la URL, así que un F5 literal siempre vuelve al listado; comportamiento preexistente, no introducido acá) y confirmé que el orden nuevo, la tonalidad F# y el equipo persistieron contra la base real. Confirmé que el único setlist real preexistente ("Culto de prueba", de un ticket anterior) sigue mostrando nombres correctos de canciones e integrantes — no tenía ningún ID mock suelto, así que no hubo nada que migrar ni ocultar. Limpié los dos setlists de prueba al final (por SQL directo, ver bug de arriba) para no dejar la demo con basura.

**Sin verificar:** el escenario de permisos desacoplados de arriba. El borrado de un setlist desde la UI (no hay botón, y el endpoint real está roto — ver bug). Concurrencia de dos personas reordenando el mismo setlist a la vez.

---

## 2026-09-24 — Canciones, Anotaciones y Favoritos conectados al backend real (frontend)

**Motivo de negocio:** los tres módulos que dependen únicamente de `Song` y `User` (ambos ya reales desde tickets anteriores) seguían mockeados. Pablo pidió conectarlos y eliminar sus mocks por completo, mismo criterio que Roles y Permisos y Equipo.

**Investigación previa:** confirmé contra el backend real que `GET /canciones` pagina (`{data,total,page,limit}`, no un array plano — hoy hay **21 canciones reales**, no 20: las 20 del seed + una de prueba de un ticket anterior de `AudioTrack`), que `tags` viene como `{id,valor}[]` y `playStats` como `{month,plays}[]` (no un mapa), y que `Favorite`/`Annotation` tienen shapes propios (`GET /favoritos` → `string[]` de songIds nomás, `GET /anotaciones?songId=` → objetos con `author` completo pero sin `song`). `AudioTrack` (multitracks) ya está construido en el backend de punta a punta, pero el frontend nunca tuvo ninguna UI para eso — no hay mock que reemplazar, sería una pantalla nueva de cero, así que queda fuera de este ticket.

**Gap funcional prioritario, no nota al pie:** después de este ticket, "Escuchar y Subir" permite dar de alta canciones reales (título, artista, tono, BPM, duración, letra ChordPro, temas) pero **no subir audio real todavía**. `StorageService.getDownloadUrl(key)` está escrito en el backend pero no está expuesto por ningún controller, y no existe ninguna UI de selección/carga de archivo (el campo de audio del modal de alta es un placeholder deshabilitado con una nota explícita). Esto es candidato directo para el próximo ticket: expone un endpoint sobre `getDownloadUrl`, agrega el flujo real de upload (ya existe `POST /storage/upload-url` con URL prefirmada de S3/MinIO, solo falta la UI que lo use) y resuelve `audioKey → URL reproducible` en el `MiniPlayer`. Hoy las 21 canciones reales tienen `audioKey: null`, así que tampoco había nada que reproducir para verificar este flujo aunque se resolviera acá.

**Detalle técnico:**
- Nuevos `features/canciones/services/{songs,annotations,favorites}.service.ts`, cada uno con su propio mapeo del shape real del backend al `Song`/`Annotation` que ya consumía toda la UI. Esto evitó tocar `EstadisticasPage`, `EscucharPage`, `LetrasPage`, `FavoritosPage`, `MiniPlayer`, `SetlistCard`/`SetlistDetail` — todos siguen leyendo el mismo shape de siempre (`tags: string[]`, `audioUrl`, `playsByMonth: Record<mes,plays>`), normalizado en un solo punto de entrada.
- `canEditAnnotation` resuelto de raíz (ya no compara `r.name === "Admin" || "Líder"`): ahora es `isOwner ? can("editOwnAnnotation") : can("editAnyAnnotation")`, dos `AppAction` nuevas mapeadas a `anotacion-propia:update`/`anotacion:update` — el mismo criterio que usa `AnnotationsService.assertCanEdit()` del lado backend. Busqué en todo el frontend: era la única comparación por nombre de rol que quedaba.
- El input de "Publicar" anotación ahora está gateado por `hasAnyPermission(["anotacion:write","anotacion-propia:write"])` (agregado a `authStore` para este caso puntual de OR entre dos permisos) — antes cualquiera veía el input sin chequeo y el 403 real del backend llegaba recién al enviar.
- `toggleFavorite` pasa de `localStorage` a `POST /favoritos/:songId/toggle` real (por-usuario en el server), con actualización optimista y rollback si la llamada falla.
- `UploadModal` (alta de canción) se extendió con los campos que pide el DTO real y que el mock nunca necesitó: BPM (con ayuda explicando qué es), duración en minutos+segundos (con ayuda explicando para qué se usa), y letra en ChordPro (con ayuda de la sintaxis) — sin estos tres campos el alta real no tenía con qué completar `CreateSongDto`.
- **Tabla de alias temporal extendida:** ahora cubre usuarios (de antes) *y* canciones (`MOCK_SONG_ID_TO_TITLE` en `mocks/data.ts`, matcheando por título — los 20 títulos del seed coinciden 1:1 en orden con los del mock). Sigue siendo un puente temporal para lo único que queda mockeado (`setlists`, que referencia IDs `s1..s20`/`u1..u8` fijos) y se elimina por completo el día que Setlists se conecte al backend real — no antes.
- Se descubrió y corrigió de paso un bug de orden de carga: varias páginas (`InicioPage`, `AcordesPage`) asumían `songs`/`setlists` no vacíos porque el mock siempre tenía datos disponibles sincrónicamente; con el fetch real hay una ventana donde están vacíos mientras cargan. Se agregaron guards de loading (con fallback a `Skeletons`) — en `AcordesPage` los hooks se mantienen incondicionales (regla de hooks) y el guard se aplica solo en el return final.

**Verificado con navegador real** (Playwright, con capturas): listado de "Escuchar y Subir" mostrando exactamente **21 canciones reales** (no 20 — confirmé el motivo). Favorito marcado, página refrescada, favorito seguía activo (confirmado contra `GET /favoritos` real). Anotación creada como Sofía (Líder), visible con botón de editar para ella; logueada como Joaquín (Músico), ve la misma anotación de Sofía con candado (no editable) y sí puede editar la suya propia. Acordes: transposición (+2 semitonos, G→A), zoom (17px→19px) y modo "En vivo" probados sobre una canción real, sin tocar `chords.ts`/`ChordSheet.tsx`. Se limpiaron al final los datos de prueba (favoritos de Martín, anotación de prueba de Sofía) para no dejar la demo distinta de como estaba.

**Sin verificar:** la reproducción real de audio (no hay ninguna canción con `audioKey` cargado hoy, ver gap arriba). Concurrencia de dos personas editando anotaciones de la misma canción a la vez.

---

## 2026-09-24 — Equipo y Roles: ABM real de usuarios (backend + frontend)

**Motivo de negocio:** el módulo "Equipo y Roles" seguía 100% mockeado (usuarios hardcodeados en `mocks/data.ts`). Pablo pidió convertirlo en un ABM real, con el mismo criterio de reemplazo total ya usado en login y en Roles y Permisos, resolviendo de paso el hueco funcional documentado en el ticket anterior (un rol nuevo no se le podía asignar a nadie desde el frontend).

**Investigación previa (antes de escribir código):** el backend real ya tenía **todo** el CRUD de `/equipo` (`GET`, `GET /:id`, `POST`, `PATCH`, `DELETE`) construido en una sesión anterior pero nunca conectado al frontend, incluyendo baja lógica real vía `BaseAuditEntity.fechaHoraBaja`/`softRemove()`. `POST/DELETE /equipo/:userId/roles/:roleId` (asignar/quitar rol) también ya existía. Este ticket fue, en su gran mayoría, conectar frontend a algo que ya estaba construido — el único cambio de backend fue agregar `?incluirBajas=true` a `GET /equipo` (usa `withDeleted` de TypeORM) para poder resolver nombres de gente dada de baja en setlists viejos. **Cero migraciones nuevas.**

**Decisiones de diseño:**
- **Contraseña inicial generada por el sistema** (`crypto.getRandomValues` en el cliente, 12 caracteres), nunca tipeada por el admin. Va en el mismo campo `password` que ya pedía `CreateUserDto` — cero cambio de backend. Se muestra una única vez en un modal post-alta con botón "Copiar" y aviso de que no se vuelve a mostrar; no se loguea ni se persiste en ningún lado del cliente.
- **Usuario dado de baja referenciado en un setlist/anotación vieja:** se sigue mostrando su nombre (no "Usuario eliminado" — no está eliminado, está de baja, mismo criterio semántico de `fechaHoraBaja`), con una etiqueta "Dado de baja" en `SetlistDetail.tsx` reemplazando su `ministryRole`. En el listado de Equipo, los dados de baja quedan ocultos detrás de un toggle "Mostrar dados de baja"; si se muestran, aparecen atenuados y sin acceso a edición.
- **Roles del sistema en el editor de perfil:** al ser ahora M:N, es un multi-select contra `GET /roles` que, al guardar, hace el diff contra los roles actuales del usuario y llama `POST`/`DELETE /equipo/:userId/roles/:roleId` por cada cambio (no hay endpoint bulk). Si el admin tiene `equipo:update` pero no `rol:write`/`rol:delete`, puede editar el perfil pero el bloque de roles queda deshabilitado.
- **Cambio de la propia contraseña por el usuario logueado:** fuera de alcance, queda para un ticket de pantalla de perfil/cuenta aparte.

**Problema encontrado y resuelto (no estaba en el pedido original, pero rompía la app si no se tocaba):** `setlists`/`annotations` siguen 100% mockeados con IDs fijos `"u1".."u8"` (`teamIds`, `leaderId`, `authorId`), que antes coincidían con los IDs del mock `members`. Al pasar `Equipo` a usuarios reales (UUIDs de Postgres), esos IDs dejaban de matchear y todo el equipo asignado de los setlists mockeados se rompía. Solución: `useApp.tsx` arma, al cargar los usuarios reales, una tabla de alias `id-mock → id-real` matcheando por email (`MOCK_USER_ID_TO_EMAIL` en `mocks/data.ts`, con los mismos 8 emails del seed) y traduce los IDs de `mockSetlists`/`mockAnnotations` al cargarlos en el estado. **Esto es un puente temporal, no una solución permanente**: debería eliminarse por completo el día que Setlists/Anotaciones se conecten al backend real (ahí esos módulos dejan de tener IDs propios y usan los IDs reales directamente desde su propia API, sin necesidad de ningún alias).

**Detalle técnico:**
- `types/user.ts`: `role: SystemRole` (enum fijo de 3 valores) → `roles: UserRole[]` + `fechaHoraAlta`/`fechaHoraBaja` (espejo exacto de la entidad real, no un DTO recortado — así se descubrió que el campo se llama `fechaHoraAlta`, no `joinedAt` como tenía el mock).
- `RoleBadge` (`ui-bits.tsx`) dejó de ser un mapa cerrado de 3 roles: ahora renderiza uno o más badges reales, color por hash del nombre sobre una paleta fija (para no tener que tocar el componente cada vez que se crea un rol nuevo desde Roles y Permisos), con estado "Sin rol" para 0 roles.
- Nuevo `features/equipo/services/equipo.service.ts` (mismo patrón que `roles.service.ts`): `listMembers(incluirBajas?)`, `createMember`, `updateMember`, `removeMember`, `assignRole`, `unassignRole`.
- `useApp.tsx`: `users` pasa de `useState(members)` a un fetch real (`EquipoService.listMembers(true)`, siempre con bajas incluidas para poder resolver referencias históricas) con estado `loading`/`ready`/`error` y `reloadUsers()`. Se sacó el bridge por email que existía para `currentUser` desde el ticket de login (ya no hace falta: `users` y `authUser` comparten el mismo id real).
- `canEditAnnotation` se adaptó al nuevo shape (`currentUser.roles.some(r => r.name === "Admin" || r.name === "Líder")` en vez de comparar `currentUser.role`). **Esto no resuelve la deuda ya documentada de esa función, la vuelve más frágil todavía**: compara por nombre de rol en vez de por el permiso real `anotacion:update`/`anotacion:delete`, así que si alguien renombra el rol "Admin" o "Líder" desde la pantalla de Roles y Permisos, este chequeo deja de matchear y falla silenciosamente (deja de dejar editar a quien debería poder). Anotaciones sigue siendo un módulo mockeado y la solución de fondo (migrar a permisos reales) sigue fuera de alcance.
- `Sidebar`: el badge del usuario logueado pasa a leer `currentUser.roles` real en vez del mock — esto resuelve el hueco documentado en los dos tickets anteriores (Ana ahora se ve como "Sudo" en el Sidebar, no "Músico").
- Nuevos `AppAction`: `editTeamMember` (`equipo:update`), `removeTeamMember` (`equipo:delete`), `assignRole`/`unassignRole` (`rol:write`/`rol:delete`).

**Verificado con navegador real** (Playwright, con capturas): alta de un usuario nuevo con contraseña generada visible una única vez en el modal, login exitoso con esa contraseña generada. Edición de rol de Diego Sosa (agregado "Líder" además de "Músico"), guardado, verificado en la tarjeta. Dado de baja a Diego Sosa: confirmado que ya no puede loguearse (`401 Credenciales inválidas`, TypeORM excluye soft-deleted del login por defecto) y que sigue apareciendo en el detalle del setlist "Culto Domingo — Cielos Abiertos" con la etiqueta "Dado de baja" en vez de su `ministryRole`. Badge de Ana Ferrari confirmado como "Sudo" tanto en el listado de Equipo como en el Sidebar. Joaquín (sin `rol:write`/`equipo:update`) confirmado sin botón "Editar" visible en el perfil de otro integrante. Se revirtieron a mano, al terminar, los efectos secundarios de la propia verificación (Diego restaurado a activo/Músico, cuentas de prueba dadas de baja) para no dejar la demo en un estado distinto al esperado.

**Sobre "próximo login" vs. inmediato:** cambiar los roles de un usuario ya logueado en otra sesión **no** le cambia los permisos hasta que vuelva a loguearse — el JWT embebe `permissions` al momento del login (`AuthService.login`) y no hay endpoint de refresh (deuda ya documentada desde el ticket de login). No se implementó ningún mecanismo nuevo para esto, se mantiene el comportamiento existente.

**Sin verificar:** actualización de perfil (nombre/ministryRole/instrumentos) sin tocar roles — se ejercitó el flujo de guardado pero no se verificó explícitamente con un refresh de página después. Concurrencia de dos admins editando los roles del mismo usuario a la vez (el diff de `assignRole`/`unassignRole` no tiene ningún manejo de conflicto).

---

## 2026-09-24 — Conexión real de la pantalla "Roles y Permisos" (frontend)

**Motivo de negocio:** la pantalla de Roles y Permisos seguía mockeada desde el ticket original. Pablo pidió conectarla al backend real, eliminando el mock por completo (sin fallback, sin convivencia) — mismo patrón de reemplazo ya usado en el ticket de login.

**Alcance:** exclusivamente esta pantalla (`features/roles-permisos/`). No se tocó login/`AuthGate`, no se implementó asignación de roles a usuarios (ver hueco funcional abajo), y el badge del Sidebar quedó **explícitamente sin resolver** — es un mock separado (`members` en `mocks/data.ts`, con su propio campo `role` fijo), compartido con `EquipoPage`/`MemberModal`/`InicioPage`, no con esta pantalla. Conectarlo implica el módulo Equipo completo y es un ticket aparte.

**Shapes reales confirmados contra el backend antes de escribir el service** (no asumidos del diseño original):
- `GET /permisos` → `Array<{ resource, permissions: string[] }>`, sin wrapper de paginación — coincide con el diseño original.
- `GET /roles` → `Array<{ id, name, permissionsCount }>`, array plano.
- `GET /roles/:id/permisos` → `string[]` — **endpoint separado por rol**, no viene incluido en `GET /roles`. Esto cambió el diseño de datos respecto al mock (que tenía un único mapa `Record<roleId, string[]>` en memoria): ahora cada `RoleCard` pide sus propios permisos al expandirse por primera vez, sin ningún estado compartido entre tarjetas.
- `POST /roles` → devuelve `{ id, name }`, **sin** `permissionsCount` (el frontend asume 0 al insertarlo localmente en la lista).
- `PATCH /roles/:id/permisos` → devuelve `string[]` (el set que quedó guardado).

**Detalle técnico:**
- `features/roles-permisos/types/role.ts` (nuevo, reemplaza al `src/types/role.ts` global — ya no lo usaba nada fuera de esta feature) y `features/roles-permisos/services/roles.service.ts` (wrapper fino sobre el mismo `apiRequest` del ticket de login, sin tocarlo).
- `RoleCard` ya no recibe el mapa completo de permisos por props: al expandirse por primera vez pide `GET /roles/:id/permisos` y guarda su propio estado de carga/guardado. Al guardar, la página padre solo actualiza el `permissionsCount` de ESE rol en la lista (`.map()` puntual, nunca un refetch completo de `/roles`) — así, tener otra tarjeta expandida con cambios sin guardar y guardar una no la toca ni la resetea (se verificó con dos tarjetas expandidas a la vez).
- `lib/permissions.ts`: se sacó el catálogo mock (`CRUD_RESOURCES`/`CRUD_ACTIONS`/`PERMISSION_CATALOG`/`crudPermission`) — el catálogo real viene siempre de `/permisos`. Quedaron `resourceLabel()`/`actionLabel()` (antes `Record` tipados) como funciones con fallback al string crudo, porque ya no hay garantía en compile-time de qué recursos existen.
- `useApp.tsx`: se sacaron `roles`, `rolePermissions`, `addRole`, `updateRolePermissions` de `AppState` sin dejar rastro — nada más los consumía.
- El gate `can("manageRoles")` no necesitó ningún cambio: ya delegaba en el `useAuth()` real desde el ticket de login (`can: canReal` en `useApp.tsx`). Este ticket solo conectó los *datos* de la pantalla, el *acceso* a la pantalla ya era real.

**Hueco funcional conocido, no solo alcance recortado:** hasta que exista una pantalla de asignación de roles a usuarios (probablemente en Equipo, ver `POST/DELETE /equipo/:userId/roles/:roleId` que el backend ya expone pero el frontend no consume), **cualquier rol nuevo creado desde esta pantalla no se le puede asignar a nadie desde el frontend**. Sirve para definir el set de permisos de un rol, pero conectarlo a una persona real hoy solo se puede hacer pegándole directo a la API (como se hizo a mano para Sudo→Ana en el ticket anterior). No es una limitación de diseño a propósito, es una pieza que todavía no se construyó.

**Verificado con navegador real** (Playwright, con capturas): login como Martín (Admin) mostrando las 4 tarjetas reales — Admin, Líder, Músico y Sudo con sus 28 permisos, **sin ningún caso especial en el código** para mostrar Sudo (el diseño por catálogo genérico funcionó tal cual). Rol nuevo creado ("Prueba QA") mostrando "0 permisos" en la tarjeta colapsada antes de expandirla, no un texto raro. Edité los permisos de Líder (tildé `estadisticas:write`), guardé, **refresqué la página entera**, y confirmé que el cambio persistió contra la base real (16 → 17 permisos, checkbox tildado tras el reload) — no era solo un cambio visual que se perdía al recargar. Revertí ese cambio de prueba y borré el rol "Prueba QA" al final para no dejar basura en la base. Login como Joaquín (Músico) confirmando que sigue viendo "Sección restringida", ahora con el gate real de punta a punta.

**Sin verificar:** el borrado de un rol desde la UI (no hay botón de eliminar en el diseño de esta pantalla; se probó el `DELETE` directo contra la API solo para la limpieza post-test, no a través de la pantalla). Tampoco se probó qué pasa si dos personas editan el mismo rol al mismo tiempo desde dos sesiones distintas (último `PATCH` gana, sin ningún aviso de conflicto).

---

## 2026-09-24 — Rol Sudo (soporte técnico) con todos los permisos del catálogo

**Motivo de negocio:** Pablo pidió un cuarto rol, "Sudo", con absolutamente todos los permisos del catálogo sin excepción (incluido `rol:write`), asignado a un usuario existente del seed — no uno nuevo, para no caer en el fallback a `members[0]` del frontend que ya habíamos identificado como limitación conocida.

**Alcance:** exclusivamente seed y migración de datos. No se conectó la pantalla de Roles y Permisos (sigue mockeada) ni se tocó nada del flujo de login/`AuthGate`.

**A quién se le asignó y por qué:** a **Ana Ferrari** (`ana@cielosabiertos.org`, hoy Sonido/Consola), reemplazando su rol Músico — no a Martín (queda como único ejemplo de Admin) ni a Joaquín (a pedido explícito, se sigue usando como referencia de "Músico sin permisos"). Líder queda con sus dos ejemplos intactos (Sofía, Lucía) y Músico con cuatro (Joaquín, Camila, Nicolás, Diego) — ningún rol original quedó sin representante en el seed.

**Decisiones explícitas, con su razón:**
- **Sudo reemplaza a Músico en Ana, no convive con él.** Matemáticamente daba lo mismo para la propiedad de inmunidad buscada (`getPermissionsForUser` calcula la unión de permisos de todos los roles de un usuario, así que tener Sudo alcanza para ser inmune a que alguien le achique los permisos a otro rol, sin importar si además tiene ese otro rol o no) — se eligió reemplazar por claridad semántica: evita la pregunta de "por qué este usuario tiene dos roles a la vez".
- **El catálogo de Sudo es un snapshot fijo (28 permisos hardcodeados en la migración), no dinámico.** Se decidió así por consistencia con Admin/Líder/Músico, que ya funcionan igual — ninguno de los roles del sistema es "dinámico", todos son filas fijas en `role_permissions`. La alternativa (un caso especial en `AuthorizationService` que detecte el rol por nombre y le devuelva todo el catálogo en runtime) se descartó por frágil: se rompería si alguien renombra el rol "Sudo" desde la pantalla de administración. **Consecuencia a recordar:** si el catálogo de permisos crece (nuevo recurso), Sudo NO se entera solo — hace falta una migración nueva que le otorgue el permiso nuevo, tal como ya pasó cuando se agregó el recurso `rol` y hubo que dárselo a mano a Admin/Líder/Músico.
- **La migración funciona tanto contra la base ya poblada de este entorno como contra una instalación nueva desde cero**, porque se tocaron dos lugares a propósito: la migración (`AddSudoRole`) hace el swap de Ana si ya existe como usuario, y `run-seed.ts` también sabe darle "sudo" a Ana desde el arranque — sin este segundo cambio, alguien que clonara el repo y corriera el seed por primera vez habría terminado con Ana como Músico normal, no Sudo.

**Verificado con login real:** login contra `POST /auth/login` con `ana@cielosabiertos.org`, confirmando por API que su token trae `roles: ["Sudo"]` y 28 permisos (incluido `rol:write`). En el navegador: acceso sin restricción a `/roles-permisos` (no aparece "Sección restringida"), y visibles los botones "Agregar miembro" (Equipo), "Subir canción" (Escuchar) y "Nuevo setlist" (Setlists) — los mismos gates que antes solo dejaban pasar a Admin.

**Aclaración para no confundir en capturas futuras:** el badge del Sidebar y la lista de roles que muestra la propia pantalla de Roles y Permisos siguen viniendo del mock `useApp` (desconectado del backend real, documentado como deuda desde el ticket de login) — por eso Ana sigue apareciendo con el badge "Músico" ahí y "Sudo" no aparece en esa lista de 3 roles mockeados, aunque su sesión real tenga los 28 permisos. El gate de acceso (`can("manageRoles")`) sí usa el permiso real y la dejó entrar correctamente.

**Sin verificar:** el comportamiento de la migración `down()` (rollback) no se ejecutó, solo se revisó por lectura de código.

---

## 2026-09-23 — Rediseño visual de LoginPage + fix de un bug real en el interceptor de 401 (frontend)

**Motivo de negocio:** la pantalla de login ya funcionaba (ticket anterior), pero Pablo pidió verificar si tenía el mismo nivel de cuidado visual que el resto de la app — es lo primero que ve cualquiera que entra al sistema — y, si no, rediseñarla sin tocar la lógica de auth ya probada.

**Alcance:** exclusivamente la capa visual de `LoginPage.tsx`, más una excepción mínima y explícitamente autorizada en `api-client.ts` (ver bug abajo). No se tocó `auth-store.ts` ni `AuthGate`, ni se agregó funcionalidad nueva (recuperar contraseña, "recordarme", registro).

**Estado real encontrado antes de tocar nada** (verificado con capturas de pantalla y no asumido): la pantalla ya usaba los tokens reales de `styles.css` — no era un formulario genérico sin estilo — pero le faltaba la jerarquía visual del resto de la app (wordmark chico, sin el gradiente dorado que "Abiertos" tiene en Inicio, sin el fondo `gradient-sky` del hero).

**Bug real encontrado de paso (no cosmético):** al probar el flujo de contraseña incorrecta, la página recargaba por completo (confirmado viendo dos eventos "`[vite] connecting`" en la consola del browser durante un mismo intento) y el mensaje de error nunca llegaba a pintarse. Causa: el interceptor global de 401 en `api-client.ts` — pensado para detectar que una sesión activa expiró y forzar `logout()` + redirect — se disparaba también ante un 401 de la propia llamada a `POST /auth/login`, que no es una sesión expirada sino simplemente una contraseña incorrecta. El `catch` de `LoginPage` nunca llegaba a ejecutarse porque el `window.location.assign("/login")` ya estaba en curso.

**Detalle técnico:**
- `src/lib/api-client.ts`: excepción de una línea — un 401 con `path === "/auth/login"` ya no dispara `onUnauthorized()`. Se pidió confirmación explícita antes de tocar este archivo (estaba marcado fuera de alcance en el ticket anterior) porque no había forma de cumplir "estados de error claros" sin esta corrección.
- `src/features/auth/pages/LoginPage.tsx`: wordmark con el mismo tratamiento `text-gradient-gold` que usa "Abiertos" en `InicioPage`, fondo con `gradient-sky` sutil (mismo gradiente del hero de Inicio, en baja opacidad), `glow` en el ícono, validación propia de campos vacíos vía `noValidate` (en vez del tooltip nativo del browser, inconsistente entre navegadores), y el mensaje de error real del backend en una caja con ícono y borde en vez de un párrafo de texto suelto.

**Verificado con navegador real** (Playwright, con capturas — no solo lectura de código): desktop (1440px) y mobile (390px, viewport tipo iPhone) del estado limpio; contraseña incorrecta mostrando el mensaje real del backend ("Credenciales inválidas") sin ningún reload (0 reloads detectados) y sin salir de `/login`, en ambos tamaños de pantalla; campos vacíos mostrando el mensaje propio sin navegar; estado de loading confirmado con la respuesta de login demorada artificialmente (botón `disabled`, texto "Ingresando…", sin doble submit al clickear de nuevo mientras carga) y el login terminando bien después.

**Sin verificar:** accesibilidad con lector de pantalla (no se probó con uno real, solo se agregaron `label`/`htmlFor`/`role="alert"` razonables). Tampoco se probó en un browser real de gama baja/con red lenta real (solo se simuló latencia con Playwright).

---

## 2026-09-23 — Extensión de JWT_EXPIRES_IN de 15m a 8h (backend)

**Motivo de negocio:** con expiración de 15 minutos y sin endpoint de refresh, cualquier ensayo o servicio real (más largo que 15 minutos) iba a deslogueaar a los músicos en medio del uso. Pablo pidió extenderlo a 8hs — para una app interna de equipo de iglesia, el riesgo de seguridad de una sesión más larga es aceptable.

**Alcance:** exclusivamente el valor de expiración del JWT y su configuración asociada. No se implementó un endpoint de refresh (queda para más adelante si hace falta) y no se tocó nada del flujo de `AuthGate`/login ya commiteado.

**Investigación previa a tocar el valor** (pedida explícitamente antes de asumir nada):
- Se encontraron **4 lugares** con el valor `15m`, no uno: `.env` (real, no versionado), `.env.example`, el fallback en `src/config/configuration.ts`, y el default de Joi en `src/config/env.validation.ts`. Se actualizaron los 4 juntos para que no queden desincronizados.
- **No hay ningún test en el proyecto** (confirmado con `find`: cero `.spec.ts`/`.test.ts`, y los configs `vitest.*.config.ts` que `package.json` referencia ni siquiera existen) — nada dependía del valor corto.
- **Los tokens ya emitidos no se ven afectados**: el `exp` se calcula y graba dentro del JWT en el momento de firmarlo (`jwtService.signAsync`), no se recalcula después. Quien esté logueado con un token viejo sigue expirando a los 15 minutos originales; solo los tokens nuevos (emitidos tras reiniciar con la variable nueva) duran 8hs.

**Verificado con login real:** reinicio del backend con `JWT_EXPIRES_IN=8h`, login real contra `martin@cielosabiertos.org`, y decodificación manual del JWT resultante — `iat` y `exp` con exactamente 8 horas de diferencia, no 15 minutos.

**Sin verificar:** comportamiento real durante un servicio de 8+ horas (no se simuló ese caso límite).

---

## 2026-09-23 — Login real en el frontend (reemplazo del selector de rol mock)

**Motivo de negocio:** el frontend elegía "quién sos" con un `<select>` de rol mockeado en el Sidebar. Pablo pidió reemplazarlo por completo por un login real contra `POST /auth/login` + `GET /auth/me`, sin que conviva ningún "modo demo sin sesión" — si no hay sesión válida, se va a `/login`, sin excepción.

**Alcance:** exclusivamente identidad/autenticación del usuario logueado (JWT en `localStorage`, guard de ruta, `can()` real). El resto de los módulos (canciones, setlists, favoritos, anotaciones, la propia pantalla de Roles y Permisos) siguen consumiendo datos 100% mockeados — no se conectó ninguna entidad de negocio en este ticket.

**Detalle técnico:**

- `src/lib/api-client.ts`: cliente HTTP único. El doc de patrones asume un endpoint de refresh de token que este backend no tiene (solo `/auth/login` y `/auth/me`, `JWT_EXPIRES_IN` fijo en 15 min). El singleton que el doc pide para evitar refreshes paralelos se reinterpretó como un singleton de **logout**: ante un 401, todos los requests en vuelo esperan la misma promesa de "cerrar sesión y redirigir", en vez de disparar cada uno la suya.
- `src/core/auth/auth-store.ts`: store plano (no React Context) para que el guard de ruta pueda leerlo fuera del árbol de componentes. Expone `login`, `logout` (limpia `localStorage` Y redirige a `/login` en el mismo paso, sin dejar un estado intermedio inconsistente) y `can(action)`, que traduce los nombres de acción que ya usaba la UI mockeada (`manageTeam`, `editSongs`, `createSetlist`, `viewStats`, `manageRoles`) a un permiso real del catálogo (`equipo:write`, `cancion:write`, `setlist:write`, `estadisticas:read`, `rol:write` respectivamente) — mapeo verificado contra los 3 roles originales antes de aplicarlo, mismo resultado que el mock para esos tres casos.
- `src/core/guards/AuthGate.tsx`: reemplaza al `beforeLoad` que se había planteado originalmente. Con el JWT en `localStorage` (no en cookie), el servidor no puede saber si hay sesión durante el render SSR de TanStack Start — un `beforeLoad` quedaría ciego ahí. En su lugar, este componente gatea el render según el estado real del store (que arranca en `"loading"` tanto en servidor como en la primera pasada del cliente) y solo muestra el layout una vez que el cliente confirmó la sesión contra `/auth/me`; mientras tanto (o si no hay sesión, fuera de `/login`), muestra un spinner en vez del contenido ya armado.
- `src/hooks/useApp.tsx`: se sacaron `setCurrentUserId`/`setRole` (selector mock, reemplazo total). `currentUser` — que todavía usan `NewSetlistModal`, `SetlistCard/Detail` y `canEditAnnotation` para autoría mockeada — ahora se **deriva matcheando el email real logueado contra el array mock `members`** (confirmado que son las mismas 8 personas que el seed real del backend). `can()` deja de mirar un `role` mock y delega en el store real.

**Deuda conocida, documentada a pedido explícito (no se resuelve en este ticket):** `canEditAnnotation` (en `useApp.tsx`) sigue comparando contra `currentUser.role === "admin" || "lider"` — el rol mock, estático — en vez del permiso real `anotacion:update`/`anotacion:delete` que `AnnotationsService` ya usa en el backend desde el ticket de Roles y Permisos. Como el rol real ahora es editable en runtime (un admin puede sacarle todos los permisos a "Líder" desde la pantalla de Roles y Permisos), estas dos fuentes pueden discrepar: alguien podría ver el candado de "no podés editar" en el mock cuando el backend real lo dejaría, o viceversa. No se corrigió porque las anotaciones siguen siendo un módulo 100% mockeado, fuera del alcance de este ticket — queda para cuando se conecte ese módulo al backend real.

**Verificado con navegador real** (Playwright, no solo curl/`tsc`): sin sesión, `/` termina en `/login`; login real con `martin@cielosabiertos.org` (Admin) muestra su nombre/rol real en el Sidebar, acceso a "Roles y Permisos" sin restricción, y los botones "Agregar miembro"/"Subir canción" visibles; logout limpia la sesión y vuelve a `/login`; login con `joaquin@cielosabiertos.org` (Músico) muestra "Sección restringida" en Roles y Permisos y oculta esos mismos botones — confirmado con capturas de pantalla, no solo por presencia de texto en el HTML.

**Sin verificar:** qué pasa si el token expira en medio de una sesión activa (no hay refresh; con `JWT_EXPIRES_IN=15m` esto va a pasar en uso real durante un ensayo largo) — no se simuló ese escenario. Tampoco se probó el caso de un usuario real sin contraparte en el mock `members` (cae a `members[0]` por diseño, pero no se ejecutó ese caso concreto).

---

## 2026-09-23 — Gestión de Roles y Permisos (backend)

**Motivo de negocio:** Pablo pidió reemplazar el sistema de roles fijo (3 valores hardcodeados con `@Check`) por uno dinámico: un admin puede crear roles nuevos y decidir qué permisos tiene cada uno desde una pantalla de administración, sin tocar código. Es la primera vez que se toca el mecanismo de autorización desde el scaffold inicial — no es una feature aislada, es un reemplazo del corazón del sistema de permisos.

**Alcance:** Backend completo (entidades, migración, endpoints). El frontend queda mockeado por decisión explícita — el proyecto no tiene todavía cliente HTTP ni login real, y conectar solo esta pantalla al backend real habría sido adelantar la integración de una sola pantalla mientras el resto sigue mockeado. Se decidió también, a pedido, **sin ventana de vigencia** en `User↔Role`: relación M:N simple, sin fechas desde/hasta — no había necesidad de negocio concreta que la justificara.

**Detalle técnico:**

- **`Role`** (`roles`): `id`, `name` (único, texto libre, sin `@Check`) — reemplaza el `User.role` fijo.
- **`User.role`** (columna + `@Check` admin/lider/musico) **se eliminó**. Se reemplaza por `User.roles`, `@ManyToMany` hacia `Role` vía tabla puente `user_roles`, sin entidad de join propia (mismo patrón ya usado en `Setlist.team`/`Song.tags`).
- **`RolePermission`** cambió de `(role: string, permission: string)` a `(roleId: uuid FK → Role, permission: string)` — pasa de comparar por valor a tener una relación TypeORM real (`@ManyToOne`, `onDelete: CASCADE`).
- **`AuthorizationService.getPermissionsForRole(role)`** → **`getPermissionsForUser(userId)`**: agrega (unión sin duplicados) los permisos de *todos* los roles que tenga el usuario, vía join contra `user_roles`.
- Nuevo recurso de catálogo **`rol`** (`rol:read/write/update/delete`): gobierna crear/renombrar/borrar roles, editar su set de permisos, y asignar/quitar roles a un usuario. Se decidió que viva separado de `equipo:*` (que sigue siendo solo para editar el perfil de un integrante) para no atar administración de accesos a permisos de edición de perfil.
- **Bug real corregido de paso**: `AnnotationsService.assertCanEdit` tenía hardcodeado `user.role === "admin" || user.role === "lider"`, bypaseando el catálogo de permisos y rompiendo con el nuevo modelo (ya no hay un string de rol garantizado). Se reemplazó por `user.permissions.includes("anotacion:update"/"anotacion:delete")` — mismo criterio, expresado en el propio catálogo en vez de duplicado como caso especial.
- Nuevos endpoints: `GET /permisos` (catálogo agrupado por recurso, fuente única de verdad para el frontend), CRUD de `/roles` + `PATCH /roles/:id/permisos` (reemplaza el set completo, no incremental — se explicó la razón: la UI de tarjetas con checkboxes ya arma el estado completo deseado antes de guardar), y `POST`/`DELETE /equipo/:userId/roles/:roleId` para asignar/quitar.
- Migración `AddRolesAndPermissions`: crea `roles`/`user_roles`, recrea `role_permissions` con la nueva forma, siembra 3 roles (Admin/Líder/Músico) con los mismos permisos que ya estaban vigentes, migra los usuarios existentes según su `role` anterior, y recién ahí borra la columna/constraint vieja. `down()` revierte completo, incluyendo picking de rol único por prioridad Admin > Líder > Músico si un usuario terminó con más de uno (limitación documentada en el propio migration, inherente a volver de M:N a un solo valor).

**Verificado con requests HTTP reales** (no solo `tsc`): migración corrida contra la base ya poblada de sesiones anteriores (no una base limpia); login trayendo `roles`/`permissions` correctos; creación de un rol nuevo arrancando sin permisos; `PATCH .../permisos` con un permiso que ningún otro rol del usuario tenía, confirmando que el login siguiente lo agrega a la unión; remoción del rol confirmando que el permiso desaparece; un usuario sin `rol:write` recibiendo 403 al intentar crear un rol; y el flujo completo de moderación de anotaciones (autora, no-autora sin permiso → 403, líder con permiso → edita) para confirmar que el fix de `AnnotationsService` no rompió el comportamiento existente.

**Sin verificar:** la pantalla de frontend (queda mockeada, pendiente del pase de conexión real al backend). No se agregó soft-delete a `Role` — si se borra un rol en uso, los usuarios simplemente lo pierden (cascada en `user_roles` y en `role_permissions`); no se pidió lo contrario, pero es un punto a confirmar con Pablo si en el futuro se necesita auditoría de qué rol tuvo cada usuario históricamente.

---

## 2026-09-22 — Pin de TypeScript a la serie estable 5.x y fix de watch mode

**Motivo de negocio:** Pablo reportó dos avisos del editor en `tsconfig.json` ("el `rootDir` debe fijarse explícitamente" y "`baseUrl` está deprecado") y sospechó que el backend había quedado con TypeScript 7 (preview/latest) instalado, generando drift de versión respecto del frontend — que fija `^5.8.x` — y repitiendo la causa raíz que ya nos había obligado a esquivar `@nestjs/cli generate` durante el scaffold inicial.

**Alcance acotado:** Exclusivamente versión de TypeScript y su configuración asociada. No se tocó schema de base de datos, entidades ni lógica de negocio (pedido explícito).

**Detalle técnico:**

- Se verificó `package.json` y `package-lock.json`: `typescript` ya estaba fijado en `"^5.8.3"` — **idéntico** al string declarado en el frontend — y resolviendo a `5.9.3` (la última versión estable de la serie 5.x, confirmada contra el registro de npm). No había drift real ni TypeScript 7 instalado; la hipótesis inicial de Pablo no se confirmó para el paquete `typescript` en sí.
- `tsconfig.json` ya tenía el fix de una sesión anterior (`rootDir: "./src"` explícito, sin `baseUrl`, `paths` con rutas relativas `"./src/*"`), y `tsc --noEmit` ya daba limpio antes de tocar nada en esta sesión.
- **Bug real encontrado de paso** (no relacionado con TypeScript): al re-probar `npm run dev` de punta a punta, el paso `start:dev` fallaba — `@swc/cli@0.8.1` (versión a la que se forzó el upgrade en la sesión de fix de vulnerabilidades de npm) requiere `chokidar` como *peer dependency opcional* para el flag `-w` (watch), y no estaba instalado (`Error: Cannot find module 'chokidar'`). Se agregó `chokidar: "^5.0.0"` como devDependency explícita.
- Se corrió `npm install` (sin cambios de versión de `typescript`, ya estaba correcto) y se re-verificó `npm run dev` completo con los contenedores parados desde cero: `docker compose down` → `npm run dev` → creación/arranque de contenedores → polling de Postgres → `migration:run` (sin pendientes) → `start:dev` en watch mode → Nest arriba con todas las rutas mapeadas, incluidas las de `pistas`/`AudioTrack` agregadas en la sesión anterior.

**Sobre `@nestjs/cli`/`@nestjs/schematics`:** siguen sin poder instalarse junto con TypeScript 5.x estable, y esto **no** es un efecto del drift a TS7 que se sospechaba. `@nestjs/schematics` (única versión publicada hoy, la de la línea Nest 12) declara `peerDependencies: { typescript: ">=6.0.0" }` — es un requisito estructural de esa versión de schematics, no algo que se arregle bajando de una versión "mala" de TypeScript a una "buena": mientras el proyecto se mantenga en Nest 12 + TypeScript 5.x (para no arrastrar los cambios de la serie 6/7, todavía muy nueva), el workaround de `swc --watch` + `node --watch` en vez de `nest generate`/`nest start --watch` sigue siendo necesario. No se migró nada de vuelta a la CLI de Nest.

**Verificado:**
- `tsc --noEmit` sin salida, exit code 0.
- `npm run dev` de punta a punta desde cero (containers abajo → arriba, polling, migraciones, arranque en watch mode) con request real a `/api/health` respondiendo `status: ok`.
- `npm install` sin conflictos de peer dependencies, 0 vulnerabilidades.

**Sin verificar:**
- Si el editor de Pablo deja de mostrar los dos avisos después de este cambio. El archivo de config y la versión resuelta de TypeScript ya eran correctos *antes* de este cambio (ambos arreglados en una sesión previa), así que si los avisos persisten en el editor, lo más probable es un TS Language Server desactualizado/cacheado en VS Code (acción sugerida: "TypeScript: Restart TS Server" o recargar la ventana), no un problema real del proyecto.
