// SCR-50, SCR-51
import { LoaiThongBao, VaiTro } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { Body, Button, DialogModal, FormError, Screen, theme } from '@/components/auth-ui';
import {
  Card,
  Chip,
  EmptyBox,
  ErrorRetryBox,
  InfoBanner,
  LoadingBox,
  SectionHeader,
  StatusBadge,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateTimeVi } from '@/lib/contract-api';
import { useLiveRefresh } from '@/lib/live-sync';
import { useNhaTro } from '@/lib/nha-tro-context';
import {
  LOAI_THONG_BAO_LABEL,
  emitUnreadCount,
  getThongBaoDetail,
  listThongBao,
  listThongBaoDaGui,
  markAllThongBaoRead,
  markThongBaoRead,
  type ThongBaoDaGuiDto,
  type ThongBaoDetailDto,
  type ThongBaoItemDto,
} from '@/lib/operations-api';

function buildTargetRoute(
  loai: LoaiThongBao,
  maDoiTuong: number | null,
  tieuDe: string,
):
  | `/thu-phi/phieu/${number}`
  | '/thu-phi?tab=phieu-phi'
  | '/thu-phi?tab=doi-soat'
  | `/su-co/${number}`
  | `/hop-dong/${number}`
  | null {
  const lowerTitle = tieuDe.toLowerCase();
  if (loai === LoaiThongBao.THANH_TOAN && lowerTitle.includes('đối chiếu')) {
    return '/thu-phi?tab=doi-soat';
  }
  if (loai === LoaiThongBao.PHIEU_BAO_PHI && lowerTitle.includes('phiếu báo phí nháp')) {
    return '/thu-phi?tab=phieu-phi';
  }
  if (maDoiTuong === null) return null;
  if (
    loai === LoaiThongBao.PHIEU_BAO_PHI ||
    loai === LoaiThongBao.THANH_TOAN ||
    loai === LoaiThongBao.NHAC_NO
  ) {
    return `/thu-phi/phieu/${maDoiTuong}`;
  }
  if (loai === LoaiThongBao.SU_CO) {
    return `/su-co/${maDoiTuong}`;
  }
  if (loai === LoaiThongBao.HOP_DONG) {
    return `/hop-dong/${maDoiTuong}`;
  }
  return null;
}

export function NotificationsListView({
  isLandlord,
  hideTitle = false,
  inTab = false,
  initialTab = 'HOP_THU',
}: {
  isLandlord: boolean;
  hideTitle?: boolean;
  inTab?: boolean;
  initialTab?: 'HOP_THU' | 'DA_GUI';
}) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const contentMaxWidth = width >= 768 ? 680 : 460;
  const { request, session } = useAuth();
  const {
    selectedHouse,
    selectedHouseId,
    loading: houseLoading = false,
    error: houseError = '',
    refreshHouses,
    selectHouse,
  } = useNhaTro();

  const [tab, setTab] = useState<'HOP_THU' | 'DA_GUI'>(initialTab);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const [items, setItems] = useState<ThongBaoItemDto[]>([]);
  const [soChuaDoc, setSoChuaDoc] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [settledInboxScope, setSettledInboxScope] = useState('');

  const [sentItems, setSentItems] = useState<ThongBaoDaGuiDto[]>([]);
  const [sentLoading, setSentLoading] = useState(false);
  const [sentError, setSentError] = useState('');
  const [settledSentHouseId, setSettledSentHouseId] = useState<number | null>(null);

  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [detailModal, setDetailModal] = useState<ThongBaoDetailDto | null>(null);

  const inboxReqIdRef = useRef(0);
  const sentReqIdRef = useRef(0);

  const inboxScope = String(unreadOnly);
  const isInboxStale = settledInboxScope !== inboxScope;
  const effectiveInboxLoading = loading || isInboxStale;
  const visibleInboxError = isInboxStale ? '' : loadError;
  const visibleInboxItems = isInboxStale ? [] : items;

  const isSentStale =
    isLandlord && selectedHouseId !== null && settledSentHouseId !== selectedHouseId;
  const effectiveSentLoading =
    isLandlord && selectedHouseId !== null ? sentLoading || isSentStale : false;
  const visibleSentError = isSentStale ? '' : sentError;
  const visibleSentItems = isSentStale ? [] : sentItems;

  const reloadInbox = useCallback(
    async (showLoading = true, silentError = false) => {
      const reqId = ++inboxReqIdRef.current;
      const targetScope = inboxScope;
      if (!silentError) setLoadError('');
      if (showLoading) setLoading(true);
      try {
        const inboxRes = await listThongBao(request, {
          chiChuaDoc: unreadOnly,
          limit: 60,
        });
        if (reqId !== inboxReqIdRef.current) return;
        setItems(inboxRes.danhSach);
        setSoChuaDoc(inboxRes.soChuaDoc);
        emitUnreadCount(inboxRes.soChuaDoc);
        setLoadError('');
        setSettledInboxScope(targetScope);
      } catch (err) {
        if (reqId !== inboxReqIdRef.current) return;
        if (!silentError) setLoadError(errorMessage(err));
        setSettledInboxScope(targetScope);
      } finally {
        if (showLoading && reqId === inboxReqIdRef.current) setLoading(false);
      }
    },
    [inboxScope, request, unreadOnly],
  );

  const reloadSent = useCallback(
    async (showLoading = true, silentError = false) => {
      if (!isLandlord || houseLoading || selectedHouseId === null) return;
      const reqId = ++sentReqIdRef.current;
      const targetHouseId = selectedHouseId;
      if (!silentError) setSentError('');
      if (showLoading) setSentLoading(true);
      try {
        const sentRes = await listThongBaoDaGui(request, selectedHouseId);
        if (reqId !== sentReqIdRef.current) return;
        setSentItems(sentRes.danhSach);
        setSentError('');
        setSettledSentHouseId(targetHouseId);
      } catch (err) {
        if (reqId !== sentReqIdRef.current) return;
        if (!silentError) setSentError(errorMessage(err));
        setSettledSentHouseId(targetHouseId);
      } finally {
        if (showLoading && reqId === sentReqIdRef.current) setSentLoading(false);
      }
    },
    [houseLoading, isLandlord, request, selectedHouseId],
  );

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    const task =
      tab === 'HOP_THU'
        ? reloadInbox(false)
        : Promise.all([refreshHouses?.(), reloadSent(false)]);
    void Promise.resolve(task).finally(() => setRefreshing(false));
  }, [refreshHouses, reloadInbox, reloadSent, tab]);

  useLiveRefresh(
    () => (tab === 'HOP_THU' ? reloadInbox(false, true) : reloadSent(false, true)),
    !busy && detailModal === null,
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const reqId = ++inboxReqIdRef.current;
      const targetScope = inboxScope;
      void listThongBao(request, {
        chiChuaDoc: unreadOnly,
        limit: 60,
      })
        .then((inboxRes) => {
          if (!active || reqId !== inboxReqIdRef.current) return;
          setItems(inboxRes.danhSach);
          setSoChuaDoc(inboxRes.soChuaDoc);
          emitUnreadCount(inboxRes.soChuaDoc);
          setLoadError('');
          setSettledInboxScope(targetScope);
        })
        .catch((err) => {
          if (!active || reqId !== inboxReqIdRef.current) return;
          setLoadError(errorMessage(err));
          setSettledInboxScope(targetScope);
        })
        .finally(() => {
          if (active && reqId === inboxReqIdRef.current) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [inboxScope, request, unreadOnly]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!isLandlord || houseLoading || selectedHouseId === null) return;
      let active = true;
      const reqId = ++sentReqIdRef.current;
      const targetHouseId = selectedHouseId;
      void listThongBaoDaGui(request, selectedHouseId)
        .then((sentRes) => {
          if (!active || reqId !== sentReqIdRef.current) return;
          setSentItems(sentRes.danhSach);
          setSentError('');
          setSettledSentHouseId(targetHouseId);
        })
        .catch((err) => {
          if (!active || reqId !== sentReqIdRef.current) return;
          setSentError(errorMessage(err));
          setSettledSentHouseId(targetHouseId);
        })
        .finally(() => {
          if (active && reqId === sentReqIdRef.current) setSentLoading(false);
        });
      return () => {
        active = false;
      };
    }, [houseLoading, isLandlord, request, selectedHouseId]),
  );

  async function handleOpenItem(item: ThongBaoItemDto) {
    if (busy) return;
    setActionError('');
    setBusy(true);
    try {
      if (!item.daDoc) {
        await markThongBaoRead(request, item.maThongBao);
        setItems((prev) =>
          prev
            .map((x) => (x.maThongBao === item.maThongBao ? { ...x, daDoc: true } : x))
            .filter((x) => !unreadOnly || !x.daDoc),
        );
        const nextUnread = Math.max(0, soChuaDoc - 1);
        setSoChuaDoc(nextUnread);
        emitUnreadCount(nextUnread);
      }

      const detail = await getThongBaoDetail(request, item.maThongBao);
      const targetRoute = buildTargetRoute(detail.loaiThongBao, detail.maDoiTuong, detail.tieuDe);
      const roleMatches =
        detail.doiTuongVaiTro === null || detail.doiTuongVaiTro === session?.vaiTro;

      if (detail.coQuyenDieuHuong && roleMatches && targetRoute) {
        if (
          targetRoute === '/thu-phi?tab=phieu-phi' &&
          detail.maNhaTro !== selectedHouseId &&
          selectHouse
        ) {
          await selectHouse(detail.maNhaTro);
        }
        router.push(targetRoute);
        return;
      }

      setDetailModal(detail);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkAllRead() {
    if (busy || soChuaDoc === 0) return;
    setActionError('');
    setBusy(true);
    try {
      await markAllThongBaoRead(request);
      setItems((prev) => prev.map((x) => ({ ...x, daDoc: true })));
      setSoChuaDoc(0);
      emitUnreadCount(0);
      if (unreadOnly) {
        setSettledInboxScope('false');
        setUnreadOnly(false);
      }
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const mismatchHint =
    detailModal &&
    detailModal.coQuyenDieuHuong &&
    detailModal.doiTuongVaiTro !== null &&
    detailModal.doiTuongVaiTro !== session?.vaiTro
      ? `Nội dung liên quan thuộc giao diện ${detailModal.doiTuongVaiTro === VaiTro.CHU_TRO ? 'Chủ trọ' : 'Khách thuê'}. Bạn có thể chuyển vai trò ở tab Tôi để mở.`
      : null;

  const sharedHeader = (
    <View style={styles.headerStack}>
      {isLandlord ? (
        <View style={styles.topActions}>
          {selectedHouse ? (
            <Button
              title="Gửi thông báo chung"
              onPress={() => router.push('/thong-bao/tao')}
            />
          ) : null}
          <View style={styles.chipRow}>
            <Chip
              label={`Hộp thư${soChuaDoc > 0 ? ` (${soChuaDoc})` : ''}`}
              selected={tab === 'HOP_THU'}
              onPress={() => setTab('HOP_THU')}
            />
            <Chip
              label={`Đã gửi (${visibleSentItems.length})`}
              selected={tab === 'DA_GUI'}
              onPress={() => setTab('DA_GUI')}
            />
          </View>
        </View>
      ) : null}

      <FormError message={actionError} />
    </View>
  );

  const inboxHeader = (
    <View style={styles.headerStack}>
      {sharedHeader}
      {!effectiveInboxLoading && !visibleInboxError ? (
        <View style={styles.filterRow}>
          <View style={styles.chipRow}>
            <Chip
              label="Tất cả"
              selected={!unreadOnly}
              onPress={() => setUnreadOnly(false)}
            />
            <Chip
              label={`Chưa đọc (${soChuaDoc})`}
              selected={unreadOnly}
              onPress={() => setUnreadOnly(true)}
            />
          </View>
          {soChuaDoc > 0 ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={4}
              disabled={busy}
              onPress={() => void handleMarkAllRead()}
              style={({ pressed }) => [styles.markAllBtn, pressed && styles.pressed]}
            >
              <Text style={styles.markAllText}>Đọc tất cả</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  const inboxEmpty = effectiveInboxLoading ? (
    <LoadingBox />
  ) : visibleInboxError ? (
    <ErrorRetryBox message={visibleInboxError} onRetry={() => void reloadInbox()} />
  ) : (
    <EmptyBox
      icon={{ ios: 'bell', android: 'notifications' }}
      title={unreadOnly ? 'Không có thông báo chưa đọc' : 'Chưa có thông báo nào'}
    />
  );

  const sentHeader = (
    <View style={styles.headerStack}>
      {sharedHeader}
      <SectionHeader
        title="Thông báo chung đã gửi"
        subtitle={selectedHouse ? selectedHouse.tenNhaTro : undefined}
      />
      {houseError && selectedHouse !== null ? (
        <View style={{ gap: 8 }}>
          <FormError message={houseError} />
          <Button
            title="Thử lại tải nhà trọ"
            secondary
            compact
            onPress={() => void refreshHouses?.()}
          />
        </View>
      ) : null}
    </View>
  );

  const sentEmpty =
    houseLoading && selectedHouse === null ? (
      <LoadingBox label="Đang tải danh sách nhà trọ…" />
    ) : houseError && selectedHouse === null ? (
      <ErrorRetryBox message={houseError} onRetry={() => void refreshHouses?.()} />
    ) : selectedHouse === null ? (
      <EmptyBox
        icon={{ ios: 'bell', android: 'notifications' }}
        title="Chưa có nhà trọ"
        description="Tạo nhà trọ đầu tiên để gửi thông báo chung cho khách thuê."
        actionTitle="Tạo nhà trọ"
        onAction={() => router.push('/nha-tro/them')}
      />
    ) : effectiveSentLoading ? (
      <LoadingBox />
    ) : visibleSentError ? (
      <ErrorRetryBox message={visibleSentError} onRetry={() => void reloadSent()} />
    ) : (
      <EmptyBox
        icon={{ ios: 'bell', android: 'notifications' }}
        title="Chưa gửi thông báo chung nào"
      />
    );

  const canRenderSentRows =
    isLandlord &&
    tab === 'DA_GUI' &&
    selectedHouse !== null &&
    !effectiveSentLoading &&
    !visibleSentError;

  const listRefreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={handleRefresh}
      tintColor={color.primary}
      colors={[color.primary]}
    />
  );

  return (
    <Screen title="Thông báo" hideTitle={hideTitle} inTab={inTab} scrollable={false}>
      {isLandlord && tab === 'DA_GUI' ? (
        <FlatList<ThongBaoDaGuiDto>
          data={canRenderSentRows ? visibleSentItems : []}
          keyExtractor={(sent) => String(sent.maThongBao)}
          style={styles.list}
          contentContainerStyle={[styles.listContent, { maxWidth: contentMaxWidth }]}
          ListHeaderComponent={sentHeader}
          ListHeaderComponentStyle={styles.listHeader}
          ListEmptyComponent={sentEmpty}
          ItemSeparatorComponent={ListSpacer}
          refreshControl={listRefreshControl}
          renderItem={({ item: sent }) => (
            <Card>
              <Text style={styles.itemTitle}>{sent.tieuDe}</Text>
              <Text style={styles.previewText}>{sent.noiDung}</Text>
              <Text style={styles.metaText}>
                Đã đọc {sent.soDaDoc}/{sent.soNguoiNhan} người · {formatDateTimeVi(sent.thoiDiemGui)}
              </Text>
            </Card>
          )}
        />
      ) : (
        <FlatList<ThongBaoItemDto>
          data={effectiveInboxLoading || visibleInboxError ? [] : visibleInboxItems}
          keyExtractor={(item) => String(item.maThongBao)}
          style={styles.list}
          contentContainerStyle={[styles.listContent, { maxWidth: contentMaxWidth }]}
          ListHeaderComponent={inboxHeader}
          ListHeaderComponentStyle={styles.listHeader}
          ListEmptyComponent={inboxEmpty}
          ItemSeparatorComponent={ListSpacer}
          refreshControl={listRefreshControl}
          renderItem={({ item }) => (
            <Card onPress={() => void handleOpenItem(item)}>
              <View style={styles.cardHeader}>
                <View style={styles.titleWrap}>
                  {!item.daDoc ? <View style={styles.unreadDot} /> : null}
                  <Text style={[styles.itemTitle, !item.daDoc && styles.itemTitleUnread]}>
                    {item.tieuDe}
                  </Text>
                </View>
                <StatusBadge
                  meta={
                    item.daDoc
                      ? {
                          label: 'Đã đọc',
                          bg: color.divider,
                          border: color.slateBorder,
                          text: color.muted,
                        }
                      : {
                          label: 'Mới',
                          bg: color.infoBg,
                          border: color.infoBorder,
                          text: color.infoText,
                        }
                  }
                />
              </View>

              <Text style={styles.metaText}>
                {LOAI_THONG_BAO_LABEL[item.loaiThongBao]} · {item.tenNhaTro}
              </Text>
              <Text style={[styles.previewText, !item.daDoc && styles.previewTextUnread]}>
                {item.noiDung}
              </Text>
              <Text style={styles.timeText}>{formatDateTimeVi(item.thoiDiemGui)}</Text>
            </Card>
          )}
        />
      )}

      <DialogModal
        visible={detailModal !== null}
        maxWidth={460}
        avoidKeyboard={false}
        onRequestClose={() => setDetailModal(null)}
      >
        {detailModal ? (
          <>
            <Text style={styles.modalTitle}>{detailModal.tieuDe}</Text>
            <Text style={styles.metaText}>
              {LOAI_THONG_BAO_LABEL[detailModal.loaiThongBao]} · {detailModal.tenNhaTro} ·{' '}
              {formatDateTimeVi(detailModal.thoiDiemGui)}
            </Text>
            <Body>{detailModal.noiDung}</Body>
            {detailModal.lyDoMatQuyen ? (
              <InfoBanner tone="warning" message={detailModal.lyDoMatQuyen} />
            ) : null}
            {mismatchHint ? <InfoBanner message={mismatchHint} /> : null}
            <Button title="Đóng" onPress={() => setDetailModal(null)} />
          </>
        ) : null}
      </DialogModal>
    </Screen>
  );
}

function ListSpacer() {
  return <View style={styles.listGap} />;
}

const { color, font, space } = theme;
const styles = StyleSheet.create({
  list: { flex: 1, width: '100%' },
  listContent: {
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: space.medium,
    paddingTop: space.medium,
    paddingBottom: 32,
  },
  headerStack: { gap: space.medium },
  listHeader: { marginBottom: space.medium },
  listGap: { height: space.medium },
  topActions: { gap: space.small },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: space.small,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  markAllBtn: {
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  markAllText: { fontSize: 15, fontWeight: '600', color: color.primary },
  pressed: { opacity: 0.7 },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: space.small,
  },
  titleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.small,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: color.primary,
  },
  itemTitle: {
    flex: 1,
    fontSize: font.body,
    fontWeight: '400',
    color: color.secondaryText,
  },
  itemTitleUnread: { fontWeight: '700', color: color.text },
  metaText: { fontSize: 14, color: color.muted },
  previewText: { fontSize: 15, color: color.muted, lineHeight: 22 },
  previewTextUnread: { color: color.text, fontWeight: '500' },
  timeText: { fontSize: 13, color: color.muted },
  modalTitle: { fontSize: 20, fontWeight: '700', color: color.text },
});
