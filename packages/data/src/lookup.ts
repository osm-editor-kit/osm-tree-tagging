import cultivarJson from './generated/cultivars.json' with { type: 'json' }
import taxaJson from './generated/taxa.json' with { type: 'json' }
import { BASE_LANGS, LANGS, type Lang, type MoreLang } from './languages.ts'
import type { Cultivar, Data, Group, Names, Taxon } from './types.ts'

const data = taxaJson as Data
export const TAXA: readonly Taxon[] = data.taxa
export const GROUPS: readonly Group[] = data.groups
export const CULTIVARS = cultivarJson as readonly Cultivar[]
export const DATA_UNTIL = data.dataUntil

type NamesFile = { default: Record<string, string[]> }
/** Each a file of its own, so that an app loads only the languages it shows. Modules, not JSON:
 * Vite's dev server answers a dynamic JSON import with JavaScript, which browsers refuse */
const FILES: Record<MoreLang, () => Promise<NamesFile>> = {
  it: () => import('./generated/names/it.ts'),
  fr: () => import('./generated/names/fr.ts'),
  pl: () => import('./generated/names/pl.ts'),
  es: () => import('./generated/names/es.ts'),
  ja: () => import('./generated/names/ja.ts'),
  ro: () => import('./generated/names/ro.ts'),
  pt: () => import('./generated/names/pt.ts'),
  ru: () => import('./generated/names/ru.ts'),
  nl: () => import('./generated/names/nl.ts'),
  no: () => import('./generated/names/no.ts'),
  fi: () => import('./generated/names/fi.ts'),
}
const loaded = new Set<Lang>(BASE_LANGS)
/** The languages whose names are there: German and English, and what `loadNames` brought */
export const loadedLangs = (): Lang[] => LANGS.filter((lang) => loaded.has(lang))

/** Adds the everyday names of a language. Search and tags know them from then on; asking twice costs nothing */
export async function loadNames(lang: Lang) {
  if (loaded.has(lang)) return
  const { default: names } = await FILES[lang as MoreLang]()
  for (const taxon of TAXA)
    (taxon.names as Record<string, string[]>)[lang] = names[taxon.latin] ?? []
  loaded.add(lang)
}

/** The everyday name in a language: the first of `langs` that has one, else the scientific name */
export const nameOf = (taxon: Taxon, ...langs: Lang[]) =>
  firstName(taxon.names, langs) ?? taxon.latin
export const groupName = (group: Group, ...langs: Lang[]) =>
  firstName(group.names, [...langs, 'en']) ?? group.genus
const firstName = (names: Names, langs: Lang[]) =>
  langs.map((lang) => names[lang]?.[0]).find(Boolean)

/** Letters that are not a letter and an accent for Unicode */
const LETTERS: Record<string, string> = { ß: 'ss', ł: 'l', ø: 'o', æ: 'ae', œ: 'oe', đ: 'd' }
/** For comparing: no case, accents, hyphens or hybrid signs; hiragana as katakana */
export const fold = (text: string) =>
  text
    .toLowerCase()
    .replace(/[ßłøæœđ]/g, (letter) => LETTERS[letter]!)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/[\u3041-\u3096]/g, (kana) => String.fromCodePoint(kana.codePointAt(0)! + 0x60))
    .replace(/×| x /g, ' ')
    .replace(/[^\p{L}\p{N}ー -]/gu, '')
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
/** `europea` for `europaea`: the wiki's own example has it. Only for names that are not known as written */
const looseKey = (name: string) => nameKey(name).replaceAll('ae', 'e')
const byLooseName = new Map<string, Taxon | undefined>()
for (const [key, taxon] of byName) {
  const loose = looseKey(key)
  byLooseName.set(
    loose,
    byLooseName.has(loose) && byLooseName.get(loose) !== taxon ? undefined : taxon,
  )
}
/** By accepted name or synonym, in any spelling of the hybrid sign, also with `e` for `ae` */
export const taxonByName = (name: string) =>
  byName.get(nameKey(name)) ?? byLooseName.get(looseKey(name))
export const findTaxon = taxonByName
/** `Gleditsia triacanthos var. inermis`, also without the rank word → the species, for a name the data does not have itself */
export function speciesAbove(name: string) {
  const above = taxonByName(name.replace(/\s((subsp|ssp|var|f|forma)\.?\s+)?[a-z-]+$/, ''))
  return above?.rank === 'species' ? above : undefined
}

const cultivarsOf = Map.groupBy(CULTIVARS, ({ species }) => species)
export const bySpecies = (latin: string): readonly Cultivar[] => cultivarsOf.get(latin) ?? []
/** The scientific name of a group: its subspecies, or the genus it is part of */
export const latinOfGroup = (group: Group) => group.taxon ?? group.genus
/** `Prunus domestica ssp. syriaca`, `Prunus domestica syriaca` → the mirabelle */
const subspeciesKey = (name: string) => fold(name).replace(/ (subsp|ssp|var) /, ' ')
export const groupByTaxon = (name: string | undefined) =>
  name
    ? GROUPS.find(({ taxon }) => taxon && subspeciesKey(taxon) === subspeciesKey(name))
    : undefined
export const groupById = (id: string) => GROUPS.find((group) => group.id === id)

const byId = new Map(
  TAXA.flatMap((taxon) => (taxon.wikidata ? [[taxon.wikidata, taxon] as const] : [])),
)
export const taxonById = (id: string | undefined) => (id ? byId.get(id) : undefined)
