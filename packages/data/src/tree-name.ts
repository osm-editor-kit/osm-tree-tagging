import type { Lang } from './languages.ts'
import { withLeaves } from './leaves.ts'
import { findTaxon, fold, genusOf, GROUPS, loadedLangs, TAXA, UNSPECIFIC } from './lookup.ts'
import { type Choice, editsFor, readTags } from './tagging.ts'
import type { Names, TagEdit, Tags } from './types.ts'

/** A name of the giant sequoia, but on a tree it says only that it is big */
const SAYS_NOTHING = new Set(['big tree'])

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
  const folded = fold(text)
  return SAYS_NOTHING.has(folded) ? [] : (index.get(folded) ?? [])
}

/** The kind of tree a text names as a whole, in the loaded languages. A word for several genera names none */
function kindNamed(text: string): { choice: Choice; lang?: Lang } | undefined {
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
  const gone: TagEdit = { key: 'name', value: undefined }
  const said = readTags(tags)
  const kind = choice.kind === 'taxon' ? choice.taxon : undefined
  const genus = choice.kind === 'group' ? choice.group.genus : kind && genusOf(kind.latin)
  if (said.genus && said.genus !== genus) return undefined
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
    return [gone]
  return [...withLeaves(tags, editsFor(tags, choice, lang ?? 'en')), gone]
}
