/*
  Warnings:

  - You are about to drop the column `trangThai` on the `CHISODIENNUOC` table. All the data in the column will be lost.
  - The values [CONG_NO_DAU_KY] on the enum `CHITIETPHIEU_loaiKhoan` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `maNhaTro` on the `GIAODICHNGANHANG` table. All the data in the column will be lost.
  - You are about to drop the column `congNoDauKy` on the `HOPDONG` table. All the data in the column will be lost.
  - You are about to drop the column `ngayBanGiaoNhan` on the `HOPDONG` table. All the data in the column will be lost.
  - The values [DICH_VU] on the enum `NHATKYTHAYDOI_loaiDoiTuong` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `khoaXacThucWebhook` on the `NHATRO` table. All the data in the column will be lost.
  - You are about to drop the column `maNganHang` on the `NHATRO` table. All the data in the column will be lost.
  - You are about to drop the column `soTaiKhoan` on the `NHATRO` table. All the data in the column will be lost.
  - You are about to drop the column `tenChuTaiKhoan` on the `NHATRO` table. All the data in the column will be lost.
  - You are about to drop the column `phanHoi` on the `SUCO` table. All the data in the column will be lost.
  - The values [CHO_KHACH_XAC_NHAN] on the enum `SUCO_trangThai` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `maThamChieu` on the `THANHTOAN` table. All the data in the column will be lost.
  - You are about to drop the column `thoiDiemHetHan` on the `THANHTOAN` table. All the data in the column will be lost.
  - The values [CHO_THANH_TOAN,HET_HAN] on the enum `THANHTOAN_trangThai` will be removed. If these variants are still used in the database, this will fail.
  - A unique constraint covering the columns `[maTaiKhoan,maGiaoDichNganHang]` on the table `GIAODICHNGANHANG` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `maTaiKhoan` to the `GIAODICHNGANHANG` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE `GIAODICHNGANHANG` DROP FOREIGN KEY `GIAODICHNGANHANG_maNhaTro_fkey`;

-- DropIndex
DROP INDEX `GIAODICHNGANHANG_maGiaoDichNganHang_key` ON `GIAODICHNGANHANG`;

-- DropIndex
DROP INDEX `GIAODICHNGANHANG_maNhaTro_trangThaiDoiChieu_idx` ON `GIAODICHNGANHANG`;

-- DropIndex
DROP INDEX `THANHTOAN_maThamChieu_key` ON `THANHTOAN`;

-- DropIndex
DROP INDEX `THANHTOAN_trangThai_thoiDiemHetHan_idx` ON `THANHTOAN`;

-- AlterTable
ALTER TABLE `CHISODIENNUOC` DROP COLUMN `trangThai`,
    ADD COLUMN `maHopDong` INTEGER NULL;

-- AlterTable
ALTER TABLE `CHITIETPHIEU` ADD COLUMN `chiSoCu` INTEGER NULL,
    ADD COLUMN `chiSoMoi` INTEGER NULL,
    ADD COLUMN `maChiSo` INTEGER NULL,
    MODIFY `loaiKhoan` ENUM('TIEN_PHONG', 'DICH_VU', 'SU_CO', 'CONG_NO_CU', 'KHAU_TRU_COC', 'DIEU_CHINH') NOT NULL;

-- AlterTable
ALTER TABLE `GIAODICHNGANHANG` DROP COLUMN `maNhaTro`,
    ADD COLUMN `maTaiKhoan` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `HOPDONG` DROP COLUMN `congNoDauKy`,
    DROP COLUMN `ngayBanGiaoNhan`,
    ADD COLUMN `ngayDuKienTra` DATE NULL;

-- AlterTable
ALTER TABLE `NHATKYTHAYDOI` MODIFY `loaiDoiTuong` ENUM('CHI_SO', 'PHIEU_BAO_PHI', 'HOP_DONG') NOT NULL;

-- AlterTable
ALTER TABLE `NHATRO` DROP COLUMN `khoaXacThucWebhook`,
    DROP COLUMN `maNganHang`,
    DROP COLUMN `soTaiKhoan`,
    DROP COLUMN `tenChuTaiKhoan`;

-- AlterTable
ALTER TABLE `PHIEUBAOPHI` MODIFY `trangThai` ENUM('NHAP', 'DA_PHAT_HANH', 'DA_CHUYEN_THANH_LY', 'DA_BO') NOT NULL;

-- AlterTable
ALTER TABLE `PHONG` ADD COLUMN `ghiChuGiuCho` VARCHAR(255) NULL;

-- AlterTable
ALTER TABLE `SUCO` DROP COLUMN `phanHoi`,
    ADD COLUMN `maHopDong` INTEGER NULL,
    ADD COLUMN `ngayHoanTat` DATETIME(0) NULL,
    MODIFY `trangThai` ENUM('MOI', 'DANG_XU_LY', 'HOAN_TAT', 'DA_HUY') NOT NULL;

-- AlterTable
ALTER TABLE `TAIKHOAN` ADD COLUMN `khoaXacThucWebhook` VARCHAR(255) NULL,
    ADD COLUMN `maNganHang` VARCHAR(20) NULL,
    ADD COLUMN `soTaiKhoan` VARCHAR(30) NULL,
    ADD COLUMN `tenChuTaiKhoan` VARCHAR(100) NULL;

-- AlterTable
ALTER TABLE `THANHTOAN` DROP COLUMN `maThamChieu`,
    DROP COLUMN `thoiDiemHetHan`,
    MODIFY `trangThai` ENUM('CHO_XAC_NHAN', 'DA_XAC_NHAN', 'TU_CHOI') NOT NULL;

-- CreateIndex
CREATE INDEX `GIAODICHNGANHANG_maTaiKhoan_trangThaiDoiChieu_idx` ON `GIAODICHNGANHANG`(`maTaiKhoan`, `trangThaiDoiChieu`);

-- CreateIndex
CREATE UNIQUE INDEX `GIAODICHNGANHANG_maTaiKhoan_maGiaoDichNganHang_key` ON `GIAODICHNGANHANG`(`maTaiKhoan`, `maGiaoDichNganHang`);

-- AddForeignKey
ALTER TABLE `CHISODIENNUOC` ADD CONSTRAINT `CHISODIENNUOC_maHopDong_fkey` FOREIGN KEY (`maHopDong`) REFERENCES `HOPDONG`(`maHopDong`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CHITIETPHIEU` ADD CONSTRAINT `CHITIETPHIEU_maChiSo_fkey` FOREIGN KEY (`maChiSo`) REFERENCES `CHISODIENNUOC`(`maChiSo`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GIAODICHNGANHANG` ADD CONSTRAINT `GIAODICHNGANHANG_maTaiKhoan_fkey` FOREIGN KEY (`maTaiKhoan`) REFERENCES `TAIKHOAN`(`maTaiKhoan`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SUCO` ADD CONSTRAINT `SUCO_maHopDong_fkey` FOREIGN KEY (`maHopDong`) REFERENCES `HOPDONG`(`maHopDong`) ON DELETE RESTRICT ON UPDATE CASCADE;
