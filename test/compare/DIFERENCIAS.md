# Diferencias con la referencia (comparación por frame)

**Abiertas: 2, en el pin (pendientes de aprobación del dueño).** El dueño decidió el 2026-12-04 que las curvas y el reparto de `lag` tienen que ser exactos a la referencia: cualquier diferencia que aparezca en `cases.js` es un bug.

Siguen aprobadas de antemano, porque son de diseño (sección 9 del diseño): overwrite activo por defecto, conversión de unidades, texto con aria-label y lo marcado «sin soporte».

Para dejar una diferencia como pendiente, añade al caso `diff: '<nombre>'` y explícala aquí. El caso corre entonces como *todo*.

## Abiertas

- **Pin con márgenes laterales** (`test/dom/pin.test.js`, «side margins»): la referencia mide el ancho del elemento después de quitarle el margen y antes de meterlo en el espaciador, así que lo ensancha por sus márgenes (760 → 800 px) y sobresale del hueco. mugitu conserva el ancho que tenía (760 px). Posición, espaciador y contenido siguiente son iguales.
- **`pinReparent` con un ancestro con `transform`** (`test/dom/pin.test.js`, «pinReparent»): la referencia lo fija en `top: 1500px`, fuera de la pantalla. mugitu lo fija en `top: 0`, donde se queda el elemento sin ese ancestro.

## Historial

- **Expo** (resuelto 2026-12-04): se usaba la curva estándar y la diferencia máxima era de 0,78 %. Ahora se usa la misma curva que la referencia.
- **`lag` `each` con `from`/`grid`** (resuelto 2026-12-04): ahora reparte igual que la referencia, la rejilla es `[filas, columnas]` y sin `from` el origen es el índice 0.
