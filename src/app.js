import { escapeHtml, formatEta, formatMoney, keepUnits, plural } from './format.js';
import { isPriced, loadOrder, summarize } from './order.js';
import { DEFAULT_STATE, PAYMENTS, STATES, STEPS, stepStatus } from './statuses.js';

const INVOICE_URL = 'assets/invoice-demo.pdf';
const POSITIONS = ['позиция', 'позиции', 'позиций'];

const $ = (id) => document.getElementById(id);
const STEP_NOTE = { done: 'пройдено', current: 'сейчас', waiting: 'ждём оплату', next: 'впереди' };

function fill(text, order, summary) {
  return escapeHtml(
    text
      .replace('{priced}', summary.pricedCount)
      .replace('{total}', summary.itemCount)
      .replace('{missing}', summary.unpriced.map((item) => item.clientName).join(', ')),
  );
}

function invoiceButton(order, style, label = 'Скачать счёт, PDF') {
  return `<a class="button ${style}" href="${INVOICE_URL}" download="Счёт ${escapeHtml(order.invoice.number)}.pdf">${label}</a>`;
}

function renderStatus(stateId, order, summary) {
  const state = STATES[stateId];
  const { action } = state;
  let buttons = '';
  if (action?.primary) {
    buttons = `
      <button class="button button--main" data-go="${action.primary.to}">${action.primary.label}</button>
      <button class="button button--quiet" data-go="${action.secondary.to}">${action.secondary.label}</button>`;
  } else if (action?.download) {
    buttons = invoiceButton(order, 'button--main');
  }
  return `
    <p class="need ${action ? 'need--yes' : ''}">${action ? 'Нужно ваше действие' : 'От вас ничего не требуется'}</p>
    <h2>${fill(state.headline, order, summary)}</h2>
    <p class="status__text">${fill(state.text, order, summary)}</p>
    ${buttons ? `<div class="status__buttons">${buttons}</div>` : ''}
    ${state.next ? `<p class="status__next"><b>Дальше:</b> ${state.next}</p>` : ''}`;
}

function renderPipe(stateId) {
  return STEPS.map((step, index) => {
    const status = stepStatus(stateId, index);
    const now = status === 'current' || status === 'waiting' ? ' aria-current="step"' : '';
    return `
      <li class="pipe__step pipe__step--${status}"${now}>
        <span class="pipe__joint" aria-hidden="true"></span>
        <span class="pipe__title">${step.title}</span>
        <span class="pipe__note">${STEP_NOTE[status]}</span>
      </li>`;
  }).join('');
}

function renderMoney(stateId, order, summary) {
  const state = STATES[stateId];
  const payment = PAYMENTS[state.payment];
  const badge = `<p class="payment payment--${payment.tone}"><span>Счёт</span> ${payment.title}</p>`;

  if (state.items === 'hidden') {
    return `
      <h2 class="money__label">Сумма заказа</h2>
      <p class="money__empty">Появится, когда подберём первые товары</p>
      ${badge}`;
  }

  const left = summary.unpriced.length;
  const names = summary.unpriced.map((item) => `«${escapeHtml(item.clientName)}»`).join(', ');
  const isFinal = state.items === 'final';
  const note = isFinal
    ? `Без позиции ${names}: на неё нет предложения.`
    : `Это не окончательный итог. Ещё ${left} ${plural(left, POSITIONS)} без цены: ${names}. Когда подберём, сумма может вырасти.`;

  return `
    <h2 class="money__label">${isFinal ? 'Сумма заказа' : 'Сумма на сейчас'}</h2>
    <p class="money__total">${formatMoney(summary.totalKopecks)}</p>
    <p class="money__count">за ${summary.pricedCount} из ${summary.itemCount} позиций</p>
    <p class="money__note">${note}</p>
    ${badge}
    ${state.action?.download ? '' : invoiceButton(order, 'button--line')}
    <p class="money__file">${escapeHtml(order.invoice.number)}, ${summary.pricedCount} позиций. ${escapeHtml(order.invoice.note)}</p>`;
}

// Короткий срок отгрузки берём из данных: в частичной отгрузке уехали самые быстрые позиции.
function shippingText(stateId, item, fastestEta) {
  if (stateId === 'shipped') return 'Отгружено';
  if (stateId === 'partial') return item.shippingEta === fastestEta ? 'Отгружено' : 'Готовим к отгрузке';
  return item.shippingEta ? formatEta(item.shippingEta) : 'Срок уточняем';
}

function renderItem(item, stateId, fastestEta) {
  const mode = STATES[stateId].items;
  const quantity = `${item.quantity}\u00A0${escapeHtml(item.unit)}`;
  const asked = `
    <div class="item__asked">
      <span class="item__caption">Вы просили</span>
      <span class="item__name">${escapeHtml(keepUnits(item.clientName))}</span>
    </div>`;

  if (mode === 'hidden' || !isPriced(item)) {
    const text = {
      hidden: ['Ещё не подбирали', 'Цена появится после подбора'],
      matching: ['Ищем у поставщиков', 'Цена и срок появятся здесь. В сумму и счёт позиция пока не входит.'],
      final: ['Предложения не нашлось', 'В заказ и счёт позиция не входит.'],
    }[mode];
    return `
      <li class="item item--${{ hidden: 'untouched', matching: 'pending', final: 'missing' }[mode]}">
        <span class="item__number">${item.id}</span>
        ${asked}
        <div class="item__offer">
          <span class="item__caption">Мы предлагаем</span>
          <span class="item__name">${text[0]}</span>
          <span class="item__meta">${text[1]}</span>
        </div>
        <div class="item__quantity"><span class="item__caption">Количество</span>${quantity}</div>
        <div class="item__price"><span class="item__caption">Цена</span><span class="item__none">${mode === 'hidden' ? 'позже' : 'нет цены'}</span></div>
        <div class="item__sum"><span class="item__caption">Сумма</span><span class="item__none">${mode === 'hidden' ? 'позже' : 'не в сумме'}</span></div>
      </li>`;
  }

  return `
    <li class="item">
      <span class="item__number">${item.id}</span>
      ${asked}
      <div class="item__offer">
        <span class="item__caption">Мы предлагаем</span>
        <span class="item__name">${escapeHtml(keepUnits(item.supplierName))}</span>
        <span class="item__meta">${escapeHtml(item.supplierSku)}<span class="item__eta">${shippingText(stateId, item, fastestEta)}</span></span>
      </div>
      <div class="item__quantity"><span class="item__caption">Количество</span>${quantity}</div>
      <div class="item__price"><span class="item__caption">Цена</span>${formatMoney(item.unitPriceKopecks)}</div>
      <div class="item__sum"><span class="item__caption">Сумма</span>${formatMoney(item.lineTotalKopecks)}</div>
    </li>`;
}

function renderPayer({ payer }) {
  const rows = [
    ['Организация', payer.name],
    ['ИНН', payer.inn],
    ['КПП', payer.kpp],
    ['Адрес', payer.address],
    ['Почта', payer.email],
  ];
  return rows
    .map(([name, value]) => `<div><dt>${name}</dt><dd>${escapeHtml(value)}</dd></div>`)
    .join('');
}

function readState() {
  const id = new URLSearchParams(location.search).get('state');
  return Object.hasOwn(STATES, id ?? '') ? id : DEFAULT_STATE;
}

function start(order) {
  const summary = summarize(order);
  if (!summary.isConsistent) throw new Error('Суммы в заявке не сходятся');

  const etas = order.items.filter(isPriced).map((item) => item.shippingEta);
  const fastestEta = etas.sort((a, b) => parseInt(a, 10) - parseInt(b, 10))[0];

  $('number').textContent = `Заявка №\u00A0${order.number}`;
  $('buyer').textContent = order.payer.name;
  $('payer').innerHTML = renderPayer(order);
  $('payer-note').textContent = order.payer.note;
  $('demo').innerHTML = Object.entries(STATES)
    .map(([id, state]) => `<button type="button" data-go="${id}">${state.demoLabel}</button>`)
    .join('');

  const render = (stateId) => {
    $('status').innerHTML = renderStatus(stateId, order, summary);
    $('pipe').innerHTML = renderPipe(stateId);
    $('money').innerHTML = renderMoney(stateId, order, summary);
    $('items').innerHTML = order.items.map((item) => renderItem(item, stateId, fastestEta)).join('');
    $('items-count').textContent = `${summary.itemCount} ${plural(summary.itemCount, POSITIONS)}`;
    for (const button of $('demo').children) {
      const isCurrent = button.dataset.go === stateId;
      button.setAttribute('aria-pressed', String(isCurrent));
      if (isCurrent) $('demo').scrollLeft = button.offsetLeft - $('demo').offsetLeft - 16;
    }
  };

  document.addEventListener('click', (event) => {
    const target = event.target.closest('[data-go]');
    if (!target) return;
    const fromStatus = $('status').contains(target);
    history.pushState(null, '', `?state=${target.dataset.go}`);
    render(target.dataset.go);
    // Нажатая кнопка исчезла вместе со старым статусом: переводим фокус на новый.
    if (fromStatus) $('status').focus();
  });
  window.addEventListener('popstate', () => render(readState()));

  render(readState());
  document.body.classList.add('is-ready');
}

loadOrder()
  .then(start)
  .catch((error) => {
    console.error(error);
    $('error').hidden = false;
    $('page').hidden = true;
  });
