// SCR-14
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, Platform } from 'react-native';

import { Screen } from '@/components/auth-ui';
import { NhaTroForm, type NhaTroFormValues } from '@/components/nha-tro-form';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';
import { safeBack } from '@/lib/navigation';
import { useNhaTro } from '@/lib/nha-tro-context';
import { createNhaTro } from '@/lib/property-api';

export default function AddNhaTroScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ firstHouse?: string }>();
  const isFirstHouse = params.firstHouse === '1';
  const { request } = useAuth();
  const { houses = [], refreshHouses, upsertHouseCache } = useNhaTro();
  const { busy, error, run } = useAuthAction();

  useEffect(() => {
    if (!isFirstHouse || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      router.replace('/trang-chu');
      return true;
    });
    return () => sub.remove();
  }, [isFirstHouse, router]);

  function handleCreate(values: NhaTroFormValues) {
    void run(async () => {
      const created = await createNhaTro(request, values);
      upsertHouseCache?.(created, true);
      void refreshHouses(created.maNhaTro);
      router.replace({ pathname: '/dich-vu/them', params: { onboarding: '1' } });
    });
  }

  return (
    <Screen title="Thêm nhà trọ" hideTitle>
      {isFirstHouse ? (
        <Stack.Screen options={{ title: 'Tạo nhà trọ đầu tiên', headerBackVisible: false }} />
      ) : null}
      <NhaTroForm
        allowInitialRooms
        existingHouseNames={houses.map((h) => h.tenNhaTro)}
        submitLabel="Lưu nhà trọ"
        cancelLabel={isFirstHouse ? 'Để sau' : 'Hủy'}
        busy={busy}
        serverError={error}
        onSubmit={handleCreate}
        onCancel={() => {
          if (isFirstHouse) {
            router.replace('/trang-chu');
          } else {
            safeBack(router, '/nha-tro');
          }
        }}
      />
    </Screen>
  );
}
