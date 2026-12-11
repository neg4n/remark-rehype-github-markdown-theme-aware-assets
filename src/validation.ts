import { createAssetValidationIssue } from './errors'
import type { AssetValidationIssue, AssetValidationIssueCode } from './errors'

export type AssetBaseTheme = 'light' | 'dark'

export type AssetImageAlign = 'left' | 'right'

export interface AssetInput {
  alt: string
  href: string
  src?: string | undefined
  srcLight?: string | undefined
  srcDark?: string | undefined
  metadata?: Record<string, unknown> | undefined
  includeThemedPicture?: boolean | undefined
  baseTheme?: AssetBaseTheme | undefined
  align?: AssetImageAlign | undefined
  width?: number | undefined
  height?: number | undefined
}

export interface Asset {
  alt: string
  href: string
  src?: string | undefined
  srcLight?: string | undefined
  srcDark?: string | undefined
  metadata?: Record<string, unknown> | undefined
  includeThemedPicture?: boolean | undefined
  baseTheme?: AssetBaseTheme | undefined
  align?: AssetImageAlign | undefined
  width?: number | undefined
  height?: number | undefined
}

export type AssetListInput = readonly AssetInput[]
export type AssetList = Asset[]

export type AssetListValidation =
  | { valid: true; assets: Asset[] }
  | { valid: false; issues: AssetValidationIssue[] }

type AssetValidation =
  | { valid: true; asset: Asset }
  | { valid: false; issues: AssetValidationIssue[] }

// A field whose type is wrong stops the cross-field rules. A field with the
// right type can still fail, as a blank string does, and lets them run.
type FieldCheck<Value> =
  | { typed: true; value: Value; messages: string[] }
  | { typed: false; messages: string[] }

// Enumerable symbol keys are invalid record keys, each reported at its own path.
type MetadataCheck = FieldCheck<Record<string, unknown> | undefined> & { symbolKeys: symbol[] }

interface AssetFieldChecks {
  alt: FieldCheck<string>
  href: FieldCheck<string>
  src: FieldCheck<string | undefined>
  srcLight: FieldCheck<string | undefined>
  srcDark: FieldCheck<string | undefined>
  metadata: MetadataCheck
  includeThemedPicture: FieldCheck<boolean | undefined>
  baseTheme: FieldCheck<AssetBaseTheme | undefined>
  align: FieldCheck<AssetImageAlign | undefined>
  width: FieldCheck<number | undefined>
  height: FieldCheck<number | undefined>
}

type AssetValues = { [Key in keyof Asset]-?: Asset[Key] }

type Report = (code: AssetValidationIssueCode, message: string, path: (string | number)[]) => void

const ASSET_KEYS = new Set([
  'alt',
  'href',
  'src',
  'srcLight',
  'srcDark',
  'metadata',
  'includeThemedPicture',
  'baseTheme',
  'align',
  'width',
  'height',
])

// Names a value's type the way zod 4 did, so messages for JavaScript callers
// that pass a non-string stay the same.
function describeType(value: unknown): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? 'number' : String(value)
  }
  if (typeof value !== 'object') {
    return typeof value
  }
  if (value === null) {
    return 'null'
  }
  if (Array.isArray(value)) {
    return 'array'
  }
  const prototype: unknown = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && 'constructor' in value && value.constructor) {
    return (value.constructor as { name: string }).name
  }
  return 'object'
}

function expected(type: string, value: unknown): string {
  return `Invalid input: expected ${type}, received ${describeType(value)}`
}

// zod 4 ran its minimum length check after a type error too, on any value
// with a `length`. So an empty string where a list belongs, or an empty array
// or a function with no parameters where a string belongs, got a second issue.
function failsMinimumLength(value: unknown): boolean {
  if (typeof value === 'string') {
    return value.length < 1
  }
  if (typeof value !== 'function' && (typeof value !== 'object' || value === null)) {
    return false
  }
  if (!('length' in value)) {
    return false
  }
  const { length } = value
  return length !== undefined && !(Number(length) >= 1)
}

function checkString(value: unknown): FieldCheck<string> {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    const messages = trimmed.length > 0 ? [] : ['Too small: expected string to have >=1 characters']
    return { typed: true, value: trimmed, messages }
  }

  const messages = [expected('string', value)]
  if (failsMinimumLength(value)) {
    messages.push(
      Array.isArray(value)
        ? 'Too small: expected array to have >=1 items'
        : 'Too small: expected unknown to be >=1'
    )
  }
  return { typed: false, messages }
}

function checkOptionalString(value: unknown): FieldCheck<string | undefined> {
  return value === undefined ? { typed: true, value, messages: [] } : checkString(value)
}

// Accepts what zod 4's record accepted: an object whose constructor is
// missing, is not a function, or has a prototype that owns `isPrototypeOf`.
function checkMetadata(value: unknown): MetadataCheck {
  if (value === undefined) {
    return { typed: true, value, messages: [], symbolKeys: [] }
  }
  const mistyped: MetadataCheck = {
    typed: false,
    messages: [expected('record', value)],
    symbolKeys: [],
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return mistyped
  }
  if ('constructor' in value && typeof value.constructor === 'function') {
    const prototype: unknown = value.constructor.prototype
    if (
      typeof prototype !== 'object' ||
      prototype === null ||
      Array.isArray(prototype) ||
      !Object.hasOwn(prototype, 'isPrototypeOf')
    ) {
      return mistyped
    }
  }

  const copy: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value)) {
    if (key !== '__proto__') {
      copy[key] = entry
    }
  }
  const symbolKeys = Object.getOwnPropertySymbols(value).filter(key =>
    Object.prototype.propertyIsEnumerable.call(value, key)
  )
  if (symbolKeys.length > 0) {
    return { typed: false, messages: [], symbolKeys }
  }
  return { typed: true, value: copy, messages: [], symbolKeys }
}

function checkIncludeThemedPicture(value: unknown): FieldCheck<boolean | undefined> {
  if (value === undefined || typeof value === 'boolean') {
    return { typed: true, value, messages: [] }
  }
  return { typed: false, messages: [expected('boolean', value)] }
}

function checkBaseTheme(value: unknown): FieldCheck<AssetBaseTheme | undefined> {
  if (value === undefined || value === 'light' || value === 'dark') {
    return { typed: true, value, messages: [] }
  }
  return { typed: false, messages: ['Invalid input'] }
}

function checkAlign(value: unknown): FieldCheck<AssetImageAlign | undefined> {
  if (value === undefined || value === 'left' || value === 'right') {
    return { typed: true, value, messages: [] }
  }
  return { typed: false, messages: ['Invalid option: expected one of "left"|"right"'] }
}

// A pixel size for the <img> width or height attribute.
function checkDimension(value: unknown): FieldCheck<number | undefined> {
  if (value === undefined) {
    return { typed: true, value, messages: [] }
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return { typed: false, messages: [expected('number', value)] }
  }
  if (!Number.isSafeInteger(value)) {
    return { typed: false, messages: ['Invalid input: expected int, received number'] }
  }
  if (value <= 0) {
    return { typed: false, messages: ['Too small: expected number to be >0'] }
  }
  return { typed: true, value, messages: [] }
}

function unrecognizedKeysMessage(asset: object): string | undefined {
  const keys: string[] = []
  // for...in, because zod 4 also reported inherited enumerable keys.
  for (const key in asset) {
    if (!ASSET_KEYS.has(key)) {
      keys.push(key)
    }
  }
  if (keys.length === 0) {
    return undefined
  }
  const quoted = keys.map(key => `"${key}"`).join(', ')
  return keys.length > 1 ? `Unrecognized keys: ${quoted}` : `Unrecognized key: ${quoted}`
}

function reportFieldIssues(fields: AssetFieldChecks, label: string, report: Report): void {
  for (const _message of fields.alt.messages) {
    report('asset/missing-alt', `Asset "${label}" is missing alt text`, ['alt'])
  }
  for (const _message of fields.href.messages) {
    report('asset/missing-href', `Asset "${label}" is missing href`, ['href'])
  }
  for (const _message of fields.src.messages) {
    report('asset/missing-src', `Asset "${label}" is missing src`, ['src'])
  }
  for (const message of fields.srcLight.messages) {
    report('asset-input/invalid-field', message, ['srcLight'])
  }
  for (const message of fields.srcDark.messages) {
    report('asset-input/invalid-field', message, ['srcDark'])
  }
  for (const message of fields.metadata.messages) {
    report('asset-input/invalid-field', message, ['metadata'])
  }
  for (const key of fields.metadata.symbolKeys) {
    // 1.0.1 put the symbol itself in the path, although the path type says
    // string | number.
    report('asset-input/invalid-field', 'Invalid key in record', [
      'metadata',
      key as unknown as string,
    ])
  }
  for (const message of fields.includeThemedPicture.messages) {
    report('asset-input/invalid-field', message, ['includeThemedPicture'])
  }
  for (const message of fields.baseTheme.messages) {
    report('asset-input/invalid-field', message, ['baseTheme'])
  }
  for (const message of fields.align.messages) {
    report('asset-input/invalid-field', message, ['align'])
  }
  for (const message of fields.width.messages) {
    report('asset-input/invalid-field', message, ['width'])
  }
  for (const message of fields.height.messages) {
    report('asset-input/invalid-field', message, ['height'])
  }
}

function reportCrossFieldIssues(asset: Asset, label: string, report: Report): void {
  const hasSrc = asset.src !== undefined && asset.src.length > 0
  const hasSrcLight = asset.srcLight !== undefined && asset.srcLight.length > 0
  const hasSrcDark = asset.srcDark !== undefined && asset.srcDark.length > 0

  if (asset.includeThemedPicture === false) {
    if (!hasSrc) {
      report('asset/missing-src', `Asset "${label}" is missing src`, ['src'])
    }
    const unthemed = `Asset "${label}" cannot use theme-specific sources when includeThemedPicture is false. Remove "srcLight" / "srcDark" or enable themed rendering.`
    if (hasSrcLight) {
      report('asset/forbidden-unthemed-sources', unthemed, ['srcLight'])
    }
    if (hasSrcDark) {
      report('asset/forbidden-unthemed-sources', unthemed, ['srcDark'])
    }
    return
  }

  if (hasSrc) {
    report(
      'asset/forbidden-themed-src',
      `Asset "${label}" cannot include "src" when includeThemedPicture is true. Provide theme-specific sources ("srcLight" / "srcDark") and rely on "baseTheme" for the fallback image.`,
      ['src']
    )
  }
  const wrongBaseTheme = `Asset "${label}" must set baseTheme to match the available themed source.`
  if (!hasSrcLight && !hasSrcDark) {
    report(
      'asset/missing-themed-source',
      `Asset "${label}" must include at least one themed source via "srcLight" or "srcDark".`,
      ['srcLight']
    )
  } else if (hasSrcLight && !hasSrcDark && asset.baseTheme !== 'light') {
    report('asset/invalid-base-theme', wrongBaseTheme, ['baseTheme'])
  } else if (hasSrcDark && !hasSrcLight && asset.baseTheme !== 'dark') {
    report('asset/invalid-base-theme', wrongBaseTheme, ['baseTheme'])
  }
}

// The output keeps the field order of the 1.0.1 schema and holds an optional
// key only when the input has it.
function buildAsset(input: object, values: AssetValues): Asset {
  const asset: Asset = { alt: values.alt, href: values.href }
  if ('src' in input) {
    asset.src = values.src
  }
  if ('srcLight' in input) {
    asset.srcLight = values.srcLight
  }
  if ('srcDark' in input) {
    asset.srcDark = values.srcDark
  }
  if ('metadata' in input) {
    asset.metadata = values.metadata
  }
  if ('includeThemedPicture' in input) {
    asset.includeThemedPicture = values.includeThemedPicture
  }
  if ('baseTheme' in input) {
    asset.baseTheme = values.baseTheme
  }
  if ('align' in input) {
    asset.align = values.align
  }
  if ('width' in input) {
    asset.width = values.width
  }
  if ('height' in input) {
    asset.height = values.height
  }
  return asset
}

function checkFields(input: object): AssetFieldChecks {
  return {
    alt: checkString('alt' in input ? input.alt : undefined),
    href: checkString('href' in input ? input.href : undefined),
    src: checkOptionalString('src' in input ? input.src : undefined),
    srcLight: checkOptionalString('srcLight' in input ? input.srcLight : undefined),
    srcDark: checkOptionalString('srcDark' in input ? input.srcDark : undefined),
    metadata: checkMetadata('metadata' in input ? input.metadata : undefined),
    includeThemedPicture: checkIncludeThemedPicture(
      'includeThemedPicture' in input ? input.includeThemedPicture : undefined
    ),
    baseTheme: checkBaseTheme('baseTheme' in input ? input.baseTheme : undefined),
    align: checkAlign('align' in input ? input.align : undefined),
    width: checkDimension('width' in input ? input.width : undefined),
    height: checkDimension('height' in input ? input.height : undefined),
  }
}

export function validateAsset(input: unknown, index: number): AssetValidation {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    const issue = createAssetValidationIssue({
      code: 'asset/invalid-structure',
      message: `Asset at index ${index} is not a valid object`,
      path: [index],
      assetIndex: index,
    })
    return { valid: false, issues: [issue] }
  }

  const issues: AssetValidationIssue[] = []
  const report: Report = (code, message, path) => {
    issues.push(
      createAssetValidationIssue({ code, message, path: [index, ...path], assetIndex: index })
    )
  }

  const fields = checkFields(input)
  const {
    alt,
    href,
    src,
    srcLight,
    srcDark,
    metadata,
    includeThemedPicture,
    baseTheme,
    align,
    width,
    height,
  } = fields
  const label = alt.typed && alt.value.length > 0 ? alt.value : `#${index}`

  reportFieldIssues(fields, label, report)
  const unrecognized = unrecognizedKeysMessage(input)
  if (unrecognized !== undefined) {
    report('asset-input/invalid-field', unrecognized, [])
  }

  if (
    !alt.typed ||
    !href.typed ||
    !src.typed ||
    !srcLight.typed ||
    !srcDark.typed ||
    !metadata.typed ||
    !includeThemedPicture.typed ||
    !baseTheme.typed ||
    !align.typed ||
    !width.typed ||
    !height.typed
  ) {
    return { valid: false, issues }
  }

  const asset = buildAsset(input, {
    alt: alt.value,
    href: href.value,
    src: src.value,
    srcLight: srcLight.value,
    srcDark: srcDark.value,
    metadata: metadata.value,
    includeThemedPicture: includeThemedPicture.value,
    baseTheme: baseTheme.value,
    align: align.value,
    width: width.value,
    height: height.value,
  })
  reportCrossFieldIssues(asset, label, report)
  return issues.length > 0 ? { valid: false, issues } : { valid: true, asset }
}

export function validateAssetList(input: unknown): AssetListValidation {
  const empty = createAssetValidationIssue({
    code: 'asset-list/empty',
    message: 'Asset configuration requires at least one asset',
    path: [],
  })
  if (!Array.isArray(input)) {
    const issue = createAssetValidationIssue({
      code: 'asset-input/invalid-list',
      message: expected('array', input),
      path: [],
    })
    return { valid: false, issues: failsMinimumLength(input) ? [issue, empty] : [issue] }
  }
  if (input.length === 0) {
    return { valid: false, issues: [empty] }
  }

  const assets: Asset[] = []
  const issues: AssetValidationIssue[] = []
  // An index loop, so holes in a sparse list are checked as undefined.
  for (let index = 0; index < input.length; index += 1) {
    const item: unknown = input[index]
    const result = validateAsset(item, index)
    if (result.valid) {
      assets.push(result.asset)
    } else {
      issues.push(...result.issues)
    }
  }
  return issues.length > 0 ? { valid: false, issues } : { valid: true, assets }
}
