-- CreateEnum
CREATE TYPE "VideoStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'REPLACED');

-- CreateTable
CREATE TABLE "practice_videos" (
    "id" TEXT NOT NULL,
    "dentist_id" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "status" "VideoStatus" NOT NULL DEFAULT 'PENDING',
    "uploaded_by_id" TEXT,
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "review_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "practice_videos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "practice_videos_storage_key_key" ON "practice_videos"("storage_key");

-- CreateIndex
CREATE INDEX "practice_videos_dentist_id_status_idx" ON "practice_videos"("dentist_id", "status");

-- CreateIndex
CREATE INDEX "practice_videos_status_created_at_idx" ON "practice_videos"("status", "created_at");

-- AddForeignKey
ALTER TABLE "practice_videos" ADD CONSTRAINT "practice_videos_dentist_id_fkey" FOREIGN KEY ("dentist_id") REFERENCES "dentists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

