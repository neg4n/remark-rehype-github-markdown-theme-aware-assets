const HTML_REPLACEMENTS: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

const MARKDOWN_REPLACEMENTS: Record<string, string> = {
  '\\': '\\\\',
  '[': '\\[',
  ']': '\\]',
  '(': '\\(',
  ')': '\\)',
  '*': '\\*',
  _: '\\_',
  '`': '\\`',
  '!': '\\!',
  '|': '\\|',
}

export function escapeHtmlAttribute(value: string): string {
  return value.replace(/[&<>"']/g, char => HTML_REPLACEMENTS[char] ?? char)
}

export function escapeMarkdownText(value: string): string {
  return value.replace(/[\\[\]()*_`!|]/g, char => MARKDOWN_REPLACEMENTS[char] ?? char)
}
