# @osm-editor-kit/tree-taxonomy-data

Trees for OpenStreetMap editors: people type "Kirsche", "small-leaved lime" or "Boskoop", the tags get `genus`, `species` and `taxon:cultivar`. ESM-only, no dependencies, about 55 kB gzipped. Trees from all over the world, names in 13 languages: German and English from the start, the others loaded on demand (4 to 14 kB each, gzipped).

## How it works

1. **Search by the name you know.** One search covers genera, species, cultivars and everyday words, in several languages at once, with synonyms and other spellings. "Kirsche" lists the cherry in general first, then sweet and sour cherry.
2. **What you know is enough.** Every level is a complete answer:

   | You know | Tags |
   |---|---|
   | a cherry | `genus=Prunus` `genus:de=Kirsche` |
   | a lime | `genus=Tilia` |
   | a small-leaved lime | `genus=Tilia` `species=Tilia cordata` |
   | a 'Greenspire' | `genus=Tilia` `species=Tilia cordata` `taxon:cultivar=Greenspire` |

3. **Changing a tree leaves nothing wrong behind.** Tags that repeat the old name (`species:de`, `species:wikidata`, …) are corrected or removed in the same change, never added.
4. **Existing tags are understood** in the ways mappers write them, such as `Tilia x europaea` or a cultivar inside `species`.
5. **Not in the list?** Any cultivar, and any scientific name of a known genus, can be typed.

The package has no UI. An editor builds its own field on these functions; [Maid](https://github.com/osm-editor-kit/maid) does. Try it on the [preview page](https://osm-editor-kit.github.io/osm-tree-tagging/).

## Install

```bash
npm install @osm-editor-kit/tree-taxonomy-data
```

## Usage

```ts
import { editsFor, nameOf, readTags, searchTrees } from '@osm-editor-kit/tree-taxonomy-data'

const [hit] = searchTrees('Winterlinde', { lang: 'de' })
editsFor(tags, hit.choice, 'de')
// [{ key: 'genus', value: 'Tilia' }, { key: 'species', value: 'Tilia cordata' }]
```

| Function | What it does |
|----------|--------------|
| `searchTrees(text, { lang, also?, limit?, within?, leafType? })` | Genera, species, cultivars and groups ("Kirsche"), best first. Names are shown in `lang`; those of `also` are found as well (default: German and English). Empty text: the most common ones. `within` a genus: its species; within a species: its cultivars. `leafType` (`broadleaved`, `needleleaved`): only such trees, unless none has the name |
| `loadNames(lang)` | Adds the names of a language, see below |
| `editsFor(tags, choice, lang)` | The tag changes of a choice; `value: undefined` removes the key. `choice` `undefined` clears the kind of tree |
| `withLeaves(tags, edits)` | The edits of a choice and `leaf_type`, `leaf_cycle` with them, as one change. For trees and tree rows, not for a stump |
| `leavesOf(tags)` | What the name says about the leaves; a key is missing where it says nothing |
| `leafConflicts(tags)`, `leafEdits(tags)` | The leaf tags that contradict the name, and the edits that add and correct them |
| `cultivarEdit(tags, name)` | A typed cultivar, also one that is not in the list |
| `freeEdits(tags, name)` | A scientific species name that is not in the list; empty unless its genus is known |
| `readTags(tags)` | What the tags of a tree say, also when they are written another way (`Tilia x europaea`, `Tilia cordata 'Greenspire'`, `Prunus spec.`) |
| `nameOf(taxon, ...langs)`, `groupName(group, ...langs)`, `taxonByName(name)`, `bySpecies(species)` | The everyday name (the scientific one when there is none), a taxon by its scientific name, the cultivars of a species |
| `TAXA`, `CULTIVARS`, `GROUPS`, `LANGS`, `DATA_UNTIL` | The data itself |

### Other languages

German and English are always there. Italian, French, Polish, Spanish, Japanese, Romanian, Portuguese, Russian, Dutch, Norwegian and Finnish are files of their own:

```ts
await loadNames('fr')
const [cherry] = searchTrees('Cerisier', { lang: 'fr' })
editsFor(tags, cherry.choice, cherry.lang ?? 'fr')
// [{ key: 'genus', value: 'Prunus' }, { key: 'genus:fr', value: 'Cerisier' }]
```

Search and tagging use them from then on; results do not change by themselves, so render again after it. `hit.lang` is the language of the name that matched. Pass it to `editsFor`, so that a word typed in German is written to `genus:de`, also in an English editor.

## What is in the list

245 genera, 601 species and 831 cultivars. Trees that OpenStreetMap has at least 100 times worldwide get in, or 5 times in Germany, plus fruit and nut trees. Whether a name is right is decided by GBIF and Wikidata, never by how often it is mapped. The cultivars of street trees come from Germany and were only checked by hand.

Apply all edits of a call as one change. Why these tags: [tagging](https://github.com/osm-editor-kit/osm-tree-tagging/blob/main/docs/tagging.md). Where the names come from, and what is missing: [data](https://github.com/osm-editor-kit/osm-tree-tagging/blob/main/docs/data.md).

## Attribution

The data contains tree counts from OpenStreetMap, © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL), and names checked against the GBIF Backbone Taxonomy ([doi:10.15468/39omei](https://doi.org/10.15468/39omei), CC BY 4.0). Names and ids from Wikidata are CC0.
