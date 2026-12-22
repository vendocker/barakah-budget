import type { Category } from '@barakah/shared';
import type { Metadata } from 'next';
import { ArchiveButton } from '../../../components/ledger/archive-button';
import { CategoryForm } from '../../../components/ledger/category-form';
import { Card, EmptyState, PageHeader } from '../../../components/ui/blocks';
import type { Dictionary } from '@barakah/ui/i18n/dictionaries';
import { getI18n } from '@barakah/ui/i18n/server';
import { translateDataName } from '../../../i18n/translate';
import { getCategories, getLedger } from '../../../lib/ledger-data';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.categories };
}

function CategoryList({
  ledgerId,
  items,
  t,
}: {
  ledgerId: string;
  items: Category[];
  t: Dictionary;
}) {
  if (items.length === 0) return <EmptyState title={t.categories.noneYet} />;
  return (
    <ul className="list">
      {items.map((c) => {
        const name = translateDataName(c.name, t);
        return (
          <li key={c.id} className="list-item">
            <span className="list-item-title" style={{ opacity: c.archived ? 0.6 : 1 }}>
              {name}
              {c.archived && (
                <span className="badge" style={{ marginLeft: '0.5rem' }}>
                  {t.common.archived}
                </span>
              )}
            </span>
            <ArchiveButton
              path={`/ledgers/${ledgerId}/categories/${c.id}`}
              archived={c.archived}
              name={name}
            />
          </li>
        );
      })}
    </ul>
  );
}

export default async function CategoriesPage() {
  const [ledger, { t }] = await Promise.all([getLedger(), getI18n()]);
  const categories = await getCategories(ledger.id);
  const byKind = (k: Category['kind']) =>
    categories.filter((c) => c.kind === k).sort((a, b) => Number(a.archived) - Number(b.archived));

  return (
    <>
      <PageHeader
        eyebrow={t.common.budgetEyebrow(translateDataName(ledger.name, t))}
        title={t.meta.categories}
        description={t.categories.intro}
      />
      <div className="split">
        <div className="grid-cards" style={{ alignItems: 'start' }}>
          <Card
            title={t.kinds.spending}
            labelledBy="cat-expense"
            action={<span className="badge badge--expense">{t.kinds.moneyOut}</span>}
          >
            <CategoryList ledgerId={ledger.id} items={byKind('EXPENSE')} t={t} />
          </Card>
          <Card
            title={t.kinds.income}
            labelledBy="cat-income"
            action={<span className="badge badge--income">{t.kinds.moneyIn}</span>}
          >
            <CategoryList ledgerId={ledger.id} items={byKind('INCOME')} t={t} />
          </Card>
        </div>
        <Card title={t.categories.add} labelledBy="add-cat-title">
          <CategoryForm ledgerId={ledger.id} />
        </Card>
      </div>
    </>
  );
}
