---
'remark-rehype-github-markdown-theme-aware-assets': minor
---

Add Standard Schema v1 validators for asset input: `assetSchema` for one asset and `assetListSchema` for a list. Each one accepts exactly what `renderAsset` or `normalizeAssets` accepts, returns the same normalized value, and reports issues with the `message` and `path` of the matching `AssetValidationError` issue. The `StandardSchemaV1` type is exported as well.
