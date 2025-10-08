import type { ZodIssue } from 'zod'
import { createBadgeValidationError, createBadgeValidationIssue } from './errors'
import { badgeListSchema } from './schema'
import type {
  BadgeAsset,
  BadgeAssetInput,
  BadgeListInput,
  BadgeMarkdownBadge,
  BadgeMarkdownMeta,
  BadgeMarkdownResult,
  BadgeValidationIssue,
  RenderOptions,
} from './types'
import { escapeHtmlAttribute, escapeMarkdownText } from './utils/escape'

const DEFAULT_INCLUDE_THEMED_PICTURE = true
const DEFAULT_BASE_THEME: BadgeMarkdownMeta['baseTheme'] = 'dark'
const DEFAULT_SINGLE_LINE = false

export type BadgeRenderInput = BadgeAssetInput | [BadgeAssetInput, Partial<RenderOptions>]

export function normalizeBadges(input: BadgeListInput): BadgeAsset[] {
  const parsed = badgeListSchema.safeParse(input)

  if (!parsed.success) {
    const issues = mapZodIssues(parsed.error.issues, input)
    throw createBadgeValidationError(issues)
  }

  return parsed.data as BadgeAsset[]
}

export function getFallbackSrc(
  asset: BadgeAsset,
  baseTheme: BadgeMarkdownMeta['baseTheme']
): string {
  const trimmedSrc = typeof asset.src === 'string' ? asset.src.trim() : undefined
  const trimmedLight = typeof asset.srcLight === 'string' ? asset.srcLight.trim() : undefined
  const trimmedDark = typeof asset.srcDark === 'string' ? asset.srcDark.trim() : undefined

  if (baseTheme === 'light') {
    return trimmedLight || trimmedDark || trimmedSrc || ''
  }

  return trimmedDark || trimmedLight || trimmedSrc || ''
}

function renderPictureBadge(asset: BadgeAsset, options: RenderOptions): string {
  const indent = options.indent ?? ''
  const innerIndent = options.singleLineOutput ? '' : `${indent}  `
  const childIndent = options.singleLineOutput ? '' : `${innerIndent}  `
  const fallbackSrc = getFallbackSrc(asset, options.baseTheme)

  const anchorOpen = `<a href="${escapeHtmlAttribute(asset.href)}">`
  const anchorClose = '</a>'

  const lightSource = asset.srcLight
    ? `${childIndent}<source media="(prefers-color-scheme: light)" srcset="${escapeHtmlAttribute(asset.srcLight)}" />`
    : ''
  const darkSource = asset.srcDark
    ? `${childIndent}<source media="(prefers-color-scheme: dark)" srcset="${escapeHtmlAttribute(asset.srcDark)}" />`
    : ''

  const img = `${childIndent}<img alt="${escapeHtmlAttribute(asset.alt)}" src="${escapeHtmlAttribute(fallbackSrc)}" />`

  if (options.singleLineOutput) {
    const sources = [lightSource, darkSource].filter(Boolean).join('')
    return `${anchorOpen}<picture>${sources}${img}</picture>${anchorClose}`
  }

  const sources = [lightSource, darkSource].filter(Boolean)
  const srcBlock = sources.filter(Boolean).join('\n')
  const pictureChildren = [srcBlock, img].filter(Boolean).join('\n')

  return [
    `${indent}${anchorOpen}`,
    `${innerIndent}<picture>`,
    pictureChildren,
    `${innerIndent}</picture>`,
    `${indent}${anchorClose}`,
  ]
    .filter(Boolean)
    .join('\n')
}

function renderMarkdownBadge(asset: BadgeAsset, options: RenderOptions): string {
  const alt = escapeMarkdownText(asset.alt)
  const resolvedSrc =
    typeof asset.src === 'string' && asset.src.trim().length > 0
      ? asset.src
      : getFallbackSrc(asset, options.baseTheme)
  const src = escapeMarkdownText(resolvedSrc)
  const href = escapeMarkdownText(asset.href)

  return `[![${alt}](${src})](${href})`
}

function renderBadgeMarkup(asset: BadgeAsset, options: RenderOptions): string {
  if (options.includeThemedPicture) {
    return renderPictureBadge(asset, options)
  }

  return renderMarkdownBadge(asset, options)
}

function resolveRenderDefaults(overrides: Partial<RenderOptions>): RenderOptions {
  const singleLineOutput = overrides.singleLineOutput ?? DEFAULT_SINGLE_LINE
  const includeThemedPicture = overrides.includeThemedPicture ?? DEFAULT_INCLUDE_THEMED_PICTURE
  const baseTheme = overrides.baseTheme ?? DEFAULT_BASE_THEME
  const options: RenderOptions = {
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

function resolveBadgeOptions(
  badge: BadgeAsset,
  defaults: RenderOptions,
  overrides: Partial<RenderOptions>
): RenderOptions {
  const includeThemedPicture =
    overrides.includeThemedPicture ?? badge.includeThemedPicture ?? defaults.includeThemedPicture
  const baseTheme = overrides.baseTheme ?? badge.baseTheme ?? defaults.baseTheme

  const options: RenderOptions = {
    includeThemedPicture,
    baseTheme,
    singleLineOutput: defaults.singleLineOutput,
  }

  const indent = overrides.indent ?? defaults.indent
  if (typeof indent === 'string') {
    options.indent = indent
  }

  return options
}

function hasRenderOverrides(overrides: Partial<RenderOptions>): boolean {
  if (!overrides) {
    return false
  }

  return (['includeThemedPicture', 'baseTheme', 'singleLineOutput', 'indent'] as const).some(
    key => typeof overrides[key] !== 'undefined'
  )
}

function isRenderOptionsCandidate(value: unknown): value is Partial<RenderOptions> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }

  if ('alt' in value || 'href' in value || 'src' in value) {
    return false
  }

  return (
    'includeThemedPicture' in value ||
    'baseTheme' in value ||
    'singleLineOutput' in value ||
    'indent' in value
  )
}

type ParsedBadgeArgument = {
  asset: BadgeAssetInput
  overrides: Partial<RenderOptions>
}

function toParsedBadgeArgument(value: unknown): ParsedBadgeArgument {
  if (Array.isArray(value)) {
    const [assetCandidate, overridesCandidate] = value as [unknown, unknown]
    return {
      asset: (assetCandidate ?? {}) as BadgeAssetInput,
      overrides: isRenderOptionsCandidate(overridesCandidate) ? overridesCandidate : {},
    }
  }

  return {
    asset: (value ?? {}) as BadgeAssetInput,
    overrides: {},
  }
}

function splitBadgeArguments(args: unknown[]): {
  badgeArgs: ParsedBadgeArgument[]
  overrides: Partial<RenderOptions>
} {
  if (args.length === 0) {
    return { badgeArgs: [], overrides: {} }
  }

  const remaining = [...args]
  const collected: unknown[] = []
  let overrides: Partial<RenderOptions> = {}

  if (Array.isArray(remaining[0])) {
    const firstArray = remaining.shift() as unknown[]
    collected.push(...firstArray)
  }

  while (remaining.length > 0) {
    const next = remaining.shift()
    if (remaining.length === 0 && isRenderOptionsCandidate(next)) {
      overrides = next as Partial<RenderOptions>
      break
    }
    collected.push(next)
  }

  const badgeArgs = collected.map(value => toParsedBadgeArgument(value))
  return { badgeArgs, overrides }
}

export function renderBadgeCollection(...args: unknown[]): BadgeMarkdownResult {
  const { badgeArgs, overrides } = splitBadgeArguments(args)

  if (badgeArgs.length === 0) {
    const parsed = badgeListSchema.safeParse([])
    if (!parsed.success) {
      const issues = mapZodIssues(parsed.error.issues, [])
      throw createBadgeValidationError(issues)
    }
  }

  const rawBadges = badgeArgs.map(item => item.asset) as BadgeListInput
  const badges = normalizeBadges(rawBadges)
  const defaults = resolveRenderDefaults(overrides)

  const renderedBadges: BadgeMarkdownBadge[] = badges.map((badge, index) => {
    const config = badgeArgs[index] ?? { asset: badge, overrides: {} }
    const options = resolveBadgeOptions(badge, defaults, config.overrides)
    const markdown = renderBadgeMarkup(badge, options)

    return {
      markdown,
      badge,
      meta: {
        includeThemedPicture: options.includeThemedPicture,
        baseTheme: options.baseTheme,
        singleLineOutput: options.singleLineOutput,
      },
    }
  })

  const joiner = defaults.singleLineOutput ? ' ' : '\n'
  const markdown = renderedBadges.map(entry => entry.markdown).join(joiner)
  const includeThemedPicture = renderedBadges.every(entry => entry.meta.includeThemedPicture)
  const baseTheme =
    renderedBadges.find(entry => entry.meta.baseTheme)?.meta.baseTheme ?? defaults.baseTheme

  return {
    markdown,
    badges: renderedBadges,
    meta: {
      includeThemedPicture,
      baseTheme,
      singleLineOutput: defaults.singleLineOutput,
    },
  }
}

export function renderBadges(...args: unknown[]): string {
  return renderBadgeCollection(...args).markdown
}

export function renderBadge(
  input: BadgeRenderInput,
  overrides: Partial<RenderOptions> = {}
): string {
  const result = hasRenderOverrides(overrides)
    ? renderBadgeCollection([input], overrides)
    : renderBadgeCollection([input])
  return result.markdown
}

export function renderBadgeDetailed(
  input: BadgeRenderInput,
  overrides: Partial<RenderOptions> = {}
): BadgeMarkdownBadge {
  const result = hasRenderOverrides(overrides)
    ? renderBadgeCollection([input], overrides)
    : renderBadgeCollection([input])
  return result.badges[0]!
}

export const renderBadgeAsset = renderBadge

function mapZodIssues(issues: ZodIssue[], input: BadgeListInput): BadgeValidationIssue[] {
  return issues.map(issue => mapZodIssue(issue, input))
}

function mapZodIssue(issue: ZodIssue, input: BadgeListInput): BadgeValidationIssue {
  const path = [...issue.path] as Array<string | number>

  if (path.length === 0) {
    if (issue.code === 'too_small') {
      return createBadgeValidationIssue({
        code: 'badge-list/empty',
        message: 'Badge configuration requires at least one badge',
        path,
      })
    }

    return createBadgeValidationIssue({
      code: 'badge-input/invalid-list',
      message: issue.message,
      path,
    })
  }

  const badgeIndex = typeof path[0] === 'number' ? (path[0] as number) : -1

  if (badgeIndex < 0) {
    return createBadgeValidationIssue({
      code: 'badge-input/invalid-field',
      message: issue.message,
      path,
    })
  }

  if (path.length === 1 && issue.code === 'invalid_type') {
    return createBadgeValidationIssue({
      code: 'badge/invalid-structure',
      message: `Badge at index ${badgeIndex} is not a valid object`,
      path,
      badgeIndex,
    })
  }

  const badge = getBadge(input, badgeIndex)
  const badgeLabel = getBadgeLabel(badge, badgeIndex)
  const field = path[1]

  if (field === 'alt') {
    return createBadgeValidationIssue({
      code: 'badge-asset/missing-alt',
      message: `Badge "${badgeLabel}" is missing alt text`,
      path,
      badgeIndex,
    })
  }

  if (field === 'href') {
    return createBadgeValidationIssue({
      code: 'badge-asset/missing-href',
      message: `Badge "${badgeLabel}" is missing href`,
      path,
      badgeIndex,
    })
  }

  if (field === 'src') {
    if (issue.message.includes('Remove `src`')) {
      return createBadgeValidationIssue({
        code: 'badge-asset/forbidden-themed-src',
        message: `Badge "${badgeLabel}" cannot include "src" when includeThemedPicture is true. Provide theme-specific sources ("srcLight" / "srcDark") and rely on "baseTheme" for the fallback image.`,
        path,
        badgeIndex,
      })
    }

    return createBadgeValidationIssue({
      code: 'badge-asset/missing-src',
      message: `Badge "${badgeLabel}" is missing src`,
      path,
      badgeIndex,
    })
  }

  if (field === 'srcLight' || field === 'srcDark') {
    if (issue.message.includes('only supported when includeThemedPicture is true')) {
      return createBadgeValidationIssue({
        code: 'badge-asset/forbidden-unthemed-sources',
        message: `Badge "${badgeLabel}" cannot use theme-specific sources when includeThemedPicture is false. Remove "srcLight" / "srcDark" or enable themed rendering.`,
        path,
        badgeIndex,
      })
    }

    if (issue.message.includes('Provide at least one themed source')) {
      return createBadgeValidationIssue({
        code: 'badge-asset/missing-themed-source',
        message: `Badge "${badgeLabel}" must include at least one themed source via \"srcLight\" or \"srcDark\".`,
        path,
        badgeIndex,
      })
    }
  }

  if (field === 'baseTheme' && issue.message.includes('Set `baseTheme`')) {
    return createBadgeValidationIssue({
      code: 'badge-asset/invalid-base-theme',
      message: `Badge "${badgeLabel}" must set baseTheme to match the available themed source.`,
      path,
      badgeIndex,
    })
  }

  return createBadgeValidationIssue({
    code: 'badge-input/invalid-field',
    message: issue.message,
    path,
    badgeIndex,
  })
}

function getBadge(input: BadgeListInput, badgeIndex: number): BadgeAssetInput | undefined {
  if (!Array.isArray(input)) {
    return undefined
  }

  return input[badgeIndex]
}

function getBadgeLabel(badge: BadgeAssetInput | undefined, badgeIndex: number): string {
  if (!badge || typeof badge.alt !== 'string') {
    return `#${badgeIndex}`
  }

  const trimmed = badge.alt.trim()
  return trimmed.length > 0 ? trimmed : `#${badgeIndex}`
}
