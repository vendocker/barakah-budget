'use client';

import { QUESTION_SOURCES, type QuestionKey } from '@barakah/shared';
import { useI18n } from '@barakah/ui/i18n/client';
import { cn } from '@barakah/ui/lib/utils';
import { BookOpen } from 'lucide-react';
import { useId, useState } from 'react';
import { useReligiousContent } from '../religious-content';
import { control } from '../shell/styles';

/** The source behind one question: the explanation, then the citation, or that it is their own rule. */
export function SourcesSheet({ question, id }: { question: QuestionKey; id?: string }) {
  const { t } = useI18n();
  const { citation, url, isOwnRule } = QUESTION_SOURCES[question];
  return (
    <div
      id={id}
      className="flex flex-col gap-2 rounded-[14px] border border-solid border-border p-3.5 text-sm leading-relaxed text-muted-foreground"
    >
      {question === 'order' && <p className="text-foreground">{t.plan.orderNote}</p>}
      <p>{t.classify.source[question]}</p>
      {isOwnRule && <p className="font-medium text-foreground">{t.classify.sourceOwnRule}</p>}
      {citation && <p lang="en">{citation}</p>}
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          data-slot="button"
          className={cn(control, 'flex min-h-11 items-center break-all text-primary underline')}
        >
          {url}
        </a>
      )}
    </div>
  );
}

/**
 * Opens and closes a source: put `button` next to what it is about, and `source` under it. Both are
 * nothing while religious content is off, except for the app's own rule.
 */
export function useSource(question: QuestionKey, label: string, withText = false) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const religious = useReligiousContent();
  if (!religious && !QUESTION_SOURCES[question].isOwnRule) return { button: null, source: null };
  return {
    button: (
      <button
        type="button"
        data-slot="button"
        aria-label={withText ? undefined : label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        className={cn(
          control,
          'flex min-h-11 shrink-0 items-center justify-center rounded-[10px]',
          withText
            ? 'gap-2 self-start border border-solid border-border-strong px-3 text-sm font-medium text-primary'
            : 'min-w-11 text-muted-foreground',
        )}
      >
        <BookOpen aria-hidden="true" className={withText ? 'size-[18px]' : 'size-5'} />
        {withText && label}
      </button>
    ),
    source: open && <SourcesSheet id={id} question={question} />,
  };
}
