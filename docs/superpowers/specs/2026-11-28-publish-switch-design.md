# Publish switch for the web edition — design

Date: 2026-11-28. Status: draft for owner approval. No code is written until the owner approves.

## 1. Current behavior

A paper is public at `/read/<slug>` as soon as it exists. Nothing checks whether the editor meant to share it.

- `src/auth/publicPaths.ts:2` lists `/read/*` and `/api/read/*` as public, so the middleware (`src/middleware.ts:7`) lets every request through without a session.
- `src/data/publicationRepo.ts:50-53` `getDocBySlug(slug)` loads the paper by slug with no publish check. It is the only loader the public routes use.
- `src/app/read/[slug]/page.tsx:15-20` returns the flipbook (all pages, filtered by `publicView`). A wrong slug returns 404.
- `src/app/read/[slug]/page.tsx:10-13` `generateMetadata` puts the masthead text in the `<title>`. It runs its own `getDocBySlug`.
- `src/app/read/[slug]/articles/page.tsx:19-45` returns the article list (filtered by `publicView`). Its `generateMetadata` at lines 12-15 also puts the masthead in the title.
- `src/app/api/read/[slug]/photos/[photoId]/[variant]/route.ts:9-16` returns the `thumb` or `preview` image of a placed photo. It returns 404 for a wrong slug, a wrong variant, or a photo that is not placed.
- `src/editor/ExportShare.tsx:15` builds the share link as `${origin}/read/${doc.slug}`. Line 35 says "Anyone with this link can read the paper online (no login)". There is no switch.
- The editor and the print renderer load photos through the authenticated `/api/publications/<id>/photos/...` (`src/renderer/photoSrc.ts:6`), not through `/api/read`. So closing `/api/read` does not break the editor or the PDF export.
- The Claude connector (`src/mcp/**`) does not expose the slug or a share link. It needs no change.

## 2. Proposed behavior

A new paper is private. The editor turns the web edition on in the Share panel.

- When a paper is not published, `/read/<slug>`, `/read/<slug>/articles` and every `/api/read/<slug>/...` request return the same 404 as a slug that does not exist. The page title is the generic "Wedding Gazette" / "Articles", never the masthead. So a guest cannot tell that the slug exists.
- When a paper is published, the routes behave exactly as they do today.
- Turning the switch off makes the links 404 again at once. Pages are `force-dynamic`, so there is no cache to clear.

The Share panel shows one of two states:

- **Private** (default): "Only you can see this paper. Guests who open the link see 'Not found'." One button: **Publish web edition**. The link field is shown greyed, with the note "This link works after you publish." Copy and Open stay disabled.
- **Published**: "Published on <date>. Anyone with this link can read the paper online (no login)." The link field, **Copy link** and **Open** work as today. One button: **Unpublish**. Unpublish asks for no confirmation, because it is undone with one click.

The Share button in the toolbar shows a small "Private" or "Live" label, so the editor sees the state without opening the panel.

## 3. Data model

Recommend one nullable timestamp on `Publication`:

```prisma
publishedAt DateTime?
```

`null` means private. A time means published since then. A timestamp is the same size as a boolean, it lets the panel say "Published on <date>", and it lets a later embargo reuse the same column (section 4).

Migration `prisma/migrations/<timestamp>_publication_published_at/migration.sql`:

```sql
-- AlterTable
ALTER TABLE "Publication" ADD COLUMN "publishedAt" TIMESTAMP(3);
-- Papers that exist today are public now. Keep them public so no shared link breaks.
UPDATE "Publication" SET "publishedAt" = CURRENT_TIMESTAMP;
```

New papers get `null` from the column default, so they start private. `createPublication` needs no change.

**Existing papers: recommend keep them published.** They are public today, and the editor may already have sent the link to guests. If the migration makes them private, those links start to 404 on deploy with no warning, maybe days before a wedding. Keeping them published changes nothing a guest can see today, and the editor can unpublish with one click in the Share panel. The owner can choose the other way (drop the `UPDATE` line) if no link has been shared yet (decision 1).

`publishedAt` stays out of `PublicationDoc` and `docSchema`. So the editor's doc save (`saveDoc`, which writes a fixed field list at `publicationRepo.ts:95-99`), snapshots and the connector never read or reset it. Only the new publish route writes it.

## 4. Embargo ("goes public on the wedding day")

Recommend: not in this change. Ship the switch first.

The reason is that the wedding date in the brief is free text ("e.g. June 14, 2027", `src/editor/onboarding/NewPaperWizard.tsx:13`), so the app cannot read a date from it. An embargo needs a real date picker and a time zone choice, which is a second piece of UI.

The first change still makes the embargo cheap later. The public check is `publishedAt !== null && publishedAt <= now`, compared at request time. A later change only adds a "Go live on <date and time>" picker that writes a future `publishedAt`. No scheduler, no cron job and no schema change. Until that day the paper returns 404, then it turns public on the first request after the time.

## 5. Where the check lives

One new file, `src/reader/publicPaper.ts`, is the only way a public route loads a paper:

```ts
/** Pure: is the paper public at `now`? */
export const isPublished = (publishedAt: Date | null, now: Date): boolean =>
  publishedAt !== null && publishedAt.getTime() <= now.getTime()

/** The paper with this slug if it is published, else null. Every /read and /api/read path uses this. */
export async function findPublishedDoc(slug: string): Promise<PublicationDoc | null>
```

`findPublishedDoc` calls a repo function that returns the doc together with `publishedAt`, and returns `null` unless `isPublished(publishedAt, new Date())`. The routes then pass the doc to `publicView` / `placedPhotoIds` from `src/reader/publicView.ts` as they do today, so the repo rule (every public path goes through `publicView.ts`) still holds. `publicView.ts` itself does not change.

Callers that change:

1. `src/data/publicationRepo.ts`: replace `getDocBySlug` with `getReaderDocBySlug(slug): Promise<{ doc; publishedAt } | null>`. Removing the old name means no route can skip the check by mistake. Nothing else calls it (checked with grep).
2. `src/app/read/[slug]/page.tsx`: `generateMetadata` and the page both use `findPublishedDoc`.
3. `src/app/read/[slug]/articles/page.tsx`: same, both functions.
4. `src/app/api/read/[slug]/photos/[photoId]/[variant]/route.ts`: use `findPublishedDoc`, keep the plain 404 text.

Editor side (not sensitive, normal review):

5. New route `src/app/api/publications/[id]/publish/route.ts`. `GET` returns `{ publishedAt }`. `PUT` takes `{ published: boolean }` (Zod), sets `publishedAt` to now or `null`, and returns `{ publishedAt }`. It uses the `ok` / `fail` envelope from `src/lib/apiResponse.ts` and returns 404 for an unknown id. The middleware already requires a session for this path.
6. `src/data/publicationRepo.ts`: add `getPublishedAt(id)` and `setPublished(id, published)`.
7. `src/editor/ExportShare.tsx`: load the state when the panel opens, show the two states from section 2, call the route on the button. A failed call shows the error text in the panel and keeps the old state.

## 6. Tests

Unit (`src/reader/publicPaper.test.ts`):

- `isPublished`: `null` is false, a past time is true, a future time is false.

Integration (needs the Docker DB):

- `src/data/publicationRepo.integration.test.ts`: a new paper has `publishedAt` null. `setPublished(true)` then `false` round-trips. A `saveDoc` after publishing keeps `publishedAt`.
- `src/app/api/publications/[id]/publish/route.integration.test.ts` (or next to the existing publications test): `PUT` with a bad body is 400, unknown id is 404, a good body returns the new state.
- One reader test (`src/reader/publicPaper.integration.test.ts`): `findPublishedDoc` returns null for an unpublished paper and the doc for a published one.

E2E (`e2e/paper.spec.ts`, extend the existing share step at lines 32-40):

- Before publishing, the reader tab on the share link gets status 404 (the default Next.js page, since the app has no `not-found.tsx`) and the title does not contain the masthead.
- Click **Publish web edition**, reload the reader tab, and see "Page 1 of 4" as today.
- Click **Unpublish**, reload, and get status 404 again.

Other e2e specs that open `/read/...` must publish first. Today only `paper.spec.ts` does (checked with grep).

## 7. Work split

One worker builds it. The pieces share `publicationRepo.ts`, and the whole change is about 150 lines, so two workers would only add merge work. Recommended model: Opus, because it touches the public surface and a migration.

| File | Change | Size after |
|---|---|---|
| `prisma/schema.prisma` | add `publishedAt DateTime?` | +1 line |
| `prisma/migrations/<ts>_publication_published_at/migration.sql` | new, section 3 | 3 lines |
| `src/data/publicationRepo.ts` | swap `getDocBySlug`, add 2 functions | ~130 lines |
| `src/reader/publicPaper.ts` | new | ~25 lines |
| `src/reader/publicPaper.test.ts` | new | ~20 lines |
| `src/app/read/[slug]/page.tsx` | use `findPublishedDoc` | ~20 lines |
| `src/app/read/[slug]/articles/page.tsx` | use `findPublishedDoc` | ~45 lines |
| `src/app/api/read/[slug]/photos/[photoId]/[variant]/route.ts` | use `findPublishedDoc` | ~16 lines |
| `src/app/api/publications/[id]/publish/route.ts` | new | ~35 lines |
| `src/editor/ExportShare.tsx` | two states, toggle | ~110 lines |
| integration tests, `e2e/paper.spec.ts` | section 6 | small |

`prisma/**`, `src/reader/**`, `src/app/read/**` and `src/app/api/read/**` are sensitive surfaces, so the branch takes the `review-deep` Codex tier: `git diff origin/master...HEAD | scripts/codex-review.sh review-deep "<prompt>"`. The worker runs `prisma migrate dev` only against its own `gazette_<label>` database, after it reads the datasource line. If the owner wants the editor UI reviewed apart, a second worker can take `ExportShare.tsx` after the first PR merges, but one PR is simpler.

## 8. Open decisions for the owner

1. **Existing papers on deploy.** Default: keep them published (the migration sets `publishedAt` to now), so no link a guest already has breaks.
2. **Field shape.** Default: one nullable `publishedAt` timestamp, not a boolean.
3. **Embargo.** Default: leave it for a later change. This change already compares `publishedAt <= now` at request time, so the later change is UI only.
4. **What an unpublished link shows.** Default: the same 404 "Not found" as a slug that does not exist, with a generic page title. No "coming soon" page, because that tells a guest the paper exists.
5. **Unpublish confirmation.** Default: no confirmation dialog, because publishing again is one click.
6. **Slug change.** Default: out of scope. Changing the slug to kill an old link is a separate feature, and unpublish covers the urgent case.
