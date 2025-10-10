import { describe, expect, it } from 'vitest'
import {
  type Asset,
  type AssetListInput,
  type AssetValidationError,
  isAssetValidationError,
  normalizeAssets,
  renderAsset,
  renderAssetDetailed,
  renderAssets,
  renderAssetsDetailed,
} from '../src/index'

describe('renderAsset', () => {
  const asset: Asset = {
    alt: 'Build Status',
    href: 'https://example.com/build',
    srcLight: 'https://img.example.com/build-light.svg',
    srcDark: 'https://img.example.com/build-dark.svg',
  }

  it('renders themed picture markup by default', () => {
    expect(renderAsset(asset)).toMatchInlineSnapshot(`
      "<a href=\"https://example.com/build\">\n  <picture>\n    <source media=\"(prefers-color-scheme: light)\" srcset=\"https://img.example.com/build-light.svg\" />\n    <source media=\"(prefers-color-scheme: dark)\" srcset=\"https://img.example.com/build-dark.svg\" />\n    <img alt=\"Build Status\" src=\"https://img.example.com/build-dark.svg\" />\n  </picture>\n</a>"
    `)
  })

  it('supports single-line output when requested', () => {
    expect(
      renderAsset(asset, { singleLineOutput: true, baseTheme: 'light' })
    ).toMatchInlineSnapshot(
      `"<a href=\"https://example.com/build\"><picture><source media=\"(prefers-color-scheme: light)\" srcset=\"https://img.example.com/build-light.svg\" /><source media=\"(prefers-color-scheme: dark)\" srcset=\"https://img.example.com/build-dark.svg\" /><img alt=\"Build Status\" src=\"https://img.example.com/build-light.svg\" /></picture></a>"`
    )
  })

  it('falls back to markdown when themed pictures are disabled', () => {
    expect(renderAsset(asset, { includeThemedPicture: false })).toMatchInlineSnapshot(`
      "<a href=\"https://example.com/build\">\n  <img alt=\"Build Status\" src=\"https://img.example.com/build-dark.svg\" />\n</a>"
    `)
  })

  it('returns markup without escaping provided values', () => {
    const risky: Asset = {
      alt: 'Click "Install"',
      href: 'https://example.com/install?step=<script>',
      src: 'https://img.example.com/install.svg?text="raw"',
      includeThemedPicture: false,
    }

    const markup = renderAsset(risky)
    expect(markup).toBe(
      `<a href="https://example.com/install?step=<script>">\n  <img alt="Click "Install"" src="https://img.example.com/install.svg?text="raw"" />\n</a>`
    )
  })
})

describe('renderAssets', () => {
  const coverage: Asset = {
    alt: 'Coverage',
    href: 'https://example.com/coverage',
    srcLight: 'https://img.example.com/coverage-light.svg',
    srcDark: 'https://img.example.com/coverage-dark.svg',
  }
  const ci: Asset = {
    alt: 'CI',
    href: 'https://example.com/ci',
    srcDark: 'https://img.example.com/ci-dark.svg',
    baseTheme: 'dark',
  }

  it('joins assets with newlines by default', () => {
    expect(renderAssets([ci, coverage])).toMatchInlineSnapshot(`
      "<a href=\"https://example.com/ci\">\n  <picture>\n    <source media=\"(prefers-color-scheme: dark)\" srcset=\"https://img.example.com/ci-dark.svg\" />\n    <img alt=\"CI\" src=\"https://img.example.com/ci-dark.svg\" />\n  </picture>\n</a>\n<a href=\"https://example.com/coverage\">\n  <picture>\n    <source media=\"(prefers-color-scheme: light)\" srcset=\"https://img.example.com/coverage-light.svg\" />\n    <source media=\"(prefers-color-scheme: dark)\" srcset=\"https://img.example.com/coverage-dark.svg\" />\n    <img alt=\"Coverage\" src=\"https://img.example.com/coverage-dark.svg\" />\n  </picture>\n</a>"
    `)
  })

  it('supports single-line aggregation', () => {
    expect(renderAssets([ci, coverage], { singleLineOutput: true })).toBe(
      '<a href="https://example.com/ci"><picture><source media="(prefers-color-scheme: dark)" srcset="https://img.example.com/ci-dark.svg" /><img alt="CI" src="https://img.example.com/ci-dark.svg" /></picture></a> <a href="https://example.com/coverage"><picture><source media="(prefers-color-scheme: light)" srcset="https://img.example.com/coverage-light.svg" /><source media="(prefers-color-scheme: dark)" srcset="https://img.example.com/coverage-dark.svg" /><img alt="Coverage" src="https://img.example.com/coverage-dark.svg" /></picture></a>'
    )
  })

  it('respects per-asset includeThemedPicture flags', () => {
    const docs: Asset = {
      alt: 'Docs',
      href: 'https://example.com/docs',
      src: 'https://img.example.com/docs.svg',
      includeThemedPicture: false,
    }

    const html = renderAssets([ci, docs])

    expect(html).toContain('<img alt="Docs"')
    expect(html).toContain('https://img.example.com/ci-dark.svg')
  })
})

describe('renderAssetsDetailed', () => {
  const asset: Asset = {
    alt: 'CI',
    href: 'https://example.com/ci',
    srcDark: 'https://img.example.com/ci-dark.svg',
    baseTheme: 'dark',
  }

  it('provides asset metadata alongside HTML nodes', () => {
    const result = renderAssetsDetailed([asset])

    expect(result.options).toEqual({
      includeThemedPicture: true,
      baseTheme: 'dark',
      singleLineOutput: false,
      indent: '',
    })

    expect(result.assets).toHaveLength(1)
    expect(result.assets[0]?.html).toContain('<a href="https://example.com/ci"')
    expect(result.nodes).toHaveLength(1)
  })

  it('retains per-asset meta when single-line output enabled', () => {
    const detailed = renderAssetDetailed(asset, { singleLineOutput: true })

    expect(detailed.options.singleLineOutput).toBe(true)
    expect(detailed.html.includes('\n')).toBe(false)
  })
})

describe('normalizeAssets', () => {
  it('throws structured validation errors for invalid configurations', () => {
    let thrown: unknown
    try {
      const invalidAssets: AssetListInput = [
        {
          alt: '',
          href: '',
          src: '',
          includeThemedPicture: false,
        },
      ]

      normalizeAssets(invalidAssets)
    } catch (error) {
      thrown = error
    }

    expect(thrown).toBeDefined()
    expect(isAssetValidationError(thrown)).toBe(true)

    if (isAssetValidationError(thrown)) {
      const validationError: AssetValidationError = thrown
      expect(validationError.issues).toHaveLength(4)
      expect(validationError.issues[0]).toMatchObject({
        path: [0, 'alt'],
      })
    }
  })
})
