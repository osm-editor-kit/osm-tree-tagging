import { bySpecies, genusOf, nameOf, TAXA, type Taxon } from '@osm-editor-kit/tree-taxonomy-data'
import families from './generated/families.json'

export type Node = {
  /** Unique, and readable in the address: `Rosaceae`, `Malus domestica`, `Malus domestica 'Boskoop'` */
  id: string
  rank: 'leaves' | 'family' | 'genus' | 'species' | 'cultivar'
  name: string
  latin?: string
  uses: number
  taxon?: Taxon
  leafType?: string
  parent?: Node
  children: Node[]
}

/** By what one sees first, `leaf_type`; palms and cycads are tagged in both ways and stand for themselves */
const LEAVES: Record<string, { name: string; classes: string[] }> = {
  broadleaved: { name: 'Broadleaved', classes: ['Magnoliopsida', 'Ginkgoopsida'] },
  needleleaved: { name: 'Needleleaved', classes: ['Pinopsida'] },
  palms: { name: 'Palms and kin', classes: ['Liliopsida'] },
  cycads: { name: 'Cycads', classes: ['Cycadopsida'] },
}
/** The families people have a word for; the others show their scientific name */
const FAMILIES: Record<string, string> = {
  Altingiaceae: 'Sweetgum family', Anacardiaceae: 'Cashew family', Annonaceae: 'Custard apple family', Aquifoliaceae: 'Holly family',
  Araucariaceae: 'Monkey puzzle family', Arecaceae: 'Palm family', Betulaceae: 'Birch family', Bignoniaceae: 'Trumpet vine family',
  Buxaceae: 'Box family', Cannabaceae: 'Hemp family', Caricaceae: 'Papaya family', Cornaceae: 'Dogwood family',
  Cupressaceae: 'Cypress family', Ebenaceae: 'Ebony family', Elaeagnaceae: 'Oleaster family', Ericaceae: 'Heather family',
  Euphorbiaceae: 'Spurge family', Fabaceae: 'Legume family', Fagaceae: 'Beech family', Ginkgoaceae: 'Ginkgo family',
  Grossulariaceae: 'Currant family', Hamamelidaceae: 'Witch hazel family', Juglandaceae: 'Walnut family', Lamiaceae: 'Mint family',
  Lauraceae: 'Laurel family', Lythraceae: 'Loosestrife family', Magnoliaceae: 'Magnolia family', Malvaceae: 'Mallow family',
  Meliaceae: 'Mahogany family', Moraceae: 'Mulberry family', Musaceae: 'Banana family', Myrtaceae: 'Myrtle family',
  Nothofagaceae: 'Southern beech family', Nyssaceae: 'Tupelo family', Oleaceae: 'Olive family', Pinaceae: 'Pine family',
  Platanaceae: 'Plane family', Proteaceae: 'Protea family', Rhamnaceae: 'Buckthorn family', Rosaceae: 'Rose family',
  Rubiaceae: 'Coffee family', Rutaceae: 'Citrus family', Salicaceae: 'Willow family', Santalaceae: 'Sandalwood family',
  Sapindaceae: 'Soapberry family', Simaroubaceae: 'Quassia family', Tamaricaceae: 'Tamarisk family', Taxaceae: 'Yew family',
  Theaceae: 'Tea family', Ulmaceae: 'Elm family', Urticaceae: 'Nettle family',
} // prettier-ignore

const nodes = new Map<string, Node>()
function add(node: Omit<Node, 'children'>) {
  const full: Node = { ...node, children: [] }
  nodes.set(full.id, full)
  full.parent?.children.push(full)
  return full
}
const ofTaxon = (taxon: Taxon, parent: Node) =>
  add({ id: taxon.latin, rank: taxon.rank, name: nameOf(taxon, 'en'), latin: taxon.latin, uses: taxon.uses, taxon, parent }) // prettier-ignore

export const roots = Object.entries(LEAVES).map(([id, { name }]) =>
  add({ id, rank: 'leaves', name, uses: 0, ...(id.endsWith('leaved') && { leafType: id }) }),
)
const rootOf = (of: string) => roots.find(({ id }) => LEAVES[id]!.classes.includes(of))!
const familyOf = new Map<string, Node>()
for (const [id, { class: of, genera }] of Object.entries(families)) {
  const node = add({ id, rank: 'family', name: FAMILIES[id] ?? id, latin: id, uses: 0, parent: rootOf(of) }) // prettier-ignore
  for (const genus of genera) familyOf.set(genus, node)
}
for (const taxon of TAXA) {
  const family = taxon.rank === 'genus' && familyOf.get(taxon.latin)
  if (!family) continue
  ofTaxon(taxon, family)
  family.uses += taxon.uses
  family.parent!.uses += taxon.uses
}
for (const taxon of TAXA) {
  const genus = taxon.rank === 'species' && nodes.get(genusOf(taxon.latin))
  if (!genus) continue
  const species = ofTaxon(taxon, genus)
  for (const { name, uses } of bySpecies(taxon.latin))
    add({ id: `${taxon.latin} '${name}'`, rank: 'cultivar', name, uses, parent: species })
}
for (const { children } of nodes.values()) children.sort((a, b) => b.uses - a.uses)
roots.sort((a, b) => b.uses - a.uses)

export const nodeById = (id: string | undefined) => (id ? nodes.get(id) : undefined)

/** From the leaves down to the node */
export function pathTo(node: Node | undefined): Node[] {
  return node ? [...pathTo(node.parent), node] : []
}
