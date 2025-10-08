import type { z } from 'zod'
import type { badgeBaseThemeSchema } from './schema'

export type BadgeBaseTheme = z.infer<typeof badgeBaseThemeSchema>

type CompileTimeError<Message extends string> = {
  /**
   * @deprecated This property exists to surface a compile-time diagnostic.
   * {@link Message}
   */
  readonly __errorMessage__?: Message
} & never

type SharedBadgeFields = {
  alt: string
  href: string
  metadata?: Record<string, unknown>
}

type ThemedPictureShared = SharedBadgeFields & {
  includeThemedPicture?: true
  baseTheme?: BadgeBaseTheme
  /**
   * @deprecated Set `srcLight` / `srcDark` and rely on `baseTheme` for the fallback image.
   */
  src?: CompileTimeError<'When includeThemedPicture is true, omit `src` and use `baseTheme` with `srcLight` or `srcDark`.'>
}

type ThemedWithBothSources = ThemedPictureShared & {
  srcLight: string
  srcDark: string
}

type ThemedWithLightOnly = ThemedPictureShared & {
  srcLight: string
  /**
   * @deprecated Provide a `srcDark` only when you have a dark variant. When you rely solely on a light asset, set `baseTheme` to "light".
   */
  srcDark?: CompileTimeError<'Remove "srcDark" or supply both theme variants. When only a light asset exists, set baseTheme to "light".'>
  baseTheme: 'light'
}

type ThemedWithDarkOnly = ThemedPictureShared & {
  srcDark: string
  /**
   * @deprecated Provide a `srcLight` only when you have a light variant. When you rely solely on a dark asset, set `baseTheme` to "dark".
   */
  srcLight?: CompileTimeError<'Remove "srcLight" or supply both theme variants. When only a dark asset exists, set baseTheme to "dark".'>
  baseTheme: 'dark'
}

type MarkdownOnlyBadge = SharedBadgeFields & {
  includeThemedPicture: false
  src: string
  /**
   * @deprecated `srcLight` is only available when includeThemedPicture is true.
   */
  srcLight?: CompileTimeError<'Set `includeThemedPicture` to true before supplying `srcLight`.'>
  /**
   * @deprecated `srcDark` is only available when includeThemedPicture is true.
   */
  srcDark?: CompileTimeError<'Set `includeThemedPicture` to true before supplying `srcDark`.'>
  baseTheme?: BadgeBaseTheme
}

export type BadgeAssetInput =
  | ThemedWithBothSources
  | ThemedWithLightOnly
  | ThemedWithDarkOnly
  | MarkdownOnlyBadge
export type BadgeAsset = BadgeAssetInput
export type BadgeListInput = Array<BadgeAssetInput>
export type BadgeList = Array<BadgeAsset>

export type BadgeMarkdownMeta = {
  includeThemedPicture: boolean
  baseTheme: BadgeBaseTheme
  singleLineOutput: boolean
}

export type BadgeMarkdownBadge = {
  markdown: string
  badge: BadgeAsset
  meta: BadgeMarkdownMeta
}

export type BadgeMarkdownResult = {
  markdown: string
  badges: BadgeMarkdownBadge[]
  meta: BadgeMarkdownMeta
  highlightedMarkdown?: string
}

export type RenderOptions = BadgeMarkdownMeta & {
  indent?: string
}

export type BadgeValidationIssueCode =
  | 'badge-input/invalid-list'
  | 'badge-input/invalid-field'
  | 'badge-list/empty'
  | 'badge/invalid-structure'
  | 'badge-asset/missing-alt'
  | 'badge-asset/missing-href'
  | 'badge-asset/missing-src'
  | 'badge-asset/forbidden-themed-src'
  | 'badge-asset/forbidden-unthemed-sources'
  | 'badge-asset/missing-themed-source'
  | 'badge-asset/invalid-base-theme'

export type BadgeValidationIssue = {
  code: BadgeValidationIssueCode
  message: string
  path: Array<string | number>
  badgeIndex?: number
}
