// @vitest-environment jsdom
import { QUESTION_SOURCES, type StatusInput, type Verdict } from '@barakah/shared';
import { bn } from '@barakah/ui/i18n/dictionaries';
import { I18nProvider } from '@barakah/ui/i18n/client';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getVerdict, saveVerdict } from '../../lib/plan-actions';
import { mockDialogs } from '../../test/dialogs';
import { ReligiousContentProvider } from '../religious-content';
import { ClassifySheet } from './classify-sheet';

// Ports dev-taki's ClassifyDialog.test.tsx, in paisa.
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('../../lib/plan-actions', () => ({ getVerdict: vi.fn(), saveVerdict: vi.fn() }));

// income 10000, goal 1000, planned 7000 → plannedLeft 2000, availableNow 9000
const input: StatusInput = {
  incomeLines: [1_000_000],
  transfersIn: [],
  transfersOut: [],
  plannedTotals: [700_000],
  expenses: [],
  savingGoal: 100_000,
};
const necessity: Verdict = {
  itemKey: 'চাল',
  tier: 'necessity',
  answers: { halal: true, risk: true, excess: false },
  overrideReason: null,
};
const wantAnswers = { halal: true, risk: false, hardship: false, excess: false };

async function setup({
  name = 'হেডফোন',
  amountMinor = 350_000,
  kind = 'plan' as 'plan' | 'expense',
  verdict = null as Verdict | null,
  religious = true,
} = {}) {
  vi.mocked(getVerdict).mockResolvedValue(verdict);
  const onDone = vi.fn();
  const onClose = vi.fn();
  render(
    <I18nProvider locale="bn">
      <ReligiousContentProvider enabled={religious}>
        {' '}
        <ClassifySheet
          ledgerId="L1"
          name={name}
          amountMinor={amountMinor}
          kind={kind}
          statusInput={input}
          onDone={onDone}
          onClose={onClose}
        />
      </ReligiousContentProvider>
    </I18nProvider>,
  );
  await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  return { onDone, onClose };
}
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const press = (name: string) => userEvent.click(button(name));
const yes = () => press('হ্যাঁ');
const no = () => press('না');
async function answerWant() {
  await yes();
  await no();
  await no();
  await no();
}
const confirm = () => button('নিশ্চিত করুন');
const reason = () => screen.getByLabelText('কারণ লিখুন');
const shown = (text: string | RegExp) => screen.queryByText(text) !== null;

beforeEach(() => {
  mockDialogs();
  vi.mocked(saveVerdict).mockResolvedValue({ ok: true });
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('ClassifySheet', () => {
  it('classifies a want, shows both checks, warns without blocking', async () => {
    const { onDone } = await setup();
    await answerWant();
    expect(shown('শখের')).toBe(true);
    expect(shown('দুইবার কেনার সামর্থ্য নেই')).toBe(true);
    expect(shown('আপনার নিজের নিয়ম')).toBe(true);
    expect(shown('এখনই পুরো টাকা আছে')).toBe(true);
    await userEvent.click(confirm());
    expect(saveVerdict).toHaveBeenCalledWith('L1', 'হেডফোন', {
      tier: 'want',
      answers: wantAnswers,
    });
    expect(onDone).toHaveBeenCalledWith({ tier: 'want', excess: false, answers: wantAnswers });
  });

  it('shows what is left after adding, from the first question on', async () => {
    await setup();
    const left = () => screen.getByText(/যোগ করলে বাকি থাকবে/).textContent;
    expect(left()).toBe('যোগ করলে বাকি থাকবে −৳১,৫০০');
    await answerWant();
    expect(left()).toBe('যোগ করলে বাকি থাকবে −৳১,৫০০');
    // Over the plan by 1500.
    expect(shown('এটি যোগ করলে জমানোর লক্ষ্য থেকে ৳১,৫০০ পিছিয়ে যাবেন।')).toBe(true);
  });

  it('for an expense shows what can still be spent, not the plan remainder', async () => {
    await setup({ kind: 'expense' });
    await answerWant();
    // availableNow 9000 - 3500
    expect(shown('খরচ করলে এখন খরচ করা যাবে ৳৫,৫০০')).toBe(true);
    expect(shown(/যোগ করলে বাকি থাকবে/)).toBe(false);
    expect(shown(/পিছিয়ে যাবেন/)).toBe(false);
  });

  it('answers a non-halal item gently, does not classify and saves nothing', async () => {
    const { onDone, onClose } = await setup();
    await no();
    expect(shown(/হালাল নয়/)).toBe(true);
    expect(shown('শখের')).toBe(false);
    expect(screen.queryByRole('button', { name: 'নিশ্চিত করুন' })).toBeNull();
    await userEvent.click(screen.getAllByRole('button', { name: 'বন্ধ করুন' }).at(-1)!);
    expect(onClose).toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
    expect(saveVerdict).not.toHaveBeenCalled();
  });

  it('goes back one answer at a time', async () => {
    await setup();
    expect(screen.queryByRole('button', { name: 'পেছনে' })).toBeNull();
    await yes();
    expect(shown('প্রশ্ন ২ / ৪')).toBe(true);
    await yes();
    // Nothing to ask about hardship once life is at risk.
    expect(shown('প্রশ্ন ৪ / ৪')).toBe(true);
    await press('পেছনে');
    expect(shown('প্রশ্ন ২ / ৪')).toBe(true);
    await press('পেছনে');
    expect(shown('প্রশ্ন ১ / ৪')).toBe(true);
  });

  it('moves the focus to each new question and to the verdict', async () => {
    await setup();
    await yes();
    expect(document.activeElement?.textContent).toMatch(/^এটা ছাড়া কি জীবন/);
    await yes();
    await yes();
    expect(document.activeElement?.textContent).toContain('জরুরি');
    expect(shown(/আপনার সামর্থ্যের তুলনায়/)).toBe(true);
  });

  it('needs a reason to override the verdict', async () => {
    const { onDone } = await setup();
    await answerWant();
    await press('রায় বদলান');
    expect(confirm().disabled).toBe(true);
    await press('প্রয়োজনীয়');
    await userEvent.type(reason(), ' অফিসের কাজে লাগে ');
    expect(confirm().disabled).toBe(false);
    await userEvent.click(confirm());
    const override = {
      tier: 'need',
      answers: wantAnswers,
      overrideReason: 'অফিসের কাজে লাগে',
    };
    expect(saveVerdict).toHaveBeenCalledWith('L1', 'হেডফোন', override);
    expect(onDone).toHaveBeenCalledWith({ ...override, excess: false });
  });

  it('goes back to the verdict when they do not want to change it after all', async () => {
    const { onDone } = await setup();
    await answerWant();
    await press('রায় বদলান');
    await press('প্রয়োজনীয়');
    await userEvent.type(reason(), 'x');
    await press('বাদ দিন');
    expect(screen.queryByLabelText('কারণ লিখুন')).toBeNull();
    expect(document.activeElement?.textContent).toContain('শখের');
    expect(button('পেছনে')).toBeTruthy();
    await press('রায় বদলান');
    expect((reason() as HTMLTextAreaElement).value).toBe('');
    await press('বাদ দিন');
    await userEvent.click(confirm());
    expect(saveVerdict).toHaveBeenCalledWith('L1', 'হেডফোন', {
      tier: 'want',
      answers: wantAnswers,
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('cannot be left while the verdict is being saved', async () => {
    let answer = (_: { ok: boolean }) => {};
    vi.mocked(saveVerdict).mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { onDone, onClose } = await setup();
    await answerWant();
    await userEvent.click(confirm());
    const dialog = screen.getByRole<HTMLDialogElement>('dialog');
    // What the browser does on Escape.
    dialog.close();
    fireEvent(dialog, new Event('close'));
    await press('বন্ধ করুন');
    expect(onClose).not.toHaveBeenCalled();
    expect(dialog.open).toBe(true);
    answer({ ok: true });
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
  });

  it('does not accept a blank reason', async () => {
    await setup();
    await answerWant();
    await press('রায় বদলান');
    await userEvent.type(reason(), '   ');
    expect(confirm().disabled).toBe(true);
  });

  it('reuses a stored verdict for the normalised name without asking or saving', async () => {
    const { onDone } = await setup({ name: ' চাল ', amountMinor: 80_000, verdict: necessity });
    expect(getVerdict).toHaveBeenCalledWith('L1', 'চাল');
    expect(screen.queryByRole('button', { name: 'হ্যাঁ' })).toBeNull();
    expect(shown('জরুরি')).toBe(true);
    expect(shown('আগে এই জিনিসটি যাচাই করা হয়েছে, তাই আর প্রশ্ন করছি না।')).toBe(true);
    await userEvent.click(confirm());
    expect(saveVerdict).not.toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledWith({
      tier: 'necessity',
      excess: false,
      answers: necessity.answers,
    });
  });

  it('asks again on request', async () => {
    await setup({ verdict: necessity });
    await press('আবার যাচাই করুন');
    expect(button('হ্যাঁ')).toBeTruthy();
  });

  it('asks when the stored verdict could not be loaded', async () => {
    vi.mocked(getVerdict).mockRejectedValueOnce(new Error('offline'));
    render(
      <I18nProvider locale="bn">
        <ClassifySheet
          ledgerId="L1"
          name="x"
          amountMinor={1}
          kind="plan"
          statusInput={input}
          onDone={vi.fn()}
          onClose={vi.fn()}
        />
      </I18nProvider>,
    );
    expect(await screen.findByRole('button', { name: 'হ্যাঁ' })).toBeTruthy();
  });

  it('says so when the verdict could not be saved, and can be tried again', async () => {
    vi.mocked(saveVerdict).mockRejectedValueOnce(new Error('offline'));
    const { onDone } = await setup();
    await answerWant();
    await userEvent.click(confirm());
    expect((await screen.findByRole('alert')).textContent).toBe(
      'সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।',
    );
    expect(onDone).not.toHaveBeenCalled();
    await userEvent.click(confirm());
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('drops the message about a failed save once they go another way', async () => {
    vi.mocked(saveVerdict).mockResolvedValue({ ok: false });
    await setup();
    await answerWant();
    await press('রায় বদলান');
    await userEvent.type(reason(), 'x');
    await userEvent.click(confirm());
    expect(await screen.findByRole('alert')).toBeTruthy();
    await press('বাদ দিন');
    expect(screen.queryByRole('alert')).toBeNull();
    await userEvent.click(confirm());
    expect(await screen.findByRole('alert')).toBeTruthy();
    await press('পেছনে');
    await no();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the source of the risk question on tap', async () => {
    await setup();
    await yes();
    const { citation = '' } = QUESTION_SOURCES.risk;
    expect(shown(citation)).toBe(false);
    await press('এই প্রশ্নের উৎস');
    expect(shown(citation)).toBe(true);
    expect(citation).toMatch(/al-Ghazali.*al-Shatibi/);
    await no();
    expect(shown(citation)).toBe(false);
  });

  it('labels the afford-twice rule as the user’s own, with no citation', async () => {
    await setup();
    await answerWant();
    await press('এই নিয়মের উৎস');
    expect(screen.getAllByText(/আপনার নিজের নিয়ম/).length).toBeGreaterThan(1);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('shows the al-Shatibi source for the tier on tap', async () => {
    await setup();
    await answerWant();
    await press('এই স্তরের উৎস');
    expect(shown(QUESTION_SOURCES.want.citation ?? '')).toBe(true);
  });
});

describe('without reviewed religious content', () => {
  it('asks the questions without a source', async () => {
    await setup({ religious: false });
    expect(button('হ্যাঁ')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'এই প্রশ্নের উৎস' })).toBeNull();
  });

  it('names the tier without its classical term or source, and keeps the own rule', async () => {
    await setup({ religious: false });
    await answerWant();
    expect(shown('শখের')).toBe(true);
    expect(shown(bn.classify.tierClassical.want)).toBe(false);
    expect(screen.queryByRole('button', { name: 'এই স্তরের উৎস' })).toBeNull();
    await press('এই নিয়মের উৎস');
    expect(shown(bn.classify.sourceOwnRule)).toBe(true);
  });
});
