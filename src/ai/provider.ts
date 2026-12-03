import type {
  AdRequest, AdResult, CluesRequest, CluesResult, DraftRequest, DraftResult, ExtraRequest, ExtraResult,
  InterviewRequest, InterviewResult, MastheadsRequest, MastheadsResult, RewriteRequest,
} from './schemas'
import { safeCode } from '@/lib/providerLog'
import type { RearrangeRequest, RearrangeResult } from '@/layout/rearrange/schemas'
import type { FillRequest, FillResult, GenerateRequest, GenerateResult, PlanRequest, PlanResult } from '@/layout/schemas'

export interface WritingProvider {
  interview(req: InterviewRequest): Promise<InterviewResult>
  draft(req: DraftRequest): Promise<DraftResult>
  rewrite(req: RewriteRequest): Promise<DraftResult>
  writeAd(req: AdRequest): Promise<AdResult>
  writeExtra(req: ExtraRequest): Promise<ExtraResult>
  writeClues(req: CluesRequest): Promise<CluesResult>
  suggestMastheads(req: MastheadsRequest): Promise<MastheadsResult>
  planPaper(req: PlanRequest): Promise<PlanResult>
  fillPage(req: FillRequest): Promise<FillResult>
  generateLayouts(req: GenerateRequest): Promise<GenerateResult>
  rearrangePage(req: RearrangeRequest): Promise<RearrangeResult>
}

/** What a failed provider call reported: its HTTP status, or 'network' when no response came back. */
export type FailureStatus = number | 'network'

/**
 * A user-facing failure (refusal, bad output). Routes return its message with 502. `status` is only
 * ever the numeric HTTP status or 'network', and `code` a pattern-checked machine code (or null), never
 * provider text, so both are safe to log.
 */
export class WritingError extends Error {
  readonly code: string | null

  constructor(message: string, readonly status?: FailureStatus, code?: unknown) {
    super(message)
    this.code = safeCode(code)
  }
}
