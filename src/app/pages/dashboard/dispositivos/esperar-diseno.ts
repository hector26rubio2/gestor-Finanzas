import { ComponentFixture } from '@angular/core/testing';

const INTENTOS = 100;
const ESPERA_EN_MS = 20;

export async function esperarDiseno(fixture: ComponentFixture<unknown>): Promise<void> {
  const raiz = fixture.nativeElement as HTMLElement;
  for (let intento = 0; intento < INTENTOS; intento += 1) {
    fixture.detectChanges();
    await fixture.whenStable();
    if (raiz.querySelector('[data-slot^="inicio-"]')) break;
    await new Promise((resolver) => setTimeout(resolver, ESPERA_EN_MS));
  }
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}
