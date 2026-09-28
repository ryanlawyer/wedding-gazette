-- AlterTable
ALTER TABLE "Photo" ADD COLUMN     "prompt" TEXT,
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'upload',
ADD COLUMN     "sourcePhotoId" TEXT;
