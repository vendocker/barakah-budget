import path from 'node:path';
import { defineDocs } from 'fumadocs-mdx/macro';
import { applyMdxPreset } from 'fumadocs-mdx/config';
import { loader } from 'fumadocs-core/source';
import { pageSchema, metaSchema } from 'fumadocs-core/source/schema';
import { z } from 'zod';
import { DOCS_REPO } from './repo';
import { remarkRepoLinks } from './repo-links';

const repoRoot = path.resolve(process.cwd(), '../..');
const docsDir = path.join(repoRoot, 'docs');
const docs = defineDocs({
  dir: '../../docs',
  docs: {
    files: [
      'architecture.md',
      'database.md',
      'environments.md',
      'getting-started.md',
      'islamic-principles.md',
      'self-hosting.md',
      'workflow.md',
      'install.md',
      'guide/index.md',
      'adr/*.md',
      'runbooks/*.md',
    ],
    async: false,
    schema: pageSchema.extend({ title: z.string().min(1) }),
    postprocess: { includeProcessedMarkdown: false },
    mdxOptions: applyMdxPreset({
      remarkPlugins: [[remarkRepoLinks, { repoRoot, docsDir, repo: DOCS_REPO }]],
    }),
  },
  meta: {
    files: ['meta.json', 'adr/meta.json', 'runbooks/meta.json'],
    schema: metaSchema,
  },
});

export const source = loader(docs.toFumadocsSource(), { baseUrl: '/' });
