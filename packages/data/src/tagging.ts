import { type Lang, LANGS } from './languages.ts'
/**
 * What the tags of a tree say, and which edits a choice makes. The rules and their reasons: docs/tagging.md.
 *   genus=Prunus, species=Prunus avium, taxon:cultivar=Burlat
 */
import {
  bySpecies,
  CULTIVARS,
  findTaxon,
  genusOf,
  groupById,
  groupByTaxon,
  groupName,
  GROUPS,
  sameText,
  speciesAbove,
  taxonById,
  taxonByName,
  UNSPECIFIC,
} from './lookup.ts'
import type { Cultivar, Group, TagEdit, Tags, Taxon } from './types.ts'

export type Choice =
  | { kind: 'taxon'; taxon: Taxon }
  | { kind: 'group'; group: Group }
  | { kind: 'cultivar'; cultivar: Cultivar }

export type Reading = {
  genus?: string
  species?: string
  cultivar?: string
  /** The most exact thing the data knows about it */
  taxon?: Taxon
  group?: Group
}

const QUOTES = /['‘’"“”„]/g
const QUOTED = /\s['‘’"“„]\s*(.+?)\s*['‘’"”“]\s*$/

/** `Tilia cordata cv. Greenspire`, as the wiki of `taxon` suggests it */
const AFTER_CV = /\scv\.?\s+([^'‘’"“”„]+)$/i

/** `Tilia cordata 'Greenspire'` → name and cultivar; `Prunus spec.` → `Prunus` */
export function splitName(value: string | undefined): { name?: string; cultivar?: string } {
  if (!value) return {}
  const cultivar = (QUOTED.exec(value) ?? AFTER_CV.exec(value))?.[1]?.trim()
  const name = value.replace(QUOTED, '').replace(AFTER_CV, '').replace(UNSPECIFIC, '').trim()
  return { ...(name && { name }), ...(cultivar && { cultivar }) }
}

export function readTags(tags: Tags): Reading {
  const parts = [splitName(tags.species), splitName(tags.taxon), splitName(tags.genus)]
  const cultivar =
    tags['taxon:cultivar']?.replace(/^['‘"]|['’"]$/g, '') ||
    parts.find((part) => part.cultivar)?.cultivar
  const names = parts.flatMap((part) => part.name ?? [])
  const species = names.find((name) => name.includes(' '))
  const genus = splitName(tags.genus).name ?? species?.split(' ')[0] ?? names[0]
  // a Wikidata id alone names the tree too
  const below = parts.map((part) => groupByTaxon(part.name)).find(Boolean)
  const taxon = species
    ? (taxonByName(species) ?? (below?.species ? findTaxon(below.species) : undefined))
    : (taxonById(tags['species:wikidata']) ??
      taxonById(tags['taxon:wikidata']) ??
      taxonByName(genus ?? '') ??
      taxonById(tags['genus:wikidata']))
  const group =
    taxon?.rank === 'species'
      ? below?.species === taxon.latin
        ? below
        : groupBelow(tags, taxon)
      : species || !genus
        ? undefined
        : groupOf(tags, genus)
  return {
    ...(genus && { genus }),
    ...(species && { species }),
    ...(cultivar && { cultivar }),
    ...(taxon && { taxon }),
    ...(group && { group }),
  }
}

/** `species:de=Mirabelle` beside `species=Prunus domestica` */
function groupBelow(tags: Tags, species: Taxon) {
  const said = Object.entries(tags).flatMap(([key, name]) =>
    /^(species|taxon):[a-z]{2}$/.test(key) && name !== undefined ? [name] : [],
  )
  return GROUPS.find((group) => group.species === species.latin && isNamed(group, said))
}

const isNamed = (group: Group, said: readonly string[]) =>
  Object.values(group.names).some((names) =>
    names.some((name) => said.some((other) => sameText(name, other))),
  )

function groupOf(tags: Tags, genus: string) {
  const said = Object.entries(tags).flatMap(([key, name]) =>
    /^(genus|species):[a-z]{2}$/.test(key) && name !== undefined ? [name] : [],
  )
  return GROUPS.find((group) => !group.species && group.genus === genus && isNamed(group, said))
}

/** A name in the tags that means this species, or something below it that `species` has no room for */
function nameFor(species: Taxon, value: string | undefined) {
  const { name } = splitName(value)
  return name && (taxonByName(name) ?? speciesAbove(name)) === species ? name : undefined
}

const groupWords = GROUPS.flatMap(({ names }) => Object.values(names).flat())
/** "Kirsche" is the name of a group, not of its genus: wrong beside a plum */
const isGroupWord = (value: string | undefined) =>
  value !== undefined && groupWords.some((name) => sameText(name, value))
/** Genera without one everyday name: ours is a label for the search, no value for a tag */
const NO_COMMON_NAME = new Set(['Prunus', 'Sorbus'])

/** Whether a cultivar noted beside a genus fits a species of it: not when the data knows it from other species only */
function fits(cultivar: string, genus: string, species: Taxon) {
  const known = CULTIVARS.filter(
    ({ species: of, name, also = [] }) =>
      genusOf(of) === genus && [name, ...also].some((other) => sameText(other, cultivar)),
  )
  return known.length === 0 || known.some(({ species: of }) => of === species.latin)
}

/** Keys that repeat a rank in other words. They describe the old value, so they cannot stay when it changes */
const COMPANION = /^(genus|species|taxon|cultivar):(?!cultivar$)/

/** The same kind again, or the species of the genus that was known: the cultivar is still true */
const stays = (before: Reading, chosen: Taxon) =>
  before.taxon === chosen ||
  (chosen.rank === 'species' &&
    before.taxon?.rank === 'genus' &&
    before.taxon.latin === genusOf(chosen.latin) &&
    fits(before.cultivar!, before.taxon.latin, chosen))

/**
 * The edits for a choice (undefined: remove the tree's kind). Every key the choice makes wrong goes or is corrected in the same
 * step; a key that only says the same in another way (`species:de`, `species:wikidata`) is corrected, never added.
 */
export const editsFor = (tags: Tags, choice: Choice | undefined, lang: Lang): TagEdit[] =>
  changes(tags, readTags(tags), choice, lang)

/** `isOnlyCultivar`: the species was not chosen, so the spelling it has in the tags stays */
function changes(
  tags: Tags,
  before: Reading,
  choice: Choice | undefined,
  lang: Lang,
  isOnlyCultivar = choice?.kind === 'cultivar',
): TagEdit[] {
  const next: Record<string, string | undefined> = {}
  for (const key of [
    'genus',
    'species',
    'taxon',
    'taxon:cultivar',
    ...Object.keys(tags).filter((name) => COMPANION.test(name)),
  ])
    if (tags[key] !== undefined) next[key] = undefined
  const species = !choice
    ? undefined
    : choice.kind === 'cultivar'
      ? findTaxon(choice.cultivar.species)
      : choice.kind === 'taxon' && choice.taxon.rank === 'species'
        ? choice.taxon
        : choice.kind === 'group' && choice.group.species
          ? findTaxon(choice.group.species)
          : undefined
  const kept = species && isOnlyCultivar ? nameFor(species, tags.species) : undefined
  // the genus beside it stays too, whether it has the old name (`Sophora`) or the accepted one (`Styphnolobium`)
  const taggedGenus = kept && splitName(tags.genus).name
  const keptGenus = taggedGenus && (taggedGenus === genusOf(kept) || taxonByName(taggedGenus) === taxonByName(genusOf(species!.latin))) ? taggedGenus : undefined // prettier-ignore
  const genus = !choice
    ? undefined
    : choice.kind === 'group' && !species
      ? taxonByName(choice.group.genus)
      : species
        ? taxonByName(keptGenus ?? genusOf(species.latin))
        : choice.kind === 'taxon'
          ? choice.taxon
          : undefined
  const genusName = species
    ? (keptGenus ?? genusOf(species.latin))
    : choice?.kind === 'group'
      ? choice.group.genus
      : genus?.latin
  if (genusName) next.genus = genusName
  if (species) next.species = kept ?? species.latin
  // the same species again (another spelling, or a cultivar added): what is known about the tree stays
  const cultivar =
    choice?.kind === 'cultivar'
      ? choice.cultivar.name
      : before.cultivar && choice?.kind === 'taxon' && stays(before, choice.taxon)
        ? before.cultivar
        : choice?.kind === 'group' && choice.group.species && before.group === choice.group
          ? before.cultivar
          : undefined
  if (cultivar) next['taxon:cultivar'] = cultivar
  // a mirabelle is less than a species: only `taxon` has room for it. A cultivar the data knows says it already
  const below =
    choice?.kind === 'group'
      ? choice.group
      : choice?.kind === 'cultivar' &&
          before.taxon === species &&
          !bySpecies(choice.cultivar.species).some(({ name }) => name === choice.cultivar.name)
        ? before.group
        : undefined
  const isOurs = before.group?.taxon !== undefined && groupByTaxon(splitName(tags.taxon).name) === before.group // prettier-ignore
  // the variety of a honey locust is known, and only `taxon` says it
  const exact = species && before.taxon === species && !isOurs ? nameFor(species, tags.taxon) : undefined // prettier-ignore
  const isExact = exact !== undefined && (isOnlyCultivar || taxonByName(exact) !== species)
  const taxonName = below?.taxon ?? (isExact ? exact : tags.taxon !== undefined && !isOurs ? (species ?? genus)?.latin : undefined) // prettier-ignore
  if (taxonName) next.taxon = `${taxonName}${cultivar ? ` '${cultivar}'` : ''}`
  for (const [rank, taxon, was] of [
    ['species', species, before.species ? taxonByName(before.species) : undefined],
    ['genus', genus, before.genus ? taxonByName(before.genus) : undefined],
  ] as const) {
    for (const key of Object.keys(tags).filter((name) => name.startsWith(`${rank}:`))) {
      // `taxon` is missing for a genus that is only in an old name of the species
      if (!taxon && !(rank === 'genus' && keptGenus)) continue
      if (!taxon || taxon === was) next[key] = tags[key]
      else if (key === `${rank}:wikidata`) next[key] = taxon.wikidata
      else if (NO_COMMON_NAME.has(taxon.latin)) next[key] = undefined
      else {
        // another language, or one that is not loaded: the old name is wrong and we have no better one, so it goes
        const known = LANGS.find((code) => key === `${rank}:${code}`)
        next[key] = known && taxon.names[known]?.[0]
      }
    }
  }
  // `taxon:de` and the like: right as long as neither the species nor the cultivar changed
  const isSameGroup = before.group === below
  if (species && before.taxon === species && isSameGroup && cultivar === before.cultivar)
    for (const key of Object.keys(tags))
      if (/^(taxon|cultivar):(?!cultivar$)/.test(key)) next[key] = tags[key]
  // `species:de=Mirabelle`: right only as long as it is one
  if (species && !isSameGroup)
    for (const key of Object.keys(tags).filter((name) => name.startsWith('species:'))) {
      const known = LANGS.find((code) => key === `species:${code}`)
      if (known && next[key] !== undefined)
        next[key] = below?.names[known]?.[0] ?? species.names[known]?.[0]
    }
  if (choice?.kind === 'group' && !choice.group.species) {
    for (const key of Object.keys(tags))
      if (key.startsWith('genus:') && key !== 'genus:wikidata') next[key] = undefined
    // a language without a word for it writes the English one, under its key
    const written = choice.group.names[lang]?.length ? lang : 'en'
    next[`genus:${written}`] = groupName(choice.group, written)
  } else if (before.group || before.taxon !== (species ?? genus)) {
    for (const key of Object.keys(tags).filter((name) => name.startsWith('genus:')))
      if (isGroupWord(tags[key]) && next[key] === tags[key]) next[key] = undefined
  }
  return Object.entries(next)
    .filter(([key, value]) => tags[key] !== value)
    .map(([key, value]) => ({ key, value }))
}

/** The edits for a typed cultivar, also one the data does not know: written without quotes. An empty name removes it */
export function cultivarEdit(tags: Tags, typed: string): TagEdit[] {
  const reading = readTags(tags)
  const name = typed
    .replace(QUOTES, (quote, at: number) => (at === 0 || at === typed.length - 1 ? '' : quote))
    .trim()
  const species = reading.taxon?.rank === 'species' ? reading.taxon : undefined
  if (species)
    return changes(
      tags,
      // no name: as if none had been there, or the species would keep it
      name ? reading : { ...reading, cultivar: undefined },
      name
        ? { kind: 'cultivar', cultivar: { species: species.latin, name, uses: 0 } }
        : reading.group
          ? { kind: 'group', group: reading.group }
          : { kind: 'taxon', taxon: species },
      'de',
      true,
    )
  return [{ key: 'taxon:cultivar', value: name || undefined }]
}

/**
 * Edits for a species that is not in the data: kept as typed, when its genus is known. Without that test "Kirsche" would
 * become `genus=Kirsche` and "Grosse linde" a species.
 */
export function freeEdits(tags: Tags, typed: string): TagEdit[] {
  const text = typed
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/ [xX] /, ' × ')
  if (!/^[A-Z][a-z]+( ×)? [a-z-]{2,}$/.test(text) || UNSPECIFIC.test(text)) return []
  const genus = taxonByName(genusOf(text))
  if (genus?.rank !== 'genus') return []
  const known = taxonByName(text)
  if (known) return editsFor(tags, { kind: 'taxon', taxon: known }, 'de')
  if (sameText(readTags(tags).species ?? '', text)) return []
  // as if only the genus were chosen, then the species on top: what belonged to another species goes
  const next = new Map(
    editsFor(tags, { kind: 'taxon', taxon: genus }, 'de').map(({ key, value }) => [key, value]),
  )
  next.set('genus', genus.latin)
  next.set('species', text)
  if (tags.taxon !== undefined) next.set('taxon', text)
  return [...next]
    .filter(([key, value]) => tags[key] !== value)
    .map(([key, value]) => ({ key, value }))
}

export { bySpecies, groupById }
