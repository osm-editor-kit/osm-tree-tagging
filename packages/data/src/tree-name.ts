import type { Lang } from './languages.ts'
import { withLeaves } from './leaves.ts'
import {
  findTaxon,
  fold,
  genusOf,
  GROUPS,
  loadedLangs,
  sameText,
  TAXA,
  UNSPECIFIC,
} from './lookup.ts'
import { type Choice, editsFor, readTags } from './tagging.ts'
import type { Names, TagEdit, Tags } from './types.ts'

/**
 * Words that are in the data, but do not tell the genus of a tree that has them as its name. Folded (`fold`).
 * They still find the tree in the search, where a person chooses.
 */
const SAYS_NOTHING = new Set([
  // what the tree is to people, not what it is
  ...['big tree', 'christmas tree', 'kaiserbaum', 'lebensbaum', 'arbol de la vida', 'arbre de vie'],
  // one word for trees of several genera, more of them than the references name
  ...['cedar', 'cedars', 'cedre', 'cedro', 'cypress', 'cypresses', 'cypress trees', 'cipres'],
  ...['acacia', 'akacja', 'mimosa', 'mimose', 'locust', 'gum', 'gum tree', 'golden rain'],
  ...['flame tree', 'flammenbaum', 'bottle tree', 'flaschenbaum', 'umbrella tree'],
  // in South America other trees than in Spain
  ...['alerce', 'canelo', 'laurel', 'roble'],
])

type Named = { choice: Choice; genus: string; lang: Lang }
let index = new Map<string, Named[]>()
let indexed = 0

/** Everything a text can mean, by its folded form; made again when a language was loaded */
function meanings(text: string): readonly Named[] {
  const langs = loadedLangs()
  if (indexed !== langs.length) {
    index = new Map()
    indexed = langs.length
    const add = (names: Names, choice: Choice, genus: string) => {
      const own = new Map(
        langs.toReversed().flatMap((lang) => (names[lang] ?? []).map((name) => [fold(name), lang])),
      )
      for (const [name, lang] of own)
        index.set(name, [...(index.get(name) ?? []), { choice, genus, lang }])
    }
    for (const group of GROUPS) add(group.names, { kind: 'group', group }, group.genus)
    for (const taxon of TAXA) add(taxon.names, { kind: 'taxon', taxon }, genusOf(taxon.latin))
  }
  return index.get(fold(text)) ?? []
}

/** The kind of tree a text names as a whole, in the loaded languages. A word for several genera names none */
function kindNamed(text: string): { choice: Choice; lang?: Lang } | undefined {
  if (SAYS_NOTHING.has(fold(text))) return undefined
  const latin = findTaxon(text.replace(UNSPECIFIC, ''))
  if (latin) return { choice: { kind: 'taxon', taxon: latin } }
  const found = meanings(text)
  const [first] = found
  if (!first || found.some(({ genus }) => genus !== first.genus)) return undefined
  if (found.length === 1 || first.choice.kind === 'group') return first
  // "Mango" is the genus and its best-known species: only the genus is sure
  const taxon = findTaxon(first.genus)
  return taxon && { choice: { kind: 'taxon', taxon }, lang: first.lang }
}

const TRANSLATED = /^name:([a-z]{2,3})([-_][A-Za-z]+)?$/

/**
 * The translations of a `name` that is only a kind of tree (`name:en=Lime`): they go with it. One in a language that is not
 * loaded cannot be judged and stays. Undefined where one says something else: a name of its own, another kind, or a more exact
 * one ("Winterlinde" beside "Linde"), which would be lost.
 */
function translationsOf(tags: Tags, kind: Choice, genus: string): string[] | undefined {
  const langs: readonly string[] = loadedLangs()
  const gone: string[] = []
  for (const [key, value] of Object.entries(tags)) {
    const lang = TRANSLATED.exec(key)?.[1]
    if (!lang || !value) continue
    if (sameText(value, tags.name!) || saysNoMore(value, kind, genus)) gone.push(key)
    else if (langs.includes(lang) || kindNamed(value)) return undefined
  }
  return gone
}

/** Whether a text is the same kind, only its genus, or a vague word for it ("Cedar" beside "Zeder") */
function saysNoMore(text: string, kind: Choice, genus: string) {
  if (SAYS_NOTHING.has(fold(text))) return meanings(text).some((named) => named.genus === genus)
  const other = kindNamed(text)?.choice
  if (other?.kind === 'group') return kind.kind === 'group' && kind.group === other.group
  return other?.kind === 'taxon' && (other.taxon.latin === genus || (kind.kind === 'taxon' && kind.taxon === other.taxon)) // prettier-ignore
}

/**
 * `name=Linde` on a tree: `name` is for the name of this very tree, the kind has tags of its own. The edits that move it there,
 * or only remove it where those tags say it already. Undefined for a name of its own ("Friedenseiche"), and where
 * name and tags contradict each other, as nobody knows from here which one is right.
 */
export function kindInName(tags: Tags): TagEdit[] | undefined {
  const { name } = tags
  if (tags.natural !== 'tree' || !name) return undefined
  const named = kindNamed(name)
  if (!named) return undefined
  const { choice, lang } = named
  const said = readTags(tags)
  const kind = choice.kind === 'taxon' ? choice.taxon : undefined
  const genus = choice.kind === 'group' ? choice.group.genus : kind && genusOf(kind.latin)
  if (!genus || (said.genus && said.genus !== genus)) return undefined
  const translations = translationsOf(tags, choice, genus)
  if (!translations) return undefined
  const gone: TagEdit[] = ['name', ...translations].map((key) => ({ key, value: undefined }))
  if (said.species && kind?.rank === 'species' && said.taxon !== kind) return undefined
  const below = choice.kind === 'group' && choice.group.species ? choice.group : undefined
  if (below && said.species && said.taxon?.latin !== below.species) return undefined
  if (below && said.group && said.group !== below) return undefined
  // what is tagged is as exact as the name, or more so
  if (
    (said.species && (!below || said.group === below || said.cultivar)) ||
    (said.genus && kind?.rank === 'genus') ||
    (said.group && !kind && !below)
  )
    return gone
  return [...withLeaves(tags, editsFor(tags, choice, lang ?? 'en')), ...gone]
}
