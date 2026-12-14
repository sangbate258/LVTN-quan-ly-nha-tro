import { HOP_DONG_CONFIG, LoaiYeuCauThanhVien, findDuplicateContractMember } from '@lvtn/shared';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  Body,
  Button,
  DialogModal,
  FormError,
  TextField,
  theme,
} from '@/components/auth-ui';
import { DateInput } from '@/components/date-input';
import { InfoBanner } from '@/components/property-ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  createYeuCauThanhVien,
  formatDateVi,
  parseDateViToIso,
  todayIsoLocal,
  type ThanhVienHopDongDto,
  type YeuCauThanhVienDto,
} from '@/lib/contract-api';

export function TenantMemberRequestModal({
  visible,
  maHopDong,
  mode,
  targetMember,
  existingMembers = [],
  onClose,
  onSubmitted,
}: {
  visible: boolean;
  maHopDong: number;
  mode: 'THEM' | 'SUA';
  targetMember: ThanhVienHopDongDto | null;
  existingMembers?: ThanhVienHopDongDto[];
  onClose: () => void;
  onSubmitted: (yeuCau: YeuCauThanhVienDto) => void;
}) {
  if (!visible) return null;
  if (mode === 'SUA' && !targetMember) return null;
  return (
    <TenantMemberRequestContent
      maHopDong={maHopDong}
      mode={mode}
      targetMember={targetMember}
      existingMembers={existingMembers}
      onClose={onClose}
      onSubmitted={onSubmitted}
    />
  );
}

function TenantMemberRequestContent({
  maHopDong,
  mode,
  targetMember,
  existingMembers,
  onClose,
  onSubmitted,
}: {
  maHopDong: number;
  mode: 'THEM' | 'SUA';
  targetMember: ThanhVienHopDongDto | null;
  existingMembers: ThanhVienHopDongDto[];
  onClose: () => void;
  onSubmitted: (yeuCau: YeuCauThanhVienDto) => void;
}) {
  const { request } = useAuth();
  const isEdit = mode === 'SUA' && targetMember !== null;
  const hasLinkedAccount = Boolean(isEdit && targetMember.maTaiKhoan !== null);
  const todayIso = todayIsoLocal();

  const [hoTen, setHoTen] = useState(isEdit ? targetMember.hoTen : '');
  const [soDienThoai, setSoDienThoai] = useState(isEdit ? (targetMember.soDienThoai ?? '') : '');
  const [ngaySinhVi, setNgaySinhVi] = useState(
    isEdit && targetMember.ngaySinh ? formatDateVi(targetMember.ngaySinh) : '',
  );
  const [soGiayTo, setSoGiayTo] = useState(isEdit ? (targetMember.soGiayTo ?? '') : '');
  const [queQuan, setQueQuan] = useState(isEdit ? (targetMember.queQuan ?? '') : '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const savingRef = useRef(false);

  async function handleSubmit() {
    if (savingRef.current || saving) return;
    setError('');

    const trimmedName = hoTen.trim();
    if (!trimmedName) {
      setError('Vui lòng nhập họ tên thành viên.');
      return;
    }

    let ngaySinh: string | null = null;
    if (ngaySinhVi.trim()) {
      ngaySinh = parseDateViToIso(ngaySinhVi);
      if (!ngaySinh) {
        setError('Ngày sinh phải có định dạng DD/MM/YYYY hợp lệ.');
        return;
      }
      if (ngaySinh > todayIso) {
        setError('Ngày sinh thành viên không được ở tương lai.');
        return;
      }
    }

    const effectivePhone = hasLinkedAccount
      ? (targetMember?.soDienThoai ?? null)
      : (soDienThoai.trim() || null);
    const otherActiveMembers = existingMembers.filter(
      (tv) => tv.ngayRoi === null && (!isEdit || tv.maThanhVien !== targetMember.maThanhVien),
    );
    const duplicateMember = findDuplicateContractMember([
      ...otherActiveMembers.map((tv) => ({
        hoTen: tv.hoTen,
        soDienThoai: tv.soDienThoai,
        soGiayTo: tv.soGiayTo,
      })),
      {
        hoTen: trimmedName,
        soDienThoai: effectivePhone,
        soGiayTo: soGiayTo.trim() || (isEdit ? targetMember.soGiayTo : null),
      },
    ]);
    if (duplicateMember) {
      setError(duplicateMember.message);
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const res = await createYeuCauThanhVien(request, maHopDong, {
        loaiYeuCau: isEdit ? LoaiYeuCauThanhVien.SUA : LoaiYeuCauThanhVien.THEM,
        ...(isEdit ? { maThanhVienMucTieu: targetMember.maThanhVien } : {}),
        hoTen: trimmedName,
        soDienThoai: effectivePhone,
        ngaySinh,
        soGiayTo: soGiayTo.trim() || null,
        queQuan: queQuan.trim() || null,
      });
      onSubmitted(res.yeuCau);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <DialogModal
      maxWidth={460}
      onRequestClose={() => {
        if (!saving) onClose();
      }}
    >
      <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          {isEdit ? 'Đề xuất sửa thông tin thành viên' : 'Đề xuất thêm thành viên ở cùng'}
        </Text>
        <Body>
          {isEdit
            ? 'Yêu cầu chỉnh sửa sẽ được gửi tới Chủ trọ duyệt trước khi cập nhật vào hợp đồng.'
            : 'Yêu cầu thêm người ở cùng sẽ được Chủ trọ xem xét và duyệt vào hợp đồng.'}
        </Body>

        {isEdit && !targetMember.laBanThan && targetMember.maTaiKhoan === null ? (
          <InfoBanner message="Các thông tin tùy chọn không hiển thị sẽ được giữ nguyên nếu bạn để trống." />
        ) : null}

        <TextField
          label="Họ và tên *"
          value={hoTen}
          onChangeText={setHoTen}
          editable={!saving}
          maxLength={100}
          placeholder="Ví dụ: Nguyễn Văn B"
        />

        <TextField
          label="Số điện thoại (tùy chọn)"
          value={soDienThoai}
          onChangeText={setSoDienThoai}
          keyboardType="phone-pad"
          editable={!hasLinkedAccount && !saving}
          placeholder="0xxxxxxxxx"
        />
        {hasLinkedAccount ? (
          <Body>
            Thành viên này đã liên kết tài khoản nên không thể đổi số điện thoại tại đây.
          </Body>
        ) : null}

        <DateInput
          label="Ngày sinh (DD/MM/YYYY)"
          value={ngaySinhVi}
          onChangeText={setNgaySinhVi}
          editable={!saving}
          clearable
          maxDate={todayIso}
        />

        <TextField
          label="Số CCCD / Hộ chiếu (tùy chọn)"
          value={soGiayTo}
          onChangeText={setSoGiayTo}
          editable={!saving}
          maxLength={HOP_DONG_CONFIG.SO_GIAY_TO_MAX_LENGTH}
          placeholder="Nhập số giấy tờ nếu có"
        />

        <TextField
          label="Quê quán / Địa chỉ thường trú (tùy chọn)"
          value={queQuan}
          onChangeText={setQueQuan}
          editable={!saving}
          maxLength={HOP_DONG_CONFIG.QUE_QUAN_MAX_LENGTH}
          placeholder="Nhập quê quán nếu có"
        />

        <FormError message={error} />

        <View style={styles.actions}>
          <Button
            title={saving ? 'Đang gửi…' : isEdit ? 'Gửi đề xuất sửa' : 'Gửi yêu cầu thêm'}
            disabled={saving}
            onPress={() => void handleSubmit()}
          />
          <Button title="Hủy" variant="secondary" disabled={saving} onPress={onClose} />
        </View>
      </View>
    </DialogModal>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  content: {
    gap: space.medium,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: color.text,
  },
  actions: {
    gap: space.small,
  },
});
