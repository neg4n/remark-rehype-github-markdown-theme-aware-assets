import { z } from 'zod'

export const badgeBaseThemeSchema = z.union([z.literal('light'), z.literal('dark')])

const badgeAssetBaseSchema = z
  .object({
    alt: z.string().trim().min(1, 'Badge asset requires alt text'),
    href: z.string().trim().min(1, 'Badge asset requires an href'),
    src: z.string().trim().min(1).optional(),
    srcLight: z.string().trim().min(1).optional(),
    srcDark: z.string().trim().min(1).optional(),
    metadata: z.record(z.unknown()).optional(),
    includeThemedPicture: z.boolean().optional(),
    baseTheme: badgeBaseThemeSchema.optional(),
  })
  .strict()

export const badgeAssetSchema = badgeAssetBaseSchema.superRefine((badge, ctx) => {
  const includeThemed = badge.includeThemedPicture ?? true
  const hasSrc = typeof badge.src === 'string' && badge.src.trim().length > 0
  const hasSrcLight = typeof badge.srcLight === 'string' && badge.srcLight.trim().length > 0
  const hasSrcDark = typeof badge.srcDark === 'string' && badge.srcDark.trim().length > 0

  if (!includeThemed) {
    if (!hasSrc) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Badge requires a `src` when includeThemedPicture is false',
        path: ['src'],
      })
    }

    if (hasSrcLight) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: '`srcLight` is only supported when includeThemedPicture is true',
        path: ['srcLight'],
      })
    }

    if (hasSrcDark) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: '`srcDark` is only supported when includeThemedPicture is true',
        path: ['srcDark'],
      })
    }

    return
  }

  if (hasSrc) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        'Remove `src` when includeThemedPicture is true; provide theme-specific sources instead',
      path: ['src'],
    })
  }

  if (!hasSrcLight && !hasSrcDark) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Provide at least one themed source via `srcLight` or `srcDark`',
      path: ['srcLight'],
    })
    return
  }

  if (hasSrcLight && !hasSrcDark && badge.baseTheme !== 'light') {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Set `baseTheme` to "light" when only `srcLight` is provided',
      path: ['baseTheme'],
    })
  }

  if (hasSrcDark && !hasSrcLight && badge.baseTheme !== 'dark') {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Set `baseTheme` to "dark" when only `srcDark` is provided',
      path: ['baseTheme'],
    })
  }
})

export const badgeListSchema = z
  .array(badgeAssetSchema)
  .min(1, 'Badge rendering requires at least one badge')
