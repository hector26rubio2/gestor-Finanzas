import { required, validate, type SchemaFn } from '@angular/forms/signals';

export interface DatosDeAbono {
  date: string;
  amount: number | null;
  interest: number | null;
  account: string;
  note: string;
  category: string;
  exchangeRate: number | null;
  exchangeRateExact?: string;
  exchangeRatePrefilled: boolean;
  exchangeRateDate: string;
}

export function esquemaDeAbono(
  pendiente: () => number,
  traducir: (clave: string) => string,
  sinFondos: () => boolean = () => false,
  necesitaTasa: () => boolean = () => false,
  tasaValida: () => boolean = () => true,
): SchemaFn<DatosDeAbono> {
  return (campo) => {
    required(campo.date, { message: () => traducir('form.management.error.startRequired') });
    required(campo.account, { message: () => traducir('form.debtPayment.error.account') });
    validate(campo.exchangeRate, () =>
      necesitaTasa() && !tasaValida()
        ? { kind: 'exchangeRateInvalid', message: traducir('form.movement.error.exchangeRatePositive') }
        : undefined,
    );
    validate(campo.interest, ({ value, valueOf }) =>
      (value() ?? 0) < 0 || (value() ?? 0) > (valueOf(campo.amount) ?? 0)
        ? { kind: 'interestRange', message: traducir('form.debtPayment.error.interest') }
        : undefined,
    );
    validate(campo.amount, ({ value }) => {
      const importe = value() ?? 0;
      if (!(importe > 0)) return { kind: 'amountPositive', message: traducir('form.movement.error.amountPositive') };
      return importe > pendiente() + 0.005
        ? { kind: 'amountExceeds', message: traducir('form.debtPayment.error.exceeds') }
        : sinFondos()
          ? { kind: 'insufficientFunds', message: traducir('form.debtPayment.error.insufficientFunds') }
          : undefined;
    });
  };
}
