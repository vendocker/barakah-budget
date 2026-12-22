import type { Account, Category } from '@barakah/shared';
import Link from 'next/link';
import { getI18n } from '@barakah/ui/i18n/server';
import { translateDataName } from '../../i18n/translate';
import type { TransactionFilters as Filters } from '../../lib/filters';

/** Plain GET form: filters live in the URL, work without JavaScript, and can be bookmarked. */
export async function TransactionFilters({
  filters,
  accounts,
  categories,
}: {
  filters: Filters;
  accounts: Account[];
  categories: Category[];
}) {
  const { t } = await getI18n();
  const F = t.transactions.filters;
  const active = Boolean(filters.from || filters.to || filters.accountId || filters.categoryId);
  const options = (kind: Category['kind']) =>
    categories
      .filter((c) => c.kind === kind)
      .map((c) => (
        <option key={c.id} value={c.id}>
          {translateDataName(c.name, t)}
        </option>
      ));
  return (
    <form method="get" action="/transactions" className="form" aria-label={F.label}>
      <div className="form-row">
        <div className="field">
          <label className="field-label" htmlFor="f-from">
            {F.from}
          </label>
          <input
            id="f-from"
            className="input"
            type="date"
            name="from"
            defaultValue={filters.from}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="f-to">
            {F.to}
          </label>
          <input id="f-to" className="input" type="date" name="to" defaultValue={filters.to} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="f-account">
            {F.account}
          </label>
          <select
            id="f-account"
            className="select"
            name="accountId"
            defaultValue={filters.accountId ?? ''}
          >
            <option value="">{F.allAccounts}</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
                {a.archived ? F.archivedSuffix : ''}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="f-category">
            {F.category}
          </label>
          <select
            id="f-category"
            className="select"
            name="categoryId"
            defaultValue={filters.categoryId ?? ''}
          >
            <option value="">{F.allCategories}</option>
            <optgroup label={t.kinds.spending}>{options('EXPENSE')}</optgroup>
            <optgroup label={t.kinds.income}>{options('INCOME')}</optgroup>
          </select>
        </div>
      </div>
      <div className="cluster">
        <button type="submit" className="btn btn--secondary btn--sm">
          {F.apply}
        </button>
        {active && (
          <Link href="/transactions" className="btn btn--ghost btn--sm">
            {F.clear}
          </Link>
        )}
      </div>
    </form>
  );
}
