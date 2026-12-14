import { File, UploadType } from 'expo-file-system';
import { Platform } from 'react-native';

import { setNativeMultipartUploader } from './api';

export function installNativeImageUploader(): void {
  if (Platform.OS === 'web') {
    setNativeMultipartUploader(null);
    return;
  }
  setNativeMultipartUploader(async ({ url, fileUri, mimeType, accessToken, signal }) => {
    const file = new File(fileUri);
    const result = await file.upload(url, {
      httpMethod: 'POST',
      uploadType: UploadType.MULTIPART,
      fieldName: 'file',
      mimeType,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      sessionType: 'foreground',
      signal,
    });
    return { status: result.status, body: result.body };
  });
}
