export interface TextosPdfCompuesto {
  readonly documento: string;
  readonly resumen: string;
  readonly comparacion: string;
  readonly base: string;
  readonly referencia: string;
  readonly variacion: string;
  readonly neto: string;
  readonly graficas: string;
  readonly anexo: string;
  readonly metodologia: string;
  readonly notaComparacion: string;
  readonly hallazgos: string;
  readonly mayorCategoria: string;
  readonly valorDestacado: string;
  readonly pagina: string;
  readonly periodoGrafica: string;
  readonly notaAnexo: string;
}

const ES: TextosPdfCompuesto = {
  documento: 'Informe financiero',
  resumen: 'Resumen ejecutivo',
  comparacion: 'Comparación con el periodo anterior',
  base: 'Principal',
  referencia: 'Anterior',
  variacion: 'Diferencia',
  neto: 'Flujo neto',
  graficas: 'Análisis visual',
  anexo: 'Anexo · Movimientos del periodo principal',
  metodologia: 'Ingresos y gastos económicos confirmados; el neto no es saldo bancario.',
  notaComparacion: 'Periodos de igual duración y con los mismos filtros.',
  hallazgos: 'Hallazgos del periodo',
  mayorCategoria: 'Categoría con mayor gasto',
  valorDestacado: 'Mayor magnitud mostrada',
  pagina: 'Página',
  periodoGrafica: 'Fuente',
  notaAnexo: 'Incluye todos los movimientos confirmados que cumplen el filtro.',
};

const TEXTOS: Readonly<Record<string, TextosPdfCompuesto>> = {
  es: ES,
  en: {
    documento: 'Financial report',
    resumen: 'Executive summary',
    comparacion: 'Comparison with the preceding period',
    base: 'Main',
    referencia: 'Previous',
    variacion: 'Difference',
    neto: 'Net flow',
    graficas: 'Visual analysis',
    anexo: 'Appendix · Movements in the main period',
    metodologia: 'Confirmed economic income and expenses; net flow is not a bank balance.',
    notaComparacion: 'Both periods have the same length and filters.',
    hallazgos: 'Key findings',
    mayorCategoria: 'Highest spending category',
    valorDestacado: 'Largest displayed magnitude',
    pagina: 'Page',
    periodoGrafica: 'Source',
    notaAnexo: 'Includes every confirmed movement matching the filter.',
  },
  fr: {
    documento: 'Rapport financier',
    resumen: 'Synthèse',
    comparacion: 'Comparaison avec la période précédente',
    base: 'Principale',
    referencia: 'Précédente',
    variacion: 'Écart',
    neto: 'Flux net',
    graficas: 'Analyse visuelle',
    anexo: 'Annexe · Mouvements de la période principale',
    metodologia: 'Revenus et dépenses confirmés ; le flux net n’est pas un solde bancaire.',
    notaComparacion: 'Les périodes ont la même durée et les mêmes filtres.',
    hallazgos: 'Points clés',
    mayorCategoria: 'Catégorie la plus dépensière',
    valorDestacado: 'Plus grande valeur absolue affichée',
    pagina: 'Page',
    periodoGrafica: 'Source',
    notaAnexo: 'Inclut tous les mouvements confirmés correspondant au filtre.',
  },
  pt: {
    documento: 'Relatório financeiro',
    resumen: 'Resumo executivo',
    comparacion: 'Comparação com o período anterior',
    base: 'Principal',
    referencia: 'Anterior',
    variacion: 'Diferença',
    neto: 'Fluxo líquido',
    graficas: 'Análise visual',
    anexo: 'Anexo · Movimentos do período principal',
    metodologia: 'Receitas e despesas confirmadas; o fluxo líquido não é saldo bancário.',
    notaComparacion: 'Os períodos têm a mesma duração e os mesmos filtros.',
    hallazgos: 'Destaques do período',
    mayorCategoria: 'Categoria com maior despesa',
    valorDestacado: 'Maior magnitude exibida',
    pagina: 'Página',
    periodoGrafica: 'Fonte',
    notaAnexo: 'Inclui todos os movimentos confirmados que atendem ao filtro.',
  },
};

export function textosPdfCompuesto(idioma: string): TextosPdfCompuesto {
  return TEXTOS[idioma.split('-')[0].toLowerCase()] ?? ES;
}
