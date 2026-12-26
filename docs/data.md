# Where the list comes from

The list has to be short enough to search, complete enough for a street, a park or a garden anywhere, and right. So three questions have three sources:

| Question | Source |
|---|---|
| What is offered, in which order? | Use in OSM: worldwide (`sources/usage-world.json`, from taginfo) and among the trees of Germany (`sources/usage-de.json`, from an extract) |
| Is the scientific name right? | [GBIF Backbone Taxonomy](https://www.gbif.org/dataset/d7dddbf4-2cf0-4f39-9b2a-bb099caae36c) and [Wikidata](https://www.wikidata.org/) (`sources/gbif.json`, `wikidata.json`) |
| What do people call it? | Wikidata labels, corrected by hand (`packages/data/curated`) |

Values from OSM never go into the list by themselves. `s Black` is used 803 times and is the cut-off end of `Faassen's Black`.

## What gets in

- **Species**: at least 100 uses worldwide or 5 trees in Germany, or in the curated list of 30 fruit and nut species, an exact match in GBIF, and an item in Wikidata. Without the item, 20 uses are needed.
- **Genera**: those of the species, and those in use that GBIF accepts as plants. Their everyday names are written by hand (`curated/genera.json`): Wikidata has families, barks and surnames there. A genus that the references split off or merged is a synonym (`Cerasus`, `Cormus`), a misspelling that happens to be a beetle is not in the list (`Tilius`).
- **No trees**: taginfo counts every object, so the storks of a zoo and fields of pineapples are in there. Animals, crops and garden shrubs are left out by genus (`skip` in `curated/genera.json`). Bananas, tea and palms stay, as they are mapped as trees.
- **Old names that meant several trees** (`Ulmus campestris`, `Crataegus oxyacantha`) are left out: turning them into one of these would be a guess (`skip` in `curated/names.json`).
- **Fruit cultivars**: from Wikidata, when they have an article in the German Wikipedia, are used in OSM, or have a German label and at least two Wikipedia articles.
- **Street tree cultivars** ('Greenspire', 'Columnare'): from use in OSM, each looked at by hand (`curated/cultivars.json`).
- **Groups**: "Kirsche" and "Zierkirsche", see [tagging.md](tagging.md#what-we-write).

The numbers of the last build and what to look at by hand are in [review.md](review.md).

## Which scientific name

The name GBIF accepts. The name in use stays when fewer than 20 % of the mappers write the accepted one, or when it has a German name of its own: `Sorbus domestica`, `Sorbus torminalis`, `Quercus frainetto`, `Prunus dulcis`. The other name is a synonym: found, never written.

## How right it is

- 589 of the 601 species stand in both references, 12 only in GBIF.
- The list covers 97.7 % of the species names used 20 times or more worldwide, and in Germany 99.7 % of the `species` and 95.7 % of the `taxon:cultivar` tags.
- 462 species have a German name, 543 an English one. The others show their scientific name; none is invented.
- For 96.7 % of 265,705 trees with `species:de`, the German name in OSM is one the list knows for that species. This was measured before the last corrections of names.

## Limits

- **Germany is covered deeper than the rest.** A tree that is common in one country but has fewer than 100 uses worldwide is missing. For another country, count its use (`bun run data-usage`) and check the names.
- **Names in German and English only.** Everyone else finds a tree by its scientific name.
- **Street tree cultivars come from Germany**, fruit cultivars from Wikidata with a leaning to German ones. Any other can be typed.
- **The worldwide counts are of June 2026**, a saved taginfo snapshot (`bun run data-usage-world`).
- **Street tree cultivars have no second reference.** They were checked by hand, not against a register.
- **World Flora Online is not asked directly**, its matching service refuses scripts. Wikidata carries its ids. The [bulk file](https://doi.org/10.5281/zenodo.18007552) could become a third reference.
- **No subspecies and varieties.** Both are rare in the tags.

## Licences

- Code: [MIT](../LICENSE).
- Wikidata (names, ids, cultivars): CC0.
- GBIF Backbone Taxonomy, [doi:10.15468/39omei](https://doi.org/10.15468/39omei): CC BY 4.0.
- Tree counts (`uses`): © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.

The generated files hold all three, so whoever publishes them names OpenStreetMap and GBIF.
