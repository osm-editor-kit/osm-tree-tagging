/**
 * `leaf_type` and `leaf_cycle`: a sweet cherry has broad leaves and is bare in winter, nobody has to be asked. Which trees
 * this is known for: curated/leaves.json; the rules: docs/tagging.md.
 */
import { genusOf, speciesAbove, taxonByName } from './lookup.ts'
import { readTags } from './tagging.ts'
import type { TagEdit, Tags } from './types.ts'

export const LEAF_KEYS = ['leaf_type', 'leaf_cycle'] as const
export type LeafKey = (typeof LEAF_KEYS)[number]
export type Leaves = Partial<Record<LeafKey, string>>

/** What the name of the tree says about its leaves. A key is missing where the name does not say it */
export function leavesOf(tags: Tags): Leaves {
  const { taxon: listed, species } = readTags(tags)
  const taxon = listed ?? (species ? speciesAbove(species) : undefined)
  // a species that is not in the list has the leaves of its genus, but not its winter: most maples are bare, Acer
  // sempervirens is not
  const leafType = (taxon ?? (species ? taxonByName(genusOf(species)) : undefined))?.leafType
  return {
    ...(leafType && { leaf_type: leafType }),
    ...(taxon?.leafCycle && { leaf_cycle: taxon.leafCycle }),
  }
}

/** The values that exclude each other. A dead tree without leaves or a mild winter is no contradiction */
const OPPOSITES: readonly string[][] = [
  ['broadleaved', 'needleleaved'],
  ['deciduous', 'evergreen'],
]
const contradicts = (tagged: string, known: string) =>
  tagged !== known && OPPOSITES.some((pair) => pair.includes(tagged) && pair.includes(known))

/** The leaf tags that contradict the name of the tree */
export const leafConflicts = (tags: Tags): LeafKey[] => {
  const known = leavesOf(tags)
  return LEAF_KEYS.filter((key) => tags[key] && known[key] && contradicts(tags[key], known[key]))
}

/** Adds the leaf tags the name stands for and corrects those that contradict it */
export function leafEdits(tags: Tags): TagEdit[] {
  const known = leavesOf(tags)
  const wrong = leafConflicts(tags)
  return LEAF_KEYS.flatMap((key) =>
    known[key] && (!tags[key] || wrong.includes(key)) ? [{ key, value: known[key] }] : [],
  )
}

/** The edits of a choice (`editsFor`, `cultivarEdit`, `freeEdits`) and what they mean for the leaves, as one change */
export function withLeaves(tags: Tags, edits: TagEdit[]): TagEdit[] {
  const next: Record<string, string | undefined> = { ...tags }
  for (const { key, value } of edits) next[key] = value
  const [before, after] = [readTags(tags), readTags(next)]
  // nothing about the tree is known any more: what one sees of it stays
  if (!after.genus) return edits
  const [was, known] = [leavesOf(tags), leavesOf(next)]
  // it followed from the old name, and the new one does not say
  const isOnlyVaguer = before.genus === after.genus && !after.species
  const stale = isOnlyVaguer
    ? []
    : LEAF_KEYS.filter((key) => !known[key] && was[key] !== undefined && tags[key] === was[key])
  return [...edits, ...leafEdits(next), ...stale.map((key) => ({ key, value: undefined }))]
}
