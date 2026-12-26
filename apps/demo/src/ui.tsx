import { clsx } from 'clsx'
import type { ComponentProps } from 'react'

/** Opens a new tab: the search and the tags stay where they are */
export const ExternalLink = (props: { href: string; children: string }) => (
  <a
    {...props}
    target="_blank"
    rel="noreferrer"
    className="text-green-700 underline decoration-green-700/30 underline-offset-2 hover:decoration-current dark:text-green-400 dark:decoration-green-400/30"
  />
)

export const field =
  'w-full rounded-md bg-white px-3 py-2 text-base text-gray-900 outline-1 -outline-offset-1 outline-gray-300 placeholder:text-gray-400 focus:outline-2 focus:-outline-offset-2 focus:outline-green-600 sm:text-sm dark:bg-white/5 dark:text-gray-100 dark:outline-white/10 dark:placeholder:text-gray-500 dark:focus:outline-green-500'

export const Card = ({ className, ...props }: ComponentProps<'section'>) => (
  <section
    {...props}
    className={clsx(
      'min-w-0 rounded-lg bg-white p-4 shadow-sm outline-1 outline-gray-900/5 sm:p-5 dark:bg-gray-900 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10',
      className,
    )}
  />
)
