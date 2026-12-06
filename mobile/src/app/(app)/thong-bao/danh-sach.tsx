// SCR-50, SCR-51
import { VaiTro } from '@lvtn/shared';
import { useLocalSearchParams } from 'expo-router';

import { AccessUnavailableView } from '@/components/access-unavailable-view';
import { Screen } from '@/components/auth-ui';
import { NotificationsListView } from '@/components/notifications-list-view';
import { useAuth } from '@/lib/auth';

export default function LandlordThongBaoScreen() {
  const { session } = useAuth();
  const params = useLocalSearchParams<{ tab?: string }>();
  const initialTab = params.tab === 'DA_GUI' ? 'DA_GUI' : 'HOP_THU';

  if (session?.vaiTro !== VaiTro.CHU_TRO) {
    return (
      <Screen title="Thông báo" hideTitle>
        <AccessUnavailableView
          title="Chỉ dành cho chủ trọ"
          message="Tài khoản khách thuê vui lòng xem thông báo tại mục Thông báo của bạn."
        />
      </Screen>
    );
  }

  return <NotificationsListView key={initialTab} isLandlord hideTitle initialTab={initialTab} />;
}
