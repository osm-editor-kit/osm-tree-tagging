import {
  type Choice,
  CULTIVARS,
  editsFor,
  withLeaves,
  LANGS,
  readTags,
  sameText,
} from '@osm-editor-kit/tree-taxonomy-data'
import { getRouteApi, Link } from '@tanstack/react-router'
import { clsx } from 'clsx'
import { useLayoutEffect, useRef, useState } from 'react'
import { type Node, nodeById, pathTo, roots } from './familyTree.ts'
import { taginfoUrl, treesOnMap } from './osmLinks.ts'
import { applyEdits, type TagRecord } from './tags.ts'
import { Card, ExternalLink } from './ui.tsx'

const route = getRouteApi('/family-tree')

const TITLES = ['Leaves', 'Family', 'Genus', 'Species', 'Cultivar']
const FEW = 10
const ROW = 48
const COLUMN = 180
/** Where a name starts, right of its dot */
const LABEL = 22

/** The branch the tags stand on */
function nodeOf(tags: TagRecord) {
  const { taxon, cultivar } = readTags(tags)
  const species = nodeById(taxon?.latin)
  const found = (cultivar && species?.children.find(({ name }) => sameText(name, cultivar))) || species // prettier-ignore
  return found ?? roots.find(({ leafType }) => leafType && leafType === tags.leaf_type)
}

type Placed = { key: string; node?: Node; more?: Node | 'roots'; hidden: number; y: number }

/** One column per level. The children stand around their parent, but never above the top */
function layout(path: Node[], full: ReadonlySet<string>) {
  const columns: Placed[][] = []
  let center = 0
  for (let depth = 0; depth <= path.length; depth++) {
    const parent = path[depth - 1]
    const all = depth === 0 ? roots : parent!.children
    if (all.length === 0) break
    const open = path[depth]
    const id = parent?.id ?? ''
    let shown = full.has(id) || all.length <= FEW + 1 ? all : all.slice(0, FEW)
    if (open && !shown.includes(open)) shown = [...shown, open]
    const hidden = all.length - shown.length
    const rows = shown.length + (hidden > 0 ? 1 : 0)
    const top = Math.max(0, center - ((rows - 1) * ROW) / 2)
    const column: Placed[] = shown.map((node, index) => ({ key: node.id, node, hidden: 0, y: top + index * ROW })) // prettier-ignore
    if (hidden > 0) column.push({ key: `more ${id}`, more: parent ?? 'roots', hidden, y: top + shown.length * ROW }) // prettier-ignore
    columns.push(column)
    center = column.find(({ node }) => node === open)?.y ?? top
  }
  return columns
}

/** The more it is mapped, the thicker the branch */
const thickness = (uses: number) => 1 + Math.log10(uses + 1) * 0.9

export function TreePage() {
  const { tags = {}, at } = route.useSearch()
  const navigate = route.useNavigate()
  const [full, setFull] = useState<ReadonlySet<string>>(new Set())
  const scroller = useRef<HTMLDivElement>(null)

  const tagged = nodeOf(tags)
  const selected = nodeById(at) ?? tagged ?? nodeById('Malus domestica')
  const path = pathTo(selected)
  const columns = layout(path, full)
  const height = Math.max(...columns.flat().map(({ y }) => y)) + ROW
  const width = columns.length * COLUMN

  // on a narrow screen the newest column comes into view, not the first one
  useLayoutEffect(() => {
    scroller.current?.scrollTo({ left: width, behavior: 'smooth' })
  }, [width])

  return (
    <Card aria-label="Family tree">
      <p className="max-w-3xl text-sm text-gray-600 dark:text-gray-400">
        How the trees of the list are related. Pick a branch to follow it; the thicker it is, the
        more of these trees OpenStreetMap has. The package knows the leaves, the genus and what is
        below it.
      </p>
      {selected && <Details node={selected} tags={tags} />}
      <div
        ref={scroller}
        className="-mx-4 mt-5 overflow-x-auto px-4 pb-2 sm:-mx-5 sm:px-5 [scrollbar-width:thin]"
      >
        <div style={{ width }}>
          <div className="flex border-b border-gray-200 pb-2 text-xs font-medium text-gray-500 dark:border-white/10 dark:text-gray-400">
            {columns.map((_, depth) => (
              <span key={TITLES[depth]} style={{ width: COLUMN, paddingLeft: LABEL }}>
                {TITLES[depth]}
              </span>
            ))}
          </div>
          <div className="relative mt-2" style={{ height }}>
            <svg
              aria-hidden="true"
              width={width}
              height={height}
              className="absolute inset-0 fill-none"
            >
              {columns.flatMap((column, depth) => {
                const from = columns[depth - 1]?.find(({ node }) => node === path[depth - 1])
                if (!from) return []
                // the open branch is drawn last, over the others
                return column
                  .toSorted(
                    (a, b) => Number(a.node === path[depth]) - Number(b.node === path[depth]),
                  )
                  .map(({ key, node, y }) => (
                    <Branch
                      key={key}
                      from={[(depth - 1) * COLUMN, from.y + ROW / 2]}
                      to={[depth * COLUMN + 8, y + ROW / 2]}
                      uses={node?.uses ?? 0}
                      isOpen={!!node && node === path[depth]}
                    />
                  ))
              })}
            </svg>
            {columns.map((column, depth) => (
              <ul key={TITLES[depth]} aria-label={TITLES[depth]}>
                {column.map(({ key, node, more, hidden, y }) => (
                  <li
                    key={key}
                    className="absolute flex items-center"
                    style={{ left: depth * COLUMN, top: y, width: COLUMN - 24, height: ROW }}
                  >
                    {node ? (
                      <NodeButton
                        node={node}
                        isOpen={node === path[depth]}
                        isSelected={node === selected}
                        onClick={() =>
                          void navigate({
                            search: (old) => ({ ...old, at: node.id }),
                            resetScroll: false,
                          })
                        }
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setFull((old) =>
                            new Set(old).add(more === 'roots' || !more ? '' : more.id),
                          )
                        }
                        style={{ marginLeft: LABEL }}
                        className="cursor-pointer rounded-sm bg-white pr-1 text-sm text-green-700 hover:underline dark:bg-gray-900 dark:text-green-400"
                      >
                        {hidden} more …
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </div>
    </Card>
  )
}

function Branch(props: {
  from: [number, number]
  to: [number, number]
  uses: number
  isOpen: boolean
}) {
  const [x, y] = props.to
  // it leaves behind the name of the parent
  const [start, startY] = [props.from[0] + COLUMN - 24, props.from[1]]
  const middle = (start + x) / 2
  return (
    <path
      d={`M${start} ${startY} C${middle} ${startY} ${middle} ${y} ${x} ${y}`}
      strokeWidth={thickness(props.uses)}
      strokeLinecap="round"
      className={
        props.isOpen
          ? 'stroke-green-600 dark:stroke-green-400'
          : 'stroke-gray-300 dark:stroke-gray-700'
      }
    />
  )
}

function NodeButton(props: {
  node: Node
  isOpen: boolean
  isSelected: boolean
  onClick: () => void
}) {
  const { node, isOpen, isSelected } = props
  const size = 6 + thickness(node.uses)
  return (
    <button
      type="button"
      aria-expanded={node.children.length > 0 ? isOpen : undefined}
      aria-current={isSelected || undefined}
      onClick={props.onClick}
      title={`${node.name}${node.uses ? `: ${node.uses.toLocaleString('en')} ${countedIn(node)}` : ''}`}
      className="group flex w-full min-w-0 cursor-pointer items-center rounded-md py-1 text-left text-sm focus-visible:outline-2 focus-visible:outline-green-600"
    >
      <span className="flex shrink-0 justify-center" style={{ width: LABEL - 5 }}>
        <span
          style={{ width: size, height: size }}
          className={clsx(
            'rounded-full',
            isOpen
              ? 'bg-green-600 dark:bg-green-400'
              : 'bg-gray-300 group-hover:bg-green-600/60 dark:bg-gray-600 dark:group-hover:bg-green-400/60',
          )}
        />
      </span>
      <span className="min-w-0 rounded-md px-1.5 py-0.5 group-hover:bg-gray-100 group-aria-[current=true]:bg-green-600/10 dark:group-hover:bg-white/5 dark:group-aria-[current=true]:bg-green-400/10">
        <span className={clsx('block truncate', isOpen ? 'font-semibold' : 'font-medium')}>
          {node.name}
        </span>
        {node.latin && node.latin !== node.name && (
          <i className="block truncate text-xs text-gray-500 dark:text-gray-400">{node.latin}</i>
        )}
      </span>
      {isOpen && node.children.length > 0 && (
        <span
          aria-hidden="true"
          style={{ height: thickness(node.uses) }}
          className="ml-1 min-w-1 flex-1 rounded-l-full bg-green-600 dark:bg-green-400"
        />
      )}
    </button>
  )
}

/** Cultivars are counted in the extract of Germany only (docs/data.md) */
const countedIn = ({ rank }: Node) => (rank === 'cultivar' ? 'in Germany' : rank === 'leaves' ? 'in OpenStreetMap with their genus' : 'in OpenStreetMap') // prettier-ignore

const WINTER: Record<string, string> = { deciduous: 'bare', evergreen: 'evergreen' }

/** What the picked branch is, and the tags of it */
function Details({ node, tags }: { node: Node; tags: TagRecord }) {
  const { taxon } = node
  const choice: Choice | undefined = taxon
    ? { kind: 'taxon', taxon }
    : node.rank === 'cultivar'
      ? {
          kind: 'cultivar',
          cultivar: CULTIVARS.find(
            ({ species, name }) => species === node.parent!.id && name === node.name,
          )!,
        }
      : undefined
  const editsOn = (on: TagRecord) =>
    choice
      ? withLeaves(on, editsFor(on, choice, 'en'))
      : node.leafType
        ? [...editsFor(on, undefined, 'en'), { key: 'leaf_type', value: node.leafType }]
        : undefined
  const [ownEdits, writtenEdits] = [editsOn({}), editsOn(tags)]
  const own = ownEdits && applyEdits({}, ownEdits)
  const written = writtenEdits && applyEdits(tags, writtenEdits)
  const winter =
    choice && own ? (WINTER[own.leaf_cycle ?? ''] ?? 'the name does not say') : undefined
  const below = node.children[0]?.rank
  const plural = { leaves: '', family: 'families', genus: 'genera', species: 'species', cultivar: 'cultivars' } // prettier-ignore
  const single = { ...plural, family: 'family', genus: 'genus', cultivar: 'cultivar' }
  const onMap = treesOnMap(node)
  const facts = [
    node.uses > 0 && `${node.uses.toLocaleString('en')} ${countedIn(node)}`,
    below &&
      `${node.children.length} ${(node.children.length === 1 ? single : plural)[below]} in the list`,
  ].filter(Boolean)
  return (
    <div className="mt-4 rounded-md bg-gray-50 p-4 text-sm dark:bg-white/5">
      <h2 className="text-base font-semibold">
        {node.name}
        {node.latin && node.latin !== node.name && (
          <i className="font-normal text-gray-500 dark:text-gray-400"> {node.latin}</i>
        )}
      </h2>
      <p className="mt-0.5 text-gray-600 dark:text-gray-400">
        {facts.join(' · ')}
        {taxon?.wikidata && (
          <>
            {' · '}
            <ExternalLink href={`https://www.wikidata.org/wiki/${taxon.wikidata}`}>
              Wikidata
            </ExternalLink>
          </>
        )}
        {onMap && (
          <>
            {' · '}
            <ExternalLink href={onMap.url}>
              {onMap.isWorldwide
                ? 'Show them all on a map'
                : 'Show them on a map, section by section'}
            </ExternalLink>
          </>
        )}
      </p>
      {winter && (
        <p className="mt-2">
          <span className="text-gray-500 dark:text-gray-400">In winter:</span> {winter}
        </p>
      )}
      {taxon && (
        <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {LANGS.filter((lang) => lang !== 'en' && taxon.names[lang]?.[0]).map((lang) => (
            <div key={lang} className="flex gap-1.5">
              <dt className="text-gray-500 uppercase dark:text-gray-400">{lang}:</dt>
              <dd lang={lang}>{taxon.names[lang]![0]}</dd>
            </div>
          ))}
        </dl>
      )}
      {own && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {Object.entries(own).map(([key, value]) => (
            <a
              key={key}
              href={taginfoUrl(key, value!)}
              target="_blank"
              rel="noreferrer"
              title="Open in taginfo"
              className="rounded-sm bg-white px-1.5 py-0.5 font-mono text-xs outline-1 -outline-offset-1 outline-gray-200 hover:text-green-700 hover:underline dark:bg-white/5 dark:outline-white/10 dark:hover:text-green-400"
            >
              {key}={value}
            </a>
          ))}
          <Link
            to="/"
            search={{ tags: written }}
            className="ml-1 font-medium text-green-700 hover:underline dark:text-green-400"
          >
            Use these tags
          </Link>
        </div>
      )}
    </div>
  )
}
