import { parseSearchWith, stringifySearchWith } from '@tanstack/react-router'

const stringify = stringifySearchWith(JSON.stringify)
const SAFE: Record<string, string> = { '%22': '"', '%2C': ',', '%27': "'", '%3A': ':', '%7B': '{', '%7D': '}' } // prettier-ignore

/** `?tags={"genus":"Prunus"}` instead of its percent-encoded form, so that a shared link can be read */
export const routerSearch = {
  parse: parseSearchWith(JSON.parse),
  stringify: (search: Record<string, unknown>) =>
    stringify(search).replace(/%(22|2C|27|3A|7B|7D)/g, (code) => SAFE[code]!),
}
