import { VaiTro } from '@lvtn/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
  switcherVisible: boolean;
  openSwitcher: () => void;
  closeSwitcher: () => void;
  refreshHouses: (preferHouseId?: number) => Promise<void>;
  selectHouse: (maNhaTro: number) => Promise<void>;
}

const DEFAULT_VALUE: NhaTroContextValue = {
  houses: [],
  selectedHouse: null,
  selectedHouseId: null,
  loading: false,
  error: '',
  switcherVisible: false,
  openSwitcher: () => undefined,
  closeSwitcher: () => undefined,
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
  const [switcherVisible, setSwitcherVisible] = useState(false);
  const seqRef = useRef(0);
  const selectedIdRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      seqRef.current += 1;
    };
  }, []);

  const fetchHouseState = useCallback(
    async (preferHouseId?: number) => {
      const seq = ++seqRef.current;
      const res = await listNhaTro(request);
      if (!mountedRef.current || seq !== seqRef.current) return null;

      // Đọc ưu tiên nhà hiện tại SAU khi API về để thao tác selectHouse giữa lúc đang tải không bị ghi đè ngược.
      const preferred =
        preferHouseId ?? selectedIdRef.current ?? (await readSelectedHouseId(userId));
      if (!mountedRef.current || seq !== seqRef.current) return null;

      const nextId = pickSelectedHouseId(res.danhSach, preferred);
      selectedIdRef.current = nextId;
      await persistSelectedHouseId(userId, nextId);
      if (!mountedRef.current || seq !== seqRef.current) return null;

      return { houses: res.danhSach, nextId };
    },
    [request, userId],
  );

  useEffect(() => {
    void fetchHouseState()
      .then((res) => {
        if (!res) return;
        setHouses(res.houses);
        setSelectedHouseId(res.nextId);
        setError('');
      })
      .catch((err) => {
        if (mountedRef.current) setError(errorMessage(err));
      })
      .finally(() => {
        if (mountedRef.current) setLoading(false);
      });
  }, [fetchHouseState]);

  const refreshHouses = useCallback(
    async (preferHouseId?: number) => {
      setLoading(true);
      setError('');
      try {
        const res = await fetchHouseState(preferHouseId);
        if (!res) return;
        setHouses(res.houses);
        setSelectedHouseId(res.nextId);
      } catch (err) {
        if (mountedRef.current) setError(errorMessage(err));
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    },
    [fetchHouseState],
  );

  const selectHouse = useCallback(
    async (maNhaTro: number) => {
      selectedIdRef.current = maNhaTro;
      setSelectedHouseId(maNhaTro);
      await persistSelectedHouseId(userId, maNhaTro);
    },
    [userId],
  );

  const selectedHouse = useMemo(
    () => houses.find((item) => item.maNhaTro === selectedHouseId) ?? null,
    [houses, selectedHouseId],
  );

  const openSwitcher = useCallback(() => setSwitcherVisible(true), []);
  const closeSwitcher = useCallback(() => setSwitcherVisible(false), []);

  const value = useMemo<NhaTroContextValue>(
    () => ({
      houses,
      selectedHouse,
      selectedHouseId,
      loading,
      error,
      switcherVisible,
      openSwitcher,
      closeSwitcher,
      refreshHouses,
      selectHouse,
    }),
    [
      houses,
      selectedHouse,
      selectedHouseId,
      loading,
      error,
      switcherVisible,
      openSwitcher,
      closeSwitcher,
      refreshHouses,
      selectHouse,
    ],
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
