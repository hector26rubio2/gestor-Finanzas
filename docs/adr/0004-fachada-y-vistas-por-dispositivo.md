# Fachada por vista y vistas por dispositivo

Cada pantalla tiene una sola interfaz hacia el resto de la aplicación: su **fachada** (`<feature>.fachada.ts`). La fachada expone el estado de la vista, la selección, la acción de cabecera, la orientación y los comandos. Los componentes de dispositivo solo pintan lo que la fachada les da.

## Decisión

- Una vista = una fachada. Los componentes de `vistas/<dispositivo>/` inyectan la fachada y nada más: no inyectan `AppStore`, `FinanceApiClient` ni stores de otras features, y no registran la acción de cabecera por su cuenta.
- Lo que se comporta igual en dos o más dispositivos vive una sola vez en `componentes/<nombre>/` y se parametriza con un input `variante` o con proyección de contenido. Solo lo exclusivo de un dispositivo vive en su carpeta.
- Cada subcomponente tiene su carpeta: `<nombre>/<nombre>.ts`, `<nombre>.html`, `<nombre>.spec.ts`.
- Las reglas puras (cálculos, agrupaciones, formatos) viven en `dominio/` como funciones con su spec, sin Angular.
- Una feature con una pieza usada por varias features sube a `shared/`.

## Estructura

```
features/<f>/
  <f>.fachada.ts (+ spec)
  <f>-tab.ts
  dominio/
  componentes/<nombre>/
  vistas/movil|tableta|escritorio|ultra/<nombre>/
  index.ts
```

## Capas

Las dependencias solo bajan: `core` no importa `ui`, `shared`, `features` ni `pages`; `shared` no importa `features` ni `pages`; `features` no importa `pages`; `ui` no importa `features`, `pages` ni `shared` y de `core` solo usa `@core/i18n` y `@core/utils`. ESLint (`no-restricted-imports`) lo hace cumplir.

## Composición de la fachada

- La fachada se compone de colaboradores, no hereda de ellos. No recibe reglas como funciones de vuelta desde la vista: los permisos entran por un colaborador inyectado (en Carga, `CargaAcceso`) y el transporte vive en la fachada.
- `DashboardFachada` no hereda: compone `DashboardVisuals` (gráficas) y `DashboardKpis` (indicadores). Cada colaborador recibe una fuente de lecturas (`FuenteDeGraficas`, `FuenteDeIndicadores`) y la fachada delega para que las vistas consuman los mismos miembros. `ResumenDeInicio` y `DisenoDeIndicadores` siguen la misma forma; sus acciones son propiedades flecha para que la fachada las re-exponga sin envoltorios.

### Extracto bancario por Carga

El extracto conserva su camino directo (`movimientos.crear`). Además ofrece «Revisar en Carga histórica» solo a quien ya tiene `movimientos.crear`, la bandera `import`, `importacion.ver`, `importacion.archivos` e `importacion.previsualizar`. `lote-desde-extracto.ts` traduce las filas nuevas y `EntregaDeExtracto` las pasa en memoria a Carga, que solo guarda tras confirmar. No se amplían roles ni banderas.

Retirar el camino directo, como propone el candidato 5, cambiaría quién puede importar y requiere decidir la política de acceso.

## Consecuencias

- Cambiar de dispositivo no cambia el comportamiento: la lógica no se duplica entre vistas.
- Las pruebas de comportamiento se escriben contra la fachada; las de las vistas se limitan a lo que pintan.
- Mover una pieza entre capas exige que sus dependencias ya estén en una capa inferior.
