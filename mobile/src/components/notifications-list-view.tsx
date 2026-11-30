// SCR-50, SCR-51
import { LoaiThongBao, VaiTro } from '@lvtn/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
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
): `/thu-phi/phieu/${number}` | `/su-co/${number}` | `/hop-dong/${number}` | null {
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

export function NotificationsListView({ isLandlord }: { isLandlord: boolean }) {
  const router = useRouter();
  const { request, session } = useAuth();
  const { selectedHouse, selectedHouseId } = useNhaTro();

  const [tab, setTab] = useState<'HOP_THU' | 'DA_GUI'>('HOP_THU');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const [items, setItems] = useState<ThongBaoItemDto[]>([]);
  const [soChuaDoc, setSoChuaDoc] = useState(0);
  const [sentItems, setSentItems] = useState<ThongBaoDaGuiDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);

  const [detailModal, setDetailModal] = useState<ThongBaoDetailDto | null>(null);

  const fetchData = useCallback(async () => {
    const inboxPromise = listThongBao(request, {
      chiChuaDoc: unreadOnly,
      limit: 60,
    });
    const sentPromise =
      isLandlord && selectedHouseId !== null
        ? listThongBaoDaGui(request, selectedHouseId)
        : Promise.resolve({ danhSach: [] as ThongBaoDaGuiDto[] });
    const [inboxRes, sentRes] = await Promise.all([inboxPromise, sentPromise]);
    return { inboxRes, sentRes };
  }, [isLandlord, request, selectedHouseId, unreadOnly]);

  const reload = useCallback(() => {
    setLoadError('');
    void fetchData()
      .then(({ inboxRes, sentRes }) => {
        setItems(inboxRes.danhSach);
        setSoChuaDoc(inboxRes.soChuaDoc);
        emitUnreadCount(inboxRes.soChuaDoc);
        setSentItems(sentRes.danhSach);
      })
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [fetchData]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void fetchData()
        .then(({ inboxRes, sentRes }) => {
          if (!active) return;
          setItems(inboxRes.danhSach);
          setSoChuaDoc(inboxRes.soChuaDoc);
          emitUnreadCount(inboxRes.soChuaDoc);
          setSentItems(sentRes.danhSach);
          setLoadError('');
        })
        .catch((err) => {
          if (active) setLoadError(errorMessage(err));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [fetchData]),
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
      const targetRoute = buildTargetRoute(detail.loaiThongBao, detail.maDoiTuong);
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
      reload();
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
    <Screen title="Thông báo">
      {isLandlord ? (
        <View style={styles.topActions}>
          {selectedHouse ? (
            <Button
              title={`Gửi thông báo chung (${selectedHouse.tenNhaTro})`}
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
              label={`Đã gửi (${sentItems.length})`}
              selected={tab === 'DA_GUI'}
              onPress={() => setTab('DA_GUI')}
            />
          </View>
        </View>
      ) : null}

      <FormError message={actionError} />

      {loading ? <LoadingBox /> : null}
      {!loading && loadError ? <ErrorRetryBox message={loadError} onRetry={reload} /> : null}

      {!loading && !loadError && tab === 'HOP_THU' ? (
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

          {items.length === 0 ? (
            <EmptyBox
              title={unreadOnly ? 'Không có thông báo chưa đọc' : 'Chưa có thông báo nào'}
              description="Các thông báo hệ thống và tin nhắn từ nhà trọ sẽ xuất hiện tại đây."
            />
          ) : (
            items.map((item) => (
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
                        ? { label: 'Đã đọc', bg: '#F1F5F9', border: '#94A3B8', text: '#475569' }
                        : { label: 'Mới', bg: '#EFF6FF', border: '#1D4ED8', text: '#1E40AF' }
                    }
                  />
                </View>

                <Text style={styles.metaText}>
                  {LOAI_THONG_BAO_LABEL[item.loaiThongBao]} • {item.tenNhaTro}
                </Text>
                <Text numberOfLines={2} style={styles.previewText}>
                  {item.noiDung}
                </Text>
                <Text style={styles.timeText}>{formatDateTimeVi(item.thoiDiemGui)}</Text>
              </Card>
            ))
          )}
        </>
      ) : null}

      {!loading && !loadError && isLandlord && tab === 'DA_GUI' ? (
        <>
          <SectionHeader
            title="Thông báo chung đã gửi"
            subtitle={selectedHouse ? selectedHouse.tenNhaTro : undefined}
          />
          {sentItems.length === 0 ? (
            <EmptyBox
              title="Chưa gửi thông báo chung nào"
              description="Nhấn nút Gửi thông báo chung ở trên để nhắn tin tới khách thuê."
            />
          ) : (
            sentItems.map((sent) => (
              <Card key={sent.maThongBao}>
                <Text style={styles.itemTitle}>{sent.tieuDe}</Text>
                <Text style={styles.previewText}>{sent.noiDung}</Text>
                <Text style={styles.metaText}>
                  Đã đọc {sent.soDaDoc}/{sent.soNguoiNhan} người • {formatDateTimeVi(sent.thoiDiemGui)}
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
          <ScrollView contentContainerStyle={styles.center}>
            <View accessibilityViewIsModal style={styles.dialog}>
              {detailModal ? (
                <>
                  <Text style={styles.modalTitle}>{detailModal.tieuDe}</Text>
                  <Text style={styles.metaText}>
                    {LOAI_THONG_BAO_LABEL[detailModal.loaiThongBao]} • {detailModal.tenNhaTro} •{' '}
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
  overlay: { flex: 1, backgroundColor: 'rgba(25, 36, 55, 0.55)' },
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.large,
  },
  dialog: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 12,
    backgroundColor: color.background,
    padding: space.large,
    gap: space.medium,
  },
  modalTitle: { fontSize: 20, fontWeight: '700', color: color.text },
});
