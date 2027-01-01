const MAX_DEPTH = 3
const MAX_ENTRIES = 30
const MAX_LENGTH = 5000

function formatValue (value: unknown, depth: number): string {
  if (typeof value === 'string') {return depth === 0 ? value : JSON.stringify(value)}
  if (typeof value === 'function') {return `[Function ${value.name}]`}
  if (typeof value !== 'object' || value === null) {return String(value)}
  if (value instanceof Error) {
    const { name, message, stack } = value
    // Only some browsers start the stack with the message.
    return stack?.includes(message) ? stack : [`${name}: ${message}`, stack].filter(Boolean).join('\n')
  }
  const isArray = Array.isArray(value)
  // Also keeps this from following circular references forever.
  if (depth >= MAX_DEPTH) {return isArray ? '[…]' : '{…}'}
  const keys = Object.keys(value)
  const entries = keys.slice(0, MAX_ENTRIES).map(key => {
    const text = formatValue((value as Record<string, unknown>)[key], depth + 1)
    return isArray ? text : `${key}: ${text}`
  })
  if (keys.length > MAX_ENTRIES) {entries.push('…')}
  return isArray ? `[${entries.join(', ')}]` : `{${entries.join(', ')}}`
}

/** Text for what was passed to a method of `console`. */
export function consoleText (values: unknown[]): string {
  const [first, ...rest] = values
  let parts = values
  if (typeof first === 'string') {
    // The values for the placeholders follow in order. Styles are left out.
    const text = first.replaceAll(/%[csdifoO%]/g, placeholder => {
      if (placeholder === '%%') {return '%'}
      if (rest.length === 0) {return placeholder}
      const value = rest.shift()
      return placeholder === '%c' ? '' : formatSafely(value)
    })
    parts = [text, ...rest]
  }
  const text = parts.map(part => formatSafely(part)).join(' ')
  return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH)}…` : text
}

/** Logging must not fail because of a getter that throws. */
function formatSafely (value: unknown): string {
  try {
    return formatValue(value, 0)
  } catch {
    return Object.prototype.toString.call(value)
  }
}
