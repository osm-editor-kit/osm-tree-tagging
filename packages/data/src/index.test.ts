import { describe, expect, test } from 'bun:test'
import {
  bySpecies,
  CULTIVARS,
  editsFor,
  freeEdits,
  GROUPS,
  kindInName,
  type Hit,
  type Lang,
  LANGS,
  loadedLangs,
  loadNames,
  MORE_LANGS,
  leafConflicts,
  leafEdits,
  leavesOf,
  nameOf,
  readTags,
  searchTrees,
  type Tags,
  TAXA,
  taxonByName,
  cultivarEdit,
  withLeaves,
} from './index.ts'

const latin = ({ choice }: Hit) =>
  choice.kind === 'taxon'
    ? choice.taxon.latin
    : choice.kind === 'group'
      ? `group:${choice.group.id}`
      : `${choice.cultivar.species} '${choice.cultivar.name}'`
const found = (text: string, lang: Lang = 'de') => searchTrees(text, { lang }).map(latin)
/** The tags after a choice */
function after(tags: Tags, text: string, lang: Lang = 'de') {
  const next: Record<string, string | undefined> = { ...tags }
  for (const { key, value } of editsFor(tags, searchTrees(text, { lang })[0]!.choice, lang))
    next[key] = value
  return Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined))
}

describe('the data', () => {
  test('one entry per name, every species has its genus, every cultivar its species', () => {
    expect(new Set(TAXA.map((t) => t.latin)).size).toBe(TAXA.length)
    for (const taxon of TAXA) {
      expect(taxon.latin).toMatch(/^[A-Z][a-z]+( (× )?[a-z-]+)?$/)
      if (taxon.rank === 'species')
        expect(taxonByName(taxon.latin.split(' ')[0]!)?.rank).toBe('genus')
      for (const synonym of taxon.synonyms ?? []) expect(taxonByName(synonym)).toBe(taxon)
    }
    for (const cultivar of CULTIVARS) {
      expect(taxonByName(cultivar.species)?.latin).toBe(cultivar.species)
      expect(cultivar.name).not.toMatch(/^['‘"]|['’"]$|^s |^spec/)
    }
    for (const group of GROUPS) expect(taxonByName(group.genus)?.rank).toBe('genus')
  })
  test('no everyday word became a genus', () => {
    for (const word of ['Apfel', 'Linde', 'Kastanie', 'Oak', 'Domestica'])
      expect(taxonByName(word)).toBeUndefined()
  })
  test('the curated fruit trees have a name in both languages', () => {
    const fruit = TAXA.filter((t) => t.fruit)
    expect(fruit.length).toBe(30)
    for (const taxon of fruit)
      expect([taxon.names.de?.[0], taxon.names.en?.[0]]).not.toContain(undefined)
  })
})

describe('search', () => {
  test.each([
    ['Kirsche', 'group:cherry'],
    ['kirschbaum', 'group:cherry'],
    ['Süßkirsche', 'Prunus avium'],
    ['susskirsche', 'Prunus avium'],
    ['Sauerkirsche', 'Prunus cerasus'],
    ['Apfel', 'Malus'],
    ['Birne', 'Pyrus'],
    ['Zwetschge', 'group:zwetschge'],
    ['Mirabelle', 'group:mirabelle'],
    ['Walnuss', 'Juglans'],
    ['Quitte', 'Cydonia'],
    ['Linde', 'Tilia'],
    ['Winterlinde', 'Tilia cordata'],
    ['winter-linde', 'Tilia cordata'],
    ['Prunus av', 'Prunus avium'],
    ['Tilia x europaea', 'Tilia × europaea'],
    ['Platanus acerifolia', 'Platanus × hispanica'],
    ['Burlat', "Prunus avium 'Burlat'"],
    ['Boskoop', "Malus domestica 'Boskoop'"],
    ['Schöner aus Boskoop', "Malus domestica 'Boskoop'"],
    ['Roter Boskoop', "Malus domestica 'Roter Boskoop'"],
    ['Kaiser Wilhelm', "Malus domestica 'Kaiser Wilhelm'"],
    ['Peter Broich', "Malus domestica 'Kaiser Wilhelm'"],
    ['Gute Luise', "Pyrus communis 'Gute Luise'"],
    ['Napoleonskirsche', "Prunus avium 'Große Prinzessin'"],
  ])('%s → %s first', (text, expected) => expect(found(text)[0]).toBe(expected))
  test('a word for several trees offers them all', () => {
    expect(found('Kirsche')).toEqual(expect.arrayContaining(['Prunus avium', 'Prunus cerasus']))
    expect(found('Kastanie')).toEqual(
      expect.arrayContaining(['Aesculus', 'Castanea', 'Castanea sativa', 'Aesculus hippocastanum']),
    )
  })
  test('compounds count as the kind they end with', () => {
    expect(found('Linde').slice(0, 5)).toContain('Tilia cordata')
  })
  test('English', () => {
    expect(found('cherry', 'en')[0]).toBe('group:cherry')
    expect(found('sweet cherry', 'en')[0]).toBe('Prunus avium')
    expect(found('oak', 'en')[0]).toBe('Quercus')
  })
  test('within a species only its cultivars, within a genus only its species', () => {
    const avium = taxonByName('Prunus avium')!
    expect(searchTrees('', { lang: 'de', within: avium, limit: 99 }).length).toBe(
      bySpecies('Prunus avium').length,
    )
    expect(searchTrees('', { lang: 'de', within: taxonByName('Tilia')! }).map(latin)).toContain(
      'Tilia cordata',
    )
  })
  test('nothing for nonsense', () => expect(found('xyzzy')).toEqual([]))
})

describe('writing', () => {
  const tree = { natural: 'tree' }
  test('as much as one knows, and no more', () => {
    expect(after(tree, 'Kirsche')).toEqual({
      natural: 'tree',
      genus: 'Prunus',
      'genus:de': 'Kirsche',
    })
    expect(after(tree, 'cherry', 'en')).toEqual({
      natural: 'tree',
      genus: 'Prunus',
      'genus:en': 'Cherry',
    })
    expect(after(tree, 'Linde')).toEqual({ natural: 'tree', genus: 'Tilia' })
    expect(after(tree, 'Süßkirsche')).toEqual({
      natural: 'tree',
      genus: 'Prunus',
      species: 'Prunus avium',
    })
    expect(after(tree, 'Burlat')).toEqual({
      natural: 'tree',
      genus: 'Prunus',
      species: 'Prunus avium',
      'taxon:cultivar': 'Burlat',
    })
  })
  test('from the group to the species: its name for the genus goes', () => {
    expect(after(after(tree, 'Kirsche'), 'Süßkirsche')).toEqual({
      natural: 'tree',
      genus: 'Prunus',
      species: 'Prunus avium',
    })
  })
  test('another species: what described the old one goes with it or is put right', () => {
    const lime = {
      natural: 'tree',
      height: '12',
      genus: 'Tilia',
      'genus:de': 'Linde',
      species: 'Tilia cordata',
      'species:de': 'Winter-Linde',
      'species:wikidata': 'Q158776',
      'species:wikipedia': 'de:Winterlinde',
      'taxon:cultivar': 'Greenspire',
    }
    expect(after(lime, 'Süßkirsche')).toEqual({
      natural: 'tree',
      height: '12',
      genus: 'Prunus',
      species: 'Prunus avium',
      'species:de': 'Süßkirsche',
      'species:wikidata': 'Q165137',
    })
  })
  test('a cultivar added to a species leaves the other tags alone', () => {
    const cherry = {
      genus: 'Prunus',
      species: 'Prunus avium',
      'species:de': 'Vogel-Kirsche',
      'species:wikidata': 'Q165137',
      'species:fr': 'Merisier',
    }
    expect(after(cherry, 'Burlat')).toEqual({ ...cherry, 'taxon:cultivar': 'Burlat' })
  })
  test('another spelling of the same species is put right, the rest stays', () => {
    const plane = {
      species: 'Platanus x acerifolia',
      'species:de': 'Platane',
      'taxon:cultivar': 'Huissen',
    }
    expect(after(plane, 'Platanus hispanica')).toEqual({
      genus: 'Platanus',
      species: 'Platanus × hispanica',
      'species:de': 'Platane',
      'taxon:cultivar': 'Huissen',
    })
  })
  test('taxon is kept in step where it is used, never added', () => {
    expect(after({ taxon: 'Prunus spec.' }, 'Burlat').taxon).toBe("Prunus avium 'Burlat'")
  })
  test('the same choice twice changes nothing', () => {
    for (const text of ['Kirsche', 'Linde', 'Süßkirsche', 'Burlat'])
      expect(
        editsFor(after(tree, text), searchTrees(text, { lang: 'de' })[0]!.choice, 'de'),
      ).toEqual([])
  })
  test('removing takes every key of the kind, and nothing else', () => {
    const tags = {
      natural: 'tree',
      leaf_type: 'broadleaved',
      genus: 'Tilia',
      'species:de': 'Winterlinde',
      'taxon:cultivar': 'X',
    }
    expect(
      editsFor(tags, undefined, 'de')
        .map(({ key }) => key)
        .sort(),
    ).toEqual(['genus', 'species:de', 'taxon:cultivar'])
  })
  test('unknown names: a Latin one is taken, anything else is not', () => {
    expect(freeEdits({}, 'Prunus incisa')).toEqual([
      { key: 'genus', value: 'Prunus' },
      { key: 'species', value: 'Prunus incisa' },
    ])
    expect(freeEdits({}, 'Krummer Baum')).toEqual([])
    for (const text of ['baum', 'Kirsche', 'Grosse linde', 'Kirsche rot']) {
      expect(freeEdits({}, text)).toEqual([])
    }
    expect(cultivarEdit({ species: 'Malus domestica', genus: 'Malus' }, "'Omas Apfel'")).toEqual([
      { key: 'taxon:cultivar', value: 'Omas Apfel' },
    ])
  })
})

describe('reading', () => {
  test.each([
    [{ species: "Tilia cordata 'Greenspire'" }, 'Tilia cordata', 'Greenspire'],
    [{ species: "Crataegus laevigata 'Paul's Scarlet'" }, 'Crataegus laevigata', "Paul's Scarlet"],
    [
      { genus: 'Tilia', species: 'Tilia x europaea', 'taxon:cultivar': "'Pallida'" },
      'Tilia × europaea',
      'Pallida',
    ],
    [{ taxon: 'Prunus spec.' }, 'Prunus', undefined],
    [{ taxon: 'Tilia cordata cv. Greenspire' }, 'Tilia cordata', 'Greenspire'],
    [{ taxon: 'Tilia cordata cv. ‘Rancho’' }, 'Tilia cordata', 'Rancho'],
    [{ taxon: 'Pyrus calleryana cv.' }, 'Pyrus calleryana', undefined],
    [
      { species: 'Tilia × europea', 'taxon:cultivar': 'Pallida', 'taxon:de': 'Kaiserlinde' },
      'Tilia × europaea',
      'Pallida',
    ],
    [{ genus: 'Prunus', species: 'Prunus' }, 'Prunus', undefined],
  ] as [Tags, string, string | undefined][])('%j', (tags, name, cultivar) => {
    const reading = readTags(tags)
    expect([reading.taxon?.latin, reading.cultivar]).toEqual([name, cultivar])
  })
  test('a Wikidata id alone', () => {
    expect(readTags({ 'species:wikidata': 'Q165137' }).taxon?.latin).toBe('Prunus avium')
    expect(readTags({ 'taxon:wikidata': 'Q165137' }).taxon?.latin).toBe('Prunus avium')
  })
  test('what says the cultivar in other words goes with it, and stays with it', () => {
    const tags: Tags = {
      genus: 'Tilia',
      species: 'Tilia × europaea',
      taxon: "Tilia × europaea 'Pallida'",
      'taxon:cultivar': 'Pallida',
      'taxon:de': 'Kaiserlinde',
      'cultivar:wikidata': 'Q1',
    }
    expect(cultivarEdit(tags, 'Pallida')).toEqual([])
    expect(after(tags, 'Winterlinde')).toMatchObject({ taxon: 'Tilia cordata' })
    for (const key of ['taxon:cultivar', 'taxon:de', 'cultivar:wikidata'])
      expect(after(tags, 'Winterlinde')).not.toHaveProperty([key])
  })
  test('the everyday name of a group', () => {
    expect(readTags({ genus: 'Prunus', 'genus:de': 'Kirschbaum' }).group?.id).toBe('cherry')
    expect(readTags({ genus: 'Prunus' }).group).toBeUndefined()
  })
})

describe('the kind of tree in `name`', () => {
  const moved = (tags: Tags) => {
    const edits = kindInName({ natural: 'tree', ...tags })
    return edits && Object.fromEntries(edits.map(({ key, value }) => [key, value]))
  }
  test('moves to its own tags', () => {
    expect(moved({ name: 'Linde' })).toEqual({
      name: undefined,
      genus: 'Tilia',
      leaf_type: 'broadleaved',
      leaf_cycle: 'deciduous',
    })
    expect(moved({ name: 'Picea glauca' })).toMatchObject({ species: 'Picea glauca' })
    expect(moved({ name: 'Kirsche' })).toMatchObject({ genus: 'Prunus', 'genus:de': 'Kirsche' })
    expect(moved({ name: 'Winterlinde', genus: 'Tilia' })).toMatchObject({
      species: 'Tilia cordata',
    })
  })
  test('only goes where the tags say it already', () => {
    expect(moved({ name: 'Linde', species: 'Tilia cordata' })).toEqual({ name: undefined })
    expect(moved({ name: 'Eiche', genus: 'Quercus' })).toEqual({ name: undefined })
  })
  test('a name of its own, a contradiction and other things stay', () => {
    for (const name of ['Friedenseiche', 'Dicke Eiche', 'Big Tree', 'Naturdenkmal'])
      expect(moved({ name })).toBeUndefined()
    expect(moved({ name: 'Linde', genus: 'Quercus' })).toBeUndefined()
    expect(moved({ name: 'Winterlinde', species: 'Tilia platyphyllos' })).toBeUndefined()
    expect(moved({ name: 'Linde', natural: 'peak' })).toBeUndefined()
  })
})

describe('worldwide', () => {
  test.each([
    ['Kokospalme', 'Cocos'],
    ['Coconut', 'Cocos'],
    ['Avocado', 'Persea'],
    ['Aleppo-Kiefer', 'Pinus halepensis'],
    ['Coast Live Oak', 'Quercus agrifolia'],
    ['Leyland cypress', 'Cupressus × leylandii'],
    ['Camphora officinarum', 'Cinnamomum camphora'],
    ['Jacaranda', 'Jacaranda'],
  ])('%s', (text, first) => {
    expect(found(text)[0]).toBe(first)
  })
  test('a palm is many trees: no single one is what the word means', () => {
    const hits = searchTrees('Palme', { lang: 'de', limit: 6 })
    expect(hits.length).toBe(6)
    expect(hits.every(({ name }) => name.toLowerCase().endsWith('palme'))).toBe(true)
  })
  test('no crops, garden shrubs or animals', () => {
    for (const name of ['Ananas comosus', 'Agave americana', 'Ciconia ciconia', 'Humulus lupulus'])
      expect(taxonByName(name)).toBeUndefined()
  })
  test('old names that meant several trees are not turned into one of them', () => {
    for (const name of ['Ulmus campestris', 'Crataegus oxyacantha', 'Tabebuia pentaphylla'])
      expect(taxonByName(name)).toBeUndefined()
  })
  test('every name stands once', () => {
    expect(new Set(TAXA.map((taxon) => taxon.latin.replace('× ', ''))).size).toBe(TAXA.length)
  })
})

describe('found by the review of December 2026', () => {
  const apply = (tags: Tags, edits: { key: string; value: string | undefined }[]) =>
    Object.fromEntries(
      Object.entries({ ...tags, ...Object.fromEntries(edits.map((e) => [e.key, e.value])) }).filter(
        ([, value]) => value !== undefined,
      ),
    )
  const pick = (tags: Tags, name: string) =>
    apply(tags, editsFor(tags, { kind: 'taxon', taxon: taxonByName(name)! }, 'de'))

  test('a label of the search is never a value', () => {
    const lime = { genus: 'Tilia', 'genus:de': 'Linde', 'genus:en': 'Lime' }
    expect(pick(lime, 'Prunus avium')).toEqual({ genus: 'Prunus', species: 'Prunus avium' })
    expect(pick(lime, 'Sorbus aucuparia')).toEqual({ genus: 'Sorbus', species: 'Sorbus aucuparia' })
    expect(pick(lime, 'Quercus robur')).toMatchObject({ 'genus:de': 'Eiche', 'genus:en': 'Oak' })
  })
  test('"Kirsche" does not stay on a plum', () => {
    const cherry = { genus: 'Prunus', 'genus:de': 'Kirsche', species: 'Prunus avium' }
    expect(pick(cherry, 'Prunus domestica')).toEqual({
      genus: 'Prunus',
      species: 'Prunus domestica',
    })
    expect(pick(cherry, 'Prunus avium')).toEqual(cherry)
  })
  test('a cultivar noted beside the genus stays, unless it is of another species', () => {
    const tags = { genus: 'Malus', 'taxon:cultivar': 'Boskoop' }
    expect(pick(tags, 'Malus domestica')).toEqual({ ...tags, species: 'Malus domestica' })
    expect(pick(tags, 'Malus')).toEqual(tags)
    expect(pick({ ...tags, 'taxon:cultivar': 'Elstar' }, 'Malus sylvestris')).toEqual({
      genus: 'Malus',
      species: 'Malus sylvestris',
    })
    expect(pick({ genus: 'Malus', species: 'Malus domestica', 'taxon:cultivar': 'Boskoop' }, 'Malus')).toEqual({ genus: 'Malus' }) // prettier-ignore
  })
  test('what cannot be looked for finds nothing', () => {
    for (const text of ['дуб', '桜', '?', '-'])
      expect(searchTrees(text, { lang: 'de' })).toEqual([])
  })
  test('"sp." is the genus', () => {
    for (const text of ['Prunus sp.', 'Prunus spec', 'Prunus species', 'Prunus cv.']) {
      expect(freeEdits({}, text)).toEqual([])
      expect(found(text)[0]).toBe('Prunus')
    }
    expect(found('Malus sp.')[0]).toBe('Malus')
  })
  test('a typed scientific name keeps what is still true', () => {
    const cherry = { genus: 'Prunus', species: 'Prunus incisa', 'species:de': 'Fuji-Kirsche', 'taxon:cultivar': 'Kojou-no-mai', taxon: 'Prunus incisa' } // prettier-ignore
    expect(freeEdits(cherry, 'Prunus incisa')).toEqual([])
    const lime = { genus: 'Tilia', 'genus:de': 'Linde', taxon: 'Tilia' }
    expect(apply(lime, freeEdits(lime, 'Tilia mongolica'))).toEqual({
      genus: 'Tilia',
      'genus:de': 'Linde',
      species: 'Tilia mongolica',
      taxon: 'Tilia mongolica',
    })
    expect(apply({}, freeEdits({}, 'Platanus acerifolia')).species).toBe(
      taxonByName('Platanus acerifolia')!.latin,
    )
  })
  test('no beetles, no split genera', () => {
    for (const name of ['Tillia', 'Tilius', 'Columella']) expect(taxonByName(name)).toBeUndefined()
    expect(taxonByName('Cerasus')?.latin).toBe('Prunus')
  })
  test.each([
    ['Kastanie', 'Aesculus'],
    ['Edelkastanie', 'Castanea'],
    ['Blutbuche', "Fagus sylvatica 'Purpurea'"],
    ['Kugelahorn', "Acer platanoides 'Globosum'"],
    ['Säuleneiche', "Quercus robur 'Fastigiata'"],
    ['Kugelrobinie', "Robinia pseudoacacia 'Umbraculifera'"],
    ['Suesskirsche', 'Prunus avium'],
    ["Tilia cordata 'Greenspire'", "Tilia cordata 'Greenspire'"],
    ['Winterlinde Greenspire', "Tilia cordata 'Greenspire'"],
  ])('%s', (text, first) => {
    expect(found(text)[0]).toBe(first)
  })
  test('Blutahorn is a Norway maple, Obstbaum is not a stone fruit', () => {
    expect(found('Blutahorn').every((hit) => hit.startsWith('Acer platanoides'))).toBe(true)
    expect(found('Obstbaum')).toEqual([])
  })
})

describe('other languages', () => {
  test('are not there before they are asked for', () => {
    expect(loadedLangs()).toEqual(['de', 'en'])
    expect(searchTrees('дуб', { lang: 'ru' })).toEqual([])
    // the old name is wrong then, and there is no better one
    expect(
      editsFor({ species: 'Prunus avium', 'species:it': 'Ciliegio' }, { kind: 'taxon', taxon: taxonByName('Malus domestica')! }, 'de'), // prettier-ignore
    ).toContainEqual({ key: 'species:it', value: undefined })
  })
  test('every language knows the genera and species of its files, and nothing in Latin', async () => {
    await Promise.all(MORE_LANGS.map(loadNames))
    expect(loadedLangs()).toEqual([...LANGS])
    for (const lang of MORE_LANGS) {
      expect(TAXA.filter((taxon) => taxon.names[lang]?.length).length).toBeGreaterThan(200)
      for (const taxon of TAXA)
        for (const name of taxon.names[lang] ?? []) expect(name.trim()).toBe(name)
    }
  })
  test.each([
    ['fr', 'Cerisier', 'group:cherry'],
    ['fr', 'Érable', 'Acer'],
    ['fr', 'erable champetre', 'Acer campestre'],
    ['it', 'Quercia', 'Quercus'],
    ['es', 'Cerezo', 'group:cherry'],
    ['pt', 'Oliveira', 'Olea'],
    ['pl', 'Dąb', 'Quercus'],
    ['pl', 'lipa drobnolistna', 'Tilia cordata'],
    ['ru', 'дуб', 'Quercus'],
    ['ru', 'Берёза', 'Betula'],
    ['ru', 'береза', 'Betula'],
    ['ja', '桜', 'group:flowering-cherry'],
    ['ja', 'さくら', 'group:flowering-cherry'],
    ['ja', 'ソメイヨシノ', 'Prunus × yedoensis'],
    ['nl', 'Zomereik', 'Quercus robur'],
    ['no', 'Bjørk', 'Betula'],
    ['fi', 'Metsävaahtera', 'Acer platanoides'],
    ['ro', 'Stejar', 'Quercus'],
  ] as [Lang, string, string][])('%s: %s → %s', (lang, text, first) => {
    expect(found(text, lang)[0]).toBe(first)
  })
  test('a group is written in the language it was found in', () => {
    const [hit] = searchTrees('Cerisier', { lang: 'en', also: LANGS })
    expect([hit!.name, hit!.lang]).toEqual(['Cherry', 'fr'])
    expect(editsFor({}, hit!.choice, hit!.lang!)).toContainEqual({ key: 'genus:fr', value: 'Cerisier' }) // prettier-ignore
  })
  test('a name in the tags is put right in every language that is there', () => {
    const maple = { genus: 'Acer', species: 'Acer campestre', 'species:fr': 'Érable champêtre' }
    const oak = taxonByName('Quercus robur')!
    expect(editsFor(maple, { kind: 'taxon', taxon: oak }, 'fr')).toContainEqual({ key: 'species:fr', value: nameOf(oak, 'fr') }) // prettier-ignore
  })
})

test('an empty cultivar takes the old one out of every tag', () => {
  const tags = { genus: 'Quercus', species: "Quercus rubra 'Aurea'", taxon: "Quercus rubra 'Aurea'", 'taxon:cultivar': 'Aurea' } // prettier-ignore
  expect(cultivarEdit(tags, '')).toEqual([
    { key: 'species', value: 'Quercus rubra' },
    { key: 'taxon', value: 'Quercus rubra' },
    { key: 'taxon:cultivar', value: undefined },
  ])
})

describe('leaves', () => {
  test.each([
    [{ species: 'Prunus avium' }, 'broadleaved', 'deciduous'],
    [{ species: 'Prunus laurocerasus' }, 'broadleaved', 'evergreen'],
    [{ species: 'Larix decidua' }, 'needleleaved', 'deciduous'],
    [{ genus: 'Pinus' }, 'needleleaved', 'evergreen'],
    [{ species: "Tilia x europaea 'Pallida'" }, 'broadleaved', 'deciduous'],
    // the genus does not say: there are evergreen oaks and cherries
    [{ genus: 'Quercus' }, 'broadleaved', undefined],
    [{ genus: 'Prunus' }, 'broadleaved', undefined],
    [{ species: 'Fraxinus uhdei' }, 'broadleaved', undefined],
    // mappers tag palms in two ways
    [{ genus: 'Phoenix' }, undefined, 'evergreen'],
    // not in the list, but a lime: the leaves of the genus, not its winter
    [{ genus: 'Tilia', species: 'Tilia insularis' }, 'broadleaved', undefined],
    [{ natural: 'tree' }, undefined, undefined],
  ] as [Tags, string | undefined, string | undefined][])('%j', (tags, type, cycle) => {
    const { leaf_type, leaf_cycle } = leavesOf(tags)
    expect([leaf_type, leaf_cycle]).toEqual([type, cycle])
  })
  test('what contradicts the name is found and corrected, what is missing added', () => {
    const cherry = { genus: 'Prunus', species: 'Prunus avium' }
    expect(leafConflicts({ ...cherry, leaf_type: 'needleleaved' })).toEqual(['leaf_type'])
    expect(leafEdits({ ...cherry, leaf_type: 'needleleaved' })).toEqual([
      { key: 'leaf_type', value: 'broadleaved' },
      { key: 'leaf_cycle', value: 'deciduous' },
    ])
    // a dead tree, a mild winter
    expect(leafEdits({ ...cherry, leaf_type: 'leafless', leaf_cycle: 'semi_deciduous' })).toEqual(
      [],
    )
  })
  const chosen = (tags: Tags, name: string) =>
    withLeaves(tags, editsFor(tags, { kind: 'taxon', taxon: taxonByName(name)! }, 'de'))
  const larch = { genus: 'Larix', leaf_type: 'needleleaved', leaf_cycle: 'deciduous' }
  test('another tree brings its leaves, and takes along what followed from the old name', () => {
    expect(chosen(larch, 'Picea abies')).toContainEqual({ key: 'leaf_cycle', value: 'evergreen' })
    expect(chosen(larch, 'Quercus')).toEqual([
      { key: 'genus', value: 'Quercus' },
      { key: 'leaf_type', value: 'broadleaved' },
      { key: 'leaf_cycle', value: undefined },
    ])
  })
  test('only the genus instead of the species: the leaves are still those', () => {
    const oak = { genus: 'Quercus', species: 'Quercus robur', leaf_type: 'broadleaved', leaf_cycle: 'deciduous' } // prettier-ignore
    expect(chosen(oak, 'Quercus')).toEqual([{ key: 'species', value: undefined }])
    expect(chosen(oak, 'Quercus faginea')).toContainEqual({ key: 'leaf_cycle', value: undefined })
    expect(withLeaves(oak, editsFor(oak, undefined, 'de')).map(({ key }) => key)).toEqual(['genus', 'species']) // prettier-ignore
  })
})

describe('search by leaves', () => {
  const latinOf = (text: string, leafType: string) =>
    searchTrees(text, { lang: 'de', leafType }).map(({ choice }) => choice.kind === 'taxon' ? choice.taxon.latin : choice.kind) // prettier-ignore
  test('needles: conifers only, also before anything is typed', () => {
    const shown = searchTrees('', { lang: 'de', leafType: 'needleleaved' })
    expect(shown).toHaveLength(12)
    for (const { choice } of shown)
      expect(choice.kind === 'taxon' && choice.taxon.leafType).toBe('needleleaved')
    expect(latinOf('Tanne', 'needleleaved')).toContain('Abies')
    expect(latinOf('Tanne', 'broadleaved')).not.toEqual([])
  })
  test('a tree with other leaves is found when nothing else is', () => {
    expect(latinOf('Rotfichte', 'broadleaved')).toContain('Picea abies')
  })
})

describe('kinds of plum: less than a species', () => {
  const apply = (tags: Tags, edits: readonly { key: string; value: string | undefined }[]) => {
    const next: Record<string, string | undefined> = { ...tags }
    for (const { key, value } of edits) {
      if (value === undefined) delete next[key]
      else next[key] = value
    }
    return next
  }
  const plum = { genus: 'Prunus', species: 'Prunus domestica' }
  const mirabelle = { ...plum, taxon: 'Prunus domestica subsp. syriaca' }
  const choose = (tags: Tags, text: string, lang: Lang = 'de') =>
    apply(tags, editsFor(tags, searchTrees(text, { lang })[0]!.choice, lang))
  test('the word is kept in taxon', () => {
    expect(choose({}, 'Mirabelle')).toEqual(mirabelle)
    expect(choose({}, 'Greengage', 'en').taxon).toBe('Prunus domestica subsp. italica')
    expect(choose(mirabelle, 'Zwetschge').taxon).toBe('Prunus domestica subsp. domestica')
    expect(choose(mirabelle, 'Mirabelle')).toEqual(mirabelle)
  })
  test('it goes with a choice that says something else', () => {
    expect(choose(mirabelle, 'Pflaume')).toEqual(plum)
    expect(choose(mirabelle, 'Süßkirsche')).toEqual({ genus: 'Prunus', species: 'Prunus avium' })
    expect(apply(mirabelle, editsFor(mirabelle, undefined, 'de'))).toEqual({})
    expect(choose({ ...plum, 'species:de': 'Mirabelle' }, 'Pflaume')['species:de']).toBe('Pflaume')
    expect(choose({ ...plum, 'taxon:de': 'Mirabelle' }, 'Zwetschge')).toEqual({ ...plum, taxon: 'Prunus domestica subsp. domestica' }) // prettier-ignore
  })
  test('a known cultivar says it already, a typed one does not', () => {
    expect(choose(mirabelle, 'Mirabelle von Nancy')).toEqual({ ...plum, 'taxon:cultivar': 'Mirabelle von Nancy' }) // prettier-ignore
    const typed = apply(mirabelle, cultivarEdit(mirabelle, 'Hellgelbe'))
    expect(typed).toEqual({ ...plum, taxon: "Prunus domestica subsp. syriaca 'Hellgelbe'", 'taxon:cultivar': 'Hellgelbe' }) // prettier-ignore
    expect(readTags(typed).group?.id).toBe('mirabelle')
    expect(apply(typed, cultivarEdit(typed, ''))).toEqual(mirabelle)
  })
  test('read in the ways mappers write it', () => {
    for (const tags of [
      mirabelle,
      { taxon: 'Prunus domestica ssp. syriaca' },
      { species: 'Prunus domestica syriaca' },
      { ...plum, 'species:de': 'Mirabelle' },
    ] as Tags[]) {
      expect(readTags(tags).group?.id).toBe('mirabelle')
      expect(readTags(tags).taxon?.latin).toBe('Prunus domestica')
    }
    expect(readTags({ species: 'Prunus avium', taxon: 'Prunus domestica subsp. syriaca' }).group).toBeUndefined() // prettier-ignore
    expect(readTags(plum).group).toBeUndefined()
  })
  test('found among the species of Prunus, and in a name', () => {
    expect(searchTrees('Mirabelle', { lang: 'de', within: taxonByName('Prunus')! })[0]?.name).toBe('Mirabelle') // prettier-ignore
    const tree = { natural: 'tree', name: 'Mirabelle' }
    expect(apply(tree, kindInName(tree)!)).toMatchObject(mirabelle)
    const known = { ...tree, ...plum }
    expect(apply(known, kindInName(known)!)).toMatchObject(mirabelle)
    expect(kindInName({ ...tree, species: 'Prunus avium' })).toBeUndefined()
  })
})

test('no cultivar has a name of another one as its other name', () => {
  for (const { species, also = [] } of CULTIVARS)
    for (const other of also)
      expect(bySpecies(species).find(({ name }) => name === other)).toBeUndefined()
})

describe('what is known about a tree stays', () => {
  const apply = (tags: Tags, edits: readonly { key: string; value: string | undefined }[]) => {
    const next: Record<string, string | undefined> = { ...tags }
    for (const { key, value } of edits) next[key] = value
    return Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined))
  }
  test('a species that is not in the list does not get the winter of its genus', () => {
    const tags = { species: 'Acer sempervirens', leaf_cycle: 'evergreen' }
    expect(leavesOf(tags)).toEqual({ leaf_type: 'broadleaved' })
    expect(leafConflicts(tags)).toEqual([])
    expect(leafEdits(tags)).toEqual([{ key: 'leaf_type', value: 'broadleaved' }])
    // the genus alone says it, and so does a species in the list
    expect(leavesOf({ genus: 'Acer' }).leaf_cycle).toBe('deciduous')
    expect(leafConflicts({ species: 'Acer campestre', leaf_cycle: 'evergreen' })).toEqual(['leaf_cycle']) // prettier-ignore
  })
  test('a cultivar keeps the variety in taxon, and so does taking it away', () => {
    const variety = 'Gleditsia triacanthos var. inermis'
    const tags = { genus: 'Gleditsia', species: 'Gleditsia triacanthos', taxon: variety }
    const named = apply(tags, cultivarEdit(tags, 'Skyline'))
    expect(named).toEqual({ ...tags, taxon: `${variety} 'Skyline'`, 'taxon:cultivar': 'Skyline' })
    expect(apply(named, cultivarEdit(named, ''))).toEqual(tags)
    const listed = { kind: 'cultivar', cultivar: { species: tags.species, name: 'Skyline', uses: 0 } } as const // prettier-ignore
    expect(apply(tags, editsFor(tags, listed, 'de'))).toEqual(named)
    // the same species again changes nothing, another one takes it away
    expect(editsFor(tags, { kind: 'taxon', taxon: taxonByName(tags.species)! }, 'de')).toEqual([])
    expect(after(tags, 'Winterlinde')['taxon']).toBe('Tilia cordata')
  })
  test('a cultivar leaves the spelling of the species alone', () => {
    for (const species of ['Platanus × acerifolia', 'Platanus x hispanica']) {
      const tags = { genus: 'Platanus', species, taxon: species, 'genus:de': 'Platane' }
      const named = apply(tags, cultivarEdit(tags, 'Pyramidalis'))
      expect(named).toEqual({ ...tags, taxon: `${species} 'Pyramidalis'`, 'taxon:cultivar': 'Pyramidalis' }) // prettier-ignore
      expect(apply(named, cultivarEdit(named, ''))).toEqual(tags)
    }
    // a cultivar inside `species` still moves to its own key
    const inside = { species: "Platanus × acerifolia 'Pyramidalis'" }
    expect(apply(inside, cultivarEdit(inside, 'Tremonia'))).toEqual({
      genus: 'Platanus',
      species: 'Platanus × acerifolia',
      'taxon:cultivar': 'Tremonia',
    })
    // choosing the species is another matter: the accepted name is written
    expect(after({ species: 'Platanus × acerifolia' }, 'Platanus hispanica').species).toBe('Platanus × hispanica') // prettier-ignore
  })
  test('a cultivar leaves the genus alone, also beside an old name of the species', () => {
    for (const [genus, species] of [
      ['Styphnolobium', 'Sophora japonica'],
      ['Prunus', 'Cerasus serrulata'],
      ['Tilia', 'tilia cordata'],
    ] as const) {
      const tags = { genus, species, 'genus:de': 'Etwas', 'genus:wikidata': 'Q1' }
      const named = apply(tags, cultivarEdit(tags, 'Neu'))
      expect(named).toEqual({ ...tags, 'taxon:cultivar': 'Neu' })
      expect(apply(named, cultivarEdit(named, ''))).toEqual(tags)
    }
    // a missing genus is added by its accepted name
    expect(apply({ species: 'Sophora japonica' }, cultivarEdit({ species: 'Sophora japonica' }, 'Neu')).genus).toBe('Styphnolobium') // prettier-ignore
  })
  test('a variety is one of its species, with or without the rank word', () => {
    for (const species of ['Gleditsia triacanthos var. inermis', 'Gleditsia triacanthos inermis']) {
      expect(leavesOf({ species }).leaf_cycle).toBe('deciduous')
      const tags = { genus: 'Gleditsia', species: 'Gleditsia triacanthos', taxon: species }
      expect(apply(tags, cultivarEdit(tags, 'Neu')).taxon).toBe(`${species} 'Neu'`)
    }
    expect(leavesOf({ species: 'Acer sempervirens' }).leaf_cycle).toBeUndefined()
  })
  test('an old name of another genus keeps its genus', () => {
    const old = TAXA.flatMap((taxon) =>
      taxon.rank === 'species'
        ? (taxon.synonyms ?? [])
            .filter((name) => name.split(' ')[0] !== taxon.latin.split(' ')[0])
            .map((name) => name)
        : [],
    )
    expect(old.length).toBeGreaterThan(5)
    for (const species of old) {
      const tags = { genus: species.split(' ')[0]!, species, 'genus:de': 'Etwas' }
      const next = apply(tags, cultivarEdit(tags, 'Neu'))
      expect(next).toEqual({ ...tags, 'taxon:cultivar': 'Neu' })
    }
  })
})

describe('kindInName: words that do not tell the kind, and translations', () => {
  const of = (tags: Tags) => kindInName({ natural: 'tree', ...tags })
  test('a word for several genera, or for what the tree is to people, is left alone', () => {
    for (const name of [
      'Christmas tree',
      'Cedar',
      'Alerce',
      'Lebensbaum',
      'Acacia',
      'Big Tree',
      'Locust',
    ])
      // prettier-ignore
      expect([name, of({ name })]).toEqual([name, undefined])
    // the exact name still says it
    expect(of({ name: 'Cedrus libani' })).toBeDefined()
    expect(of({ name: 'Atlas-Zeder' })).toBeDefined()
  })
  test('name:de and name:en go with the name', () => {
    const keys = (tags: Tags) => of(tags)?.flatMap(({ key, value }) => (value === undefined ? [key] : [])) // prettier-ignore
    expect(keys({ name: 'Linde', 'name:de': 'Linde', 'name:en': 'Lime tree' })).toEqual(['name', 'name:de', 'name:en']) // prettier-ignore
    expect(keys({ name: 'Oak', genus: 'Quercus', 'name:de': 'Eiche' })).toEqual(['name', 'name:de'])
    // Welsh is not among the languages: not known, so not removed
    expect(keys({ name: 'Oak', 'name:cy': 'Derwen', 'name:etymology': 'x' })).toEqual(['name'])
    expect(of({ name: 'Eiche', 'name:de': 'Friedenseiche' })).toBeUndefined()
    expect(of({ name: 'Eiche', 'name:en': 'Lime tree' })).toBeUndefined()
    // more exact, or another kind: it would be lost
    expect(of({ name: 'Linde', 'name:de': 'Winterlinde' })).toBeUndefined()
    expect(of({ name: 'Prunus', 'name:de': 'Mirabelle' })).toBeUndefined()
    expect(of({ name: 'Kirsche', 'name:en': 'Plum' })).toBeUndefined()
    expect(of({ name: 'Linde', species: 'Tilia cordata', 'name:de': 'Sommerlinde' })).toBeUndefined() // prettier-ignore
    expect(keys({ name: 'Kirsche', 'name:en': 'Cherry' })).toEqual(['name', 'name:en'])
    // a vague word beside a clear one of the same genus
    expect(keys({ name: 'Zeder', 'name:en': 'Cedar' })).toEqual(['name', 'name:en'])
  })
})
