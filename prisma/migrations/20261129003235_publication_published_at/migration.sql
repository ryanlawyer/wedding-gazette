-- AlterTable
ALTER TABLE "Publication" ADD COLUMN     "publishedAt" TIMESTAMP(3);

-- Papers that exist today are public now. Keep them public so no shared link breaks.
UPDATE "Publication" SET "publishedAt" = CURRENT_TIMESTAMP;
