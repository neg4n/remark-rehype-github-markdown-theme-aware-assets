# remark-rehype-github-markdown-theme-aware-assets

Render precomputed badge assets into GitHub-flavoured Markdown or `<picture>`-driven HTML that respects light/dark themes. This package focuses on syntax generation and Unified (remark/rehype) integration - badge URL construction and theming live in a complementary data layer.

## Features
- 🎯 **Deterministic rendering** – Merge consumer input with safe defaults (dark theme, multi-line output, themed `<picture>` blocks) and obtain normalized, validated badge lists.
- 🧩 **Markdown & HTML helpers** – Convert individual badges or entire collections into escaped Markdown or accessible HTML, with optional single-line compaction.
- 🔌 **Unified-ready plugins** – Drop-in remark/rehype utilities that transform custom badge nodes (`data.badges`) into rendered content, with flexible injection modes (replace, append, wrap).
- 🛡️ **Structured errors** – Validation issues surface through a `BadgeValidationError` object (created via `createBadgeValidationError`), and Unified plugins downgrade issues to VFile messages.
- 🧪 **Snapshot-tested** – Extensive Vitest coverage for renderer outputs and pipeline integration scenarios.
- 🧭 **Typed guardrails** – Conditional badge types flag unsupported field combinations (e.g., `srcLight` with `includeThemedPicture: false`) directly in your editor.

## Installation

```bash
pnpm add remark-rehype-github-markdown-theme-aware-assets
# or
npm install remark-rehype-github-markdown-theme-aware-assets
```

## Data Model

```ts
type ThemedBadgeAsset = {
  alt: string;
  href: string;
  metadata?: Record<string, unknown>;
  includeThemedPicture?: true; // default themed <picture> output
  srcLight?: string;
  srcDark?: string;
  baseTheme?: 'light' | 'dark'; // required when only one themed asset exists
};

type MarkdownBadgeAsset = {
  alt: string;
  href: string;
  includeThemedPicture: false;
  src: string;
  metadata?: Record<string, unknown>;
};

type BadgeAsset = ThemedBadgeAsset | MarkdownBadgeAsset;

type RenderOptions = {
  includeThemedPicture?: boolean; // default true
  baseTheme?: 'light' | 'dark'; // default 'dark'
  singleLineOutput?: boolean; // default false
  indent?: string;
}
```

When `includeThemedPicture` is omitted (the default), supply themed sources via `srcLight` / `srcDark`. If you only have one variant, set `baseTheme` so the renderer can pick the correct fallback. Attempting to combine `src` with themed rendering - or vice versa - produces a compile-time diagnostic and a runtime validation error.

`renderBadgeCollection` canonicalises the badge array, applies defaults, and returns:

```ts
type BadgeMarkdownResult = {
  markdown: string;
  badges: Array<{
    markdown: string;
    badge: BadgeAsset;
    meta: {
      includeThemedPicture: boolean;
      baseTheme: 'light' | 'dark';
      singleLineOutput: boolean;
    };
  }>;
  meta: {
    includeThemedPicture: boolean;
    baseTheme: 'light' | 'dark';
    singleLineOutput: boolean;
  };
  highlightedMarkdown?: string;
}
```

## Core Usage

```ts
import { renderBadges } from 'remark-rehype-github-markdown-theme-aware-assets'

const badges = [
  {
    alt: 'CI Status',
    href: 'https://github.com/acme/project/actions',
    srcLight: 'https://img.shields.io/github/actions/workflow/status/acme/project/ci.yml?label=CI&theme=light',
    srcDark: 'https://img.shields.io/github/actions/workflow/status/acme/project/ci.yml?label=CI&theme=dark',
  },
  [
    {
      alt: 'Docs',
      href: 'https://acme.dev/docs',
      src: 'https://img.shields.io/badge/docs-success.svg',
      includeThemedPicture: false,
    },
    { includeThemedPicture: false },
  ],
]

const markdown = renderBadges(badges)
// markdown contains themed <picture> blocks for CI and a Markdown badge for Docs

const detailed = renderBadgeCollection(badges)
// detailed.markdown === markdown
// detailed.badges[0].meta.includeThemedPicture === true
```

### Rendering Helpers

- `renderBadge(input, options?)` → string (single badge)
- `renderBadges(...inputs)` → string (composed badges)
- `renderBadgeCollection(...inputs)` → `BadgeMarkdownResult`
- `renderBadgeDetailed(input, options?)` → rendered badge with metadata
- `normalizeBadges(badges)` → `BadgeAsset[]`

Provide `RenderOptions` explicitly when you need single-line output or want to disable themed pictures:

```ts
import { renderBadges } from 'remark-rehype-github-markdown-theme-aware-assets'

const compact = renderBadges(badges, { singleLineOutput: true })
```

All helpers escape Markdown/HTML entities and never mutate the incoming badge metadata.

## Unified Integration

### remark

Transform custom badge nodes (e.g., created by directives or a preceding plugin) into rendered Markdown or HTML:

```ts
import { remark } from 'remark'
import remarkParse from 'remark-parse'
import remarkStringify from 'remark-stringify'
import { remarkBadgeEmbed } from 'remark-rehype-github-markdown-theme-aware-assets'

const processor = remark()
  .use(remarkParse)
  .use(() => (tree) => {
    tree.children.push({
      type: 'badgeCollection',
      data: { badges },
    })
  })
  .use(
    remarkBadgeEmbed({
      injectionMode: 'wrap', // 'replace' | 'append' | 'wrap'
      wrapTagName: 'div',
      wrapClassName: 'badge-grid',
    }),
  )
  .use(remarkStringify)
```

By default the plugin replaces the placeholder node with raw HTML/Markdown. When validation fails it emits VFile messages so the pipeline can continue gracefully.

### rehype

Inject `<picture>` / `<img>` elements straight into HAST while keeping the rendered metadata accessible via `node.data.badgeMarkdownResult`.

```ts
import { rehype } from 'rehype'
import rehypeStringify from 'rehype-stringify'
import { rehypeBadgeEmbed } from 'remark-rehype-github-markdown-theme-aware-assets'

const processor = rehype()
  .data('settings', { fragment: true })
  .use(() => (tree) => {
    tree.children.push({
      type: 'element',
      tagName: 'div',
      data: { badges },
      children: [],
    })
  })
  .use(
    rehypeBadgeEmbed({
      injectionMode: 'replace',
      wrapTagName: 'div',
      wrapProperties: { className: ['badge-wrapper'] },
    }),
  )
  .use(rehypeStringify)
```

## Error Handling

`normalizeBadges` throws a `BadgeValidationError` (created via `createBadgeValidationError`) when:
- the badge list is missing or empty
- the badge entry is not a valid object
- required badge fields (`alt`, `href`, `src`) are missing

Each error includes a machine-readable `code` and a `path` describing the location within the original payload.

Within remark/rehype plugins these validation issues become `file.message` calls so the pipeline can continue without crashing.

## Testing

Run the Vitest suite to verify rendering and plugin behaviour:

```bash
pnpm test
```

The tests cover:
- Multi-line vs single-line rendering
- Themed `<picture>` output vs Markdown fallback
- remark and rehype plugin integration scenarios

## License

MIT
