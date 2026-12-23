import { AccionDeUsuario } from '@core/http/accion';
import { CODIGO_CANCELADA, RegistroDePeticiones } from '@core/http/registro-de-peticiones';
import { HistorialDeNavegacion } from '@core/routing/historial-de-navegacion';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { BrnQuestionnaireImports } from '@spartan-ng/brain/questionnaire';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { HlmInput } from '@spartan-ng/helm/input';
import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { FinanceApiClient } from '@core/api/api-client';
import { ConsoleBufferService } from '@core/utils/console-buffer';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state/store';
import { APP_VERSION } from '@core/utils/version';
import { IconComponent } from '@ui/icon/icon';
import { UiOption } from '@ui/select/select';
import { OverlayComponent } from '@ui/overlay/overlay';

const MAX_SCREENSHOT_BASE64_CHARS = 700_000;
const ESCALA_MINIMA = 1.5;
const ESCALA_MAXIMA = 2;
const SIN_CAPTURA = 'data-sin-captura';
const PLAZO_DE_CAPTURA_MS = 15_000;
const PLAZO_POR_RECURSO_MS = 5_000;

function antesDeVencer<T>(plazoMs: number, trabajo: (vencimiento: AbortSignal) => Promise<T>): Promise<T> {
  const control = new AbortController();
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const vencido = new Promise<never>((_, rechazar) => {
    reloj = setTimeout(() => {
      control.abort();
      rechazar(new Error(`La captura superó ${plazoMs} ms`));
    }, plazoMs);
  });
  return Promise.race([trabajo(control.signal), vencido]).finally(() => clearTimeout(reloj));
}

function pesaDemasiado(dataUrl: string): boolean {
  return dataUrl.length - dataUrl.indexOf(',') - 1 > MAX_SCREENSHOT_BASE64_CHARS;
}

function conexion(): string | null {
  const red = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
  return red?.effectiveType ?? null;
}

@Component({
  selector: 'app-bug-report',
  imports: [
    HlmButton,
    BrnQuestionnaireImports,
    HlmTextarea,
    HlmInput,
    CommonModule,
    FormsModule,
    IconComponent,
    OverlayComponent,
  ],
  templateUrl: './bug-report.html',
})
export class BugReportButtonComponent {
  private readonly store = inject(AppStore);
  private readonly api = inject(FinanceApiClient);
  private readonly consoleBuffer = inject(ConsoleBufferService);
  private readonly router = inject(Router);
  private readonly accion = inject(AccionDeUsuario);
  private readonly peticiones = inject(RegistroDePeticiones);
  private readonly navegacion = inject(HistorialDeNavegacion);
  private readonly config = inject(RUNTIME_CONFIG);
  private readonly inicioDeSesion = Date.now();
  private accionReportada: string | null = null;
  readonly i18n = inject(I18nService);

  readonly open = signal(false);
  readonly preparando = signal(false);
  readonly resumenTecnico = signal({ peticiones: 0, fallidas: 0, pantallas: 0 });
  readonly done = signal(false);
  readonly activeItem = signal<string | null>(null);
  readonly sending = signal(false);
  readonly capturingScreenshot = signal(false);
  readonly screenshotDataUrl = signal<string | null>(null);
  readonly screenshotTooLarge = signal(false);
  readonly screenshotFailed = signal(false);
  readonly githubStatus = signal<string>('disabled');
  readonly githubDetail = signal<string | null>(null);
  readonly includeScreenshot = signal(true);
  readonly githubIssueUrl = signal<string | null>(null);

  title = '';
  description = '';
  stepsToReproduce = '';
  severity: 'low' | 'medium' | 'high' | 'critical' = 'medium';

  readonly severityOptions = computed<readonly UiOption[]>(() => [
    { value: 'low', label: this.i18n.t('bugReport.severity.low') },
    { value: 'medium', label: this.i18n.t('bugReport.severity.medium') },
    { value: 'high', label: this.i18n.t('bugReport.severity.high') },
    { value: 'critical', label: this.i18n.t('bugReport.severity.critical') },
  ]);

  readonly consoleTail = () => this.consoleBuffer.snapshot().slice(-10);

  async launch(): Promise<void> {
    if (this.preparando() || this.open()) return;
    this.reset();
    this.accionReportada = this.accion.ultimaConActividad();
    const peticiones = this.peticiones.ultimas();
    this.resumenTecnico.set({
      peticiones: peticiones.length,
      fallidas: peticiones.filter((p) => p.status >= 400 || (p.status === 0 && p.code !== CODIGO_CANCELADA)).length,
      pantallas: this.navegacion.recientes().length,
    });
    this.preparando.set(true);
    await this.captureScreenshot();
    this.preparando.set(false);
    this.open.set(true);
  }

  close(): void {
    this.open.set(false);
  }

  private reset(): void {
    this.done.set(false);
    this.activeItem.set(null);
    this.title = '';
    this.description = '';
    this.stepsToReproduce = '';
    this.severity = 'medium';
    this.screenshotDataUrl.set(null);
    this.screenshotTooLarge.set(false);
    this.screenshotFailed.set(false);
    this.includeScreenshot.set(true);
    this.githubIssueUrl.set(null);
    this.sending.set(false);
  }

  itemChanged(name: string | null): void {
    this.activeItem.set(name);
  }

  private get canSubmit(): boolean {
    return this.title.trim().length > 0 && this.description.trim().length > 0;
  }

  private async captureScreenshot(): Promise<void> {
    if (this.screenshotDataUrl()) return;
    this.capturingScreenshot.set(true);
    try {
      const dataUrl = await antesDeVencer(PLAZO_DE_CAPTURA_MS, (vencimiento) => this.renderizarCaptura(vencimiento));
      if (pesaDemasiado(dataUrl)) {
        this.screenshotTooLarge.set(true);
        this.includeScreenshot.set(false);
      } else {
        this.screenshotDataUrl.set(dataUrl);
      }
    } catch (error) {
      console.warn('No se pudo capturar la pantalla', error);
      this.screenshotDataUrl.set(null);
      this.screenshotFailed.set(true);
      this.store.toast.set(this.i18n.t('bugReport.screenshot.failed'));
    } finally {
      this.capturingScreenshot.set(false);
    }
  }

  private async renderizarCaptura(vencimiento: AbortSignal): Promise<string> {
    const { domToWebp } = await import('modern-screenshot');
    const densidad = Math.min(Math.max(window.devicePixelRatio || 1, ESCALA_MINIMA), ESCALA_MAXIMA);
    const intentos = [
      { scale: densidad, quality: 0.92 },
      { scale: densidad, quality: 0.85 },
      { scale: Math.max(1, densidad * 0.75), quality: 0.85 },
      { scale: 1, quality: 0.8 },
    ];
    let dataUrl = '';
    for (const intento of intentos) {
      if (vencimiento.aborted) break;
      dataUrl = await domToWebp(document.documentElement, {
        ...intento,
        timeout: PLAZO_POR_RECURSO_MS,
        width: window.innerWidth,
        height: window.innerHeight,
        style: { transform: `translate(${-window.scrollX}px, ${-window.scrollY}px)` },
        backgroundColor: getComputedStyle(document.body).backgroundColor,
        filter: (node) =>
          !(
            node instanceof HTMLElement &&
            (node.classList.contains('cdk-overlay-container') || node.hasAttribute(SIN_CAPTURA))
          ),
      });
      if (!pesaDemasiado(dataUrl)) break;
    }
    return dataUrl;
  }

  pickSeverity(event: Event, value: string): void {
    if ((event.target as HTMLInputElement).checked) this.severity = value as typeof this.severity;
  }

  pickScreenshot(event: Event): void {
    this.toggleScreenshot((event.target as HTMLInputElement).checked);
  }

  toggleScreenshot(include: boolean): void {
    this.includeScreenshot.set(include);
  }

  private collectSystemInfo(): Record<string, unknown> {
    return {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      language: navigator.language,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      screen: `${screen.width}x${screen.height} @${window.devicePixelRatio || 1}x`,
      pixelRatio: window.devicePixelRatio || 1,
      url: this.router.url,
      timestamp: new Date().toISOString(),
      appVersion: APP_VERSION,
      commit: this.config.commit ?? null,
      user: this.store.user()?.email ?? null,
      organization: this.store.organization()?.name ?? null,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      theme: this.store.preferences().theme,
      density: this.store.preferences().density,
      online: navigator.onLine,
      connection: conexion(),
      uptimeSeconds: Math.round((Date.now() - this.inicioDeSesion) / 1000),
      permissionCount: this.store.user()?.capabilities.length ?? 0,
      featureFlags: Object.entries(this.store.featureFlags())
        .filter(([, activa]) => activa)
        .map(([clave]) => clave),
      navigation: this.navegacion.recientes(),
      requests: this.peticiones.ultimas(),
    };
  }

  async submit(event?: Event): Promise<void> {
    event?.preventDefault();
    if (!this.canSubmit || this.sending()) return;
    this.sending.set(true);
    try {
      const screenshot = this.includeScreenshot() ? this.screenshotDataUrl() : null;
      const result = await firstValueFrom(
        this.api.reportBug({
          title: this.title.trim(),
          description: this.description.trim(),
          stepsToReproduce: this.stepsToReproduce.trim() || undefined,
          severity: this.severity,
          url: this.router.url,
          consoleLogJson: JSON.stringify(this.consoleBuffer.snapshot().slice(-50)),
          systemInfoJson: JSON.stringify(this.collectSystemInfo()),
          screenshotBase64: screenshot ? screenshot.slice(screenshot.indexOf(',') + 1) : undefined,
          traceId: this.accionReportada ?? undefined,
        }),
      );
      this.githubIssueUrl.set(result.githubIssueUrl);
      this.githubStatus.set(result.githubStatus ?? 'disabled');
      this.githubDetail.set(result.githubDetail ?? null);
      this.done.set(true);
    } catch {
      this.store.toast.set(this.i18n.t('bugReport.toast.failed'));
    } finally {
      this.sending.set(false);
    }
  }
}
