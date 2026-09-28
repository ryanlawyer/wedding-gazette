'use client'

import { createContext, type ReactNode, useContext } from 'react'
import { emptyContentMap, type ContentMap, type Photo } from '@/domain/content'
import type { PublicationDoc } from '@/domain/types'

export type RenderMode = 'edit' | 'read' | 'print'
export type PhotoVariantRequest = 'thumb' | 'preview' | 'print'

export interface RenderContextValue {
  doc: PublicationDoc | null
  content: ContentMap
  mode: RenderMode
  photoSrc: (photo: Photo, variant: PhotoVariantRequest) => string
}

const RenderContext = createContext<RenderContextValue>({
  doc: null, content: emptyContentMap(), mode: 'edit', photoSrc: () => '',
})

export function RenderProvider({ value, children }: { value: RenderContextValue; children: ReactNode }) {
  return <RenderContext.Provider value={value}>{children}</RenderContext.Provider>
}

export const useRender = (): RenderContextValue => useContext(RenderContext)
