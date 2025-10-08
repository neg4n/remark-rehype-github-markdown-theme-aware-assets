import type { BadgeValidationIssue, BadgeValidationIssueCode } from './types'

export type BadgeValidationError = Error & {
  readonly issues: BadgeValidationIssue[]
}

export function createBadgeValidationError(issues: BadgeValidationIssue[]): BadgeValidationError {
  const primaryMessage = issues[0]?.message ?? 'Invalid badge document'
  const message = issues.length > 1 ? `${primaryMessage} (${issues.length} issues)` : primaryMessage
  const error = new Error(message) as BadgeValidationError
  error.name = 'BadgeValidationError'
  Object.defineProperty(error, 'issues', {
    value: issues,
    enumerable: true,
    configurable: false,
    writable: false,
  })
  return error
}

export function isBadgeValidationError(error: unknown): error is BadgeValidationError {
  if (!error || typeof error !== 'object') {
    return false
  }

  const candidate = error as Partial<BadgeValidationError>
  return candidate.name === 'BadgeValidationError' && Array.isArray(candidate.issues)
}

export function createBadgeValidationIssue(
  issue: Omit<BadgeValidationIssue, 'code'> & { code: BadgeValidationIssueCode }
): BadgeValidationIssue {
  const result: BadgeValidationIssue = {
    code: issue.code,
    message: issue.message,
    path: issue.path,
  }

  if (typeof issue.badgeIndex !== 'undefined') {
    result.badgeIndex = issue.badgeIndex
  }

  return result
}
