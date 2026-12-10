import type { StandardSchemaV1 } from './standard-schema'
import { validateAsset, validateAssetList } from './validation'
import type { Asset, AssetInput, AssetListInput } from './validation'

const VENDOR = 'remark-rehype-github-markdown-theme-aware-assets'

// Validates a list the way normalizeAssets does. Each issue has the message
// and path of the matching issue in the AssetValidationError it would throw.
export const assetListSchema: StandardSchemaV1<AssetListInput, Asset[]> = {
  '~standard': {
    version: 1,
    vendor: VENDOR,
    validate(value) {
      const result = validateAssetList(value)
      if (result.valid) {
        return { value: result.assets }
      }
      return { issues: result.issues.map(({ message, path }) => ({ message, path })) }
    },
  },
}

// Validates one asset the way renderAsset does, which checks it as a list of
// one. Paths are relative to the asset, so the leading list index is dropped.
export const assetSchema: StandardSchemaV1<AssetInput, Asset> = {
  '~standard': {
    version: 1,
    vendor: VENDOR,
    validate(value) {
      const result = validateAsset(value, 0)
      if (result.valid) {
        return { value: result.asset }
      }
      return {
        issues: result.issues.map(({ message, path }) => ({ message, path: path.slice(1) })),
      }
    },
  },
}
