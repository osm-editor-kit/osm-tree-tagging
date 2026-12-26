/**
 * What the references say about the names in use: Wikidata (CC0: id, labels, WFO id) and GBIF's backbone (status, accepted name).
 *   bun scripts/2-references.ts            asks only for what sources/ lacks; about a minute from nothing
 */
import { existsSync } from 'node:fs'
import fruit from '../packages/data/curated/fruit.json'
import decisions from '../packages/data/curated/names.json'
import { plain, pool, source, sparql } from './lib.ts'

const MIN_USES = 3
const MIN_USES_WORLD = 100
type Usage = { genus: Record<string, number>; species: Record<string, number> }
const usage = (await Bun.file(source('usage-de.json')).json()) as Usage
const world = (await Bun.file(source('usage-world.json')).json()) as Usage
const inUse = (rank: 'genus' | 'species') => [
  ...Object.keys(usage[rank]).filter((name) => usage[rank][name]! >= MIN_USES),
  ...Object.keys(world[rank]).filter((name) => world[rank][name]! >= MIN_USES_WORLD),
]
const species = [
  ...new Set([
    ...inUse('species'),
    ...Object.keys(fruit.species),
    ...Object.values(decisions.synonyms),
  ]),
]
const names = [
  ...new Set([...species, ...species.map((name) => name.split(' ')[0]!), ...inUse('genus')]),
].sort()

const cached = async (file: string) =>
  existsSync(source(file)) ? await Bun.file(source(file)).json() : {}
const sort = (object: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(object).sort(([a], [b]) => a.localeCompare(b)))

// --- GBIF
type Match = Record<string, unknown> & {
  matchType: string
  status?: string
  acceptedUsageKey?: number
}
const gbif = await cached('gbif.json')
async function json(url: string) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { headers: { 'User-Agent': 'tree-taxonomy-build/0.1' } })
    if (response.ok) return response.json()
    if (attempt === 4) throw new Error(`${url} ${response.status}`)
    await Bun.sleep(2000 * attempt)
  }
}
async function askGbif() {
  await pool(
    names.filter((name) => !gbif[name]),
    6,
    async (name) => {
      const rank = name.includes(' ') ? 'SPECIES' : 'GENUS'
      const url = `https://api.gbif.org/v1/species/match?kingdom=Plantae&strict=true&rank=${rank}&name=${encodeURIComponent(name.replace('× ', ''))}`
      let match = (await json(url)) as Match
      // several entries of the same name (homonyms): GBIF gives none by itself. The accepted one with this very name, else a synonym.
      if (match.matchType !== 'EXACT') {
        const { alternatives = [] } = (await json(url.replace('strict=true', 'verbose=true'))) as {
          alternatives?: Match[]
        }
        const same = alternatives.filter(
          (item) => item.rank === rank && plain(String(item.canonicalName)) === plain(name),
        )
        match = { ...(same.find((item) => item.status === 'ACCEPTED') ?? same[0] ?? match) }
        if (same.length) match.matchType = 'EXACT'
      }
      const accepted = match.acceptedUsageKey
        ? ((await json(`https://api.gbif.org/v1/species/${match.acceptedUsageKey}`)) as Match)
        : undefined
      gbif[name] = {
        matchType: match.matchType,
        rank: match.rank,
        status: match.status,
        key: match.usageKey,
        scientificName: match.scientificName,
        canonicalName: match.canonicalName,
        family: match.family,
        class: match.class,
        ...(accepted && {
          accepted: {
            rank: accepted.rank,
            scientificName: accepted.scientificName,
            canonicalName: accepted.canonicalName,
          },
        }),
      }
    },
  )
  await Bun.write(source('gbif.json'), JSON.stringify(sort(gbif), null, 1))
}

// --- Wikidata, by the scientific name (P225), with and without the hybrid sign; also the accepted names GBIF points to
const wikidata = await cached('wikidata.json')
async function askWikidata(wanted: string[]) {
  const missing = wanted.filter((name) => !wikidata[name])
  const batches = Array.from({ length: Math.ceil(missing.length / 60) }, (_, i) =>
    missing.slice(i * 60, i * 60 + 60),
  )
  await pool(batches, 3, async (batch) => {
    const spelled = new Map(
      batch.flatMap((name) => {
        const [genus, ...rest] = name.replace('× ', '').split(' ')
        return rest.length
          ? [
              [`${genus} ${rest.join(' ')}`, name],
              [`${genus} × ${rest.join(' ')}`, name],
            ]
          : [[genus!, name]]
      }) as [string, string][],
    )
    const values = [...spelled.keys()].map((name) => JSON.stringify(name)).join(' ')
    const text = (field: string, path: string) =>
      ['de', 'en']
        .map(
          (lang) =>
            `OPTIONAL { SELECT ?i (GROUP_CONCAT(DISTINCT ?x; separator="|") AS ?${field}_${lang}) WHERE { VALUES ?n { ${values} } ?i wdt:P225 ?n; ${path} ?x. FILTER(LANG(?x)="${lang}") } GROUP BY ?i }`,
        )
        .join('\n')
    const rows =
      await sparql(`SELECT ?i ?n ?links ?wfo ?rank ?label_de ?label_en ?also_de ?also_en ?common_de ?common_en WHERE {
      VALUES ?n { ${values} } ?i wdt:P225 ?n; wikibase:sitelinks ?links.
      OPTIONAL { ?i wdt:P7715 ?wfo } OPTIONAL { ?i wdt:P105 ?rank }
      ${text('label', 'rdfs:label')} ${text('also', 'skos:altLabel')} ${text('common', 'wdt:P1843')} }`)
    for (const name of batch) wikidata[name] = []
    for (const row of rows) {
      const list = wikidata[spelled.get(row.n!)!]
      const id = row.i!.split('/').pop()!
      if (list.some((item: { id: string }) => item.id === id)) continue
      const split = (cell?: string) => (cell ? cell.split('|') : undefined)
      list.push({
        id,
        name: row.n,
        links: Number(row.links),
        wfo: row.wfo,
        rank: row.rank?.split('/').pop(),
        de: row.label_de,
        en: row.label_en,
        deAlso: split(row.also_de),
        enAlso: split(row.also_en),
        deCommon: split(row.common_de),
        enCommon: split(row.common_en),
      })
    }
  })
  await Bun.write(source('wikidata.json'), JSON.stringify(sort(wikidata), null, 1))
}
await Promise.all([askGbif(), askWikidata(names)])
const known = new Set(names.map(plain))
const accepted = [
  ...new Set(names.flatMap((name) => gbif[name]?.accepted?.canonicalName ?? [])),
].filter((name) => !known.has(plain(name)))
await askWikidata(accepted)
console.log({
  names: names.length,
  gbifExact: names.filter((n) => gbif[n].matchType === 'EXACT').length,
  wikidata: names.filter((n) => wikidata[n].length).length,
  accepted: accepted.length,
})
