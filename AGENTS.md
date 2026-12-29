# Tree tagging

Bun workspace with the package `@osm-editor-kit/tree-taxonomy-data`, a preview page (`apps/demo`) and the scripts that build the data. See [README.md](README.md).

## What belongs here

- The package holds data, search and tagging rules as plain functions. No React component and no hook: an editor builds its own field (Maid: `packages/module-trees`).
- Which tags are written, and why: [docs/tagging.md](docs/tagging.md). Change the document together with the rule.
- Where names come from and what gets in: [docs/data.md](docs/data.md). Never edit `packages/data/src/generated`; change `packages/data/curated` or a script and run `bun run data-build`, then read the diff of [docs/review.md](docs/review.md).
- OSM usage decides what is offered and in which order. It never decides whether a name is right.

## Releases and changesets

- Every commit that changes a package adds a changeset, see [.changeset/README.md](.changeset/README.md).
- Tobias asks for a release. Then run `bun run release` in a terminal tab, on a clean and pushed `main`. It stops for his npm 2FA, one approval covers the run.
- `bun run release --dry-run` shows what would be released and changes nothing.
- The `release` script takes Bun's `node` stand-in out of `PATH`, because npm has to run on Node. Keep that.
- Never run `npm publish` in a package folder, and never remove packages from npm.
- `scripts/release.ts` is a copy. Change it in [osm-editor-kit/.github](https://github.com/osm-editor-kit/.github/tree/main/release) and copy it to every repository.
