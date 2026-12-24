import { expect, it } from 'vitest';
import { formatQuantity, readAmounts } from './plan-draft';

it('reads a quantity and a price in Bangla or English digits', () => {
  expect(readAmounts('১.৫', '৳৭৩')).toEqual({
    ok: true,
    quantity: '1.5',
    unitPriceMinor: 7300,
    total: 10_950,
  });
  expect(readAmounts('2', '0')).toMatchObject({ ok: true, quantity: '2', total: 0 });
});

it('keeps a quantity as it was typed, however fine', () => {
  // 125 g of something that costs ৳10,000 a kilo: not 0.13 of it.
  expect(readAmounts('০.১২৫', '10000')).toEqual({
    ok: true,
    quantity: '0.125',
    unitPriceMinor: 1_000_000,
    total: 125_000,
  });
  for (const [typed, quantity] of [
    ['0.004', '0.004'],
    ['.5', '0.5'],
    ['2.', '2'],
    ['007.50', '7.5'],
    [' ১,২০০ ', '1200'],
  ] as const) {
    expect(readAmounts(typed, '5')).toMatchObject({ ok: true, quantity });
  }
});

it('needs more than none of it, in a number we can store', () => {
  for (const quantity of ['0', '০', '0.000', '-1', '', '.', 'x', '1,2', '1e5', '0.1234567']) {
    expect(readAmounts(quantity, '5')).toEqual({ ok: false, problem: 'quantity' });
  }
});

it('needs a price, one that we can store the total of', () => {
  for (const price of ['', '৳', '-5', '1e5', '10000000000']) {
    expect(readAmounts('1', price)).toEqual({ ok: false, problem: 'price' });
  }
  expect(readAmounts('2', '9999999999.99')).toEqual({ ok: false, problem: 'price' });
});

it('shows a quantity in the digits of the language', () => {
  expect(formatQuantity('1.5', 'bn')).toBe('১.৫');
  expect(formatQuantity('1000.125', 'en')).toBe('1,000.125');
});
