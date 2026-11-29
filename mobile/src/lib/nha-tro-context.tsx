import { VaiTro } from '@lvtn/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { persistSelectedHouseId, readSelectedHouseId } from '@/lib/auth-storage';
import { listNhaTro, type NhaTroDto } from '@/lib/property-api';

interface NhaTroContextValue {
  houses: NhaTroDto[];
  selectedHouse: NhaTroDto | null;
  selectedHouseId: number | null;
  loading: boolean;
  error: string;
  refreshHouses: (preferHouseId?: number) => Promise<void>;
  selectHouse: (maNhaTro: number) => Promise<void>;
}

const DEFAULT_VALUE: NhaTroContextValue = {
  houses: [],
  selectedHouse: null,
  selectedHouseId: null,
  loading: false,
  error: '',
  refreshHouses: async () => undefined,
  selectHouse: async () => undefined,
};

const NhaTroContext = createContext<NhaTroContextValue>(DEFAULT_VALUE);

function pickSelectedHouseId(
  houses: NhaTroDto[],
  preferredId: number | null,
): number | null {
  if (houses.length === 0) return null;
  if (preferredId !== null && houses.some((item) => item.maNhaTro === preferredId)) {
    return preferredId;
  }
  return houses[0]!.maNhaTro;
}

function NhaTroSessionProvider({
  userId,
  children,
}: PropsWithChildren<{ userId: number }>) {
  const { request } = useAuth();
  const [houses, setHouses] = useState<NhaTroDto[]>([]);
  const [selectedHouseId, setSelectedHouseId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchHouseState = useCallback(
    async (preferHouseId?: number) => {
      const storedId = preferHouseId ?? (await readSelectedHouseId(userId));
      const res = await listNhaTro(request);
      const nextId = pickSelectedHouseId(res.danhSach, storedId);
      await persistSelectedHouseId(userId, nextId);
      return { houses: res.danhSach, nextId };
    },
    [request, userId],
  );

  useEffect(() => {
    let active = true;
    void fetchHouseState()
      .then((res) => {
        if (!active) return;
        setHouses(res.houses);
        setSelectedHouseId(res.nextId);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchHouseState]);

  const refreshHouses = useCallback(
    async (preferHouseId?: number) => {
      setLoading(true);
      setError('');
      try {
        const res = await fetchHouseState(preferHouseId);
        setHouses(res.houses);
        setSelectedHouseId(res.nextId);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [fetchHouseState],
  );

  const selectHouse = useCallback(
    async (maNhaTro: number) => {
      setSelectedHouseId(maNhaTro);
      await persistSelectedHouseId(userId, maNhaTro);
    },
    [userId],
  );

  const selectedHouse = useMemo(
    () => houses.find((item) => item.maNhaTro === selectedHouseId) ?? null,
    [houses, selectedHouseId],
  );

  const value = useMemo<NhaTroContextValue>(
    () => ({
      houses,
      selectedHouse,
      selectedHouseId,
      loading,
      error,
      refreshHouses,
      selectHouse,
    }),
    [houses, selectedHouse, selectedHouseId, loading, error, refreshHouses, selectHouse],
  );

  return <NhaTroContext.Provider value={value}>{children}</NhaTroContext.Provider>;
}

export function NhaTroProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const isLandlord = session?.vaiTro === VaiTro.CHU_TRO;
  const userId = session?.taiKhoan.maTaiKhoan ?? null;

  if (!isLandlord || userId === null) {
    return (
      <NhaTroContext.Provider value={DEFAULT_VALUE}>
        {children}
      </NhaTroContext.Provider>
    );
  }

  return (
    <NhaTroSessionProvider key={userId} userId={userId}>
      {children}
    </NhaTroSessionProvider>
  );
}

export function useNhaTro() {
  return useContext(NhaTroContext);
}
