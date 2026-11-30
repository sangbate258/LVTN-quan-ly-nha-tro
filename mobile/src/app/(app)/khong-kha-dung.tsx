// SCR-64
import { useLocalSearchParams } from 'expo-router';

import { AccessUnavailableView } from '@/components/access-unavailable-view';
import { Screen } from '@/components/auth-ui';

export default function KhongKhaDungScreen() {
  const { message } = useLocalSearchParams<{ message?: string }>();
  return (
    <Screen title="Không khả dụng">
      <AccessUnavailableView message={message} />
    </Screen>
  );
}
