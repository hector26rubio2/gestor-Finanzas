import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { MobileNavigationComponent } from './mobile-navigation';

describe('Navegación móvil', () => {
  it('solo muestra accesos incluidos en las rutas permitidas', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(MobileNavigationComponent);
    fixture.componentRef.setInput('items', [
      { path: 'accounts', icon: 'accounts' },
      { path: 'settings', icon: 'settings' },
    ]);
    fixture.detectChanges();
    expect(
      [...fixture.nativeElement.querySelectorAll('a')].map((a: unknown) =>
        (a as HTMLAnchorElement).getAttribute('href'),
      ),
    ).toEqual(['/accounts']);
    const abrir = vi.fn();
    fixture.componentInstance.openMenu.subscribe(abrir);
    fixture.nativeElement.querySelector('button').click();
    expect(abrir).toHaveBeenCalledOnce();
  });

  it('marca la ruta activa y refleja el estado del menú', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'accounts', children: [] }])] });
    const fixture = TestBed.createComponent(MobileNavigationComponent);
    fixture.componentRef.setInput('items', [{ path: 'accounts', icon: 'accounts' }]);
    fixture.componentRef.setInput('expanded', true);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/accounts');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a').getAttribute('aria-current')).toBe('page');
    expect(fixture.nativeElement.querySelector('button').getAttribute('aria-expanded')).toBe('true');
  });
});
