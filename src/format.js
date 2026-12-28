// Деньги везде хранятся целым числом копеек, рубли появляются только при выводе.

const NBSP = '\u00A0';

export function formatMoney(kopecks) {
  const hasKopecks = kopecks % 100 !== 0;
  const number = new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: hasKopecks ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(kopecks / 100);
  return `${number}${NBSP}₽`;
}

// plural(1, ['позиция', 'позиции', 'позиций']) → «позиция»
export function plural(n, [one, few, many]) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function formatEta(eta) {
  return eta.replace(/(\d)-(\d)/, '$1–$2').replace(/(\d) /, `$1${NBSP}`);
}

// Не даём оторвать «45°» и «3000 мм» от остального названия при переносе строки.
export function keepUnits(name) {
  return name.replace(/, (\d+°)/g, `,${NBSP}$1`).replace(/(\d) (мм?)(?=$|[\s,])/g, `$1${NBSP}$2`);
}

export function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
}
