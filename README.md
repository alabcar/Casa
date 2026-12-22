# Casa de Foios

Web del proyecto de reforma de la casa de Foios (HTML/JS estático, sin dependencias).

- `index.html`: memoria del proyecto (criterios, salón, baño, envolvente, cambra, pendientes).
- `maqueta/`: maqueta 3D interactiva de toda la casa, con texturas, sombras y recorrido por dentro (WebGL propio). Tiene un selector de alternativas: estado actual, ampliación del salón, baño y escalera, reforma completa, ampliación en L, salón ampliado con el fondo abierto y cocina abierta. El pilar y el portón se han situado con el tour (±15 cm); las fachadas, los vecinos y la orientación del sol, con Street View y la vista aérea.
- `presupuesto/`: partidas editables con precios orientativos.
- `calculadora/`: calculadora para decidir entre BBVA y CaixaBank comprando la casa a nombre de Alberto: hipoteca máxima, dinero de los padres, cuota, endeudamiento, venta del piso, reinversión y coste acumulado con seguros y extras de cada banco.
  Modelo en `model.js`, plantilla en `template.html`; `python3 build.py` genera `index.html` y `node test.js` comprueba el modelo.
- `img/`: planos y vistas base.

Los valores por defecto de la calculadora son personales.
