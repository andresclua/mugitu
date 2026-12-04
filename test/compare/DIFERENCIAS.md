# Diferencias con la referencia (comparación por frame)

Cada caso de `cases.js` marcado con `diff` corre como *todo*: la diferencia es de diseño y está explicada aquí.
Tolerancia general: 0,01 en posiciones. Las diferencias aprobadas de antemano por el dueño están en la sección 9 del diseño (overwrite activo por defecto, conversión de unidades…). **Las de esta lista esperan su aprobación.**

## expo — `inExpo`, `outExpo`, `inOutExpo`

- **Qué pasa:** mugitu usa la curva exponencial estándar (`2^(10t − 10)`). La referencia corrige la curva para que empiece y acabe exactamente en 0 y 1.
- **Cuánto:** la diferencia máxima es de **0,78 %** del recorrido (0,78 px en 100 px), sobre todo en el primer frame. A la vista es imperceptible.
- **Por qué se queda así:** es la fórmula pública conocida. Igualar la corrección de la referencia sería copiar un detalle interno suyo, sin mejora visible.

## lag-each — `lag: { each, from: 'center' }` y con `grid`

- **Qué pasa:** en mugitu, `each` son segundos por unidad de distancia desde el origen. Con 5 elementos y `from: 'center'`, los retrasos son 0,2 · 0,1 · 0 · 0,1 · 0,2. La referencia primero calcula un total (`each × (n − 1)`; en rejilla, otro criterio) y luego lo reparte, y da 0,4 · 0,2 · 0 · 0,2 · 0,4.
- **Por qué se queda así:** `each` significa lo mismo en cualquier `from` y en rejilla: el elemento de al lado sale `each` segundos después. Quien quiere un tiempo total fijo usa `total`, que en mugitu coincide con el `amount` de la referencia, también desde el centro.
- **Coste si no se aprueba:** cambiar `lagFn` para que `each` con `from` distinto de `start` reparta `each × (n − 1)`. Es una línea y un test.
