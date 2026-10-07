import { handleMcp } from '@/mcp/endpoint'

export const dynamic = 'force-dynamic'

export const POST = handleMcp
// Stateless server: GET (SSE stream) and DELETE (end session) get the 401 or a 405 from the same handler.
export const GET = handleMcp
export const DELETE = handleMcp
