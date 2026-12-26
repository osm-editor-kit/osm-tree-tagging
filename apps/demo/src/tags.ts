import type { TagEdit } from '@osm-editor-kit/tree-taxonomy-data'

export type TagRecord = Record<string, string>

export const toText = (tags: TagRecord) =>
  Object.entries(tags)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')

/** One `key=value` per line; a line that is still being typed is no tag yet */
export const fromText = (text: string): TagRecord =>
  Object.fromEntries(
    text.split('\n').flatMap((line) => {
      const at = line.indexOf('=')
      const [key, value] = [line.slice(0, at).trim(), line.slice(at + 1).trim()]
      return at > 0 && key && value ? [[key, value]] : []
    }),
  )

export function applyEdits(tags: TagRecord, edits: TagEdit[]): TagRecord {
  const next = { ...tags }
  for (const { key, value } of edits) {
    if (value === undefined) delete next[key]
    else next[key] = value
  }
  return next
}
