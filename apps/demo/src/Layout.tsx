import { Link, Outlet } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { ExternalLink } from './ui.tsx'

const tab =
  'cursor-pointer border-b-2 px-1 py-3 text-sm font-medium whitespace-nowrap border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:border-white/20 dark:hover:text-gray-200 aria-[current=page]:border-green-600 aria-[current=page]:text-green-700 dark:aria-[current=page]:border-green-400 dark:aria-[current=page]:text-green-400'

export function Layout() {
  return (
    <div className="mx-auto max-w-6xl px-4 text-gray-900 sm:px-6 dark:text-gray-100">
      <header className="pt-8">
        <h1 className="text-2xl font-semibold">Tree tagging</h1>
        <div className="mt-2 max-w-3xl space-y-2 text-gray-600 dark:text-gray-400">
          <p>
            A preview of the npm package{' '}
            <ExternalLink href="https://github.com/osm-editor-kit/osm-tree-tagging">
              @osm-editor-kit/tree-taxonomy-data
            </ExternalLink>
            . OpenStreetMap editors can use it to suggest the tags of a tree.
          </p>
          <p>
            People know a tree as “cherry”, “small-leaved lime” or “Boskoop”, OpenStreetMap asks for
            scientific names. The package connects the two: it finds the tree by its everyday name,
            knows which cultivar belongs to which species and which species to which genus, and
            writes the matching tags.
          </p>
        </div>
        <dl className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
          <Level tag="genus" value="Prunus">
            cherries, plums, almonds …
          </Level>
          <Arrow />
          <Level tag="species" value="Prunus avium">
            sweet cherry
          </Level>
          <Arrow />
          <Level tag="taxon:cultivar" value="Burlat">
            a variety of it
          </Level>
        </dl>
        <nav
          aria-label="Pages"
          className="mt-6 flex space-x-6 overflow-x-auto border-b sm:space-x-8 border-gray-200 dark:border-white/10"
        >
          <Link
            to="/"
            search={(old) => ({ tags: old.tags })}
            activeOptions={{ exact: true, includeSearch: false }}
            className={tab}
          >
            Try the tagging
          </Link>
          <Link
            to="/family-tree"
            search={(old) => ({ tags: old.tags })}
            activeOptions={{ includeSearch: false }}
            className={tab}
          >
            Family tree
          </Link>
          <Link
            to="/list"
            search={(old) => ({ tags: old.tags })}
            activeOptions={{ includeSearch: false }}
            className={tab}
          >
            All trees in the list
          </Link>
        </nav>
      </header>
      <main className="py-6">
        <Outlet />
      </main>
      <footer className="border-t border-gray-200 py-6 text-sm text-gray-500 dark:border-white/10 dark:text-gray-400">
        Tree counts: ©{' '}
        <ExternalLink href="https://www.openstreetmap.org/copyright">
          OpenStreetMap contributors
        </ExternalLink>{' '}
        (ODbL). Names: <ExternalLink href="https://www.wikidata.org/">Wikidata</ExternalLink> (CC0),
        checked against the <ExternalLink href="https://www.gbif.org/">GBIF</ExternalLink> backbone
        (CC BY 4.0).
      </footer>
    </div>
  )
}

function Level(props: { tag: string; value: string; children: ReactNode }) {
  return (
    <div className="rounded-md bg-white px-3 py-2 outline-1 -outline-offset-1 outline-gray-200 dark:bg-white/5 dark:outline-white/10">
      <dt className="font-mono text-xs">
        <span className="text-gray-500 dark:text-gray-400">{props.tag}=</span>
        {props.value}
      </dt>
      <dd className="text-gray-600 dark:text-gray-400">{props.children}</dd>
    </div>
  )
}
const Arrow = () => (
  <span aria-hidden="true" className="text-gray-400">
    →
  </span>
)
