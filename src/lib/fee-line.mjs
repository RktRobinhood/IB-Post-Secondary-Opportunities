import { html } from './html.mjs';

/**
 * How a fee is printed on a degree page, until the currency helper of #396
 * (src/lib/currency.mjs) lands. It takes the same arguments and prints the
 * same classes, so the swap is this one line, and this file goes:
 *
 *   export { feeHtml as feeLine } from './currency.mjs';
 */
const PER = { year: ' a year', semester: ' a semester', credit: ' a credit', programme: ' for the whole degree' };
const WHO = {
  'eu-eea': () => 'For EU, EEA and Swiss citizens.',
  'non-eu': () => 'For citizens from outside the EU, EEA and Switzerland.',
  citizens: (country) => `For citizens of ${country || 'that country'}.`,
  all: () => '',
};
const money = (fee) => {
  const digits = Number.isInteger(fee.amount) ? 0 : 2;
  const text = new Intl.NumberFormat('en', { style: 'currency', currency: fee.currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(fee.amount);
  return fee.currency === 'USD' ? `US${text}` : text.replace(/\u00a0/g, ' ');
};

export function feeLine(fees, { countryName = '' } = {}) {
  const list = [fees].flat().filter((f) => f && Number.isFinite(f.amount));
  return html`<span class="fee">${list.map((f) => {
    const who = WHO[f.group]?.(countryName);
    return html`<span class="fee__line"><b class="fee__main">${f.amount === 0 ? 'No tuition.' : `Officially ${money(f)}${PER[f.period] || ''}.`}</b>${who ? html` <span class="fee__who">${who}</span>` : ''}</span> `;
  })}</span>`;
}
