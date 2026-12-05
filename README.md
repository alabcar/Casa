# Casa de Foios

Web del proyecto de reforma de la casa de Foios (HTML/JS estático, sin dependencias).

- `index.html`: memoria del proyecto (criterios, salón, baño, envolvente, cambra, pendientes).
- `maqueta/`: maqueta 3D interactiva de toda la casa, con texturas, sombras y recorrido por dentro (WebGL propio).
- `presupuesto/`: partidas editables con precios orientativos.
- `calculadora/`: calculadora de hipoteca, cuota, colchón y reparto con Julia al comprar la casa y vender el piso (reinversión, IRPF de lo no reinvertido, donación implícita).
  Modelo en `model.js`, plantilla en `template.html`; `python3 build.py` genera `index.html` y `node test.js` comprueba el modelo.
- `img/`: planos y vistas base.

Los valores por defecto de la calculadora son personales.
