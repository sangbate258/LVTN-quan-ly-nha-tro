import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';

import { ImageAttachmentList } from '@/components/image-attachment-list';
import { ApiError } from '@/lib/api';

const mockUploadImage = jest.fn();

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    uploadImage: mockUploadImage,
  }),
}));

describe('ImageAttachmentList multi-select upload', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock).mockResolvedValue({
      granted: true,
    });
  });

  test('bật chọn nhiều ảnh khi maxImages > 1 và tải toàn bộ ảnh được chọn', async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [
        { uri: 'file:///a.jpg', fileName: 'a.jpg', mimeType: 'image/jpeg' },
        { uri: 'file:///b.jpg', fileName: 'b.jpg', mimeType: 'image/jpeg' },
        { uri: 'file:///c.jpg', fileName: 'c.jpg', mimeType: 'image/jpeg' },
      ],
    });
    mockUploadImage
      .mockResolvedValueOnce({ duongDan: '/uploads/chi-so/1.jpg' })
      .mockResolvedValueOnce({ duongDan: '/uploads/chi-so/2.jpg' })
      .mockResolvedValueOnce({ duongDan: '/uploads/chi-so/3.jpg' });

    const onChange = jest.fn();
    await render(
      <ImageAttachmentList
        label="Ảnh công tơ điện ban đầu (tùy chọn)"
        folder="chi-so"
        maxImages={5}
        paths={[]}
        onChange={onChange}
      />,
    );

    expect(
      screen.getByText('Đính kèm tối đa 5 ảnh (có thể chọn nhiều ảnh cùng lúc).'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByText('Thư viện (0/5)'));

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith([
        '/uploads/chi-so/1.jpg',
        '/uploads/chi-so/2.jpg',
        '/uploads/chi-so/3.jpg',
      ]);
    });

    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsMultipleSelection: true,
      selectionLimit: 5,
    });
    expect(mockUploadImage).toHaveBeenCalledTimes(3);
  });

  test('cắt bớt ảnh vượt quá số lượng tối đa còn lại và thông báo rõ', async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [
        { uri: 'file:///1.jpg', fileName: '1.jpg', mimeType: 'image/jpeg' },
        { uri: 'file:///2.jpg', fileName: '2.jpg', mimeType: 'image/jpeg' },
        { uri: 'file:///3.jpg', fileName: '3.jpg', mimeType: 'image/jpeg' },
        { uri: 'file:///4.jpg', fileName: '4.jpg', mimeType: 'image/jpeg' },
      ],
    });
    mockUploadImage
      .mockResolvedValueOnce({ duongDan: '/uploads/chi-so/4.jpg' })
      .mockResolvedValueOnce({ duongDan: '/uploads/chi-so/5.jpg' });

    const onChange = jest.fn();
    await render(
      <ImageAttachmentList
        label="Ảnh công tơ điện ban đầu"
        folder="chi-so"
        maxImages={5}
        paths={[
          '/uploads/chi-so/1.jpg',
          '/uploads/chi-so/2.jpg',
          '/uploads/chi-so/3.jpg',
        ]}
        onChange={onChange}
      />,
    );

    await fireEvent.press(screen.getByText('Thư viện (3/5)'));

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith([
        '/uploads/chi-so/1.jpg',
        '/uploads/chi-so/2.jpg',
        '/uploads/chi-so/3.jpg',
        '/uploads/chi-so/4.jpg',
        '/uploads/chi-so/5.jpg',
      ]);
    });

    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsMultipleSelection: true,
      selectionLimit: 2,
    });
    expect(mockUploadImage).toHaveBeenCalledTimes(2);
    expect(
      screen.getByText('Chỉ giữ tối đa 5 ảnh (đã bỏ qua 2 ảnh vượt giới hạn).'),
    ).toBeTruthy();
  });

  test('giữ lại các ảnh tải thành công khi có một ảnh bị lỗi giữa chừng', async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [
        { uri: 'file:///1.jpg', fileName: '1.jpg', mimeType: 'image/jpeg' },
        { uri: 'file:///2.jpg', fileName: '2.jpg', mimeType: 'image/jpeg' },
      ],
    });
    mockUploadImage
      .mockResolvedValueOnce({ duongDan: '/uploads/chi-so/ok.jpg' })
      .mockRejectedValueOnce(new ApiError(400, 'FILE_TOO_LARGE', 'Tệp vượt quá 5 MB'));

    const onChange = jest.fn();
    await render(
      <ImageAttachmentList
        label="Ảnh công tơ điện ban đầu"
        folder="chi-so"
        maxImages={5}
        paths={[]}
        onChange={onChange}
      />,
    );

    await fireEvent.press(screen.getByText('Thư viện (0/5)'));

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(['/uploads/chi-so/ok.jpg']);
    });
    expect(
      screen.getByText('Đã tải 1/2 ảnh; 1 ảnh lỗi: Tệp vượt quá 5 MB'),
    ).toBeTruthy();
  });

  test('giữ chọn 1 ảnh khi maxImages = 1', async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///receipt.jpg', fileName: 'receipt.jpg', mimeType: 'image/jpeg' }],
    });
    mockUploadImage.mockResolvedValueOnce({ duongDan: '/uploads/thanh-toan/r.jpg' });

    const onChange = jest.fn();
    await render(
      <ImageAttachmentList
        label="Ảnh chứng từ"
        folder="thanh-toan"
        maxImages={1}
        paths={[]}
        onChange={onChange}
      />,
    );

    await fireEvent.press(screen.getByText('Thư viện (0/1)'));

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(['/uploads/thanh-toan/r.jpg']);
    });
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsMultipleSelection: false,
    });
  });
});
