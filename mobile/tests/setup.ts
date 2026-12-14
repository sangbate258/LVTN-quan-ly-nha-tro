/* eslint-disable @typescript-eslint/no-require-imports */
import type { ReactNode } from 'react';

jest.mock('expo-symbols', () => ({
  SymbolView: () => null,
}));

jest.mock('expo-image', () => {
  const { View } = require('react-native');
  return {
    Image: View,
  };
});

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn().mockResolvedValue(true),
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  requestCameraPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  launchImageLibraryAsync: jest.fn().mockResolvedValue({ canceled: true, assets: [] }),
  launchCameraAsync: jest.fn().mockResolvedValue({ canceled: true, assets: [] }),
}));

jest.mock('expo-file-system', () => {
  class MockFile {
    readonly uri: string;
    constructor(...uris: string[]) {
      this.uri = uris.join('/');
    }
    async upload() {
      return { status: 200, body: '{}', headers: {} };
    }
  }
  return {
    File: MockFile,
    UploadType: {
      BINARY_CONTENT: 0,
      MULTIPART: 1,
    },
  };
});

jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return {
    SafeAreaView: View,
    SafeAreaProvider: ({ children }: { children: ReactNode }) => children,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

jest.mock('expo-router', () => {
  const mockRouter = {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: jest.fn(() => true),
    setParams: jest.fn(),
    dismissTo: jest.fn(),
  };
  return {
    useRouter: () => mockRouter,
    useLocalSearchParams: () => ({}),
    useFocusEffect: (effect: () => void | (() => void)) => {
      const { useEffect } = require('react') as typeof import('react');
      useEffect(() => effect(), [effect]);
    },
    Stack: {
      Screen: () => null,
    },
  };
});

jest.mock('@expo/ui/community/datetime-picker', () => {
  const { Pressable, Text } = require('react-native');
  return {
    DateTimePicker: ({
      onValueChange,
      value,
    }: {
      onValueChange?: (event: unknown, date: Date) => void;
      value: Date;
    }) => {
      const mockReact = require('react') as typeof import('react');
      return mockReact.createElement(
        Pressable,
        {
          testID: 'mock-date-time-picker',
          accessibilityLabel: 'Chọn ngày trên lịch',
          onPress: () => onValueChange?.(null, new Date(value.getFullYear(), 2, 15, 12, 0, 0)),
        },
        mockReact.createElement(Text, null, 'MockCalendar'),
      );
    },
  };
});
