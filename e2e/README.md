# Pruebas E2E reales

Playwright (`@playwright/test`) contra el API .NET y PostgreSQL reales, con Chrome del sistema. No hay datos simulados: la cuenta de prueba entra por el login por contraseña del API (solo en Development/Testing) y el `global-setup` le asigna el rol Propietario y siembra cuentas, tarjeta, categorías, personas y movimientos por API.

## Ejecutar

- `pnpm e2e:local`: recrea la base `finanzas_e2e_ci` en el contenedor `finanzas-postgres` (docker compose del API, puerto 5433), levanta el API con `dotnet run` y corre la suite con credenciales generadas al azar. El API se busca en `FINANZAS_API_DIR` (por defecto `../v2-api-finanzas`).
- `pnpm e2e`: solo la suite. Variables:
  - `API_BASE_URL` (por defecto `http://localhost:5198`) y `E2E_BASE_URL` (`http://localhost:4300`; Playwright levanta `pnpm start` si no responde, o define `E2E_SIN_SERVIDOR_WEB=1`).
  - `E2E_USER` y `E2E_PASSWORD`: cuenta con login por contraseña que además es `SuperAdmin:Email` del API.
  - `E2E_VIEWER_USER` y `E2E_VIEWER_PASSWORD` (opcionales): cuenta que queda con el rol Beta de solo lectura; sin ellas se omiten las pruebas de permisos.
  - `PLAYWRIGHT_CHROMIUM_EXECUTABLE`: ruta de Chrome; si falta se usa `channel: chrome`.

Los argumentos extra pasan a Playwright: `pnpm e2e -g "MOV-01"`.

## Carriles paralelos

Varias corridas locales a la vez sin chocar: cada una usa su propio web, API, base y carpetas. `E2E_CARRIL=<n>` (1 a 9) lo deriva todo; sin la variable todo queda como antes.

| Valor                        | Carril `n`                                        | Sin carril                         |
| ---------------------------- | ------------------------------------------------- | ---------------------------------- |
| Web (`ng serve`)             | `4300+n`                                          | 4300                               |
| API                          | `5199+n`                                          | 5198                               |
| Base                         | `finanzas_e2e_c<n>`                               | `finanzas_e2e_ci`                  |
| Estado, resultados e informe | `.estado-c<n>`, `resultados-c<n>`, `informe-c<n>` | `.estado`, `resultados`, `informe` |

Dos carriles a la vez, en dos terminales (o procesos de fondo):

```
E2E_CARRIL=1 pnpm e2e:local e2e/tests/01-sesion.spec.ts
E2E_CARRIL=2 pnpm e2e:local e2e/tests/02-navegacion.spec.ts
```

- Se pueden fijar sueltas y mandan sobre el carril: `E2E_WEB_PORT`, `API_BASE_URL`, `E2E_DB_NAME` (debe empezar por `finanzas_e2e`). `E2E_WEB_PORT` sin carril también aísla el web.
- Con carril, Playwright levanta `ng serve --port <web>` con `reuseExistingServer: false`: nunca reutiliza el servidor de otro worktree.
- El front lee la URL del API de un `config.js` que las pruebas interceptan, así que cada carril apunta a su API. `e2e:local` autoriza el origen web del carril en el CORS del API (`Security__AllowedReturnOrigins__0`).
- Si el puerto web o el del API ya está en uso, `e2e:local` falla con un mensaje claro antes de tocar nada.
- Dos carriles que comparten el mismo checkout del API compilan el mismo proyecto: arranca el segundo cuando el primero ya está respondiendo si ves errores de compilación por archivos bloqueados.
- La derivación está probada con `pnpm test:e2e-carril`.

## Usuarios por rol

`global-setup` crea en la organización de la corrida los usuarios de cada rol cuyas variables `E2E_*_USER` y `E2E_*_PASSWORD` existan, y guarda su sesión en `.estado*/`. `e2e:local` y el flujo de CI generan las claves al azar; no hay secretos nuevos.

| Rol (`Rol`)   | Cuenta            | Variables           | Qué es                                                                      |
| ------------- | ----------------- | ------------------- | --------------------------------------------------------------------------- |
| `superadmin`  | `e2e-propietario` | `E2E_*`             | La cuenta principal (`storageState` por defecto): SuperAdmin y Propietario. |
| `propietario` | `e2e-dueno`       | `E2E_DUENO_*`       | Propietario sin bandera SuperAdmin.                                         |
| `colaborador` | `e2e-colaborador` | `E2E_COLABORADOR_*` | Rol Colaborador.                                                            |
| `beta`        | `e2e-lector`      | `E2E_VIEWER_*`      | Rol Beta, solo lectura.                                                     |
| `limitado`    | `e2e-limitado`    | `E2E_LIMITADO_*`    | Rol propio «E2E limitado», con la lista de permisos que se pida.            |

`e2e-cierre` existe solo para SES-14 (cerrar sesión rota el sello de seguridad). `08-roles-base` se omite si falta alguna de las variables.

## Helpers (`support/roles.ts` y fixtures)

- `paginaComo(rol)` (fixture): página nueva con la sesión del rol, con las mismas preparaciones que `page`. Se cierra sola. Fuera de un fixture: `contextoComo(browser, rol)`.
- `apiComo(rol)` (fixture o función): `ClienteApi` con sesión de ese rol, para llamar a la API y leer el estado. `iniciarApiComo(rol)` abre una sesión nueva sin caché.
- `comprobarProhibido(api, metodo, ruta, cuerpo?, code?)`: exige 403 y que el cuerpo traiga `code` (o ese `code` exacto).
- `esperarEstado(api, predicado)`: reintenta `predicado(api)` hasta que devuelva algo verdadero (10 s) y devuelve ese valor.
- `configurarLimitado(superadmin, permisos)` y `limitadoSin(superadmin, ...excluidos)`: fijan los permisos del rol del usuario `limitado` sin volver a iniciar sesión. `superadmin` es `await iniciarApi()` de `support/tablero`.

## Qué cubre

- `01-sesion`: login, credenciales inválidas, ruta protegida, cierre de sesión.
- `02-navegacion`: atajos `g x`, paleta `Ctrl+K` y `/`, botón «Nuevo movimiento».
- `03-movimientos`: gasto, compra con tarjeta, ingreso, transferencia, recibida, avance, préstamos, crédito, pago de tarjeta, búsqueda, paginación, CSV, reclasificar y reversar.
- `04-catalogos`: cuenta, categoría, persona, inversión, recurrente, confirmar ocurrencia y presupuesto (solo API: el front aún no tiene pantalla).
- `05-secciones`: notificaciones, idioma, reportes, calendario, tablero, plan de planificación, reporte de error.
- `06-admin`: banderas, organizaciones y roles.
- `07-permisos`: cuenta Beta de solo lectura.
- `08-roles-base`: usuarios por rol, helpers y ejemplos de plantilla.
- `09-recorrido-visual`: 18 rutas en 390, 820 y 1440 px con axe (falla en serious/critical), sin desborde horizontal, sin errores de consola ni peticiones fallidas y sin objetivos táctiles menores de 24 px.

- `00-medidas-por-tamano`: 18 rutas en 390, 820, 1180 y 1440 px con datos largos sembrados; mide desborde, tablas desbordadas, objetivos táctiles chicos, texto menor de 12 px y CLS contra `e2e/medidas-base.json`. Ese archivo no se versiona: si falta o no tiene la clave, el spec la genera en la primera corrida (anotación `medidas-base-generada`) y desde entonces actúa de trinquete local; `E2E_ACTUALIZAR_MEDIDAS=1` lo regenera. Se omite si la base tiene datos ajenos a la semilla.
- `40-medidas`: pruebas puras de la comparación y de la medición sobre HTML de ejemplo.

Toda prueba falla si aparece un error JS, un error de consola o una petición fallida (4xx/5xx) que ella no declare esperada con `vigilancia.aceptarErroresEsperados()`. Los avisos de consola y los hallazgos axe menores quedan como anotaciones en el informe HTML (`e2e/informe`).

## CI

`.github/workflows/e2e.yml` corre en cada PR y a mano. El repositorio del API es privado: el flujo lo descarga con el secreto `E2E_API_REPO_TOKEN` (token de acceso con permiso de lectura de contenido sobre `hector26rubio2/v2-api-finanzas`). Sin ese secreto el paso de checkout del API falla; los PR desde forks omiten el trabajo.
