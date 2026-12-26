import { BASE_LANGS, type Lang } from './languages.ts'
/** Finds a tree by what a person calls it: everyday name, scientific name, synonym or cultivar, in several languages at once. */
import {
  bySpecies,
  CULTIVARS,
  findTaxon,
  fold,
  genusOf,
  groupName,
  GROUPS,
  loadedLangs,
  nameOf,
  TAXA,
  taxonByName,
  UNSPECIFIC,
} from './lookup.ts'
import type { Choice } from './tagging.ts'
import type { Cultivar, Names, Taxon } from './types.ts'

export type Hit = {
  choice: Choice
  /** The name to show, in the asked language when there is one */
  name: string
  /** Another name of it that the text matched, when it is not the shown one */
  matched?: string
  /** The language of the name that matched, when it is an everyday name; for `editsFor`, which writes a group in it */
  lang?: Lang
}

const CJK = /[\u30a0-\u30ff\u4e00-\u9fff]/
/** 0: no match; the higher the better. `text` and `query` are folded */
function match(text: string, query: string): number {
  if (text === query) return 5
  const [loose, asked] = [text.replaceAll(' ', ''), query.replaceAll(' ', '')]
  if (loose === asked) return 5
  if (loose.startsWith(asked)) return 4
  // German puts the kind last: "Winterlinde" is as much a lime as "Sommer-Linde"
  if (
    text
      .split(' ')
      .some((word) => word.startsWith(query) || (asked.length >= 4 && word.endsWith(query)))
  )
    return 3
  // "kirsche" in "Süßkirsche"; short pieces would be in everything, but a Japanese sign is a word
  if ((asked.length >= 4 || CJK.test(asked)) && loose.includes(asked)) return 2
  const words = query.split(' ')
  return words.length > 1 && words.every((word) => text.includes(word)) ? 1 : 0
}

type Text = { shown: string; folded: string; lang?: Lang }
type Entry = {
  choice: Choice
  name: string
  texts: Text[]
  uses: number
  bonus: number
}
const textOf = (shown: string, lang?: Lang): Text => ({ shown, folded: fold(shown), ...(lang && { lang }) }) // prettier-ignore
const everyday = (names: Names, langs: readonly Lang[]) =>
  langs.flatMap((lang) => (names[lang] ?? []).map((name) => textOf(name, lang)))
const cultivarEntry = (cultivar: Cultivar): Entry => ({
  choice: { kind: 'cultivar', cultivar },
  name: cultivar.name,
  texts: [cultivar.name, ...(cultivar.also ?? [])].map((name) => textOf(name)),
  uses: cultivar.uses,
  bonus: -0.9,
})

const cache = new Map<string, Entry[]>()
function entries(langs: readonly Lang[]) {
  // a language that is loaded later makes a new list
  const there = loadedLangs()
  const key = langs.map((lang) => `${lang}${there.includes(lang)}`).join()
  let list = cache.get(key)
  if (list) return list
  const [lang] = langs as [Lang]
  list = [
    ...GROUPS.map((group): Entry => {
      const name = groupName(group, lang)
      return { choice: { kind: 'group', group }, name, texts: everyday(group.names, langs), uses: 0, bonus: 1.5 } // prettier-ignore
    }),
    ...TAXA.map((taxon): Entry => {
      const name = nameOf(taxon, lang)
      const latin = [taxon.latin, ...(taxon.synonyms ?? [])].map((text) => textOf(text))
      return {
        choice: { kind: 'taxon', taxon },
        name,
        // the shown name counts most: it is the first, also where it is the scientific one
        texts: [...(name === taxon.latin ? [textOf(name)] : []), ...everyday(taxon.names, langs), ...latin], // prettier-ignore
        uses: taxon.uses,
        bonus: taxon.rank === 'genus' ? 0.6 : taxon.fruit ? 0.5 : 0,
      }
    }),
    ...CULTIVARS.map(cultivarEntry),
  ]
  cache.set(key, list)
  return list
}

export type SearchOptions = {
  /** Names are shown in it, and found first */
  lang: Lang
  /** Names of these are found as well. Default: German and English. Languages that are not loaded are left out */
  also?: readonly Lang[]
  limit?: number
  /** Only what is below this genus or species: its species, or its cultivars */
  within?: Taxon
  /**
   * Only trees with these leaves: `broadleaved` or `needleleaved`. A typed name that no such tree has is searched among all:
   * the leaves may have been the mistake
   */
  leafType?: string
}

/** Palms and others whose name does not say it are found when typed, and not suggested */
const hasLeaves = (choice: Choice, leafType: string, isTyped: boolean) => {
  const latin = choice.kind === 'group' ? choice.group.genus : choice.kind === 'taxon' ? choice.taxon.latin : choice.cultivar.species // prettier-ignore
  const known = taxonByName(latin)?.leafType
  return known === leafType || (isTyped && !known)
}

export function searchTrees(typed: string, options: SearchOptions): Hit[] {
  const hits = searchAmong(typed, options)
  if (hits.length > 0 || !options.leafType || !typed.trim()) return hits
  const { leafType: _, ...all } = options
  return searchAmong(typed, all)
}

function searchAmong(typed: string, options: SearchOptions): Hit[] {
  const text = typed
    .replace(/['‘’"]/g, ' ')
    .trim()
    .replace(UNSPECIFIC, '')
  const query = fold(text)
  // "?" or another script: typed, but nothing we could look for
  if (text && !query) return []
  const hits = search(query, options)
  if (hits.length > 0 || !query) return hits
  // "Suesskirsche"
  const umlauts = query.replace(/([aou])e/g, '$1')
  const again = umlauts === query ? [] : search(umlauts, options)
  return again.length > 0 || options.within ? again : withCultivar(query, options)
}

/** "Tilia cordata Greenspire", "Winterlinde Greenspire" */
function withCultivar(query: string, { limit = 12, ...options }: SearchOptions): Hit[] {
  const langs = langsOf(options)
  const words = query.split(' ')
  if (words.length < 2) return []
  return CULTIVARS.filter((cultivar) => {
    const species = taxonByName(cultivar.species)
    if (!species) return false
    const trees = [species.latin, ...(species.synonyms ?? []), ...langs.flatMap((lang) => species.names[lang] ?? [])].map(fold) // prettier-ignore
    return [cultivar.name, ...(cultivar.also ?? [])].map(fold).some((name) =>
      words.some((_, at) => {
        if (at === 0) return false
        const [tree, rest] = [words.slice(0, at).join(''), words.slice(at).join(' ')]
        return name.startsWith(rest) && trees.some((of) => of.replaceAll(' ', '') === tree)
      }),
    )
  })
    .toSorted((a, b) => b.uses - a.uses)
    .slice(0, limit)
    .map((cultivar) => ({ choice: { kind: 'cultivar', cultivar }, name: cultivarEntry(cultivar).name })) // prettier-ignore
}

const langsOf = ({ lang, also = BASE_LANGS }: SearchOptions): Lang[] => {
  const there = new Set(loadedLangs())
  return [...new Set([lang, ...also])].filter((item) => item === lang || there.has(item))
}

function search(query: string, options: SearchOptions): Hit[] {
  const { lang, limit = 12, within, leafType } = options
  const pool =
    within?.rank === 'species'
      ? bySpecies(within.latin).map(cultivarEntry)
      : entries(langsOf(options)).filter(({ choice }) => (!within || inGenus(choice, within.latin)) && (!leafType || hasLeaves(choice, leafType, !!query))) // prettier-ignore
  if (!query) {
    if (within)
      return pool
        .toSorted((a, b) => b.uses - a.uses)
        .slice(0, limit)
        .map(({ choice, name }) => ({ choice, name }))
    return suggested(lang, limit, leafType)
  }
  return pool
    .flatMap((item) => {
      let score = 0
      let matched: Text | undefined
      // the first names count more: "Kirsche" is another name of the sweet cherry, but the name of the group
      item.texts.forEach((text, index) => {
        const value = match(text.folded, query)
        const weighed = value && value - (index === 0 || item.choice.kind === 'group' ? 0 : 0.3)
        if (weighed > score) [score, matched] = [weighed, text]
      })
      if (!score) return []
      return [
        {
          item,
          matched,
          score:
            score +
            (matched?.shown === item.name || score > 4 ? item.bonus : Math.min(0, item.bonus)) +
            Math.log10(item.uses + 1) / 6,
        },
      ]
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ item, matched }) => ({
      choice: item.choice,
      name: item.name,
      ...(matched && matched.shown !== item.name && { matched: matched.shown }),
      ...(matched?.lang && { lang: matched.lang }),
    }))
}

function inGenus(choice: Choice, genus: string) {
  if (choice.kind === 'taxon')
    return choice.taxon.rank === 'species' && genusOf(choice.taxon.latin) === genus
  if (choice.kind === 'group') return !!choice.group.species && choice.group.genus === genus
  return false
}

/** Before anything is typed: the common fruit trees, as those are what a mapper meets without a register */
const FIRST = [
  'Malus domestica',
  'Pyrus communis',
  'cherry',
  'Prunus domestica',
  'Juglans regia',
  'Tilia',
  'Quercus',
  'Acer',
  'Betula',
  'Platanus',
  'Fagus',
  'Aesculus',
]
function suggested(lang: Lang, limit: number, leafType: string | undefined): Hit[] {
  const first = FIRST.flatMap((id): Hit[] => {
    const group = GROUPS.find((item) => item.id === id)
    if (group) return [{ choice: { kind: 'group', group }, name: groupName(group, lang) }]
    const taxon = findTaxon(id)
    return taxon ? [{ choice: { kind: 'taxon', taxon }, name: nameOf(taxon, lang) }] : []
  }).filter(({ choice }) => !leafType || hasLeaves(choice, leafType, false))
  if (!leafType || first.length >= limit) return first.slice(0, limit)
  // few conifers are among them: the most common genera follow
  const there = new Set(first.map(({ choice }) => (choice.kind === 'group' ? choice.group.genus : choice.kind === 'taxon' ? choice.taxon.latin : ''))) // prettier-ignore
  const more = TAXA.filter(
    (taxon) => taxon.rank === 'genus' && taxon.leafType === leafType && !there.has(taxon.latin),
  ) // prettier-ignore
    .toSorted((a, b) => b.uses - a.uses)
    .map((taxon): Hit => ({ choice: { kind: 'taxon', taxon }, name: nameOf(taxon, lang) }))
  return [...first, ...more].slice(0, limit)
}
