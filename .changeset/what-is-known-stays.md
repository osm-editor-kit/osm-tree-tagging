---
"@osm-editor-kit/tree-taxonomy-data": minor
---

Less is guessed, and what a tree says already stays:

- A species that is not in the list no longer gets `leaf_cycle` from its genus (`Acer sempervirens` is evergreen).
- Adding or removing a cultivar keeps the spelling of `species` and the variety in `taxon`.
- `kindInName` leaves words alone that do not tell the genus ("Christmas tree", "Cedar", "Alerce", "Lebensbaum"), and takes `name:de` and `name:en` away together with the `name`.
