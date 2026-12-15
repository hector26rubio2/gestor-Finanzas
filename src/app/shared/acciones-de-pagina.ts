import { Directive, OnDestroy, OnInit, TemplateRef, inject } from '@angular/core';
import { HeaderActionsService } from './header-actions.service';

@Directive({ selector: 'ng-template[finAccionesDePagina]' })
export class AccionesDePaginaDirective implements OnInit, OnDestroy {
  private readonly plantilla = inject<TemplateRef<unknown>>(TemplateRef);
  private readonly servicio = inject(HeaderActionsService);

  ngOnInit(): void {
    this.servicio.plantillaDePagina.set(this.plantilla);
  }

  ngOnDestroy(): void {
    if (this.servicio.plantillaDePagina() === this.plantilla) this.servicio.plantillaDePagina.set(null);
  }
}
