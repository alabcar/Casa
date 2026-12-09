# Casa de Foios

Web del proyecto de reforma de la casa de Foios (HTML/JS estático, sin dependencias).

- `index.html`: memoria del proyecto (criterios, salón, baño, envolvente, cambra, pendientes).
- `maqueta/`: maqueta 3D interactiva de toda la casa, con texturas, sombras y recorrido por dentro (WebGL propio). Tiene un selector de alternativas: estado actual, ampliación del salón, baño y escalera, reforma completa y cocina abierta.
- `presupuesto/`: partidas editables con precios orientativos.
- `calculadora/`: calculadora de hipoteca, cuota, colchón de cada uno y reparto con Julia al comprar la casa y vender el piso (tasación mínima, reinversión, IRPF de lo no reinvertido, amortización que evita la donación implícita). Tiene un modo «Compro yo solo» con las opciones para pedir la hipoteca a un solo nombre.
  Modelo en `model.js`, plantilla en `template.html`; `python3 build.py` genera `index.html` y `node test.js` comprueba el modelo.
- `img/`: planos y vistas base.

Los valores por defecto de la calculadora son personales.
