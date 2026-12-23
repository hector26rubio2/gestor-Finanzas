# Finanzas Web

Front Angular 22 (standalone, zoneless, signals, Spartan UI) de la app de finanzas personales. Siempre trabaja contra la API real ([v2-api-finanzas](../v2-api-finanzas)) y su base PostgreSQL: no hay modo demo ni datos quemados.

## Requisitos

- Node 24 y pnpm 10.
- La API corriendo (local en `http://localhost:5198`, ver su README).

## Configuración

`public/config.js` solo dice dónde está la API:

```js
window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://localhost:5198' };
```

En GitHub Pages el workflow `deploy.yml` escribe ese archivo con la variable de repositorio `API_BASE_URL`; si falta, el despliegue falla. La API debe permitir por CORS el origen exacto del front con credenciales.

El push a `main` ejecuta las validaciones y genera el artefacto, pero Pages solo se publica cuando la variable de repositorio `FINANZAS_RELEASE_SHA` coincide con el SHA completo del commit. Para promoverlo, comprueba primero que la versión compatible de la API se desplegó en Render (SHA del despliegue, `/health/ready` y smoke de contrato), y verifica las pruebas web. Después autoriza el SHA web exacto y reejecuta el workflow de ese mismo commit o usa la ejecución manual sobre `main` si sigue siendo el SHA autorizado. Sin autorización se conserva la página pública anterior; un push posterior no hereda una autorización de otro SHA. La publicación también exige `FINANZAS_API_RELEASE_SHA`, el SHA completo de la API pública previamente desplegada por Actions. El job Pages comprueba que `API_BASE_URL` es `https://api-finanzas.hectorrubio.dev` y que `/health/ready` devuelve HTTP 200 con `X-Finanzas-Release` igual al SHA de API autorizado; si falta una condición, no publica. Las validaciones CI de un SHA no autorizado se ejecutan normalmente.

## Comandos

| Comando                           | Qué hace                                                                                                             |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `pnpm install`                    | Instala dependencias                                                                                                 |
| `pnpm start`                      | Servidor de desarrollo en `http://localhost:4300`                                                                    |
| `pnpm build`                      | Build de producción (`dist/`)                                                                                        |
| `pnpm test`                       | Pruebas unitarias (Vitest vía `ng test`)                                                                             |
| `pnpm lint` · `pnpm format:check` | ESLint y Prettier                                                                                                    |
| `pnpm i18n:gen`                   | Normaliza los 4 catálogos de i18n (`en.ts` es el maestro de orden; falla si falta o sobra una clave en algún idioma) |
| `pnpm i18n:check`                 | Igual que `i18n:gen` pero sin escribir: falla si los catálogos difieren de lo generado                               |
| `pnpm test:ui`                    | Capturas de las 11 rutas en 9 tamaños de pantalla contra una API simulada                                            |
| `pnpm test:a11y`                  | Accesibilidad con axe (claro, oscuro, móvil)                                                                         |
| `pnpm test:permisos`              | Cada sección abre solo con su permiso                                                                                |
| `pnpm diagramas estado`           | Qué diagramas de `docs/diagramas` quedaron viejos                                                                    |
| `pnpm diagramas atlas`            | Reindexa GitNexus y regenera el portal `docs/diagramas/index.html`                                                   |

Las suites `test:ui`, `test:a11y` y `test:permisos` levantan `pnpm start` y una API simulada (`scripts/api-simulada.mjs` + `scripts/fixtures/`); no tocan la base real.

### Verificar un flujo en un solo comando

`pnpm -s verificar:flujo scripts/flujos/gasto.json` (o `--flujo '<json>'`) recorre un flujo en un navegador sin interfaz, siempre contra la API simulada, e imprime un único JSON con `ok`, `fallo`, `consola`, `peticiones` (solo escrituras), `validaciones`, `dialogoAbierto` y `campos`. Sale con `0` si `ok`, `1` si falla y `2` si el uso o el flujo son inválidos. El progreso va a stderr; `pnpm -s` evita que pnpm ensucie stdout.

```json
{
  "ruta": "movements",
  "ancho": 390,
  "pasos": [
    { "atajo": ["n", "g"] },
    { "llenar": { "amount": "30000" } },
    { "elegirPendientes": true },
    { "enviar": true }
  ],
  "respuestas": { "POST /api/v1/movements": { "status": 400, "body": {} } }
}
```

Cada paso lleva una sola acción: `atajo`, `llenar` (por `name` o etiqueta accesible), `elegir` (`{"Categoría:": "Mercado"}`), `elegirPendientes`, `clic` (nombre del botón), `enviar` o `esperar` (texto visible). Las escrituras responden `200` con un id salvo lo que diga `respuestas`. `ok` es `false` si hay `fallo`, errores de consola, escrituras con estado 400 o más, o `validaciones` (errores visibles) al terminar. Usa `UI_TEST_URL` (por defecto `http://127.0.0.1:4300`): reutiliza un servidor activo o levanta uno y lo cierra al terminar. `pnpm test:flujo` prueba la lógica.

## Estructura

```
src/app/
  core/       sesión, API, estado global, i18n, routing, utilidades
  shared/     piezas reutilizadas por varias páginas (tablero, historia, gráficas, proyecciones…)
  features/   formularios y pestañas de dominio (cuentas, movimientos, planificación…)
  pages/      pantallas enrutadas (dashboard, admin, workspace…)
  ui/         componentes de interfaz sin lógica de negocio (Spartan helm + propios)
  testing/    utilidades de pruebas
```

- Imports con alias: `@core`, `@shared`, `@features`, `@pages`, `@ui`, `@testing`, `@app`. Nada de `../`.
- Cada carpeta tiene un barril `index.ts`. Se importa por barril solo desde una capa superior (`ui` < `core` < `shared` < `features` < `pages`); los archivos del arranque usan la ruta completa para no inflar el bundle inicial.
- Estado con signals: `AppStore` + comandos por dominio (`MovementCommands`, `CatalogCommands`, `PreferencesActions`); stores por pestaña en administración.

## Documentación

- Diagramas de arquitectura: `docs/diagramas/index.html` (portal) y `docs/diagramas/README.md`.
- Reglas para agentes (GitNexus, niveles de cambio, diagramas): `CLAUDE.md`.

### CI local con act en Windows

Desde la raíz del frontend, con PowerShell, act y Docker Desktop en modo Linux. El script busca act en el PATH o en la instalación portátil de la carpeta padre.

```powershell
./scripts/ci-local.ps1 listar
./scripts/ci-local.ps1 validar
./scripts/ci-local.ps1 ejecutar rapido
./scripts/ci-local.ps1 ejecutar todo
```

También admite los grupos web, api y e2e. El modo rápido incluye la CI web y build-and-test de la API. El modo completo añade auditoría, construcción Docker y E2E. La validación comprueba los esquemas sin ejecutar pruebas. No se seleccionan despliegues ni CodeQL.

Se espera el repositorio hermano v2-api-finanzas. Usa -Api con una ruta absoluta para cambiarlo. E2E empaqueta el último commit local de la API sin enviar cambios a GitHub. Los cambios pendientes de la API deben estar en un commit local para esta prueba. Las copias temporales usan el servicio postgres por nombre y preparan Chrome en Linux. La primera ejecución requiere acceso a Internet para descargar imágenes y dependencias. Ejecuta únicamente con código de confianza dado que la compilación Docker utiliza el motor local.
