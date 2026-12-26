import {
  type Choice,
  cultivarEdit,
  CULTIVARS,
  DATA_UNTIL,
  editsFor,
  freeEdits,
  type Lang,
  nameOf,
  readTags,
  searchTrees,
  type TagEdit,
  TAXA,
  type Taxon,
} from '@osm-editor-kit/tree-taxonomy-data'

const $ = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!
const search = $<HTMLInputElement>('search')
const tagsInput = $<HTMLTextAreaElement>('tags')
const filter = $<HTMLInputElement>('filter')
const langSelect = $<HTMLSelectElement>('lang')

let within: Taxon | undefined

/** An element with text children only: names come from data, so nothing is parsed as HTML */
function el(tag: string, ...children: (string | Node)[]) {
  const node = document.createElement(tag)
  node.append(...children)
  return node
}

const lang = () => langSelect.value as Lang
const tags = () =>
  Object.fromEntries(
    tagsInput.value
      .split('\n')
      .filter((line) => line.includes('='))
      .map((line) => {
        const at = line.indexOf('=')
        return [line.slice(0, at).trim(), line.slice(at + 1).trim()]
      }),
  )

function write(edits: TagEdit[]) {
  const next: Record<string, string> = tags()
  for (const { key, value } of edits) {
    if (value === undefined) delete next[key]
    else next[key] = value
  }
  tagsInput.value = Object.entries(next)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')
  $('edits').textContent =
    edits
      .map(({ key, value }) => (value === undefined ? `- ${key}` : `+ ${key}=${value}`))
      .join('\n') || 'Nothing: the tags said so already'
  setScope(undefined)
}

function setScope(taxon: Taxon | undefined) {
  within = taxon
  search.value = ''
  render()
  if (taxon) search.focus()
}

const latinOf = (choice: Choice) =>
  choice.kind === 'taxon'
    ? choice.taxon.latin
    : choice.kind === 'group'
      ? choice.group.genus
      : choice.cultivar.species

function option(
  name: string,
  hint: string | undefined,
  latin: string,
  kind: string,
  edits: () => TagEdit[],
) {
  // prettier-ignore
  const label = el('span', name)
  if (hint) label.append(' ', el('small', `(${hint})`))
  const button = el('button', label, el('small', kind), el('i', latin))
  button.addEventListener('click', () => write(edits()))
  return el('li', button)
}

function renderHits() {
  const text = search.value
  const hits = searchTrees(text, { lang: lang(), limit: 30, ...(within && { within }) })
  const items = hits.map(({ choice, name, matched }) =>
    option(
      name,
      matched,
      latinOf(choice),
      choice.kind === 'cultivar'
        ? 'cultivar'
        : choice.kind === 'taxon' && choice.taxon.rank === 'genus'
          ? 'genus'
          : '',
      () => editsFor(tags(), choice, lang()),
    ),
  )
  const typed = () =>
    within?.rank === 'species' ? cultivarEdit(tags(), text) : freeEdits(tags(), text)
  const known = hits.some(({ name }) => name.toLowerCase() === text.trim().toLowerCase())
  if (text.trim() && !known && typed().length > 0) {
    items.push(option(`Use '${text.trim()}'`, undefined, 'not in the list', '', typed))
  }
  $('hits').replaceChildren(...(items.length > 0 ? items : [el('li', 'Nothing found')]))
}

function renderReading() {
  const { taxon, group, genus, species, cultivar } = readTags(tags())
  const name = group?.[lang()] ?? (taxon ? nameOf(taxon, lang()) : undefined)
  const latin = taxon?.latin ?? species ?? genus
  $('reading').textContent = latin
    ? `Reads as: ${[name, latin].filter(Boolean).join(', ')}${cultivar ? `, cultivar '${cultivar}'` : ''}${taxon ? '' : ' (not in the list)'}`
    : 'Reads as: no kind of tree'
  const more = taxon && !cultivar ? el('button', taxon.rank === 'genus' ? 'Which species?' : 'Add a cultivar') : undefined // prettier-ignore
  more?.addEventListener('click', () => setScope(taxon))
  $('next').replaceChildren(...(more ? [more] : []))
}

function render() {
  search.placeholder = within
    ? `${within.rank === 'genus' ? 'Species' : 'Cultivars'} of ${nameOf(within, lang())}`
    : 'Kirsche, Winterlinde, Boskoop, Quercus …'
  const back = el('button', 'Search all trees')
  back.addEventListener('click', () => setScope(undefined))
  $('scope').hidden = !within
  $('scope').replaceChildren(back)
  renderHits()
  renderReading()
}

const cultivarsOf = Map.groupBy(CULTIVARS, ({ species }) => species)
const table = [...TAXA]
  .toSorted((a, b) => b.uses - a.uses)
  .map((taxon) => {
    const cultivars = (cultivarsOf.get(taxon.latin) ?? []).map(({ name }) => name)
    const link = document.createElement('a')
    if (taxon.wikidata) {
      link.href = `https://www.wikidata.org/wiki/${taxon.wikidata}`
      link.textContent = taxon.wikidata
    }
    const list = cultivars.length > 0 ? el('details', el('summary', String(cultivars.length)), cultivars.join(', ')) : '' // prettier-ignore
    const count = el('td', taxon.uses.toLocaleString('en'))
    count.className = 'number'
    const cells = [el('i', taxon.latin), taxon.de.join(', '), taxon.en.join(', '), (taxon.synonyms ?? []).join(', '), list] // prettier-ignore
    const row = el('tr', ...cells.map((cell) => el('td', cell)), count, el('td', link))
    return { row, text: [taxon.latin, ...taxon.de, ...taxon.en, ...(taxon.synonyms ?? []), ...cultivars].join('\n').toLowerCase() } // prettier-ignore
  })
$('rows').append(...table.map(({ row }) => row))

const count = (rank: Taxon['rank']) => TAXA.filter((taxon) => taxon.rank === rank).length
$('stats').textContent =
  `${count('genus')} genera, ${count('species')} species and ${CULTIVARS.length} cultivars from all over the world. Counts from ${DATA_UNTIL.slice(0, 10)}.`

search.addEventListener('input', renderHits)
search.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') $('hits').querySelector('button')?.click()
})
tagsInput.addEventListener('input', renderReading)
langSelect.addEventListener('change', render)
filter.addEventListener('input', () => {
  const text = filter.value.trim().toLowerCase()
  for (const entry of table) entry.row.hidden = !entry.text.includes(text)
})
render()
