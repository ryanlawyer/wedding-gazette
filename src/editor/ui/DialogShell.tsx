'use client'

/** The modal frame shared by the plan, polish and new-layout dialogs. */
export function DialogShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40">
      <div className="flex max-h-[80vh] w-[32rem] max-w-[calc(100vw-2rem)] flex-col gap-3 overflow-y-auto rounded-lg border border-ink bg-panel p-5 text-sm text-body shadow-xl">
        <h2 className="font-title text-xl font-semibold text-ink">{title}</h2>
        {children}
      </div>
    </div>
  )
}
