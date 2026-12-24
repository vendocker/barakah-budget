// @vitest-environment jsdom
import { SAVINGS_SOURCES, type Sector, type SectorKind } from '@barakah/shared';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addCustomSector,
  addFamilySector,
  deleteSector,
  moveMoney,
  setSplits,
  updateSector,
  withdrawMoney,
} from '../../lib/savings-actions';
import { mockDialogs } from '../../test/dialogs';
import { SectorList } from './sector-list';

// Ports dev-taki's SavingsPage.test.tsx. Its case about the emergency range comes with plan 07's
// expenses.
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('../../lib/savings-actions', () => ({
  addCustomSector: vi.fn(),
  addFamilySector: vi.fn(),
  deleteSector: vi.fn(),
  moveMoney: vi.fn(),
  setSplits: vi.fn(),
  updateSector: vi.fn(),
  withdrawMoney: vi.fn(),
}));

const s = (id: string, kind: SectorKind, name: string, changes: Partial<Sector> = {}): Sector => ({
  id,
  kind,
  name,
  targetMinor: null,
  splitPercent: null,
  splitAmountMinor: null,
  sort: 0,
  balanceMinor: 0,
  ...changes,
});
const defaults = [
  s('em', 'emergency', 'জরুরি তহবিল', {
    splitPercent: 40,
    balanceMinor: 3_000_000,
    targetMinor: 6_000_000,
  }),
  s('sa', 'sadaqah', 'সদকা', { splitPercent: 10 }),
  s('in', 'investment', 'হালাল বিনিয়োগ', { splitPercent: 30 }),
  s('go', 'goal', 'লক্ষ্য', { splitPercent: 20 }),
  s('un', 'unallocated', 'অবণ্টিত', { balanceMinor: 50_000 }),
];

interface Props {
  ledgerId?: string;
  month?: string;
  canWrite?: boolean;
  sectors?: Sector[];
  locale?: 'bn' | 'en';
}
function setup(props: Props = {}) {
  const page = ({ locale = 'bn', ...p }: Props) => (
    <I18nProvider locale={locale}>
      <SectorList ledgerId="L" month="2026-11-01" canWrite sectors={defaults} {...p} />
    </I18nProvider>
  );
  const { rerender } = render(page(props));
  return { show: (p: Props) => rerender(page({ ...props, ...p })) };
}
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const press = (name: string) => userEvent.click(button(name));
const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name });
const select = (name: string | RegExp) => screen.getByRole<HTMLSelectElement>('combobox', { name });
const alertText = () => screen.getByRole('alert').textContent;
const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
async function fill(name: string, text: string) {
  await userEvent.clear(field(name));
  await userEvent.type(field(name), text);
}

beforeEach(() => {
  mockDialogs();
  for (const action of [
    addCustomSector,
    deleteSector,
    moveMoney,
    setSplits,
    updateSector,
    withdrawMoney,
  ]) {
    vi.mocked(action).mockResolvedValue({ ok: true });
  }
  vi.mocked(addFamilySector).mockResolvedValue('fam');
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('the sectors', () => {
  it('show the total, target progress, and every percentage as a suggestion', () => {
    setup();
    expect(screen.getByText('৳৩০,৫০০')).toBeTruthy();
    const progress = screen.getByRole('progressbar', { name: 'জরুরি তহবিল' });
    expect(progress.getAttribute('aria-valuenow')).toBe('50');
    expect(screen.getByText('লক্ষ্য ৳৬০,০০০ · লক্ষ্যের ৫০% জমেছে')).toBeTruthy();
    expect(screen.getAllByText(/ভাগ .*পরামর্শ, শরয়ি বিধান নয়/)).toHaveLength(4);
  });

  it('show a fixed split, and a balance below zero without breaking the bar', () => {
    setup({
      sectors: [
        s('a', 'custom', 'হজ', {
          splitAmountMinor: 300_000,
          balanceMinor: -100,
          targetMinor: 100,
        }),
      ],
    });
    expect(screen.getByText('নির্দিষ্ট ভাগ ৳৩,০০০')).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
  });

  it('are read-only for a viewer, who can still read the template', async () => {
    setup({ canWrite: false });
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['সুন্নাহ টেমপ্লেট']);
    await press('সুন্নাহ টেমপ্লেট');
    expect(screen.queryByRole('button', { name: 'আমার ভাগে প্রয়োগ করুন' })).toBeNull();
  });

  it("have default names in the reader's language, and a renamed one as typed", () => {
    setup({
      canWrite: false,
      locale: 'en',
      sectors: [...defaults, s('f', 'family', 'পরিবার'), s('hj', 'custom', 'হজ')],
    });
    for (const name of ['Emergency fund', 'Unallocated', 'Family', 'হজ']) {
      expect(screen.getByText(name)).toBeTruthy();
    }
    expect(screen.queryByText('জরুরি তহবিল')).toBeNull();
  });
});

describe('the Sunnah template', () => {
  const apply = async () => {
    await press('সুন্নাহ টেমপ্লেট');
    await press('আমার ভাগে প্রয়োগ করুন');
    await press('হ্যাঁ, বদলান');
  };
  const thirds = (family: string) => [
    { sectorId: 'em', percent: 0, amountMinor: null },
    { sectorId: 'sa', percent: 33.33, amountMinor: null },
    { sectorId: 'in', percent: 33.34, amountMinor: null },
    { sectorId: 'go', percent: 0, amountMinor: null },
    { sectorId: family, percent: 33.33, amountMinor: null },
  ];

  it('is shown with its citation and changes nothing until confirmed', async () => {
    setup();
    await press('সুন্নাহ টেমপ্লেট');
    expect(SAVINGS_SOURCES.sunnahThird.citation).toContain('Muslim 2984');
    expect(screen.getByText(SAVINGS_SOURCES.sunnahThird.citation)).toBeTruthy();
    await press('আমার ভাগে প্রয়োগ করুন');
    expect(addFamilySector).not.toHaveBeenCalled();
    expect(setSplits).not.toHaveBeenCalled();
    await press('হ্যাঁ, বদলান');
    expect(vi.mocked(setSplits).mock.calls).toEqual([['L', thirds('fam')]]);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it('uses the family sector that is there, whatever its name, and only once', async () => {
    setup({ sectors: [...defaults, s('fam2', 'family', 'আমাদের পরিবার')] });
    await apply();
    await noDialog();
    await apply();
    expect(addFamilySector).not.toHaveBeenCalled();
    expect(vi.mocked(setSplits).mock.calls).toEqual([
      ['L', thirds('fam2')],
      ['L', thirds('fam2')],
    ]);
  });

  it('leaves the split alone when the family sector could not be added', async () => {
    vi.mocked(addFamilySector).mockResolvedValue(null);
    setup();
    await apply();
    await waitFor(() => expect(alertText()).toBe('সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।'));
    expect(setSplits).not.toHaveBeenCalled();
  });
});

describe('changing the split', () => {
  it('is blocked above 100%, live', async () => {
    setup();
    await press('ভাগ বদলান');
    await fill('জরুরি তহবিল (শতাংশ)', '৬০');
    expect(alertText()).toBe('মোট ১০০%-এর বেশি হতে পারবে না।');
    expect(button('সংরক্ষণ').disabled).toBe(true);
    await fill('জরুরি তহবিল (শতাংশ)', '৩০.৫');
    expect(screen.getByText('মোট ৯০.৫%')).toBeTruthy();
    expect(screen.getByText('বাকি ৯.৫% অবণ্টিত খাতে যাবে।')).toBeTruthy();
    expect(button('সংরক্ষণ').disabled).toBe(false);
    await fill('জরুরি তহবিল (শতাংশ)', 'x');
    expect(alertText()).toBe('সঠিক শতাংশ লিখুন, যেমন ২৫।');
    expect(button('সংরক্ষণ').disabled).toBe(true);
  });

  it('saves a fixed amount for one and percents for the others in one call', async () => {
    setup();
    await press('ভাগ বদলান');
    await userEvent.selectOptions(select(/^জরুরি তহবিল:/), 'amount');
    await fill('জরুরি তহবিল (টাকা)', '3000');
    expect(screen.getByText(/নির্দিষ্ট টাকা মোট/).textContent).toContain('৳৩,০০০');
    await userEvent.clear(field('লক্ষ্য (শতাংশ)'));
    await press('সংরক্ষণ');
    expect(vi.mocked(setSplits).mock.calls).toEqual([
      [
        'L',
        [
          { sectorId: 'em', percent: null, amountMinor: 300_000 },
          { sectorId: 'sa', percent: 10, amountMinor: null },
          { sectorId: 'in', percent: 30, amountMinor: null },
          { sectorId: 'go', percent: null, amountMinor: null },
        ],
      ],
    ]);
    await noDialog();
  });

  it('keeps what was typed when it could not be saved', async () => {
    vi.mocked(setSplits).mockResolvedValue({ ok: false });
    setup();
    await press('ভাগ বদলান');
    await fill('জরুরি তহবিল (শতাংশ)', '5');
    await press('সংরক্ষণ');
    await waitFor(() => expect(alertText()).toBe('সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।'));
    expect(field('জরুরি তহবিল (শতাংশ)').value).toBe('5');
  });
});

describe('money', () => {
  it('is withdrawn up to what the sector holds, with a note', async () => {
    setup();
    await press('টাকা তুলুন');
    const record = () => press('তোলা লিখে রাখুন');
    await record();
    expect(alertText()).toBe('সঠিক পরিমাণ লিখুন, যেমন ২০০০।');
    await fill('পরিমাণ', '0');
    await record();
    expect(alertText()).toBe('পরিমাণ শূন্যের বেশি হতে হবে।');
    await fill('পরিমাণ', '30000.01');
    await record();
    expect(alertText()).toBe('এই খাতে এত টাকা নেই (আছে ৳৩০,০০০)।');
    expect(withdrawMoney).not.toHaveBeenCalled();
    await fill('পরিমাণ', '৫০০');
    await userEvent.type(field('নোট'), ' ওষুধ ');
    await record();
    expect(withdrawMoney).toHaveBeenCalledWith('L', {
      sectorId: 'em',
      month: '2026-11-01',
      amountMinor: 50_000,
      note: 'ওষুধ',
    });
    await noDialog();
  });

  it('moves from the unallocated sector unless told otherwise, between two sectors', async () => {
    setup();
    await press('সরান');
    expect([select('যে খাত থেকে').value, select('যে খাতে').value]).toEqual(['un', 'em']);
    await fill('পরিমাণ', '500');
    await userEvent.selectOptions(select('যে খাতে'), 'un');
    const submit = () =>
      userEvent.click(screen.getAllByRole('button', { name: 'সরান' }).at(-1) as HTMLElement);
    await submit();
    expect(alertText()).toBe('দুটি আলাদা খাত বাছুন।');
    await userEvent.selectOptions(select('যে খাতে'), 'go');
    await submit();
    expect(vi.mocked(moveMoney).mock.calls).toEqual([
      ['L', { fromId: 'un', toId: 'go', month: '2026-11-01', amountMinor: 50_000 }],
    ]);
    await noDialog();
  });
});

describe('a sector', () => {
  it('is added with a name', async () => {
    setup();
    await press('খাত যোগ করুন');
    const add = () =>
      userEvent.click(screen.getAllByRole('button', { name: 'খাত যোগ করুন' }).at(-1) as HTMLElement);
    await add();
    expect(alertText()).toBe('খাতের একটা নাম দিন।');
    await userEvent.type(field('খাতের নাম'), ' হজ ');
    await add();
    expect(addCustomSector).toHaveBeenCalledWith('L', 'হজ');
    await noDialog();
  });

  it('gets a target; an untouched default name keeps following the language', async () => {
    setup({ locale: 'en' });
    await press('Edit: Sadaqah');
    await fill('Target amount (optional)', 'x');
    await press('Save');
    expect(alertText()).toBe('Enter a valid amount, like 2000.');
    await fill('Target amount (optional)', '2,000');
    await press('Save');
    expect(updateSector).toHaveBeenLastCalledWith('L', 'sa', { targetMinor: 200_000 });
    await waitFor(() => expect(document.activeElement).toBe(button('Edit: Sadaqah')));
    await press('Edit: Sadaqah');
    await fill('Sector name', 'Charity');
    await press('Save');
    expect(updateSector).toHaveBeenLastCalledWith('L', 'sa', { name: 'Charity' });
  });

  it('loses its target when the field is emptied, or zero', async () => {
    setup();
    await press('সম্পাদনা: জরুরি তহবিল');
    expect(field('লক্ষ্যের পরিমাণ (ঐচ্ছিক)').value).toBe('60000');
    await fill('লক্ষ্যের পরিমাণ (ঐচ্ছিক)', '0');
    await press('সংরক্ষণ');
    expect(updateSector).toHaveBeenLastCalledWith('L', 'em', { targetMinor: null });
  });

  it('is deleted after a question, and only when it holds no money', async () => {
    const { show } = setup();
    expect(screen.queryByRole('button', { name: 'সম্পাদনা: অবণ্টিত' })).toBeNull();
    await press('সম্পাদনা: জরুরি তহবিল');
    expect(button('মুছুন').disabled).toBe(true);
    expect(screen.getByText(/এই খাতে টাকা আছে/)).toBeTruthy();
    await press('বাদ দিন');
    await press('সম্পাদনা: সদকা');
    await press('মুছুন');
    expect(deleteSector).not.toHaveBeenCalled();
    expect(screen.getByRole('alertdialog').textContent).toContain('সদকা মুছে যাবে।');
    await userEvent.click(screen.getAllByRole('button', { name: 'মুছুন' }).at(-1) as HTMLElement);
    expect(deleteSector).toHaveBeenCalledWith('L', 'sa');
    show({ sectors: defaults.filter((x) => x.id !== 'sa') });
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'সঞ্চয়ের খাত' })),
    );
  });
});

it('drops an unsaved draft when the month or the ledger changes', async () => {
  const { show } = setup();
  await press('টাকা তুলুন');
  await fill('পরিমাণ', '5');
  show({ month: '2026-12-01' });
  expect(screen.queryByRole('dialog')).toBeNull();
});
