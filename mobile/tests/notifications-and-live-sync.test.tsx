import { LoaiThongBao, VaiTro } from '@lvtn/shared';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useRouter } from 'expo-router';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { NotificationsListView } from '@/components/notifications-list-view';
import { useLiveRefresh, useLiveSyncEngine } from '@/lib/live-sync';
import {
  subscribeUnreadCount,
  type ThongBaoDetailDto,
  type ThongBaoItemDto,
  type ThongBaoListResponse,
} from '@/lib/operations-api';
import { theme } from '@/lib/theme';

const mockRequest = jest.fn();
let mockVaiTro: VaiTro = VaiTro.KHACH_THUE;
let mockSelectedHouseId: number | null = null;
const mockSelectHouse = jest.fn();
const mockBaseSession = {
  accessToken: 'access-token',
  refreshToken: 'refresh-token',
  taiKhoan: {
    maTaiKhoan: 7,
    hoTen: 'Nguyễn Văn Thuê',
    soDienThoai: '0900000007',
    laChuTro: false,
    laKhachThue: true,
  },
};

const mockListThongBao = jest.fn<Promise<ThongBaoListResponse>, [unknown, { chiChuaDoc?: boolean }?]>();
const mockListThongBaoDaGui = jest.fn().mockResolvedValue({ danhSach: [] });
const mockGetThongBaoDetail = jest.fn<Promise<ThongBaoDetailDto>, [unknown, number]>();
const mockMarkAllThongBaoRead = jest.fn<Promise<{ updatedCount: number }>, [unknown]>();

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    request: mockRequest,
    session: { ...mockBaseSession, vaiTro: mockVaiTro },
  }),
}));

jest.mock('@/lib/nha-tro-context', () => ({
  useNhaTro: () => ({
    selectedHouse:
      mockSelectedHouseId !== null
        ? { maNhaTro: mockSelectedHouseId, tenNhaTro: 'Nhà đang chọn' }
        : null,
    selectedHouseId: mockSelectedHouseId,
    loading: false,
    error: '',
    refreshHouses: jest.fn(),
    selectHouse: mockSelectHouse,
  }),
}));

jest.mock('@/lib/operations-api', () => {
  const actual = jest.requireActual('@/lib/operations-api');
  return {
    ...actual,
    listThongBao: (...args: [unknown, { chiChuaDoc?: boolean }?]) => mockListThongBao(...args),
    listThongBaoDaGui: (...args: unknown[]) => mockListThongBaoDaGui(...args),
    getThongBaoDetail: (...args: [unknown, number]) => mockGetThongBaoDetail(...args),
    markAllThongBaoRead: (...args: [unknown]) => mockMarkAllThongBaoRead(...args),
  };
});

function makeThongBao(maThongBao: number, tieuDe: string, daDoc: boolean): ThongBaoItemDto {
  return {
    maThongBao,
    maNhaTro: 1,
    tenNhaTro: 'Nhà Trọ An Bình',
    loaiThongBao: LoaiThongBao.PHIEU_BAO_PHI,
    tieuDe,
    noiDung: `Nội dung chi tiết cho ${tieuDe}`,
    maDoiTuong: maThongBao * 10,
    thoiDiemGui: '2026-12-09T14:00:00.000Z',
    daDoc,
    thoiDiemDoc: daDoc ? '2026-12-09T14:05:00.000Z' : null,
  };
}

function LiveSyncHarness({ onRefresh }: { onRefresh: () => void }) {
  useLiveSyncEngine({ intervalMs: 4000, forceEnableInTest: true });
  useLiveRefresh(onRefresh, true, { intervalMs: 60000 });
  return null;
}

describe('NotificationsListView "Đọc tất cả" & Live Sync', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockVaiTro = VaiTro.KHACH_THUE;
    mockSelectedHouseId = null;
    mockListThongBaoDaGui.mockResolvedValue({ danhSach: [] });
    mockSelectHouse.mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('NotificationsListView giữ nguyên các thông báo đã đọc thay vì biến mất khi bấm Đọc tất cả ở bộ lọc Chưa đọc', async () => {
    const unreadItems = [
      makeThongBao(11, 'Thông báo phiếu tháng 12', false),
      makeThongBao(12, 'Nhắc thanh toán tiền trọ', false),
    ];
    let allMarkedRead = false;

    mockListThongBao.mockImplementation(async (_req, filters) => {
      if (allMarkedRead) {
        if (filters?.chiChuaDoc) {
          return { danhSach: [], soChuaDoc: 0 };
        }
        return {
          danhSach: unreadItems.map((x) => ({ ...x, daDoc: true })),
          soChuaDoc: 0,
        };
      }
      return { danhSach: unreadItems, soChuaDoc: 2 };
    });

    mockMarkAllThongBaoRead.mockImplementation(async () => {
      allMarkedRead = true;
      return { updatedCount: 2 };
    });

    const unreadCounts: number[] = [];
    const unsubscribe = subscribeUnreadCount((c) => unreadCounts.push(c));

    try {
      await render(<NotificationsListView isLandlord={false} />);

      await waitFor(() => {
        expect(screen.getByText('Thông báo phiếu tháng 12')).toBeTruthy();
        expect(screen.getByText('Nhắc thanh toán tiền trọ')).toBeTruthy();
        expect(screen.getByText('Chưa đọc (2)')).toBeTruthy();
      });

      await fireEvent.press(screen.getByText('Chưa đọc (2)'));

      await waitFor(() => {
        expect(screen.getByText('Đọc tất cả')).toBeTruthy();
        expect(screen.getAllByText('Mới')).toHaveLength(2);
      });

      let cardNode = screen.getByText('Thông báo phiếu tháng 12').parent;
      while (cardNode && cardNode.props?.accessibilityRole !== 'button') {
        cardNode = cardNode.parent;
      }
      expect(cardNode).toBeTruthy();
      const rawStyle = cardNode?.props.style as
        | StyleProp<ViewStyle>
        | ((state: { pressed: boolean }) => StyleProp<ViewStyle>)
        | undefined;
      const resolvedStyle =
        typeof rawStyle === 'function' ? rawStyle({ pressed: false }) : rawStyle;
      const flattenedCardStyle = StyleSheet.flatten(resolvedStyle);
      expect(flattenedCardStyle?.backgroundColor).toBe(theme.color.surface);
      expect(flattenedCardStyle?.backgroundColor).not.toBe(theme.color.primary);

      await fireEvent.press(screen.getByText('Đọc tất cả'));

      await waitFor(() => {
        expect(mockMarkAllThongBaoRead).toHaveBeenCalledTimes(1);
        expect(screen.getByText('Chưa đọc (0)')).toBeTruthy();
        expect(screen.getAllByText('Đã đọc')).toHaveLength(2);
      });

      expect(screen.queryByText('Không có thông báo chưa đọc')).toBeNull();
      expect(screen.queryByText('Mới')).toBeNull();
      expect(screen.getByText('Thông báo phiếu tháng 12')).toBeTruthy();
      expect(screen.getByText('Nhắc thanh toán tiền trọ')).toBeTruthy();
      expect(unreadCounts[unreadCounts.length - 1]).toBe(0);
    } finally {
      unsubscribe();
    }
  });

  test('useLiveSyncEngine phát hiện thay đổi từ máy chủ sau 4 giây và tự làm mới màn hình qua useLiveRefresh', async () => {
    jest.useFakeTimers();

    mockListThongBao
      .mockResolvedValueOnce({
        danhSach: [makeThongBao(100, 'Thông báo ban đầu', false)],
        soChuaDoc: 1,
      })
      .mockResolvedValueOnce({
        danhSach: [makeThongBao(101, 'Thông báo mới vừa phát sinh', false)],
        soChuaDoc: 2,
      });

    const unreadCounts: number[] = [];
    const unsubscribe = subscribeUnreadCount((c) => unreadCounts.push(c));
    const onRefresh = jest.fn();

    try {
      const view = await render(<LiveSyncHarness onRefresh={onRefresh} />);

      await act(async () => {
        await Promise.resolve();
      });
      expect(mockListThongBao).toHaveBeenCalledTimes(1);
      expect(unreadCounts).toContain(1);
      expect(onRefresh).not.toHaveBeenCalled();

      await act(async () => {
        jest.advanceTimersByTime(4000);
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(mockListThongBao).toHaveBeenCalledTimes(2);
      expect(unreadCounts[unreadCounts.length - 1]).toBe(2);
      expect(onRefresh).toHaveBeenCalledTimes(1);

      await view.unmount();
    } finally {
      unsubscribe();
    }
  });

  test('bấm thông báo Đã lập N phiếu báo phí nháp mở tab Phiếu phí và chọn đúng nhà trọ, còn thông báo phiếu lẻ vẫn mở chi tiết phiếu', async () => {
    mockVaiTro = VaiTro.CHU_TRO;
    mockSelectedHouseId = 9;
    const router = useRouter();

    const draftSummaryItem = makeThongBao(21, 'Đã lập 4 phiếu báo phí nháp (Tháng 12/2026)', true);
    draftSummaryItem.maDoiTuong = 101;
    const singleInvoiceItem = makeThongBao(22, 'Phiếu báo phí phòng P101 (Tháng 12/2026)', true);
    singleInvoiceItem.maDoiTuong = 202;

    mockListThongBao.mockResolvedValue({
      danhSach: [draftSummaryItem, singleInvoiceItem],
      soChuaDoc: 0,
    });
    mockGetThongBaoDetail
      .mockResolvedValueOnce({
        ...draftSummaryItem,
        coQuyenDieuHuong: true,
        doiTuongVaiTro: VaiTro.CHU_TRO,
        lyDoMatQuyen: null,
      })
      .mockResolvedValueOnce({
        ...singleInvoiceItem,
        coQuyenDieuHuong: true,
        doiTuongVaiTro: VaiTro.CHU_TRO,
        lyDoMatQuyen: null,
      });

    await render(<NotificationsListView isLandlord />);

    await waitFor(() => {
      expect(screen.getByText('Đã lập 4 phiếu báo phí nháp (Tháng 12/2026)')).toBeTruthy();
      expect(screen.getByText('Phiếu báo phí phòng P101 (Tháng 12/2026)')).toBeTruthy();
    });

    await fireEvent.press(screen.getByText('Đã lập 4 phiếu báo phí nháp (Tháng 12/2026)'));
    await waitFor(() => {
      expect(mockSelectHouse).toHaveBeenCalledWith(1);
      expect(router.push).toHaveBeenCalledWith('/thu-phi?tab=phieu-phi');
    });
    expect(router.push).not.toHaveBeenCalledWith('/thu-phi/phieu/101');

    await fireEvent.press(screen.getByText('Phiếu báo phí phòng P101 (Tháng 12/2026)'));
    await waitFor(() => {
      expect(router.push).toHaveBeenCalledWith('/thu-phi/phieu/202');
    });
  });
});
