import type { Element, ElementContent, Parent, Root } from 'hast'
import { h } from 'hastscript'
import type { Properties } from 'hastscript'
import type { Data, Node } from 'unist'
import { visit } from 'unist-util-visit'
import { renderAssetsDetailed } from './assets'
import type { AssetInput, AssetListInput, RenderedAssets } from './assets'
import { isAssetValidationError } from './errors'

export type RehypeInjectionMode = 'replace' | 'append' | 'wrap'

type RenderAssetsDetailedFn = (assets: AssetListInput) => RenderedAssets

export interface RehypeAssetEmbedOptions {
  renderAssets?: RenderAssetsDetailedFn
  injectionMode?: RehypeInjectionMode
  wrapTagName?: string
  wrapProperties?: Properties
}

type AssetNodeData = Data & {
  assets?: AssetListInput | AssetInput
  badges?: AssetListInput | AssetInput
  assetRenderResult?: RenderedAssets
  [key: string]: unknown
}

type AssetDataElement = Element & {
  data?: AssetNodeData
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

    const [replacement] = nodes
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

export function rehypeAssetEmbed(options: RehypeAssetEmbedOptions = {}) {
  const {
    renderAssets: renderDetailed = renderAssetsDetailed,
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

        const assetNode = node as AssetDataElement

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

          const hastNodes = result.nodes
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
