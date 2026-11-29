// SCR-14
import { useRouter } from 'expo-router';

import { Screen } from '@/components/auth-ui';
import { NhaTroForm, type NhaTroFormValues } from '@/components/nha-tro-form';
import { useAuthAction } from '@/hooks/use-auth-action';
import { useAuth } from '@/lib/auth';
import { useNhaTro } from '@/lib/nha-tro-context';
import { createNhaTro } from '@/lib/property-api';

export default function AddNhaTroScreen() {
  const router = useRouter();
  const { request } = useAuth();
  const { houses, refreshHouses } = useNhaTro();
  const { busy, error, run } = useAuthAction();

  function handleCreate(values: NhaTroFormValues) {
    void run(async () => {
      const wasEmpty = houses.length === 0;
      const created = await createNhaTro(request, values);
      await refreshHouses(created.maNhaTro);
      if (wasEmpty) {
        router.replace('/trang-chu');
      } else {
        router.back();
      }
    });
  }

  return (
    <Screen title="Thêm nhà trọ">
      <NhaTroForm
        submitLabel="Lưu nhà trọ"
        busy={busy}
        serverError={error}
        onSubmit={handleCreate}
        onCancel={() => router.back()}
      />
    </Screen>
  );
}
