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

it('needs more than none of it', () => {
  for (const quantity of ['0', '০', '0.001', '-1', '', 'x']) {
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
