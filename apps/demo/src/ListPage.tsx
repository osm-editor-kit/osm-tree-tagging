import {
  bySpecies,
  CULTIVARS,
  DATA_UNTIL,
  editsFor,
  type Lang,
  LANGS,
  TAXA,
  type Taxon,
  withLeaves,
} from '@osm-editor-kit/tree-taxonomy-data'
import { getRouteApi, Link } from '@tanstack/react-router'
import { memo, useDeferredValue } from 'react'
import { applyEdits } from './tags.ts'
import { Card, ExternalLink, field } from './ui.tsx'

const route = getRouteApi('/list')
const languageName = new Intl.DisplayNames('en', { type: 'language' })
const count = (rank: Taxon['rank']) => TAXA.filter((taxon) => taxon.rank === rank).length
const trees = TAXA.toSorted((a, b) => b.uses - a.uses).map((taxon) => ({
  taxon,
  text: [
    taxon.latin,
    ...Object.values(taxon.names).flat(),
    ...(taxon.synonyms ?? []),
    ...bySpecies(taxon.latin).map(({ name }) => name),
  ]
    .join('\n')
    .toLowerCase(),
}))

export function ListPage() {
  const { q = '', lang = 'de' } = route.useSearch()
  const navigate = route.useNavigate()
  const change = (next: { q?: string | undefined; lang?: Lang }) =>
    void navigate({ search: (old) => ({ ...old, ...next }), replace: true, resetScroll: false })
  return (
    <Card aria-label="All trees in the list">
      <p className="text-sm text-gray-600 dark:text-gray-400">
        {count('genus')} genera, {count('species')} species and {CULTIVARS.length} cultivars from
        all over the world, with names in {LANGS.length} languages. The most mapped come first.
        Counts from {DATA_UNTIL.slice(0, 10)}.
      </p>
      <input
        type="search"
        autoComplete="off"
        spellCheck={false}
        aria-label="Filter the list"
        placeholder="Filter by any name, in any language"
        value={q}
        onChange={(event) => change({ q: event.target.value || undefined })}
        className={`${field} mt-3`}
      />
      <Table query={useDeferredValue(q)} lang={lang} onLang={(next) => change({ lang: next })} />
    </Card>
  )
}

const cell = 'py-2 pr-4 align-top'
const head = `${cell} sticky top-0 bg-white text-left font-semibold whitespace-nowrap dark:bg-gray-900`

function Table(props: { query: string; lang: Lang; onLang: (lang: Lang) => void }) {
  const query = props.query.trim().toLowerCase()
  const rows = trees.filter(({ text }) => text.includes(query))
  return (
    <div className="mt-3 max-h-[70vh] overflow-auto">
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className={head}>Scientific name</th>
            <th className={head}>English</th>
            <th className={head}>
              <select
                aria-label="Language of the names in this column"
                value={props.lang}
                onChange={(event) => props.onLang(event.target.value as Lang)}
                className="cursor-pointer rounded-sm bg-transparent font-semibold dark:bg-gray-900"
              >
                {LANGS.filter((lang) => lang !== 'en').map((lang) => (
                  <option key={lang} value={lang}>
                    {languageName.of(lang)}
                  </option>
                ))}
              </select>
            </th>
            <th className={head}>Also understood</th>
            <th className={head}>Cultivars</th>
            <th className={`${head} text-right`}>In OSM</th>
            <th className={head}>Wikidata</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-white/10">
          {rows.map(({ taxon }) => (
            <Row key={taxon.latin} taxon={taxon} lang={props.lang} />
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="py-4 text-sm text-gray-500">Nothing found</p>}
    </div>
  )
}

const Row = memo(function Row({ taxon, lang }: { taxon: Taxon; lang: Lang }) {
  const cultivars = bySpecies(taxon.latin).map(({ name }) => name)
  return (
    <tr>
      <td className={cell}>
        <Link
          to="/"
          search={{
            tags: applyEdits({}, withLeaves({}, editsFor({}, { kind: 'taxon', taxon }, 'en'))),
          }}
          title="Try its tags"
          className="italic hover:underline"
        >
          {taxon.latin}
        </Link>
      </td>
      <td className={cell}>{taxon.names.en?.join(', ')}</td>
      <td className={cell} lang={lang}>
        {taxon.names[lang]?.join(', ')}
      </td>
      <td className={`${cell} italic`}>{taxon.synonyms?.join(', ')}</td>
      <td className={cell}>
        {cultivars.length > 0 && (
          <details>
            <summary className="cursor-pointer">{cultivars.length}</summary>
            {cultivars.join(', ')}
          </details>
        )}
      </td>
      <td className={`${cell} text-right tabular-nums`}>{taxon.uses.toLocaleString('en')}</td>
      <td className={cell}>
        {taxon.wikidata && (
          <ExternalLink href={`https://www.wikidata.org/wiki/${taxon.wikidata}`}>
            {taxon.wikidata}
          </ExternalLink>
        )}
      </td>
    </tr>
  )
})
