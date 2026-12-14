import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView } from 'react-native';

import { DialogModal, Screen, TextField } from '@/components/auth-ui';

function findAncestorKeyboardAvoidingViewProps(
  fiber: ReturnType<typeof render> extends Promise<infer R>
    ? R extends { container: { unstable_fiber: infer F } }
      ? F
      : never
    : never,
): { behavior?: string; keyboardVerticalOffset?: number } | null {
  let cursor = fiber;
  while (cursor) {
    if (cursor.type === KeyboardAvoidingView) {
      return cursor.memoizedProps as { behavior?: string; keyboardVerticalOffset?: number };
    }
    cursor = cursor.return;
  }
  return null;
}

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

describe('Screen floatingStatus auto-dismiss', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test('tự đóng sau 3.5 giây và dọn timer khi unmount', async () => {
    jest.useFakeTimers();
    const onDismiss = jest.fn();

    const { unmount } = await render(
      <Screen title="Thử nghiệm" floatingStatus="Đã sao chép" onDismissStatus={onDismiss}>
        <TextField label="Ô" value="" onChangeText={jest.fn()} />
      </Screen>,
    );

    expect(screen.getByText('Đã sao chép')).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(3400);
    });
    expect(onDismiss).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);

    const onDismissUnmount = jest.fn();
    const view2 = await render(
      <Screen title="Thử nghiệm 2" floatingStatus="Thông báo" onDismissStatus={onDismissUnmount}>
        <TextField label="Ô 2" value="" onChangeText={jest.fn()} />
      </Screen>,
    );
    await view2.unmount();

    await act(async () => {
      jest.advanceTimersByTime(4000);
    });
    expect(onDismissUnmount).not.toHaveBeenCalled();
    await unmount();
  });
});

describe('Screen & DialogModal keyboard handling', () => {
  test('Screen bật keyboardDismissMode="on-drag", KeyboardAvoidingView padding + offset và dọn listener khi unmount', async () => {
    const removeMock = jest.fn();
    const addListenerSpy = jest
      .spyOn(Keyboard, 'addListener')
      .mockReturnValue({ remove: removeMock } as unknown as ReturnType<typeof Keyboard.addListener>);

    try {
      const view = await render(
        <Screen title="Màn hình chuẩn">
          <TextField label="Ô cuối" value="" onChangeText={jest.fn()} />
        </Screen>,
      );

      const scrollViews = view.container.queryAll(
        (node) => node.props.keyboardDismissMode === 'on-drag',
      );
      expect(scrollViews).toHaveLength(1);
      expect(scrollViews[0]!.props.keyboardShouldPersistTaps).toBe('handled');

      const kavProps = findAncestorKeyboardAvoidingViewProps(scrollViews[0]!.unstable_fiber);
      expect(kavProps?.behavior).toBe('padding');
      expect(kavProps?.keyboardVerticalOffset).toBeGreaterThan(0);

      expect(addListenerSpy).toHaveBeenCalledWith('keyboardDidShow', expect.any(Function));

      await view.unmount();
      // KeyboardAvoidingView cũng đăng ký listener và gỡ cùng lúc, nên listener keyboardDidShow được dọn sạch
      const didShowCalls = addListenerSpy.mock.calls.filter((c) => c[0] === 'keyboardDidShow');
      expect(didShowCalls).toHaveLength(1);
      expect(removeMock).toHaveBeenCalled();

      const safeTopView = await render(
        <Screen title="Không header" safeTop>
          <TextField label="Ô safeTop" value="" onChangeText={jest.fn()} />
        </Screen>,
      );
      const safeScrollViews = safeTopView.container.queryAll(
        (node) => node.props.keyboardDismissMode === 'on-drag',
      );
      const safeKavProps = findAncestorKeyboardAvoidingViewProps(safeScrollViews[0]!.unstable_fiber);
      expect(safeKavProps?.keyboardVerticalOffset).toBe(0);
      await safeTopView.unmount();
    } finally {
      addListenerSpy.mockRestore();
    }
  });

  test('DialogModal bật keyboardDismissMode="on-drag" và KeyboardAvoidingView padding', async () => {
    const removeMock = jest.fn();
    const addListenerSpy = jest
      .spyOn(Keyboard, 'addListener')
      .mockReturnValue({ remove: removeMock } as unknown as ReturnType<typeof Keyboard.addListener>);

    try {
      const view = await render(
        <DialogModal visible onRequestClose={jest.fn()}>
          <TextField label="Ô trong modal" value="" onChangeText={jest.fn()} />
        </DialogModal>,
      );

      const scrollViews = view.container.queryAll(
        (node) => node.props.keyboardDismissMode === 'on-drag',
      );
      expect(scrollViews).toHaveLength(1);
      expect(scrollViews[0]!.props.keyboardShouldPersistTaps).toBe('handled');

      const kavProps = findAncestorKeyboardAvoidingViewProps(scrollViews[0]!.unstable_fiber);
      expect(kavProps?.behavior).toBe('padding');

      expect(addListenerSpy).toHaveBeenCalledWith('keyboardDidShow', expect.any(Function));
      await view.unmount();
      expect(removeMock).toHaveBeenCalled();
    } finally {
      addListenerSpy.mockRestore();
    }
  });
});
