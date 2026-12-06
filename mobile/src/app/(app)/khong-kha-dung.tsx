// SCR-64
import { useLocalSearchParams } from 'expo-router';

import { AccessUnavailableView } from '@/components/access-unavailable-view';
import { Screen } from '@/components/auth-ui';

export default function KhongKhaDungScreen() {
  const { message } = useLocalSearchParams<{ message?: string | string[] }>();
  const displayMessage = Array.isArray(message) ? message[0] : message;
  return (
    <Screen title="Không khả dụng" hideTitle>
      <AccessUnavailableView message={displayMessage} />
    </Screen>
  );
}
