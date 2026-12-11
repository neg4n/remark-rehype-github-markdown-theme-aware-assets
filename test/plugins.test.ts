import type { Element, ElementContent, Root as HastRoot } from 'hast'
import type { Root as MdastRoot, RootContent } from 'mdast'
import { rehype } from 'rehype'
import { remark } from 'remark'
import remarkParse from 'remark-parse'
import remarkStringify from 'remark-stringify'
import { visit } from 'unist-util-visit'
import { describe, expect, it } from 'vitest'
import type { AssetListInput } from '../src/index'
import { rehypeAssetEmbed, remarkAssetEmbed } from '../src/index'

interface AssetPlaceholderNode {
  type: 'asset-placeholder'
  data?: { assets?: AssetListInput }
  children: []
}

type AssetAwareMdastRoot = Omit<MdastRoot, 'children'> & {
  children: (RootContent | AssetPlaceholderNode)[]
}

const asMdastRoot = (tree: unknown): AssetAwareMdastRoot => tree as AssetAwareMdastRoot

// hast-util-from-parse5 declares `ElementData.position` as required, so an
// element literal cannot carry the `data.assets` that rehypeAssetEmbed reads.
const withAssets = (element: Element, assets: AssetListInput): Element =>
  Object.assign(element, { data: { assets } })

type AssetAwareHastRoot = HastRoot & {
  children: ElementContent[]
}

const asHastRoot = (tree: unknown): AssetAwareHastRoot => tree as AssetAwareHastRoot

describe('remarkAssetEmbed integration', () => {
  const assets: AssetListInput = [
    {
      alt: 'CI Status',
      href: 'https://ci.example.com',
      src: 'https://img.example.com/ci.svg',
      includeThemedPicture: false,
    },
  ]

  it('replaces placeholder nodes with rendered HTML', () => {
    const result = remark()
      .use(remarkParse)
      .use(() => tree => {
        const root = asMdastRoot(tree)
        root.children.push({
          type: 'asset-placeholder',
          data: { assets },
          children: [],
        })
      })
      .use(remarkAssetEmbed())
      .use(remarkStringify)
      .processSync('## Assets\n')

    const output = String(result)
    expect(output).toContain('## Assets')
    expect(output).toContain('<a href="https://ci.example.com">')
    expect(output).toContain('<img alt="CI Status" src="https://img.example.com/ci.svg" />')
  })

  it('renders image attributes into the HTML', () => {
    const floated: AssetListInput = [
      {
        alt: 'Logo',
        href: 'https://ci.example.com',
        src: 'https://img.example.com/ci.svg',
        includeThemedPicture: false,
        align: 'right',
        width: 340,
      },
    ]

    const result = remark()
      .use(remarkParse)
      .use(() => tree => {
        const root = asMdastRoot(tree)
        root.children.push({
          type: 'asset-placeholder',
          data: { assets: floated },
          children: [],
        })
      })
      .use(remarkAssetEmbed())
      .use(remarkStringify)
      .processSync('')

    expect(String(result)).toContain(
      '<img align="right" width="340" alt="Logo" src="https://img.example.com/ci.svg" />'
    )
  })

  it('can wrap output in a custom container', () => {
    const result = remark()
      .use(remarkParse)
      .use(() => tree => {
        const root = asMdastRoot(tree)
        root.children = [
          {
            type: 'paragraph',
            children: [{ type: 'text', value: 'Assets:' }],
          },
          {
            type: 'asset-placeholder',
            data: { assets },
            children: [],
          },
        ]
      })
      .use(
        remarkAssetEmbed({
          injectionMode: 'wrap',
          wrapTagName: 'div',
          wrapClassName: 'asset-grid',
        })
      )
      .use(remarkStringify)
      .processSync('')

    const output = String(result)
    expect(output).toContain('<div class="asset-grid">')
    expect(output).toContain('<a href="https://ci.example.com">')
  })

  it('preserves surrounding content when using append mode', () => {
    const result = remark()
      .use(remarkParse)
      .use(() => tree => {
        const root = asMdastRoot(tree)
        root.children = [
          {
            type: 'paragraph',
            children: [{ type: 'text', value: 'Intro' }],
          },
          {
            type: 'asset-placeholder',
            data: { assets },
            children: [],
          },
          {
            type: 'paragraph',
            children: [{ type: 'text', value: 'Outro' }],
          },
        ]
      })
      .use(remarkAssetEmbed({ injectionMode: 'append' }))
      .use(remarkStringify)
      .processSync('')

    const output = String(result)
    expect(output.startsWith('Intro')).toBeTruthy()
    expect(output).toContain('<a href="https://ci.example.com">')
    expect(output.trim().endsWith('Outro')).toBeTruthy()
  })

  it('surfaces validation issues via vfile messages', () => {
    const invalidAssets: AssetListInput = [
      {
        alt: '',
        href: '',
        src: '',
      },
    ]

    const file = remark()
      .use(remarkParse)
      .use(() => tree => {
        const root = asMdastRoot(tree)
        root.children.push({
          type: 'paragraph',
          data: { assets: invalidAssets },
          children: [],
        })
      })
      .use(remarkAssetEmbed())
      .use(remarkStringify)
      .processSync('')

    expect(file.messages.length).toBeGreaterThan(0)
    expect(String(file.messages[0]?.reason ?? '')).toContain('missing alt text')
  })
})

describe('rehypeAssetEmbed integration', () => {
  const assets: AssetListInput = [
    {
      alt: 'CI Status',
      href: 'https://ci.example.com',
      srcLight: 'https://img.example.com/ci-light.svg',
      srcDark: 'https://img.example.com/ci-dark.svg',
    },
    {
      alt: 'Coverage',
      href: 'https://coverage.example.com',
      src: 'https://img.example.com/coverage.svg',
      includeThemedPicture: false,
    },
  ]

  it('injects badge markup into HAST', () => {
    const result = rehype()
      .data('settings', { fragment: true })
      .use(() => tree => {
        const root = asHastRoot(tree)
        root.children = [
          {
            type: 'element',
            tagName: 'section',
            properties: {},
            children: [
              {
                type: 'element',
                tagName: 'h2',
                properties: {},
                children: [{ type: 'text', value: 'Status' }],
              },
              { type: 'text', value: '\n' },
              withAssets(
                {
                  type: 'element',
                  tagName: 'div',
                  properties: { className: ['placeholder'] },
                  children: [],
                },
                assets
              ),
            ],
          },
        ]
      })
      .use(rehypeAssetEmbed({ injectionMode: 'replace' }))
      .processSync({ value: '' })

    const output = String(result)
    expect(output).toContain('<section><h2>Status</h2>')
    expect(output).toContain('href="https://ci.example.com"')
    expect(output).toContain('href="https://coverage.example.com"')
  })

  it('puts image attributes on the img node', () => {
    const floated: AssetListInput = [
      {
        alt: 'Logo',
        href: 'https://example.com',
        srcDark: 'https://img.example.com/logo-dark.svg',
        baseTheme: 'dark',
        align: 'right',
        width: 340,
      },
    ]
    const tree: HastRoot = {
      type: 'root',
      children: [
        withAssets({ type: 'element', tagName: 'div', properties: {}, children: [] }, floated),
      ],
    }

    const result = asHastRoot(rehype().use(rehypeAssetEmbed()).runSync(tree))

    const images: Element[] = []
    visit(result, 'element', node => {
      if (node.tagName === 'img') {
        images.push(node)
      }
    })
    expect(images.map(image => image.properties)).toStrictEqual([
      {
        align: 'right',
        width: 340,
        alt: 'Logo',
        src: 'https://img.example.com/logo-dark.svg',
      },
    ])
  })

  it('wraps injected nodes when requested', () => {
    const result = rehype()
      .data('settings', { fragment: true })
      .use(() => tree => {
        const root = asHastRoot(tree)
        root.children = [
          {
            type: 'element',
            tagName: 'div',
            properties: { className: ['container'] },
            children: [
              withAssets(
                {
                  type: 'element',
                  tagName: 'badge-placeholder',
                  properties: {},
                  children: [],
                },
                assets
              ),
            ],
          },
        ]
      })
      .use(
        rehypeAssetEmbed({
          injectionMode: 'wrap',
          wrapTagName: 'div',
          wrapProperties: { className: ['asset-wrap'] },
        })
      )
      .processSync({ value: '' })

    const output = String(result)
    expect(output).toContain('<div class="asset-wrap">')
    expect(output).toContain('href="https://ci.example.com"')
    expect(output).toContain('href="https://coverage.example.com"')
  })

  it('uses per-badge base themes to pick a fallback image', () => {
    const themedAssets: AssetListInput = [
      {
        alt: 'Docs',
        href: 'https://docs.example.com',
        srcDark: 'https://img.example.com/docs-dark.svg',
        baseTheme: 'dark',
      },
    ]

    const result = rehype()
      .data('settings', { fragment: true })
      .use(() => tree => {
        const root = asHastRoot(tree)
        root.children = [
          {
            type: 'element',
            tagName: 'div',
            properties: {},
            children: [
              withAssets(
                {
                  type: 'element',
                  tagName: 'span',
                  properties: {},
                  children: [],
                },
                themedAssets
              ),
            ],
          },
        ]
      })
      .use(rehypeAssetEmbed())
      .processSync({ value: '' })

    const output = String(result)
    expect(output).toContain('srcset="https://img.example.com/docs-dark.svg"')
    expect(output).toContain('src="https://img.example.com/docs-dark.svg"')
  })
})
