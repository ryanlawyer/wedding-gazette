import type {
  AdRequest, AdResult, CluesRequest, CluesResult, DraftRequest, DraftResult, ExtraRequest, ExtraResult,
  InterviewRequest, InterviewResult, MastheadsRequest, MastheadsResult, RewriteRequest,
} from './schemas'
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
}

/** A user-facing failure (refusal, bad output). Routes return its message with 502. */
export class WritingError extends Error {}
