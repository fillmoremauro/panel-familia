# Panel familia

Panel para la tablet de la heladera, conectado a Home Assistant (Smart Life, Bring, Google Calendar, clima).

- `app/`: el panel (HTML + CSS + JS, sin compilar).
- `version.json`: versión publicada. El cargador lee `ref` (commit) y carga `app/` desde jsDelivr fijado a ese commit.
- `instalar/index.html`: cargador que va en `/config/www/index.html` de Home Assistant. No cambia entre versiones.

No contiene claves: el token de Home Assistant queda guardado solo en el navegador de la tablet.

## Publicar una versión
1. Cambiar `VERSION` en `app/app.js`, commit de `app/` (commit A).
2. Poner en `version.json` la versión y `"ref": "<sha de A>"`, commit y push de `main`.

## Nota
El cargador instalado carga siempre `styles.css`, `ha.js`, `plano.js` y `app.js`. El código nuevo tiene que ir dentro de esos archivos (no agregar archivos nuevos).
