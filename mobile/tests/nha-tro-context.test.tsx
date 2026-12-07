import { VaiTro } from '@lvtn/shared';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Pressable, Text } from 'react-native';

import { ApiError } from '@/lib/api';
import { NhaTroProvider, useNhaTro } from '@/lib/nha-tro-context';
import type { NhaTroDto } from '@/lib/property-api';

const mockRequest = jest.fn();
const mockListNhaTro = jest.fn();
const mockReadSelectedHouseId = jest.fn();
const mockPersistSelectedHouseId = jest.fn();

let mockCurrentSession = {
  accessToken: 'acc-1',
  refreshToken: 'ref-1',
  vaiTro: VaiTro.CHU_TRO,
  taiKhoan: {
    maTaiKhoan: 1,
    hoTen: 'Chủ trọ Test',
    soDienThoai: '0900000001',
    laChuTro: true,
    laKhachThue: false,
  },
};

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    request: mockRequest,
    session: mockCurrentSession,
  }),
}));

jest.mock('@/lib/auth-storage', () => ({
  readSelectedHouseId: (...args: unknown[]) => mockReadSelectedHouseId(...args),
  persistSelectedHouseId: (...args: unknown[]) => mockPersistSelectedHouseId(...args),
}));

jest.mock('@/lib/property-api', () => {
  const actual = jest.requireActual('@/lib/property-api');
  return {
    ...actual,
    listNhaTro: (...args: unknown[]) => mockListNhaTro(...args),
  };
});

function makeHouse(id: number, name: string): NhaTroDto {
  return {
    maNhaTro: id,
    maTaiKhoan: 1,
    tenNhaTro: name,
    diaChi: `${id} Đường Test`,
    ngayLapPhieu: 25,
    soNgayHanThanhToan: 5,
    soPhong: 2,
    soDichVu: 2,
    soKhoanThuChi: 0,
    soThongBao: 0,
    soPhongDangThue: 1,
    soPhongGiuCho: 0,
    coTheXoa: false,
  };
}

function Probe({
  onContextRef,
}: {
  onContextRef: (ctx: ReturnType<typeof useNhaTro>) => void;
}) {
  const ctx = useNhaTro();
  useEffect(() => {
    onContextRef(ctx);
  }, [ctx, onContextRef]);

  return (
    <>
      <Text testID="house-count">{String(ctx.houses.length)}</Text>
      <Text testID="selected-name">{ctx.selectedHouse?.tenNhaTro ?? 'NONE'}</Text>
      <Text testID="house-loading">{String(ctx.loading)}</Text>
      <Text testID="house-error">{ctx.error || 'NO_ERR'}</Text>
      <Pressable
        onPress={() => ctx.upsertHouseCache?.(makeHouse(3, 'Nhà Mới Cache'), true)}
      >
        <Text>UpsertSelect</Text>
      </Pressable>
      <Pressable onPress={() => ctx.removeHouseCache?.(3)}>
        <Text>Remove3</Text>
      </Pressable>
    </>
  );
}

describe('NhaTroProvider cache & error preservation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCurrentSession = {
      accessToken: 'acc-1',
      refreshToken: 'ref-1',
      vaiTro: VaiTro.CHU_TRO,
      taiKhoan: {
        maTaiKhoan: 1,
        hoTen: 'Chủ trọ Test',
        soDienThoai: '0900000001',
        laChuTro: true,
        laKhachThue: false,
      },
    };
    mockReadSelectedHouseId.mockResolvedValue(null);
    mockPersistSelectedHouseId.mockResolvedValue(undefined);
  });

  test('tải danh sách, giữ cache khi refreshHouses lỗi và cập nhật qua upsertHouseCache / removeHouseCache', async () => {
    const house1 = makeHouse(1, 'Nhà 1');
    const house2 = makeHouse(2, 'Nhà 2');
    mockListNhaTro.mockResolvedValueOnce({ danhSach: [house1, house2] });

    let latest!: ReturnType<typeof useNhaTro>;
    await render(
      <NhaTroProvider>
        <Probe
          onContextRef={(ctx) => {
            latest = ctx;
          }}
        />
      </NhaTroProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('house-count').props.children).toBe('2');
      expect(screen.getByTestId('selected-name').props.children).toBe('Nhà 1');
    });

    // refreshHouses thất bại -> trả về false, bật error nhưng vẫn giữ cache houses & selectedHouse
    mockListNhaTro.mockRejectedValueOnce(new ApiError(500, 'SERVER_ERROR', 'Mất kết nối'));
    let refreshOk = true;
    await act(async () => {
      refreshOk = await latest.refreshHouses();
    });
    expect(refreshOk).toBe(false);
    expect(screen.getByTestId('house-error').props.children).toBe('Mất kết nối');
    expect(screen.getByTestId('house-count').props.children).toBe('2');
    expect(screen.getByTestId('selected-name').props.children).toBe('Nhà 1');

    // throwOnError: true ném lỗi ra caller
    mockListNhaTro.mockRejectedValueOnce(new ApiError(500, 'SERVER_ERROR', 'Lỗi nghiêm trọng'));
    await act(async () => {
      await expect(latest.refreshHouses(undefined, { throwOnError: true })).rejects.toThrow(
        'Lỗi nghiêm trọng',
      );
    });

    // upsertHouseCache(house, true) cập nhật ngay cache & chuyển selectedHouse + persist qua useEffect
    await fireEvent.press(screen.getByText('UpsertSelect'));
    expect(screen.getByTestId('house-count').props.children).toBe('3');
    expect(screen.getByTestId('selected-name').props.children).toBe('Nhà Mới Cache');
    expect(screen.getByTestId('house-error').props.children).toBe('NO_ERR');
    await waitFor(() => {
      expect(mockPersistSelectedHouseId).toHaveBeenCalledWith(1, 3);
    });

    // removeHouseCache(3) xóa khỏi cache và fallback về nhà đầu tiên còn lại + persist qua useEffect
    await fireEvent.press(screen.getByText('Remove3'));
    expect(screen.getByTestId('house-count').props.children).toBe('2');
    expect(screen.getByTestId('selected-name').props.children).toBe('Nhà 1');
    await waitFor(() => {
      expect(mockPersistSelectedHouseId).toHaveBeenCalledWith(1, 1);
    });
  });

  test('reset state/error cũ khi cùng userId đổi vai trò CHU_TRO -> KHACH_THUE -> CHU_TRO', async () => {
    const house1 = makeHouse(1, 'Nhà 1');
    mockListNhaTro.mockRejectedValueOnce(new ApiError(500, 'SERVER_ERROR', 'Lỗi cũ'));

    const view = await render(
      <NhaTroProvider>
        <Probe onContextRef={() => undefined} />
      </NhaTroProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('house-error').props.children).toBe('Lỗi cũ');
      expect(screen.getByTestId('house-loading').props.children).toBe('false');
    });

    // Chuyển sang Khách thuê cùng maTaiKhoan = 1
    mockCurrentSession = { ...mockCurrentSession, vaiTro: VaiTro.KHACH_THUE };
    await view.rerender(
      <NhaTroProvider>
        <Probe onContextRef={() => undefined} />
      </NhaTroProvider>,
    );
    expect(screen.getByTestId('house-error').props.children).toBe('NO_ERR');
    expect(screen.getByTestId('house-loading').props.children).toBe('false');

    // Quay lại Chủ trọ -> loading bật true ngay, error cũ không lóe lên trong lúc chờ API
    let resolveReload!: (val: { danhSach: NhaTroDto[] }) => void;
    mockListNhaTro.mockImplementationOnce(
      () =>
        new Promise<{ danhSach: NhaTroDto[] }>((resolve) => {
          resolveReload = resolve;
        }),
    );
    mockCurrentSession = { ...mockCurrentSession, vaiTro: VaiTro.CHU_TRO };
    await view.rerender(
      <NhaTroProvider>
        <Probe onContextRef={() => undefined} />
      </NhaTroProvider>,
    );
    expect(screen.getByTestId('house-loading').props.children).toBe('true');
    expect(screen.getByTestId('house-error').props.children).toBe('NO_ERR');

    await act(async () => {
      resolveReload({ danhSach: [house1] });
    });
    await waitFor(() => {
      expect(screen.getByTestId('house-loading').props.children).toBe('false');
      expect(screen.getByTestId('selected-name').props.children).toBe('Nhà 1');
    });
  });
});
