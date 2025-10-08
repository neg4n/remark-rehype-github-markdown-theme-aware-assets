import { describe, expect, it } from 'vitest'
import type { BadgeAsset, BadgeListInput, BadgeValidationError } from '../src/index'
import {
  isBadgeValidationError,
  normalizeBadges,
  renderBadge,
  renderBadgeCollection,
  renderBadgeDetailed,
  renderBadges,
} from '../src/index'

describe('renderBadge', () => {
  const asset: BadgeAsset = {
    alt: 'Build Status',
    href: 'https://example.com/build',
    srcLight: 'https://img.example.com/build-light.svg',
    srcDark: 'https://img.example.com/build-dark.svg',
  }

  it('renders themed picture markup by default', () => {
    expect(renderBadge(asset)).toMatchInlineSnapshot(`
      "<a href=\"https://example.com/build\">\n  <picture>\n    <source media=\"(prefers-color-scheme: light)\" srcset=\"https://img.example.com/build-light.svg\" />\n    <source media=\"(prefers-color-scheme: dark)\" srcset=\"https://img.example.com/build-dark.svg\" />\n    <img alt=\"Build Status\" src=\"https://img.example.com/build-dark.svg\" />\n  </picture>\n</a>"
    `)
  })

  it('supports single-line output when requested', () => {
    expect(
      renderBadge(asset, { singleLineOutput: true, baseTheme: 'light' })
    ).toMatchInlineSnapshot(
      `"<a href=\"https://example.com/build\"><picture><source media=\"(prefers-color-scheme: light)\" srcset=\"https://img.example.com/build-light.svg\" /><source media=\"(prefers-color-scheme: dark)\" srcset=\"https://img.example.com/build-dark.svg\" /><img alt=\"Build Status\" src=\"https://img.example.com/build-light.svg\" /></picture></a>"`
    )
  })

  it('falls back to markdown when themed pictures are disabled', () => {
    expect(renderBadge([asset, { includeThemedPicture: false }])).toMatchInlineSnapshot(
      `"[![Build Status](https://img.example.com/build-dark.svg)](https://example.com/build)"`
    )
  })
})

describe('renderBadges', () => {
  const coverage: BadgeAsset = {
    alt: 'Coverage',
    href: 'https://example.com/coverage',
    srcLight: 'https://img.example.com/coverage-light.svg',
    srcDark: 'https://img.example.com/coverage-dark.svg',
  }
  const ci: BadgeAsset = {
    alt: 'CI',
    href: 'https://example.com/ci',
    srcDark: 'https://img.example.com/ci-dark.svg',
    baseTheme: 'dark',
  }

  it('joins badges with newlines by default', () => {
    expect(renderBadges(ci, coverage)).toMatchInlineSnapshot(`
      "<a href=\"https://example.com/ci\">\n  <picture>\n    <source media=\"(prefers-color-scheme: dark)\" srcset=\"https://img.example.com/ci-dark.svg\" />\n    <img alt=\"CI\" src=\"https://img.example.com/ci-dark.svg\" />\n  </picture>\n</a>\n<a href=\"https://example.com/coverage\">\n  <picture>\n    <source media=\"(prefers-color-scheme: light)\" srcset=\"https://img.example.com/coverage-light.svg\" />\n    <source media=\"(prefers-color-scheme: dark)\" srcset=\"https://img.example.com/coverage-dark.svg\" />\n    <img alt=\"Coverage\" src=\"https://img.example.com/coverage-dark.svg\" />\n  </picture>\n</a>"
    `)
  })

  it('supports single-line aggregation', () => {
    expect(renderBadges([ci, coverage], { singleLineOutput: true })).toBe(
      '<a href="https://example.com/ci"><picture><source media="(prefers-color-scheme: dark)" srcset="https://img.example.com/ci-dark.svg" /><img alt="CI" src="https://img.example.com/ci-dark.svg" /></picture></a> <a href="https://example.com/coverage"><picture><source media="(prefers-color-scheme: light)" srcset="https://img.example.com/coverage-light.svg" /><source media="(prefers-color-scheme: dark)" srcset="https://img.example.com/coverage-dark.svg" /><img alt="Coverage" src="https://img.example.com/coverage-dark.svg" /></picture></a>'
    )
  })

  it('honours per-badge render overrides', () => {
    const markdown = renderBadges([
      ci,
      [
        {
          alt: 'Docs',
          href: 'https://example.com/docs',
          src: 'https://img.example.com/docs.svg',
          includeThemedPicture: false,
        },
        { includeThemedPicture: false },
      ],
    ])

    expect(markdown).toContain('[![')
    expect(markdown).toContain('https://img.example.com/ci-dark.svg')
  })
})

describe('renderBadgeCollection', () => {
  const asset: BadgeAsset = {
    alt: 'CI',
    href: 'https://example.com/ci',
    srcDark: 'https://img.example.com/ci-dark.svg',
    baseTheme: 'dark',
  }

  it('provides badge metadata alongside markdown', () => {
    const result = renderBadgeCollection(asset)

    expect(result.meta).toEqual({
      includeThemedPicture: true,
      baseTheme: 'dark',
      singleLineOutput: false,
    })

    expect(result.badges).toHaveLength(1)
    expect(result.badges[0]?.markdown).toContain('<a href="https://example.com/ci"')
  })

  it('retains per-badge meta when single-line output enabled', () => {
    const detailed = renderBadgeDetailed(asset, { singleLineOutput: true })

    expect(detailed.meta.singleLineOutput).toBe(true)
    expect(detailed.markdown.includes('\n')).toBe(false)
  })
})

describe('normalizeBadges', () => {
  it('throws structured validation errors for invalid configurations', () => {
    let thrown: unknown
    try {
      const invalidBadges: BadgeListInput = [
        {
          alt: '',
          href: '',
          src: '',
          includeThemedPicture: false,
        },
      ]

      normalizeBadges(invalidBadges)
    } catch (error) {
      thrown = error
    }

    expect(thrown).toBeDefined()
    expect(isBadgeValidationError(thrown)).toBe(true)

    if (isBadgeValidationError(thrown)) {
      const validationError: BadgeValidationError = thrown
      expect(validationError.issues).toHaveLength(4)
      expect(validationError.issues[0]).toMatchObject({
        path: [0, 'alt'],
      })
    }
  })
})
