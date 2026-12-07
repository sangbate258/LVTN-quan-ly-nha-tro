import { TrangThaiHopDong } from '@lvtn/shared';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';

import ThanhLyContractScreen from '@/app/(app)/hop-dong/[maHopDong]/thanh-ly';
import MeterRecordScreen from '@/app/(app)/thu-phi/chi-so/[maPhong]';
import { getChiSoDetail, listChiSo, createChiSo } from '@/lib/billing-api';
import { createThanhLyDraft, getThanhLyChuanBi, type ThanhLyChuanBiDto } from '@/lib/contract-api';
import { getPhongDetail } from '@/lib/property-api';

const mockRequest = jest.fn();
const mockUploadImage = jest.fn();
let mockSelectedHouseId: number | null = null;

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true), setParams: jest.fn(), dismissTo: jest.fn() }),
  useLocalSearchParams: jest.fn(),
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual('react') as typeof import('react');
    useEffect(() => effect(), [effect]);
  },
  Stack: { Screen: () => null },
}));

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    request: mockRequest,
    uploadImage: mockUploadImage,
  }),
}));

jest.mock('@/lib/nha-tro-context', () => ({
  useNhaTro: () => ({
    selectedHouseId: mockSelectedHouseId,
    loading: false,
  }),
}));

jest.mock('@/lib/billing-api', () => {
  const actual = jest.requireActual('@/lib/billing-api');
  return {
    ...actual,
    listChiSo: jest.fn(),
    getChiSoDetail: jest.fn(),
    createChiSo: jest.fn(),
  };
});

jest.mock('@/lib/property-api', () => {
  const actual = jest.requireActual('@/lib/property-api');
  return {
    ...actual,
    getPhongDetail: jest.fn(),
  };
});

jest.mock('@/lib/contract-api', () => {
  const actual = jest.requireActual('@/lib/contract-api');
  return {
    ...actual,
    getThanhLyChuanBi: jest.fn(),
    createThanhLyDraft: jest.fn(),
  };
});

function buildPrep(): ThanhLyChuanBiDto {
  return {
    maHopDong: 15,
    tenPhong: 'P101',
    khuDay: 'Dãy 1',
    tenNhaTro: 'Nhà A',
    ngayBatDau: '2026-01-01',
    ngayKetThuc: '2026-12-31',
    ngayDuKienTra: null,
    ngayChamDut: '2026-12-06',
    giaThue: 2000000,
    tienCoc: 2000000,
    trangThai: TrangThaiHopDong.DANG_HIEU_LUC,
    todayVN: '2026-12-06',
    coTheLapThanhLy: true,
    lyDoChuaTheLap: null,
    coPhieuThanhLy: null,
    soPhieuNhapSeBiXoa: 0,
    soBaoChuyenKhoanChoDuyet: 0,
    banGiaoNhan: { ghiChuBanGiaoNhan: null, hinhAnhBanGiaoNhan: [], chiSoBanDau: null },
    congTo: {
      coDienCongTo: false,
      coNuocCongTo: false,
      tenDichVuDien: null,
      tenDichVuNuoc: null,
      donGiaDien: null,
      donGiaNuoc: null,
      chiSoDienCuHopDong: null,
      chiSoNuocCuHopDong: null,
      chiSoDienToiThieu: null,
      chiSoNuocToiThieu: null,
    },
    kyThangThanhLy: '2026-12',
    thangChamDutDaCoPhieuThuong: false,
    boQuaThangNhapLieu: false,
    tienPhongDuKien: null,
    dichVuCoDinhDuKien: [],
    suCoChuaTinh: [],
    congNoCu: { tongTien: 0, unpaidInvoices: [] },
  };
}

describe('SCR-43 & SCR-32 double-submit, cold fallback & split upload locks', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSelectedHouseId = null;
  });

  test('SCR-43 chặn bấm đúp nút Lập phiếu thanh lý nháp', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ maHopDong: '15' });
    (getThanhLyChuanBi as jest.Mock).mockResolvedValueOnce(buildPrep());

    let resolveCreate!: (res: { maPhieu: number }) => void;
    (createThanhLyDraft as jest.Mock).mockImplementation(
      () =>
        new Promise<{ maPhieu: number }>((resolve) => {
          resolveCreate = resolve;
        }),
    );

    await render(<ThanhLyContractScreen />);
    await waitFor(() => {
      expect(screen.getByText('Lập phiếu thanh lý nháp')).toBeTruthy();
    });

    type FiberNode = { memoizedProps?: { onPress?: () => void }; return?: FiberNode | null } | null | undefined;
    const btn = screen.getByRole('button', { name: 'Lập phiếu thanh lý nháp' });
    let fiber = (btn as unknown as { unstable_fiber?: FiberNode }).unstable_fiber;
    while (fiber && typeof fiber.memoizedProps?.onPress !== 'function') {
      fiber = fiber.return;
    }
    const onPress = fiber?.memoizedProps?.onPress;
    if (!onPress) throw new Error('Không tìm thấy onPress cho nút Lập phiếu thanh lý nháp');
    await act(async () => {
      onPress();
      onPress();
    });

    expect(createThanhLyDraft).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveCreate({ maPhieu: 99 });
    });
  });

  test('SCR-32 fallback getPhongDetail khi selectedHouseId null và giữ khóa nút Lưu khi 1 trong 2 nhóm ảnh đang tải', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ maPhong: '5', kyThang: '2026-12' });
    (getPhongDetail as jest.Mock).mockResolvedValueOnce({ maPhong: 5, maNhaTro: 9 });
    (listChiSo as jest.Mock).mockResolvedValueOnce({
      kyThang: '2026-12',
      danhSach: [
        {
          maPhong: 5,
          tenPhong: 'A1',
          khuDay: 'Dãy 1',
          maHopDong: 12,
          nguoiDungTen: 'Nguyễn A',
          canDien: true,
          canNuoc: true,
          chiSoDienTruoc: 100,
          chiSoNuocTruoc: 20,
          daChot: false,
          banGhi: null,
        },
      ],
    });
    (getChiSoDetail as jest.Mock).mockResolvedValue(null);

    let resolveElecUpload!: (res: { duongDan: string }) => void;
    let resolveWaterUpload!: (res: { duongDan: string }) => void;
    mockUploadImage
      .mockImplementationOnce(
        () =>
          new Promise<{ duongDan: string }>((resolve) => {
            resolveElecUpload = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<{ duongDan: string }>((resolve) => {
            resolveWaterUpload = resolve;
          }),
      );

    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
    (ImagePicker.launchImageLibraryAsync as jest.Mock)
      .mockResolvedValueOnce({
        canceled: false,
        assets: [{ uri: 'file:///dien.jpg', fileName: 'dien.jpg', mimeType: 'image/jpeg' }],
      })
      .mockResolvedValueOnce({
        canceled: false,
        assets: [{ uri: 'file:///nuoc.jpg', fileName: 'nuoc.jpg', mimeType: 'image/jpeg' }],
      });

    await render(<MeterRecordScreen />);
    await waitFor(() => {
      expect(getPhongDetail).toHaveBeenCalledWith(mockRequest, 5);
      expect(listChiSo).toHaveBeenCalledWith(mockRequest, 9, '2026-12');
      expect(screen.getByText('Chốt chỉ số')).toBeTruthy();
    });

    await fireEvent.changeText(screen.getByPlaceholderText('Nhập số công tơ điện'), '120');
    await fireEvent.changeText(screen.getByPlaceholderText('Nhập số đồng hồ nước'), '25');

    const pickButtons = screen.getAllByText('Thư viện (0/5)');
    expect(pickButtons).toHaveLength(2);
    await fireEvent.press(pickButtons[0]!);
    await fireEvent.press(pickButtons[1]!);

    await waitFor(() => {
      expect(screen.getByText('Đang tải ảnh lên…')).toBeTruthy();
    });

    // Tải xong ảnh điện, ảnh nước vẫn đang tải -> nút Lưu phải tiếp tục ở trạng thái Đang tải ảnh lên…
    await act(async () => {
      resolveElecUpload({ duongDan: '/uploads/chi-so/dien.jpg' });
    });
    await waitFor(() => {
      expect(screen.getByText('Đang tải ảnh lên…')).toBeTruthy();
    });
    await fireEvent.press(screen.getByText('Đang tải ảnh lên…'));
    expect(createChiSo).not.toHaveBeenCalled();

    // Sau khi ảnh nước tải xong -> nút Chốt chỉ số hoạt động lại bình thường
    await act(async () => {
      resolveWaterUpload({ duongDan: '/uploads/chi-so/nuoc.jpg' });
    });
    await waitFor(() => {
      expect(screen.getByText('Chốt chỉ số')).toBeTruthy();
    });
  });
});
