/*
  Warnings:

  - Made the column `khuDay` on table `PHONG` required. This step will fail if there are existing NULL values in that column.

*/
-- Backfill phòng cũ chưa có khu/dãy trước khi khóa NOT NULL
UPDATE `PHONG`
SET `khuDay` = 'Dãy 1'
WHERE `khuDay` IS NULL OR TRIM(`khuDay`) = '';

-- AlterTable
ALTER TABLE `PHONG` MODIFY `khuDay` VARCHAR(50) NOT NULL;
