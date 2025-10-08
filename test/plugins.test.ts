import type { Element, ElementContent, Root as HastRoot } from 'hast'
import type { Root as MdastRoot, RootContent } from 'mdast'
import { rehype } from 'rehype'
import rehypeStringify from 'rehype-stringify'
import { remark } from 'remark'
import remarkParse from 'remark-parse'
import remarkStringify from 'remark-stringify'
import { describe, expect, it } from 'vitest'
import type { BadgeListInput } from '../src/index'
import { rehypeBadgeEmbed, remarkBadgeEmbed } from '../src/index'

type BadgePlaceholderNode = {
  type: 'badge-placeholder'
  data?: { badges?: BadgeListInput }
  children: []
}

type BadgeAwareMdastRoot = MdastRoot & {
  children: Array<RootContent | BadgePlaceholderNode>
}

const asMdastRoot = (tree: unknown): BadgeAwareMdastRoot => tree as BadgeAwareMdastRoot

type BadgeAwareHastElement = Element & {
  data?: { badges?: BadgeListInput }
}

type BadgeAwareHastRoot = HastRoot & {
  children: ElementContent[]
}

const asHastRoot = (tree: unknown): BadgeAwareHastRoot => tree as BadgeAwareHastRoot

describe('remarkBadgeEmbed integration', () => {
  const badges: BadgeListInput = [
    {
      alt: 'CI Status',
      href: 'https://ci.example.com',
      src: 'https://img.example.com/ci.svg',
      includeThemedPicture: false,
    },
  ]

  it('replaces badge nodes with rendered markdown', () => {
    const result = remark()
      .use(remarkParse)
      .use(() => tree => {
        const root = asMdastRoot(tree)
        root.children.push({
          type: 'badge-placeholder',
          data: { badges },
          children: [],
        })
      })
      .use(remarkBadgeEmbed())
      .use(remarkStringify)
      .processSync('## Badges\n')

    const output = String(result)
    expect(output).toContain('## Badges')
    expect(output).toContain(
      '[![CI Status](https://img.example.com/ci.svg)](https://ci.example.com)'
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
            children: [{ type: 'text', value: 'Badges:' }],
          },
          {
            type: 'badge-placeholder',
            data: { badges },
            children: [],
          },
        ]
      })
      .use(
        remarkBadgeEmbed({
          injectionMode: 'wrap',
          wrapTagName: 'div',
          wrapClassName: 'badge-grid',
        })
      )
      .use(remarkStringify)
      .processSync('')

    const output = String(result)
    expect(output).toContain('<div class="badge-grid">')
    expect(output).toContain(
      '[![CI Status](https://img.example.com/ci.svg)](https://ci.example.com)'
    )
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
            type: 'badge-placeholder',
            data: { badges },
            children: [],
          },
          {
            type: 'paragraph',
            children: [{ type: 'text', value: 'Outro' }],
          },
        ]
      })
      .use(remarkBadgeEmbed({ injectionMode: 'append' }))
      .use(remarkStringify)
      .processSync('')

    const output = String(result)
    expect(output.startsWith('Intro')).toBe(true)
    expect(output).toContain(
      '[![CI Status](https://img.example.com/ci.svg)](https://ci.example.com)'
    )
    expect(output.trim().endsWith('Outro')).toBe(true)
  })

  it('surfaces validation issues via vfile messages', () => {
    const invalidBadges: BadgeListInput = [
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
          data: { badges: invalidBadges },
          children: [],
        })
      })
      .use(remarkBadgeEmbed())
      .use(remarkStringify)
      .processSync('')

    expect(file.messages.length).toBeGreaterThan(0)
    expect(String(file.messages[0]?.reason ?? '')).toContain('missing alt text')
  })
})

describe('rehypeBadgeEmbed integration', () => {
  const badges: BadgeListInput = [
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
              {
                type: 'element',
                tagName: 'div',
                properties: { className: ['placeholder'] },
                data: { badges },
                children: [],
              },
            ],
          },
        ]
      })
      .use(rehypeBadgeEmbed({ injectionMode: 'replace' }))
      .use(rehypeStringify)
      .processSync({ value: '' })

    const output = String(result)
    expect(output).toContain('<section><h2>Status</h2>')
    expect(output).toContain('href="https://ci.example.com"')
    expect(output).toContain('href="https://coverage.example.com"')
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
              {
                type: 'element',
                tagName: 'badge-placeholder',
                properties: {},
                data: { badges },
                children: [],
              },
            ],
          },
        ]
      })
      .use(
        rehypeBadgeEmbed({
          injectionMode: 'wrap',
          wrapTagName: 'div',
          wrapProperties: { className: ['badge-wrap'] },
        })
      )
      .use(rehypeStringify)
      .processSync({ value: '' })

    const output = String(result)
    expect(output).toContain('<div class="badge-wrap">')
    expect(output).toContain('href="https://ci.example.com"')
    expect(output).toContain('href="https://coverage.example.com"')
  })

  it('uses per-badge base themes to pick a fallback image', () => {
    const themedBadges: BadgeListInput = [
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
              {
                type: 'element',
                tagName: 'span',
                properties: {},
                data: { badges: themedBadges },
                children: [],
              },
            ],
          },
        ]
      })
      .use(rehypeBadgeEmbed())
      .use(rehypeStringify)
      .processSync({ value: '' })

    const output = String(result)
    expect(output).toContain('srcset="https://img.example.com/docs-dark.svg"')
    expect(output).toContain('src="https://img.example.com/docs-dark.svg"')
  })
})
