import { Directive, OnDestroy, OnInit, TemplateRef, inject } from '@angular/core';
import { HeaderActionsService } from './header-actions.service';

@Directive({ selector: 'ng-template[finAccionesDeSeccion]' })
export class AccionesDeSeccionDirective implements OnInit, OnDestroy {
  private readonly plantilla = inject<TemplateRef<unknown>>(TemplateRef);
  private readonly servicio = inject(HeaderActionsService);

  ngOnInit(): void {
    this.servicio.accionesDeSeccion.set(this.plantilla);
  }

  ngOnDestroy(): void {
    if (this.servicio.accionesDeSeccion() === this.plantilla) this.servicio.accionesDeSeccion.set(null);
  }
}
