/** Fruit cultivars from Wikidata (CC0) with their species. `sitelinks` and a German article say how well known one is. */
import { source, sparql } from './lib.ts'

const CLASSES = {
  Q15731356: 'Malus domestica',
  Q3029797: 'Malus domestica',
  Q20898395: 'Pyrus communis',
  Q115606891: 'Prunus domestica',
  Q49621791: 'Prunus avium',
  Q49661826: 'Prunus cerasus',
  Q133455038: 'Prunus armeniaca',
  Q134454354: 'Prunus persica',
} as const
const rows =
  await sparql(`SELECT ?i ?c ?links ?de ?en ?mul ?p225 ?dewiki (GROUP_CONCAT(DISTINCT ?a; separator="|") AS ?also) WHERE {
  VALUES ?c { ${Object.keys(CLASSES)
    .map((id) => `wd:${id}`)
    .join(' ')} } ?i wdt:P31 ?c; wikibase:sitelinks ?links.
  OPTIONAL { ?i rdfs:label ?de FILTER(LANG(?de)="de") } OPTIONAL { ?i rdfs:label ?en FILTER(LANG(?en)="en") } OPTIONAL { ?i rdfs:label ?mul FILTER(LANG(?mul)="mul") }
  OPTIONAL { ?i wdt:P225 ?p225 } OPTIONAL { ?dewiki schema:about ?i; schema:isPartOf <https://de.wikipedia.org/> }
  OPTIONAL { ?i skos:altLabel ?a FILTER(LANG(?a) IN ("de","mul")) } } GROUP BY ?i ?c ?links ?de ?en ?mul ?p225 ?dewiki`)
const out = rows
  .map((row) => ({
    id: row.i!.split('/').pop()!,
    species: CLASSES[row.c!.split('/').pop() as keyof typeof CLASSES],
    links: Number(row.links),
    de: row.de ?? row.mul,
    en: row.en ?? row.mul,
    p225: row.p225,
    dewiki: row.dewiki ? decodeURIComponent(row.dewiki.split('/wiki/')[1]!) : undefined,
    also: row.also ? row.also.split('|') : undefined,
  }))
  .sort((a, b) => a.species.localeCompare(b.species) || a.id.localeCompare(b.id))
await Bun.write(source('wikidata-cultivars.json'), JSON.stringify(out, null, 1))
console.log(out.length, 'with a German article', out.filter((c) => c.dewiki).length)
