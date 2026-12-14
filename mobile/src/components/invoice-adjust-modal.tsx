// SCR-35
import { BILLING_CONFIG, LoaiKhoan, LoaiPhieu, TrangThaiPhieuBaoPhi } from '@lvtn/shared';
import { useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  Body,
  Button,
  DialogModal,
  FormError,
  TextField,
  theme,
} from '@/components/auth-ui';
import { Card, InfoBanner } from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  adjustIssuedPhieu,
  formatKyThangVi,
  formatVnd,
  parseSignedInt,
  updateDraftPhieu,
  type PhieuDetailDto,
} from '@/lib/billing-api';
import { formatTenPhongDisplay, parseNonNegativeInt } from '@/lib/property-api';

interface LineDraftState {
  maChiTiet: number;
  loaiKhoan: LoaiKhoan;
  noiDung: string;
  donGia: number;
  soLuong: number;
  soTienMacDinh: number;
  thieuChiSo: boolean;
  amountText: string;
  reasonText: string;
  deleted: boolean;
}

interface NewAdjustmentRow {
  tempId: number;
  noiDung: string;
  amountText: string;
  lyDoDieuChinh: string;
}

function InvoiceAdjustContent({
  invoice,
  initialPreset = null,
  onClose,
  onSaved,
}: {
  invoice: PhieuDetailDto;
  initialPreset?: 'FORFEIT_DEPOSIT' | null;
  onClose: () => void;
  onSaved: (updated: PhieuDetailDto) => void;
}) {
  const { request } = useAuth();
  const isDraft = invoice.trangThai === TrangThaiPhieuBaoPhi.NHAP;
  const isLiquidation = invoice.loaiPhieu === LoaiPhieu.THANH_LY;
  const depositForfeitAmount = isLiquidation
    ? Math.abs(
        invoice.chiTietPhieu.find((ct) => ct.loaiKhoan === LoaiKhoan.KHAU_TRU_COC)?.soTien ?? 0,
      )
    : 0;

  const [ghiChu, setGhiChu] = useState(invoice.ghiChu ?? '');
  const [overallReason, setOverallReason] = useState('');
  const [lines, setLines] = useState<LineDraftState[]>(() =>
    invoice.chiTietPhieu.map((ct) => ({
      maChiTiet: ct.maChiTiet,
      loaiKhoan: ct.loaiKhoan,
      noiDung: ct.noiDung,
      donGia: ct.donGia,
      soLuong: ct.soLuong,
      soTienMacDinh: ct.soTien,
      thieuChiSo: ct.thieuChiSo,
      amountText: String(ct.soTien === 0 ? 0 : ct.soTien),
      reasonText: ct.lyDoDieuChinh ?? '',
      deleted: false,
    })),
  );
  const [newAdjustments, setNewAdjustments] = useState<NewAdjustmentRow[]>(() =>
    initialPreset === 'FORFEIT_DEPOSIT' && depositForfeitAmount > 0
      ? [
          {
            tempId: 1,
            noiDung: 'Phạt mất cọc hợp đồng',
            amountText: String(depositForfeitAmount),
            lyDoDieuChinh: 'Khách vi phạm thỏa thuận hợp đồng, không hoàn trả tiền cọc',
          },
        ]
      : [],
  );
  const [nextTempId, setNextTempId] = useState(() =>
    initialPreset === 'FORFEIT_DEPOSIT' && depositForfeitAmount > 0 ? 2 : 1,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const savingRef = useRef(false);

  function isLineEditable(line: LineDraftState): boolean {
    if (isDraft) {
      if (line.loaiKhoan === LoaiKhoan.KHAU_TRU_COC || line.loaiKhoan === LoaiKhoan.CONG_NO_CU) {
        return false;
      }
      if (isLiquidation && line.loaiKhoan === LoaiKhoan.TIEN_PHONG) {
        return true;
      }
      if (line.loaiKhoan === LoaiKhoan.DICH_VU && line.thieuChiSo) {
        return false;
      }
      return line.loaiKhoan === LoaiKhoan.DICH_VU || line.loaiKhoan === LoaiKhoan.DIEU_CHINH;
    }
    return (
      line.loaiKhoan !== LoaiKhoan.KHAU_TRU_COC &&
      line.loaiKhoan !== LoaiKhoan.CONG_NO_CU
    );
  }

  function addAdjustmentRow(presetNoiDung = '', presetReason = '', presetAmount = '') {
    setNewAdjustments((prev) => [
      ...prev,
      {
        tempId: nextTempId,
        noiDung: presetNoiDung,
        amountText: presetAmount,
        lyDoDieuChinh: presetReason,
      },
    ]);
    setNextTempId((id) => id + 1);
  }

  function updateLineField(
    maChiTiet: number,
    patch: Partial<Pick<LineDraftState, 'amountText' | 'reasonText' | 'deleted' | 'noiDung'>>,
  ) {
    setLines((prev) =>
      prev.map((l) => (l.maChiTiet === maChiTiet ? { ...l, ...patch } : l)),
    );
  }

  function updateNewAdj(
    tempId: number,
    patch: Partial<Pick<NewAdjustmentRow, 'noiDung' | 'amountText' | 'lyDoDieuChinh'>>,
  ) {
    setNewAdjustments((prev) =>
      prev.map((row) => (row.tempId === tempId ? { ...row, ...patch } : row)),
    );
  }

  const rawPreviewTotal =
    lines.reduce((sum, l) => {
      if (l.deleted) return sum;
      if (!isLineEditable(l)) return sum + l.soTienMacDinh;
      const parsed =
        l.loaiKhoan === LoaiKhoan.DIEU_CHINH || l.loaiKhoan === LoaiKhoan.KHAU_TRU_COC
          ? parseSignedInt(l.amountText)
          : parseNonNegativeInt(l.amountText);
      return sum + (parsed ?? 0);
    }, 0) +
    newAdjustments.reduce((sum, row) => {
      const parsed = parseSignedInt(row.amountText);
      return sum + (parsed ?? 0);
    }, 0);
  const previewTotal = rawPreviewTotal === 0 ? 0 : rawPreviewTotal;

  async function handleSave() {
    if (savingRef.current) return;
    setError('');

    const addItems: { noiDung: string; soTien: number; lyDoDieuChinh: string }[] = [];
    for (const row of newAdjustments) {
      const noiDung = row.noiDung.trim();
      const lyDo = row.lyDoDieuChinh.trim();
      const amount = parseSignedInt(row.amountText);
      if (!noiDung) {
        setError('Vui lòng nhập nội dung cho mọi dòng điều chỉnh mới.');
        return;
      }
      if (amount === null || amount === 0) {
        setError(`Số tiền của dòng "${noiDung}" phải là số nguyên đồng khác 0.`);
        return;
      }
      if (!lyDo) {
        setError(`Dòng điều chỉnh "${noiDung}" bắt buộc phải có lý do.`);
        return;
      }
      addItems.push({ noiDung, soTien: amount, lyDoDieuChinh: lyDo });
    }

    const deletedIds = lines
      .filter((l) => l.deleted && l.loaiKhoan === LoaiKhoan.DIEU_CHINH)
      .map((l) => l.maChiTiet);

    const normalizedNote = ghiChu.trim().length > 0 ? ghiChu.trim() : null;

    if (isDraft) {
      const dichVuCapNhat: { maChiTiet: number; soTien: number; lyDoDieuChinh?: string | null }[] = [];
      const dieuChinhCapNhat: {
        maChiTiet: number;
        noiDung?: string;
        soTien?: number;
        lyDoDieuChinh?: string;
      }[] = [];

      for (const l of lines) {
        if (l.deleted) continue;
        if (
          l.loaiKhoan === LoaiKhoan.DICH_VU ||
          (isLiquidation && l.loaiKhoan === LoaiKhoan.TIEN_PHONG)
        ) {
          const val = parseNonNegativeInt(l.amountText);
          if (val === null) {
            setError(`Số tiền của "${l.noiDung}" phải là số nguyên không âm.`);
            return;
          }
          const reason = l.reasonText.trim() || null;
          if (val !== l.soTienMacDinh || reason !== (invoice.chiTietPhieu.find((c) => c.maChiTiet === l.maChiTiet)?.lyDoDieuChinh ?? null)) {
            dichVuCapNhat.push({
              maChiTiet: l.maChiTiet,
              soTien: val,
              lyDoDieuChinh: reason,
            });
          }
        } else if (l.loaiKhoan === LoaiKhoan.DIEU_CHINH) {
          const val = parseSignedInt(l.amountText);
          if (val === null || val === 0) {
            setError(`Số tiền điều chỉnh của "${l.noiDung}" phải là số nguyên khác 0.`);
            return;
          }
          const noiDung = l.noiDung.trim();
          const lyDo = l.reasonText.trim();
          if (!noiDung || !lyDo) {
            setError('Dòng điều chỉnh phải có đủ nội dung và lý do.');
            return;
          }
          dieuChinhCapNhat.push({
            maChiTiet: l.maChiTiet,
            noiDung,
            soTien: val,
            lyDoDieuChinh: lyDo,
          });
        }
      }

      savingRef.current = true;
      setSaving(true);
      try {
        const updated = await updateDraftPhieu(request, invoice.maPhieu, {
          ghiChu: normalizedNote,
          dichVuCapNhat: dichVuCapNhat.length > 0 ? dichVuCapNhat : undefined,
          dieuChinhCapNhat: dieuChinhCapNhat.length > 0 ? dieuChinhCapNhat : undefined,
          dieuChinhThem: addItems.length > 0 ? addItems : undefined,
          dieuChinhXoa: deletedIds.length > 0 ? deletedIds : undefined,
        });
        onSaved(updated);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
      return;
    }

    // Chế độ sửa phiếu ĐÃ PHÁT HÀNH (chưa có thanh toán DA_XAC_NHAN)
    const capNhatDong: { maChiTiet: number; soTien: number; lyDoDieuChinh?: string | null }[] = [];
    for (const l of lines) {
      if (l.deleted || !isLineEditable(l)) continue;
      const orig = invoice.chiTietPhieu.find((c) => c.maChiTiet === l.maChiTiet);
      const parsed =
        l.loaiKhoan === LoaiKhoan.DIEU_CHINH
          ? parseSignedInt(l.amountText)
          : parseNonNegativeInt(l.amountText);
      if (parsed === null || (l.loaiKhoan === LoaiKhoan.DIEU_CHINH && parsed === 0)) {
        setError(`Số tiền của "${l.noiDung}" không hợp lệ.`);
        return;
      }
      const nextReason = l.reasonText.trim() || null;
      if (l.loaiKhoan === LoaiKhoan.DIEU_CHINH && !nextReason) {
        setError(`Dòng điều chỉnh "${l.noiDung}" bắt buộc phải có lý do.`);
        return;
      }
      if (parsed !== l.soTienMacDinh && !nextReason) {
        setError(`Vui lòng nhập lý do khi thay đổi số tiền của "${l.noiDung}".`);
        return;
      }
      if (parsed !== l.soTienMacDinh || nextReason !== (orig?.lyDoDieuChinh ?? null)) {
        capNhatDong.push({
          maChiTiet: l.maChiTiet,
          soTien: parsed,
          lyDoDieuChinh: nextReason,
        });
      }
    }

    const fallbackReasons = Array.from(
      new Set([
        ...addItems.map((item) => item.lyDoDieuChinh),
        ...capNhatDong
          .map((item) => item.lyDoDieuChinh?.trim() ?? '')
          .filter((r) => r.length > 0),
      ]),
    );
    const effectiveOverallReason =
      overallReason.trim() ||
      fallbackReasons.join('; ').slice(0, BILLING_CONFIG.LY_DO_MAX_LENGTH);

    if (!effectiveOverallReason) {
      setError('Chỉnh sửa phiếu đã phát hành bắt buộc phải nhập lý do.');
      return;
    }

    if (
      capNhatDong.length === 0 &&
      addItems.length === 0 &&
      deletedIds.length === 0 &&
      normalizedNote === (invoice.ghiChu ?? null)
    ) {
      setError('Bạn chưa thay đổi khoản tiền hoặc ghi chú nào.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const updated = await adjustIssuedPhieu(request, invoice.maPhieu, {
        lyDo: effectiveOverallReason,
        ghiChu: normalizedNote,
        capNhatDong: capNhatDong.length > 0 ? capNhatDong : undefined,
        dieuChinhThem: addItems.length > 0 ? addItems : undefined,
        dieuChinhXoa: deletedIds.length > 0 ? deletedIds : undefined,
      });
      onSaved(updated);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const hasAutoReason =
    newAdjustments.some((row) => row.lyDoDieuChinh.trim().length > 0) ||
    lines.some((l) => {
      if (l.deleted || !isLineEditable(l)) return false;
      const orig = invoice.chiTietPhieu.find((c) => c.maChiTiet === l.maChiTiet);
      const parsed =
        l.loaiKhoan === LoaiKhoan.DIEU_CHINH
          ? parseSignedInt(l.amountText)
          : parseNonNegativeInt(l.amountText);
      const changed =
        parsed !== l.soTienMacDinh ||
        (l.reasonText.trim() || null) !== (orig?.lyDoDieuChinh ?? null);
      return changed && l.reasonText.trim().length > 0;
    });

  return (
    <DialogModal
      maxWidth={500}
      dialogStyle={styles.dialogGap}
      onRequestClose={() => {
        if (!saving) onClose();
      }}
    >
      <Text accessibilityRole="header" style={styles.title}>
        {isDraft ? 'Điều chỉnh phiếu nháp' : 'Chỉnh sửa phiếu đã phát hành'}
      </Text>
              <Body>
                {formatTenPhongDisplay(invoice.tenPhong)} · {formatKyThangVi(invoice.kyThang)}
              </Body>

            {!isDraft ? (
              <InfoBanner
                tone="warning"
                message="Thao tác này sẽ ghi vào nhật ký thay đổi và đánh dấu “Đã điều chỉnh” gửi tới Khách thuê."
              />
            ) : null}

            <View style={styles.scrollContent}>
              <TextField
                label="Ghi chú phiếu"
                value={ghiChu}
                onChangeText={setGhiChu}
                placeholder="Ghi chú hiển thị trên phiếu (không bắt buộc)"
                autoCapitalize="sentences"
                editable={!saving}
                maxLength={255}
              />

              <Text style={styles.sectionLabel}>Các khoản trong phiếu</Text>
              {lines.map((line) => {
                if (line.deleted) return null;
                const editable = isLineEditable(line);
                const isAdj = line.loaiKhoan === LoaiKhoan.DIEU_CHINH;
                const origLine = invoice.chiTietPhieu.find((c) => c.maChiTiet === line.maChiTiet);
                const parsedLineAmount = isAdj
                  ? parseSignedInt(line.amountText)
                  : parseNonNegativeInt(line.amountText);
                const showLineReason =
                  isAdj ||
                  parsedLineAmount !== line.soTienMacDinh ||
                  Boolean(origLine?.lyDoDieuChinh?.trim()) ||
                  line.reasonText.trim().length > 0;
                const lineDefaultLabel = line.thieuChiSo
                  ? 'Chưa có chỉ số kỳ này (tạm tính 0 đ)'
                  : line.loaiKhoan === LoaiKhoan.DIEU_CHINH ||
                      line.loaiKhoan === LoaiKhoan.KHAU_TRU_COC ||
                      line.loaiKhoan === LoaiKhoan.CONG_NO_CU ||
                      (line.soLuong === 1 && line.donGia === line.soTienMacDinh)
                    ? `Mặc định: ${formatVnd(line.soTienMacDinh)}`
                    : `Mặc định: ${line.soLuong} × ${formatVnd(line.donGia)} = ${formatVnd(line.soTienMacDinh)}`;
                return (
                  <Card key={line.maChiTiet}>
                    <View style={styles.lineTop}>
                      <Text style={styles.lineTitle}>{line.noiDung}</Text>
                      {isAdj ? (
                        <Pressable
                          accessibilityRole="button"
                          hitSlop={8}
                          disabled={saving}
                          onPress={() => updateLineField(line.maChiTiet, { deleted: true })}
                        >
                          <Text style={styles.deleteLink}>Xóa</Text>
                        </Pressable>
                      ) : null}
                    </View>
                    {editable ? (
                      <>
                        <Text style={styles.lineHint}>{lineDefaultLabel}</Text>
                        <TextField
                          label={isAdj ? 'Số tiền điều chỉnh (+ hoặc - đồng)' : 'Số tiền mới (đồng)'}
                          money={isAdj ? 'signed' : true}
                          editable={!saving}
                          value={line.amountText}
                          onChangeText={(text) => updateLineField(line.maChiTiet, { amountText: text })}
                        />
                        {showLineReason ? (
                          <TextField
                            label={
                              isAdj
                                ? 'Lý do điều chỉnh (bắt buộc)'
                                : isDraft
                                  ? 'Lý do thay đổi (tùy chọn)'
                                  : 'Lý do thay đổi (bắt buộc)'
                            }
                            editable={!saving}
                            value={line.reasonText}
                            onChangeText={(text) => updateLineField(line.maChiTiet, { reasonText: text })}
                            placeholder="Ví dụ: Miễn phí tháng đầu"
                            autoCapitalize="sentences"
                            maxLength={255}
                          />
                        ) : null}
                      </>
                    ) : (
                      <Text style={styles.lockedText}>
                        {line.loaiKhoan === LoaiKhoan.KHAU_TRU_COC
                          ? `Giữ nguyên theo tiền cọc (${formatVnd(line.soTienMacDinh)}) — muốn giữ lại một phần cọc, hãy thêm dòng Điều chỉnh dương bên dưới.`
                          : line.loaiKhoan === LoaiKhoan.CONG_NO_CU
                            ? `Tự động tổng hợp từ các phiếu cũ chưa thanh toán đủ (${formatVnd(line.soTienMacDinh)}).`
                            : line.thieuChiSo
                              ? 'Chưa chốt chỉ số tháng này — hãy chốt chỉ số ngoài màn Thu phí trước.'
                              : `Giữ nguyên: ${formatVnd(line.soTienMacDinh)}`}
                      </Text>
                    )}
                  </Card>
                );
              })}

              <View style={styles.addRow}>
                <Text style={styles.sectionLabel}>Thêm dòng điều chỉnh (+ / -)</Text>
                <View style={styles.presetWrap}>
                  {isLiquidation ? (
                    <>
                      {depositForfeitAmount > 0 ? (
                        <Pressable
                          accessibilityRole="button"
                          disabled={saving}
                          onPress={() =>
                            addAdjustmentRow(
                              'Phạt mất cọc hợp đồng',
                              'Khách vi phạm thỏa thuận hợp đồng, không hoàn trả tiền cọc',
                              String(depositForfeitAmount),
                            )
                          }
                          style={styles.presetChip}
                        >
                          <Text style={styles.presetChipText}>
                            {`+ Phạt mất cọc (${formatVnd(depositForfeitAmount)})`}
                          </Text>
                        </Pressable>
                      ) : null}
                      <Pressable
                        accessibilityRole="button"
                        disabled={saving}
                        onPress={() =>
                          addAdjustmentRow('Khấu trừ hư hỏng tài sản', 'Khấu trừ theo biên bản bàn giao trả phòng')
                        }
                        style={styles.presetChip}
                      >
                        <Text style={styles.presetChipText}>+ Khấu trừ hư hỏng</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        disabled={saving}
                        onPress={() =>
                          addAdjustmentRow('Giữ lại một phần tiền cọc', 'Giữ lại một phần cọc theo thỏa thuận')
                        }
                        style={styles.presetChip}
                      >
                        <Text style={styles.presetChipText}>+ Giữ lại một phần cọc</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        disabled={saving}
                        onPress={() =>
                          addAdjustmentRow('Hoàn tiền ngày chưa ở', 'Hoàn tiền theo thỏa thuận trả phòng')
                        }
                        style={styles.presetChip}
                      >
                        <Text style={styles.presetChipText}>+ Hoàn tiền ngày không ở</Text>
                      </Pressable>
                    </>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      disabled={saving}
                      onPress={() =>
                        addAdjustmentRow(BILLING_CONFIG.EXISTING_DEBT_LABEL, 'Chốt công nợ cũ từ sổ tay')
                      }
                      style={styles.presetChip}
                    >
                      <Text style={styles.presetChipText}>+ Công nợ tồn trước khi dùng app</Text>
                    </Pressable>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    disabled={saving}
                    onPress={() => addAdjustmentRow()}
                    style={styles.presetChip}
                  >
                    <Text style={styles.presetChipText}>+ Dòng điều chỉnh mới</Text>
                  </Pressable>
                </View>
              </View>

              {newAdjustments.map((row, idx) => (
                <Card key={row.tempId}>
                  <View style={styles.lineTop}>
                    <Text style={styles.lineTitle}>Khoản điều chỉnh mới {idx + 1}</Text>
                    <Pressable
                      accessibilityRole="button"
                      hitSlop={8}
                      disabled={saving}
                      onPress={() =>
                        setNewAdjustments((prev) => prev.filter((item) => item.tempId !== row.tempId))
                      }
                    >
                      <Text style={styles.deleteLink}>Bỏ</Text>
                    </Pressable>
                  </View>
                  <TextField
                    label="Nội dung khoản"
                    editable={!saving}
                    value={row.noiDung}
                    onChangeText={(text) => updateNewAdj(row.tempId, { noiDung: text })}
                    placeholder="Ví dụ: Bù trừ tiền điện kỳ trước"
                    autoCapitalize="sentences"
                    maxLength={255}
                  />
                  <TextField
                    label="Số tiền (đồng, nhập dấu - nếu giảm)"
                    money="signed"
                    editable={!saving}
                    value={row.amountText}
                    onChangeText={(text) => updateNewAdj(row.tempId, { amountText: text })}
                    placeholder="Ví dụ: 200.000 hoặc -50.000"
                  />
                  <TextField
                    label="Lý do điều chỉnh (bắt buộc)"
                    editable={!saving}
                    value={row.lyDoDieuChinh}
                    onChangeText={(text) => updateNewAdj(row.tempId, { lyDoDieuChinh: text })}
                    placeholder="Nhập lý do rõ ràng"
                    autoCapitalize="sentences"
                    maxLength={255}
                  />
                </Card>
              ))}

              <View style={styles.totalBar}>
                <Text style={styles.totalLabel}>Tổng dự kiến sau lưu:</Text>
                <Text style={styles.totalValue}>{formatVnd(previewTotal)}</Text>
              </View>
            </View>

            {!isDraft ? (
              <TextField
                label={
                  hasAutoReason
                    ? 'Lý do chỉnh sửa phiếu (tự lấy từ khoản điều chỉnh nếu để trống)'
                    : 'Lý do chỉnh sửa phiếu (bắt buộc)'
                }
                value={overallReason}
                onChangeText={setOverallReason}
                placeholder="Ví dụ: Điều chỉnh nhầm chỉ số điện"
                autoCapitalize="sentences"
                editable={!saving}
                maxLength={255}
              />
            ) : null}

            <FormError message={error} />

            <View style={styles.actions}>
              <Button title={saving ? 'Đang lưu…' : 'Lưu thay đổi'} disabled={saving} onPress={handleSave} />
              <Button title="Đóng" secondary disabled={saving} onPress={onClose} />
            </View>
    </DialogModal>
  );
}

export function InvoiceAdjustModal({
  visible,
  invoice,
  initialPreset = null,
  onClose,
  onSaved,
}: {
  visible: boolean;
  invoice: PhieuDetailDto | null;
  initialPreset?: 'FORFEIT_DEPOSIT' | null;
  onClose: () => void;
  onSaved: (updated: PhieuDetailDto) => void;
}) {
  if (!visible || !invoice) return null;
  return (
    <InvoiceAdjustContent
      key={`${invoice.maPhieu}-${invoice.trangThai}-${invoice.chiTietPhieu.length}-${initialPreset ?? 'none'}`}
      invoice={invoice}
      initialPreset={initialPreset}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  dialogGap: { gap: space.small },
  title: { fontSize: 22, fontWeight: '700', color: color.text },
  scrollContent: { gap: space.small, paddingVertical: 4 },
  sectionLabel: { fontSize: 15, fontWeight: '700', color: color.text, marginTop: 4 },
  lineTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  lineTitle: { fontSize: 15, fontWeight: '700', color: color.text, flex: 1 },
  lineHint: { fontSize: 13, color: color.muted },
  lockedText: { fontSize: 14, color: color.muted, fontWeight: '600' },
  deleteLink: { fontSize: 14, color: color.error, fontWeight: '700', paddingVertical: 4, paddingHorizontal: 6 },
  addRow: { gap: 8, marginTop: 6 },
  presetWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetChip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: color.primaryBorder,
    backgroundColor: color.primarySoft,
  },
  presetChipText: { fontSize: 13, fontWeight: '600', color: color.primary },
  totalBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: space.medium,
    borderRadius: 10,
    backgroundColor: color.surfaceMuted,
    marginTop: 4,
  },
  totalLabel: { fontSize: 15, fontWeight: '700', color: color.text },
  totalValue: { fontSize: 17, fontWeight: '700', color: color.primary },
  actions: { gap: space.small },
});
