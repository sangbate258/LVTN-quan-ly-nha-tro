export enum TrangThaiHopDong {
  DANG_HIEU_LUC = 'DANG_HIEU_LUC',
  DA_THANH_LY = 'DA_THANH_LY',
}

export enum LoaiGhiNhanChiSo {
  DINH_KY = 'DINH_KY',
  BAN_DAU = 'BAN_DAU',
  TRA_PHONG = 'TRA_PHONG',
}

export enum TrangThaiDuyet {
  CHO_DUYET = 'CHO_DUYET',
  DA_DUYET = 'DA_DUYET',
  TU_CHOI = 'TU_CHOI',
}

export enum LoaiYeuCauThanhVien {
  THEM = 'THEM',
  SUA = 'SUA',
}

export enum LoaiHinhAnhHopDong {
  CHUNG_TU = 'CHUNG_TU',
  BAN_GIAO_NHAN = 'BAN_GIAO_NHAN',
  BAN_GIAO_TRA = 'BAN_GIAO_TRA',
}

export enum LoaiDoiTuongNhatKy {
  CHI_SO = 'CHI_SO',
  PHIEU_BAO_PHI = 'PHIEU_BAO_PHI',
  HOP_DONG = 'HOP_DONG',
}

export enum LoaiThongBao {
  CHUNG = 'CHUNG',
  PHIEU_BAO_PHI = 'PHIEU_BAO_PHI',
  THANH_TOAN = 'THANH_TOAN',
  SU_CO = 'SU_CO',
  HOP_DONG = 'HOP_DONG',
  NHAC_NO = 'NHAC_NO',
}

export const HOP_DONG_CONFIG = {
  SO_SUAT_MIN: 1,
  SO_SUAT_MAX: 999,
  MAX_IMAGES_PER_GROUP: 10,
  MAX_UPLOAD_BYTES: 5 * 1024 * 1024,
  SO_GIAY_TO_MAX_LENGTH: 20,
  QUE_QUAN_MAX_LENGTH: 255,
  LY_DO_MAX_LENGTH: 255,
  EXPIRING_REMINDER_DAYS: 30,
} as const;
