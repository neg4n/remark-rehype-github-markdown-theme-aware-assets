import type { Html, Root } from 'mdast'
import type { Data, Node, Parent } from 'unist'
import { visit } from 'unist-util-visit'
import { renderAssetsDetailed } from './assets'
import type { AssetInput, AssetListInput, RenderedAssets } from './assets'
import { isAssetValidationError } from './errors'

export type RemarkInjectionMode = 'replace' | 'append' | 'wrap'

type RenderAssetsDetailedFn = (assets: AssetListInput) => RenderedAssets

export interface RemarkAssetEmbedOptions {
  renderAssets?: RenderAssetsDetailedFn
  injectionMode?: RemarkInjectionMode
  wrapTagName?: string
  wrapClassName?: string
}

type AssetNodeData = Data & {
  assets?: AssetListInput | AssetInput
  badges?: AssetListInput | AssetInput
  assetRenderResult?: RenderedAssets
  [key: string]: unknown
}

type AssetDataNode = Node & {
  data?: AssetNodeData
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
  const classAttribute = className ? ` class="${className}"` : ''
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

export function remarkAssetEmbed(options: RemarkAssetEmbedOptions = {}) {
  const {
    renderAssets: renderDetailed = renderAssetsDetailed,
    injectionMode = 'replace',
    wrapTagName = 'div',
    wrapClassName,
  } = options

  return function attacher() {
    return function transform(tree: Root, file?: { message: (reason: string) => void }) {
      visit(tree, (node, index, parent) => {
        const assetNode = node as AssetDataNode

        if (!assetNode.data || typeof assetNode.data !== 'object') {
          return
        }

        const payload = assetNode.data.assets ?? assetNode.data.badges
        if (!payload) {
          return
        }

        try {
          const assets: AssetListInput = Array.isArray(payload) ? payload : [payload]
          const result = renderDetailed(assets)
          assetNode.data = {
            ...assetNode.data,
            assetRenderResult: result,
          }

          const singleLineOutput = result.options.singleLineOutput ?? false
          const outputValue =
            injectionMode === 'wrap'
              ? wrapMarkdown(result.html, wrapTagName, wrapClassName, singleLineOutput)
              : result.html

          const outputNode = createHtmlNode(outputValue)
          applyInjection(node, parent ?? undefined, index ?? undefined, outputNode, injectionMode)
        } catch (error) {
          if (isAssetValidationError(error)) {
            for (const issue of error.issues) {
              const path = issue.path.join(' > ')
              file?.message?.(`${issue.message}${path ? ` (path: ${path})` : ''}`)
            }
            return
          }

          file?.message?.((error as Error).message)
        }
      })
    }
  }
}
