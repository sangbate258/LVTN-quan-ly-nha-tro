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
  refreshHouses: (preferHouseId?: number, options?: { throwOnError?: boolean }) => Promise<boolean>;
  selectHouse: (maNhaTro: number) => Promise<void>;
  upsertHouseCache?: (house: NhaTroDto, select?: boolean) => void;
  removeHouseCache?: (maNhaTro: number) => void;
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
  refreshHouses: async () => false,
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

interface LandlordState {
  ownerId: number | null;
  houses: NhaTroDto[];
  selectedHouseId: number | null;
  loading: boolean;
  error: string;
}

const INITIAL_STATE: LandlordState = {
  ownerId: null,
  houses: [],
  selectedHouseId: null,
  loading: false,
  error: '',
};

export function NhaTroProvider({ children }: PropsWithChildren) {
  const { request, session } = useAuth();
  const isLandlord = session?.vaiTro === VaiTro.CHU_TRO;
  const userId = session?.taiKhoan.maTaiKhoan ?? null;
  const isActiveLandlord = isLandlord && userId !== null;

  const [state, setState] = useState<LandlordState>(INITIAL_STATE);
  const [switcherState, setSwitcherState] = useState<{ ownerId: number | null; open: boolean }>({
    ownerId: null,
    open: false,
  });
  const [prevScope, setPrevScope] = useState<{ active: boolean; userId: number | null }>({
    active: isActiveLandlord,
    userId,
  });
  if (prevScope.active !== isActiveLandlord || prevScope.userId !== userId) {
    setPrevScope({ active: isActiveLandlord, userId });
    setState(INITIAL_STATE);
    setSwitcherState({ ownerId: null, open: false });
  }
  const seqRef = useRef(0);
  const selectedIdRef = useRef<number | null>(null);
  const lastPersistedRef = useRef<{ ownerId: number; houseId: number | null } | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      seqRef.current += 1;
    };
  }, []);

  const loadForUser = useCallback(
    async (
      uid: number,
      preferHouseId?: number,
      options?: { throwOnError?: boolean },
    ): Promise<boolean> => {
      const seq = ++seqRef.current;
      try {
        const res = await listNhaTro(request);
        if (!mountedRef.current || seq !== seqRef.current) return false;

        // Đọc ưu tiên nhà hiện tại SAU khi API về để thao tác selectHouse giữa lúc đang tải không bị ghi đè ngược.
        const preferred =
          preferHouseId ?? selectedIdRef.current ?? (await readSelectedHouseId(uid));
        if (!mountedRef.current || seq !== seqRef.current) return false;

        const nextId = pickSelectedHouseId(res.danhSach, preferred);
        selectedIdRef.current = nextId;
        lastPersistedRef.current = { ownerId: uid, houseId: nextId };
        await persistSelectedHouseId(uid, nextId);
        if (!mountedRef.current || seq !== seqRef.current) return false;

        setState({
          ownerId: uid,
          houses: res.danhSach,
          selectedHouseId: nextId,
          loading: false,
          error: '',
        });
        return true;
      } catch (err) {
        if (!mountedRef.current || seq !== seqRef.current) return false;
        setState((prev) => ({
          ...(prev.ownerId === uid ? prev : INITIAL_STATE),
          ownerId: uid,
          loading: false,
          error: errorMessage(err),
        }));
        if (options?.throwOnError) {
          throw err;
        }
        return false;
      }
    },
    [request],
  );

  useEffect(() => {
    selectedIdRef.current = null;
    if (!isLandlord || userId === null) {
      seqRef.current += 1;
      return;
    }
    void loadForUser(userId);
  }, [isLandlord, loadForUser, userId]);

  const refreshHouses = useCallback(
    async (preferHouseId?: number, options?: { throwOnError?: boolean }): Promise<boolean> => {
      if (!isLandlord || userId === null) return false;
      setState((prev) => ({
        ...(prev.ownerId === userId ? prev : INITIAL_STATE),
        ownerId: userId,
        loading: true,
        error: '',
      }));
      return loadForUser(userId, preferHouseId, options);
    },
    [isLandlord, loadForUser, userId],
  );

  const upsertHouseCache = useCallback(
    (house: NhaTroDto, select = false) => {
      if (!isLandlord || userId === null) return;
      seqRef.current += 1;
      if (select) {
        selectedIdRef.current = house.maNhaTro;
      }
      setState((prev) => {
        const base = prev.ownerId === userId ? prev : INITIAL_STATE;
        const exists = base.houses.some((item) => item.maNhaTro === house.maNhaTro);
        const nextHouses = exists
          ? base.houses.map((item) => (item.maNhaTro === house.maNhaTro ? house : item))
          : [...base.houses, house];
        const preferred = select ? house.maNhaTro : base.selectedHouseId;
        const nextId = pickSelectedHouseId(nextHouses, preferred);
        return {
          ownerId: userId,
          houses: nextHouses,
          selectedHouseId: nextId,
          loading: false,
          error: '',
        };
      });
    },
    [isLandlord, userId],
  );

  const removeHouseCache = useCallback(
    (maNhaTro: number) => {
      if (!isLandlord || userId === null) return;
      seqRef.current += 1;
      if (selectedIdRef.current === maNhaTro) {
        selectedIdRef.current = null;
      }
      setState((prev) => {
        const base = prev.ownerId === userId ? prev : INITIAL_STATE;
        const nextHouses = base.houses.filter((item) => item.maNhaTro !== maNhaTro);
        const preferred = base.selectedHouseId === maNhaTro ? null : base.selectedHouseId;
        const nextId = pickSelectedHouseId(nextHouses, preferred);
        return {
          ownerId: userId,
          houses: nextHouses,
          selectedHouseId: nextId,
          loading: false,
          error: '',
        };
      });
    },
    [isLandlord, userId],
  );

  const selectHouse = useCallback(
    async (maNhaTro: number) => {
      if (!isLandlord || userId === null) return;
      seqRef.current += 1;
      selectedIdRef.current = maNhaTro;
      setState((prev) => ({
        ...(prev.ownerId === userId ? prev : INITIAL_STATE),
        ownerId: userId,
        selectedHouseId: maNhaTro,
      }));
      lastPersistedRef.current = { ownerId: userId, houseId: maNhaTro };
      await persistSelectedHouseId(userId, maNhaTro);
    },
    [isLandlord, userId],
  );

  useEffect(() => {
    if (!isActiveLandlord || state.ownerId !== userId || state.loading) return;
    selectedIdRef.current = state.selectedHouseId;
    if (
      lastPersistedRef.current?.ownerId === userId &&
      lastPersistedRef.current?.houseId === state.selectedHouseId
    ) {
      return;
    }
    lastPersistedRef.current = { ownerId: userId, houseId: state.selectedHouseId };
    void persistSelectedHouseId(userId, state.selectedHouseId);
  }, [isActiveLandlord, state.loading, state.ownerId, state.selectedHouseId, userId]);

  const effectiveHouses = useMemo(
    () => (isActiveLandlord && state.ownerId === userId ? state.houses : []),
    [isActiveLandlord, state.houses, state.ownerId, userId],
  );
  const effectiveSelectedId =
    isActiveLandlord && state.ownerId === userId ? state.selectedHouseId : null;
  const effectiveLoading =
    isActiveLandlord && (state.ownerId !== userId || state.loading);
  const effectiveError =
    isActiveLandlord && state.ownerId === userId ? state.error : '';
  const effectiveSwitcherVisible =
    isActiveLandlord && switcherState.ownerId === userId && switcherState.open;

  const selectedHouse = useMemo(
    () => effectiveHouses.find((item) => item.maNhaTro === effectiveSelectedId) ?? null,
    [effectiveHouses, effectiveSelectedId],
  );

  const openSwitcher = useCallback(() => {
    if (!isActiveLandlord) return;
    setSwitcherState({ ownerId: userId, open: true });
  }, [isActiveLandlord, userId]);

  const closeSwitcher = useCallback(() => {
    setSwitcherState((prev) => (prev.open ? { ownerId: userId, open: false } : prev));
  }, [userId]);

  const value = useMemo<NhaTroContextValue>(
    () => ({
      houses: effectiveHouses,
      selectedHouse,
      selectedHouseId: effectiveSelectedId,
      loading: effectiveLoading,
      error: effectiveError,
      switcherVisible: effectiveSwitcherVisible,
      openSwitcher,
      closeSwitcher,
      refreshHouses,
      selectHouse,
      upsertHouseCache,
      removeHouseCache,
    }),
    [
      effectiveHouses,
      selectedHouse,
      effectiveSelectedId,
      effectiveLoading,
      effectiveError,
      effectiveSwitcherVisible,
      openSwitcher,
      closeSwitcher,
      refreshHouses,
      selectHouse,
      upsertHouseCache,
      removeHouseCache,
    ],
  );

  return (
    <NhaTroContext.Provider value={isActiveLandlord ? value : DEFAULT_VALUE}>
      {children}
    </NhaTroContext.Provider>
  );
}

export function useNhaTro() {
  return useContext(NhaTroContext);
}
