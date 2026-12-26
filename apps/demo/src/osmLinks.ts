import { bySpecies, type Taxon } from '@osm-editor-kit/tree-taxonomy-data'
import type { Node } from './familyTree.ts'

/** Up to so many trees the map shows all of the world, above it those in its section */
const WORLDWIDE = 10_000

export const taginfoUrl = (key: string, value: string) =>
  `https://taginfo.openstreetmap.org/tags/${encodeURIComponent(key)}=${encodeURIComponent(value)}`

const text = (value: string) => `'${value.replaceAll("'", "''")}'`
/** `@>` and not `->>`: only this one uses the index, so that the whole world takes a second */
const has = (key: string, value: string) => `tags @> ${text(JSON.stringify({ [key]: value }))}`
const any = (conditions: string[]) => [...new Set(conditions)].join('\n    OR ')

/** `Tilia × europaea` is also written with an x, or without a sign */
const spellings = (latin: string) => [latin, latin.replace('× ', 'x '), latin.replace(/× ?/, '')]
const namesOf = ({ latin, synonyms = [] }: Taxon) => [latin, ...synonyms].flatMap(spellings)
const named = (names: string[]) => names.flatMap((name) => [has('species', name), has('taxon', name)]) // prettier-ignore

function conditionOf(node: Node, isWorldwide: boolean): string | undefined {
  const { taxon } = node
  if (node.rank === 'cultivar') {
    const species = namesOf(node.parent!.taxon!)
    const { also = [] } = bySpecies(node.parent!.id).find(({ name }) => name === node.name)!
    const cultivars = [node.name, ...also]
    const own = cultivars.flatMap((name) => [has('taxon:cultivar', name), has('taxon:cultivar', `'${name}'`)]) // prettier-ignore
    const inName = species.flatMap((name) => cultivars.map((cultivar) => `${name} '${cultivar}'`))
    return `(${any(own)})\n  AND (${any(named(species))})\n  OR ${any(named(inName))}`
  }
  if (taxon?.rank === 'species') return any(named(namesOf(taxon)))
  if (taxon?.rank === 'genus') {
    const genera = namesOf(taxon)
    const below = isWorldwide
      ? node.children.flatMap((child) => named(namesOf(child.taxon!)))
      : genera.flatMap((genus) => ['species', 'taxon'].map((key) => `tags->>'${key}' LIKE ${text(`${genus} %`)}`)) // prettier-ignore
    return any([...genera.map((genus) => has('genus', genus)), ...below])
  }
  return undefined
}

/** Overpass Turbo with a Postpass query for the trees of a genus, species or cultivar, in every spelling the list knows */
export function treesOnMap(node: Node) {
  const isWorldwide = node.uses <= WORLDWIDE
  const condition = conditionOf(node, isWorldwide)
  if (!condition) return undefined
  const query = `{{data:sql,server=https://postpass.geofabrik.de/api/}}
-- ${node.latin ?? node.id}${isWorldwide ? ', worldwide' : ' in the section of the map'}
SELECT osm_type, osm_id, tags, geom
FROM postpass_point
WHERE ${has('natural', 'tree')}${isWorldwide ? '' : '\n  AND geom && {{bbox}}'}
  AND (${condition})`
  const view = isWorldwide ? '&C=25;10;2' : ''
  return {
    query,
    isWorldwide,
    url: `https://overpass-turbo.eu/?Q=${encodeURIComponent(query)}${view}&R`,
  }
}
