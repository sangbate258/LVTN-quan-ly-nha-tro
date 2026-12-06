import { VaiTro } from '@lvtn/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import SignedInScreen from '@/app/(app)/(tabs)/tai-khoan';
import type { DeleteAccountPreview, Session } from '@/lib/api';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockRefreshMe = jest.fn();
const mockReAuth = jest.fn();
const mockSwitchRole = jest.fn();
const mockSignOut = jest.fn();
const mockClearFirstHouseOnboarding = jest.fn();
const mockGetDeleteAccountPreview = jest.fn();
const mockDeleteLandlordAccount = jest.fn();

let mockSession: Session = {
  accessToken: 'access',
  refreshToken: 'refresh',
  vaiTro: VaiTro.CHU_TRO,
  taiKhoan: {
    maTaiKhoan: 1,
    hoTen: 'Nguyễn Văn Sang',
    soDienThoai: '0988880091',
    laChuTro: true,
    laKhachThue: false,
  },
};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: jest.fn(),
    canGoBack: jest.fn(() => true),
  }),
  useFocusEffect: (effect: () => void | (() => void)) => {
    const { useEffect } = jest.requireActual('react') as typeof import('react');
    useEffect(() => effect(), [effect]);
  },
}));

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    session: mockSession,
    signOut: mockSignOut,
    clearFirstHouseOnboarding: mockClearFirstHouseOnboarding,
    account: {
      refreshMe: mockRefreshMe,
      updateProfile: jest.fn(),
      changePassword: jest.fn(),
      reAuth: mockReAuth,
      switchRole: mockSwitchRole,
      getDeleteAccountPreview: mockGetDeleteAccountPreview,
      deleteLandlordAccount: mockDeleteLandlordAccount,
    },
  }),
}));

jest.mock('@/lib/nha-tro-context', () => ({
  useNhaTro: () => ({
    houses: [{ maNhaTro: 1, tenNhaTro: 'Nhà trọ Bình An' }],
    selectedHouse: { maNhaTro: 1, tenNhaTro: 'Nhà trọ Bình An' },
  }),
}));

describe('SCR-07 Landlord Account / Role Deletion', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRefreshMe.mockResolvedValue(undefined);
    mockReAuth.mockResolvedValue({ reAuthToken: 'reauth-tok', hetHanSauGiay: 180 });
    mockSignOut.mockResolvedValue(undefined);
    mockSwitchRole.mockResolvedValue(undefined);
    mockSession = {
      accessToken: 'access',
      refreshToken: 'refresh',
      vaiTro: VaiTro.CHU_TRO,
      taiKhoan: {
        maTaiKhoan: 1,
        hoTen: 'Nguyễn Văn Sang',
        soDienThoai: '0988880091',
        laChuTro: true,
        laKhachThue: false,
      },
    };
  });

  test('ẩn nút xóa tài khoản khi tài khoản chỉ là Khách thuê', async () => {
    mockSession = {
      ...mockSession,
      vaiTro: VaiTro.KHACH_THUE,
      taiKhoan: { ...mockSession.taiKhoan, laChuTro: false, laKhachThue: true },
    };

    await render(<SignedInScreen />);

    expect(screen.getByText('Đổi mật khẩu')).toBeTruthy();
    expect(screen.queryByText('Xóa tài khoản')).toBeNull();
    expect(screen.queryByText('Xóa vai trò & dữ liệu Chủ trọ')).toBeNull();
  });

  test('Chủ trọ còn phòng hoạt động: hiện thông báo chặn và mở Nhà trọ của tôi', async () => {
    const blockedPreview: DeleteAccountPreview = {
      cheDoXoa: 'XOA_TAI_KHOAN',
      giuTaiKhoanKhachThue: false,
      coTheXoa: false,
      lyDoChan:
        'Không thể xóa vì bạn vẫn còn 1 phòng đang thuê. Hãy thanh lý hợp đồng và bỏ giữ chỗ ở tất cả nhà trọ trước.',
      thongKe: {
        soNhaTro: 1,
        soPhong: 2,
        soPhongDangThue: 1,
        soPhongGiuCho: 0,
        soHopDongHieuLuc: 1,
        soHopDongCu: 0,
        soGiaoDichNganHang: 0,
      },
    };
    mockGetDeleteAccountPreview.mockResolvedValue(blockedPreview);

    await render(<SignedInScreen />);

    await fireEvent.press(screen.getByText('Xóa tài khoản'));

    expect(await screen.findByText('Chưa thể xóa tài khoản')).toBeTruthy();
    expect(screen.getByText(blockedPreview.lyDoChan!)).toBeTruthy();

    await fireEvent.press(screen.getByText('Mở Nhà trọ của tôi'));
    expect(mockPush).toHaveBeenCalledWith('/nha-tro');
  });

  test('Chủ trọ thuần đủ điều kiện: xác nhận thống kê -> ReAuthModal -> xóa vĩnh viễn tài khoản', async () => {
    mockGetDeleteAccountPreview.mockResolvedValue({
      cheDoXoa: 'XOA_TAI_KHOAN',
      giuTaiKhoanKhachThue: false,
      coTheXoa: true,
      lyDoChan: null,
      thongKe: {
        soNhaTro: 1,
        soPhong: 3,
        soPhongDangThue: 0,
        soPhongGiuCho: 0,
        soHopDongHieuLuc: 0,
        soHopDongCu: 2,
        soGiaoDichNganHang: 4,
      },
    });
    mockDeleteLandlordAccount.mockResolvedValue({
      ok: true,
      hanhDong: 'DA_XOA_TAI_KHOAN',
      session: null,
    });

    await render(<SignedInScreen />);

    await fireEvent.press(screen.getByText('Xóa tài khoản'));

    expect(
      await screen.findByText(/1 nhà trọ, 3 phòng, 2 hợp đồng cũ, 4 giao dịch ngân hàng đối soát/),
    ).toBeTruthy();
    expect(
      screen.getByText(/xóa vĩnh viễn tài khoản đăng nhập của bạn và không thể khôi phục/),
    ).toBeTruthy();

    await fireEvent.press(screen.getByText('Tiếp tục xác thực mật khẩu'));

    expect(await screen.findByText('Xác thực mật khẩu')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Mật khẩu hiện tại'), 'MatKhau123');
    await fireEvent.press(screen.getByText('Xác thực'));

    await waitFor(() => {
      expect(mockReAuth).toHaveBeenCalledWith('MatKhau123');
      expect(mockDeleteLandlordAccount).toHaveBeenCalledWith('reauth-tok');
      expect(mockClearFirstHouseOnboarding).toHaveBeenCalledTimes(1);
    });
    expect(mockReplace).not.toHaveBeenCalled();
  });

  test('Tài khoản 2 vai trò: hiện "Xóa vai trò & dữ liệu Chủ trọ", bảo lưu Khách thuê và chuyển về Trang chủ Khách thuê', async () => {
    mockSession = {
      ...mockSession,
      vaiTro: VaiTro.CHU_TRO,
      taiKhoan: { ...mockSession.taiKhoan, laChuTro: true, laKhachThue: true },
    };
    mockGetDeleteAccountPreview.mockResolvedValue({
      cheDoXoa: 'XOA_VAI_TRO_CHU_TRO',
      giuTaiKhoanKhachThue: true,
      coTheXoa: true,
      lyDoChan: null,
      thongKe: {
        soNhaTro: 1,
        soPhong: 1,
        soPhongDangThue: 0,
        soPhongGiuCho: 0,
        soHopDongHieuLuc: 0,
        soHopDongCu: 0,
        soGiaoDichNganHang: 0,
      },
    });
    mockDeleteLandlordAccount.mockResolvedValue({
      ok: true,
      hanhDong: 'CHUYEN_KHACH_THUE',
      session: {
        accessToken: 'new-acc',
        refreshToken: 'new-ref',
        vaiTro: VaiTro.KHACH_THUE,
        taiKhoan: { ...mockSession.taiKhoan, laChuTro: false, laKhachThue: true },
      },
    });

    await render(<SignedInScreen />);

    await fireEvent.press(screen.getByText('Xóa vai trò & dữ liệu Chủ trọ'));

    expect(
      await screen.findByText(/Tài khoản Khách thuê cùng hợp đồng, phiếu phí và thông báo/),
    ).toBeTruthy();

    await fireEvent.press(screen.getByText('Tiếp tục xác thực mật khẩu'));
    await fireEvent.changeText(await screen.findByLabelText('Mật khẩu hiện tại'), 'MatKhau123');
    await fireEvent.press(screen.getByText('Xác thực'));

    await waitFor(() => {
      expect(mockDeleteLandlordAccount).toHaveBeenCalledWith('reauth-tok');
      expect(mockClearFirstHouseOnboarding).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith('/(app)/(tabs)/trang-chu');
    });
  });
});
