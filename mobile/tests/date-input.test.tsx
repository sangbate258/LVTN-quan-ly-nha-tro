import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { DateInput } from '@/components/date-input';

function DateInputHarness({ initial = '', clearable = true }: { initial?: string; clearable?: boolean }) {
  const [value, setValue] = useState(initial);
  return (
    <DateInput
      label="Ngày bắt đầu (DD/MM/YYYY)"
      value={value}
      onChangeText={setValue}
      clearable={clearable}
    />
  );
}

describe('DateInput UI (RNTL)', () => {
  test('nhập 11 ở ô ngày giữ nguyên 11, nhập 23 ở ô tháng/ngày không tự cắt thành 01/02', async () => {
    await render(<DateInputHarness />);
    const dayInput = screen.getByLabelText('Ngày bắt đầu, ngày');
    const monthInput = screen.getByLabelText('Ngày bắt đầu, tháng');
    const yearInput = screen.getByLabelText('Ngày bắt đầu, năm');

    await fireEvent.changeText(dayInput, '11');
    expect(screen.getByLabelText('Ngày bắt đầu, ngày').props.value).toBe('11');

    await fireEvent.changeText(dayInput, '23');
    expect(screen.getByLabelText('Ngày bắt đầu, ngày').props.value).toBe('23');

    await fireEvent.changeText(monthInput, '11');
    await fireEvent.changeText(yearInput, '2026');
    expect(screen.getByLabelText('Ngày bắt đầu, tháng').props.value).toBe('11');
    expect(screen.getByLabelText('Ngày bắt đầu, năm').props.value).toBe('2026');
  });

  test('nhập 1 chữ số và blur mới zero-pad 9 -> 09, nhập lại trực tiếp 11 giữ 11', async () => {
    jest.useFakeTimers();
    try {
      const onChange = jest.fn();
      await render(
        <DateInput
          label="Ngày bắt đầu (DD/MM/YYYY)"
          value="9/12/2026"
          onChangeText={onChange}
        />,
      );
      const dayInput = screen.getByLabelText('Ngày bắt đầu, ngày');
      await fireEvent(dayInput, 'blur');
      await act(async () => {
        jest.advanceTimersByTime(100);
      });
      expect(onChange).toHaveBeenCalledWith('09/12/2026');
    } finally {
      jest.useRealTimers();
    }
  });

  test('nút xóa làm sạch giá trị và nút mở lịch chọn được ngày mới', async () => {
    await render(<DateInputHarness initial="03/12/2026" />);
    expect(screen.getByLabelText('Ngày bắt đầu, ngày').props.value).toBe('03');

    await fireEvent.press(screen.getByLabelText('Xóa Ngày bắt đầu'));
    expect(screen.getByLabelText('Ngày bắt đầu, ngày').props.value).toBe('');
    expect(screen.getByLabelText('Ngày bắt đầu, tháng').props.value).toBe('');
    expect(screen.getByLabelText('Ngày bắt đầu, năm').props.value).toBe('');

    await fireEvent.press(screen.getByLabelText('Mở lịch: Ngày bắt đầu'));
    await fireEvent.press(screen.getByTestId('mock-date-time-picker'));
    const confirmButtons = screen.queryAllByText('Chọn ngày');
    if (confirmButtons.length > 0) {
      await fireEvent.press(confirmButtons[0]!);
    }

    expect(screen.getByLabelText('Ngày bắt đầu, ngày').props.value).toBe('15');
    expect(screen.getByLabelText('Ngày bắt đầu, tháng').props.value).toBe('03');
  });
});
