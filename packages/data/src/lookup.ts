import cultivarJson from './generated/cultivars.json' with { type: 'json' }
import taxaJson from './generated/taxa.json' with { type: 'json' }
import type { Cultivar, Data, Group, Taxon } from './types.ts'

const data = taxaJson as Data
export const TAXA: readonly Taxon[] = data.taxa
export const GROUPS: readonly Group[] = data.groups
export const CULTIVARS = cultivarJson as readonly Cultivar[]
export const DATA_UNTIL = data.dataUntil

/** For comparing: no case, accents, hyphens or hybrid signs; `ß` as `ss` */
export const fold = (text: string) =>
  text
    .toLowerCase()
    .replaceAll('ß', 'ss')
    .normalize('NFD')
    .replace(/×| x /g, ' ')
    .replace(/[^a-z0-9 -]/g, '')
    .replace(/[ -]+/g, ' ')
    .trim()
const tight = (text: string) => fold(text).replaceAll(' ', '')
/** `Prunus sp.`, `Tilia cv.`: a rank without its name says nothing */
export const UNSPECIFIC = /\s(sp|spec|spp|species|cv|ssp|subsp|var)\.?$/i
export const sameText = (a: string, b: string) => tight(a) === tight(b)
export const genusOf = (latin: string) => latin.split(' ')[0]!

/** A scientific name without its hybrid sign (`×`, or an `x` on its own) */
const nameKey = (name: string) =>
  name
    .normalize('NFC')
    .toLowerCase()
    .replace(/\s?×\s?|\s+x\s+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
const byName = new Map<string, Taxon>()
for (const taxon of TAXA)
  for (const synonym of taxon.synonyms ?? []) byName.set(nameKey(synonym), taxon)
for (const taxon of TAXA) byName.set(nameKey(taxon.latin), taxon)
/** By accepted name or synonym, in any spelling of the hybrid sign */
export const taxonByName = (name: string) => byName.get(nameKey(name))
export const findTaxon = taxonByName

const cultivarsOf = Map.groupBy(CULTIVARS, ({ species }) => species)
export const bySpecies = (latin: string): readonly Cultivar[] => cultivarsOf.get(latin) ?? []
export const groupById = (id: string) => GROUPS.find((group) => group.id === id)

const byId = new Map(
  TAXA.flatMap((taxon) => (taxon.wikidata ? [[taxon.wikidata, taxon] as const] : [])),
)
export const taxonById = (id: string | undefined) => (id ? byId.get(id) : undefined)
