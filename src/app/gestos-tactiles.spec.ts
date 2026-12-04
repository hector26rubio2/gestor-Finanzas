import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function sinCapas(css: string): string {
  let fuera = '';
  let resto = css;
  for (let inicio = resto.search(/@layer [\w-]+ \{/); inicio >= 0; inicio = resto.search(/@layer [\w-]+ \{/)) {
    fuera += resto.slice(0, inicio);
    let nivel = 0;
    let fin = resto.indexOf('{', inicio);
    do {
      if (resto[fin] === '{') nivel++;
      if (resto[fin] === '}') nivel--;
      fin++;
    } while (nivel > 0 && fin < resto.length);
    resto = resto.slice(fin);
  }
  return fuera + resto;
}

describe('gestos táctiles', () => {
  const css = readFileSync('src/styles.css', 'utf8');

  it('la regla global de touch-action no anula las utilidades touch-none de lo que se arrastra', () => {
    expect(css).toContain('touch-action: manipulation');
    expect(sinCapas(css)).not.toContain('touch-action');
  });
});
