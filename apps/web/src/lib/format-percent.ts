/** 33.33 -> "৩৩.৩৩%" */
export const formatPercent = (percent: number, locale: 'bn' | 'en'): string =>
  `${new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-BD', {
    maximumFractionDigits: 2,
  }).format(percent)}%`;
