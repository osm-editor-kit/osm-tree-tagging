import { LANGS, loadNames } from '@osm-editor-kit/tree-taxonomy-data'
import { RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { router } from './router.tsx'
import './style.css'

// An editor loads the language of its user; the preview shows what there is, so it takes all of them
await Promise.all(LANGS.map(loadNames))

createRoot(document.querySelector('#root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
