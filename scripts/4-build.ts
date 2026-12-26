/**
 * Joins usage, references and the curated names into the package's data. No network.
 *   bun scripts/4-build.ts
 * The rules, and why: docs/data.md. What to look at by hand after a build: docs/review.md (written here).
 */
import cultivarFile from '../packages/data/curated/cultivars.json'
import fruitCultivarFile from '../packages/data/curated/fruit-cultivars.json'
import fruit from '../packages/data/curated/fruit.json'
import genusFile from '../packages/data/curated/genera.json'
import decisions from '../packages/data/curated/names.json'
import { MORE_LANGS } from '../packages/data/src/languages.ts'
import { fold as sameName } from '../packages/data/src/lookup.ts'
import type { Cultivar, Data, Group, Taxon } from '../packages/data/src/types.ts'
import { plain, ROOT, source } from './lib.ts'

/** In the list: this often among the trees of Germany, or this often worldwide */
const MIN_USES = 5
/** Everything else among the names of these languages is a transcription or English */
const OWN_SCRIPT: Record<string, RegExp> = {
  ja: /^[\u3040-\u30ff\u4e00-\u9fff]+$/,
  ru: /^[\u0400-\u04ff -]+$/,
}
type Candidates = { label?: string; wiki?: string; common?: string[]; also?: string[] }
const MIN_USES_WORLD = 100
/** An accepted name that hardly any mapper uses does not replace the name they do use */
const MIN_SHARE = 0.2

type Gbif = {
  matchType: string
  status?: string
  scientificName?: string
  canonicalName?: string
  rank?: string
  class?: string
  family?: string
  accepted?: {
    rank: string
    scientificName: string
    canonicalName: string
    family?: string
    class?: string
  }
}
type Item = {
  id: string
  name: string
  links: number
  wfo?: string
  de?: string
  en?: string
  deAlso?: string[]
  enAlso?: string[]
  deCommon?: string[]
  enCommon?: string[]
}
type FruitCultivar = {
  id: string
  species: string
  links: number
  de?: string
  en?: string
  p225?: string
  dewiki?: string
  also?: string[]
}
type Override = { de: string; en: string; deAlso?: string[]; enAlso?: string[] }
const read = async <T>(name: string) => (await Bun.file(source(name)).json()) as T
const usage = await read<{
  dataUntil: string
  trees: number
  genus: Record<string, number>
  species: Record<string, number>
  cultivars: Record<string, number>
}>('usage-de.json')
const world = await read<{
  dataUntil: string
  genus: Record<string, number>
  species: Record<string, number>
}>('usage-world.json')
/** The German extract is newer and the snapshot leaves out rare spellings: the higher count is the better one */
type Count = { de: number; world: number }
const most = (count: Count) => Math.max(count.de, count.world)
const enough = (count: Count) => count.de >= MIN_USES || count.world >= MIN_USES_WORLD
const gbif = await read<Record<string, Gbif>>('gbif.json')
const wikidata = await read<Record<string, Item[]>>('wikidata.json')
const fruitCultivars = await read<FruitCultivar[]>('wikidata-cultivars.json')
const overrides = fruit.species as Record<string, Override>

const report: string[] = []
const section = (title: string, lines: string[]) =>
  report.push(`## ${title} (${lines.length})`, '', ...(lines.length ? lines : ['None.']), '')
/** The first spelling wins: "Norway maple" and "norway maple" are one name */
const unique = (list: (string | undefined)[]) => {
  const byName = new Map<string, string>()
  for (const item of list)
    if (item && !byName.has(item.toLowerCase())) byName.set(item.toLowerCase(), item)
  return [...byName.values()]
}

// --- one entry per name, whatever its hybrid sign
type Name = { spelled: string[]; count: Count; uses: number; gbif?: Gbif; items: Item[] }
const byPlain = new Map<string, Name>()
const none = () => ({ count: { de: 0, world: 0 }, uses: 0, items: [] })
for (const name of new Set([
  ...Object.keys(usage.species),
  ...Object.keys(world.species),
  ...Object.keys(gbif).filter((n) => n.includes(' ')),
])) {
  const entry = byPlain.get(plain(name)) ?? { spelled: [], ...none() }
  byPlain.set(plain(name), entry)
  if (!entry.spelled.includes(name)) entry.spelled.push(name)
  entry.count.de += usage.species[name] ?? 0
  entry.count.world += world.species[name] ?? 0
  entry.uses = most(entry.count)
  if (gbif[name]?.matchType === 'EXACT') entry.gbif = gbif[name]
}
for (const [name, items] of Object.entries(wikidata)) {
  if (!name.includes(' ')) continue
  const entry = byPlain.get(plain(name)) ?? { spelled: [name], ...none() }
  byPlain.set(plain(name), entry)
  for (const item of items)
    if (!entry.items.some(({ id }) => id === item.id)) entry.items.push(item)
}
const best = (items: Item[]) =>
  items.toSorted((a, b) => Number(!!b.wfo) - Number(!!a.wfo) || b.links - a.links)[0]
const isLatin = (label: string, latin: string) =>
  plain(label.replace('×', '× ').replace(/\s+/g, ' ')).startsWith(
    latin.split(' ')[0]!.toLowerCase(),
  )
/** The name as it is written: with the sign when a reference says it is a hybrid */
function written(entry: Name) {
  const [genus, epithet] = plain(entry.spelled[0]!).split(' ')
  const listed = decisions.hybrids.some((name) => plain(name) === plain(entry.spelled[0]!))
  const hybrid =
    listed ||
    [entry.gbif?.scientificName, best(entry.items)?.name].some((text) => text?.includes('×'))
  return `${genus![0]!.toUpperCase()}${genus!.slice(1)} ${hybrid ? '× ' : ''}${epithet}`
}
/** Families, and names of other languages that Wikidata has under German and English */
const FOREIGN = /aceae$|gewächse?$|[^\u0020-\u007eäöüÄÖÜßéè’]|^(alisier|arbre|saule|sorbier) /i
const rejectedNames = new Map(
  Object.entries(decisions.reject as Record<string, string[]>).map(([name, list]) => [
    plain(name),
    list,
  ]),
)
/** "Pinus larix" among the everyday names: an old scientific name */
const isScientific = (label: string) =>
  /^[A-Z][a-z]+ [a-z]+(us|a|um|is|i)( var\. .*)?$/.test(label) &&
  (`${label.split(' ')[0]}` in gbif ||
    /^(Sterculia|Polyalthia|Guilandina|Cathartocarpus)/.test(label))
const labels = (item: Item | undefined, latin: string, lang: 'de' | 'en') => {
  const all = unique([
    item?.[lang],
    ...(item?.[`${lang}Common`] ?? []),
    ...(item?.[`${lang}Also`] ?? []),
  ])
  const rejected = rejectedNames.get(plain(latin)) ?? []
  return all.filter(
    (label) =>
      !rejected.includes(label) &&
      !FOREIGN.test(label) &&
      !isLatin(label, latin) &&
      !isScientific(label) &&
      !/[×(]|^[A-Z]\. /.test(label) &&
      label.length < 45,
  )
}

// --- synonyms go to the accepted species, unless the name in use stands on its own
const synonymOf = new Map<string, string>()
for (const [from, to] of Object.entries(decisions.synonyms))
  if (byPlain.has(plain(from))) synonymOf.set(plain(from), plain(to))
const skip = new Set(decisions.skip.map(plain))
const skippedGenera = new Set(genusFile.skip.map(plain))
const ownLabels = new Map(
  Object.entries(decisions.labels as unknown as Record<string, [string, string, string[]?]>).map(
    ([name, own]) => [plain(name), own],
  ),
)
const keep = new Set(decisions.keep.map(plain))
/** Where a curated synonym leads to is never merged away itself */
const decided = new Set(synonymOf.values())
const kept: string[] = []
const merged: string[] = []
for (const [key, entry] of byPlain) {
  if (synonymOf.has(key) || keep.has(key) || skip.has(key) || decided.has(key)) continue
  const accepted = entry.gbif?.accepted
  if (!accepted || accepted.rank !== 'SPECIES' || plain(accepted.canonicalName) === key) continue
  const found = byPlain.get(plain(accepted.canonicalName))
  const target = found?.gbif && found
  const share = target ? target.uses / (target.uses + entry.uses) : 0
  const own = labels(best(entry.items), entry.spelled[0]!, 'de').length > 0
  const note = `- ${written(entry)} (${entry.uses}): GBIF accepts ${accepted.scientificName} (${target?.uses ?? 0})`
  if (!target || share < MIN_SHARE || own) {
    if (enough(entry.count))
      kept.push(
        `${note}. Kept: ${own ? 'it has a German name and an item of its own' : 'mappers hardly use the accepted name'}`,
      )
  } else {
    synonymOf.set(key, plain(accepted.canonicalName))
    merged.push(note)
  }
}

const taxa: Taxon[] = []
const dropped: string[] = []
const oneReference: string[] = []
const noGerman: string[] = []
const curatedKeys = new Set(
  [...Object.keys(overrides), ...Object.keys(cultivarFile.cultivars)].map(plain),
)
for (const [key, entry] of byPlain) {
  if (synonymOf.has(key) || skip.has(key) || skippedGenera.has(key.split(' ')[0]!)) continue
  const synonyms = [...synonymOf]
    .filter(([, target]) => target === key)
    .map(([name]) => byPlain.get(name)!)
  const count = { ...entry.count }
  for (const name of synonyms) {
    count.de += name.count.de
    count.world += name.count.world
  }
  const uses = most(count)
  if (!enough(count) && !curatedKeys.has(key)) continue
  const item = best(entry.items)
  if (!entry.gbif || (!item && uses < 20)) {
    dropped.push(`- ${entry.spelled[0]} (${uses})`)
    continue
  }
  const latin = written(entry)
  if (!item) oneReference.push(`- ${latin} (${uses})`)
  const override = Object.entries(overrides).find(([name]) => plain(name) === key)?.[1]
  const own = ownLabels.get(key)
  // Wikidata has old scientific names among the labels ("Pyrus malus L."): no everyday name repeats an epithet
  const epithets = new Set([latin, ...synonyms.map(written)].map((name) => name.split(' ').at(-1)))
  const names = (lang: 'de' | 'en') =>
    unique([
      override?.[lang],
      ...(override?.[`${lang}Also`] ?? []),
      own?.[lang === 'de' ? 0 : 1],
      ...(lang === 'de' ? (own?.[2] ?? []) : []),
      ...labels(item, latin, lang),
      ...synonyms.flatMap((name) => labels(best(name.items), latin, lang)),
    ])
      .filter((name) => !/^[A-Z][a-z]+ [a-z]/.test(name) || !epithets.has(name.split(' ')[1]))
      .slice(0, 8)
      .map((name) => name[0]!.toUpperCase() + name.slice(1))
  const [de, en] = [names('de'), names('en')]
  if (!de.length) noGerman.push(`- ${latin} (${uses})`)
  taxa.push({
    latin,
    rank: 'species',
    uses,
    ...(item && { wikidata: item.id }),
    ...(override && { fruit: true as const }),
    names: { de, en },
    ...(synonyms.length && { synonyms: synonyms.map(written).sort() }),
  })
}

// --- genera: of the species above, and the ones used alone
const genusNames = genusFile.genera as unknown as Record<
  string,
  [string, string, string[]?, string[]?]
>
const genusSynonyms = Object.entries(genusFile.synonyms)
/** Other forms of the curated names: "Linden", "Walnussbaum", not "Weidenrinde" */
const forms = (item: Item | undefined, genus: string, lang: 'de' | 'en', own: string[]) =>
  labels(item, genus, lang).filter(
    (label) =>
      !/(rinde|holz)$/.test(label) &&
      own.some((name) => stem(label).startsWith(stem(name).slice(0, -1))),
  )
const stem = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z]/g, '')
for (const genus of new Set([
  ...taxa.map(({ latin }) => latin.split(' ')[0]!),
  ...Object.keys({ ...world.genus, ...usage.genus }).filter((name) =>
    enough({ de: usage.genus[name] ?? 0, world: world.genus[name] ?? 0 }),
  ),
])) {
  if (genusFile.skip.includes(genus) || genusSynonyms.some(([from]) => from === genus)) continue
  const synonyms = genusSynonyms.filter(([, to]) => to === genus).map(([from]) => from)
  const item = best(wikidata[genus] ?? [])
  const total = (counts: Record<string, number>) =>
    [genus, ...synonyms].reduce((sum, name) => sum + (counts[name] ?? 0), 0)
  const uses = most({ de: total(usage.genus), world: total(world.genus) })
  const match = gbif[genus]
  if (match?.matchType !== 'EXACT' || match.rank !== 'GENUS' || (!item && uses < 20)) {
    if (uses >= 20) dropped.push(`- ${genus} (${uses}, as genus)`)
    continue
  }
  if (
    (match.status === 'SYNONYM' && !genusFile.keep.includes(genus)) ||
    !['Magnoliopsida', 'Liliopsida', 'Pinopsida', 'Ginkgoopsida', 'Cycadopsida'].includes(
      match.class ?? '',
    )
  )
    // prettier-ignore
    throw new Error(`${genus} is no accepted plant genus: put it into skip or synonyms of genera.json`)
  const own = genusNames[genus]
  const names = (lang: 'de' | 'en') => {
    const curated = own ? [own[lang === 'de' ? 0 : 1], ...(own[lang === 'de' ? 2 : 3] ?? [])] : []
    return unique([...curated, ...forms(item, genus, lang, curated)]).slice(0, 6)
  }
  if (!own) noGerman.push(`- ${genus} (${uses}, genus)`)
  taxa.push({
    latin: genus,
    rank: 'genus',
    uses,
    ...(item && { wikidata: item.id }),
    names: { de: names('de'), en: names('en') },
    ...(synonyms.length && { synonyms }),
  })
}
// a tree with only `species` is one of the genus too
for (const taxon of taxa)
  if (taxon.rank === 'genus') {
    const below = taxa.filter((t) => t.rank === 'species' && t.latin.startsWith(`${taxon.latin} `))
    taxon.uses = Math.max(taxon.uses, below.reduce((sum, { uses }) => sum + uses, 0)) // prettier-ignore
  }
taxa.sort((a, b) => b.uses - a.uses || a.latin.localeCompare(b.latin))

// --- leaves: what the name says about them
const leafFile = (await Bun.file(`${ROOT}packages/data/curated/leaves.json`).json()) as Record<'typeOpen' | 'cycleOpen' | 'deciduous' | 'evergreen', string[]> // prettier-ignore
for (const name of [leafFile.typeOpen, leafFile.cycleOpen, leafFile.deciduous, leafFile.evergreen].flat())
  if (!taxa.some(({ latin }) => latin === name)) throw new Error(`curated/leaves.json: ${name} is not in the list`) // prettier-ignore
for (const taxon of taxa) {
  const genus = taxon.latin.split(' ')[0]!
  const { class: of, family } = gbif[genus] ?? gbif[taxon.latin] ?? ({} as Partial<Gbif>)
  // the species says more than its genus
  const cycleOf = (name: string) =>
    leafFile.cycleOpen.includes(name)
      ? 'open'
      : (['deciduous', 'evergreen'] as const).find((cycle) => leafFile[cycle].includes(name))
  const type =
    leafFile.typeOpen.includes(taxon.latin) || leafFile.typeOpen.includes(genus)
      ? undefined
      : of === 'Pinopsida'
        ? 'needleleaved'
        : of === 'Magnoliopsida' || of === 'Ginkgoopsida'
          ? 'broadleaved'
          : undefined
  const cycle =
    cycleOf(taxon.latin) ??
    cycleOf(genus) ??
    (of === 'Pinopsida' || family === 'Arecaceae' ? 'evergreen' : undefined)
  if (type) taxon.leafType = type
  if (cycle && cycle !== 'open') taxon.leafCycle = cycle
}

// --- cultivars
const known = new Map(taxa.map((taxon) => [plain(taxon.latin), taxon]))
const fold = (text: string) =>
  text
    .toLowerCase()
    .replaceAll('ß', 'ss')
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '')
const usedCultivars = new Map<string, number>()
for (const [pair, uses] of Object.entries(usage.cultivars)) {
  const [species, name] = pair.split('|') as [string, string]
  const key = `${synonymOf.get(plain(species)) ?? plain(species)}|${fold(name)}`
  usedCultivars.set(key, (usedCultivars.get(key) ?? 0) + uses)
}
const usesOf = (species: string, names: string[]) =>
  unique(names.map(fold)).reduce(
    (sum, name) => sum + (usedCultivars.get(`${plain(species)}|${name}`) ?? 0),
    0,
  )
const cultivars: Cultivar[] = []
const noSpecies: string[] = []
for (const [species, list] of [
  ...Object.entries(cultivarFile.cultivars as unknown as Record<string, (string | string[])[]>),
  ...Object.entries(fruitCultivarFile.add as Record<string, (string | string[])[]>),
]) {
  const taxon = known.get(plain(species))
  if (!taxon) {
    noSpecies.push(`- ${species}`)
    continue
  }
  for (const entry of list) {
    const [name, ...also] = [entry].flat() as [string, ...string[]]
    cultivars.push({
      species: taxon.latin,
      name,
      uses: usesOf(species, [name, ...also]),
      ...(also.length && { also }),
    })
  }
}
const seen = new Set(cultivars.map(({ species, name }) => `${species}|${fold(name)}`))
type Correction = { name?: string; also?: string[]; not?: string[] }
const correctedById = fruitCultivarFile.byId as Record<string, Correction>
const correctedByName = fruitCultivarFile.byName as Record<string, Record<string, Correction>>
const corrections = new Set<Correction>([
  ...Object.values(correctedById),
  ...Object.values(correctedByName).flatMap((names) => Object.values(names)),
])
const clean = (label: string) =>
  (/[‘'ʽ"„](.+)[’'“"]\s*$/.exec(label)?.[1] ?? label)
    .replace(/^(Malus|Pyrus|Prunus) \S+ /, '')
    .replace(/\s*\((Apfel|Birne|Kirsche|Pflaume|Apfelsorte|Birnensorte)\)$/, '')
    .trim()
for (const item of fruitCultivars) {
  const label = item.de ? clean(item.de) : item.en ? clean(item.en) : undefined
  if (
    !label ||
    /^Q\d+$|^(Zierapfel|Tafelapfel|Kochapfel|Mostapfel|Calville|Apfel|Birne)$/i.test(label)
  )
    continue
  const correction = correctedById[item.id] ?? correctedByName[item.species]?.[label]
  if (correction) corrections.delete(correction)
  const name = correction?.name ?? label
  const not = (correction?.not ?? []).map(fold)
  const also = unique([
    ...(correction?.also ?? []),
    label,
    item.en && clean(item.en),
    ...(item.also ?? []).map(clean),
  ])
    .filter(
      (other) =>
        fold(other) !== fold(name) &&
        !not.includes(fold(other)) &&
        other.length < 40 &&
        !/ x | × |^http|\d{2}/.test(other),
    )
    .slice(0, 10)
  const uses = usesOf(item.species, [name, ...also])
  if (!item.dewiki && !uses && !(item.de && item.links >= 2)) continue
  const key = `${item.species}|${fold(name)}`
  if (seen.has(key)) continue
  seen.add(key)
  cultivars.push({
    species: item.species,
    name,
    uses,
    wikidata: item.id,
    ...(also.length && { also }),
  })
}
if (corrections.size > 0)
  throw new Error(
    `curated/fruit-cultivars.json: not in Wikidata: ${JSON.stringify([...corrections])}`,
  )
// "Gala" is a cultivar, so it is not also another name of 'Royal Gala'
const ownNames = new Set(cultivars.map(({ species, name }) => `${species}|${fold(name)}`))
for (const cultivar of cultivars) {
  const own = cultivar.also?.filter((other) => !ownNames.has(`${cultivar.species}|${fold(other)}`))
  if (own?.length === cultivar.also?.length) continue
  if (own?.length) cultivar.also = own
  else delete cultivar.also
  cultivar.uses = usesOf(cultivar.species, [cultivar.name, ...(own ?? [])])
}
cultivars.sort(
  (a, b) =>
    a.species.localeCompare(b.species) || b.uses - a.uses || a.name.localeCompare(b.name, 'de'),
)

// --- how much of what is tagged today the data knows
const find = new Set([...known.keys(), ...synonymOf.keys()])
const coverage = (counts: Record<string, number>) => {
  const all = Object.values(counts).reduce((a, b) => a + b, 0)
  const found = Object.entries(counts).reduce(
    (sum, [name, uses]) => sum + (find.has(plain(name)) ? uses : 0),
    0,
  )
  return +(found / all).toFixed(4)
}
const cultivarKeys = new Set(
  cultivars.flatMap((c) =>
    [c.name, ...(c.also ?? [])].map((name) => `${plain(c.species)}|${fold(name)}`),
  ),
)
const missingCultivars = [...usedCultivars]
  .filter(([key]) => !cultivarKeys.has(key))
  .sort((a, b) => b[1] - a[1])
const cultivarTotal = [...usedCultivars.values()].reduce((a, b) => a + b, 0)
const cultivarCovered = cultivarTotal - missingCultivars.reduce((sum, [, uses]) => sum + uses, 0)
const stats = {
  genera: taxa.filter((t) => t.rank === 'genus').length,
  species: taxa.filter((t) => t.rank === 'species').length,
  cultivars: cultivars.length,
  speciesWithGerman: taxa.filter((t) => t.rank === 'species' && t.names.de?.length).length,
  speciesWithEnglish: taxa.filter((t) => t.rank === 'species' && t.names.en?.length).length,
  speciesWithTwoReferences: taxa.filter((t) => t.rank === 'species' && t.wikidata).length,
  coveredSpeciesTagsGermany: coverage(usage.species),
  coveredSpeciesTagsWorld: coverage(world.species),
  coveredCultivarTagsGermany: +(cultivarCovered / cultivarTotal).toFixed(4),
}

// --- the other languages: candidates of 3-names.ts, put right by packages/data/curated/names/<lang>.json
type Curated = {
  groups: Record<string, string[]>
  genera: Record<string, string[]>
  species: Record<string, string[]>
}
const inOsm = await read<Record<string, Record<'species' | 'genus', Record<string, number>>>>('names/in-osm.json') // prettier-ignore
const groups: Group[] = genusFile.groups.map((group) => ({ ...group, names: { ...group.names } }))
const languages: Record<string, { genera: number; species: number; coveredNamesInOsm: number }> = {}
const unknownNames: string[] = []
for (const lang of MORE_LANGS) {
  const candidates = await read<Record<string, Candidates>>(`names/${lang}.json`)
  const curated = (await Bun.file(`${ROOT}packages/data/curated/names/${lang}.json`).json()) as Curated // prettier-ignore
  for (const name of [...Object.keys(curated.genera), ...Object.keys(curated.species)])
    if (!known.has(plain(name))) throw new Error(`curated/names/${lang}.json: ${name} is not in the list`) // prettier-ignore
  for (const group of groups) if (curated.groups[group.id]?.length) group.names[lang] = curated.groups[group.id]! // prettier-ignore
  const byLatin: Record<string, string[]> = {}
  for (const { latin, rank, synonyms = [] } of taxa) {
    const own = curated[rank === 'genus' ? 'genera' : 'species'][latin]
    const { label, wiki, common = [], also = [] } = candidates[latin] ?? {}
    const scientific = [latin, ...synonyms].map(plain)
    const names =
      own ??
      (rank === 'genus'
        ? []
        : unique([wiki, label, ...common, ...also]).filter(
            (name): name is string =>
              !!name &&
              !scientific.includes(plain(name)) &&
              !isLatin(name, latin) &&
              !isScientific(name) &&
              !/[×(,;/]|\d|aceae$/.test(name) &&
              name.length < 45 &&
              (OWN_SCRIPT[lang]?.test(name) ?? true),
          ))
    if (names.length) byLatin[latin] = names.slice(0, 6).map((name) => name[0]!.toUpperCase() + name.slice(1)) // prettier-ignore
  }
  await Bun.write(`${ROOT}packages/data/src/generated/names/${lang}.ts`, `const names: Record<string, string[]> = ${JSON.stringify(byLatin)}\nexport default names\n`) // prettier-ignore
  const words = new Set([...Object.values(byLatin).flat(), ...groups.flatMap((group) => group.names[lang] ?? [])].map(sameName)) // prettier-ignore
  const used = Object.entries({ ...inOsm[lang]!.genus, ...inOsm[lang]!.species })
  const sum = (list: typeof used) => list.reduce((total, [, uses]) => total + uses, 0)
  const missing = used.filter(([name]) => !words.has(sameName(name)))
  const has = (rank: Taxon['rank']) => taxa.filter((t) => t.rank === rank && byLatin[t.latin]).length // prettier-ignore
  languages[lang] = { genera: has('genus'), species: has('species'), coveredNamesInOsm: +(1 - sum(missing) / sum(used)).toFixed(3) } // prettier-ignore
  unknownNames.push(...missing.slice(0, 12).map(([name, uses]) => `- ${lang}: ${name} (${uses})`))
}
section(
  'Names mappers write in the other languages that we do not know, the most used',
  unknownNames,
)
const data: Data = { dataUntil: usage.dataUntil, taxa, groups }
await Bun.write(`${ROOT}packages/data/src/generated/taxa.json`, JSON.stringify(data))
await Bun.write(`${ROOT}packages/data/src/generated/cultivars.json`, JSON.stringify(cultivars))
// the family tree of the preview page; editors do not need families, so they are not in the package
const families: Record<string, { class: string; genera: string[] }> = {}
for (const { latin } of taxa.filter(({ rank }) => rank === 'genus')) {
  const { family, class: of } = gbif[latin] ?? ({} as Partial<Gbif>)
  if (family && of) (families[family] ??= { class: of, genera: [] }).genera.push(latin)
}
await Bun.write(`${ROOT}apps/demo/src/generated/families.json`, JSON.stringify(families))
section('Names in use that the references do not know', dropped)
section('Species with one reference only (GBIF, no Wikidata item)', oneReference)
section('Species without a German name', noGerman)
section('GBIF accepts another name, and we keep the one in use', kept)
section('Synonyms that lead to the accepted name', merged)
section('Curated cultivars whose species is missing', noSpecies)
section(
  'Cultivars in use that we do not know, 10 uses or more',
  missingCultivars.filter(([, n]) => n >= 10).map(([key, n]) => `- ${key} (${n})`),
)
await Bun.write(
  `${ROOT}docs/review.md`,
  `# What to look at after a build\n\nWritten by \`scripts/4-build.ts\`; numbers in brackets are uses in OSM: worldwide (${world.dataUntil.slice(0, 10)}), or trees in Germany (${usage.dataUntil.slice(0, 10)}) where that is more.\n\n\`\`\`json\n${JSON.stringify({ ...stats, languages }, null, 2)}\n\`\`\`\n\n${report.join('\n')}`,
)
console.log(stats, languages)
