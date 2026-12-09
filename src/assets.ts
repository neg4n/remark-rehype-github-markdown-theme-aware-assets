import type { Element, ElementContent, Properties, Text } from 'hast'
import { h } from 'hastscript'
import { z } from 'zod'
import { createAssetValidationError, createAssetValidationIssue } from './errors'
import type { AssetValidationIssue } from './errors'

const assetBaseThemeSchema = z.union([z.literal('light'), z.literal('dark')])

const assetSchema = z
  .strictObject({
    alt: z.string().trim().min(1, 'Asset requires alt text'),
    href: z.string().trim().min(1, 'Asset requires an href'),
    src: z.string().trim().min(1).optional(),
    srcLight: z.string().trim().min(1).optional(),
    srcDark: z.string().trim().min(1).optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
    includeThemedPicture: z.boolean().optional(),
    baseTheme: assetBaseThemeSchema.optional(),
  })
  .superRefine((asset, ctx) => {
    const includeThemed = asset.includeThemedPicture ?? true
    const hasSrc = typeof asset.src === 'string' && asset.src.trim().length > 0
    const hasSrcLight = typeof asset.srcLight === 'string' && asset.srcLight.trim().length > 0
    const hasSrcDark = typeof asset.srcDark === 'string' && asset.srcDark.trim().length > 0

    if (!includeThemed) {
      if (!hasSrc) {
        ctx.addIssue({
          code: 'custom',
          message: 'Asset requires a `src` when includeThemedPicture is false',
          path: ['src'],
        })
      }

      if (hasSrcLight) {
        ctx.addIssue({
          code: 'custom',
          message: '`srcLight` is only supported when includeThemedPicture is true',
          path: ['srcLight'],
        })
      }

      if (hasSrcDark) {
        ctx.addIssue({
          code: 'custom',
          message: '`srcDark` is only supported when includeThemedPicture is true',
          path: ['srcDark'],
        })
      }

      return
    }

    if (hasSrc) {
      ctx.addIssue({
        code: 'custom',
        message:
          'Remove `src` when includeThemedPicture is true; provide theme-specific sources instead',
        path: ['src'],
      })
    }

    if (!hasSrcLight && !hasSrcDark) {
      ctx.addIssue({
        code: 'custom',
        message: 'Provide at least one themed source via `srcLight` or `srcDark`',
        path: ['srcLight'],
      })
      return
    }

    if (hasSrcLight && !hasSrcDark && asset.baseTheme !== 'light') {
      ctx.addIssue({
        code: 'custom',
        message: 'Set `baseTheme` to "light" when only `srcLight` is provided',
        path: ['baseTheme'],
      })
    }

    if (hasSrcDark && !hasSrcLight && asset.baseTheme !== 'dark') {
      ctx.addIssue({
        code: 'custom',
        message: 'Set `baseTheme` to "dark" when only `srcDark` is provided',
        path: ['baseTheme'],
      })
    }
  })

const assetListSchema = z.array(assetSchema).min(1, 'Asset rendering requires at least one asset')

export type AssetBaseTheme = z.infer<typeof assetBaseThemeSchema>
export type AssetInput = z.input<typeof assetSchema>
export type Asset = z.output<typeof assetSchema>
export type AssetListInput = readonly AssetInput[]
export type AssetList = Asset[]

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

function getAsset(input: AssetListInput, assetIndex: number): AssetInput | undefined {
  if (!Array.isArray(input)) {
    return undefined
  }

  return input[assetIndex]
}

function getAssetLabel(asset: AssetInput | undefined, assetIndex: number): string {
  if (!asset || typeof asset.alt !== 'string') {
    return `#${assetIndex}`
  }

  const trimmed = asset.alt.trim()
  return trimmed.length > 0 ? trimmed : `#${assetIndex}`
}

function mapZodIssue(issue: z.core.$ZodIssue, input: AssetListInput): AssetValidationIssue {
  const path = [...issue.path] as (string | number)[]

  if (path.length === 0) {
    if (issue.code === 'too_small') {
      return createAssetValidationIssue({
        code: 'asset-list/empty',
        message: 'Asset configuration requires at least one asset',
        path,
      })
    }

    return createAssetValidationIssue({
      code: 'asset-input/invalid-list',
      message: issue.message,
      path,
    })
  }

  const [first, field] = path
  const assetIndex = typeof first === 'number' ? first : -1

  if (assetIndex < 0) {
    return createAssetValidationIssue({
      code: 'asset-input/invalid-field',
      message: issue.message,
      path,
    })
  }

  if (path.length === 1 && issue.code === 'invalid_type') {
    return createAssetValidationIssue({
      code: 'asset/invalid-structure',
      message: `Asset at index ${assetIndex} is not a valid object`,
      path,
      assetIndex,
    })
  }

  const asset = getAsset(input, assetIndex)
  const assetLabel = getAssetLabel(asset, assetIndex)

  if (field === 'alt') {
    return createAssetValidationIssue({
      code: 'asset/missing-alt',
      message: `Asset "${assetLabel}" is missing alt text`,
      path,
      assetIndex,
    })
  }

  if (field === 'href') {
    return createAssetValidationIssue({
      code: 'asset/missing-href',
      message: `Asset "${assetLabel}" is missing href`,
      path,
      assetIndex,
    })
  }

  if (field === 'src') {
    if (issue.message.includes('Remove `src`')) {
      return createAssetValidationIssue({
        code: 'asset/forbidden-themed-src',
        message: `Asset "${assetLabel}" cannot include "src" when includeThemedPicture is true. Provide theme-specific sources ("srcLight" / "srcDark") and rely on "baseTheme" for the fallback image.`,
        path,
        assetIndex,
      })
    }

    return createAssetValidationIssue({
      code: 'asset/missing-src',
      message: `Asset "${assetLabel}" is missing src`,
      path,
      assetIndex,
    })
  }

  if (field === 'srcLight' || field === 'srcDark') {
    if (issue.message.includes('only supported when includeThemedPicture is true')) {
      return createAssetValidationIssue({
        code: 'asset/forbidden-unthemed-sources',
        message: `Asset "${assetLabel}" cannot use theme-specific sources when includeThemedPicture is false. Remove "srcLight" / "srcDark" or enable themed rendering.`,
        path,
        assetIndex,
      })
    }

    if (issue.message.includes('Provide at least one themed source')) {
      return createAssetValidationIssue({
        code: 'asset/missing-themed-source',
        message: `Asset "${assetLabel}" must include at least one themed source via "srcLight" or "srcDark".`,
        path,
        assetIndex,
      })
    }
  }

  if (field === 'baseTheme' && issue.message.includes('Set `baseTheme`')) {
    return createAssetValidationIssue({
      code: 'asset/invalid-base-theme',
      message: `Asset "${assetLabel}" must set baseTheme to match the available themed source.`,
      path,
      assetIndex,
    })
  }

  return createAssetValidationIssue({
    code: 'asset-input/invalid-field',
    message: issue.message,
    path,
    assetIndex,
  })
}

function mapZodIssues(issues: z.core.$ZodIssue[], input: AssetListInput): AssetValidationIssue[] {
  return issues.map(issue => mapZodIssue(issue, input))
}

export function normalizeAssets(input: AssetListInput): Asset[] {
  const parsed = assetListSchema.safeParse(input)

  if (!parsed.success) {
    const issues = mapZodIssues(parsed.error.issues, input)
    throw createAssetValidationError(issues)
  }

  return parsed.data as Asset[]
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

  pictureChildren.push(
    h('img', {
      alt: asset.alt,
      src: fallbackSrc,
    })
  )

  return h('a', { href: asset.href }, [h('picture', pictureChildren)])
}

function createImageAssetElement(asset: Asset, options: AssetRenderOptions): AssetElement {
  const src =
    typeof asset.src === 'string' && asset.src.trim().length > 0
      ? asset.src
      : getFallbackSrc(asset, options.baseTheme)

  return h('a', { href: asset.href }, [
    h('img', {
      alt: asset.alt,
      src,
    }),
  ])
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
