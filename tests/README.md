# Pruebas de Sonarium

Verifican con un navegador real (Chromium) y una «nube» simulada que aplica las mismas reglas de Firestore:

| Archivo | Qué comprueba |
|---|---|
| `cuenta.test.js` | Crear cuenta, código de recuperación, cambiar clave, «olvidé mi clave», cuentas antiguas, y que la nube rechace cambios sin permiso |
| `almacenamiento.test.js` | Migración a IndexedDB, guardado, recarga y plan B con localStorage |
| `compartir-cuaderno.test.js` | Compartir un cuaderno por enlace e importarlo con sus carpetas |
| `imprimir.test.js` | Diálogo de impresión / PDF |
| `tono-capo-pedal.test.js` | Filtro por tono, sugerencia de capo, teclas de pedal |
| `idioma.test.js` | Cambio a English |
| `accesibilidad.test.js` | Auditoría automática (axe-core) en inicio, cuenta y canción, tema oscuro y claro |

Uso: `npm install && npx playwright install chromium && npm test`

Notas: la prueba de `accesibilidad` solo informa; las demás marcan ✘ si algo falla.
Las pruebas automáticas **no sustituyen** probar con un lector de pantalla real (VoiceOver, TalkBack, NVDA).
