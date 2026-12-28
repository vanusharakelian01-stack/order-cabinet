// Статусы глазами покупателя.
//
// Обработка заявки и оплата это два разных процесса, поэтому у состояния два
// независимых поля: `step` (где заявка) и `payment` (что с деньгами).
// `action` заполнено, только когда что-то нужно от покупателя.

export const STEPS = [
  { id: 'received', title: 'Заявка принята' },
  { id: 'matching', title: 'Подбор товаров' },
  { id: 'review', title: 'Ваше согласование' },
  { id: 'packing', title: 'Подготовка к отгрузке' },
  { id: 'shipped', title: 'Отгрузка' },
];

export const PAYMENTS = {
  none: { title: 'Пока не выставлен', tone: 'idle' },
  early: { title: 'Не оплачен, платить пока рано', tone: 'idle' },
  due: { title: 'Ждёт оплаты', tone: 'attention' },
  paid: { title: 'Оплачен', tone: 'done' },
};

// items: как показывать товарные строки
//   hidden   подбор ещё не начался, цен нет
//   matching часть строк подобрана, остальные в работе
//   final    подбор закончен, строки без предложения в заказ не входят
export const STATES = {
  received: {
    demoLabel: 'Принята',
    step: 'received',
    payment: 'none',
    items: 'hidden',
    headline: 'Мы получили вашу заявку',
    text: 'Менеджер проверяет список и скоро начнёт подбирать товары у поставщиков.',
    next: 'Подберём товары и покажем цены по каждой позиции.',
    action: null,
    next_states: ['matching'],
  },
  matching: {
    demoLabel: 'Идёт подбор',
    step: 'matching',
    payment: 'early',
    items: 'matching',
    headline: 'Подобрали {priced} из {total}, ищем оставшееся',
    text: 'Цены на подобранные товары уже можно посмотреть ниже.',
    next: 'Закончим подбор и попросим вас проверить предложение.',
    action: null,
    next_states: ['review'],
  },
  review: {
    demoLabel: 'Нужно согласие',
    step: 'review',
    payment: 'early',
    items: 'final',
    headline: 'Проверьте предложение',
    text: 'Подбор закончен. На позицию «{missing}» предложения не нашлось, поэтому в заказ она не входит.',
    next: 'После вашего согласия счёт можно оплачивать.',
    action: {
      primary: { label: 'Согласовать заказ', to: 'payment' },
      secondary: { label: 'Попросить искать дальше', to: 'matching' },
    },
    next_states: ['payment', 'matching'],
  },
  payment: {
    demoLabel: 'Ждёт оплаты',
    step: 'packing',
    waiting: true,
    payment: 'due',
    items: 'final',
    headline: 'Оплатите счёт, и мы начнём сборку',
    text: 'Заказ согласован. Сроки отгрузки считаются со дня оплаты.',
    next: 'Увидим оплату и начнём собирать заказ.',
    action: { download: true },
    next_states: ['packing'],
  },
  packing: {
    demoLabel: 'Собираем',
    step: 'packing',
    payment: 'paid',
    items: 'final',
    headline: 'Оплату получили, собираем заказ',
    text: 'У товаров разные сроки, поэтому заказ может прийти двумя частями.',
    next: 'Отгрузим то, что готово раньше, и сообщим вам.',
    action: null,
    next_states: ['partial', 'shipped'],
  },
  partial: {
    demoLabel: 'Отгружено частично',
    step: 'shipped',
    payment: 'paid',
    items: 'final',
    headline: 'Первая часть заказа отгружена',
    text: 'Остальные товары едут от поставщика, у них срок дольше.',
    next: 'Отгрузим оставшиеся позиции.',
    action: null,
    next_states: ['shipped'],
  },
  shipped: {
    demoLabel: 'Отгружено',
    step: 'shipped',
    complete: true,
    payment: 'paid',
    items: 'final',
    headline: 'Заказ отгружен полностью',
    text: 'Все согласованные позиции переданы в доставку.',
    next: null,
    action: null,
    next_states: [],
  },
};

// Учебные данные описывают именно это состояние: 9 из 10 подобраны, счёт не оплачен.
export const DEFAULT_STATE = 'matching';

export function stepStatus(stateId, stepIndex) {
  const state = STATES[stateId];
  const current = STEPS.findIndex((step) => step.id === state.step);
  if (stepIndex < current || (state.complete && stepIndex === current)) return 'done';
  if (stepIndex === current) return state.waiting ? 'waiting' : 'current';
  return 'next';
}
