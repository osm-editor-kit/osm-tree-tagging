# @osm-editor-kit/tree-taxonomy-data

## 0.1.1

### Patch Changes

- 7073a78: Fixes for what 0.1.0 changed too much:

  - Adding or removing a cultivar leaves `genus` alone when `species` has an old name (`genus=Styphnolobium` beside `species=Sophora japonica`).
  - `kindInName` offers nothing when `name:de` or another translation is more exact or another kind ("Winterlinde" beside "Linde").
  - A variety is read as one of its species, also without `var.`: its leaves are known and it stays in `taxon`.

## 0.1.0

### Minor Changes

- c0caabf: First release: the genera, species and cultivars of trees from all over the world with their names in 13 languages (German and English from the start, the others on demand), a search by everyday or scientific name, and the rules that turn a choice into `genus`, `species` and `taxon:cultivar`.
- 6889810: `kindInName` finds trees whose `name` is only their kind (`name=Linde`) and gives the edits that move it to `genus` and `species`.
- 69209c4: A tree brings its leaves: `withLeaves` adds `leaf_type` and `leaf_cycle` to the edits of a choice, `leavesOf`, `leafConflicts` and `leafEdits` tell what the name says about them and what contradicts it. Taxa have `leafType` and `leafCycle` where the name decides them. `searchTrees` takes `leafType` to find only conifers or only broadleaved trees.
- 87b4fb5: "Mirabelle", "Zwetschge", "Reneklode" and "Kriechenpflaume" are kept as the subspecies in `taxon`, not only as _Prunus domestica_. Fruit cultivars are written with the name mappers use: `Boskoop` and `Roter Boskoop`, `Kaiser Wilhelm` instead of `Peter Broich`, and about 15 more.
- 7fedde5: Less is guessed, and what a tree says already stays:

  - A species that is not in the list no longer gets `leaf_cycle` from its genus (`Acer sempervirens` is evergreen).
  - Adding or removing a cultivar keeps the spelling of `species` and the variety in `taxon`.
  - `kindInName` leaves words alone that do not tell the genus ("Christmas tree", "Cedar", "Alerce", "Lebensbaum"), and takes `name:de` and `name:en` away together with the `name`.

### Patch Changes

- d1a9897: Japanese names corrected.
- b2e05df: More of what is in the data is understood: a cultivar after `cv.`, `taxon:wikidata` without a name, and `Tilia × europea` for `Tilia × europaea`. `cultivar:wikidata` goes when the cultivar changes.
