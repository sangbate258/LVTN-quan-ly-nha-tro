-- Điền sẵn maHopDong cho các bản ghi DINH_KY hiện có trước khi đổi khóa duy nhất theo hợp đồng
UPDATE `CHISODIENNUOC` cs
INNER JOIN `CHITIETPHIEU` ct ON ct.`maChiSo` = cs.`maChiSo`
INNER JOIN `PHIEUBAOPHI` pbp ON pbp.`maPhieu` = ct.`maPhieu`
SET cs.`maHopDong` = pbp.`maHopDong`
WHERE cs.`loaiGhiNhan` = 'DINH_KY' AND cs.`maHopDong` IS NULL;

UPDATE `CHISODIENNUOC` cs
SET cs.`maHopDong` = COALESCE(
  (
    SELECT hd.`maHopDong`
    FROM `HOPDONG` hd
    WHERE hd.`maPhong` = cs.`maPhong`
      AND cs.`kyThang` IS NOT NULL
      AND DATE_FORMAT(hd.`ngayBatDau`, '%Y-%m') <= cs.`kyThang`
      AND (hd.`ngayChamDut` IS NULL OR DATE_FORMAT(hd.`ngayChamDut`, '%Y-%m') >= cs.`kyThang`)
    ORDER BY (hd.`trangThai` = 'DANG_HIEU_LUC') DESC, hd.`maHopDong` DESC
    LIMIT 1
  ),
  (
    SELECT hd2.`maHopDong`
    FROM `HOPDONG` hd2
    WHERE hd2.`maPhong` = cs.`maPhong`
    ORDER BY (hd2.`trangThai` = 'DANG_HIEU_LUC') DESC, hd2.`maHopDong` DESC
    LIMIT 1
  )
)
WHERE cs.`loaiGhiNhan` = 'DINH_KY' AND cs.`maHopDong` IS NULL;

-- Tạo chỉ mục mới trước khi gỡ chỉ mục cũ để giữ an toàn khóa ngoại maPhong
CREATE UNIQUE INDEX `CHISODIENNUOC_maPhong_maHopDong_kyThang_key` ON `CHISODIENNUOC`(`maPhong`, `maHopDong`, `kyThang`);

DROP INDEX `CHISODIENNUOC_maPhong_kyThang_key` ON `CHISODIENNUOC`;
