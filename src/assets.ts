import type { Element, ElementContent, Properties, Text } from 'hast'
import { h } from 'hastscript'
import { createAssetValidationError } from './errors'
import { validateAssetList } from './validation'
import type { Asset, AssetBaseTheme, AssetInput, AssetListInput } from './validation'

export type {
  Asset,
  AssetBaseTheme,
  AssetImageAlign,
  AssetInput,
  AssetList,
  AssetListInput,
} from './validation'

export interface AssetRenderOptions {
  includeThemedPicture: boolean
  baseTheme: AssetBaseTheme
  singleLineOutput: boolean
  indent?: string
}

export type AssetRenderInput = AssetInput

export type AssetElement = Element

export interface RenderedAsset {
  asset: Asset
  options: AssetRenderOptions
  node: AssetElement
  html: string
}

export interface RenderedAssets {
  assets: RenderedAsset[]
  nodes: ElementContent[]
  html: string
  options: AssetRenderOptions
}

const DEFAULT_INCLUDE_THEMED_PICTURE = true
const DEFAULT_BASE_THEME: AssetBaseTheme = 'dark'
const DEFAULT_SINGLE_LINE = false

const VOID_ELEMENTS = new Set(['img', 'source'])

export function normalizeAssets(input: AssetListInput): Asset[] {
  const result = validateAssetList(input)
  if (!result.valid) {
    throw createAssetValidationError(result.issues)
  }
  return result.assets
}

export function getFallbackSrc(asset: Asset, baseTheme: AssetRenderOptions['baseTheme']): string {
  const trimmedSrc = typeof asset.src === 'string' ? asset.src.trim() : undefined
  const trimmedLight = typeof asset.srcLight === 'string' ? asset.srcLight.trim() : undefined
  const trimmedDark = typeof asset.srcDark === 'string' ? asset.srcDark.trim() : undefined

  if (baseTheme === 'light') {
    return trimmedLight || trimmedDark || trimmedSrc || ''
  }

  return trimmedDark || trimmedLight || trimmedSrc || ''
}

function resolveRenderDefaults(overrides: Partial<AssetRenderOptions>): AssetRenderOptions {
  const singleLineOutput = overrides.singleLineOutput ?? DEFAULT_SINGLE_LINE
  const includeThemedPicture = overrides.includeThemedPicture ?? DEFAULT_INCLUDE_THEMED_PICTURE
  const baseTheme = overrides.baseTheme ?? DEFAULT_BASE_THEME
  const options: AssetRenderOptions = {
    includeThemedPicture,
    baseTheme,
    singleLineOutput,
  }

  if (!singleLineOutput) {
    options.indent = overrides.indent ?? ''
  } else if (typeof overrides.indent === 'string') {
    options.indent = overrides.indent
  }

  return options
}

function resolveAssetOptions(asset: Asset, defaults: AssetRenderOptions): AssetRenderOptions {
  const includeThemedPicture =
    typeof asset.includeThemedPicture === 'boolean'
      ? asset.includeThemedPicture
      : defaults.includeThemedPicture
  const baseTheme = typeof asset.baseTheme === 'string' ? asset.baseTheme : defaults.baseTheme

  const options: AssetRenderOptions = {
    includeThemedPicture,
    baseTheme,
    singleLineOutput: defaults.singleLineOutput,
  }

  if (typeof defaults.indent === 'string') {
    options.indent = defaults.indent
  }

  return options
}

// GitHub keeps align, width and height on an <img>, also inside a <picture>.
// Only the fields the asset sets become attributes.
function createImageElement(asset: Asset, src: string): Element {
  const properties: Properties = {}
  if (asset.align !== undefined) {
    properties.align = asset.align
  }
  if (asset.width !== undefined) {
    properties.width = asset.width
  }
  if (asset.height !== undefined) {
    properties.height = asset.height
  }
  properties.alt = asset.alt
  properties.src = src
  return h('img', properties)
}

function createPictureAssetElement(asset: Asset, options: AssetRenderOptions): AssetElement {
  const fallbackSrc = getFallbackSrc(asset, options.baseTheme)
  const pictureChildren: ElementContent[] = []

  if (asset.srcLight) {
    pictureChildren.push(
      h('source', {
        media: '(prefers-color-scheme: light)',
        srcset: asset.srcLight,
      })
    )
  }

  if (asset.srcDark) {
    pictureChildren.push(
      h('source', {
        media: '(prefers-color-scheme: dark)',
        srcset: asset.srcDark,
      })
    )
  }

  pictureChildren.push(createImageElement(asset, fallbackSrc))

  return h('a', { href: asset.href }, [h('picture', pictureChildren)])
}

function createImageAssetElement(asset: Asset, options: AssetRenderOptions): AssetElement {
  const src =
    typeof asset.src === 'string' && asset.src.trim().length > 0
      ? asset.src
      : getFallbackSrc(asset, options.baseTheme)

  return h('a', { href: asset.href }, [createImageElement(asset, src)])
}

function createAssetElement(asset: Asset, options: AssetRenderOptions): AssetElement {
  if (options.includeThemedPicture) {
    return createPictureAssetElement(asset, options)
  }
  return createImageAssetElement(asset, options)
}

function normalizeAttributeName(name: string): string {
  if (name === 'className') {
    return 'class'
  }

  if (name === 'srcSet') {
    return 'srcset'
  }

  return name
}

function indentForDepth(baseIndent: string, depth: number): string {
  if (depth === 0) {
    return baseIndent
  }

  return `${baseIndent}${'  '.repeat(depth)}`
}

function stringifyProperties(properties: Properties | undefined): string {
  if (!properties) {
    return ''
  }

  const entries = Object.entries(properties).flatMap(([key, value]) => {
    if (value === null || value === undefined) {
      return []
    }

    const attribute = normalizeAttributeName(key)

    if (Array.isArray(value)) {
      const filtered = value.filter(Boolean)
      if (filtered.length === 0) {
        return []
      }
      return [[attribute, filtered.join(' ')]]
    }

    if (typeof value === 'boolean') {
      return value ? [[attribute, '']] : []
    }

    return [[attribute, String(value)]]
  })

  return entries
    .map(([name, value]) => {
      if (value === '') {
        return name
      }
      return `${name}="${value}"`
    })
    .join(' ')
}

function stringifyElementSingleLine(element: Element): string {
  const { tagName } = element
  const props = stringifyProperties(element.properties)
  const openTag = props ? `<${tagName} ${props}>` : `<${tagName}>`

  if (VOID_ELEMENTS.has(tagName)) {
    return props ? `<${tagName} ${props} />` : `<${tagName} />`
  }

  const children = element.children
    .map(child => {
      if (child.type === 'text') {
        return child.value ?? ''
      }
      return stringifyElementSingleLine(child as Element)
    })
    .join('')

  return `${openTag}${children}</${tagName}>`
}

function stringifyElementMultiline(element: Element, baseIndent: string, depth: number): string {
  const indent = indentForDepth(baseIndent, depth)
  const { tagName } = element
  const props = stringifyProperties(element.properties)

  if (VOID_ELEMENTS.has(tagName)) {
    const tag = props ? `<${tagName} ${props} />` : `<${tagName} />`
    return `${indent}${tag}`
  }

  if (element.children.length === 0) {
    const tag = props ? `<${tagName} ${props}></${tagName}>` : `<${tagName}></${tagName}>`
    return `${indent}${tag}`
  }

  const openTag = props ? `<${tagName} ${props}>` : `<${tagName}>`
  const closeTag = `</${tagName}>`
  const childIndentDepth = depth + 1
  const children = element.children
    .map(child => {
      if (child.type === 'text') {
        const value = child.value ?? ''
        const childIndent = indentForDepth(baseIndent, childIndentDepth)
        return `${childIndent}${value}`
      }
      return stringifyElementMultiline(child as Element, baseIndent, childIndentDepth)
    })
    .join('\n')

  return `${indent}${openTag}\n${children}\n${indent}${closeTag}`
}

function stringifyAssetElement(element: AssetElement, options: AssetRenderOptions): string {
  if (options.singleLineOutput) {
    return stringifyElementSingleLine(element)
  }

  const baseIndent = options.indent ?? ''
  return stringifyElementMultiline(element, baseIndent, 0)
}

function createSeparatorNode(value: string): Text {
  return { type: 'text', value }
}

export function renderAssetsDetailed(
  assets: AssetListInput,
  overrides: Partial<AssetRenderOptions> = {}
): RenderedAssets {
  const normalized = normalizeAssets(assets)
  const defaults = resolveRenderDefaults(overrides)

  const renderedAssets = normalized.map(asset => {
    const options = resolveAssetOptions(asset, defaults)
    const node = createAssetElement(asset, options)
    const html = stringifyAssetElement(node, options)
    return { asset, options, node, html }
  })

  const joiner = defaults.singleLineOutput ? ' ' : '\n'
  const html = renderedAssets.map(entry => entry.html).join(joiner)

  const nodes: ElementContent[] = []
  for (const [index, entry] of renderedAssets.entries()) {
    if (index > 0) {
      nodes.push(createSeparatorNode(joiner))
    }
    nodes.push(entry.node)
  }

  return {
    assets: renderedAssets,
    nodes,
    html,
    options: defaults,
  }
}

export function renderAssetDetailed(
  input: AssetRenderInput,
  overrides: Partial<AssetRenderOptions> = {}
): RenderedAsset {
  const [result] = renderAssetsDetailed([input], overrides).assets
  if (!result) {
    throw new Error('Rendering one asset produced no result')
  }
  return result
}

export function renderAsset(
  input: AssetRenderInput,
  overrides: Partial<AssetRenderOptions> = {}
): string {
  return renderAssetDetailed(input, overrides).html
}

export function renderAssets(
  assets: AssetListInput,
  overrides: Partial<AssetRenderOptions> = {}
): string {
  return renderAssetsDetailed(assets, overrides).html
}

export function buildAssetNodes(
  assets: AssetListInput,
  overrides: Partial<AssetRenderOptions> = {}
): ElementContent[] {
  return renderAssetsDetailed(assets, overrides).nodes
}
