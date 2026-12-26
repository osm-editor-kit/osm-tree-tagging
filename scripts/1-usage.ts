import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
/**
 * How often mappers use each name, from a local extract. Never taginfo or Overpass: no load on OSM servers.
 *   bun scripts/1-usage.ts <germany-latest.osm.pbf> de      needs osmium; about 20 s for Germany
 * Usage decides what is offered and in which order. It never decides how a name is written.
 */
import { $ } from 'bun'
import { parseName, source } from './lib.ts'

const [pbf, region = 'de'] = Bun.argv.slice(2)
if (!pbf) throw new Error('usage: bun scripts/1-usage.ts <extract.osm.pbf> <region>')
const work = mkdtempSync(join(tmpdir(), 'trees-'))
const genus: Record<string, number> = {}
const species: Record<string, number> = {}
const cultivars: Record<string, number> = {}
const add = (into: Record<string, number>, key: string) => (into[key] = (into[key] ?? 0) + 1)
const decode = (text: string) =>
  text.replace(/%([0-9a-f]+)%/g, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
let trees = 0
try {
  await $`osmium tags-filter --no-progress -R -o ${work}/t.osm.pbf ${pbf} n/natural=tree`.quiet()
  await $`osmium cat --no-progress -o ${work}/t.opl ${work}/t.osm.pbf`.quiet()
  for (const line of (await Bun.file(`${work}/t.opl`).text()).split('\n')) {
    const cell = line.split(' ').find((part) => part[0] === 'T')
    if (!cell) continue
    trees++
    if (!/genus|species|taxon/.test(cell)) continue
    const tags = Object.fromEntries(
      cell
        .slice(1)
        .split(',')
        .map((pair) => pair.split('=').map(decode)),
    ) as Record<string, string>
    const name = [tags.species, tags.taxon, tags.genus]
      .map((value) => (value ? parseName(value) : undefined))
      .sort((a, b) => Number(!!b?.species) - Number(!!a?.species))
      .find((parsed) => parsed)
    if (!name) continue
    add(genus, name.genus)
    if (name.species) add(species, name.species)
    const cultivar =
      tags['taxon:cultivar']?.replace(/^['‘"]|['’"]$/g, '').trim() ||
      parseName(tags.species ?? '')?.cultivar ||
      parseName(tags.taxon ?? '')?.cultivar
    if (cultivar && name.species) add(cultivars, `${name.species}|${cultivar}`)
  }
} finally {
  rmSync(work, { recursive: true })
}
const stamp = (
  await $`osmium fileinfo -g header.option.osmosis_replication_timestamp ${pbf}`.text()
).trim()
const sorted = (counts: Record<string, number>) =>
  Object.fromEntries(
    Object.entries(counts)
      .filter(([, n]) => n >= 2)
      .sort(([a, x], [b, y]) => y - x || a.localeCompare(b)),
  )
await Bun.write(
  source(`usage-${region}.json`),
  JSON.stringify(
    {
      region,
      dataUntil: stamp,
      trees,
      genus: sorted(genus),
      species: sorted(species),
      cultivars: sorted(cultivars),
    },
    null,
    1,
  ),
)
console.log({
  trees,
  genus: Object.keys(genus).length,
  species: Object.keys(species).length,
  cultivars: Object.keys(cultivars).length,
})
