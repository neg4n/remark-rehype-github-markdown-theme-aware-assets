import type { Element, ElementContent, Parent, Root, Text } from 'hast'
import { h, type Properties } from 'hastscript'
import type { Data, Node } from 'unist'
import { visit } from 'unist-util-visit'
import { isBadgeValidationError } from '../errors'
import type { BadgeRenderInput } from '../render'
import { getFallbackSrc, renderBadgeCollection } from '../render'
import type { BadgeAsset, BadgeListInput, BadgeMarkdownMeta, BadgeMarkdownResult } from '../types'

export type RehypeInjectionMode = 'replace' | 'append' | 'wrap'

type RenderBadgeCollectionFn = (
  ...args: Parameters<typeof renderBadgeCollection>
) => BadgeMarkdownResult

export type RehypeBadgeEmbedOptions = {
  renderBadges?: RenderBadgeCollectionFn
  injectionMode?: RehypeInjectionMode
  wrapTagName?: string
  wrapProperties?: Properties
}

type BadgeNodeData = Data & {
  badges?: BadgeListInput | BadgeRenderInput[]
  badgeMarkdownResult?: BadgeMarkdownResult
  [key: string]: unknown
}

type BadgeDataElement = Element & {
  data?: BadgeNodeData
}

function createText(value: string): Text {
  return { type: 'text', value }
}

function createAssetElement(asset: BadgeAsset, meta: BadgeMarkdownMeta): Element {
  const includeThemedPicture = asset.includeThemedPicture ?? meta.includeThemedPicture
  const baseTheme = asset.baseTheme ?? meta.baseTheme

  if (!includeThemedPicture) {
    return h('a', { href: asset.href }, [h('img', { alt: asset.alt, src: asset.src })])
  }

  const sources: Element[] = []
  if (asset.srcLight) {
    sources.push(
      h('source', {
        media: '(prefers-color-scheme: light)',
        srcset: asset.srcLight,
      })
    )
  }
  if (asset.srcDark) {
    sources.push(
      h('source', {
        media: '(prefers-color-scheme: dark)',
        srcset: asset.srcDark,
      })
    )
  }

  const fallbackSrc = getFallbackSrc(asset, baseTheme)
  const pictureChildren: ElementContent[] = [...sources]
  pictureChildren.push(h('img', { alt: asset.alt, src: fallbackSrc }))

  return h('a', { href: asset.href }, [h('picture', pictureChildren)])
}

function markdownResultToHast(result: BadgeMarkdownResult): ElementContent[] {
  const nodes: ElementContent[] = []

  result.badges.forEach((badge, index) => {
    if (index > 0) {
      nodes.push(result.meta.singleLineOutput ? createText(' ') : createText('\n'))
    }
    nodes.push(createAssetElement(badge.badge, badge.meta))
  })

  return nodes
}

function wrapNodes(
  tagName: string,
  properties: Properties | undefined,
  children: ElementContent[]
): Element {
  return h(tagName, properties ?? {}, children)
}

function applyInjection(
  node: Node,
  parent: Parent | undefined,
  index: number | undefined,
  nodes: ElementContent[],
  mode: RehypeInjectionMode,
  wrapTagName: string,
  wrapProperties?: Properties
): void {
  if (!parent || typeof index !== 'number' || !Array.isArray(parent.children)) {
    if (mode === 'wrap') {
      Object.assign(node as Partial<Element>, wrapNodes(wrapTagName, wrapProperties, nodes))
      return
    }

    const replacement = nodes[0]
    if (replacement && typeof replacement === 'object') {
      Object.assign(node as Partial<Element>, replacement)
    }
    return
  }

  if (mode === 'replace') {
    parent.children.splice(index, 1, ...nodes)
    return
  }

  if (mode === 'append') {
    parent.children.splice(index + 1, 0, ...nodes)
    parent.children.splice(index, 1)
    return
  }

  parent.children.splice(index, 1, wrapNodes(wrapTagName, wrapProperties, nodes))
}

export function rehypeBadgeEmbed(options: RehypeBadgeEmbedOptions = {}) {
  const {
    renderBadges: renderCollection = renderBadgeCollection,
    injectionMode = 'replace',
    wrapTagName = 'div',
    wrapProperties,
  } = options

  return function attacher() {
    return function transform(tree: Root, file?: { message: (reason: string) => void }) {
      visit(tree, (node, index, parent) => {
        if (node.type !== 'element') {
          return
        }

        const badgeNode = node as BadgeDataElement

        if (!badgeNode.data || typeof badgeNode.data !== 'object') {
          return
        }

        const badges = badgeNode.data.badges
        if (!badges) {
          return
        }

        try {
          const result = Array.isArray(badges)
            ? renderCollection(badges)
            : renderCollection([badges])
          badgeNode.data = {
            ...badgeNode.data,
            badgeMarkdownResult: result,
          }

          const hastNodes = markdownResultToHast(result)
          applyInjection(
            node,
            parent ?? undefined,
            index ?? undefined,
            hastNodes,
            injectionMode,
            wrapTagName,
            wrapProperties
          )
        } catch (error) {
          if (isBadgeValidationError(error)) {
            error.issues.forEach(issue => {
              file?.message?.(`${issue.message} (path: ${issue.path.join(' > ')})`)
            })
            return
          }

          file?.message?.((error as Error).message)
        }
      })
    }
  }
}
