import { describe, expect, it } from 'vitest'
import { isAssetValidationError, normalizeAssets } from '../src/index'
import type { AssetValidationIssue } from '../src/index'

const themed = {
  alt: 'Build',
  href: 'https://e.com/b',
  srcLight: 'https://i.e.com/l.svg',
  srcDark: 'https://i.e.com/d.svg',
}

function issuesOf(input: unknown): AssetValidationIssue[] {
  try {
    // Validation exists for JavaScript callers, so the tests pass values the
    // types do not allow.
    normalizeAssets(input as never)
  } catch (error) {
    if (isAssetValidationError(error)) {
      return error.issues
    }
    throw error
  }
  throw new Error('normalizeAssets accepted the input')
}

// Expected values are the issues the published 1.0.1 build reports for the same input.
describe('normalizeAssets validation', () => {
  it.each<[string, unknown, AssetValidationIssue[]]>([
    [
      'asset-input/invalid-list',
      'nope',
      [
        {
          code: 'asset-input/invalid-list',
          message: 'Invalid input: expected array, received string',
          path: [],
        },
      ],
    ],
    [
      'asset-input/invalid-field',
      [{ ...themed, srcLight: 5 }],
      [
        {
          code: 'asset-input/invalid-field',
          message: 'Invalid input: expected string, received number',
          path: [0, 'srcLight'],
          assetIndex: 0,
        },
      ],
    ],
    [
      'asset-list/empty',
      [],
      [
        {
          code: 'asset-list/empty',
          message: 'Asset configuration requires at least one asset',
          path: [],
        },
      ],
    ],
    [
      'asset/invalid-structure',
      [themed, 42],
      [
        {
          code: 'asset/invalid-structure',
          message: 'Asset at index 1 is not a valid object',
          path: [1],
          assetIndex: 1,
        },
      ],
    ],
    [
      'asset/missing-alt',
      [{ ...themed, alt: '  ' }],
      [
        {
          code: 'asset/missing-alt',
          message: 'Asset "#0" is missing alt text',
          path: [0, 'alt'],
          assetIndex: 0,
        },
      ],
    ],
    [
      'asset/missing-href',
      [{ ...themed, href: 5 }],
      [
        {
          code: 'asset/missing-href',
          message: 'Asset "Build" is missing href',
          path: [0, 'href'],
          assetIndex: 0,
        },
      ],
    ],
    [
      'asset/missing-src',
      [{ alt: 'Docs', href: 'https://e.com/docs', includeThemedPicture: false }],
      [
        {
          code: 'asset/missing-src',
          message: 'Asset "Docs" is missing src',
          path: [0, 'src'],
          assetIndex: 0,
        },
      ],
    ],
    [
      'asset/forbidden-themed-src',
      [{ ...themed, src: 'https://i.e.com/s.svg' }],
      [
        {
          code: 'asset/forbidden-themed-src',
          message:
            'Asset "Build" cannot include "src" when includeThemedPicture is true. Provide theme-specific sources ("srcLight" / "srcDark") and rely on "baseTheme" for the fallback image.',
          path: [0, 'src'],
          assetIndex: 0,
        },
      ],
    ],
    [
      'asset/forbidden-unthemed-sources',
      [
        {
          alt: 'Docs',
          href: 'https://e.com/docs',
          src: 'https://i.e.com/s.svg',
          srcDark: 'https://i.e.com/d.svg',
          includeThemedPicture: false,
        },
      ],
      [
        {
          code: 'asset/forbidden-unthemed-sources',
          message:
            'Asset "Docs" cannot use theme-specific sources when includeThemedPicture is false. Remove "srcLight" / "srcDark" or enable themed rendering.',
          path: [0, 'srcDark'],
          assetIndex: 0,
        },
      ],
    ],
    [
      'asset/missing-themed-source',
      [{ alt: 'Docs', href: 'https://e.com/docs' }],
      [
        {
          code: 'asset/missing-themed-source',
          message:
            'Asset "Docs" must include at least one themed source via "srcLight" or "srcDark".',
          path: [0, 'srcLight'],
          assetIndex: 0,
        },
      ],
    ],
    [
      'asset/invalid-base-theme',
      [{ alt: 'Docs', href: 'https://e.com/docs', srcLight: 'https://i.e.com/l.svg' }],
      [
        {
          code: 'asset/invalid-base-theme',
          message: 'Asset "Docs" must set baseTheme to match the available themed source.',
          path: [0, 'baseTheme'],
          assetIndex: 0,
        },
      ],
    ],
  ])('reports %s', (_code, input, expected) => {
    expect(issuesOf(input)).toStrictEqual(expected)
  })

  it.each<[string, unknown, AssetValidationIssue[]]>([
    [
      'an unknown base theme',
      [{ ...themed, baseTheme: 'blue' }],
      [
        {
          code: 'asset-input/invalid-field',
          message: 'Invalid input',
          path: [0, 'baseTheme'],
          assetIndex: 0,
        },
      ],
    ],
    [
      'metadata that is not a plain object',
      [{ ...themed, metadata: new Date(0) }],
      [
        {
          code: 'asset-input/invalid-field',
          message: 'Invalid input: expected record, received Date',
          path: [0, 'metadata'],
          assetIndex: 0,
        },
      ],
    ],
    [
      'unknown keys in one issue on the asset',
      [{ ...themed, zeta: 1, alpha: 2 }],
      [
        {
          code: 'asset-input/invalid-field',
          message: 'Unrecognized keys: "zeta", "alpha"',
          path: [0],
          assetIndex: 0,
        },
      ],
    ],
    [
      'a blank themed source, then the cross-field rule it breaks',
      [{ ...themed, srcLight: ' ' }],
      [
        {
          code: 'asset-input/invalid-field',
          message: 'Too small: expected string to have >=1 characters',
          path: [0, 'srcLight'],
          assetIndex: 0,
        },
        {
          code: 'asset/invalid-base-theme',
          message: 'Asset "Build" must set baseTheme to match the available themed source.',
          path: [0, 'baseTheme'],
          assetIndex: 0,
        },
      ],
    ],
    [
      'a wrong type without the cross-field rules',
      [{ ...themed, alt: 5, src: 'https://i.e.com/s.svg' }],
      [
        {
          code: 'asset/missing-alt',
          message: 'Asset "#0" is missing alt text',
          path: [0, 'alt'],
          assetIndex: 0,
        },
      ],
    ],
    [
      'a blank alt with the cross-field rules',
      [{ ...themed, alt: '', src: 'https://i.e.com/s.svg' }],
      [
        {
          code: 'asset/missing-alt',
          message: 'Asset "#0" is missing alt text',
          path: [0, 'alt'],
          assetIndex: 0,
        },
        {
          code: 'asset/forbidden-themed-src',
          message:
            'Asset "#0" cannot include "src" when includeThemedPicture is true. Provide theme-specific sources ("srcLight" / "srcDark") and rely on "baseTheme" for the fallback image.',
          path: [0, 'src'],
          assetIndex: 0,
        },
      ],
    ],
    [
      'an empty array as alt twice',
      [{ ...themed, alt: [] }],
      [
        {
          code: 'asset/missing-alt',
          message: 'Asset "#0" is missing alt text',
          path: [0, 'alt'],
          assetIndex: 0,
        },
        {
          code: 'asset/missing-alt',
          message: 'Asset "#0" is missing alt text',
          path: [0, 'alt'],
          assetIndex: 0,
        },
      ],
    ],
    [
      'an empty string as the list as both wrong and empty',
      '',
      [
        {
          code: 'asset-input/invalid-list',
          message: 'Invalid input: expected array, received string',
          path: [],
        },
        {
          code: 'asset-list/empty',
          message: 'Asset configuration requires at least one asset',
          path: [],
        },
      ],
    ],
  ])('reports %s', (_name, input, expected) => {
    expect(issuesOf(input)).toStrictEqual(expected)
  })

  it('returns trimmed copies in schema key order', () => {
    const metadata = { k: 1 }
    const input = {
      alt: ' Pad ',
      href: ' https://e.com/p ',
      srcDark: ' https://i.e.com/p.svg ',
      baseTheme: 'dark' as const,
      metadata,
      srcLight: undefined,
    }

    const [asset] = normalizeAssets([input])

    expect(asset).toStrictEqual({
      alt: 'Pad',
      href: 'https://e.com/p',
      srcLight: undefined,
      srcDark: 'https://i.e.com/p.svg',
      metadata: { k: 1 },
      baseTheme: 'dark',
    })
    expect(Object.keys(asset ?? {})).toStrictEqual([
      'alt',
      'href',
      'srcLight',
      'srcDark',
      'metadata',
      'baseTheme',
    ])
    expect(asset).not.toBe(input)
    expect(asset?.metadata).not.toBe(metadata)
  })
})
