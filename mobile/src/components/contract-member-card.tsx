import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, TextField, theme } from '@/components/auth-ui';
import { DateInput } from '@/components/date-input';
import { Card, Chip, InfoBanner, KeyValueRow } from '@/components/property-ui';
import { parseDateViToIso } from '@/lib/contract-api';

export interface ContractMemberDraft {
  hoTen: string;
  soDienThoai: string;
  ngaySinhVi: string;
  soGiayTo: string;
  queQuan: string;
  laNguoiDungTen: boolean;
  showExtended: boolean;
}

export interface NormalizedContractMember {
  hoTen: string;
  soDienThoai: string | null;
  ngaySinh: string | null;
  soGiayTo: string | null;
  queQuan: string | null;
  laNguoiDungTen: boolean;
}

/** Chuẩn hóa và kiểm tra dữ liệu thành viên hợp đồng trước khi gửi API. */
export function normalizeContractMemberDraft(
  draft: ContractMemberDraft,
  { emptyNameError }: { emptyNameError: string },
): { ok: true; value: NormalizedContractMember } | { ok: false; error: string } {
  const hoTen = draft.hoTen.trim();
  if (!hoTen) {
    return { ok: false, error: emptyNameError };
  }
  let ngaySinh: string | null = null;
  if (draft.ngaySinhVi.trim()) {
    ngaySinh = parseDateViToIso(draft.ngaySinhVi);
    if (!ngaySinh) {
      return {
        ok: false,
        error: `Ngày sinh của thành viên "${hoTen}" không hợp lệ (DD/MM/YYYY).`,
      };
    }
  }
  return {
    ok: true,
    value: {
      hoTen,
      soDienThoai: draft.soDienThoai.trim() || null,
      ngaySinh,
      soGiayTo: draft.soGiayTo.trim() || null,
      queQuan: draft.queQuan.trim() || null,
      laNguoiDungTen: draft.laNguoiDungTen,
    },
  };
}

export function ContractMemberCard({
  title,
  member,
  todayIso,
  busy,
  hasLinkedAccount = false,
  markingLeave = false,
  namePlaceholder,
  phoneLabel,
  phonePlaceholder,
  toggleClosedLabel,
  leaveChip,
  removeTitle,
  onSelectSigner,
  onChange,
  onRemove,
}: {
  title: string;
  member: ContractMemberDraft;
  todayIso: string;
  busy: boolean;
  hasLinkedAccount?: boolean;
  markingLeave?: boolean;
  namePlaceholder?: string;
  phoneLabel: string;
  phonePlaceholder?: string;
  toggleClosedLabel: string;
  leaveChip?: { label: string; selected: boolean; onPress: () => void };
  removeTitle?: string;
  onSelectSigner: () => void;
  onChange: (patch: Partial<ContractMemberDraft>) => void;
  onRemove?: () => void;
}) {
  return (
    <Card>
      <View style={styles.memberHeader}>
        <Text style={styles.memberTitle}>{title}</Text>
        <View style={styles.memberActionsRow}>
          {!markingLeave ? (
            <Chip
              label={member.laNguoiDungTen ? 'Người đứng tên' : 'Chọn đứng tên'}
              selected={member.laNguoiDungTen}
              disabled={busy}
              onPress={onSelectSigner}
            />
          ) : null}
          {leaveChip ? (
            <Chip
              label={leaveChip.label}
              selected={leaveChip.selected}
              disabled={busy}
              onPress={leaveChip.onPress}
            />
          ) : null}
        </View>
      </View>

      {markingLeave ? (
        <InfoBanner
          tone="warning"
          message="Khi lưu, hệ thống sẽ ghi ngày rời hôm nay, ngừng quyền xem & thông báo của thành viên này (Chủ trọ vẫn xem lại được)."
        />
      ) : (
        <>
          <TextField
            label="Họ và tên *"
            autoCapitalize="words"
            placeholder={namePlaceholder}
            value={member.hoTen}
            onChangeText={(hoTen) => onChange({ hoTen })}
            editable={!busy}
          />
          {hasLinkedAccount ? (
            <KeyValueRow label="Số điện thoại (đã liên kết)" value={member.soDienThoai} />
          ) : (
            <TextField
              label={phoneLabel}
              keyboardType="phone-pad"
              placeholder={phonePlaceholder}
              value={member.soDienThoai}
              onChangeText={(soDienThoai) => onChange({ soDienThoai })}
              editable={!busy}
            />
          )}
          <Pressable
            accessibilityRole="button"
            hitSlop={4}
            onPress={() => onChange({ showExtended: !member.showExtended })}
            style={styles.toggleLink}
          >
            <Text style={styles.toggleLinkText}>
              {member.showExtended ? 'Ẩn ngày sinh / CCCD / quê quán' : toggleClosedLabel}
            </Text>
          </Pressable>
          {member.showExtended ? (
            <View style={styles.extendedBox}>
              <DateInput
                label="Ngày sinh (DD/MM/YYYY)"
                value={member.ngaySinhVi}
                onChangeText={(ngaySinhVi) => onChange({ ngaySinhVi })}
                editable={!busy}
                clearable
                maxDate={todayIso}
              />
              <TextField
                label="Số CCCD / Hộ chiếu"
                maxLength={20}
                value={member.soGiayTo}
                onChangeText={(soGiayTo) => onChange({ soGiayTo })}
                editable={!busy}
              />
              <TextField
                label="Quê quán"
                autoCapitalize="sentences"
                maxLength={255}
                value={member.queQuan}
                onChangeText={(queQuan) => onChange({ queQuan })}
                editable={!busy}
              />
            </View>
          ) : null}
          {removeTitle && onRemove ? (
            <Button title={removeTitle} secondary disabled={busy} onPress={onRemove} />
          ) : null}
        </>
      )}
    </Card>
  );
}

const { color, space } = theme;
const styles = StyleSheet.create({
  memberHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space.small,
  },
  memberTitle: { fontSize: 17, fontWeight: '700', color: color.text },
  memberActionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.small },
  toggleLink: { minHeight: 44, justifyContent: 'center' },
  toggleLinkText: { fontSize: 14, fontWeight: '600', color: color.primary },
  extendedBox: { gap: space.small, paddingTop: 4 },
});
