import { protectedResourceMetadata } from '@/mcp/metadata'

export const dynamic = 'force-dynamic'

// RFC 9728 derives this URL from the resource (<origin>/api/mcp); the 401 points at the root document, which says the same.
export const GET = protectedResourceMetadata
