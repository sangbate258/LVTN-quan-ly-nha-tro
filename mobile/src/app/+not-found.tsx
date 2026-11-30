// SCR-64
import { AccessUnavailableView } from '@/components/access-unavailable-view';
import { Screen } from '@/components/auth-ui';

export default function NotFoundScreen() {
  return (
    <Screen title="Không tìm thấy trang">
      <AccessUnavailableView
        title="Không tìm thấy trang"
        message="Đường dẫn bạn mở không tồn tại hoặc đã thay đổi."
      />
    </Screen>
  );
}
