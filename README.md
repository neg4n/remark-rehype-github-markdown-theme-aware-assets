# remark-rehype-github-markdown-theme-aware-assets

<!-- promat:spec:badges top
config|style=flat-square
npm-downloads|package=remark-rehype-github-markdown-theme-aware-assets|period=year
github-license|repository=neg4n/remark-rehype-github-markdown-theme-aware-assets
coverage|repository=neg4n/remark-rehype-github-markdown-theme-aware-assets
-->
<!-- promat:begin:badges top -->

<a href="https://www.npmjs.com/package/remark-rehype-github-markdown-theme-aware-assets"><picture><source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/npm/dy/remark-rehype-github-markdown-theme-aware-assets?style=flat-square&color=f5f5f5&labelColor=e5e5e5" /><source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/npm/dy/remark-rehype-github-markdown-theme-aware-assets?style=flat-square&color=111111&labelColor=050505" /><img alt="Yearly npm downloads for the remark-rehype-github-markdown-theme-aware-assets library" src="https://img.shields.io/npm/dy/remark-rehype-github-markdown-theme-aware-assets?style=flat-square&color=111111&labelColor=050505" /></picture></a> <a href="https://github.com/neg4n/remark-rehype-github-markdown-theme-aware-assets/blob/HEAD/LICENSE"><picture><source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/github/license/neg4n/remark-rehype-github-markdown-theme-aware-assets?style=flat-square&color=f5f5f5&labelColor=e5e5e5&label=license&logo=github&logoColor=111111" /><source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/github/license/neg4n/remark-rehype-github-markdown-theme-aware-assets?style=flat-square&color=111111&labelColor=050505&label=license&logo=github&logoColor=f5f5f5" /><img alt="License information for neg4n/remark-rehype-github-markdown-theme-aware-assets" src="https://img.shields.io/github/license/neg4n/remark-rehype-github-markdown-theme-aware-assets?style=flat-square&color=111111&labelColor=050505&label=license&logo=github&logoColor=f5f5f5" /></picture></a> <a href="https://github.com/neg4n/remark-rehype-github-markdown-theme-aware-assets/blob/badges/coverage.json"><picture><source media="(prefers-color-scheme: light)" srcset="https://img.shields.io/badge/dynamic/json?style=flat-square&color=f5f5f5&labelColor=e5e5e5&label=coverage&url=https%3A%2F%2Fraw.githubusercontent.com%2Fneg4n%2Fremark-rehype-github-markdown-theme-aware-assets%2Fbadges%2Fcoverage.json&query=%24.lines&suffix=%25" /><source media="(prefers-color-scheme: dark)" srcset="https://img.shields.io/badge/dynamic/json?style=flat-square&color=111111&labelColor=050505&label=coverage&url=https%3A%2F%2Fraw.githubusercontent.com%2Fneg4n%2Fremark-rehype-github-markdown-theme-aware-assets%2Fbadges%2Fcoverage.json&query=%24.lines&suffix=%25" /><img alt="Test coverage for neg4n/remark-rehype-github-markdown-theme-aware-assets" src="https://img.shields.io/badge/dynamic/json?style=flat-square&color=111111&labelColor=050505&label=coverage&url=https%3A%2F%2Fraw.githubusercontent.com%2Fneg4n%2Fremark-rehype-github-markdown-theme-aware-assets%2Fbadges%2Fcoverage.json&query=%24.lines&suffix=%25" /></picture></a>

<!-- promat:end:badges top -->

Render precomputed asset links into `<picture>` / `<img>` HTML backed by HAST nodes that honour light/dark themes - especially useful when embedding theme-aware media resources inside GitHub's README. The core builder produces hastscript elements first, then offers an optional stringifier for consumers outside the Unified pipeline.

## Features
- 🎯 **Asset-first API** – `renderAsset` / `renderAssets` produce stable markup without any collection/section abstractions.
- 🧩 **HTML + HAST helpers** – Build reusable hastscript nodes and optionally stringify them for environments outside Unified.
- 🔌 **Unified-ready plugins** – `remarkAssetEmbed` and `rehypeAssetEmbed` transform nodes exposing `data.assets` into rendered content (replace, append, or wrap in-place).
- 🛡️ **Structured runtime errors** – Validation problems surface as `AssetValidationError` instances; plugins downgrade them to `vfile` messages so pipelines keep running.
- 🧪 **Snapshot-tested** – Vitest coverage verifies renderer output and integration scenarios.

## Installation

<!-- promat:spec:install install
config|from=package.json
-->
<!-- promat:begin:install install -->

```sh
npm install remark-rehype-github-markdown-theme-aware-assets
```

<details>
<summary>pnpm, yarn, bun</summary>

```sh
pnpm add remark-rehype-github-markdown-theme-aware-assets
```

```sh
yarn add remark-rehype-github-markdown-theme-aware-assets
```

```sh
bun add remark-rehype-github-markdown-theme-aware-assets
```

</details>

<!-- promat:end:install install -->

## Data Model

```ts
type ThemedAsset = {
  alt: string
  href: string
  metadata?: Record<string, unknown>
  includeThemedPicture?: true // default: themed <picture>
  srcLight?: string
  srcDark?: string
  baseTheme?: 'light' | 'dark' // required when only one themed asset exists
  align?: 'left' | 'right' // <img align>
  width?: number // <img width>, a positive integer
  height?: number // <img height>, a positive integer
}

type MarkdownAsset = {
  alt: string
  href: string
  includeThemedPicture: false
  src: string
  metadata?: Record<string, unknown>
  align?: 'left' | 'right' // <img align>
  width?: number // <img width>, a positive integer
  height?: number // <img height>, a positive integer
}

type Asset = ThemedAsset | MarkdownAsset

type AssetRenderOptions = {
  includeThemedPicture?: boolean // default true
  baseTheme?: 'light' | 'dark' // default 'dark'
  singleLineOutput?: boolean // default false
  indent?: string // for multi-line HTML output
}
```

When `includeThemedPicture` is omitted (the default), provide themed sources via `srcLight` and/or `srcDark`. If only one variant exists, set `baseTheme` so fallback images are picked correctly. Trying to mix themed/markdown fields is caught at runtime by the built-in validator.

`align`, `width` and `height` become attributes on the `<img>`, in both the `<picture>` form and the plain image form. GitHub keeps them, so `align: 'right'` with a `width` floats an asset to the right of the README text:

```ts
renderAsset({
  alt: 'Project logo',
  href: 'https://example.com',
  srcLight: 'https://example.com/logo-light.svg',
  srcDark: 'https://example.com/logo-dark.svg',
  align: 'right',
  width: 340,
})
// <a href="https://example.com">
//   <picture>
//     <source media="(prefers-color-scheme: light)" srcset="https://example.com/logo-light.svg" />
//     <source media="(prefers-color-scheme: dark)" srcset="https://example.com/logo-dark.svg" />
//     <img align="right" width="340" alt="Project logo" src="https://example.com/logo-dark.svg" />
//   </picture>
// </a>
```

> **Input safety**  
> The library **does not escape or sanitize** strings. Provide already-safe values for `alt`, `href`, and `src*` fields that are suitable for direct insertion into HTML.

## Core Usage

```ts
import {
  buildAssetNodes,
  renderAsset,
  renderAssets,
  renderAssetDetailed,
  renderAssetsDetailed,
} from 'remark-rehype-github-markdown-theme-aware-assets'

const ci = {
  alt: 'CI Status',
  href: 'https://github.com/acme/project/actions',
  srcLight: 'https://img.shields.io/github/actions/workflow/status/acme/project/ci.yml?theme=light',
  srcDark: 'https://img.shields.io/github/actions/workflow/status/acme/project/ci.yml?theme=dark',
}

const docs = {
  alt: 'Documentation',
  href: 'https://acme.dev/docs',
  src: 'https://img.shields.io/badge/docs-success.svg',
  includeThemedPicture: false,
}

renderAsset(ci)
// => themed <picture> markup string (multi-line by default)

renderAssets([ci, docs], { singleLineOutput: true })
// => both assets rendered on a single line, separated by a space

renderAssetDetailed(ci, { baseTheme: 'light' })
// => { html, node, asset, options } without recomputing

const result = renderAssetsDetailed([ci, docs])
// result.html -> combined output
// result.nodes -> HAST nodes (including separators)
// result.assets[1].options.includeThemedPicture === false

const nodes = buildAssetNodes([ci, docs])
// => ElementContent[] suitable for manual HAST manipulation
```

### API at a glance

- `normalizeAssets(assets)` → validated `Asset[]`
- `buildAssetNodes(assets, options?)` → `ElementContent[]`
- `renderAsset(asset, options?)` → HTML string
- `renderAssets(assets, options?)` → HTML string
- `renderAssetDetailed(asset, options?)` → `{ html, node, asset, options }`
- `renderAssetsDetailed(assets, options?)` → `{ html, nodes, assets, options }`
- `getFallbackSrc(asset, baseTheme)` – helper to pick the right fallback image
- `isAssetValidationError(error)` → boolean
- `assetSchema` / `assetListSchema` – [Standard Schema](https://standardschema.dev) validators for one asset and for a list

## Unified Integration

### remark

Transform placeholder nodes that carry an `assets` array in their `data` into rendered HTML strings:

```ts
import { remark } from 'remark'
import remarkParse from 'remark-parse'
import remarkStringify from 'remark-stringify'
import { remarkAssetEmbed } from 'remark-rehype-github-markdown-theme-aware-assets'

const processor = remark()
  .use(remarkParse)
  .use(() => tree => {
    tree.children.push({
      type: 'asset-placeholder',
      data: { assets: [ci, docs] },
      children: [],
    })
  })
  .use(
    remarkAssetEmbed({
      injectionMode: 'wrap', // 'replace' | 'append' | 'wrap'
      wrapTagName: 'div',
      wrapClassName: 'asset-grid',
    })
  )
  .use(remarkStringify)
```

The plugin swaps the placeholder for raw HTML string output. Validation issues show up as `vfile.message` entries so your pipeline can decide how to proceed.

### rehype

Inject `<picture>` / `<img>` nodes directly into HAST while keeping render metadata on the original node:

```ts
import { rehype } from 'rehype'
import rehypeStringify from 'rehype-stringify'
import { rehypeAssetEmbed } from 'remark-rehype-github-markdown-theme-aware-assets'

const processor = rehype()
  .data('settings', { fragment: true })
  .use(() => tree => {
    tree.children.push({
      type: 'element',
      tagName: 'div',
      data: { assets: [ci, docs] },
      children: [],
    })
  })
  .use(
    rehypeAssetEmbed({
      injectionMode: 'replace',
      wrapTagName: 'div',
      wrapProperties: { className: ['asset-wrapper'] },
    })
  )
  .use(rehypeStringify)
```

Each processed node receives an `assetRenderResult` with the combined markup and per-asset metadata, which can be inspected by downstream plugins.

## Error Handling

`normalizeAssets` (and every renderer built on top of it) throws an `AssetValidationError` when:

- the asset list is empty or undefined,
- an entry is not an object,
- required fields (`alt`, `href`, `src` for markdown assets) are missing,
- theme-specific constraints are violated (e.g. `srcLight` without `includeThemedPicture`).

Each error carries a machine-readable `code` plus a `path` pointing to the offending field. Unified plugins catch these errors and emit human-friendly messages instead of crashing.

## Validating assets

Two [Standard Schema](https://standardschema.dev) validators check assets without rendering them, so libraries and tools that accept Standard Schema can validate asset input:

| Validator | Validates |
| --- | --- |
| `assetSchema` | one asset, as `renderAsset` does |
| `assetListSchema` | a list of assets, as `normalizeAssets` does |

A validator accepts exactly the input its function accepts and returns the same normalized value. Each issue has the `message` and `path` of the matching `AssetValidationError` issue. `assetSchema` drops the leading list index from paths, so a missing alt text is at `['alt']`. Validation is synchronous.

```ts
import { assetSchema, renderAsset } from 'remark-rehype-github-markdown-theme-aware-assets'

const result = assetSchema['~standard'].validate(input)

if (result.issues) {
  console.error(result.issues) // [{ message, path }]
} else {
  const html = renderAsset(result.value)
}
```

The `StandardSchemaV1` type is exported too. The validators add no runtime dependency.

## Contributors

<!-- promat:spec:contributors people
config|repository=neg4n/remark-rehype-github-markdown-theme-aware-assets
-->
<!-- promat:begin:contributors people -->

[![Contributors to neg4n/remark-rehype-github-markdown-theme-aware-assets](https://contrib.rocks/image?repo=neg4n%2Fremark-rehype-github-markdown-theme-aware-assets)](https://github.com/neg4n/remark-rehype-github-markdown-theme-aware-assets/graphs/contributors)

<!-- promat:end:contributors people -->

## License

<!-- promat:spec:license legal
config|license=MIT|holder="Igor Klepacki, trading as Enfour Digital"|since=2025
-->
<!-- promat:begin:license legal -->

Released under the [MIT](LICENSE) license. Copyright © 2025–2026 Igor Klepacki, trading as Enfour Digital.

<!-- promat:end:license legal -->
