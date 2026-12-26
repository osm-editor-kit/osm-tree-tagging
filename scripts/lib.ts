/** Names as mappers and references write them, reduced to one comparable form. */
export const ROOT = new URL('..', import.meta.url).pathname
export const source = (name: string) => `${ROOT}sources/${name}`

export type ParsedName = { genus: string; species?: string; cultivar?: string }

const QUOTED = /['‘’´`"“”„]\s*(.+?)\s*['‘’´`"“”]\s*$/
const UNSPECIFIC = /\s(sp|spec|spp|species|agg|i\. ?S)\.?$/i

/** `Tilia X vulgaris 'Pallida'` → { genus: 'Tilia', species: 'Tilia × vulgaris', cultivar: 'Pallida' }. Undefined: no botanical name. */
export function parseName(raw: string): ParsedName | undefined {
  let text = raw.normalize('NFC').replaceAll('_', ' ').replace(/\s+/g, ' ').trim()
  const cultivar = QUOTED.exec(text)?.[1]?.trim()
  if (cultivar) text = text.replace(QUOTED, '').trim()
  text = text
    .replace(/\s+(subsp|ssp|var|f|cv|convar)\.?\s.*$/i, '')
    .replace(UNSPECIFIC, '')
    .replace(/\s[x×]\s?|\s×/gi, ' × ')
    .replace(/\s+/g, ' ')
    .trim()
  const match = /^([A-Za-z]{3,}) ?(×)? ?([a-z][a-z-]{2,})?(?: ×)?(?:\s.*)?$/i.exec(text)
  if (!match) return undefined
  const genus = match[1]![0]!.toUpperCase() + match[1]!.slice(1).toLowerCase()
  const epithet = match[3]?.toLowerCase()
  if (!epithet) return { genus, cultivar }
  return { genus, species: `${genus} ${match[2] ? '× ' : ''}${epithet}`, cultivar }
}

/** The same name with and without the hybrid sign is one name */
export const plain = (name: string) => name.replace(/× ?/g, '').toLowerCase().trim()

export async function pool<T, R>(items: T[], size: number, run: (item: T) => Promise<R>) {
  const out: R[] = []
  let next = 0
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const at = next++
        out[at] = await run(items[at]!)
      }
    }),
  )
  return out
}

export async function sparql(query: string): Promise<Record<string, string>[]> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST',
      headers: {
        Accept: 'application/sparql-results+json',
        'User-Agent': 'tree-taxonomy-build/0.1',
      },
      body: new URLSearchParams({ query }),
    })
    if (response.ok) {
      const json = (await response.json()) as {
        results: { bindings: Record<string, { value: string }>[] }
      }
      return json.results.bindings.map((row) =>
        Object.fromEntries(Object.entries(row).map(([key, cell]) => [key, cell.value])),
      )
    }
    if (attempt === 4) throw new Error(`Wikidata ${response.status}`)
    await Bun.sleep(Number(response.headers.get('retry-after') ?? 5 * attempt) * 1000)
  }
}
