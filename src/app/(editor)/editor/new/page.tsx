import { NewPaperWizard } from '@/editor/onboarding/NewPaperWizard'
import { isWritingConfigured } from '@/settings/status'

export const dynamic = 'force-dynamic'

export default async function NewPaperPage() {
  return <NewPaperWizard aiConfigured={await isWritingConfigured()} />
}
