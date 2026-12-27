---
"@osm-editor-kit/tree-taxonomy-data": patch
---

Fixes for what 0.1.0 changed too much:

- Adding or removing a cultivar leaves `genus` alone when `species` has an old name (`genus=Styphnolobium` beside `species=Sophora japonica`).
- `kindInName` offers nothing when `name:de` or another translation is more exact or another kind ("Winterlinde" beside "Linde").
- A variety is read as one of its species, also without `var.`: its leaves are known and it stays in `taxon`.
