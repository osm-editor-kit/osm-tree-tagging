/** Finds a tree by what a person calls it: everyday name, scientific name, synonym or cultivar, in German and English at once. */
import {
  bySpecies,
  CULTIVARS,
  findTaxon,
  fold,
  genusOf,
  GROUPS,
  TAXA,
  taxonByName,
  UNSPECIFIC,
} from './lookup.ts'
import type { Choice } from './tagging.ts'
import type { Cultivar, Group, Lang, Taxon } from './types.ts'

export type Hit = {
  choice: Choice
  /** The name to show, in the asked language when there is one */
  name: string
  /** Another name of it that the text matched, when it is not the shown one */
  matched?: string
}

const names = (taxon: Taxon, lang: Lang) =>
  lang === 'de' ? [...taxon.de, ...taxon.en] : [...taxon.en, ...taxon.de]
export const nameOf = (taxon: Taxon, lang: Lang) => taxon[lang][0] ?? taxon.latin
const groupNames = (group: Group, lang: Lang) => {
  const [de, en] = [
    [group.de, ...(group.deAlso ?? [])],
    [group.en, ...(group.enAlso ?? [])],
  ]
  return lang === 'de' ? [...de, ...en] : [...en, ...de]
}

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
  // "kirsche" in "Süßkirsche"; short pieces would be in everything
  if (asked.length >= 4 && loose.includes(asked)) return 2
  const words = query.split(' ')
  return words.length > 1 && words.every((word) => text.includes(word)) ? 1 : 0
}

type Entry = {
  choice: Choice
  name: string
  texts: { shown: string; folded: string }[]
  uses: number
  bonus: number
}
const entry = (choice: Choice, shown: string[], uses: number, bonus = 0): Entry => ({
  choice,
  name: shown[0]!,
  texts: shown.map((text) => ({ shown: text, folded: fold(text) })),
  uses,
  bonus,
})

const cache = new Map<Lang, Entry[]>()
function entries(lang: Lang) {
  let list = cache.get(lang)
  if (list) return list
  list = [
    ...GROUPS.map((group) => entry({ kind: 'group', group }, groupNames(group, lang), 0, 1)),
    ...TAXA.map((taxon) =>
      entry(
        { kind: 'taxon', taxon },
        [nameOf(taxon, lang), ...names(taxon, lang), taxon.latin, ...(taxon.synonyms ?? [])],
        taxon.uses,
        taxon.rank === 'genus' ? 0.6 : taxon.fruit ? 0.5 : 0,
      ),
    ),
    ...CULTIVARS.map(cultivarEntry),
  ]
  cache.set(lang, list)
  return list
}
const cultivarEntry = (cultivar: Cultivar) =>
  entry(
    { kind: 'cultivar', cultivar },
    [cultivar.name, ...(cultivar.also ?? [])],
    cultivar.uses,
    -0.9,
  )

export type SearchOptions = {
  lang: Lang
  limit?: number
  /** Only what is below this genus or species: its species, or its cultivars */
  within?: Taxon
}

export function searchTrees(typed: string, options: SearchOptions): Hit[] {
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
function withCultivar(query: string, { limit = 12 }: SearchOptions): Hit[] {
  const words = query.split(' ')
  if (words.length < 2) return []
  return CULTIVARS.filter((cultivar) => {
    const species = taxonByName(cultivar.species)
    if (!species) return false
    const trees = [species.latin, ...(species.synonyms ?? []), ...species.de, ...species.en].map(fold) // prettier-ignore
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

function search(query: string, { lang, limit = 12, within }: SearchOptions): Hit[] {
  const pool =
    within?.rank === 'species'
      ? bySpecies(within.latin).map(cultivarEntry)
      : entries(lang).filter(({ choice }) => !within || inGenus(choice, within.latin))
  if (!query) {
    if (within)
      return pool
        .toSorted((a, b) => b.uses - a.uses)
        .slice(0, limit)
        .map(({ choice, name }) => ({ choice, name }))
    return suggested(lang, limit)
  }
  return pool
    .flatMap((item) => {
      let score = 0
      let matched: string | undefined
      // the first names count more: "Kirsche" is another name of the sweet cherry, but the name of the group
      item.texts.forEach(({ shown, folded }, index) => {
        const value = match(folded, query)
        const weighed = value && value - (index === 0 || item.choice.kind === 'group' ? 0 : 0.3)
        if (weighed > score) [score, matched] = [weighed, shown]
      })
      if (!score) return []
      return [
        {
          item,
          matched,
          score:
            score +
            (matched === item.name || score > 4 ? item.bonus : Math.min(0, item.bonus)) +
            Math.log10(item.uses + 1) / 6,
        },
      ]
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ item, matched }) => ({
      choice: item.choice,
      name: item.name,
      ...(matched !== item.name && { matched }),
    }))
}

function inGenus(choice: Choice, genus: string) {
  if (choice.kind === 'taxon')
    return choice.taxon.rank === 'species' && genusOf(choice.taxon.latin) === genus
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
function suggested(lang: Lang, limit: number): Hit[] {
  return FIRST.slice(0, limit).flatMap((id): Hit[] => {
    const group = GROUPS.find((item) => item.id === id)
    if (group) return [{ choice: { kind: 'group', group }, name: group[lang] }]
    const taxon = findTaxon(id)
    return taxon ? [{ choice: { kind: 'taxon', taxon }, name: nameOf(taxon, lang) }] : []
  })
}
