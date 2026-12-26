import type { Lang } from './languages.ts'

/** What people call it per language, the usual name first. Empty or missing: the references have none */
export type Names = Partial<Record<Lang, readonly string[]>>

export type Taxon = {
  /** As it is written into the tag: `Prunus avium`, `Tilia × europaea`, `Malus` */
  latin: string
  rank: 'genus' | 'species'
  /** How often OSM has it, worldwide; the order of the offers */
  uses: number
  wikidata?: string
  /** A fruit or nut tree of the curated list */
  fruit?: true
  /** What follows from the name; missing where it does not, as for the oaks as a genus */
  leafType?: 'broadleaved' | 'needleleaved'
  leafCycle?: 'deciduous' | 'evergreen'
  /** German and English from the start, the other languages after `loadNames` */
  names: Names
  /** Other scientific names of it: understood, never written */
  synonyms?: string[]
}

export type Cultivar = {
  species: string
  name: string
  uses: number
  wikidata?: string
  also?: string[]
}

/**
 * An everyday name that is neither a genus nor a species. A cherry is several species of Prunus. A mirabelle is less than a
 * species: it has `species`, and in `taxon` its subspecies
 */
export type Group = { id: string; genus: string; species?: string; taxon?: string; names: Names }

export type Data = { dataUntil: string; taxa: Taxon[]; groups: Group[] }
export type Tags = Readonly<Record<string, string | undefined>>
export type TagEdit = { key: string; value: string | undefined }
