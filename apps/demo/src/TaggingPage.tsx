import { CheckIcon, ChevronRightIcon } from '@heroicons/react/20/solid'
import {
  bySpecies,
  type Choice,
  cultivarEdit,
  editsFor,
  freeEdits,
  genusOf,
  groupName,
  latinOfGroup,
  type Hit,
  type Lang,
  LANGS,
  nameOf,
  readTags,
  type Reading,
  sameText,
  searchTrees,
  withLeaves,
  type TagEdit,
  type Taxon,
  taxonByName,
} from '@osm-editor-kit/tree-taxonomy-data'
import { getRouteApi, Link } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { applyEdits, fromText, type TagRecord, toText } from './tags.ts'
import { Card, field } from './ui.tsx'

const route = getRouteApi('/')

type Level = 'genus' | 'species' | 'cultivar'

export function TaggingPage() {
  const { tags = {} } = route.useSearch()
  const navigate = route.useNavigate()
  const search = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<string>()
  const [asked, setLevel] = useState<Level>('genus')
  const [edits, setEdits] = useState<TagEdit[]>()

  const reading = readTags(tags)
  const { taxon } = reading
  const species = taxon?.rank === 'species' ? taxon : undefined
  const genus = species ? taxonByName(genusOf(species.latin)) : taxon
  const parents = { genus: undefined, species: genus, cultivar: species }
  // the tags may have lost what the level stands on
  const level = parents[asked] ? asked : 'genus'
  const within = parents[level]

  const setTags = (next: TagRecord, replace: boolean) =>
    navigate({
      search: { tags: Object.keys(next).length > 0 ? next : undefined },
      replace,
      resetScroll: false,
    })
  // without a name the leaves are all one knows of the tree: the filter is the tag. With a name it only filters
  const isNamed = reading.genus !== undefined
  const leafType = isNamed ? filter : tags.leaf_type
  const filterBy = (value: string | undefined) => {
    setFilter(value)
    if (!isNamed) write([{ key: 'leaf_type', value }])
    search.current?.focus()
  }
  const write = (choice: TagEdit[]) => {
    const list = withLeaves(tags, choice)
    setEdits(list)
    void setTags(applyEdits(tags, list), false)
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card aria-labelledby="catalogue">
        <h2 id="catalogue" className="font-semibold">
          {within ? (
            <>
              Search and pick a {level} of {nameOf(within, 'en')}
              {nameOf(within, 'en') !== within.latin && <Latin> {within.latin}</Latin>}
            </>
          ) : (
            'Search and pick a tree'
          )}
        </h2>
        <Levels
          level={level}
          reading={reading}
          genus={genus}
          species={species}
          onLevel={(next) => {
            setLevel(next)
            setQuery('')
            search.current?.focus()
          }}
        />
        <input
          ref={search}
          type="search"
          autoComplete="off"
          spellCheck={false}
          aria-labelledby="catalogue"
          placeholder={within ? undefined : 'Cherry, Winterlinde, Boskoop, Érable, Quercus …'}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className={`${field} mt-3`}
        />
        {!within && (
          <div role="group" aria-label="Leaves" className="mt-3 grid grid-cols-2 gap-2">
            {LEAVES.map(({ value, name }) => (
              <button
                key={value}
                type="button"
                aria-pressed={leafType === value}
                onClick={() => filterBy(leafType === value ? undefined : value)}
                className="cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium outline-1 -outline-offset-1 outline-gray-300 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-green-600 aria-pressed:bg-green-600/10 aria-pressed:text-green-800 aria-pressed:outline-green-600 dark:outline-white/10 dark:hover:bg-white/5 dark:aria-pressed:text-green-300"
              >
                {name}
              </button>
            ))}
          </div>
        )}
        <Hits
          leafType={within ? undefined : leafType}
          query={query}
          within={within}
          tags={tags}
          onWrite={write}
        />
      </Card>
      <Card aria-labelledby="tags">
        <h2 id="tags" className="font-semibold">
          Tags of the tree
        </h2>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Pick a tree, or edit them to see what the package reads. One <code>key=value</code> per
          line. The address of this page keeps them.
        </p>
        <TagsInput
          tags={tags}
          onChange={(next) => {
            setEdits(undefined)
            void setTags(next, true)
          }}
        />
        <ReadsAs reading={reading} leafType={tags.leaf_type} />
        {edits && (
          <>
            <h3 className="mt-5 text-sm font-semibold">The last choice changed</h3>
            <pre className="mt-1 font-mono text-sm whitespace-pre-wrap text-gray-600 dark:text-gray-400">
              {edits
                .map(({ key, value }) => (value === undefined ? `− ${key}` : `+ ${key}=${value}`))
                .join('\n') || 'Nothing, the tags said so already'}
            </pre>
          </>
        )}
      </Card>
    </div>
  )
}

const LEAVES = [
  { value: 'broadleaved', name: 'Broadleaved' },
  { value: 'needleleaved', name: 'Needleleaved' },
]

const Latin = (props: { children: React.ReactNode }) => (
  <i className="font-normal text-gray-500 dark:text-gray-400">{props.children}</i>
)

/** Where the tree is in the hierarchy. A level searches below the one before it */
function Levels(props: {
  level: Level
  reading: Reading
  genus: Taxon | undefined
  species: Taxon | undefined
  onLevel: (level: Level) => void
}) {
  const { level, reading, genus, species, onLevel } = props
  const named = (taxon: Taxon | undefined) =>
    taxon && { name: nameOf(taxon, 'en'), latin: taxon.latin }
  const steps = [
    { id: 'genus', title: 'Genus', value: reading.group && !reading.group.species && genus ? { name: groupName(reading.group, 'en'), latin: genus.latin } : named(genus), isOpen: true },
    { id: 'species', title: 'Species', value: reading.group?.taxon ? { name: groupName(reading.group, 'en'), latin: reading.group.taxon } : named(species), isOpen: !!genus },
    { id: 'cultivar', title: 'Cultivar', value: reading.cultivar ? { name: reading.cultivar, latin: undefined } : undefined, isOpen: !!species },
  ] as const // prettier-ignore
  return (
    <ol className="mt-3 flex divide-x divide-gray-200 rounded-md outline-1 -outline-offset-1 outline-gray-200 dark:divide-white/10 dark:outline-white/10">
      {steps.map(({ id, title, value, isOpen }) => (
        <li key={id} className="min-w-0 flex-1">
          <button
            type="button"
            disabled={!isOpen}
            aria-current={id === level ? 'step' : undefined}
            onClick={() => onLevel(id)}
            className="group flex size-full cursor-pointer flex-col px-3 py-2 text-left text-sm hover:bg-gray-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-green-600 disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent dark:hover:bg-white/5"
          >
            <span className="flex w-full items-center justify-between gap-1 text-xs text-gray-500 group-aria-[current=step]:font-semibold group-aria-[current=step]:text-green-700 dark:text-gray-400 dark:group-aria-[current=step]:text-green-400">
              {title}
              {id !== 'cultivar' && (
                <ChevronRightIcon aria-hidden="true" className="size-4 text-gray-400" />
              )}
            </span>
            {value ? (
              <>
                <span className="w-full truncate font-medium">{value.name}</span>
                {value.latin && value.latin !== value.name && (
                  <i className="w-full truncate text-xs text-gray-500 dark:text-gray-400">
                    {value.latin}
                  </i>
                )}
              </>
            ) : (
              <span className="text-gray-400 dark:text-gray-500">{isOpen ? 'any' : '–'}</span>
            )}
          </button>
        </li>
      ))}
    </ol>
  )
}

/** What is typed stays as it is until the field is left; the address gets the tags in it */
function TagsInput(props: { tags: TagRecord; onChange: (tags: TagRecord) => void }) {
  const [draft, setDraft] = useState<string>()
  return (
    <textarea
      rows={6}
      spellCheck={false}
      aria-labelledby="tags"
      value={draft ?? toText(props.tags)}
      onChange={(event) => {
        setDraft(event.target.value)
        props.onChange(fromText(event.target.value))
      }}
      onBlur={() => setDraft(undefined)}
      className={`${field} mt-3 font-mono`}
    />
  )
}

function ReadsAs(props: { reading: Reading; leafType: string | undefined }) {
  const { taxon, group, genus, species, cultivar } = props.reading
  const latin = group?.taxon ?? taxon?.latin ?? species ?? genus
  if (!latin)
    return (
      <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
        Reads as:{' '}
        {LEAVES.some(({ value }) => value === props.leafType)
          ? `a ${props.leafType} tree, no more is known`
          : 'no kind of tree'}
      </p>
    )
  const names = LANGS.flatMap((lang) => {
    const name = group ? group.names[lang]?.[0] : taxon?.names[lang]?.[0]
    return name ? [{ lang, name }] : []
  })
  const isFirst = ({ lang }: { lang: Lang }) => lang === 'en' || lang === 'de'
  const rest = names.filter((name) => !isFirst(name))
  return (
    <div className="mt-3 text-sm">
      <p role="status">
        Reads as: <i>{latin}</i>
        {cultivar && `, cultivar ‘${cultivar}’`}
        {!taxon && ' (not in the list)'}
      </p>
      {names.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          <dl className="contents">
            {names
              .filter(isFirst)
              .toReversed()
              .map((name) => (
                <Name key={name.lang} {...name} />
              ))}
          </dl>
          {rest.length > 0 && (
            <details className="open:basis-full">
              <summary
                aria-label={`${rest.length} more languages`}
                className="w-fit cursor-pointer list-none rounded-sm px-1.5 text-gray-500 inset-ring inset-ring-gray-300 hover:bg-gray-100 dark:text-gray-400 dark:inset-ring-white/15 dark:hover:bg-white/10"
              >
                …
              </summary>
              <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                {rest.map((name) => (
                  <Name key={name.lang} {...name} />
                ))}
              </dl>
            </details>
          )}
        </div>
      )}
      <Link
        to="/family-tree"
        search={(old) => ({ tags: old.tags })}
        className="mt-3 inline-block font-medium text-green-700 hover:underline dark:text-green-400"
      >
        Show it in the family tree
      </Link>
    </div>
  )
}

const Name = ({ lang, name }: { lang: Lang; name: string }) => (
  <div className="flex gap-1.5">
    <dt className="text-gray-500 uppercase dark:text-gray-400">{lang}:</dt>
    <dd lang={lang}>{name}</dd>
  </div>
)

const latinOf = (choice: Choice) =>
  choice.kind === 'taxon'
    ? choice.taxon.latin
    : choice.kind === 'group'
      ? latinOfGroup(choice.group)
      : choice.cultivar.species
const rankOf = (choice: Choice) =>
  choice.kind === 'taxon'
    ? choice.taxon.rank
    : choice.kind === 'cultivar'
      ? 'cultivar'
      : choice.group.species
        ? 'subspecies'
        : 'genus'

/** The choice the tags stand for now */
function chosen({ taxon, group, cultivar }: Reading): Hit | undefined {
  if (group && !cultivar) return { choice: { kind: 'group', group }, name: groupName(group, 'en') }
  if (!taxon) return undefined
  const known =
    cultivar &&
    bySpecies(taxon.latin).find(({ name, also = [] }) =>
      [name, ...also].some((other) => sameText(other, cultivar)),
    )
  return known
    ? { choice: { kind: 'cultivar', cultivar: known }, name: known.name }
    : { choice: { kind: 'taxon', taxon }, name: nameOf(taxon, 'en') }
}
const keyOf = (choice: Choice) =>
  `${choice.kind} ${choice.kind === 'group' ? choice.group.id : latinOf(choice)} ${choice.kind === 'cultivar' ? choice.cultivar.name : ''}`

function Hits(props: {
  leafType: string | undefined
  query: string
  within: Taxon | undefined
  tags: TagRecord
  onWrite: (edits: TagEdit[]) => void
}) {
  const { leafType, query, within, tags, onWrite } = props
  const text = query.trim()
  const current = chosen(readTags(tags))
  const currentKey = current && keyOf(current.choice)
  const found = searchTrees(text, { lang: 'en', also: LANGS, limit: within && !text ? 200 : 30, ...(within && { within }), ...(leafType && { leafType }) }) // prettier-ignore
  // before anything is typed the list is a suggestion: what the tags say comes first
  const missing = !text && !within && !leafType && current && !found.some(({ choice }) => keyOf(choice) === currentKey) // prettier-ignore
  const hits = missing ? [current, ...found] : found
  const typed = within?.rank === 'species' ? cultivarEdit(tags, text) : freeEdits(tags, text)
  const offerTyped = text && typed.length > 0 && !hits.some(({ name }) => sameText(name, text))
  return (
    <ul className="-mx-3 mt-3 h-96 space-y-0.5 overflow-y-auto px-3 [scrollbar-width:thin]">
      {hits.map(({ choice, name, matched, lang }) => {
        const latin = latinOf(choice)
        return (
          <Option
            key={keyOf(choice)}
            current={keyOf(choice) === currentKey}
            onClick={() => onWrite(editsFor(tags, choice, lang ?? 'en'))}
            name={name}
            matched={matched}
            lang={lang}
            latin={name === latin ? undefined : latin}
            rank={rankOf(choice)}
          />
        )
      })}
      {offerTyped && (
        <Option
          current={false}
          onClick={() => onWrite(typed)}
          name={`Use “${text}”`}
          latin="not in the list"
        />
      )}
      {hits.length === 0 && !offerTyped && (
        <li className="px-3 py-2 text-sm text-gray-500">Nothing found</li>
      )}
    </ul>
  )
}

function Option(props: {
  current: boolean
  onClick: () => void
  name: string
  matched?: string | undefined
  lang?: Lang | undefined
  latin?: string | undefined
  rank?: string | undefined
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={props.current}
        onClick={props.onClick}
        className="group flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-gray-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-green-600 aria-pressed:bg-green-600/10 dark:hover:bg-white/5 dark:aria-pressed:bg-green-400/10"
      >
        <span className="min-w-0 flex-1">
          <span className="font-medium group-aria-pressed:font-semibold">{props.name}</span>
          {props.matched && (
            <span className="text-gray-500 dark:text-gray-400">
              {' '}
              ({props.lang && <span className="uppercase">{props.lang}: </span>}
              {props.matched})
            </span>
          )}
          {props.latin && <i className="block text-gray-500 dark:text-gray-400">{props.latin}</i>}
        </span>
        {props.rank && (
          <span className="shrink-0 text-xs text-gray-500 dark:text-gray-400">{props.rank}</span>
        )}
        {/* its place is kept in every row, so that the ranks stand in one column */}
        <CheckIcon
          aria-hidden="true"
          className="invisible size-5 shrink-0 text-green-600 group-aria-pressed:visible dark:text-green-400"
        />
      </button>
    </li>
  )
}
