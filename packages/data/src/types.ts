export type Lang = 'de' | 'en'

export type Taxon = {
  /** As it is written into the tag: `Prunus avium`, `Tilia × europaea`, `Malus` */
  latin: string
  rank: 'genus' | 'species'
  /** How often OSM has it, worldwide; the order of the offers */
  uses: number
  wikidata?: string
  /** A fruit or nut tree of the curated list */
  fruit?: true
  /** What people call it, the usual name first; empty when the references have none */
  de: string[]
  en: string[]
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

/** An everyday name that is no botanical rank: a cherry is several species of Prunus */
export type Group = {
  id: string
  genus: string
  de: string
  en: string
  deAlso?: string[]
  enAlso?: string[]
}

export type Data = { dataUntil: string; taxa: Taxon[]; groups: Group[] }
export type Tags = Readonly<Record<string, string | undefined>>
export type TagEdit = { key: string; value: string | undefined }
