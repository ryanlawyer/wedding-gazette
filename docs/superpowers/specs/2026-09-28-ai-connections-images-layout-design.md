# Wave 1 polish — AI connections, image generation, AI layout

Date: 2026-09-28. Status: decisions from Ryan recorded below; this is the spec packet the hub briefs from. Sessions never edit it; spec problems go in the PR description.

## Decisions (Ryan, 2026-09-28)

- **D-W1-1 Providers.** Writing: Claude, Gemini, OpenAI, OpenRouter. Images: Gemini, OpenAI. Each **connection** stores its own key and a **model picked from that provider's live model list**. Settings chooses one connection for writing and one for images.
- **D-W1-2 AI setup lives on a Settings page**, not in onboarding. Onboarding only shows a banner linking to Settings when writing AI is not configured; "Suggest names" waits until it is.
- **D-W1-3 Image uses:** (a) ad and filler illustrations in the paper's era style, (b) stylize an uploaded photo into a sketch/engraving/cartoon (opt-in per photo), (c) an editorial cartoon from a text description.
- **D-W1-4 Layout AI:** all four — (a) plan the whole paper, (b) auto-fill a page, (c) polish a page with a vision critique, (d) generate new layouts.
- **D-W1-5 Order:** connections first; then images and writing providers; then layout AI. Two sessions at a time.
- Standing rules still apply: **pure black and white print**, **mixed tone by section**, **keep it simple** (common-case tests, direct fixes).

## 1. AI connections and Settings (chunk W1-1)

- **Data (Prisma):** `AiConnection { id, provider: 'anthropic'|'gemini'|'openai'|'openrouter', label, model, baseUrl?, keyCiphertext, keyLast4, capabilities: string[] ('text'|'image'|'vision'), createdAt, updatedAt }` and a singleton `AppSettings { id: 'app', writingConnectionId?, imageConnectionId?, visionConnectionId? }`.
- **Key storage:** AES-256-GCM with a server key from env `SETTINGS_ENCRYPTION_KEY` (32 random bytes, base64). Keys are write-only from the UI: the API never returns a key, only `keyLast4`. Missing `SETTINGS_ENCRYPTION_KEY` makes the Settings page say so and refuse to save keys.
- **Env fallback:** if no writing connection is set, `ANTHROPIC_API_KEY` (and `AI_PROVIDER=fake`) keep working exactly as today.
- **Model lists:** fetched live per provider (Anthropic `GET /v1/models`, OpenAI `GET /v1/models`, Gemini `models.list`, OpenRouter `GET /api/v1/models`), filtered to the capability being configured, cached for a few minutes. A free-text model field is the fallback when listing fails.
- **Test connection:** one tiny structured-output call (or image call for image connections); shows success or the provider's error in plain words.
- **Settings page** `/editor/settings` (auth required): list connections, add/edit/delete, pick writing/image/vision connections, test buttons. Linked from the paper list and the editor toolbar.
- **Routing:** `getProvider()` reads the writing connection first, then the env fallback. Provider files stay behind the existing `WritingProvider` interface.
- **Sensitive:** Prisma, crypto, and the settings API take the deep review tier.

## 2. Writing providers (chunk W1-2)

- Add `geminiProvider.ts` (`@google/genai`, JSON schema via `responseSchema`), `openaiProvider.ts` (`openai` SDK, `response_format: json_schema`), and an OpenRouter provider using the OpenAI SDK with `baseURL=https://openrouter.ai/api/v1`.
- All implement `WritingProvider` with the same prompts (`src/ai/prompts.ts`) and the same Zod schemas; replies are validated with Zod and a failure becomes a friendly `WritingError`.
- The Settings "Test connection" for text runs one real structured call so models that cannot return valid JSON are caught before use.

## 3. Image generation (chunk W1-3)

- `src/ai/images/`: `ImageProvider { generate(req), stylize(req) }` with Gemini and OpenAI implementations; the model comes from the image connection.
- **Every result becomes a normal Photo** through the existing upload pipeline (`processUpload`): thumb, preview, grayscale print copy, halftone look by default. New Photo fields: `source: 'upload'|'generated'|'stylized'`, `prompt?`, `sourcePhotoId?`. Credit defaults to "Illustration".
- **Era styles:** 1970s → bold ink cartoon; 1950s → clean line-art clip art; 1920s → wood engraving. The style text is added to every prompt; always "black ink on white, no text, no color".
- **Uses in the UI:** Photo panel gets "Generate illustration" (prompt box) and "Stylize this photo" (style picker + a consent line: the photo is sent to Google/OpenAI); Ad panel gets "Add illustration" (fills `Ad.imagePhotoId`, and `AdBlock` renders it); an "Editorial cartoon" preset writes a single-panel cartoon from a text description.
- **Guardrails:** text prompts never ask for a realistic likeness of a real, named person; stylizing is only of photos the editor uploaded, with the consent line shown each time. Provider refusals surface as plain messages.
- **Rate limit** image routes separately (10 per minute).

## 4. Layout AI (chunks W1-4 and W1-5)

Shared rule: the AI proposes **structured plans** that deterministic code validates and applies; nothing the model returns is trusted as geometry until it passes the validator. Every applied change is one undoable step.

- **W1-4a Plan the whole paper:** from the brief and existing content, the model returns `{ pages: [{ templateId, sections: SectionKind[] }] }` with a page count that is a multiple of 4. Code creates pages, applies templates, creates missing content, and runs auto-fill on each page. Shown as a preview list first; "Create these pages" applies it.
- **W1-4b Auto-fill a page:** the model assigns existing stories/photos/ads to the page's empty or placeholder boxes (`{ blockId, contentType, contentId }[]`), then "Fit the box" runs on stories that overflow.
- **W1-5a Polish this page (vision):** the print renderer screenshots the page (Playwright, same code as PDF export), a vision-capable connection returns `{ issues: [{ blockId?, problem, fix: { kind: 'resize'|'move'|'fontSize'|'trim'|'swap', ... } }] }`; the editor lists them with checkboxes; "Apply selected" applies them as one undo step.
- **W1-5b Generate new layouts:** the model returns 3 block arrangements on the page's column grid (`TemplateBlock[]`); a validator snaps to the 1/8 in grid, keeps blocks in the safe area, rejects overlaps, and requires the kinds the page needs. Shown as three thumbnails; pick one to apply (it becomes a normal page, undoable).

## Work breakdown (one chunk per PR, dependency order)

| Chunk | Depends on | Surfaces (own) | Review tier |
|---|---|---|---|
| W1-1 connections + Settings | — | `prisma/**`, `src/settings/**` (new), `src/app/(editor)/editor/settings/**`, `src/app/api/settings/**`, `src/ai/getProvider.ts`, onboarding banner | deep |
| W1-2 writing providers | W1-1 | `src/ai/providers/**` (new), `package.json`/lockfile | fast (deep for lockfile) |
| W1-3 image generation | W1-1 | `src/ai/images/**`, `src/app/api/images/**`, photo pipeline additions, Photo/Ad panels, `AdBlock`, `prisma/**` (Photo fields) | deep (schema) |
| W1-4 plan paper + auto-fill | W1-1 | `src/layout/**` (new), `src/app/api/layout/**`, PageRail/Toolbar entry points | fast |
| W1-5 polish + generate layouts | W1-4 | `src/layout/vision/**`, `src/export/pdf.ts` (shared screenshot helper) | fast |

## Out of scope (hard fence for every brief)

Contributor submissions, multi-select/rulers, story linking across boxes, CMYK output, payments, public sign-up, any change to the spec packet, deleting the env-var AI fallback.
