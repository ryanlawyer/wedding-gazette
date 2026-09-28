import type { Photo } from '@/domain/content'
import type { PhotoVariantRequest } from './RenderContext'


/** Authenticated URL used by the editor and the print renderer. */
export const editorPhotoSrc = (publicationId: string) => (photo: Photo, variant: PhotoVariantRequest): string =>
  `/api/publications/${publicationId}/photos/${photo.id}/${variant}`

/** Public URL used by the read-only web edition. */
export const readerPhotoSrc = (slug: string) => (photo: Photo, variant: PhotoVariantRequest): string =>
  `/api/read/${slug}/photos/${photo.id}/${variant === 'print' ? 'preview' : variant}`
