import { Component, input } from '@angular/core';

@Component({
  selector: 'fin-bank-card',
  host: {
    class:
      'relative flex aspect-[1.6/1] flex-col justify-between overflow-hidden rounded-card bg-[var(--card-color)] px-[18px] py-4 text-start text-white shadow-card',
    '[style.--card-color]': 'color()',
  },
  template: `
    <span class="flex items-start justify-between">
      <span class="text-xs font-bold tracking-widest opacity-85">{{ typeLabel() }}</span>
      @if (currency()) {
        <small data-slot="moneda" class="rounded-full bg-black/35 px-2 py-0.5 text-xs font-semibold">{{
          currency()
        }}</small>
      } @else {
        <i class="h-[22px] w-[30px] rounded-md bg-white/25" aria-hidden="true"></i>
      }
    </span>
    @if (numberLabel()) {
      <em class="text-[1.02rem] font-semibold tracking-[0.12em] not-italic">{{ numberLabel() }}</em>
    }
    <span class="flex flex-col gap-1.5">
      <b class="text-sm font-bold">{{ name() }}</b>
      <small class="flex justify-between gap-2 opacity-90">
        {{ balanceLabel() }}
        <strong>{{ balance() }}</strong>
      </small>
    </span>
  `,
})
export class BankCardComponent {
  readonly color = input.required<string>();
  readonly typeLabel = input.required<string>();
  readonly numberLabel = input.required<string>();
  readonly name = input.required<string>();
  readonly balanceLabel = input.required<string>();
  readonly balance = input.required<string>();
  readonly currency = input('');
}
