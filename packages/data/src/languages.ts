/**
 * The languages with everyday names, by how often OSM has `species:<lang>` and `genus:<lang>` (docs/data.md). The codes are those
 * of OSM's keys. German and English are always there, the others are loaded when asked for.
 */
export const BASE_LANGS = ['de', 'en'] as const
export const MORE_LANGS = [
  'it',
  'fr',
  'pl',
  'es',
  'ja',
  'ro',
  'pt',
  'ru',
  'nl',
  'no',
  'fi',
] as const
export const LANGS = [...BASE_LANGS, ...MORE_LANGS] as const
export type Lang = (typeof LANGS)[number]
export type MoreLang = (typeof MORE_LANGS)[number]
