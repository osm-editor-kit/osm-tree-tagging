# Tree tagging

Genus, species and cultivars of trees for OpenStreetMap editors: search by the name people use, write the right tags. Part of the [`osm-editor-kit`](https://github.com/osm-editor-kit) GitHub org.

**Preview:** [osm-editor-kit.github.io/osm-tree-tagging](https://osm-editor-kit.github.io/osm-tree-tagging/) (redeployed on every push to `main`). What it does and how to use it: [the package's README](packages/data/README.md).

| Path | Role |
|------|------|
| `packages/data` | [`@osm-editor-kit/tree-taxonomy-data`](packages/data/README.md): names, search and tagging rules (ESM-only, no dependencies) |
| `apps/demo` | Preview page: try the search and see the tags (they are in the address, so a case can be shared), follow the family tree, browse the whole list |
| `scripts`, `sources` | Build the data from OSM usage, GBIF and Wikidata |
| [`docs/tagging.md`](docs/tagging.md) | `genus`, `species`, `taxon` and cultivars in OSM: the discussion, the practice, our conclusion |
| [`docs/data.md`](docs/data.md) | Sources, rules, licences and limits of the list |
| [`docs/review.md`](docs/review.md) | What to look at by hand after a build of the data |

The package has no UI. Editors differ too much for a shared field, so each builds its own on the functions.

## Develop

```bash
bun install
bun run check
bun run dev:demo   # http://localhost:5193
```

## Update the data

Once or twice a year, or when names are missing. The steps between the first and the last ask GBIF, Wikidata, Wikipedia and taginfo.

```bash
bun run data-usage <germany-latest.osm.pbf> de   # needs osmium
bun run data-references
bun run data-cultivars
bun run data-build
bun run data-names --osm   # needs the list of the build before
bun run data-build
```

Then read the diffs of `docs/review.md` and `packages/data/src/generated`, fix what is wrong in `packages/data/curated`, and add a changeset.

A wrong or missing name in between goes into `packages/data/curated`; `bun run data-build` alone is enough for that.

## Release

Versions and changelogs use [changesets](https://github.com/changesets/changesets), see [`.changeset/README.md`](.changeset/README.md). Corrected and added names are a `patch`, new functions a `minor`. A change of which tags are written is a `minor` too and says so in the first sentence, because editors then write different data.

```bash
bun run release
```

## License

[MIT](LICENSE) for the code. The data combines Wikidata (CC0), the GBIF backbone (CC BY 4.0) and tree counts from OpenStreetMap (ODbL), see [docs/data.md](docs/data.md#licences).
