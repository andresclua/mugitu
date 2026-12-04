# Diferencias con la referencia (comparación por frame)

**Ninguna abierta.** El dueño decidió el 2026-12-04 que las curvas y el reparto de `lag` tienen que ser exactos a la referencia: cualquier diferencia que aparezca en `cases.js` es un bug.

Siguen aprobadas de antemano, porque son de diseño (sección 9 del diseño): overwrite activo por defecto, conversión de unidades, texto con aria-label y lo marcado «sin soporte».

Para dejar una diferencia como pendiente, añade al caso `diff: '<nombre>'` y explícala aquí. El caso corre entonces como *todo*.

## Historial

- **Expo** (resuelto 2026-12-04): se usaba la curva estándar y la diferencia máxima era de 0,78 %. Ahora se usa la misma curva que la referencia.
- **`lag` `each` con `from`/`grid`** (resuelto 2026-12-04): ahora reparte igual que la referencia, la rejilla es `[filas, columnas]` y sin `from` el origen es el índice 0.
