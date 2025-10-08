export type { BadgeValidationError } from './errors'
export { createBadgeValidationError, isBadgeValidationError } from './errors'
export { rehypeBadgeEmbed } from './plugins/rehype-badge-embed'
export { remarkBadgeEmbed } from './plugins/remark-badge-embed'

export type { BadgeRenderInput } from './render'
export {
  getFallbackSrc,
  normalizeBadges,
  renderBadge,
  renderBadgeAsset,
  renderBadgeCollection,
  renderBadgeDetailed,
  renderBadges,
} from './render'
export type {
  BadgeAsset,
  BadgeBaseTheme,
  BadgeList,
  BadgeListInput,
  BadgeMarkdownBadge,
  BadgeMarkdownMeta,
  BadgeMarkdownResult,
  BadgeValidationIssue,
  RenderOptions,
} from './types'
