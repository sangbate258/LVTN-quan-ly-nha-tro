// SCR-50, SCR-51
import { LoaiThongBao, VaiTro } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, FormError, Screen, theme } from '@/components/auth-ui';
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
  | '/thu-phi?tab=doi-soat'
  | `/su-co/${number}`
  | `/hop-dong/${number}`
  | null {
  if (loai === LoaiThongBao.THANH_TOAN && tieuDe.toLowerCase().includes('đối chiếu')) {
    return '/thu-phi?tab=doi-soat';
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
  initialTab = 'HOP_THU',
}: {
  isLandlord: boolean;
  hideTitle?: boolean;
  initialTab?: 'HOP_THU' | 'DA_GUI';
}) {
  const router = useRouter();
  const { request, session } = useAuth();
  const { selectedHouse, selectedHouseId, loading: houseLoading } = useNhaTro();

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

  const reloadInbox = useCallback(async () => {
    const reqId = ++inboxReqIdRef.current;
    const targetScope = inboxScope;
    setLoadError('');
    setLoading(true);
    try {
      const inboxRes = await listThongBao(request, {
        chiChuaDoc: unreadOnly,
        limit: 60,
      });
      if (reqId !== inboxReqIdRef.current) return;
      setItems(inboxRes.danhSach);
      setSoChuaDoc(inboxRes.soChuaDoc);
      emitUnreadCount(inboxRes.soChuaDoc);
      setSettledInboxScope(targetScope);
    } catch (err) {
      if (reqId !== inboxReqIdRef.current) return;
      setLoadError(errorMessage(err));
      setSettledInboxScope(targetScope);
    } finally {
      if (reqId === inboxReqIdRef.current) setLoading(false);
    }
  }, [inboxScope, request, unreadOnly]);

  const reloadSent = useCallback(async () => {
    if (!isLandlord || houseLoading || selectedHouseId === null) return;
    const reqId = ++sentReqIdRef.current;
    const targetHouseId = selectedHouseId;
    setSentError('');
    setSentLoading(true);
    try {
      const sentRes = await listThongBaoDaGui(request, selectedHouseId);
      if (reqId !== sentReqIdRef.current) return;
      setSentItems(sentRes.danhSach);
      setSettledSentHouseId(targetHouseId);
    } catch (err) {
      if (reqId !== sentReqIdRef.current) return;
      setSentError(errorMessage(err));
      setSettledSentHouseId(targetHouseId);
    } finally {
      if (reqId === sentReqIdRef.current) setSentLoading(false);
    }
  }, [houseLoading, isLandlord, request, selectedHouseId]);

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
      await reloadInbox();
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

  return (
    <Screen title="Thông báo" hideTitle={hideTitle}>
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

      {tab === 'HOP_THU' ? (
        effectiveInboxLoading ? (
          <LoadingBox />
        ) : visibleInboxError ? (
          <ErrorRetryBox message={visibleInboxError} onRetry={() => void reloadInbox()} />
        ) : (
          <>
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
                  disabled={busy}
                  onPress={() => void handleMarkAllRead()}
                  style={({ pressed }) => [styles.markAllBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.markAllText}>Đọc tất cả</Text>
                </Pressable>
              ) : null}
            </View>

            {visibleInboxItems.length === 0 ? (
              <EmptyBox
                icon={{ ios: 'bell', android: 'notifications' }}
                title={unreadOnly ? 'Không có thông báo chưa đọc' : 'Chưa có thông báo nào'}
                description="Các thông báo hệ thống và tin nhắn từ nhà trọ sẽ xuất hiện tại đây."
              />
            ) : (
              visibleInboxItems.map((item) => (
                <Card key={item.maThongBao} onPress={() => void handleOpenItem(item)}>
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
                          ? { label: 'Đã đọc', bg: '#F1F5F9', border: '#CBD5E1', text: '#475569' }
                          : { label: 'Mới', bg: '#EFF6FF', border: '#BFDBFE', text: '#1E40AF' }
                      }
                    />
                  </View>

                  <Text style={styles.metaText}>
                    {LOAI_THONG_BAO_LABEL[item.loaiThongBao]} · {item.tenNhaTro}
                  </Text>
                  <Text numberOfLines={2} style={styles.previewText}>
                    {item.noiDung}
                  </Text>
                  <Text style={styles.timeText}>{formatDateTimeVi(item.thoiDiemGui)}</Text>
                </Card>
              ))
            )}
          </>
        )
      ) : null}

      {isLandlord && tab === 'DA_GUI' ? (
        <>
          <SectionHeader
            title="Thông báo chung đã gửi"
            subtitle={selectedHouse ? selectedHouse.tenNhaTro : undefined}
          />
          {houseLoading && selectedHouse === null ? (
            <LoadingBox label="Đang tải danh sách nhà trọ…" />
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
          ) : visibleSentItems.length === 0 ? (
            <EmptyBox
              icon={{ ios: 'bell', android: 'notifications' }}
              title="Chưa gửi thông báo chung nào"
              description="Nhấn nút Gửi thông báo chung ở trên để nhắn tin tới khách thuê."
            />
          ) : (
            visibleSentItems.map((sent) => (
              <Card key={sent.maThongBao}>
                <Text style={styles.itemTitle}>{sent.tieuDe}</Text>
                <Text style={styles.previewText}>{sent.noiDung}</Text>
                <Text style={styles.metaText}>
                  Đã đọc {sent.soDaDoc}/{sent.soNguoiNhan} người · {formatDateTimeVi(sent.thoiDiemGui)}
                </Text>
              </Card>
            ))
          )}
        </>
      ) : null}

      <Modal
        visible={detailModal !== null}
        transparent
        onRequestClose={() => setDetailModal(null)}
      >
        <SafeAreaView style={styles.overlay}>
          <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
            <View accessibilityViewIsModal style={styles.dialog}>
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
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </Screen>
  );
}

const { color, font, space } = theme;
const styles = StyleSheet.create({
  topActions: { gap: space.small },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: space.small,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  markAllBtn: { paddingVertical: 8, paddingHorizontal: 10 },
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
    fontWeight: '600',
    color: color.text,
  },
  itemTitleUnread: { fontWeight: '700' },
  metaText: { fontSize: 14, color: color.muted },
  previewText: { fontSize: 15, color: color.text, lineHeight: 22 },
  timeText: { fontSize: 13, color: color.muted },
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.large,
  },
  dialog: {
    width: '100%',
    maxWidth: 460,
    borderRadius: theme.radius.xl,
    backgroundColor: color.surface,
    padding: space.large,
    gap: space.medium,
    ...theme.shadow.modal,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: color.text },
});
