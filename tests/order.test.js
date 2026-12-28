import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { formatEta, formatMoney, plural } from '../src/format.js';
import { summarize } from '../src/order.js';
import { DEFAULT_STATE, PAYMENTS, STATES, STEPS, stepStatus } from '../src/statuses.js';

const order = JSON.parse(readFileSync(new URL('../data/order.json', import.meta.url), 'utf8'));

test('итог по 9 позициям равен 131 786 ₽ и сходится с данными', () => {
  const summary = summarize(order);
  assert.equal(summary.totalKopecks, 13178600);
  assert.equal(summary.pricedCount, 9);
  assert.equal(summary.isConsistent, true);
});

test('позиция без предложения не считается бесплатной', () => {
  assert.deepEqual(summarize(order).unpriced.map((item) => item.id), [10]);
});

test('ошибка в сумме строки будет замечена', () => {
  const broken = structuredClone(order);
  broken.items[0].lineTotalKopecks += 1;
  assert.equal(summarize(broken).isConsistent, false);
});

test('у каждого состояния есть этап, оплата и рабочие переходы', () => {
  for (const state of Object.values(STATES)) {
    assert.ok(STEPS.some((step) => step.id === state.step));
    assert.ok(PAYMENTS[state.payment]);
    for (const id of state.next_states) assert.ok(STATES[id]);
    if (state.action?.primary) {
      assert.ok(state.next_states.includes(state.action.primary.to));
      assert.ok(state.next_states.includes(state.action.secondary.to));
    }
  }
});

test('по умолчанию открыт подбор: первый этап пройден, второй идёт', () => {
  const steps = STEPS.map((_, index) => stepStatus(DEFAULT_STATE, index));
  assert.deepEqual(steps, ['done', 'current', 'next', 'next', 'next']);
});

test('форматирование', () => {
  assert.equal(formatMoney(13178600).replace(/\s/g, ' '), '131 786 ₽');
  assert.equal(plural(1, ['позиция', 'позиции', 'позиций']), 'позиция');
  assert.equal(plural(12, ['позиция', 'позиции', 'позиций']), 'позиций');
  assert.match(formatEta('2-3 рабочих дня после оплаты'), /^2–3\sрабочих/);
});
