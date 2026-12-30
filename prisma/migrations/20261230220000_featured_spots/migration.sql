-- Paid "Featured" spots, set by an admin. Not used by matching or search order.
ALTER TABLE "dentists" ADD COLUMN "featured_since" TIMESTAMP(3),
ADD COLUMN "featured_until" TIMESTAMP(3);

CREATE INDEX "dentists_featured_until_idx" ON "dentists"("featured_until");
