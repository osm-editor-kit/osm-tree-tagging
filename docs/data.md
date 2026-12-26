# Where the list comes from

The list has to be short enough to search, complete enough for a street or a garden in Germany, and right. So three questions have three sources:

| Question | Source |
|---|---|
| What is offered, in which order? | Use in OSM: trees in Germany (`sources/usage-de.json`) |
| Is the scientific name right? | [GBIF Backbone Taxonomy](https://www.gbif.org/dataset/d7dddbf4-2cf0-4f39-9b2a-bb099caae36c) and [Wikidata](https://www.wikidata.org/) (`sources/gbif.json`, `wikidata.json`) |
| What do people call it? | Wikidata labels, corrected by hand (`packages/data/curated`) |

Values from OSM never go into the list by themselves. `s Black` is used 803 times and is the cut-off end of `Faassen's Black`.

## What gets in

- **Species**: at least 5 trees in Germany or in the curated list of 30 fruit and nut species, an exact match in GBIF, and an item in Wikidata. Without the item, 20 trees are needed.
- **Genera**: those of the species, and those in use that GBIF accepts as plants. Their everyday names are written by hand (`curated/genera.json`): Wikidata has families, barks and surnames there. A genus that the references split off or merged is a synonym (`Cerasus`, `Cormus`), a misspelling that happens to be a beetle is not in the list (`Tilius`).
- **Fruit cultivars**: from Wikidata, when they have an article in the German Wikipedia, are used in OSM, or have a German label and at least two Wikipedia articles.
- **Street tree cultivars** ('Greenspire', 'Columnare'): from use in OSM, each looked at by hand (`curated/cultivars.json`).
- **Groups**: "Kirsche" and "Zierkirsche", see [tagging.md](tagging.md#what-we-write).

The numbers of the last build and what to look at by hand are in [review.md](review.md).

## Which scientific name

The name GBIF accepts. The name in use stays when fewer than 20 % of the mappers write the accepted one, or when it has a German name of its own: `Sorbus domestica`, `Sorbus torminalis`, `Quercus frainetto`, `Prunus dulcis`. The other name is a synonym: found, never written.

## How right it is

- 300 of the 307 species stand in both references, 7 only in GBIF.
- The list covers 99.7 % of the `species` tags and 95.7 % of the `taxon:cultivar` tags in Germany.
- For 96.7 % of 265,705 trees with `species:de`, the German name in OSM is one the list knows for that species. This was measured before the last corrections of names.

## Limits

- **Germany only.** For another country, count its use (`bun run data-usage`) and check the names; they exist in German and English only.
- **Street tree cultivars have no second reference.** They were checked by hand, not against a register.
- **World Flora Online is not asked directly**, its matching service refuses scripts. Wikidata carries its ids. The [bulk file](https://doi.org/10.5281/zenodo.18007552) could become a third reference.
- **No subspecies and varieties.** Both are rare in the tags.

## Licences

- Code: [MIT](../LICENSE).
- Wikidata (names, ids, cultivars): CC0.
- GBIF Backbone Taxonomy, [doi:10.15468/39omei](https://doi.org/10.15468/39omei): CC BY 4.0.
- Tree counts (`uses`): © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.

The generated files hold all three, so whoever publishes them names OpenStreetMap and GBIF.
