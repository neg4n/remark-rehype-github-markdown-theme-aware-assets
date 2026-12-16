# remark-rehype-github-markdown-theme-aware-assets

## 1.2.1

### Patch Changes

- 51facd2: Update the README shown on npm. It now has download, license and coverage badges, install commands for npm, pnpm, yarn and bun, and a contributors section.

## 1.2.0

### Minor Changes

- 57e1346: Add optional `align`, `width` and `height` fields to an asset. They render as attributes on the `<img>` in both the picture form and the plain image form, so an asset can float to the right of a GitHub README.

## 1.1.0

### Minor Changes

- 9a5d10d: Add Standard Schema v1 validators for asset input: `assetSchema` for one asset and `assetListSchema` for a list. Each one accepts exactly what `renderAsset` or `normalizeAssets` accepts, returns the same normalized value, and reports issues with the `message` and `path` of the matching `AssetValidationError` issue. The `StandardSchemaV1` type is exported as well.

### Patch Changes

- 46544f5: Remove the zod dependency. Installing the package no longer pulls in zod (6.15 MB). Validation, error codes and messages are unchanged.

## 1.0.1

### Patch Changes

- b1283c9: Depend on zod 4 instead of zod 3, which is affected by GHSA-mrhx-c7xc-m3w5. Rendered output, issue codes and paths are unchanged. Messages of `asset-input/invalid-field` issues now carry zod 4's wording, for example `Unrecognized key: "extra"`. The type declarations now export `AssetValidationError` as a type only, which matches the JavaScript: the class was never a runtime export. The exported object types are now interfaces.

## 1.0.0 (2025-10-12)

### Bug Fixes

* remove postinstall script due to npm error ([2c53781](https://github.com/neg4n/remark-rehype-github-markdown-theme-aware-assets/commit/2c53781a0fd09d182be54541d855dd087d3fe1dd))

### Features

* rewrite the library to base on hast ([dfaf77f](https://github.com/neg4n/remark-rehype-github-markdown-theme-aware-assets/commit/dfaf77f40e424f27dcf285bd6fb45071a13a5c03))
* upload library ([adef320](https://github.com/neg4n/remark-rehype-github-markdown-theme-aware-assets/commit/adef320789a1f8ceafa3bb8ef0f32c4f003126eb))
