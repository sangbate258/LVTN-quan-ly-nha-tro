import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { CashPaymentModal } from '@/components/cash-payment-modal';

const mockRecordCashPayment = jest.fn();
const mockRequest = jest.fn();

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    request: mockRequest,
  }),
}));

jest.mock('@/lib/billing-api', () => {
  const actual = jest.requireActual('@/lib/billing-api');
  return {
    ...actual,
    recordCashPayment: (...args: unknown[]) => mockRecordCashPayment(...args),
  };
});

describe('CashPaymentModal BVA & room formatting (RNTL)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRecordCashPayment.mockResolvedValue({});
  });

  test('hiển thị đúng tên phòng và kiểm tra biên 0 / vượt quá số còn thiếu', async () => {
    const onClose = jest.fn();
    const onSaved = jest.fn();

    await render(
      <CashPaymentModal
        visible
        maPhieu={42}
        tenPhong="A9"
        kyThang="2026-12"
        soConThieu={1500000}
        defaultPayerName="Lâm Bảo Châu"
        onClose={onClose}
        onSaved={onSaved}
      />,
    );

    expect(screen.getByText(/Phòng A9 • Kỳ 2026-12 • Còn thiếu: 1\.500\.000 đ/)).toBeTruthy();

    const amountInput = screen.getByPlaceholderText('Nhập số tiền khách đưa');

    // Biên dưới không hợp lệ: 0 đ
    await fireEvent.changeText(amountInput, '0');
    await fireEvent.press(screen.getByText('Xác nhận đã thu'));
    expect(screen.getByText('Số tiền thu phải lớn hơn 0 đồng.')).toBeTruthy();
    expect(mockRecordCashPayment).not.toHaveBeenCalled();

    // Vượt biên trên: soConThieu + 1
    await fireEvent.changeText(amountInput, '1500001');
    await fireEvent.press(screen.getByText('Xác nhận đã thu'));
    expect(
      screen.getByText('Số tiền mặt không được vượt quá số còn thiếu (1.500.000 đ).'),
    ).toBeTruthy();
    expect(mockRecordCashPayment).not.toHaveBeenCalled();

    // Biên hợp lệ: full 1.500.000 đ
    await fireEvent.changeText(amountInput, '1500000');
    await fireEvent.press(screen.getByText('Xác nhận đã thu'));

    await waitFor(() => {
      expect(mockRecordCashPayment).toHaveBeenCalledWith(mockRequest, 42, {
        soTien: 1500000,
        tenNguoiTra: 'Lâm Bảo Châu',
        ghiChu: null,
      });
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });
});
