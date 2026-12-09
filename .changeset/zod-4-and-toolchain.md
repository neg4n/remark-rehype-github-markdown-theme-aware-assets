---
'remark-rehype-github-markdown-theme-aware-assets': patch
---

Depend on zod 4 instead of zod 3, which is affected by GHSA-mrhx-c7xc-m3w5. Rendered output, issue codes and paths are unchanged. Messages of `asset-input/invalid-field` issues now carry zod 4's wording, for example `Unrecognized key: "extra"`. The type declarations now export `AssetValidationError` as a type only, which matches the JavaScript: the class was never a runtime export. The exported object types are now interfaces.
