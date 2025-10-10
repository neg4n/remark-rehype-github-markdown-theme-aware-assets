export type AssetValidationIssueCode =
  | 'asset-input/invalid-list'
  | 'asset-input/invalid-field'
  | 'asset-list/empty'
  | 'asset/invalid-structure'
  | 'asset/missing-alt'
  | 'asset/missing-href'
  | 'asset/missing-src'
  | 'asset/forbidden-themed-src'
  | 'asset/forbidden-unthemed-sources'
  | 'asset/missing-themed-source'
  | 'asset/invalid-base-theme'

export type AssetValidationIssue = {
  code: AssetValidationIssueCode
  message: string
  path: Array<string | number>
  assetIndex?: number
}

export class AssetValidationError extends Error {
  readonly issues: AssetValidationIssue[]

  constructor(issues: AssetValidationIssue[]) {
    const primaryMessage = issues[0]?.message ?? 'Invalid asset configuration'
    const message =
      issues.length > 1 ? `${primaryMessage} (${issues.length} issues)` : primaryMessage
    super(message)
    this.name = 'AssetValidationError'
    this.issues = issues
  }
}

export function createAssetValidationError(issues: AssetValidationIssue[]): AssetValidationError {
  return new AssetValidationError(issues)
}

export function isAssetValidationError(error: unknown): error is AssetValidationError {
  return error instanceof AssetValidationError
}

export function createAssetValidationIssue(
  issue: Omit<AssetValidationIssue, 'code'> & { code: AssetValidationIssueCode }
): AssetValidationIssue {
  const result: AssetValidationIssue = {
    code: issue.code,
    message: issue.message,
    path: issue.path,
  }

  if (typeof issue.assetIndex !== 'undefined') {
    result.assetIndex = issue.assetIndex
  }

  return result
}
