import { TrangThaiDoiChieu } from '@lvtn/shared';
import { ScrollView, Text, View } from 'react-native';

import { Card, Chip, EmptyBox, SectionHeader, StatusBadge } from '@/components/property-ui';
import {
  formatKyThangVi,
  formatVnd,
  getDoiChieuStatusMeta,
  type BankTransactionDto,
  type BankTxListResponse,
  type PendingTransferReportDto,
} from '@/lib/billing-api';
import { formatDateTimeVi } from '@/lib/contract-api';
import { formatTenPhongDisplay } from '@/lib/property-api';

import { thuPhiViewStyles as styles } from './styles';

export function DoiSoatTabView({
  pendingReports,
  bankTxData,
  doiChieuFilter,
  houseCount,
  onSelectFilter,
  onReviewReport,
  onReconcileTx,
}: {
  pendingReports: PendingTransferReportDto[];
  bankTxData: BankTxListResponse | null;
  doiChieuFilter: TrangThaiDoiChieu;
  houseCount: number;
  onSelectFilter: (next: TrangThaiDoiChieu) => void;
  onReviewReport: (rep: PendingTransferReportDto) => void;
  onReconcileTx: (tx: BankTransactionDto) => void;
}) {
  return (
    <View style={styles.sectionStack}>
      <SectionHeader title={`Báo chuyển khoản chờ duyệt (${pendingReports.length})`} />

      {pendingReports.length === 0 ? (
        <EmptyBox
          title="Không có báo chuyển khoản chờ duyệt"
          description="Khi Khách thuê gửi ảnh chứng từ báo đã chuyển khoản, yêu cầu sẽ hiển thị tại đây."
        />
      ) : (
        pendingReports.map((rep) => (
          <Card key={rep.maThanhToan} onPress={() => onReviewReport(rep)}>
            <View style={styles.rowBetween}>
              <View style={styles.flexOne}>
                <Text style={styles.cardTitle}>
                  {formatTenPhongDisplay(rep.tenPhong)} · {rep.maThamChieu} ({formatKyThangVi(rep.kyThang)})
                </Text>
                <Text style={styles.cardSub}>
                  {rep.tenNguoiTra ?? 'Khách thuê'} báo {formatVnd(rep.soTien)} ·{' '}
                  {formatDateTimeVi(rep.thoiDiemTao)}
                </Text>
              </View>
              <StatusBadge
                meta={{
                  label: 'Chờ duyệt',
                  bg: '#FFFBEB',
                  border: '#FDE68A',
                  text: '#B45309',
                }}
              />
            </View>
          </Card>
        ))
      )}

      <SectionHeader
        title="Giao dịch ngân hàng (tài khoản Chủ trọ)"
        subtitle="Dùng chung cho mọi nhà trọ bạn quản lý"
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterScrollRow}
      >
        <Chip
          label={`Cần đối chiếu (${bankTxData?.demTrangThai.CAN_DOI_CHIEU ?? 0})`}
          selected={doiChieuFilter === TrangThaiDoiChieu.CAN_DOI_CHIEU}
          onPress={() => onSelectFilter(TrangThaiDoiChieu.CAN_DOI_CHIEU)}
        />
        <Chip
          label={`Đã thanh toán (${bankTxData?.demTrangThai.DA_KHOP ?? 0})`}
          selected={doiChieuFilter === TrangThaiDoiChieu.DA_KHOP}
          onPress={() => onSelectFilter(TrangThaiDoiChieu.DA_KHOP)}
        />
        <Chip
          label={`Không ghi nhận (${bankTxData?.demTrangThai.KHONG_GHI_NHAN ?? 0})`}
          selected={doiChieuFilter === TrangThaiDoiChieu.KHONG_GHI_NHAN}
          onPress={() => onSelectFilter(TrangThaiDoiChieu.KHONG_GHI_NHAN)}
        />
      </ScrollView>

      {!bankTxData || bankTxData.danhSach.length === 0 ? (
        <EmptyBox
          title="Chưa có giao dịch trong nhóm này"
          description="Các giao dịch tiền vào từ Webhook SePay sẽ được phân loại tự động tại đây."
        />
      ) : (
        bankTxData.danhSach.map((gd) => (
          <Card
            key={gd.maGiaoDich}
            onPress={
              gd.trangThaiDoiChieu === TrangThaiDoiChieu.CAN_DOI_CHIEU
                ? () => onReconcileTx(gd)
                : undefined
            }
          >
            <View style={styles.rowBetween}>
              <View style={styles.flexOne}>
                <Text style={styles.cardTitle}>{formatVnd(gd.soTien)}</Text>
                <Text style={styles.cardSub}>
                  {formatDateTimeVi(gd.thoiDiemGiaoDich)} · Mã {gd.maGiaoDichNganHang}
                </Text>
              </View>
              <StatusBadge meta={getDoiChieuStatusMeta(gd.trangThaiDoiChieu)} />
            </View>

            <Text style={styles.txMemo}>Nội dung: {gd.noiDungChuyenKhoan}</Text>
            {gd.lyDo ? <Text style={styles.warningHint}>{gd.lyDo}</Text> : null}
            {gd.thanhToanLienKet ? (
              <Text style={styles.infoHint}>
                Khớp vào {formatTenPhongDisplay(gd.thanhToanLienKet.tenPhong)} ({gd.thanhToanLienKet.maThamChieu}
                {houseCount >= 2 ? ` · ${gd.thanhToanLienKet.tenNhaTro}` : ''})
              </Text>
            ) : null}
            {gd.trangThaiDoiChieu === TrangThaiDoiChieu.CAN_DOI_CHIEU ? (
              <Text style={styles.primaryAction}>Nhấn để đối chiếu thủ công ›</Text>
            ) : null}
          </Card>
        ))
      )}
    </View>
  );
}
