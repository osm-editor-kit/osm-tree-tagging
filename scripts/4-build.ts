/**
 * Joins usage, references and the curated names into the package's data. No network.
 *   bun scripts/4-build.ts
 * The rules, and why: docs/data.md. What to look at by hand after a build: docs/review.md (written here).
 */
import cultivarFile from '../packages/data/curated/cultivars.json'
import fruit from '../packages/data/curated/fruit.json'
import genusFile from '../packages/data/curated/genera.json'
import decisions from '../packages/data/curated/names.json'
import type { Cultivar, Data, Taxon } from '../packages/data/src/types.ts'
import { plain, ROOT, source } from './lib.ts'

const MIN_USES = 5
/** An accepted name that hardly any mapper uses does not replace the name they do use */
const MIN_SHARE = 0.2

type Gbif = {
  matchType: string
  status?: string
  scientificName?: string
  canonicalName?: string
  rank?: string
  class?: string
  accepted?: { rank: string; scientificName: string; canonicalName: string }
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
type Name = { spelled: string[]; uses: number; gbif?: Gbif; items: Item[] }
const byPlain = new Map<string, Name>()
for (const [name, uses] of [
  ...Object.entries(usage.species),
  ...Object.keys(gbif)
    .filter((n) => n.includes(' '))
    .map((n) => [n, 0] as const),
]) {
  const entry = byPlain.get(plain(name)) ?? { spelled: [], uses: 0, items: [] }
  byPlain.set(plain(name), entry)
  if (!entry.spelled.includes(name)) entry.spelled.push(name)
  entry.uses += uses
  if (gbif[name]?.matchType === 'EXACT') entry.gbif = gbif[name]
}
for (const [name, items] of Object.entries(wikidata)) {
  if (!name.includes(' ')) continue
  const entry = byPlain.get(plain(name)) ?? { spelled: [name], uses: 0, items: [] }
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
  const hybrid = [entry.gbif?.scientificName, best(entry.items)?.name].some((text) =>
    text?.includes('×'),
  )
  return `${genus![0]!.toUpperCase()}${genus!.slice(1)} ${hybrid ? '× ' : ''}${epithet}`
}
/** Families, and names of other languages that Wikidata has under German and English */
const FOREIGN = /aceae$|gewächse?$|[^\u0020-\u007eäöüÄÖÜßéè’]|^(alisier|arbre|saule|sorbier) /i
const labels = (item: Item | undefined, latin: string, lang: 'de' | 'en') => {
  const all = unique([
    item?.[lang],
    ...(item?.[`${lang}Common`] ?? []),
    ...(item?.[`${lang}Also`] ?? []),
  ])
  const rejected = (decisions.reject as Record<string, string[]>)[latin] ?? []
  return all.filter(
    (label) =>
      !rejected.includes(label) &&
      !FOREIGN.test(label) &&
      !isLatin(label, latin) &&
      !/[×(]|^[A-Z]\. /.test(label) &&
      label.length < 45,
  )
}

// --- synonyms go to the accepted species, unless the name in use stands on its own
const synonymOf = new Map<string, string>()
for (const [from, to] of Object.entries(decisions.synonyms))
  if (byPlain.has(plain(from))) synonymOf.set(plain(from), plain(to))
const skip = new Set(decisions.skip.map(plain))
const ownLabels = new Map(
  Object.entries(decisions.labels as unknown as Record<string, [string, string, string[]?]>).map(
    ([name, own]) => [plain(name), own],
  ),
)
const keep = new Set(decisions.keep.map(plain))
const kept: string[] = []
const merged: string[] = []
for (const [key, entry] of byPlain) {
  if (synonymOf.has(key) || keep.has(key)) continue
  const accepted = entry.gbif?.accepted
  if (!accepted || accepted.rank !== 'SPECIES' || plain(accepted.canonicalName) === key) continue
  const target = byPlain.get(plain(accepted.canonicalName))
  const share = target ? target.uses / (target.uses + entry.uses) : 0
  const own = labels(best(entry.items), entry.spelled[0]!, 'de').length > 0
  const note = `- ${written(entry)} (${entry.uses}): GBIF accepts ${accepted.scientificName} (${target?.uses ?? 0})`
  if (!target || share < MIN_SHARE || own) {
    if (entry.uses >= MIN_USES)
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
  if (synonymOf.has(key) || skip.has(key)) continue
  const synonyms = [...synonymOf]
    .filter(([, target]) => target === key)
    .map(([name]) => byPlain.get(name)!)
  const uses = entry.uses + synonyms.reduce((sum, name) => sum + name.uses, 0)
  if (uses < MIN_USES && !curatedKeys.has(key)) continue
  const item = best(entry.items)
  if (!entry.gbif || (!item && uses < 20)) {
    if (uses >= MIN_USES) dropped.push(`- ${entry.spelled[0]} (${uses})`)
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
  const [de, en] = [names('de'), names('en')]
  if (!de.length) noGerman.push(`- ${latin} (${uses})`)
  taxa.push({
    latin,
    rank: 'species',
    uses,
    ...(item && { wikidata: item.id }),
    ...(override && { fruit: true as const }),
    de,
    en,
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
  ...Object.keys(usage.genus).filter((name) => usage.genus[name]! >= MIN_USES),
])) {
  if (genusFile.skip.includes(genus) || genusSynonyms.some(([from]) => from === genus)) continue
  const synonyms = genusSynonyms.filter(([, to]) => to === genus).map(([from]) => from)
  const item = best(wikidata[genus] ?? [])
  const uses = [genus, ...synonyms].reduce((sum, name) => sum + (usage.genus[name] ?? 0), 0)
  const match = gbif[genus]
  if (match?.matchType !== 'EXACT' || match.rank !== 'GENUS' || (!item && uses < 20)) {
    if (uses >= 20) dropped.push(`- ${genus} (${uses}, as genus)`)
    continue
  }
  if (
    match.status === 'SYNONYM' ||
    !['Magnoliopsida', 'Liliopsida', 'Pinopsida', 'Ginkgoopsida'].includes(match.class ?? '')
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
    de: names('de'),
    en: names('en'),
    ...(synonyms.length && { synonyms }),
  })
}
taxa.sort((a, b) => b.uses - a.uses || a.latin.localeCompare(b.latin))

// --- cultivars
const known = new Map(taxa.map((taxon) => [plain(taxon.latin), taxon]))
const fold = (text: string) =>
  text
    .toLowerCase()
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
for (const [species, list] of Object.entries(
  cultivarFile.cultivars as unknown as Record<string, (string | string[])[]>,
)) {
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
const seen = new Set<string>()
const clean = (label: string) =>
  (/[‘'ʽ"„](.+)[’'“"]\s*$/.exec(label)?.[1] ?? label)
    .replace(/^(Malus|Pyrus|Prunus) \S+ /, '')
    .replace(/\s*\((Apfel|Birne|Kirsche|Pflaume|Apfelsorte|Birnensorte)\)$/, '')
    .trim()
for (const item of fruitCultivars) {
  const name = item.de ? clean(item.de) : item.en ? clean(item.en) : undefined
  if (
    !name ||
    /^Q\d+$|^(Zierapfel|Tafelapfel|Kochapfel|Mostapfel|Calville|Apfel|Birne)$/i.test(name)
  )
    continue
  const also = unique([item.en && clean(item.en), ...(item.also ?? []).map(clean)])
    .filter(
      (other) =>
        fold(other) !== fold(name) && other.length < 40 && !/ x | × |^http|\d{2}/.test(other),
    )
    .slice(0, 8)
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
cultivars.sort(
  (a, b) =>
    a.species.localeCompare(b.species) || b.uses - a.uses || a.name.localeCompare(b.name, 'de'),
)

// --- how much of what is tagged today the data knows
const find = new Set([...known.keys(), ...synonymOf.keys()])
const total = Object.values(usage.species).reduce((a, b) => a + b, 0)
const covered = Object.entries(usage.species).reduce(
  (sum, [name, uses]) => sum + (find.has(plain(name)) ? uses : 0),
  0,
)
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
  speciesWithGerman: taxa.filter((t) => t.rank === 'species' && t.de.length).length,
  speciesWithEnglish: taxa.filter((t) => t.rank === 'species' && t.en.length).length,
  speciesWithTwoReferences: taxa.filter((t) => t.rank === 'species' && t.wikidata).length,
  coveredSpeciesTags: +(covered / total).toFixed(4),
  coveredCultivarTags: +(cultivarCovered / cultivarTotal).toFixed(4),
}
const data: Data = { region: 'de', dataUntil: usage.dataUntil, taxa, groups: genusFile.groups }
await Bun.write(`${ROOT}packages/data/src/generated/taxa.json`, JSON.stringify(data))
await Bun.write(`${ROOT}packages/data/src/generated/cultivars.json`, JSON.stringify(cultivars))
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
  `# What to look at after a build\n\nWritten by \`scripts/4-build.ts\`; numbers in brackets are trees in Germany (${usage.dataUntil.slice(0, 10)}).\n\n\`\`\`json\n${JSON.stringify(stats, null, 2)}\n\`\`\`\n\n${report.join('\n')}`,
)
console.log(stats)
