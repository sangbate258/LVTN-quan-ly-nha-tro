// SCR-50
import { VaiTro } from '@lvtn/shared';

import { NotificationsListView } from '@/components/notifications-list-view';
import { useAuth } from '@/lib/auth';

export default function ThongBaoTabScreen() {
  const { session } = useAuth();
  return <NotificationsListView isLandlord={session?.vaiTro === VaiTro.CHU_TRO} inTab />;
}
