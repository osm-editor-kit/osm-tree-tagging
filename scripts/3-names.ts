import taxa from '../packages/data/src/generated/taxa.json'
/**
 * Everyday names in the other languages, as candidates: Wikidata labels, common names and aliases (CC0), and the titles of the
 * Wikipedia articles. What of it is used is decided in packages/data/curated/names and 4-build.ts.
 *   bun scripts/3-names.ts          asks for the taxa of the last build; about a minute
 *   bun scripts/3-names.ts --osm    also asks taginfo for the names mappers write (two requests per language)
 */
import { MORE_LANGS } from '../packages/data/src/languages.ts'
import { pool, source, sparql } from './lib.ts'

/** Where Wikidata has another code for the language than OSM's keys */
const CODES: Record<string, string[]> = { no: ['nb', 'no'], pt: ['pt', 'pt-br'] }
export type Candidates = { label?: string; wiki?: string; common?: string[]; also?: string[] }

const latinOf = new Map(taxa.taxa.flatMap((taxon) => (taxon.wikidata ? [[taxon.wikidata, taxon.latin] as const] : []))) // prettier-ignore
const ids = [...latinOf.keys()]
const batches = Array.from({ length: Math.ceil(ids.length / 150) }, (_, i) => ids.slice(i * 150, i * 150 + 150)) // prettier-ignore
await pool([...MORE_LANGS], 2, async (lang) => {
  const codes = (CODES[lang] ?? [lang]).map((code) => JSON.stringify(code)).join(', ')
  const names: Record<string, Candidates> = {}
  for (const batch of batches) {
    const items = `VALUES ?i { ${batch.map((id) => `wd:${id}`).join(' ')} }`
    const text = (kind: string, path: string) =>
      `{ SELECT ?i ?x ("${kind}" AS ?kind) WHERE { ${items} ?i ${path} ?x. FILTER(LANG(?x) IN (${codes})) } }`
    const rows = await sparql(`SELECT ?i ?x ?kind WHERE {
      ${text('label', 'rdfs:label')} UNION ${text('common', 'wdt:P1843')} UNION ${text('also', 'skos:altLabel')}
      UNION { SELECT ?i ?x ("wiki" AS ?kind) WHERE { ${items} ?page schema:about ?i; schema:isPartOf <https://${lang}.wikipedia.org/>; schema:name ?x. } } }`)
    for (const { i, x, kind } of rows) {
      const latin = latinOf.get(i!.split('/').pop()!)!
      const entry = (names[latin] ??= {})
      if (kind === 'label' || kind === 'wiki') entry[kind] ??= x!
      else {
        const list = (entry[kind as 'common' | 'also'] ??= [])
        if (!list.includes(x!)) list.push(x!)
      }
    }
  }
  const sorted = Object.fromEntries(
    Object.entries(names)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([latin, { label, wiki, common, also }]) => [
        latin,
        { label, wiki, common: common?.sort(), also: also?.sort() },
      ]),
  )
  await Bun.write(source(`names/${lang}.json`), JSON.stringify(sorted, null, 1))
  console.log(lang, Object.keys(sorted).length)
})

if (Bun.argv.includes('--osm')) {
  const used: Record<string, Record<string, Record<string, number>>> = {}
  for (const lang of MORE_LANGS)
    for (const rank of ['species', 'genus']) {
      const url = `https://taginfo.openstreetmap.org/api/4/key/values?key=${rank}%3A${lang}&sortname=count&sortorder=desc&rp=150&page=1`
      const response = await fetch(url, { headers: { 'User-Agent': 'tree-taxonomy-build/0.1' } })
      if (!response.ok) throw new Error(`${url} ${response.status}`)
      const { data } = (await response.json()) as { data: { value: string; count: number }[] }
      ;(used[lang] ??= {})[rank] = Object.fromEntries(
        data.filter(({ count }) => count >= 5).map(({ value, count }) => [value, count]),
      )
      await Bun.sleep(500)
    }
  await Bun.write(source('names/in-osm.json'), JSON.stringify(used, null, 1))
}
