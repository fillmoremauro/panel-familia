# Panel familia

Panel para la tablet de la heladera, conectado a Home Assistant (Smart Life, Bring, Google Calendar, clima).

- `app/`: el panel (HTML + CSS + JS, sin compilar).
- `version.json`: versión publicada. El cargador la consulta y carga `app/` desde jsDelivr con la etiqueta `v<versión>`.
- `instalar/index.html`: cargador que va en `/config/www/index.html` de Home Assistant. No cambia entre versiones.

No contiene claves: el token de Home Assistant queda guardado solo en el navegador de la tablet.

## Publicar una versión
1. Cambiar `VERSION` en `app/app.js` y `version.json`.
2. Commit, etiqueta `vX.Y.Z`, push de `main` y de la etiqueta.
