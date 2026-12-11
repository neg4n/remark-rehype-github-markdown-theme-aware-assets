import { describe, expect, it } from 'vitest'
import { assetListSchema, assetSchema, isAssetValidationError, normalizeAssets } from '../src/index'
import type { StandardSchemaV1 } from '../src/index'

// These validators never return a promise. Assert that, so a change that makes
// one async fails here instead of returning a promise to consumers.
function validate<Output>(
  schema: StandardSchemaV1<unknown, Output>,
  value: unknown
): StandardSchemaV1.Result<Output> {
  const result = schema['~standard'].validate(value)
  if (result instanceof Promise) {
    throw new TypeError('validate returned a promise')
  }
  return result
}

function normalizeAccepts(input: unknown): boolean {
  try {
    normalizeAssets(input as never)
    return true
  } catch (error) {
    if (isAssetValidationError(error)) {
      return false
    }
    throw error
  }
}

const themed = {
  alt: ' Build ',
  href: 'https://e.com/b',
  srcLight: 'https://i.e.com/l.svg',
  srcDark: 'https://i.e.com/d.svg',
  metadata: { owner: 'ci' },
}

describe('Standard Schema validators', () => {
  it('identify as version 1 from this package', () => {
    const props = [assetSchema, assetListSchema].map(schema => [
      schema['~standard'].version,
      schema['~standard'].vendor,
    ])

    expect(props).toStrictEqual([
      [1, 'remark-rehype-github-markdown-theme-aware-assets'],
      [1, 'remark-rehype-github-markdown-theme-aware-assets'],
    ])
  })

  it('returns the asset normalizeAssets returns', () => {
    expect(validate(assetSchema, themed)).toStrictEqual({ value: normalizeAssets([themed])[0] })
    expect(validate(assetSchema, themed)).toStrictEqual({
      value: {
        alt: 'Build',
        href: 'https://e.com/b',
        srcLight: 'https://i.e.com/l.svg',
        srcDark: 'https://i.e.com/d.svg',
        metadata: { owner: 'ci' },
      },
    })
    expect(validate(assetListSchema, [themed, themed])).toStrictEqual({
      value: normalizeAssets([themed, themed]),
    })
  })

  it('reports issues on one asset with paths relative to the asset', () => {
    expect(validate(assetSchema, { ...themed, alt: '', extra: 1 }).issues).toStrictEqual([
      { message: 'Asset "#0" is missing alt text', path: ['alt'] },
      { message: 'Unrecognized key: "extra"', path: [] },
    ])
    expect(validate(assetSchema, null).issues).toStrictEqual([
      { message: 'Asset at index 0 is not a valid object', path: [] },
    ])
  })

  it('returns and checks the image attributes', () => {
    const floated = { ...themed, align: 'right', width: 340, height: 120 }

    expect(validate(assetSchema, floated)).toStrictEqual({
      value: {
        alt: 'Build',
        href: 'https://e.com/b',
        srcLight: 'https://i.e.com/l.svg',
        srcDark: 'https://i.e.com/d.svg',
        metadata: { owner: 'ci' },
        align: 'right',
        width: 340,
        height: 120,
      },
    })
    expect(validate(assetSchema, { ...floated, width: 0 }).issues).toStrictEqual([
      { message: 'Too small: expected number to be >0', path: ['width'] },
    ])
  })

  it('reports issues on a list with indexed paths', () => {
    expect(validate(assetListSchema, [themed, { ...themed, href: 5 }, 42]).issues).toStrictEqual([
      { message: 'Asset "Build" is missing href', path: [1, 'href'] },
      { message: 'Asset at index 2 is not a valid object', path: [2] },
    ])
    expect(validate(assetListSchema, []).issues).toStrictEqual([
      { message: 'Asset configuration requires at least one asset', path: [] },
    ])
  })

  it('accepts exactly what normalizeAssets accepts', () => {
    const assets: unknown[] = [
      themed,
      {
        alt: 'Docs',
        href: 'https://e.com/d',
        src: 'https://i.e.com/d.svg',
        includeThemedPicture: false,
      },
      { alt: 'CI', href: 'https://e.com/ci', srcDark: 'https://i.e.com/ci.svg', baseTheme: 'dark' },
      { ...themed, alt: '  ' },
      { ...themed, src: 'https://i.e.com/s.svg' },
      { alt: 'L', href: 'https://e.com/l', srcLight: 'https://i.e.com/l.svg' },
      { ...themed, baseTheme: 'blue' },
      { ...themed, metadata: [] },
      { ...themed, extra: undefined },
      Object.assign(Object.create(null), themed),
      [],
      'asset',
      undefined,
    ]

    const schemaAccepts = assets.map(asset => !validate(assetSchema, asset).issues)
    const listSchemaAccepts = assets.map(asset => !validate(assetListSchema, [asset]).issues)
    const normalizeAccept = assets.map(asset => normalizeAccepts([asset]))

    expect(schemaAccepts).toStrictEqual(normalizeAccept)
    expect(listSchemaAccepts).toStrictEqual(normalizeAccept)
    expect(normalizeAccept).toStrictEqual([
      true,
      true,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      true,
      false,
      false,
      false,
    ])
    expect(!validate(assetListSchema, 'assets').issues).toBe(normalizeAccepts('assets'))
  })
})
