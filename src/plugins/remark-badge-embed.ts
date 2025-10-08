import type { Html, Root } from 'mdast'
import type { Data, Node, Parent } from 'unist'
import { visit } from 'unist-util-visit'
import { isBadgeValidationError } from '../errors'
import type { BadgeRenderInput } from '../render'
import { renderBadgeCollection } from '../render'
import type { BadgeListInput, BadgeMarkdownResult } from '../types'
import { escapeHtmlAttribute } from '../utils/escape'

export type RemarkInjectionMode = 'replace' | 'append' | 'wrap'

type RenderBadgeCollectionFn = (
  ...args: Parameters<typeof renderBadgeCollection>
) => BadgeMarkdownResult

export type RemarkBadgeEmbedOptions = {
  renderBadges?: RenderBadgeCollectionFn
  injectionMode?: RemarkInjectionMode
  wrapTagName?: string
  wrapClassName?: string
}

type BadgeNodeData = Data & {
  badges?: BadgeListInput | BadgeRenderInput[]
  badgeMarkdownResult?: BadgeMarkdownResult
  [key: string]: unknown
}

type BadgeDataNode = Node & {
  data?: BadgeNodeData
}

function createHtmlNode(value: string): Html {
  return { type: 'html', value }
}

function wrapMarkdown(
  markdown: string,
  tagName: string,
  className: string | undefined,
  singleLine: boolean
): string {
  const classAttribute = className ? ` class="${escapeHtmlAttribute(className)}"` : ''
  if (singleLine) {
    return `<${tagName}${classAttribute}>${markdown}</${tagName}>`
  }

  return `<${tagName}${classAttribute}>\n${markdown}\n</${tagName}>`
}

function applyInjection(
  node: Node,
  parent: Parent | undefined,
  index: number | undefined,
  outputNode: Html,
  mode: RemarkInjectionMode
): void {
  if (!parent || typeof index !== 'number' || !Array.isArray(parent.children)) {
    Object.assign(node as Partial<Html>, outputNode)
    return
  }

  if (mode === 'replace') {
    parent.children.splice(index, 1, outputNode)
    return
  }

  if (mode === 'append') {
    parent.children.splice(index + 1, 0, outputNode)
    parent.children.splice(index, 1)
    return
  }

  parent.children.splice(index, 1, outputNode)
}

export function remarkBadgeEmbed(options: RemarkBadgeEmbedOptions = {}) {
  const {
    renderBadges: renderCollection = renderBadgeCollection,
    injectionMode = 'replace',
    wrapTagName = 'div',
    wrapClassName,
  } = options

  return function attacher() {
    return function transform(tree: Root, file?: { message: (reason: string) => void }) {
      visit(tree, (node, index, parent) => {
        const badgeNode = node as BadgeDataNode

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

          const singleLineOutput = result.meta.singleLineOutput ?? false
          const outputValue =
            injectionMode === 'wrap'
              ? wrapMarkdown(result.markdown, wrapTagName, wrapClassName, singleLineOutput)
              : result.markdown

          const outputNode = createHtmlNode(outputValue)
          applyInjection(node, parent ?? undefined, index ?? undefined, outputNode, injectionMode)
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
