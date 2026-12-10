import type { StandardSchemaV1 as OfficialStandardSchemaV1 } from '@standard-schema/spec'
import { describe, expectTypeOf, it } from 'vitest'
import { assetListSchema, assetSchema } from '../src/index'
import type { Asset, AssetInput, AssetListInput, StandardSchemaV1 } from '../src/index'

describe('Standard Schema types', () => {
  it('match the official Standard Schema v1 interface', () => {
    expectTypeOf(assetSchema).toExtend<OfficialStandardSchemaV1<AssetInput, Asset>>()
    expectTypeOf(assetListSchema).toExtend<OfficialStandardSchemaV1<AssetListInput, Asset[]>>()
  })

  it('infer the asset types', () => {
    expectTypeOf<
      OfficialStandardSchemaV1.InferInput<typeof assetSchema>
    >().toEqualTypeOf<AssetInput>()
    expectTypeOf<OfficialStandardSchemaV1.InferOutput<typeof assetSchema>>().toEqualTypeOf<Asset>()
    expectTypeOf<
      StandardSchemaV1.InferInput<typeof assetListSchema>
    >().toEqualTypeOf<AssetListInput>()
    expectTypeOf<StandardSchemaV1.InferOutput<typeof assetListSchema>>().toEqualTypeOf<Asset[]>()
  })
})
