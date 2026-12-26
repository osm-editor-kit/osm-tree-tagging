# Which tags say what kind of tree it is

What the community discussed, what mappers do, and what this package writes. Read and counted in December 2026.

## In short

- There is **no voted scheme** for taxonomic ranks, and nobody won the discussion. Two proposals of October 2025 ended without a vote or are still drafts.
- The established practice is `genus` + `species`, with `taxon:cultivar` for the cultivar. We write that.
- Abbreviations (`sp.`, `cv.`, `subsp.`) are hardly used in Germany, and we never write one.

## What we write

| People know | Tags |
|---|---|
| "Kirsche", nothing more | `genus=Prunus` `genus:de=Kirsche` |
| Genus: lime | `genus=Tilia` |
| Species: small-leaved lime | `genus=Tilia` `species=Tilia cordata` |
| Cultivar: 'Greenspire' | `genus=Tilia` `species=Tilia cordata` `taxon:cultivar=Greenspire` |

1. **`genus` always goes with `species`.** The wiki calls it unnecessary but often useful. 87 % of the trees in Germany with a species have both.
2. **`species` holds two words**, genus and species, without author names, without a cultivar.
3. **The cultivar goes into `taxon:cultivar`**, without quotes and without `cv.`. One that is noted beside a genus stays when the species is added, unless the list knows it from another species only.
4. **Hybrids get `×`**: `Tilia × europaea`. The letter `x` is understood when reading. This is the botanical spelling, but not the majority: see the numbers below.
5. **`taxon` is never added.** When a tree has it, it is kept in step with the choice. It is read like the other keys, with the cultivar in quotes or after `cv.`, and so is `taxon:wikidata`.
6. **Keys that repeat the name are never added, but never left wrong**: `species:de`, `species:wikidata` and the like are corrected or removed when the species changes. The same goes for `cultivar:wikidata`, `taxon:wikidata` and `taxon:de` when the cultivar changes. No `*:wikidata` is added, as the id follows from the name. For *Prunus* and *Sorbus* `genus:de` (and every other language) is removed, as they have no one everyday name.
7. **Accepted names are written, synonyms are understood.** So is `e` for `ae`: the example in the wiki of `taxon:cultivar` says `Tilia × europea`, the name is `Tilia × europaea`. The exceptions are in [data.md](data.md#which-scientific-name).
8. **"Kirsche" is no botanical rank.** Cherries are several species of *Prunus*, which also holds plums and almonds. `genus=Prunus` alone would lose what the mapper knew, so the word goes into `genus:de` (`genus:en=Cherry`, `genus:fr=Cerisier`: the language the mapper typed). Mappers do this already: of the trees with `genus=Prunus`, 441 have `genus:de=Kirschbaum` and 322 `genus:de=Kirsche`. It is our weakest rule, because the word is not a name of the genus. The alternative is to drop it.

9. **Needles or broad leaves is the first filter, and the coarsest answer.** Who does not know the tree tags only `leaf_type`. Whether it is bare in winter is a property of the kind of tree: it is asked, and only as an extra, where the name does not say it.
10. **The leaves follow from the name.** A choice also writes `leaf_type` and `leaf_cycle` where the name decides them, as maps and other apps read them and not the species. Where it does not (oaks as a genus, palms), nothing is written, and what followed from the old name goes. `leafless`, `semi_deciduous` and `semi_evergreen` are kept: they tell about this very tree. In tags that were there before, a contradiction is only reported (`leafConflicts`): the species may be the wrong one.

## The discussion

[A better way to tag taxonomic ranks](https://community.openstreetmap.org/t/a-better-way-to-tag-taxonomic-ranks/137216) (forum, from 2025-10-25, 19 posts). It is about ranks below and beside the species. The positions:

- **Kovoschiz** ([#3](https://community.openstreetmap.org/t/a-better-way-to-tag-taxonomic-ranks/137216/3)): `taxon` is not meant to be parsed.
- **Jofban** ([#5](https://community.openstreetmap.org/t/a-better-way-to-tag-taxonomic-ranks/137216/5), [#7](https://community.openstreetmap.org/t/a-better-way-to-tag-taxonomic-ranks/137216/7), [#13](https://community.openstreetmap.org/t/a-better-way-to-tag-taxonomic-ranks/137216/13)): structured `taxon:*` subkeys. "Magnolia sp." is ambiguous, the only argument made about "sp.".
- **Sebas3** (started it; [#19](https://community.openstreetmap.org/t/a-better-way-to-tag-taxonomic-ranks/137216/19)): first wanted a `taxon:rank`, then separate tags per rank, and asks that `species` may hold names below the species.
- **ivanbranco** ([#11](https://community.openstreetmap.org/t/a-better-way-to-tag-taxonomic-ranks/137216/11), [#14](https://community.openstreetmap.org/t/a-better-way-to-tag-taxonomic-ranks/137216/14)): the full name in each tag; accepts `species` plus a `taxon:` suffix.
- **Trial** ([#8](https://community.openstreetmap.org/t/a-better-way-to-tag-taxonomic-ranks/137216/8)): pragmatic, close to what is mapped.
- **pavvv** ([#17](https://community.openstreetmap.org/t/a-better-way-to-tag-taxonomic-ranks/137216/17)): one consistent scheme, against the abbreviation "subsp.", with the wiki's advice against abbreviations.
- **Minh_Nguyen** ([#18](https://community.openstreetmap.org/t/a-better-way-to-tag-taxonomic-ranks/137216/18)): `species` is a catch-all in practice, `species:wikidata` is the key for machines.

The [poll](https://community.openstreetmap.org/t/a-better-way-to-tag-taxonomic-ranks/137216/16) had four voters: three for tags split by rank, one for something else. That is no mandate. Nobody argued for or against `cv.`.

The same author asked the [Dutch community](https://community.openstreetmap.org/t/voorstel-introduceren-tag-voor-taxonomische-rang/137259) (2025-10-26, 8 posts). Friendly_Ghost was against tags that describe other tags.

Proposals:

| Proposal | State |
|---|---|
| [Taxonomic rank](https://wiki.openstreetmap.org/wiki/Proposal:Taxonomic_rank) (2025-10-24) | canceled, no vote |
| [Simple and Structured Taxon Tagging](https://wiki.openstreetmap.org/wiki/Proposal:Simple_and_Structured_Taxon_Tagging) (2025-10-30) | draft, no vote |
| [Botanical name](https://wiki.openstreetmap.org/wiki/Proposal:Botanical_name) (2024-10-20) | draft, no vote |

What the wiki documents:

| Key | State | What it says |
|---|---|---|
| [`genus`](https://wiki.openstreetmap.org/wiki/Key:genus) | approved | |
| [`species`](https://wiki.openstreetmap.org/wiki/Key:species) | approved | No author names; `Tilia sp.` belongs into `genus`. Says nothing about cultivars |
| [`taxon`](https://wiki.openstreetmap.org/wiki/Key:taxon) | in use | Any rank; suggests `cv.` for cultivars |
| [`taxon:cultivar`](https://wiki.openstreetmap.org/wiki/Key:taxon:cultivar) | in use | Only the name of the cultivar, together with `species` |
| [`species:wikidata`](https://wiki.openstreetmap.org/wiki/Key:species:wikidata) | de facto | In addition to `species` |
| [`natural=tree`](https://wiki.openstreetmap.org/wiki/Tag:natural%3Dtree) | | `genus` next to `species` is not necessary but often useful |

So the wiki names two ways for a cultivar. The numbers decide between them.

## What mappers do

`natural=tree` in Germany, 4,198,097 trees, Geofabrik extract of 2026-10-25:

| | Trees |
|---|---:|
| `genus` | 375,879 |
| `species` | 315,430 |
| … of these also `genus` | 275,641 (87 %) |
| `taxon:cultivar` | 42,546 |
| … of these also `species` | 40,090 |
| cultivar in quotes inside `species` | 6,721 to 8,005, depending on how it is counted |
| `taxon` without `genus` and `species` | 8,755 (about 46 % of them "… spec.") |
| `species:de` | 273,727 |
| `species:wikidata` | 82,328 |
| `species` with `cv.` | 0 |
| `species` with `sp.` / `subsp.` / `ssp.` / `var.` | 221 / 138 / 21 / 57 |
| `species` with an author name | 35 |

The hybrid sign is the open point: `x` 39,329 against `×` 3,668. 33,970 of the `x` are the single value `Tilia x europaea`. Worldwide (taginfo, June 2026) it is 148,797 to 93,941.

## When to look at this again

- A proposal goes to a vote, or the wiki pages of `species` or `taxon:cultivar` change.
- Mappers object to `×` or to `genus:de=Kirsche`.
