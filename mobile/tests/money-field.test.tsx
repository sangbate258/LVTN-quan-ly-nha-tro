import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { TextField } from '@/components/auth-ui';

function MoneyFieldHarness({ initial = '' }: { initial?: string }) {
  const [val, setVal] = useState(initial);
  return (
    <TextField
      label="Đơn giá hiện hành (đồng)"
      money
      value={val}
      onChangeText={setVal}
      placeholder="Ví dụ: 3500"
    />
  );
}

describe('TextField money UI (RNTL)', () => {
  test('định dạng dấu chấm hàng nghìn và hiện dòng đọc tiền tiếng Việt', async () => {
    await render(<MoneyFieldHarness />);
    const input = screen.getByLabelText('Đơn giá hiện hành (đồng)');

    await fireEvent.changeText(input, '3500');
    expect(screen.getByLabelText('Đơn giá hiện hành (đồng)').props.value).toBe('3.500');
    expect(screen.getByText('3 nghìn 500 đồng')).toBeTruthy();

    await fireEvent.changeText(input, '1500000');
    expect(screen.getByLabelText('Đơn giá hiện hành (đồng)').props.value).toBe('1.500.000');
    expect(screen.getByText('1 triệu 500 nghìn đồng')).toBeTruthy();

    await fireEvent.changeText(input, 'abc12x34');
    expect(screen.getByLabelText('Đơn giá hiện hành (đồng)').props.value).toBe('1.234');
    expect(screen.getByText('1 nghìn 234 đồng')).toBeTruthy();

    await fireEvent.changeText(input, '');
    expect(screen.getByLabelText('Đơn giá hiện hành (đồng)').props.value).toBe('');
  });
});
