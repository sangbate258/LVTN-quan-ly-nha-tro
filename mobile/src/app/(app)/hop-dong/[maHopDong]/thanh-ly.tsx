// SCR-43
import { BILLING_CONFIG } from '@lvtn/shared';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  AccessUnavailableView,
  isAccessUnavailableError,
} from '@/components/access-unavailable-view';
import {
  Body,
  Button,
  FormError,
  Screen,
  TextField,
  theme,
} from '@/components/auth-ui';
import { DateInput } from '@/components/date-input';
import { ImageAttachmentList } from '@/components/image-attachment-list';
import {
  Card,
  ErrorRetryBox,
  InfoBanner,
  KeyValueRow,
  LoadingBox,
  SectionHeader,
} from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatKyThangVi } from '@/lib/billing-api';
import { safeBack } from '@/lib/navigation';
import {
  formatTenPhongDisplay,
  formatVnd,
  parseStrictNonNegativeInt,
} from '@/lib/property-api';
import {
  createThanhLyDraft,
  formatDateVi,
  getThanhLyChuanBi,
  parseDateViToIso,
  type ThanhLyChuanBiDto,
} from '@/lib/contract-api';

export default function ThanhLyContractScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ maHopDong: string }>();
  const maHopDong = Number(params.maHopDong);
  const { request } = useAuth();

  const [prep, setPrep] = useState<ThanhLyChuanBiDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [accessDenied, setAccessDenied] = useState(false);

  const [ngayBanGiaoTra, setNgayBanGiaoTra] = useState('');
  const [ghiChuBanGiaoTra, setGhiChuBanGiaoTra] = useState('');
  const [hinhAnhBanGiaoTra, setHinhAnhBanGiaoTra] = useState<string[]>([]);
  const [chiSoDienCuoi, setChiSoDienCuoi] = useState('');
  const [chiSoNuocCuoi, setChiSoNuocCuoi] = useState('');
  const [hinhAnhDienCuoi, setHinhAnhDienCuoi] = useState<string[]>([]);
  const [hinhAnhNuocCuoi, setHinhAnhNuocCuoi] = useState<string[]>([]);
  const [uploadingMap, setUploadingMap] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const submittingRef = useRef(false);

  const anyUploading = Object.values(uploadingMap).some(Boolean);
  const setUploadingKey = useCallback((key: string, uploading: boolean) => {
    setUploadingMap((prev) => (prev[key] === uploading ? prev : { ...prev, [key]: uploading }));
  }, []);

  const invalidId = !Number.isInteger(maHopDong) || maHopDong <= 0;

  const loadPrep = useCallback(async () => {
    return getThanhLyChuanBi(request, maHopDong);
  }, [request, maHopDong]);

  useFocusEffect(
    useCallback(() => {
      if (invalidId) return;
      let active = true;
      void loadPrep()
        .then((res) => {
          if (!active) return;
          setPrep(res);
          setNgayBanGiaoTra((prev) => prev || formatDateVi(res.todayVN));
          setLoadError('');
          setAccessDenied(false);
        })
        .catch((err) => {
          if (!active) return;
          if (isAccessUnavailableError(err)) {
            setAccessDenied(true);
            setPrep(null);
          }
          setLoadError(errorMessage(err));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [invalidId, loadPrep]),
  );

  function retry() {
    if (invalidId) return;
    setLoading(true);
    setLoadError('');
    setAccessDenied(false);
    void loadPrep()
      .then((res) => {
        setPrep(res);
        setNgayBanGiaoTra((prev) => prev || formatDateVi(res.todayVN));
      })
      .catch((err) => {
        if (isAccessUnavailableError(err)) {
          setAccessDenied(true);
          setPrep(null);
        }
        setLoadError(errorMessage(err));
      })
      .finally(() => setLoading(false));
  }

  if (invalidId) {
    return (
      <Screen title="Trả phòng & Thanh lý" hideTitle>
        <FormError message="Mã hợp đồng không hợp lệ." />
      </Screen>
    );
  }

  if (loading && !prep) {
    return (
      <Screen title="Trả phòng & Thanh lý" hideTitle>
        <LoadingBox label="Đang tổng hợp dữ liệu thanh lý…" />
      </Screen>
    );
  }

  if (accessDenied) {
    return (
      <Screen title="Trả phòng & Thanh lý" hideTitle>
        <AccessUnavailableView
          message={loadError || 'Bạn không có quyền truy cập hợp đồng này hoặc hợp đồng đã bị xóa.'}
        />
      </Screen>
    );
  }

  if (loadError && !prep) {
    return (
      <Screen title="Trả phòng & Thanh lý" hideTitle>
        <ErrorRetryBox message={loadError} onRetry={retry} />
      </Screen>
    );
  }

  if (!prep) return null;

  const parsedDien = prep.congTo.coDienCongTo ? parseStrictNonNegativeInt(chiSoDienCuoi) : null;
  const parsedNuoc = prep.congTo.coNuocCongTo ? parseStrictNonNegativeInt(chiSoNuocCuoi) : null;

  const oldDien = prep.congTo.chiSoDienCuHopDong;
  const minDien = prep.congTo.chiSoDienToiThieu ?? 0;
  const minValidDien = oldDien !== null ? Math.max(oldDien, minDien) : minDien;
  const dienConsumed =
    parsedDien !== null && parsedDien >= minValidDien
      ? oldDien !== null
        ? parsedDien - oldDien
        : 0
      : null;
  const dienAmount =
    dienConsumed !== null && prep.congTo.donGiaDien !== null
      ? dienConsumed * prep.congTo.donGiaDien
      : 0;

  const oldNuoc = prep.congTo.chiSoNuocCuHopDong;
  const minNuoc = prep.congTo.chiSoNuocToiThieu ?? 0;
  const minValidNuoc = oldNuoc !== null ? Math.max(oldNuoc, minNuoc) : minNuoc;
  const nuocConsumed =
    parsedNuoc !== null && parsedNuoc >= minValidNuoc
      ? oldNuoc !== null
        ? parsedNuoc - oldNuoc
        : 0
      : null;
  const nuocAmount =
    nuocConsumed !== null && prep.congTo.donGiaNuoc !== null
      ? nuocConsumed * prep.congTo.donGiaNuoc
      : 0;

  const fixedServicesTotal = prep.dichVuCoDinhDuKien.reduce((s, i) => s + i.soTien, 0);
  const incidentsTotal = prep.suCoChuaTinh.reduce((s, i) => s + i.chiPhi, 0);
  const estimatedTotal =
    (prep.tienPhongDuKien?.soTien ?? 0) +
    fixedServicesTotal +
    dienAmount +
    nuocAmount +
    incidentsTotal +
    prep.congNoCu.tongTien -
    prep.tienCoc;

  async function handleSubmit() {
    if (!prep || submittingRef.current) return;
    setSubmitError('');

    const handOverIso = parseDateViToIso(ngayBanGiaoTra);
    if (!handOverIso) {
      setSubmitError('Ngày bàn giao trả phòng không hợp lệ (YYYY-MM-DD hoặc DD/MM/YYYY).');
      return;
    }
    if (handOverIso < prep.ngayBatDau || handOverIso > prep.todayVN) {
      setSubmitError(
        `Ngày bàn giao trả phòng phải trong khoảng ${formatDateVi(prep.ngayBatDau)} – ${formatDateVi(prep.todayVN)}.`,
      );
      return;
    }

    if (prep.congTo.coDienCongTo) {
      if (parsedDien === null || parsedDien > 99_999_999) {
        setSubmitError('Vui lòng nhập chỉ số điện cuối kỳ là số nguyên từ 0 đến 99.999.999.');
        return;
      }
      if (parsedDien < minDien) {
        setSubmitError(`Chỉ số điện cuối kỳ (${parsedDien}) không được nhỏ hơn ${minDien}.`);
        return;
      }
    }

    if (prep.congTo.coNuocCongTo) {
      if (parsedNuoc === null || parsedNuoc > 99_999_999) {
        setSubmitError('Vui lòng nhập chỉ số nước cuối kỳ là số nguyên từ 0 đến 99.999.999.');
        return;
      }
      if (parsedNuoc < minNuoc) {
        setSubmitError(`Chỉ số nước cuối kỳ (${parsedNuoc}) không được nhỏ hơn ${minNuoc}.`);
        return;
      }
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const created = await createThanhLyDraft(request, maHopDong, {
        ngayBanGiaoTra: handOverIso,
        ghiChuBanGiaoTra: ghiChuBanGiaoTra.trim() || null,
        hinhAnhBanGiaoTra,
        chiSoDienCuoi: prep.congTo.coDienCongTo ? parsedDien : null,
        chiSoNuocCuoi: prep.congTo.coNuocCongTo ? parsedNuoc : null,
        hinhAnhDienCuoi: prep.congTo.coDienCongTo ? hinhAnhDienCuoi : [],
        hinhAnhNuocCuoi: prep.congTo.coNuocCongTo ? hinhAnhNuocCuoi : [],
      });
      router.replace(`/thu-phi/phieu/${created.maPhieu}`);
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const roomDisplay = formatTenPhongDisplay(prep.tenPhong);
  const screenTitle = `Thanh lý · ${roomDisplay}`;

  return (
    <Screen title={screenTitle} hideTitle>
      <Stack.Screen options={{ title: screenTitle }} />
      <Card>
        <Text style={styles.houseHeader}>
          {roomDisplay}
        </Text>
        <KeyValueRow label="Ngày bắt đầu" value={formatDateVi(prep.ngayBatDau)} />
        <KeyValueRow
          label="Ngày chấm dứt hợp đồng"
          value={prep.ngayChamDut ? formatDateVi(prep.ngayChamDut) : 'Chưa xác nhận'}
        />
        <KeyValueRow label="Tiền cọc đang giữ" value={formatVnd(prep.tienCoc)} />
      </Card>

      {!prep.coTheLapThanhLy ? (
        <View style={styles.stack}>
          <InfoBanner
            tone="warning"
            message={prep.lyDoChuaTheLap ?? 'Chưa thể lập phiếu thanh lý ở thời điểm này.'}
          />
          {prep.coPhieuThanhLy ? (
            <Button
              title="Mở phiếu thanh lý hiện có"
              onPress={() => router.replace(`/thu-phi/phieu/${prep.coPhieuThanhLy!.maPhieu}`)}
            />
          ) : (
            <Button
              title="Quay lại chi tiết hợp đồng"
              secondary
              onPress={() => safeBack(router, invalidId ? '/phong' : `/hop-dong/${maHopDong}`)}
            />
          )}
        </View>
      ) : (
        <>
          {prep.soPhieuNhapSeBiXoa > 0 ? (
            <InfoBanner
              tone="warning"
              message={`Khi lập phiếu thanh lý, ${prep.soPhieuNhapSeBiXoa} phiếu báo phí định kỳ còn Nháp của hợp đồng này sẽ bị xóa bỏ và hệ thống ngừng lập phiếu định kỳ.`}
            />
          ) : null}
          {prep.soBaoChuyenKhoanChoDuyet > 0 ? (
            <InfoBanner
              tone="warning"
              message={`Hợp đồng còn ${prep.soBaoChuyenKhoanChoDuyet} báo chuyển khoản đang chờ duyệt. Bạn vẫn lập được nháp, nhưng cần duyệt hoặc từ chối hết trước khi phát hành phiếu thanh lý.`}
            />
          ) : null}

          <SectionHeader title="Đối chiếu bàn giao lúc nhận phòng" />
          <Card>
            <KeyValueRow
              label="Ghi chú lúc nhận phòng"
              value={prep.banGiaoNhan.ghiChuBanGiaoNhan ?? 'Không có ghi chú'}
            />
            {prep.banGiaoNhan.chiSoBanDau ? (
              <KeyValueRow
                label="Chỉ số nhận phòng"
                value={[
                  prep.banGiaoNhan.chiSoBanDau.chiSoDien !== null
                    ? `Điện ${prep.banGiaoNhan.chiSoBanDau.chiSoDien} kWh`
                    : null,
                  prep.banGiaoNhan.chiSoBanDau.chiSoNuoc !== null
                    ? `Nước ${prep.banGiaoNhan.chiSoBanDau.chiSoNuoc} m³`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Không có'}
              />
            ) : null}
            <ImageAttachmentList
              label="Ảnh lúc nhận phòng"
              paths={prep.banGiaoNhan.hinhAnhBanGiaoNhan.map((img) => img.duongDan)}
              editable={false}
              emptyText="Chưa có ảnh lúc nhận phòng."
            />
          </Card>

          <SectionHeader title="Ghi nhận bàn giao trả phòng" />
          <Card>
            <DateInput
              label="Ngày bàn giao trả"
              value={ngayBanGiaoTra}
              onChangeText={setNgayBanGiaoTra}
              editable={!submitting}
              minDate={prep.ngayBatDau}
              maxDate={prep.todayVN}
            />
            <TextField
              label="Ghi chú tình trạng phòng khi trả"
              value={ghiChuBanGiaoTra}
              onChangeText={setGhiChuBanGiaoTra}
              placeholder="Ví dụ: Đã nhận lại đủ 2 chìa khóa, tường có vài vết trầy"
              autoCapitalize="sentences"
              editable={!submitting}
              multiline
            />
            <ImageAttachmentList
              label="Ảnh bàn giao trả phòng"
              paths={hinhAnhBanGiaoTra}
              folder="hop-dong"
              editable={!submitting}
              emptyText="Chưa đính kèm ảnh khi trả phòng."
              onChange={setHinhAnhBanGiaoTra}
              onUploadingChange={(val) => setUploadingKey('banGiao', val)}
            />
          </Card>

          {prep.congTo.coDienCongTo || prep.congTo.coNuocCongTo ? (
            <>
              <SectionHeader title="Chốt chỉ số điện nước cuối kỳ" />
              <Card>
                {prep.congTo.coDienCongTo ? (
                  <View style={styles.meterGroup}>
                    <Text style={styles.meterTitle}>{prep.congTo.tenDichVuDien ?? 'Điện'}</Text>
                    <Body>
                      Chỉ số cũ hợp đồng: {oldDien ?? 'Chưa có'} · Yêu cầu ≥ {minDien} · Đơn giá{' '}
                      {formatVnd(prep.congTo.donGiaDien ?? 0)}/kWh
                    </Body>
                    <TextField
                      label="Chỉ số điện cuối kỳ"
                      value={chiSoDienCuoi}
                      onChangeText={setChiSoDienCuoi}
                      placeholder={`Ít nhất ${minDien}`}
                      keyboardType="number-pad"
                      editable={!submitting}
                    />
                    {dienConsumed !== null ? (
                      <Text style={styles.previewCalc}>
                        Tiêu thụ dự kiến: {dienConsumed} kWh = {formatVnd(dienAmount)}
                      </Text>
                    ) : null}
                    <ImageAttachmentList
                      label="Ảnh công tơ điện cuối (không bắt buộc)"
                      paths={hinhAnhDienCuoi}
                      folder="chi-so"
                      maxImages={BILLING_CONFIG.METER_MAX_IMAGES}
                      editable={!submitting}
                      emptyText="Chưa có ảnh công tơ điện."
                      onChange={setHinhAnhDienCuoi}
                      onUploadingChange={(val) => setUploadingKey('dien', val)}
                    />
                  </View>
                ) : null}

                {prep.congTo.coNuocCongTo ? (
                  <View style={styles.meterGroup}>
                    <Text style={styles.meterTitle}>{prep.congTo.tenDichVuNuoc ?? 'Nước'}</Text>
                    <Body>
                      Chỉ số cũ hợp đồng: {oldNuoc ?? 'Chưa có'} · Yêu cầu ≥ {minNuoc} · Đơn giá{' '}
                      {formatVnd(prep.congTo.donGiaNuoc ?? 0)}/m³
                    </Body>
                    <TextField
                      label="Chỉ số nước cuối kỳ"
                      value={chiSoNuocCuoi}
                      onChangeText={setChiSoNuocCuoi}
                      placeholder={`Ít nhất ${minNuoc}`}
                      keyboardType="number-pad"
                      editable={!submitting}
                    />
                    {nuocConsumed !== null ? (
                      <Text style={styles.previewCalc}>
                        Tiêu thụ dự kiến: {nuocConsumed} m³ = {formatVnd(nuocAmount)}
                      </Text>
                    ) : null}
                    <ImageAttachmentList
                      label="Ảnh công tơ nước cuối (không bắt buộc)"
                      paths={hinhAnhNuocCuoi}
                      folder="chi-so"
                      maxImages={BILLING_CONFIG.METER_MAX_IMAGES}
                      editable={!submitting}
                      emptyText="Chưa có ảnh công tơ nước."
                      onChange={setHinhAnhNuocCuoi}
                      onUploadingChange={(val) => setUploadingKey('nuoc', val)}
                    />
                  </View>
                ) : null}
              </Card>
            </>
          ) : null}

          <SectionHeader title="Dự kiến các khoản trên phiếu thanh lý" />
          <Card>
            {prep.thangChamDutDaCoPhieuThuong ? (
              <InfoBanner
                message={`${prep.kyThangThanhLy ? formatKyThangVi(prep.kyThangThanhLy) : 'Kỳ này'} đã phát hành phiếu thường nên phiếu thanh lý không tính lại tiền phòng và dịch vụ cố định.`}
              />
            ) : null}

            {prep.boQuaThangNhapLieu ? (
              <InfoBanner
                message={`Hợp đồng của khách ở trước khi dùng ứng dụng và thanh lý ngay trong tháng nhập liệu${
                  prep.kyThangThanhLy ? ` (${formatKyThangVi(prep.kyThangThanhLy)})` : ''
                }, nên hệ thống bỏ qua tiền phòng và dịch vụ cố định/theo suất tháng này.`}
              />
            ) : null}

            {prep.tienPhongDuKien ? (
              <KeyValueRow
                label={prep.tienPhongDuKien.noiDung}
                value={formatVnd(prep.tienPhongDuKien.soTien)}
              />
            ) : null}

            {prep.dichVuCoDinhDuKien.map((dv) => (
              <KeyValueRow
                key={dv.maDichVu}
                label={`${dv.noiDung} (${dv.soLuong} × ${formatVnd(dv.donGia)})`}
                value={formatVnd(dv.soTien)}
              />
            ))}

            {prep.congTo.coDienCongTo ? (
              <KeyValueRow
                label="Điện cuối kỳ (dự kiến)"
                value={dienConsumed !== null ? formatVnd(dienAmount) : 'Chờ nhập chỉ số'}
              />
            ) : null}

            {prep.congTo.coNuocCongTo ? (
              <KeyValueRow
                label="Nước cuối kỳ (dự kiến)"
                value={nuocConsumed !== null ? formatVnd(nuocAmount) : 'Chờ nhập chỉ số'}
              />
            ) : null}

            {prep.suCoChuaTinh.map((sc) => (
              <KeyValueRow
                key={sc.maSuCo}
                label={`Sự cố: ${sc.moTa}`}
                value={formatVnd(sc.chiPhi)}
              />
            ))}

            {prep.congNoCu.tongTien > 0 ? (
              <KeyValueRow
                label={`Công nợ cũ (${prep.congNoCu.unpaidInvoices.map((i) => formatKyThangVi(i.kyThang)).join(', ')})`}
                value={formatVnd(prep.congNoCu.tongTien)}
              />
            ) : null}

            <KeyValueRow
              label="Khấu trừ tiền cọc đang giữ"
              value={formatVnd(prep.tienCoc > 0 ? -prep.tienCoc : 0)}
            />

            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>
                {estimatedTotal > 0
                  ? 'Khách cần đóng thêm (dự kiến)'
                  : estimatedTotal < 0
                    ? 'Hoàn lại cho khách (dự kiến)'
                    : 'Tất toán (dự kiến)'}
              </Text>
              <Text style={styles.totalValue}>
                {estimatedTotal === 0 ? '0 đ' : formatVnd(Math.abs(estimatedTotal))}
              </Text>
            </View>
            {(prep.congTo.coDienCongTo && dienConsumed === null) ||
            (prep.congTo.coNuocCongTo && nuocConsumed === null) ? (
              <InfoBanner
                tone="warning"
                message="Tổng dự kiến chưa bao gồm tiền điện/nước cuối kỳ do chưa nhập chỉ số hợp lệ."
              />
            ) : null}
          </Card>

          <FormError message={submitError || loadError} />

          <Button
            title={
              anyUploading
                ? 'Đang tải ảnh lên…'
                : submitting
                  ? 'Đang lập phiếu thanh lý…'
                  : 'Lập phiếu thanh lý nháp'
            }
            disabled={submitting || anyUploading}
            onPress={handleSubmit}
          />
        </>
      )}
    </Screen>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  houseHeader: { fontSize: 18, fontWeight: '700', color: color.text },
  stack: { gap: space.small },
  meterGroup: { gap: space.small, marginBottom: space.small },
  meterTitle: { fontSize: 16, fontWeight: '700', color: color.text },
  previewCalc: { fontSize: 14, fontWeight: '700', color: color.primary },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: color.disabled,
    paddingTop: 10,
    marginTop: 6,
    gap: 8,
  },
  totalLabel: { flex: 1, fontSize: 15, fontWeight: '700', color: color.text },
  totalValue: { fontSize: 18, fontWeight: '700', color: color.primary },
});
