# NexMetis — Web

Sitio estático. No requiere build: se sirve tal cual.

## Estructura

- `index.html` — la web entera (marcado + lógica)
- `support.js` — runtime necesario, debe estar junto a index.html
- `image-slot.js` — utilidad de imágenes
- `assets/` — imágenes de casos, fondo de servicios, cristales
- `media/` — vídeo del hero, foto del hero, audio de rotura de cristal

## Despliegue

Cualquier hosting estático (GitHub Pages, Netlify, Vercel, Cloudflare Pages):
sube el contenido de esta carpeta a la raíz del repositorio o apunta el
directorio de publicación aquí. En GitHub Pages: Settings → Pages → Deploy from
a branch → `main` / `root`.

Importante: mantén las rutas relativas tal cual — `assets/` y `media/` deben
quedar al mismo nivel que `index.html`.

## Fuentes

Se cargan desde Google Fonts y fonts.cdnfonts.com (Bodoni Moda, Archivo, Space
Grotesk, Codystar, Chalkduster, Caveat, Sreda). Requiere conexión a internet.

## Català i castellà
- Els textos s'editen a les pàgines en castellà (`index.html`, `servicios.html`, `proyectos.html`, `diseno-web-badalona.html`).
- Les catalanes (`ca.html`, `serveis.html`, `projectes.html`, `disseny-web-badalona.html`) es generen: `python3 _i18n/ca.py`. No s'editen a mà.
- Les traduccions són a `_i18n/ca.json`. Si falta algun text, `python3 _i18n/ca.py --llista` diu quin.

## La floristeria d'exemple
- `nx-flor.css` i `nx-flor.js` munten la web d'exemple (portades i rams a `assets/flor/`; portades: temporada, silvestre, rosas, navidad). Per posar-la en un altre lloc: `<div class="flo" data-flo>`.
- Vídeo de màrqueting: `media/film-es-mk-*` i `media/film-ca-mk-*`.
- Fotos de flors i plats: Pexels (llicència lliure, ús comercial).

## Vídeos amb so
- `nx-so.js` encén la música en passar el ratolí per sobre d'un vídeo i l'apaga en sortir-ne. Si el navegador ho bloqueja, surt un avís i qualsevol clic l'engega.
- Els vídeos horitzontals són de 2880x1080 amb tot el que importa als 1920 del mig: en pantalles estretes es retallen els costats, mai dalt ni baix. El de màrqueting al mòbil és de 1080x1440.
- En canviar un vídeo, puja el número `?v=` a `nx-film.js` o a `servicios.html`.
