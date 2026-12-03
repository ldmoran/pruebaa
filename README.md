# Simulador de examen

Página estática para estudiar con un banco de 215 preguntas de opción múltiple.

- **Examen simulacro**: 70 preguntas al azar (configurable), opciones mezcladas, cronómetro.
- **Nota**: sobre 20. Se aprueba con **18/20 o más** (90 %). Si no llegas, repites con otras preguntas; si apruebas, también puedes volver a darlo.
- Al final muestra las que fallaste con tu respuesta y la correcta, y el tiempo que tardaste.
- **Práctica por tema** (con respuesta al instante) y **repaso de falladas**.
- El progreso se guarda en el navegador (funciona en celular y PC).

## Desplegar en Render
1. Render → New → **Static Site** → conectar este repositorio.
2. Build command: vacío. Publish directory: `.`
3. (O usar el `render.yaml` incluido con *New → Blueprint*.)

## Editar preguntas
Están en `preguntas.js` (formato de texto: enunciado, opciones `A.` a `D.` y `ANSWER: X`).
