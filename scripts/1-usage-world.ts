/**
 * How often mappers use each name worldwide, from a saved taginfo snapshot. No network: the snapshot is made once per refresh.
 *   bun scripts/1-usage-world.ts <snapshot.json>      { species, genus, taxon: { dataUntil, data: [{ value, count }] } }
 * The rows are those of taginfo's /api/4/key/values. They count every object with the key, not only trees,
 * so animals and garden plants are in here too: 4-build.ts sorts them out.
 */
import { parseName, source } from './lib.ts'

const MIN_USES = 20
type Values = { dataUntil: string; data: { value: string; count: number }[] }
const [file] = Bun.argv.slice(2)
if (!file) throw new Error('usage: bun scripts/1-usage-world.ts <taginfo-snapshot.json>')
const snapshot = (await Bun.file(file).json()) as Record<'species' | 'genus' | 'taxon', Values>
const genus: Record<string, number> = {}
const species: Record<string, number> = {}
for (const key of ['species', 'taxon', 'genus'] as const)
  for (const { value, count } of snapshot[key].data) {
    if (value.includes(';')) continue
    const name = parseName(value)
    if (name?.species && key !== 'genus')
      species[name.species] = (species[name.species] ?? 0) + count
    if (name && !name.species && key === 'genus')
      genus[name.genus] = (genus[name.genus] ?? 0) + count
  }
const sorted = (counts: Record<string, number>) =>
  Object.fromEntries(
    Object.entries(counts)
      .filter(([, n]) => n >= MIN_USES)
      .sort(([a, x], [b, y]) => y - x || a.localeCompare(b)),
  )
const out = {
  dataUntil: snapshot.species.dataUntil,
  genus: sorted(genus),
  species: sorted(species),
}
await Bun.write(source('usage-world.json'), JSON.stringify(out, null, 1))
console.log({ genus: Object.keys(out.genus).length, species: Object.keys(out.species).length })
