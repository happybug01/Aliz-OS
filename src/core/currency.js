export const FALLBACK_RATES = Object.freeze({
  EUR: 1, USD: 1.09, GBP: 0.85, JPY: 164.5, CHF: 0.96, CAD: 1.48, AUD: 1.64, NZD: 1.79,
  MAD: 10.8, DZD: 146.5, TND: 3.4, XOF: 655.957, XAF: 655.957, CNY: 7.85, INR: 90.5, BRL: 5.5, MXN: 18.6, RUB: 98, KRW: 1450, SEK: 11.4, NOK: 11.7, DKK: 7.46, PLN: 4.3, TRY: 35.2, ZAR: 20.1
});

export const CURRENCIES = [
  { code: 'EUR', label: 'Euro (€)' }, { code: 'USD', label: 'Dollar US ($)' }, { code: 'GBP', label: 'Livre (£)' },
  { code: 'JPY', label: 'Yen (¥)' }, { code: 'CHF', label: 'Franc suisse' }, { code: 'CAD', label: 'Dollar CA' },
  { code: 'AUD', label: 'Dollar AU' }, { code: 'MAD', label: 'Dirham (MAD)' }, { code: 'DZD', label: 'Dinar (DZD)' },
  { code: 'TND', label: 'Dinar TN' }, { code: 'XOF', label: 'FCFA (XOF)' }, { code: 'CNY', label: 'Yuan (¥)' },
  { code: 'INR', label: 'Roupie' }, { code: 'BRL', label: 'Real' }, { code: 'MXN', label: 'Peso MX' }
];

export function sanitizeRates(input) {
  const base = 'EUR';
  const rates = {};
  const src = input && typeof input === 'object' && input.rates && typeof input.rates === 'object' ? input.rates : FALLBACK_RATES;
  for (const [code, v] of Object.entries(src)) {
    const n = Number(v);
    if (/^[A-Z]{3}$/.test(code) && Number.isFinite(n) && n > 0) rates[code] = n;
  }
  if (!rates.EUR) rates.EUR = 1;
  return { base, rates, at: Number.isFinite(input?.at) ? input.at : null, offline: !(input && input.at) };
}

export function convert(amount, from, to, ratesInput) {
  const { rates } = sanitizeRates(ratesInput);
  const v = Number(amount);
  if (!Number.isFinite(v)) throw new Error('Montant non numérique');
  if (!rates[from]) throw new Error(`Devise inconnue : ${from}`);
  if (!rates[to]) throw new Error(`Devise inconnue : ${to}`);
  return v / rates[from] * rates[to];
}

export function formatMoney(v, code) {
  const n = Number(v);
  if (!Number.isFinite(n)) return String(v);
  const rounded = Math.round(n * 100) / 100;
  return `${rounded.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${code}`;
}
