import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MobileNavigationComponent } from './mobile-navigation';

const SECCIONES = ['dashboard', 'movements', 'calendar', 'accounts', 'people', 'settings'].map((path) => ({
  path,
  icon: path,
}));

const hojaMas = () => document.querySelector('[data-slot=hoja-mas]');

function montar(items: readonly { path: string; icon: string }[], rutas: { path: string; children: [] }[] = []) {
  TestBed.configureTestingModule({ providers: [provideRouter(rutas)] });
  const fixture = TestBed.createComponent(MobileNavigationComponent);
  fixture.componentRef.setInput('items', items);
  fixture.detectChanges();
  return fixture;
}

describe('Navegación móvil', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    document.querySelectorAll('.cdk-overlay-container *').forEach((nodo) => nodo.remove());
  });

  it('la barra muestra Inicio, Movimientos, Cuentas y Más, en ese orden', () => {
    const fixture = montar(SECCIONES);
    const barra: HTMLElement = fixture.nativeElement.querySelector('[data-slot=barra-inferior]');
    expect([...barra.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
      '/dashboard',
      '/movements',
      '/accounts',
    ]);
    expect(barra.textContent).not.toContain('Cuentas y tarjetas');
    expect(barra.querySelectorAll('a')[2].textContent?.trim()).toBe('Cuentas');
    expect(barra.querySelectorAll('button')).toHaveLength(1);
    expect(barra.querySelector('button')?.textContent).toContain('Más');
  });

  it('solo muestra accesos incluidos en las secciones permitidas', () => {
    const fixture = montar([
      { path: 'accounts', icon: 'accounts' },
      { path: 'settings', icon: 'settings' },
    ]);
    const enlaces = [...fixture.nativeElement.querySelectorAll('[data-slot=barra-inferior] a')].map((a: unknown) =>
      (a as HTMLAnchorElement).getAttribute('href'),
    );
    expect(enlaces).toEqual(['/accounts']);
  });

  it('Más abre una hoja con el resto de secciones, incluido Calendario, y no repite las de la barra', async () => {
    const fixture = montar(SECCIONES);
    expect(hojaMas()).toBeNull();
    fixture.nativeElement.querySelector('[data-slot=barra-inferior] button').click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const hoja = hojaMas();
    expect(hoja).not.toBeNull();
    expect([...hoja!.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
      '/calendar',
      '/people',
      '/settings',
    ]);
    expect(fixture.nativeElement.querySelector('[data-slot=barra-inferior] button').getAttribute('aria-expanded')).toBe(
      'true',
    );
  });

  it('la hoja Más tiene asa y secciones en rejilla de tres columnas con áreas táctiles', async () => {
    const fixture = montar(SECCIONES);
    fixture.nativeElement.querySelector('[data-slot=barra-inferior] button').click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const hoja = hojaMas()!;
    expect(hoja.querySelector('[data-slot=hoja-asa]')).not.toBeNull();
    const rejilla = hoja.querySelector('ul')!;
    expect(rejilla.className).toContain('grid-cols-3');
    expect(rejilla.querySelector('a')!.className).toContain('min-h-[5.5rem]');
  });

  it('marca la ruta activa con aria-current', async () => {
    const fixture = montar([{ path: 'accounts', icon: 'accounts' }], [{ path: 'accounts', children: [] }]);
    await TestBed.inject(Router).navigateByUrl('/accounts');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a').getAttribute('aria-current')).toBe('page');
  });

  it('distribuye el ancho entre dos accesos y actualiza Más al navegar sin recargar', async () => {
    const fixture = montar(
      [
        { path: 'accounts', icon: 'accounts' },
        { path: 'settings', icon: 'settings' },
      ],
      [
        { path: 'accounts', children: [] },
        { path: 'settings', children: [] },
      ],
    );
    const barra = fixture.nativeElement.querySelector('[data-slot=barra-inferior]');
    expect(barra.style.gridTemplateColumns).toContain('repeat(2,');
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/settings');
    fixture.detectChanges();
    expect(barra.querySelector('button').getAttribute('aria-current')).toBe('page');
    await router.navigateByUrl('/accounts');
    fixture.detectChanges();
    expect(barra.querySelector('button').getAttribute('aria-current')).toBeNull();
  });

  it('la hoja muestra la foto de la cuenta cuando la hay', async () => {
    const fixture = montar(SECCIONES);
    fixture.componentRef.setInput('usuario', {
      name: 'Ana Torres',
      email: 'ana@x.co',
      initials: 'AT',
      photoUrl: 'https://lh3.googleusercontent.com/a/foto',
    });
    fixture.componentInstance.abrirMas();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(hojaMas()?.querySelector('img')?.getAttribute('src')).toBe('https://lh3.googleusercontent.com/a/foto');
  });

  it('las acciones de la hoja emiten y cierran', async () => {
    const fixture = montar(SECCIONES);
    const cerrar = vi.fn();
    fixture.componentInstance.cerrarSesion.subscribe(cerrar);
    fixture.componentRef.setInput('usuario', { name: 'Ana Torres', email: 'ana@x.co', initials: 'AT' });
    fixture.componentInstance.abrirMas();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(hojaMas()?.textContent).toContain('Ana Torres');
    const salir = [...hojaMas()!.querySelectorAll('button')].find((b) => b.textContent?.includes('Cerrar sesión'));
    salir?.click();
    expect(cerrar).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.masAbierto()).toBe(false);
  });

  it('Reportar un problema emite reportarProblema y cierra', async () => {
    const fixture = montar(SECCIONES);
    const reportar = vi.fn();
    fixture.componentInstance.reportarProblema.subscribe(reportar);
    fixture.componentInstance.abrirMas();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const boton = [...hojaMas()!.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Reportar un problema'),
    );
    boton?.click();
    expect(reportar).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.masAbierto()).toBe(false);
  });
});
