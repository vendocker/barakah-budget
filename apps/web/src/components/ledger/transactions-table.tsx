import type { Account, Category, Transaction } from '@barakah/shared';
import { getI18n } from '@barakah/ui/i18n/server';
import { translateDataName } from '../../i18n/translate';
import { Money } from '../ui/money';
import { DeleteTransactionButton } from './delete-transaction-button';

export async function TransactionsTable({
  ledgerId,
  currency,
  items,
  accounts,
  categories,
  caption,
}: {
  ledgerId: string;
  currency: string;
  items: Transaction[];
  accounts: Account[];
  categories: Category[];
  caption: string;
}) {
  const { t, fmt } = await getI18n();
  const T = t.transactions.table;
  const accountName = new Map(accounts.map((a) => [a.id, a.name]));
  const categoryName = new Map(categories.map((c) => [c.id, translateDataName(c.name, t)]));
  return (
    <div className="table-wrap">
      <table className="table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">{T.date}</th>
            <th scope="col">{T.details}</th>
            <th scope="col">{T.account}</th>
            <th scope="col" className="num">
              {T.amount}
            </th>
            <th scope="col">
              <span className="sr-only">{t.common.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((tx) => {
            const category = tx.categoryId ? categoryName.get(tx.categoryId) : undefined;
            const date = fmt.date(tx.occurredOn);
            return (
              <tr key={tx.id}>
                <td className="faint" style={{ whiteSpace: 'nowrap' }}>
                  <time dateTime={tx.occurredOn}>{date}</time>
                </td>
                <td>
                  <div className="list-item-main">
                    <span>{category ?? <span className="faint">{T.uncategorised}</span>}</span>
                    {tx.note && <span className="list-item-meta">{tx.note}</span>}
                  </div>
                </td>
                <td className="muted">{accountName.get(tx.accountId) ?? '—'}</td>
                <td className="num">
                  <Money minor={tx.amountMinor} currency={currency} kind={tx.kind} />
                </td>
                <td className="actions">
                  <DeleteTransactionButton
                    ledgerId={ledgerId}
                    id={tx.id}
                    label={T.rowLabel(category ?? T.uncategorised, tx.kind, date)}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
