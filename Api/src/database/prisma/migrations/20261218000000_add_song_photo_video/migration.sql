-- AlterEnum
ALTER TYPE "FileCategory" ADD VALUE 'SONG_PHOTO';
ALTER TYPE "FileCategory" ADD VALUE 'SONG_VIDEO';

-- AlterTable
ALTER TABLE "songs"
ADD COLUMN "photo_file_id" UUID,
ADD COLUMN "video_file_id" UUID;

-- AlterTable
ALTER TABLE "repertoire_songs"
ADD COLUMN "photo_file_id" UUID,
ADD COLUMN "video_file_id" UUID;

-- AddForeignKey
ALTER TABLE "songs"
ADD CONSTRAINT "songs_photo_file_id_fkey"
FOREIGN KEY ("photo_file_id") REFERENCES "stored_files"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "songs"
ADD CONSTRAINT "songs_video_file_id_fkey"
FOREIGN KEY ("video_file_id") REFERENCES "stored_files"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repertoire_songs"
ADD CONSTRAINT "repertoire_songs_photo_file_id_fkey"
FOREIGN KEY ("photo_file_id") REFERENCES "stored_files"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "repertoire_songs"
ADD CONSTRAINT "repertoire_songs_video_file_id_fkey"
FOREIGN KEY ("video_file_id") REFERENCES "stored_files"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
