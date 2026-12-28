// Загрузка заявки и расчёты по ней. Когда появится API, меняется только loadOrder.

export async function loadOrder(url = 'data/order.json') {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Заявка не загрузилась: ${response.status}`);
  return response.json();
}

export const isPriced = (item) => item.lineTotalKopecks !== null;

// Суммы считаем сами и сверяем с данными: расхождение не должно дойти до покупателя.
export function summarize(order) {
  const priced = order.items.filter(isPriced);
  const total = priced.reduce((sum, item) => sum + item.quantity * item.unitPriceKopecks, 0);
  const linesMatch = priced.every(
    (item) => item.quantity * item.unitPriceKopecks === item.lineTotalKopecks,
  );
  return {
    totalKopecks: total,
    pricedCount: priced.length,
    unpriced: order.items.filter((item) => !isPriced(item)),
    itemCount: order.items.length,
    isConsistent: linesMatch && total === order.totalKopecks,
  };
}
