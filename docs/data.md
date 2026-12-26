# Where the list comes from

The list has to be short enough to search, complete enough for a street, a park or a garden anywhere, and right. So three questions have three sources:

| Question | Source |
|---|---|
| What is offered, in which order? | Use in OSM: worldwide (`sources/usage-world.json`, from taginfo) and among the trees of Germany (`sources/usage-de.json`, from an extract) |
| Is the scientific name right? | [GBIF Backbone Taxonomy](https://www.gbif.org/dataset/d7dddbf4-2cf0-4f39-9b2a-bb099caae36c) and [Wikidata](https://www.wikidata.org/) (`sources/gbif.json`, `wikidata.json`) |
| What do people call it? | Wikidata, for the languages beside German and English also Wikipedia (`sources/names`), corrected by hand (`packages/data/curated`) |

Values from OSM never go into the list by themselves. `s Black` is used 803 times and is the cut-off end of `Faassen's Black`.

## What gets in

- **Species**: at least 100 uses worldwide or 5 trees in Germany, or in the curated list of 30 fruit and nut species, an exact match in GBIF, and an item in Wikidata. Without the item, 20 uses are needed.
- **Genera**: those of the species, and those in use that GBIF accepts as plants. Their everyday names are written by hand (`curated/genera.json`): Wikidata has families, barks and surnames there. A genus that the references split off or merged is a synonym (`Cerasus`, `Cormus`), a misspelling that happens to be a beetle is not in the list (`Tilius`).
- **No trees**: taginfo counts every object, so the storks of a zoo and fields of pineapples are in there. Animals, crops and garden shrubs are left out by genus (`skip` in `curated/genera.json`). Bananas, tea and palms stay, as they are mapped as trees.
- **Old names that meant several trees** (`Ulmus campestris`, `Crataegus oxyacantha`) are left out: turning them into one of these would be a guess (`skip` in `curated/names.json`).
- **Fruit cultivars**: from Wikidata, when they have an article in the German Wikipedia, are used in OSM, or have a German label and at least two Wikipedia articles.
- **Street tree cultivars** ('Greenspire', 'Columnare'): from use in OSM, each looked at by hand (`curated/cultivars.json`).
- **Names of fruit cultivars**: Wikidata's label is often the pomological main name. The name mappers use is written instead, when it has at least 3 uses and more than the label, or is plainly the usual one ('Stuttgarter Geißhirtle'); the label stays findable. A name that means a cultivar of its own ('Roter Boskoop', 'Gala') is no other name of a second one, and one that means several ('Schafsnase') belongs to none. By hand in `curated/fruit-cultivars.json`, which also adds cultivars from OSM that Wikidata lacks. These have no second reference.
- **Groups**: "Kirsche" and "Zierkirsche", "Mirabelle" and the other kinds of plum, see [tagging.md](tagging.md#what-we-write).

The numbers of the last build and what to look at by hand are in [review.md](review.md).

## Which languages

Those in which mappers write names of trees. taginfo counts the objects with `species:<lang>`, `genus:<lang>` or `taxon:<lang>` (December 2026):

| Language | Objects | | Language | Objects |
|---|---|---|---|---|
| German | 755,000 | | Romanian | 40,000 |
| English | 741,000 | | Portuguese | 36,000 |
| Italian | 180,000 | | Russian | 29,000 |
| French | 139,000 | | Dutch | 29,000 |
| Polish | 86,000 | | Norwegian | 17,000 |
| Spanish | 70,000 | | Finnish | 16,000 |
| Japanese | 47,000 | | | |

The line is at 10,000. Below it follow Catalan (7,800), Czech (7,000), Hungarian (4,600) and Arabic (2,600). `mp` has 10,700, but is no language code we know. Romanian is mostly one import by about 20 people.

For the eleven languages beside German and English:

- **Species**: the title of the Wikipedia article, then the label, common names and aliases of Wikidata. Scientific names are filtered out.
- **Genera**: named by hand in `curated/names/<lang>.json`, for the same reason as in German: Wikidata has plurals and families there.
- **Corrections**: the same file replaces the names of a species where the references had a wrong or unusual one. The decisions were made by Claude, language by language, with the names mappers write as a cross-check. **No native speaker has read them yet**, corrections are welcome.

Of the names mappers write in each language (weighted by use), the list knows:

| Language | Genera named | Species named | Names in OSM covered |
|---|---|---|---|
| Italian | 145 | 280 | 95 % |
| French | 156 | 402 | 85 % |
| Polish | 183 | 428 | 89 % |
| Spanish | 187 | 452 | 90 % |
| Japanese | 181 | 402 | 95 % |
| Romanian | 105 | 181 | 88 % |
| Portuguese | 158 | 337 | 87 % |
| Russian | 208 | 477 | 84 % |
| Dutch | 149 | 351 | 84 % |
| Norwegian | 141 | 345 | 93 % |
| Finnish | 207 | 384 | 87 % |

What is missing are mostly names of cultivars, several names in one value, and words that mean several species.

## Which scientific name

The name GBIF accepts. The name in use stays when fewer than 20 % of the mappers write the accepted one, or when it has a German name of its own: `Sorbus domestica`, `Sorbus torminalis`, `Quercus frainetto`, `Prunus dulcis`. The other name is a synonym: found, never written.

## How right it is

- 589 of the 601 species stand in both references, 12 only in GBIF.
- The list covers 97.7 % of the species names used 20 times or more worldwide, and in Germany 99.7 % of the `species` and 95.7 % of the `taxon:cultivar` tags.
- 462 species have a German name, 543 an English one. The others show their scientific name; none is invented.
- For 96.7 % of 265,705 trees with `species:de`, the German name in OSM is one the list knows for that species. This was measured before the last corrections of names.

## Limits

- **Germany is covered deeper than the rest.** A tree that is common in one country but has fewer than 100 uses worldwide is missing. Japan shows it: ヤマザクラ (*Prunus jamasakura*), ミズキ and トチノキ are written by mappers and are not in the list. For another country, count its use (`bun run data-usage`) and check the names.
- **Names in 13 languages, of uneven depth.** Everyone else finds a tree by its scientific name. A name that is missing is left empty, the scientific one is shown.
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
