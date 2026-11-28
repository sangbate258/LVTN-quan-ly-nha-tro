# Chương 1. **GIỚI THIỆU** 

## **1.1 ĐẶT VẤN ĐỀ, MỤC TIÊU LUẬN VĂN** 

Hoạt động cho thuê phòng trọ là một hình thức cung cấp chỗ ở phổ biến, trong đó nhiều nhà trọ quy mô nhỏ được chủ sở hữu trực tiếp quản lý và vận hành. Công việc quản lý không chỉ bao gồm theo dõi phòng trống và thông tin khách thuê mà còn liên quan đến quá trình lập hợp đồng, ghi nhận tiền đặt cọc, tính phí sinh hoạt, thu tiền, theo dõi công nợ và xử lý các vấn đề phát sinh trong thời gian thuê. Các nghiệp vụ này có quan hệ với nhau và cần được ghi nhận nhất quán để bảo đảm quá trình quản lý diễn ra thuận lợi.

Trong mô hình quản lý nhà trọ quy mô nhỏ được xem xét, chủ trọ thường sử dụng sổ ghi chép, bảng tính và các phương tiện liên lạc như điện thoại hoặc tin nhắn để lưu trữ thông tin và trao đổi với khách thuê. Việc sử dụng nhiều công cụ riêng lẻ giúp giải quyết những nhu cầu trước mắt nhưng cũng tạo ra khó khăn trong quá trình tổng hợp, cập nhật và đối chiếu dữ liệu. Thông tin phòng, hợp đồng, tiền đặt cọc và các khoản thanh toán có thể được lưu tại nhiều vị trí khác nhau, khiến chủ trọ phải thực hiện nhiều thao tác thủ công khi cần kiểm tra hoặc xử lý một nghiệp vụ có liên quan.

Một trong những vấn đề đáng chú ý là việc theo dõi quá trình thuê và quản lý các khoản tiền phát sinh. Khi tiếp nhận khách thuê mới, chủ trọ cần kiểm tra tình trạng phòng, ghi nhận tiền đặt cọc và lập hợp đồng trước khi bàn giao phòng. Trong thời gian thuê, chủ trọ phải ghi chỉ số điện nước, áp dụng đơn giá và phương pháp tính phù hợp, lập phiếu báo phí và theo dõi các khoản đã thanh toán. Đối với phòng có nhiều thành viên, người đứng tên là người đại diện của phòng theo hợp đồng; phiếu báo phí là của cả phòng, mọi thành viên có tài khoản đều nhận được và có thể thanh toán. Nếu các khoản này không được quản lý tập trung, việc xác định số tiền đã nhận, số tiền còn thiếu hoặc lịch sử từng lần thanh toán có thể gặp khó khăn và dẫn đến sai lệch khi đối chiếu.

Bên cạnh đó, những nghiệp vụ như xử lý sự cố, điều chỉnh hoặc gia hạn hợp đồng, trả phòng và thanh lý hợp đồng cũng đòi hỏi thông tin được lưu trữ đầy đủ. Khi khách thuê trả phòng, chủ trọ cần đối chiếu thời hạn hợp đồng, các khoản tiền thuê, chỉ số điện nước cuối kỳ, công nợ và tiền cọc để xác định số tiền hoàn cho khách hoặc khách phải trả thêm. Việc thông tin được lưu trữ phân tán có thể làm tăng thời gian tra cứu và gây khó khăn trong việc xác định căn cứ cho các khoản phải thu, hoàn trả hoặc khấu trừ. Về phía khách thuê, việc thiếu một kênh tra cứu trực tiếp cũng khiến họ phải liên hệ với chủ trọ khi muốn kiểm tra hợp đồng, phiếu báo phí hoặc lịch sử thanh toán.

Từ những vấn đề trên, đề tài “Xây dựng ứng dụng di động quản lý nhà trọ quy mô nhỏ” được lựa chọn nhằm xây dựng một giải pháp hỗ trợ quản lý tập trung các nghiệp vụ cho thuê phòng trọ. Ứng dụng hướng đến hai nhóm người sử dụng là Chủ trọ và Khách thuê, cho phép mỗi nhóm truy cập và thực hiện các thao tác phù hợp với quyền hạn của mình. Thông qua thiết bị di động, chủ trọ có thể quản lý hoạt động cho thuê, trong khi khách thuê có thể tra cứu thông tin liên quan đến hợp đồng và nghĩa vụ thanh toán mà không phải phụ thuộc hoàn toàn vào việc trao đổi thủ công.

Mục tiêu tổng quát của luận văn là phân tích, thiết kế, xây dựng và kiểm thử một ứng dụng di động hỗ trợ quản lý nhà trọ quy mô nhỏ, đáp ứng các nghiệp vụ từ khi thiết lập nhà trọ, tiếp nhận khách thuê, quản lý hợp đồng, tính phí và thanh toán đến khi kết thúc hợp đồng. Hệ thống được định hướng sử dụng chung cho nhiều chủ trọ độc lập, trong đó mỗi chủ trọ có thể quản lý một hoặc nhiều nhà trọ của mình và dữ liệu giữa các chủ trọ phải được phân tách theo quyền truy cập.

Để đạt được mục tiêu đó, luận văn hướng đến việc xây dựng các chức năng quản lý nhà trọ, phòng, dịch vụ và đơn giá; lập, theo dõi, điều chỉnh và thanh lý hợp đồng; quản lý thành viên và bàn giao phòng; ghi nhận chỉ số điện nước, tính phí và lập phiếu báo phí; hỗ trợ thanh toán bằng tiền mặt hoặc chuyển khoản VietQR, xác nhận giao dịch và quản lý công nợ; tiếp nhận, xử lý sự cố; tổng hợp thu chi, thống kê và gửi thông báo. Đồng thời, hệ thống cần bảo đảm việc phân quyền theo người sử dụng, bảo vệ dữ liệu cá nhân và tài chính, duy trì tính toàn vẹn của các giao dịch và cho phép kiểm tra, đánh giá việc đáp ứng các yêu cầu đã xác định.

## **1.2 NHỮNG THÁCH THỨC CẦN GIẢI QUYẾT** 

### **1.2.1 Tính chính xác và nhất quán của nghiệp vụ quản lý nhà trọ** 

> Một trong những thách thức quan trọng của đề tài là bảo đảm tính chính xác và nhất quán giữa các nghiệp vụ trong suốt quá trình cho thuê phòng trọ. Các đối tượng như phòng, hợp đồng, thành viên hợp đồng và phiếu báo phí có trạng thái, thời điểm hiệu lực và mối quan hệ phụ thuộc lẫn nhau. Chẳng hạn, một phòng đang có hợp đồng thuê chưa chấm dứt không thể tùy ý tiếp nhận một giao dịch thuê mới có thời gian xung đột. Hệ thống cần kiểm soát các điều kiện này để tránh ghi nhận những trạng thái không phù hợp với thực tế quản lý.
>
> Thách thức tiếp theo nằm ở việc tính toán và theo dõi các khoản phải thu. Tiền phòng tháng đầy đủ được xác định theo giá thuê tháng đã thỏa thuận, trong khi kỳ đầu hoặc kỳ cuối không trọn tháng được thống nhất tính theo số ngày tính phí thực tế với đơn giá ngày bằng giá thuê tháng chia cho 30. Điện và nước theo công tơ sử dụng chênh lệch chỉ số, còn nước và các dịch vụ khác có thể được tính theo những phương pháp khác nhau. Đơn giá, số suất tính phí và các khoản điều chỉnh còn có thể thay đổi trong thời gian thuê. Vì vậy, hệ thống phải áp dụng đúng căn cứ tính phí cho từng kỳ mà không làm thay đổi dữ liệu lịch sử của các kỳ đã phát hành.
>
> Ngoài ra, nhiều nghiệp vụ tài chính có bản chất khác nhau cần được phân biệt rõ. Một phiếu báo phí có thể được thanh toán nhiều lần; tiền cọc bảo đảm hợp đồng và tiền thuê phải trả hằng tháng cũng có bản chất khác nhau. Hệ thống phải phân biệt khoản phải thu và khoản tiền thực nhận, đồng thời duy trì lịch sử khi phát sinh điều chỉnh, hoàn cọc hoặc thanh lý hợp đồng. Đây là thách thức quan trọng vì sai lệch ở một nghiệp vụ có thể ảnh hưởng đến công nợ, thống kê thu chi và kết quả thanh lý hợp đồng.

### **1.2.2 Thiết kế giao diện và trải nghiệm người dùng trên thiết bị di động** 

> Ứng dụng được xây dựng để phục vụ hai nhóm người sử dụng có nhu cầu và quyền hạn khác nhau. Chủ trọ thường xuyên thực hiện các thao tác quản lý thông tin phòng, hợp đồng, chỉ số điện nước, phiếu báo phí và giao dịch thanh toán. Trong khi đó, khách thuê chủ yếu cần xem thông tin liên quan đến mình, theo dõi nghĩa vụ thanh toán và gửi các yêu cầu phát sinh trong thời gian thuê. Việc tổ chức một ứng dụng dùng chung nhưng cung cấp giao diện phù hợp cho từng nhóm người dùng là thách thức cần được xem xét ngay từ giai đoạn thiết kế.
>
> Đặc điểm của thiết bị di động là không gian hiển thị hạn chế, trong khi nhiều nghiệp vụ quản lý nhà trọ chứa lượng thông tin tương đối lớn. Chẳng hạn, phiếu báo phí có thể bao gồm tiền phòng, điện, nước, nhiều khoản dịch vụ, chi phí sửa chữa và khoản điều chỉnh. Giao diện cần sắp xếp các thông tin này theo thứ tự dễ hiểu, giúp người sử dụng nhận biết tổng số tiền phải trả, thời hạn thanh toán và các khoản cấu thành mà không bị nhầm lẫn giữa số tiền yêu cầu, tiền đã thanh toán và số tiền còn nợ.
>
> Bên cạnh việc hiển thị thông tin, trải nghiệm người dùng còn liên quan đến cách tổ chức thao tác và phản hồi trạng thái. Những tác vụ như nhập chỉ số điện nước, kiểm tra phiếu nháp, xem mã VietQR, gửi báo chuyển khoản hoặc phản ánh sự cố cần có các bước xử lý rõ ràng. Khi dữ liệu không hợp lệ, thao tác không được phép hoặc kết nối dịch vụ gặp sự cố, ứng dụng phải cung cấp thông tin phản hồi phù hợp để người dùng biết trạng thái thực tế và hướng xử lý tiếp theo. Do đó, thiết kế giao diện cần cân bằng giữa tính đầy đủ của nghiệp vụ, sự thuận tiện và khả năng sử dụng trên các kích thước màn hình điện thoại thuộc phạm vi hỗ trợ.

### **1.2.3 Bảo mật, toàn vẹn giao dịch và tích hợp dịch vụ bên ngoài**

> Do được thiết kế cho nhiều chủ trọ độc lập cùng sử dụng, ứng dụng phải bảo đảm dữ liệu của mỗi nhà trọ được phân tách và chỉ có thể truy cập trong phạm vi được cấp quyền. Chủ trọ không được xem hoặc chỉnh sửa dữ liệu của nhà trọ không thuộc quyền mình; khách thuê chỉ được truy cập thông tin cá nhân, phòng và hợp đồng có liên quan đến mình. Việc bảo vệ dữ liệu không thể chỉ dựa vào các màn hình được hiển thị trên ứng dụng mà còn phải được kiểm soát khi hệ thống tiếp nhận và xử lý yêu cầu truy cập dữ liệu.
>
> Đối với các nghiệp vụ thanh toán, thách thức quan trọng là bảo đảm tính toàn vẹn của giao dịch và số liệu công nợ. Một khoản chuyển tiền có thể được thông báo nhiều lần, thông tin chuyển khoản có thể không khớp với phiếu báo phí hoặc sự kiện thông báo biến động số dư có thể đến máy chủ muộn hơn thời điểm ngân hàng ghi nhận giao dịch. Trong các trường hợp này, hệ thống phải có căn cứ phù hợp để xác nhận, chuyển sang đối chiếu thủ công hoặc từ chối ghi nhận tự động. Đồng thời, việc xử lý một giao dịch không được tạo ra nhiều lần thanh toán cho cùng một khoản tiền.
>
> Việc kết nối với các dịch vụ bên ngoài cũng đòi hỏi cơ chế xử lý khi thông tin phản hồi bị chậm, không đầy đủ hoặc dịch vụ tạm thời không khả dụng. Hệ thống dự kiến tích hợp dịch vụ thông báo biến động số dư để hỗ trợ đối chiếu thanh toán, dịch vụ SMS OTP để xác minh số điện thoại và hỗ trợ khôi phục mật khẩu, cùng dịch vụ thông báo đến thiết bị. Những tích hợp này phải hoạt động trong phạm vi quyền truy cập và trách nhiệm đã xác định, không làm thay đổi nguyên tắc ứng dụng không giữ tiền và không trực tiếp truy cập tài khoản ngân hàng của chủ trọ.

## **1.3 NỘI DUNG THỰC HIỆN VÀ PHẠM VI ĐỐI TƯỢNG** 

### **1.3.1 Nội dung thực hiện** 

#### **1.3.1.1 Chủ trọ**

**Quản lý tài khoản và xác thực:** Chủ trọ đăng ký bằng họ tên, số điện thoại và mật khẩu, xác minh bằng SMS OTP; đăng nhập, đăng xuất, đổi mật khẩu, cập nhật họ tên và khôi phục mật khẩu bằng OTP. Chủ trọ khai báo tài khoản ngân hàng nhận tiền và kết nối dịch vụ thông báo biến động số dư; các thao tác này yêu cầu nhập lại mật khẩu hiện tại. Một tài khoản có thể đồng thời là Chủ trọ và Khách thuê; quyền truy cập được kiểm soát theo vai trò và phạm vi dữ liệu.

**Quản lý nhà trọ và phòng:** Chủ trọ thêm, cập nhật và xem các nhà trọ của mình; khi có nhiều nhà trọ, Chủ trọ chọn nhà trọ đang làm việc để lọc phòng, hợp đồng, phiếu báo phí và công nợ. Mỗi nhà trọ có tên, địa chỉ, ngày dự kiến lập phiếu báo phí hằng tháng và số ngày cho phép thanh toán. Trong từng nhà trọ, Chủ trọ thêm, cập nhật, tạm ngừng và tra cứu phòng theo khu hoặc dãy và trạng thái (Trống, Đã giữ chỗ, Đang thuê, Tạm ngừng sử dụng).

**Quản lý dịch vụ, đơn giá và phương pháp tính:** Chủ trọ khai báo điện, nước và các dịch vụ khác với đơn giá, đơn vị tính và phương pháp tính (theo chỉ số công tơ, theo số suất hoặc cố định mỗi tháng). Cập nhật đơn giá hoặc danh sách dịch vụ chỉ áp dụng cho các phiếu báo phí lập sau đó; phiếu đã lập giữ nguyên đơn giá đã lưu.

**Lập và quản lý hợp đồng, thành viên:** Sau khi hai bên ký hợp đồng ngoài ứng dụng, Chủ trọ lập hợp đồng cho phòng Trống hoặc Đã giữ chỗ, gồm ngày bắt đầu và kết thúc, giá thuê tháng, tiền cọc, dịch vụ áp dụng, chỉ số điện nước ban đầu, ảnh chứng từ, ghi chú hiện trạng khi bàn giao nhận phòng (kèm hình ảnh nếu có), danh sách thành viên và người đứng tên. Ngày bắt đầu có thể là ngày đã qua để nhập khách đã ở trước khi dùng ứng dụng. Phiếu báo phí là của cả phòng; mọi thành viên có tài khoản đều nhận phiếu và thanh toán được.

**Tạo và liên kết tài khoản khách thuê:** Khi lưu hợp đồng, hệ thống tạo tài khoản Khách thuê cho thành viên có số điện thoại chưa có tài khoản, hoặc liên kết tài khoản sẵn có với hợp đồng để tài khoản có quyền Khách thuê đối với hợp đồng đó, không tạo tài khoản trùng, giữ nguyên mật khẩu và quyền Chủ trọ nếu có. Chủ trọ chuyển mật khẩu ban đầu cho khách ngoài ứng dụng; khi quên mật khẩu, khách tự khôi phục bằng OTP.

**Quản lý chỉ số điện nước:** Chủ trọ ghi chỉ số công tơ vào cuối mỗi tháng kèm hình ảnh, đối chiếu với lần ghi trước và chốt chỉ số hợp lệ. Chỉ số cuối tháng K dùng để tính điện nước của tháng K trên phiếu báo phí kỳ K+1. Chỉ số đã chốt chỉ được sửa khi phiếu sử dụng chỉ số đó chưa phát hành, và mỗi lần sửa được ghi nhật ký thay đổi.

**Tính phí và lập phiếu báo phí nháp:** Hệ thống tự lập phiếu báo phí nháp hằng tháng vào ngày dự kiến của từng nhà trọ, hoặc khi Chủ trọ chọn lập phiếu cho một hợp đồng. Phiếu tháng M thu trước tiền phòng và dịch vụ của tháng M, thu sau tiền điện nước theo công tơ của tháng M−1; phiếu của tháng bắt đầu hợp đồng tính tiền phòng theo số ngày thuê thực tế. Cách tính chi tiết được trình bày ở mục 2.3.1.18.

**Kiểm tra và phát hành phiếu báo phí:** Chủ trọ kiểm tra phiếu nháp, điều chỉnh hoặc xóa phiếu nháp chưa phát hành, rồi phát hành khi dữ liệu đã đủ (điện nước theo công tơ phải có chỉ số chốt). Hạn thanh toán được tính từ ngày phát hành thực tế. Phiếu đã phát hành nhưng chưa có thanh toán được xác nhận cho phép chỉnh sửa kèm lý do; hệ thống đánh dấu "Đã điều chỉnh" và lưu lịch sử thay đổi.

**Quản lý thanh toán và đối chiếu giao dịch:** Chủ trọ ghi nhận tiền mặt đã nhận, xác nhận hoặc từ chối báo chuyển khoản của khách. Mỗi phiếu có một mã tham chiếu cố định để khách chuyển khoản qua VietQR; khi Chủ trọ kết nối dịch vụ thông báo biến động số dư, hệ thống tự ghi nhận giao dịch theo mã tham chiếu. Phiếu có thể được thanh toán nhiều lần; tiền chuyển dư được hiển thị để Chủ trọ hoàn lại cho khách. Giao dịch không xác định được phiếu được lưu để Chủ trọ đối chiếu thủ công.

**Theo dõi thanh toán, công nợ và nhắc nợ:** Hệ thống tính số phải trả, số đã trả và số còn thiếu của từng phiếu từ dữ liệu thanh toán; phiếu chỉ quá hạn sau ngày đến hạn. Chủ trọ xem công nợ theo phòng và gửi nhắc thanh toán; hệ thống không tự tính tiền phạt chậm trả hoặc tự chấm dứt hợp đồng.

**Tiếp nhận và xử lý sự cố:** Chủ trọ tiếp nhận yêu cầu sự cố do Khách thuê gửi hoặc tự tạo, cập nhật nguyên nhân, kết quả, chi phí và bên chịu chi phí, rồi chuyển sự cố sang Hoàn tất. Chi phí do Khách thuê chịu được đưa thành một dòng vào phiếu báo phí kế tiếp của hợp đồng khi sự cố đã Hoàn tất; chi phí do Chủ trọ chịu được tính là khoản chi khi thống kê.

**Gia hạn và điều chỉnh hợp đồng:** Khi hai bên đã thống nhất ngoài ứng dụng, Chủ trọ cập nhật trực tiếp ngày kết thúc, giá thuê, dịch vụ, số suất, thành viên và chứng từ của hợp đồng; thay đổi được ghi nhật ký, thông báo cho thành viên và chỉ áp dụng cho phiếu báo phí lập sau đó. Hợp đồng quá ngày kết thúc mà chưa gia hạn hoặc chưa có ngày chấm dứt vẫn còn hiệu lực và Chủ trọ được nhắc hằng tháng.

**Trả phòng và thanh lý hợp đồng:** Khách thuê đề nghị hoặc Chủ trọ ghi nhận ngày chấm dứt, cũng là ngày thanh lý; Chủ trọ có thể xóa phiếu thanh lý nháp và hủy báo trả khi phiếu thanh lý chưa phát hành. Từ ngày chấm dứt, Chủ trọ ghi nhận bàn giao trả phòng, nhập chỉ số điện nước cuối và lập phiếu thanh lý gom các khoản còn phải thu và khấu trừ, rồi trừ tiền cọc đang giữ. Tổng dương là khách trả thêm, tổng âm là số Chủ trọ hoàn lại ngoài ứng dụng.

**Quản lý thu chi và thống kê:** Chủ trọ ghi nhận các khoản thu chi khác ngoài phiếu báo phí. Hệ thống tổng hợp tiền thực thu, thu chi khác, chênh lệch thu chi, công nợ, tiền cọc đang giữ và tình trạng phòng trực tiếp từ dữ liệu gốc, theo từng nhà trọ hoặc tất cả nhà trọ của Chủ trọ; tiền cọc chưa được tính vào doanh thu.

**Quản lý và gửi thông báo:** Chủ trọ gửi thông báo chung (ví dụ lịch bảo trì, cắt điện nước) đến khách thuê trong phạm vi nhà trọ. Hệ thống lưu và gửi thông báo về phiếu báo phí, nhắc nợ, sự cố và hợp đồng sắp hết hạn, quá hạn hoặc đến ngày chấm dứt; nội dung được lưu trong ứng dụng và có thể chuyển đến điện thoại qua dịch vụ thông báo đến thiết bị.

#### **1.3.1.2 Khách thuê**

**Tài khoản và xác thực:** Khách thuê dùng tài khoản được tạo hoặc liên kết khi Chủ trọ lập hợp đồng và đăng nhập bằng số điện thoại và mật khẩu. Tài khoản mới xác minh số điện thoại bằng SMS OTP ở lần đăng nhập đầu; đổi mật khẩu ban đầu là tùy chọn. Khách thuê đổi mật khẩu, cập nhật họ tên và khôi phục mật khẩu bằng OTP. Khi không còn thuộc hợp đồng đang hiệu lực, quyền truy cập được giới hạn theo quy tắc quản lý lịch sử cá nhân.

**Tra cứu thông tin phòng và hợp đồng:** Khách thuê xem thông tin phòng đang thuê, hợp đồng, thành viên, dịch vụ và tiền cọc trong phạm vi quyền được cấp. Khách thuê tra cứu phiếu báo phí (số phải trả, số đã trả, số còn thiếu), lịch sử thanh toán và công nợ.

**Xem thông tin bàn giao và chỉ số:** Khách thuê xem ghi chú bàn giao khi nhận và trả phòng do Chủ trọ lập, cùng chỉ số điện nước và ảnh công tơ. Khách không xác nhận hay sửa các thông tin này; khi có ý kiến khác, khách trao đổi trực tiếp với Chủ trọ.

**Thanh toán bằng VietQR:** Khách thuê mở phiếu báo phí còn thiếu tiền để xem mã VietQR có sẵn tài khoản nhận của Chủ trọ, số còn thiếu và mã tham chiếu của phiếu, rồi chuyển khoản bằng ứng dụng ngân hàng của mình. Tiền được chuyển trực tiếp vào tài khoản của Chủ trọ; ứng dụng không giữ tiền.

**Báo chuyển khoản và theo dõi kết quả thanh toán:** Khi chưa có thông báo biến động số dư tự động, khách gửi báo chuyển khoản kèm số tiền và chứng từ; trạng thái là chờ xác nhận cho đến khi Chủ trọ xác nhận hoặc từ chối. Khách theo dõi kết quả, lịch sử thanh toán và số còn thiếu của phiếu.

**Gửi và theo dõi sự cố:** Khách thuê gửi yêu cầu sự cố kèm mô tả và hình ảnh, chọn phòng nếu thuộc nhiều hợp đồng, theo dõi tiến độ, kết quả và chi phí, và hủy yêu cầu khi Chủ trọ chưa tiếp nhận. Khi có ý kiến về kết quả xử lý, khách trao đổi trực tiếp với Chủ trọ.

**Yêu cầu trả phòng và xem thanh lý:** Khách gửi yêu cầu trả phòng kèm ngày dự kiến; Chủ trọ xác nhận ngày chấm dứt. Khách xem thông tin bàn giao và phiếu thanh lý của hợp đồng, gồm số được hoàn hoặc phải trả thêm. Muốn hủy báo trả, khách báo trực tiếp cho Chủ trọ.

**Nhận và tra cứu thông báo:** Khách thuê xem thông báo về phiếu báo phí, thanh toán, sự cố và hợp đồng trong phạm vi quyền của mình, kể cả lịch sử thông báo.

### **1.3.2 Phạm vi thực hiện** 

Về đối tượng áp dụng, đề tài tập trung vào mô hình nhà trọ quy mô nhỏ do chủ trọ cá nhân trực tiếp quản lý, không có bộ phận nhân sự hoặc nhân viên quản lý chuyên trách. Quy mô nhỏ được xác định theo cách tổ chức và vận hành, không giới hạn bằng một số lượng phòng cố định. Ứng dụng được thiết kế để nhiều chủ trọ độc lập cùng sử dụng, mỗi chủ trọ có thể quản lý một hoặc nhiều nhà trọ của mình và không được truy cập dữ liệu của những chủ trọ khác.

Về người sử dụng, hệ thống có hai nhóm trực tiếp là Chủ trọ và Khách thuê. Chủ trọ thực hiện các công việc quản lý nhà trọ thuộc quyền mình. Khách thuê là các thành viên hợp đồng có số điện thoại và tài khoản, được truy cập thông tin và thực hiện thao tác phù hợp với vai trò trong hợp đồng. Một tài khoản có thể đồng thời mang hai vai trò Chủ trọ và Khách thuê; quyền truy cập được kiểm tra theo vai trò và phạm vi dữ liệu thực tế, không chỉ dựa trên lựa chọn giao diện. Người cư trú không có số điện thoại được lưu thông tin khi cần nhưng không trực tiếp đăng nhập ứng dụng. Các đối tượng như người có nhu cầu thuê trước hợp đồng, thợ sửa chữa bên ngoài và ngân hàng có liên quan đến nghiệp vụ thực tế nhưng không trở thành nhóm tài khoản trực tiếp sử dụng ứng dụng.

Về nội dung nghiệp vụ, đề tài bao gồm quản lý tài khoản; quản lý một hoặc nhiều nhà trọ, phòng, dịch vụ và đơn giá; hợp đồng, thành viên và bàn giao; ghi nhận chỉ số, tính phí, lập phiếu báo phí; thanh toán, đối chiếu giao dịch, công nợ và nhắc nợ; xử lý sự cố, cập nhật gia hạn và điều chỉnh hợp đồng; trả phòng và thanh lý hợp đồng; quản lý thu chi, thống kê và thông báo. Những nghiệp vụ này được triển khai trong phạm vi các chức năng nêu ở mục 1.4 và các quy tắc nghiệp vụ đã xác định.

Về kỹ thuật, đề tài định hướng xây dựng ứng dụng di động bằng React Native, Expo và TypeScript; hệ thống máy chủ sử dụng Node.js, Express.js và TypeScript; cơ sở dữ liệu MySQL được truy cập thông qua Prisma ORM. Ứng dụng giao tiếp với máy chủ bằng REST API qua HTTPS. Backend được tổ chức theo kiến trúc nguyên khối có phân chia các module nghiệp vụ. Phạm vi tích hợp bên ngoài gồm dịch vụ thông báo biến động số dư do chủ trọ chủ động kết nối, dịch vụ gửi SMS OTP và dịch vụ thông báo đến thiết bị. Dịch vụ SMS OTP phục vụ xác minh số điện thoại và khôi phục mật khẩu. Hệ thống hỗ trợ VietQR để cung cấp thông tin chuyển khoản, nhưng việc chuyển tiền được thực hiện trong ứng dụng ngân hàng bên ngoài và tiền được chuyển trực tiếp đến tài khoản của chủ trọ.

Ngoài phạm vi đề tài là các chức năng quản lý nhân viên và tiền lương, quản trị toàn bộ nền tảng, đăng tin quảng cáo, môi giới, đặt phòng trực tuyến, quản lý khách hàng tiềm năng hoặc lịch hẹn xem phòng. Hệ thống không tự đọc công tơ bằng trí tuệ nhân tạo, không kết nối công tơ thông minh để thu thập chỉ số tự động, không thực hiện ký điện tử, kê khai và tính thuế, phát hành hóa đơn điện tử, đăng ký tạm trú với cơ quan nhà nước hoặc giải quyết tranh chấp pháp lý. Đề tài cũng không xây dựng các chức năng lập phiếu giữ phòng và quản lý tiền cọc giữ phòng, thu tiền theo chu kỳ nhiều tháng, lưu lịch sử đơn giá dịch vụ, khai báo thông tin khôi phục phụ (thư điện tử, số điện thoại phụ), chia nghĩa vụ thanh toán cho nhiều thành viên, tiếp nhận đề nghị và xác nhận điều chỉnh hợp đồng trên ứng dụng, xác nhận biên bản bàn giao của Khách thuê, phản hồi chỉ số và ghi nhận thay công tơ; các nhu cầu này được các bên trao đổi trực tiếp và có thể được xem xét trong hướng mở rộng.

Ứng dụng cũng không giữ tiền, không cung cấp ví điện tử, không hoạt động như một dịch vụ trung gian thanh toán, không trực tiếp đăng nhập tài khoản ngân hàng của chủ trọ và không tích hợp trực tiếp với Zalo hoặc Messenger API. Những hoạt động thực tế như xem phòng, ký hợp đồng, kiểm tra tài sản, bàn giao phòng và sửa chữa được các bên liên quan thực hiện ngoài ứng dụng; phần mềm chỉ hỗ trợ ghi nhận, quản lý, lưu trữ và theo dõi thông tin. Giới hạn này nhằm tập trung vào việc số hóa quy trình quản lý nhà trọ trong phạm vi đã xác định.

## **1.4 KẾT QUẢ CẦN ĐẠT** 

### **1.4.1 Các chức năng dành cho Chủ trọ**

| **STT** | **KẾT QUẢ CẦN ĐẠT** | **TIÊU CHÍ ĐÁNH GIÁ** |
|:--:|----|----|
| 1 | Quản lý tài khoản và xác thực | Đăng ký (có xác minh SMS OTP), đăng nhập, đăng xuất, đổi mật khẩu, cập nhật họ tên và khôi phục mật khẩu bằng OTP thực hiện đúng. Thay đổi tài khoản ngân hàng nhận tiền hoặc kết nối dịch vụ thông báo biến động số dư yêu cầu nhập lại mật khẩu hiện tại. |
| 2 | Quản lý nhà trọ và phòng | Thêm, cập nhật và chọn được nhà trọ đang làm việc; thêm, sửa, tạm ngừng và tra cứu được phòng theo khu hoặc dãy và trạng thái. Trạng thái phòng thay đổi theo nghiệp vụ; hệ thống từ chối thay đổi trái với tình trạng hợp đồng. |
| 3 | Quản lý dịch vụ và đơn giá | Khai báo được dịch vụ, đơn giá hiện hành và phương pháp tính; cập nhật được đơn giá và danh sách dịch vụ áp dụng cho từng hợp đồng. Thay đổi chỉ áp dụng cho phiếu báo phí lập sau thời điểm cập nhật; phiếu đã lập giữ nguyên đơn giá và số tiền đã lưu. |
| 4 | Lập hợp đồng và quản lý thành viên | Lập được hợp đồng kèm chỉ số điện nước ban đầu, ghi chú hiện trạng bàn giao nhận phòng và hình ảnh (không bắt buộc), danh sách thành viên và đúng một người đứng tên; ngày bắt đầu có thể là ngày đã qua. Hệ thống từ chối lập hợp đồng cho phòng đang có hợp đồng còn hiệu lực. |
| 5 | Tạo và liên kết tài khoản khách thuê | Thành viên có số điện thoại được tạo hoặc liên kết tài khoản; số điện thoại đã có tài khoản không tạo tài khoản trùng, tài khoản hiện có được liên kết với hợp đồng để có quyền Khách thuê đối với hợp đồng đó, giữ nguyên mật khẩu và quyền Chủ trọ nếu có. Mật khẩu ban đầu chỉ hiển thị theo luồng cấp tài khoản hợp lệ. |
| 6 | Ghi và chốt chỉ số điện nước | Ghi nhận, kiểm tra và chốt được chỉ số cuối mỗi tháng kèm hình ảnh. Chỉ số đã chốt chỉ được sửa khi phiếu báo phí sử dụng chỉ số đó chưa phát hành và mỗi lần sửa được ghi nhật ký thay đổi. |
| 7 | Tính phí và lập phiếu báo phí nháp | Tính đúng phiếu kỳ M gồm tiền phòng và dịch vụ của tháng M (thu trước) cùng điện nước theo công tơ của tháng M−1 (thu sau); tính đúng tiền phòng theo số ngày ở tháng bắt đầu hợp đồng. Phiếu nháp cho phép điều chỉnh khoản mục mà không đổi cấu hình các kỳ sau. |
| 8 | Kiểm tra, phát hành và điều chỉnh phiếu báo phí | Phiếu chỉ phát hành khi đủ dữ liệu cần thiết; hạn thanh toán tính từ ngày phát hành thực tế. Xóa được phiếu nháp chưa phát hành. Phiếu đã phát hành chưa có thanh toán được xác nhận chỉnh sửa được kèm lý do, hiển thị "Đã điều chỉnh" và lưu lịch sử thay đổi. |
| 9 | Xác nhận thanh toán và đối chiếu ngân hàng | Ghi nhận được tiền mặt; xác nhận hoặc từ chối được báo chuyển khoản. Khi kết nối dịch vụ thông báo biến động số dư, giao dịch có mã tham chiếu của phiếu được tự động ghi nhận đúng một lần dù thông báo gửi lặp; giao dịch không xác định được phiếu được chuyển Chủ trọ đối chiếu thủ công. Tiền chuyển dư được hiển thị là số cần hoàn cho khách. |
| 10 | Quản lý công nợ và nhắc thanh toán | Cập nhật đúng số phải trả, số đã trả và số còn thiếu của từng phiếu; hỗ trợ thanh toán nhiều lần. Chỉ xác định quá hạn sau ngày đến hạn và gửi được nhắc thanh toán đến các thành viên có tài khoản của hợp đồng. |
| 11 | Xử lý sự cố và sửa chữa | Tạo, tiếp nhận, cập nhật và hoàn tất được yêu cầu sự cố; lưu mô tả, hình ảnh, nguyên nhân, kết quả, chi phí và bên chịu chi phí. Chi phí chỉ tính cho Khách thuê khi sự cố gắn với hợp đồng chưa thanh lý và đã Hoàn tất, và mỗi sự cố chỉ được đưa vào phiếu một lần. |
| 12 | Gia hạn và điều chỉnh hợp đồng | Cập nhật được ngày kết thúc, giá thuê, dịch vụ, số suất, thành viên và chứng từ sau khi hai bên thống nhất ngoài ứng dụng. Mọi thay đổi được ghi nhật ký, thông báo cho thành viên và chỉ áp dụng cho phiếu lập sau đó. Hợp đồng quá ngày kết thúc vẫn còn hiệu lực và được nhắc hằng tháng. |
| 13 | Trả phòng và thanh lý hợp đồng | Ghi nhận được ngày chấm dứt; Chủ trọ xóa được phiếu thanh lý nháp và hủy được báo trả khi phiếu thanh lý chưa phát hành; đến ngày chấm dứt lập được phiếu thanh lý kèm thông tin bàn giao trả phòng và chỉ số cuối. Phiếu thanh lý gồm điện nước đến ngày chấm dứt, các khoản còn phải thu, khấu trừ và tiền cọc; sau khi phát hành, hợp đồng chuyển sang trạng thái đã thanh lý. |
| 14 | Quản lý thu chi và thống kê | Ghi nhận được khoản thu chi khác. Tổng hợp được tiền thực thu, khoản chi, chênh lệch thu chi, công nợ, tiền cọc đang giữ và tình trạng phòng trực tiếp từ dữ liệu gốc. Tiền cọc đang giữ chưa được tính là doanh thu. Xem được thống kê theo từng nhà trọ hoặc tổng tất cả nhà trọ của Chủ trọ; không bao gồm dữ liệu của chủ trọ khác. |
| 15 | Quản lý và gửi thông báo | Gửi và lưu được thông báo chung (ví dụ lịch bảo trì, cắt điện nước), phiếu báo phí, nhắc nợ, sự cố và hợp đồng sắp hết hạn, hợp đồng quá hạn và hợp đồng đến ngày chấm dứt. Nội dung được lưu trong ứng dụng và chuyển đến đúng đối tượng theo quyền khi sử dụng dịch vụ thông báo thiết bị. |

### **1.4.2 Các chức năng dành cho Khách thuê**

| **STT** | **KẾT QUẢ CẦN ĐẠT** | **TIÊU CHÍ ĐÁNH GIÁ** |
|:--:|----|----|
| 1 | Đăng nhập và sử dụng tài khoản | Đăng nhập được bằng tài khoản hợp lệ do hệ thống tạo hoặc liên kết từ hợp đồng. Tài khoản mới xác minh SMS OTP trước khi truy cập đầy đủ; không bắt buộc đổi mật khẩu ban đầu. Đổi được mật khẩu, cập nhật họ tên và khôi phục mật khẩu bằng OTP. |
| 2 | Tra cứu phòng và hợp đồng | Xem được thông tin phòng, hợp đồng, thành viên, dịch vụ và tiền cọc trong phạm vi được cấp quyền. Không truy cập được dữ liệu thuộc hợp đồng hoặc nhà trọ không liên quan. |
| 3 | Xem thông tin bàn giao và chỉ số | Xem được biên bản bàn giao, chỉ số và ảnh công tơ liên quan. Không tự sửa được dữ liệu chỉ số đã chốt; khi có ý kiến khác, Khách thuê liên hệ trực tiếp với Chủ trọ. |
| 4 | Tra cứu phiếu báo phí và công nợ | Xem được các khoản cấu thành phiếu, thời hạn thanh toán, số phải trả, số đã trả và số còn thiếu của phiếu. Đối với phiếu từng được điều chỉnh sau phát hành, Khách thuê nhận biết được dấu "Đã điều chỉnh" và xem được lịch sử thay đổi. Khoản điều chỉnh cho sai lệch kỳ trước được hiển thị thành khoản mục riêng kèm lý do. Thông tin hiển thị khớp với dữ liệu được xác nhận. |
| 5 | Xem mã VietQR thanh toán | Xem được mã VietQR của phiếu còn thiếu tiền, gồm tài khoản nhận của Chủ trọ, số còn thiếu và mã tham chiếu cố định của phiếu. Mã chỉ hiển thị, không làm giảm công nợ. |
| 6 | Báo chuyển khoản và theo dõi thanh toán | Gửi được báo chuyển khoản kèm số tiền và chứng từ; trạng thái chờ xác nhận cho đến khi Chủ trọ xử lý. Theo dõi được kết quả xác nhận, lịch sử thanh toán và số còn thiếu của phiếu. |
| 7 | Gửi và theo dõi sự cố | Gửi được yêu cầu sự cố kèm mô tả và hình ảnh; chọn được phòng khi thuộc nhiều hợp đồng. Xem được tiến độ, kết quả xử lý và chi phí. Hủy được yêu cầu khi Chủ trọ chưa tiếp nhận. |
| 8 | Đề nghị trả phòng và xem phiếu thanh lý | Gửi được yêu cầu trả phòng kèm ngày dự kiến; xem được thông tin bàn giao và phiếu thanh lý thuộc hợp đồng liên quan, gồm số được hoàn hoặc phải trả thêm. |
| 9 | Nhận và tra cứu thông báo | Nhận và xem được thông báo thuộc phạm vi quyền của khách thuê; tra cứu được lịch sử thông báo về phiếu báo phí, thanh toán, sự cố và hợp đồng. |

### **1.4.3 Các yêu cầu chất lượng của hệ thống**

| **STT** | **KẾT QUẢ CẦN ĐẠT** | **TIÊU CHÍ ĐÁNH GIÁ** |
|:--:|----|----|
| 1 | Hiệu năng hệ thống (NFR01) | Trong bài kiểm thử với 10 phiên sử dụng đồng thời và bộ dữ liệu gồm 100 phòng, 1.000 phiếu, ít nhất 95% thao tác tra cứu phổ biến hoàn tất trong 3 giây, tính từ khi gửi yêu cầu đến khi nhận kết quả. Đây là mục tiêu thiết kế đề xuất, không phải giới hạn quy mô vận hành. |
| 2 | Bảo mật và xác thực (NFR02) | Các kết nối truyền thông tin xác thực hoặc tài chính sử dụng TLS; mật khẩu không được lưu hoặc ghi nhật ký dưới dạng rõ. Kiểm tra bằng rà soát cấu hình kết nối, dữ liệu lưu và nhật ký hệ thống. |
| 3 | Phân quyền và cách ly dữ liệu (NFR03) | Thử truy cập dữ liệu nhà trọ của chủ trọ khác bằng tài khoản chủ trọ và dữ liệu ngoài hợp đồng được cấp bằng tài khoản khách thuê. Mọi yêu cầu đọc hoặc ghi trái quyền phải bị từ chối. |
| 4 | Bảo vệ dữ liệu cá nhân và tài chính (NFR04) | Các màn hình và API chỉ cung cấp thông tin cần thiết theo quyền đã xác thực. Tài khoản có nhiều vai trò vẫn phải tuân thủ phạm vi dữ liệu được cấp cho từng vai trò. Mật khẩu ban đầu chỉ được hiển thị theo luồng cấp tài khoản hợp lệ và không xuất hiện trong nhật ký hoặc phản hồi không có quyền. Mật khẩu và mã OTP không được ghi nhật ký dưới dạng rõ. Kiểm tra bằng rà soát phân quyền, dữ liệu trả về và nhật ký hệ thống. |
| 5 | Toàn vẹn và độ tin cậy giao dịch (NFR05) | Khi xảy ra lỗi giữa quá trình ghi nhận thanh toán và cập nhật trạng thái của báo chuyển khoản hoặc giao dịch ngân hàng liên quan, toàn bộ thao tác phải thành công hoặc không lưu phần nào. Gửi lặp sự kiện có cùng mã giao dịch bên ngoài không tạo thêm thanh toán. |
| 6 | Khả năng truy vết (NFR06) | Các thay đổi đối với chỉ số đã chốt, phiếu báo phí đã phát hành còn đủ điều kiện chỉnh sửa và hợp đồng phải lưu được người thực hiện, thời điểm, giá trị trước và sau; riêng việc chỉnh sửa phiếu báo phí đã phát hành phải kèm lý do. Phiếu đã có thanh toán được xác nhận và dữ liệu giao dịch đã xác nhận không được sửa trực tiếp; sai lệch được ghi nhận thành khoản điều chỉnh ở kỳ sau mà không xóa hoặc ghi đè lịch sử gốc. |
| 7 | Sao lưu và khôi phục (NFR07) | Mục tiêu thiết kế là sao lưu tối thiểu mỗi 24 giờ, RPO không quá 24 giờ và RTO không quá 8 giờ. Kiểm chứng bằng khôi phục thử, ghi nhận thời điểm dữ liệu được phục hồi và thời gian hệ thống hoạt động trở lại. |
| 8 | Khả năng sử dụng trên thiết bị di động (NFR08) | Trên kích thước thiết bị nhỏ nhất và lớn nhất trong phạm vi hỗ trợ đã công bố, các thao tác đăng nhập, xem phiếu, thanh toán, nhập chỉ số và gửi yêu cầu hiển thị đầy đủ nhãn, nút, không bị che khuất hoặc bắt buộc cuộn ngang. |
| 9 | Tương thích và khả năng bảo trì (NFR09) | Xác định danh sách hệ điều hành và phiên bản hỗ trợ trong thiết kế kỹ thuật; bộ kiểm thử hồi quy các luồng chính đạt trên từng cấu hình công bố. Logic tính phí và phân quyền được tổ chức thành các thành phần có thể kiểm thử riêng, không nhân bản quy tắc giữa các màn hình. |

# 

# Chương 2. **PHƯƠNG PHÁP THỰC HIỆN** 

## **2.1 CÁC HỆ THỐNG TƯƠNG TỰ** 

Để xác định những giải pháp đã được áp dụng trong thực tế và làm cơ sở xây dựng hệ thống quản lý nhà trọ quy mô nhỏ, đề tài tiến hành khảo sát hai phần mềm quản lý nhà cho thuê là LOZIDO và Resident. Đây là những giải pháp có các nhóm chức năng liên quan trực tiếp đến bài toán, bao gồm quản lý phòng, khách thuê, hợp đồng, dịch vụ, hóa đơn, thanh toán và công nợ.

Việc khảo sát tập trung vào các chức năng được công bố trong tài liệu chính thức, những ưu điểm có thể tham khảo và giới hạn về mức độ phù hợp với phạm vi đề tài. Kết quả phân tích được sử dụng để định hướng tổ chức nghiệp vụ, dữ liệu và giao diện của ứng dụng đề xuất, không nhằm đánh giá toàn diện chất lượng vận hành của các sản phẩm thương mại.

### **2.1.1 Phần mềm LOZIDO**

**Mô tả:** LOZIDO là phần mềm hỗ trợ quản lý nhà trọ và các loại hình bất động sản cho thuê như căn hộ dịch vụ, chung cư mini và ký túc xá. Hệ thống cho phép người quản lý tổ chức thông tin nhà cho thuê, phòng, khách thuê, hợp đồng, dịch vụ, hóa đơn và các khoản tài chính phát sinh. Phần mềm hỗ trợ thao tác trên thiết bị di động và có ứng dụng dành cho khách thuê, tạo điều kiện để chủ nhà và người thuê trao đổi, theo dõi thông tin trong quá trình thuê.

Theo tài liệu chính thức, LOZIDO hỗ trợ ghi nhận cọc giữ chỗ, lập hợp đồng hoặc phiên ở mới, quản lý dịch vụ và đơn giá, ghi chỉ số điện nước, lập hóa đơn, thu tiền và theo dõi công nợ. Hệ thống cũng cung cấp mã QR thanh toán, hỗ trợ tự động đối chiếu khoản thu khi sử dụng dịch vụ phù hợp, quản lý sự cố và thống kê tình hình cho thuê. Một số khả năng tự động hóa, quản lý nhiều cơ sở hoặc phân quyền nhân viên thuộc phạm vi tính năng nâng cao và phụ thuộc gói dịch vụ.

**Ưu điểm:** LOZIDO có ưu điểm ở việc liên kết các nghiệp vụ quản lý trong cùng một hệ thống. Thông tin về phòng, khách thuê, hợp đồng và dịch vụ được sử dụng trong quá trình lập hóa đơn, theo dõi thanh toán và quản lý công nợ, giúp hạn chế nhu cầu lưu trữ dữ liệu tại nhiều công cụ riêng lẻ.

Việc cung cấp ứng dụng cho khách thuê cũng là một điểm đáng tham khảo. Khách thuê có thể tra cứu hóa đơn, lịch sử thanh toán, chỉ số điện nước, thông tin hợp đồng, nhận thông báo và gửi phản ánh sự cố. Điều này cho phép mở rộng hoạt động quản lý từ phía chủ trọ sang các tương tác trực tiếp với khách thuê.

Ngoài ra, các thao tác như ghi nhận cọc giữ phòng, tạo phiên ở mới, lập hóa đơn và thanh lý được tổ chức thành những chức năng nghiệp vụ riêng. Cách tổ chức này là một tham khảo hữu ích khi xây dựng luồng xử lý và bố cục giao diện ứng dụng quản lý nhà trọ.

**Hạn chế về mức độ phù hợp với đề tài:** LOZIDO phục vụ nhiều loại hình và quy mô cho thuê, đồng thời hỗ trợ các chức năng mở rộng như quản lý nhiều nhà trọ, phân quyền nhân viên, ký hợp đồng trực tuyến và tích hợp các dịch vụ tự động hóa. Một số tính năng phụ thuộc gói dịch vụ và điều kiện sử dụng.

Trong khi đó, phạm vi đề tài tập trung vào nhà trọ quy mô nhỏ do một chủ trọ cá nhân trực tiếp quản lý, không có tài khoản nhân viên và không thực hiện ký điện tử. Vì vậy, việc xây dựng toàn bộ các chức năng mở rộng của LOZIDO là không cần thiết đối với bài toán đã xác định.

### **2.1.2 Phần mềm Resident**

**Mô tả:** Resident là nền tảng quản lý bất động sản cho thuê do Công ty Cổ phần Công nghệ ODOOR Việt Nam cung cấp. Phần mềm phục vụ nhiều mô hình như nhà trọ, căn hộ dịch vụ, chung cư mini, ký túc xá và các đơn vị vận hành nhiều cơ sở cho thuê. Hệ thống hỗ trợ quản lý thông tin tòa nhà, phòng, khách thuê, đặt cọc, hợp đồng, dịch vụ, hóa đơn, thanh toán, công nợ và những công việc phát sinh trong quá trình vận hành.

Resident cho phép khai báo các khoản dịch vụ cùng đơn giá và phương pháp tính, ghi nhận chỉ số điện nước để lập hóa đơn theo kỳ. Đối với quản lý hợp đồng, hệ thống hỗ trợ tạo, theo dõi, gia hạn, chuyển phòng, thanh lý và ký hợp đồng điện tử. Nền tảng cũng cung cấp mã VietQR trên hóa đơn và khả năng tự động đối chiếu, gạch nợ khi sử dụng dịch vụ tích hợp phù hợp.

Bên cạnh chức năng dành cho người quản lý, Resident có ứng dụng phục vụ cư dân và khách thuê. Người sử dụng có thể xem thông tin hợp đồng, hóa đơn, nhận thông báo và gửi phản ánh sự cố. Các chức năng quản lý nhân viên, phân công công việc, tài sản và thống kê được tổ chức để phục vụ cả những mô hình vận hành có nhiều bộ phận hoặc nhiều cơ sở.

**Ưu điểm:** Resident có ưu điểm ở khả năng quản lý tương đối toàn diện vòng đời thuê, từ ghi nhận khách đặt cọc, lập hợp đồng, quản lý dịch vụ đến phát hành hóa đơn, thanh toán và thanh lý. Việc liên kết giữa hợp đồng, các khoản phí, chỉ số điện nước và dữ liệu thanh toán tạo điều kiện cho người quản lý theo dõi nghĩa vụ tài chính của khách thuê trong cùng một hệ thống.

Một điểm đáng tham khảo là khả năng cấu hình nhiều phương pháp tính dịch vụ. Resident hỗ trợ các hình thức như phí cố định, theo số lượng, theo diện tích, lũy tiến hoặc theo gói. Hệ thống cũng cho phép quản lý dịch vụ theo từng cơ sở cho thuê, giúp phản ánh sự khác nhau trong cách áp dụng đơn giá và khoản phí.

Ngoài ra, Resident kết hợp quản lý hóa đơn, thanh toán VietQR, công nợ và chức năng tự động gạch nợ. Ứng dụng dành cho khách thuê hỗ trợ tra cứu thông tin, tiếp nhận thông báo và phản ánh sự cố. Những đặc điểm này là cơ sở tham khảo cho việc thiết kế các chức năng tài chính và tương tác giữa Chủ trọ với Khách thuê trong hệ thống đề xuất.

**Hạn chế về mức độ phù hợp với đề tài:** Resident được thiết kế để phục vụ cả những đơn vị vận hành có nhiều tòa nhà, nhân viên và bộ phận quản lý. Các chức năng như phân quyền nhân sự theo bộ phận, quản lý kho tài sản, quản lý nhiều cơ sở và ký hợp đồng điện tử phù hợp với những nhu cầu quản trị rộng hơn phạm vi của đề tài.

Đối với ứng dụng quản lý nhà trọ quy mô nhỏ đang xây dựng, chủ trọ trực tiếp đảm nhận hoạt động quản lý mà không có phân hệ nhân viên. Hợp đồng được các bên ký ngoài ứng dụng, còn phần mềm chỉ hỗ trợ ghi nhận, lưu trữ và theo dõi hồ sơ. Vì vậy, đề tài chỉ tham khảo các quy trình và khả năng liên quan trực tiếp đến chủ trọ và khách thuê, không triển khai toàn bộ những chức năng vận hành mở rộng của Resident.

### **2.1.3 Nhận xét và định hướng cho hệ thống đề xuất**

Từ các giải pháp đã khảo sát, hệ thống đề xuất tham khảo việc tổ chức dữ liệu theo nhà trọ, phòng và hợp đồng; quản lý trạng thái phòng theo quá trình thuê; liên kết khách thuê với hợp đồng; ghi nhận tiền cọc, chỉ số điện nước và các khoản dịch vụ; tạo phiếu báo phí, theo dõi thanh toán, công nợ và lưu lịch sử xử lý.

Tuy nhiên, phạm vi đề tài được giới hạn theo mô hình quản lý nhà trọ quy mô nhỏ do chủ trọ cá nhân trực tiếp vận hành. Hệ thống cho phép một chủ trọ quản lý một hoặc nhiều nhà trọ của mình nhưng không xây dựng phân hệ nhân viên, quản trị chuỗi nhà trọ có nhiều người vận hành hoặc các chức năng vận hành chuyên sâu không thuộc phạm vi đã xác định.

Đối với nghiệp vụ tài chính, hệ thống đề xuất phải áp dụng đúng các quy tắc về tiền thuê trọn tháng và kỳ lẻ, tiền điện nước, dịch vụ và quản lý tiền cọc bảo đảm hợp đồng. Việc thanh toán được hỗ trợ thông qua VietQR với mã tham chiếu riêng. Hệ thống hỗ trợ cả xác nhận thủ công và đối chiếu tự động thông qua dịch vụ thông báo biến động số dư mà chủ trọ chủ động kết nối.

## **2.2 CÔNG NGHỆ SỬ DỤNG** 

Để xây dựng ứng dụng di động quản lý nhà trọ quy mô nhỏ, đề tài lựa chọn các công nghệ phù hợp với mô hình hệ thống gồm ứng dụng di động, máy chủ xử lý nghiệp vụ và cơ sở dữ liệu tập trung. Việc lựa chọn công nghệ hướng đến khả năng phát triển ứng dụng trên Android và iOS, tổ chức các chức năng theo từng nhóm nghiệp vụ, quản lý dữ liệu có quan hệ chặt chẽ và hỗ trợ tích hợp những dịch vụ bên ngoài thuộc phạm vi đề tài.

Các công nghệ chính được sử dụng gồm React Native, Expo và TypeScript để phát triển ứng dụng di động; Node.js và Express.js để xây dựng máy chủ cung cấp REST API; MySQL để quản lý dữ liệu và Prisma ORM để hỗ trợ truy cập cơ sở dữ liệu. Ứng dụng di động trao đổi dữ liệu với máy chủ thông qua REST API sử dụng giao thức HTTPS.

### **2.2.1 React Native**

**Mô tả:** React Native là framework mã nguồn mở được phát triển nhằm xây dựng ứng dụng di động dựa trên React và JavaScript. Thay vì sử dụng các thành phần giao diện HTML như ứng dụng web, React Native cung cấp những thành phần giao diện được ánh xạ đến thành phần tương ứng của hệ điều hành. Nhờ đó, nhà phát triển có thể xây dựng ứng dụng chạy trên Android và iOS bằng một nền tảng mã nguồn có khả năng tái sử dụng giữa hai hệ điều hành.

**Ưu điểm:** Ưu điểm nổi bật của React Native là khả năng tái sử dụng phần lớn mã nguồn khi phát triển ứng dụng cho Android và iOS. Điều này giúp hạn chế việc phải xây dựng và duy trì hai ứng dụng riêng biệt, đồng thời tạo điều kiện giữ tính nhất quán về giao diện và chức năng giữa các nền tảng.

Cách tổ chức giao diện dựa trên thành phần giúp nhà phát triển chia nhỏ ứng dụng thành những đơn vị có thể tái sử dụng. Việc tổ chức này hỗ trợ bảo trì, cải thiện tính nhất quán và giảm sự trùng lặp trong mã nguồn.

Bên cạnh đó, React Native có khả năng sử dụng các thành phần giao diện và API native, cho phép ứng dụng tương tác với những chức năng của thiết bị di động. Điều này phù hợp với hệ thống có nhu cầu thao tác trên điện thoại, sử dụng hình ảnh và thực hiện các tương tác liên quan đến thông báo hoặc chia sẻ thông tin.

**Nhược điểm:** Mặc dù hỗ trợ phát triển đa nền tảng, React Native không bảo đảm toàn bộ giao diện và chức năng sẽ hoạt động giống nhau trên Android và iOS. Những khác biệt về hệ điều hành, quyền truy cập thiết bị, cách hiển thị và hành vi của các thành phần giao diện có thể yêu cầu xử lý riêng cho từng nền tảng.

Một số tính năng phụ thuộc vào thư viện native và khả năng tương thích giữa phiên bản React Native, hệ điều hành và thư viện được sử dụng. Việc cập nhật framework hoặc bổ sung thư viện có thể phát sinh vấn đề tương thích, đòi hỏi kiểm tra và điều chỉnh cấu hình.

Ngoài ra, hiệu năng ứng dụng còn phụ thuộc vào cách tổ chức thành phần, quản lý trạng thái và xử lý dữ liệu. Những màn hình có lượng thông tin lớn hoặc thường xuyên cập nhật cần được tối ưu để hạn chế các thao tác kết xuất không cần thiết.

**Ứng dụng trong đề tài:** React Native được lựa chọn để xây dựng giao diện ứng dụng di động dành cho hai nhóm người sử dụng là Chủ trọ và Khách thuê. Hệ thống sử dụng chung một ứng dụng nhưng tổ chức các màn hình, chức năng và điều hướng phù hợp với quyền hạn của từng nhóm.

Đối với Chủ trọ, React Native được sử dụng để xây dựng những màn hình quản lý nhà trọ, phòng, dịch vụ, hợp đồng, thành viên, chỉ số điện nước, phiếu báo phí, thanh toán, công nợ, sự cố và thống kê. Đối với Khách thuê, framework hỗ trợ các màn hình tra cứu thông tin phòng và hợp đồng, xem phiếu báo phí, xem mã VietQR thanh toán, báo chuyển khoản, theo dõi giao dịch, gửi phản ánh sự cố và xem thông báo.

### **2.2.2 Expo**

**Mô tả:** Expo là framework và hệ sinh thái công cụ hỗ trợ phát triển ứng dụng React Native. Expo cung cấp những thành phần phục vụ việc khởi tạo dự án, cấu hình môi trường phát triển, sử dụng các API của thiết bị, chạy thử và tạo bản dựng ứng dụng. Thông qua Expo SDK, nhà phát triển có thể tiếp cận nhiều chức năng của thiết bị mà không phải trực tiếp cấu hình toàn bộ mã nguồn native ngay từ giai đoạn đầu.

Trong quá trình phát triển, Expo cung cấp các công cụ hỗ trợ chạy và kiểm tra ứng dụng. Expo Go cho phép thử nghiệm nhanh những chức năng được môi trường này hỗ trợ, trong khi development build là bản dựng dành riêng cho dự án, có thể tích hợp các thư viện hoặc cấu hình native theo yêu cầu. Expo còn cung cấp công cụ phục vụ việc tạo bản dựng ứng dụng để cài đặt và kiểm thử trên thiết bị thực tế.

**Ưu điểm:** Expo giúp đơn giản hóa việc thiết lập môi trường phát triển React Native. Thay vì phải cấu hình thủ công nhiều thành phần native ngay từ đầu, nhà phát triển có thể khởi tạo dự án với cấu trúc và bộ công cụ được chuẩn bị sẵn, qua đó tập trung vào phát triển giao diện và xử lý các chức năng của ứng dụng.

Hệ sinh thái Expo cung cấp những thư viện hỗ trợ các chức năng thường gặp trên thiết bị di động như lựa chọn hình ảnh, truy cập camera, chia sẻ nội dung và quản lý thông báo. Các thư viện trong Expo SDK được phát triển theo những phiên bản có quan hệ tương thích, góp phần giảm khó khăn khi tích hợp các chức năng liên quan đến thiết bị.

Ngoài ra, Expo hỗ trợ quá trình tạo development build và bản dựng ứng dụng, tạo điều kiện kiểm thử các chức năng cần cấu hình native trên thiết bị thực tế.

**Nhược điểm:** Expo Go chỉ hỗ trợ các thư viện native đã được tích hợp trong môi trường này và những thư viện không yêu cầu bổ sung mã native riêng. Do đó, không phải mọi chức năng của ứng dụng đều có thể kiểm thử đầy đủ bằng Expo Go.

Đối với các tính năng yêu cầu cấu hình native, nhà phát triển cần sử dụng development build. Chẳng hạn, chức năng push notification trên Android không được hỗ trợ trong Expo Go ở các phiên bản Expo SDK từ 53 trở đi, nên cần sử dụng bản dựng phù hợp để kiểm thử. Điều này làm phát sinh thêm công việc cấu hình, tạo bản dựng và quản lý thông tin xác thực của dịch vụ thông báo.

Bên cạnh đó, việc nâng cấp Expo SDK cần xem xét khả năng tương thích với phiên bản React Native và các thư viện đang sử dụng. Một số thay đổi về cấu hình hoặc API có thể yêu cầu điều chỉnh mã nguồn và kiểm thử hồi quy trước khi nâng cấp.

**Ứng dụng trong đề tài:** Expo được lựa chọn làm framework và bộ công cụ hỗ trợ phát triển ứng dụng React Native. Trong giai đoạn xây dựng giao diện, Expo hỗ trợ khởi tạo dự án, vận hành môi trường phát triển và kiểm tra các màn hình, luồng tương tác trên thiết bị di động.

Đối với các nghiệp vụ quản lý nhà trọ, Expo cung cấp cơ sở để tích hợp những chức năng liên quan đến thiết bị như lựa chọn hoặc chụp hình ảnh công tơ, hình ảnh hiện trạng phòng, hình ảnh sự cố và chia sẻ thông tin thông qua chức năng chia sẻ của điện thoại. Những hình ảnh và thông tin được xử lý theo các chức năng nghiệp vụ đã xác định của hệ thống.

Ngoài ra, Expo hỗ trợ việc tích hợp và kiểm thử thông báo đến thiết bị. Các tính năng có yêu cầu native sẽ được kiểm tra bằng development build phù hợp thay vì phụ thuộc hoàn toàn vào Expo Go. Việc sử dụng Expo hướng đến đơn giản hóa quá trình phát triển, kiểm thử và chuẩn bị bản dựng ứng dụng cho Android và iOS.

### **2.2.3 TypeScript**

**Mô tả:** TypeScript là ngôn ngữ lập trình được phát triển dựa trên JavaScript, bổ sung hệ thống kiểu dữ liệu tĩnh cùng những công cụ hỗ trợ phân tích mã nguồn trong quá trình phát triển. TypeScript cho phép khai báo kiểu dữ liệu cho biến, hàm, đối tượng và các cấu trúc phức tạp, giúp trình biên dịch phát hiện nhiều trường hợp sử dụng dữ liệu không phù hợp trước khi chương trình được thực thi.

Hệ thống kiểu của TypeScript chủ yếu phục vụ quá trình kiểm tra khi phát triển; thông tin kiểu không tự động tồn tại để xác thực dữ liệu khi chương trình đang chạy. Vì vậy, TypeScript hỗ trợ kiểm soát cấu trúc mã nguồn nhưng không thay thế việc kiểm tra dữ liệu đầu vào và các điều kiện nghiệp vụ tại thời điểm thực thi.

**Ưu điểm:** TypeScript giúp phát hiện sớm nhiều lỗi liên quan đến việc sử dụng kiểu dữ liệu, chẳng hạn truyền tham số không phù hợp, truy cập thuộc tính không tồn tại hoặc xử lý đối tượng không đúng cấu trúc đã khai báo. Khả năng này đặc biệt hữu ích khi phần mềm có nhiều đối tượng nghiệp vụ và quan hệ dữ liệu phức tạp.

Ngôn ngữ cũng hỗ trợ định nghĩa các kiểu dữ liệu, interface và cấu trúc đối tượng rõ ràng. Khi một cấu trúc dữ liệu thay đổi, công cụ phát triển có thể hỗ trợ xác định những vị trí sử dụng bị ảnh hưởng. Điều này góp phần cải thiện khả năng bảo trì và hạn chế các sai sót phát sinh trong quá trình chỉnh sửa mã nguồn.

Một ưu điểm khác là TypeScript có thể được sử dụng cho cả frontend và backend. Việc lựa chọn cùng một ngôn ngữ giúp thống nhất cách tổ chức mã nguồn, định nghĩa dữ liệu và áp dụng các công cụ kiểm tra kiểu trong những thành phần của hệ thống.

**Nhược điểm:** Việc sử dụng TypeScript đòi hỏi thêm công việc khai báo, tổ chức và duy trì các định nghĩa kiểu dữ liệu. Đối với những cấu trúc phức tạp, việc thiết kế kiểu không hợp lý có thể làm tăng độ khó khi đọc và chỉnh sửa mã nguồn.

Mặt khác, hệ thống kiểu của TypeScript không tự kiểm chứng tính hợp lệ của dữ liệu nhận từ API, người dùng hoặc dịch vụ bên ngoài khi chương trình đang chạy. Hệ thống vẫn cần thực hiện kiểm tra dữ liệu đầu vào, điều kiện nghiệp vụ và xử lý các trường hợp ngoại lệ.

TypeScript cũng không tự bảo đảm tính chính xác của phép tính tài chính. Những vấn đề như quy tắc tính phí, làm tròn tiền và xác định số còn thiếu của phiếu vẫn cần được thiết kế, triển khai và kiểm thử riêng biệt.

**Ứng dụng trong đề tài:** TypeScript được sử dụng làm ngôn ngữ lập trình cho cả ứng dụng React Native và máy chủ Node.js. Trong ứng dụng di động, TypeScript hỗ trợ định nghĩa cấu trúc dữ liệu hiển thị, trạng thái giao diện, tham số điều hướng, biểu mẫu nhập liệu và kết quả trả về từ API.

Ở phía máy chủ, TypeScript được sử dụng để xây dựng các module nghiệp vụ, khai báo kiểu dữ liệu của yêu cầu và phản hồi API, tổ chức các hàm xử lý và tương tác với tầng truy cập cơ sở dữ liệu. Những đối tượng như phòng, hợp đồng, thành viên, phiếu báo phí, thanh toán và giao dịch ngân hàng cần được mô tả bằng các cấu trúc kiểu phù hợp.

### **2.2.4 Node.js**

**Mô tả:** Node.js là môi trường thực thi JavaScript phía máy chủ, cho phép xây dựng các chương trình hoạt động ngoài trình duyệt. Node.js sử dụng mô hình xử lý theo sự kiện, kết hợp cơ chế bất đồng bộ để thực hiện các thao tác vào/ra như truy cập tệp, kết nối mạng và trao đổi dữ liệu với những hệ thống bên ngoài.

Trong ứng dụng máy chủ, Node.js sử dụng event loop để điều phối các tác vụ và xử lý những sự kiện phát sinh. Các thao tác vào/ra có thể được thực hiện theo cơ chế không chặn, cho phép máy chủ tiếp tục xử lý những công việc khác trong thời gian chờ kết quả. Cơ chế này phù hợp với các hệ thống có nhiều yêu cầu trao đổi dữ liệu qua mạng và truy cập cơ sở dữ liệu.

**Ưu điểm:** Node.js có khả năng xử lý các thao tác vào/ra bất đồng bộ, phù hợp với những ứng dụng máy chủ thường xuyên tiếp nhận yêu cầu HTTP, truy vấn cơ sở dữ liệu và tương tác với dịch vụ bên ngoài. Khi được tổ chức phù hợp, cơ chế này giúp tận dụng tài nguyên trong thời gian chờ kết quả của các thao tác vào/ra.

Node.js còn có hệ sinh thái thư viện phong phú thông qua npm, hỗ trợ xây dựng API, xử lý dữ liệu, xác thực, kết nối cơ sở dữ liệu và tích hợp các dịch vụ liên quan. Việc sử dụng Node.js kết hợp TypeScript cũng tạo sự thống nhất về ngôn ngữ phát triển giữa máy chủ và ứng dụng di động.

Bên cạnh đó, Node.js phù hợp với mô hình backend nguyên khối có phân chia module nghiệp vụ. Các nhóm chức năng có thể được tổ chức thành những thành phần xử lý riêng nhưng vẫn được triển khai trong cùng một ứng dụng máy chủ, giúp hạn chế độ phức tạp về triển khai và giao tiếp giữa các dịch vụ.

**Nhược điểm:** Do JavaScript được điều phối qua event loop, những tác vụ tính toán đồng bộ kéo dài có thể làm chậm việc xử lý các yêu cầu khác. Vì vậy, các công việc tiêu tốn nhiều CPU hoặc xử lý đồng bộ không cần thiết phải được kiểm soát để tránh ảnh hưởng đến khả năng phản hồi của máy chủ.

Việc xử lý bất đồng bộ cũng yêu cầu quản lý cẩn thận các trường hợp lỗi, thời gian chờ và những thao tác phụ thuộc nhau. Nếu thiếu cơ chế xử lý phù hợp, hệ thống có thể gặp vấn đề khi kết nối cơ sở dữ liệu hoặc dịch vụ bên ngoài không phản hồi như mong đợi.

**Ứng dụng trong đề tài:** Node.js được lựa chọn làm môi trường thực thi cho backend của hệ thống quản lý nhà trọ. Máy chủ chịu trách nhiệm tiếp nhận yêu cầu từ ứng dụng di động, xác thực người dùng, kiểm tra quyền truy cập và xử lý các quy tắc nghiệp vụ trước khi trao đổi dữ liệu với cơ sở dữ liệu.

Những nghiệp vụ được xử lý tại backend bao gồm quản lý phòng và hợp đồng, tính tiền thuê, điện nước và dịch vụ, lập phiếu báo phí, xác nhận giao dịch, theo dõi công nợ, xử lý sự cố và thanh lý khi trả phòng.

Node.js cũng phục vụ việc kết nối những dịch vụ bên ngoài thuộc phạm vi hệ thống, bao gồm tiếp nhận thông tin biến động số dư để hỗ trợ đối chiếu giao dịch, yêu cầu gửi SMS OTP phục vụ xác minh hoặc khôi phục tài khoản và yêu cầu gửi thông báo đến thiết bị. Các thao tác này cần được tổ chức theo cơ chế bất đồng bộ phù hợp và có xử lý khi dịch vụ bên ngoài không khả dụng.

### **2.2.5 Express.js**

**Mô tả:** Express.js là framework phát triển ứng dụng web và API hoạt động trên Node.js. Express cung cấp các cơ chế định tuyến, middleware và xử lý yêu cầu – phản hồi HTTP, giúp nhà phát triển xây dựng các điểm truy cập API mà không phải tự triển khai toàn bộ những thao tác HTTP cơ bản.

Trong Express, mỗi tuyến xử lý có thể được gắn với phương thức HTTP như GET, POST, PUT, PATCH hoặc DELETE. Các middleware được sử dụng để thực hiện những công việc trước hoặc sau quá trình xử lý yêu cầu, chẳng hạn đọc dữ liệu gửi đến, kiểm tra điều kiện truy cập, ghi nhật ký hoặc xử lý lỗi.

**Ưu điểm:** Express.js có cấu trúc tương đối đơn giản và linh hoạt, phù hợp để xây dựng REST API phục vụ ứng dụng di động. Các tuyến API có thể được phân chia theo nhóm tài nguyên và chức năng, giúp tổ chức mã nguồn rõ ràng và thuận tiện khi mở rộng hoặc bảo trì.

Cơ chế middleware tạo điều kiện tách những trách nhiệm xử lý chung khỏi logic nghiệp vụ. Các thao tác như xác thực, kiểm tra quyền, kiểm tra dữ liệu đầu vào và xử lý lỗi có thể được tổ chức thành những thành phần sử dụng lại cho nhiều tuyến API khác nhau.

**Nhược điểm:** Express.js chỉ cung cấp những chức năng nền tảng cho ứng dụng HTTP và không áp đặt một kiến trúc nghiệp vụ hoàn chỉnh. Việc phân chia các lớp xử lý, tổ chức module, quản lý lỗi và xây dựng các quy tắc nghiệp vụ vẫn thuộc trách nhiệm của nhà phát triển.

Framework cũng không tự cung cấp đầy đủ các cơ chế xác thực, phân quyền, xác thực dữ liệu đầu vào hoặc bảo vệ API. Nếu chỉ xây dựng các tuyến xử lý mà không kiểm tra quyền truy cập đến từng đối tượng dữ liệu, hệ thống có thể phát sinh nguy cơ truy cập trái phép.

Ngoài ra, khi số lượng tuyến API tăng lên, mã nguồn có thể trở nên khó quản lý nếu không phân tách trách nhiệm giữa lớp tiếp nhận yêu cầu, lớp xử lý nghiệp vụ và lớp truy cập dữ liệu. Vì vậy, việc thiết kế cấu trúc backend nhất quán là cần thiết.

**Ứng dụng trong đề tài:** Express.js được sử dụng để xây dựng REST API phục vụ ứng dụng quản lý nhà trọ. Các API được tổ chức theo những nhóm nghiệp vụ như tài khoản, nhà trọ, phòng, dịch vụ, hợp đồng, chỉ số điện nước, phiếu báo phí, thanh toán, công nợ, sự cố, thu chi và thông báo.

Trong quá trình xử lý yêu cầu, Express hỗ trợ tổ chức các bước xác thực người dùng, kiểm tra dữ liệu đầu vào, xác định quyền thực hiện và chuyển yêu cầu đến thành phần xử lý nghiệp vụ tương ứng. Các thao tác đọc hoặc ghi dữ liệu phải được kiểm soát theo phạm vi nhà trọ và hợp đồng của người dùng đã xác thực.

Express còn được sử dụng để xây dựng những điểm tiếp nhận thông tin từ dịch vụ bên ngoài, chẳng hạn thông báo giao dịch ngân hàng. Các thông tin này phải được kiểm tra nguồn gửi và điều kiện hợp lệ trước khi xử lý đối chiếu và cập nhật dữ liệu tài chính. Hệ thống cung cấp API thông qua kết nối HTTPS theo cấu hình triển khai phù hợp.

### **2.2.6 MySQL**

**Mô tả:** MySQL là hệ quản trị cơ sở dữ liệu quan hệ sử dụng ngôn ngữ SQL để lưu trữ, truy vấn và quản lý dữ liệu. Thông tin được tổ chức thành các bảng gồm hàng và cột, có thể thiết lập quan hệ thông qua khóa chính, khóa ngoại và những ràng buộc dữ liệu phù hợp.

MySQL hỗ trợ các chức năng thao tác dữ liệu, quản lý chỉ mục và giao dịch. Với công cụ lưu trữ InnoDB, hệ quản trị cơ sở dữ liệu cung cấp cơ chế giao dịch, kiểm soát truy cập đồng thời và khả năng phục hồi, giúp quản lý những thao tác ghi dữ liệu có quan hệ phụ thuộc. Những đặc điểm này phù hợp với hệ thống cần duy trì tính nhất quán của dữ liệu hợp đồng, khoản phải thu và giao dịch thanh toán.

**Ưu điểm:** MySQL phù hợp với những hệ thống có dữ liệu được tổ chức theo các thực thể và quan hệ rõ ràng. Các đối tượng như nhà trọ, phòng, hợp đồng, thành viên, dịch vụ, phiếu báo phí và giao dịch thanh toán có thể được lưu trong những bảng riêng, liên kết bằng các khóa và ràng buộc cần thiết. Cách tổ chức này giúp hạn chế trùng lặp và hỗ trợ kiểm tra tính hợp lệ của quan hệ dữ liệu.

Một ưu điểm quan trọng là khả năng thực hiện giao dịch cơ sở dữ liệu. Với InnoDB, những thao tác liên quan có thể được đặt trong cùng một transaction để bảo đảm việc ghi dữ liệu thành công hoặc được hoàn tác theo điều kiện xử lý. Điều này hữu ích đối với các nghiệp vụ yêu cầu cập nhật đồng thời nhiều bản ghi có liên quan.

MySQL cũng cung cấp cơ chế chỉ mục, truy vấn và tổng hợp dữ liệu, hỗ trợ tra cứu hợp đồng, phiếu phí, giao dịch và lập thống kê theo những điều kiện xác định. Bên cạnh đó, việc sử dụng SQL tạo điều kiện kiểm tra và tối ưu các truy vấn trong quá trình phát triển.

**Nhược điểm:** Cơ sở dữ liệu quan hệ đòi hỏi thiết kế cấu trúc bảng và quan hệ phù hợp ngay từ đầu. Nếu việc chuẩn hóa dữ liệu, lựa chọn khóa hoặc thiết lập ràng buộc không hợp lý, hệ thống có thể gặp khó khăn khi mở rộng nghiệp vụ, truy vấn hoặc điều chỉnh cấu trúc dữ liệu.

Hiệu năng truy vấn cũng phụ thuộc vào cách xây dựng chỉ mục, quan hệ và điều kiện lọc. Những truy vấn kết hợp nhiều bảng hoặc xử lý lượng dữ liệu lớn có thể làm tăng thời gian phản hồi nếu không được tối ưu.

Mặc dù MySQL hỗ trợ giao dịch và ràng buộc dữ liệu, hệ quản trị cơ sở dữ liệu không tự hiểu các quy tắc nghiệp vụ của ứng dụng. Việc ngăn ghi nhận trùng thanh toán, kiểm soát quyền truy cập giữa các chủ trọ hoặc áp dụng đúng quy tắc tính phí vẫn cần được thiết kế bằng sự phối hợp giữa cấu trúc dữ liệu và logic xử lý tại máy chủ.

**Ứng dụng trong đề tài:** MySQL được lựa chọn làm hệ quản trị cơ sở dữ liệu tập trung cho ứng dụng quản lý nhà trọ. Cơ sở dữ liệu lưu trữ thông tin tài khoản, nhà trọ, phòng, dịch vụ, hợp đồng, thành viên hợp đồng, chỉ số điện nước, phiếu báo phí và chi tiết phiếu, thanh toán, giao dịch ngân hàng, sự cố, khoản thu chi và thông báo.

Do hệ thống phục vụ nhiều chủ trọ độc lập, cấu trúc dữ liệu phải cho phép xác định phạm vi sở hữu hoặc liên kết nghiệp vụ của từng bản ghi. Việc kết hợp quan hệ dữ liệu với kiểm tra quyền tại backend nhằm ngăn người dùng truy cập thông tin không thuộc phạm vi được cấp.

Đối với các nghiệp vụ tài chính, MySQL cung cấp cơ sở để lưu trữ các khoản phải thu, khoản tiền thực nhận và lịch sử điều chỉnh. Các thao tác như xác nhận thanh toán, cập nhật trạng thái đối chiếu giao dịch ngân hàng và thanh lý hợp đồng cần sử dụng transaction cùng những ràng buộc phù hợp nhằm duy trì tính toàn vẹn của dữ liệu.

### **2.2.7 Prisma ORM**

**Mô tả:** Prisma ORM là bộ công cụ Object-Relational Mapping hỗ trợ làm việc với cơ sở dữ liệu từ ứng dụng Node.js và TypeScript. Prisma cho phép mô tả mô hình dữ liệu, xác định các trường và quan hệ giữa những đối tượng thông qua Prisma Schema, sau đó tạo các thành phần truy cập dữ liệu tương ứng.

Prisma ORM bao gồm Prisma Client để thực hiện truy vấn với hỗ trợ kiểu dữ liệu, Prisma Migrate để quản lý quá trình thay đổi cấu trúc cơ sở dữ liệu và Prisma Studio để xem, kiểm tra dữ liệu trong quá trình phát triển. Prisma ORM 7 hỗ trợ kết nối với MySQL thông qua cơ chế cấu hình và bộ điều hợp trình điều khiển phù hợp.

**Ưu điểm:** Ưu điểm của Prisma ORM là khả năng thực hiện những thao tác truy vấn cơ sở dữ liệu bằng API có hỗ trợ kiểu dữ liệu TypeScript. Prisma Client được tạo dựa trên mô hình dữ liệu, giúp nhà phát triển sử dụng các phương thức truy vấn, điều kiện lọc và quan hệ phù hợp với cấu trúc đã khai báo.

Prisma Schema tạo ra một vị trí tập trung để mô tả các mô hình và quan hệ dữ liệu. Kết hợp với Prisma Migrate, nhà phát triển có thể quản lý những thay đổi cấu trúc cơ sở dữ liệu theo từng phiên bản, tạo điều kiện theo dõi và đồng bộ giữa mô hình dữ liệu trong mã nguồn với cơ sở dữ liệu thực tế.

Ngoài ra, Prisma Client hỗ trợ thực hiện transaction cho những thao tác đọc và ghi có liên quan. Khả năng này phù hợp với các nghiệp vụ yêu cầu nhiều thao tác cập nhật phải được xử lý như một đơn vị thống nhất, chẳng hạn ghi nhận khoản thanh toán và cập nhật trạng thái của báo chuyển khoản hoặc giao dịch ngân hàng liên quan.

**Nhược điểm:** Prisma ORM tạo thêm một tầng trung gian giữa mã nguồn ứng dụng và cơ sở dữ liệu. Nếu sử dụng truy vấn không phù hợp, chẳng hạn truy xuất quá nhiều dữ liệu hoặc thực hiện nhiều truy vấn không cần thiết, hiệu năng vẫn có thể bị ảnh hưởng. Do đó, nhà phát triển phải kiểm tra các truy vấn quan trọng và tối ưu khi cần thiết.

Một số truy vấn phức tạp hoặc thao tác đặc thù của hệ quản trị cơ sở dữ liệu có thể cần sử dụng SQL trực tiếp. Việc thay đổi Prisma Schema cũng phải được xem xét cẩn thận để tránh ảnh hưởng dữ liệu đã tồn tại khi thực hiện migration.

Bên cạnh đó, Prisma ORM không tự bảo đảm tính đúng đắn của các quy tắc nghiệp vụ hoặc kiểm soát quyền truy cập đến từng bản ghi. Các điều kiện về trạng thái hợp đồng, giới hạn số tiền thanh toán, chống ghi nhận giao dịch trùng và phân tách dữ liệu giữa nhiều chủ trọ vẫn phải được kiểm soát tại các lớp xử lý phù hợp.

**Ứng dụng trong đề tài:** Prisma ORM 7 được lựa chọn làm công cụ hỗ trợ truy cập cơ sở dữ liệu MySQL từ backend Node.js và Express.js. Các mô hình dữ liệu được xác định dựa trên những thực thể nghiệp vụ như tài khoản, nhà trọ, phòng, hợp đồng, thành viên, dịch vụ, phiếu báo phí, giao dịch thanh toán và công nợ.

Prisma Client được sử dụng để thực hiện các thao tác tạo, đọc, cập nhật và truy vấn dữ liệu theo các điều kiện nghiệp vụ. Prisma Migrate hỗ trợ quản lý thay đổi cấu trúc cơ sở dữ liệu trong quá trình phát triển khi các mô hình được hoàn thiện hoặc điều chỉnh.

Đối với các thao tác tài chính có nhiều bước xử lý liên quan, Prisma hỗ trợ tổ chức transaction nhằm bảo đảm các thao tác ghi dữ liệu được thực hiện nhất quán. Chẳng hạn, khi một khoản thanh toán được xác nhận hợp lệ, hệ thống cần ghi nhận khoản tiền thực nhận và cập nhật trạng thái của báo chuyển khoản hoặc giao dịch ngân hàng liên quan theo cùng một quy trình xử lý; số đã trả của phiếu không được lưu riêng mà được tính lại từ các thanh toán đã xác nhận. Tuy nhiên, việc bảo đảm một giao dịch chỉ được ghi nhận một lần, kiểm tra quyền theo nhà trọ và duy trì tính đúng đắn của công nợ vẫn phải được thiết kế bằng các quy tắc nghiệp vụ cùng ràng buộc dữ liệu phù hợp.

## **2.3 PHÂN TÍCH YÊU CẦU** 

### **2.3.1 Các quy trình, nghiệp vụ** 

##### 2.3.1.1 Quy trình đăng ký tài khoản Chủ trọ

Quy trình đăng ký bắt đầu khi người dùng lựa chọn chức năng đăng ký tài khoản Chủ trọ trên ứng dụng. Người dùng nhập họ tên, số điện thoại, mật khẩu và xác nhận mật khẩu. Hệ thống kiểm tra tính hợp lệ của thông tin (họ tên không được để trống) và sự tồn tại của số điện thoại. Nếu thông tin không hợp lệ, hệ thống hiển thị thông báo để người dùng điều chỉnh. Nếu số điện thoại đã có tài khoản mang vai trò Chủ trọ, hệ thống thông báo và hướng dẫn người dùng đăng nhập. Nếu số điện thoại đã có tài khoản Khách thuê nhưng chưa có vai trò Chủ trọ, người dùng nhập mật khẩu hiện tại; khi mật khẩu đúng, nếu số điện thoại của tài khoản chưa được xác minh thì hệ thống gửi mã OTP qua SMS và yêu cầu người dùng xác minh như ở bước xác minh bên dưới. Sau khi mật khẩu đúng và số điện thoại đã được xác minh, hệ thống bổ sung vai trò Chủ trọ cho tài khoản đó, giữ nguyên mật khẩu, họ tên đã lưu và vai trò Khách thuê. Nếu số điện thoại chưa được đăng ký, hệ thống gửi mã xác minh OTP qua SMS đến số điện thoại đã cung cấp. Người dùng nhập mã OTP để xác minh. Trường hợp mã không chính xác, hệ thống thông báo và cho phép người dùng nhập lại nếu mã còn hiệu lực hoặc yêu cầu gửi mã mới khi cần thiết. Khi xác minh thành công, hệ thống tạo tài khoản với vai trò Chủ trọ và cho phép người dùng tiếp tục tạo nhà trọ đầu tiên.

##### 2.3.1.2 Quy trình đăng nhập tài khoản

Quy trình đăng nhập bắt đầu khi người dùng chọn chức năng Đăng nhập trên màn hình chào. Người dùng nhập số điện thoại và mật khẩu, sau đó hệ thống tiến hành kiểm tra thông tin xác thực. Nếu thông tin không hợp lệ, hệ thống hiển thị thông báo lỗi và yêu cầu người dùng nhập lại. Nếu thông tin hợp lệ, hệ thống kiểm tra trạng thái xác minh số điện thoại của tài khoản. Trường hợp số điện thoại chưa được xác minh, hệ thống gửi mã OTP qua SMS và yêu cầu người dùng xác minh. Nếu mã không hợp lệ, hệ thống thông báo và cho phép nhập lại hoặc yêu cầu gửi mã mới khi cần thiết. Khi số điện thoại đã được xác minh hoặc quá trình xác minh hoàn tất, hệ thống cấp thông tin xác thực cho thiết bị, ghi nhận mã thiết bị nhận thông báo (nếu có) và xác định giao diện cần mở. Tài khoản chỉ có một vai trò thì vào thẳng giao diện của vai trò đó. Tài khoản có cả hai vai trò Chủ trọ và Khách thuê thì vào giao diện của vai trò đã dùng gần nhất trên thiết bị; nếu thiết bị chưa có thông tin này, hệ thống mở giao diện Chủ trọ. Tài khoản có cả hai vai trò (tài khoản có vai trò Chủ trọ, tức laChuTro bằng true, đồng thời là thành viên chưa rời của ít nhất một hợp đồng, kể cả hợp đồng đã thanh lý để xem lịch sử) có thể đổi giao diện bất kỳ lúc nào bằng nút “Chuyển vai trò” trong mục “Tôi” mà không phải đăng nhập lại; ứng dụng ghi nhớ vai trò vừa chọn trên thiết bị. Việc chuyển vai trò chỉ đổi giao diện hiển thị; quyền truy cập dữ liệu luôn được kiểm tra theo dữ liệu của tài khoản: Chủ trọ chỉ truy cập các nhà trọ do mình sở hữu, Khách thuê chỉ truy cập các hợp đồng mà mình là thành viên.

##### 2.3.1.3 Quy trình đăng xuất tài khoản

Quy trình đăng xuất bắt đầu khi người dùng truy cập mục “Tôi” và chọn chức năng “Đăng xuất”. Hệ thống xóa mã thiết bị nhận thông báo của tài khoản trên máy chủ để điện thoại không còn nhận thông báo đẩy của tài khoản này, và xóa thông tin xác thực đã lưu trên thiết bị. Máy chủ không lưu phiên đăng nhập; thông tin xác thực chỉ mất hiệu lực trên thiết bị khi bị xóa hoặc khi hết hạn. Sau khi hoàn tất, hệ thống chuyển người dùng về màn hình chào, nơi người dùng có thể đăng nhập lại hoặc đăng ký tài khoản Chủ trọ.

##### 2.3.1.4 Quy trình quên mật khẩu

Quy trình quên mật khẩu bắt đầu khi người dùng chọn chức năng “Quên mật khẩu” trên màn hình đăng nhập và nhập số điện thoại đã đăng ký. Hệ thống kiểm tra số điện thoại có tài khoản hay không; nếu không có, hệ thống thông báo không tìm thấy tài khoản. Nếu có, hệ thống gửi mã OTP qua SMS đến số điện thoại này. Người dùng nhập mã OTP để xác minh. Nếu mã không chính xác, hệ thống thông báo và cho phép nhập lại; nếu mã hết hiệu lực, người dùng có thể yêu cầu gửi mã mới. Khi xác minh thành công, người dùng nhập mật khẩu mới và xác nhận mật khẩu. Hệ thống kiểm tra tính hợp lệ, cập nhật mật khẩu và chuyển người dùng về màn hình đăng nhập. Số điện thoại đăng nhập là phương thức khôi phục duy nhất; trường hợp người dùng không còn sử dụng được số điện thoại này nằm ngoài phạm vi xử lý của ứng dụng.

##### 2.3.1.5 Quy trình đổi mật khẩu

Quy trình đổi mật khẩu bắt đầu khi người dùng truy cập mục “Tôi”, chọn “Thông tin tài khoản” và lựa chọn chức năng “Đổi mật khẩu”. Người dùng nhập mật khẩu hiện tại, mật khẩu mới và xác nhận mật khẩu mới. Hệ thống kiểm tra tính chính xác của mật khẩu hiện tại, tính hợp lệ của mật khẩu mới và sự trùng khớp giữa hai trường mật khẩu mới. Nếu thông tin không hợp lệ, hệ thống hiển thị thông báo lỗi và yêu cầu người dùng nhập lại. Nếu thông tin hợp lệ, hệ thống cập nhật mật khẩu mới và hiển thị thông báo đổi mật khẩu thành công.

##### 2.3.1.6 Quy trình cập nhật thông tin tài khoản

Quy trình cập nhật thông tin tài khoản bắt đầu khi người dùng truy cập mục “Tôi” và chọn “Thông tin tài khoản”. Hệ thống hiển thị thông tin hiện tại gồm họ tên và số điện thoại đăng nhập. Người dùng chỉnh sửa họ tên và chọn “Lưu”. Hệ thống kiểm tra tính hợp lệ của dữ liệu. Nếu họ tên bị bỏ trống hoặc không hợp lệ, hệ thống hiển thị thông báo lỗi và yêu cầu người dùng nhập lại. Nếu dữ liệu hợp lệ, hệ thống lưu thông tin mới và hiển thị thông báo cập nhật thành công. Số điện thoại là thông tin định danh dùng để đăng nhập nên không được chỉnh sửa.

##### 2.3.1.7 Quy trình thiết lập tài khoản ngân hàng nhận tiền

Quy trình thiết lập tài khoản ngân hàng nhận tiền bắt đầu khi Chủ trọ mở mục “Tôi” và chọn “Tài khoản nhận tiền”. Mỗi Chủ trọ khai báo một tài khoản nhận tiền duy nhất, dùng chung cho tất cả nhà trọ của mình. Do đây là thông tin nhạy cảm, hệ thống yêu cầu Chủ trọ nhập mật khẩu hiện tại. Nếu mật khẩu không đúng, hệ thống thông báo và yêu cầu nhập lại. Nếu mật khẩu đúng, Chủ trọ chọn ngân hàng, nhập số tài khoản và tên chủ tài khoản. Hệ thống kiểm tra các trường bắt buộc và định dạng dữ liệu. Nếu dữ liệu không hợp lệ, hệ thống hiển thị thông báo lỗi để Chủ trọ điều chỉnh. Do ứng dụng không kết nối trực tiếp với ngân hàng, hệ thống hiển thị lại toàn bộ thông tin để Chủ trọ đối chiếu trước khi xác nhận. Sau khi Chủ trọ xác nhận, hệ thống lưu tài khoản nhận tiền cho Chủ trọ và thông báo thành công. Thông tin này được điền sẵn vào mã VietQR khi Khách thuê của bất kỳ nhà trọ nào của Chủ trọ thanh toán; tiền được chuyển trực tiếp vào tài khoản của Chủ trọ, ứng dụng không giữ tiền.

##### 2.3.1.8 Quy trình kết nối dịch vụ thông báo biến động số dư

Quy trình kết nối dịch vụ thông báo biến động số dư bắt đầu khi Chủ trọ đã đăng ký dịch vụ này bên ngoài ứng dụng, mở mục “Tôi” và chọn “Kết nối thông báo biến động số dư”. Hệ thống kiểm tra Chủ trọ đã có tài khoản ngân hàng nhận tiền; nếu chưa có, hệ thống yêu cầu thiết lập trước. Tiếp theo, hệ thống yêu cầu nhập mật khẩu hiện tại; nếu mật khẩu không đúng, hệ thống thông báo và yêu cầu nhập lại. Khi xác thực thành công, hệ thống tạo và hiển thị thông tin kết nối dành riêng cho Chủ trọ, gồm địa chỉ tiếp nhận thông báo và khóa xác thực. Chủ trọ khai báo thông tin này tại dịch vụ thông báo biến động số dư rồi chọn “Hoàn tất”. Hệ thống lưu cấu hình kết nối của Chủ trọ, áp dụng cho mọi nhà trọ của Chủ trọ, và bắt đầu tiếp nhận thông báo giao dịch. Việc đối chiếu tự động chỉ được thực hiện đối với thông báo đã được xác thực hợp lệ; cách xác thực thông báo được trình bày tại phần thiết kế xử lý. Khi không còn nhu cầu, Chủ trọ chọn “Ngắt kết nối” và xác thực lại bằng mật khẩu; hệ thống vô hiệu hóa khóa xác thực và các khoản chuyển khoản sau đó được xác nhận thủ công. Trong toàn bộ quy trình, ứng dụng không đăng nhập hoặc truy cập tài khoản ngân hàng của Chủ trọ.

##### 2.3.1.9 Quy trình thêm và cập nhật nhà trọ

Quy trình thêm và cập nhật nhà trọ bắt đầu sau khi Chủ trọ đăng ký tài khoản thành công hoặc khi Chủ trọ mở danh sách “Nhà trọ của tôi”. Nếu tài khoản chưa có nhà trọ nào, hệ thống yêu cầu tạo nhà trọ đầu tiên. Khi Chủ trọ chọn “Thêm nhà trọ” hoặc chọn một nhà trọ để cập nhật, Chủ trọ nhập tên nhà trọ, địa chỉ, ngày dự kiến lập phiếu báo phí hằng tháng và số ngày cho phép thanh toán, trong đó số ngày cho phép thanh toán được đề xuất mặc định là 5 ngày. Hệ thống kiểm tra dữ liệu: tên và địa chỉ không được bỏ trống, tên nhà trọ không trùng với nhà trọ khác của cùng Chủ trọ, ngày dự kiến lập phiếu nằm trong khoảng từ ngày 1 đến ngày 28, số ngày cho phép thanh toán là số nguyên dương. Nếu dữ liệu không hợp lệ, hệ thống hiển thị thông báo lỗi. Nếu hợp lệ, hệ thống lưu thông tin và thông báo thành công. Khi Chủ trọ có từ hai nhà trọ trở lên, ứng dụng hiển thị ô chọn nhà trọ đang làm việc ở đầu màn hình; các danh sách phòng, dịch vụ, hợp đồng, chỉ số, phiếu báo phí, công nợ, sự cố, thu chi và thông báo chỉ hiển thị dữ liệu của nhà trọ đang chọn. Mỗi nhà trọ được cập nhật riêng; ứng dụng không hỗ trợ sửa đồng loạt nhiều nhà trọ. Ngày dự kiến lập phiếu chỉ là mốc để hệ thống chuẩn bị phiếu nháp, không quyết định kỳ thuê. Việc thay đổi hai thông số này chỉ áp dụng cho các phiếu chưa phát hành; phiếu đã phát hành giữ nguyên hạn thanh toán đã lưu.

##### 2.3.1.10 Quy trình thêm phòng

Quy trình thêm phòng bắt đầu khi Chủ trọ truy cập mục “Phòng” của nhà trọ đang làm việc và chọn “Thêm phòng”. Chủ trọ dùng chung một màn hình để thêm một phòng hoặc nhiều phòng có thông tin giống nhau. Chủ trọ nhập tên phòng, khu hoặc dãy nếu có, diện tích nếu có, số người ở tối đa, giá thuê tháng, ghi chú nếu có và số lượng phòng cần tạo. Khi số lượng lớn hơn một, tên phòng được hiểu là tên gốc và hệ thống tự đánh số các phòng liên tiếp bắt đầu từ 1; ví dụ tên gốc “Phòng” và số lượng 10 tạo ra các phòng từ “Phòng 1” đến “Phòng 10”. Sau khi Chủ trọ chọn “Lưu”, hệ thống tạo danh sách phòng theo số lượng và kiểm tra: tên phòng không bỏ trống, không trùng với phòng đã có trong cùng nhà trọ, số lượng và số người ở tối đa là số nguyên lớn hơn hoặc bằng một, diện tích nếu nhập là số dương và giá thuê tháng là số không âm. Nếu có dữ liệu không hợp lệ, hệ thống chỉ rõ lỗi và tên phòng bị trùng nếu có, chưa lưu phòng nào để Chủ trọ sửa lại. Nếu toàn bộ hợp lệ, hệ thống tạo các phòng với trạng thái Trống và cập nhật danh sách phòng. Sau khi tạo, từng phòng được chỉnh sửa riêng theo quy trình cập nhật phòng. Khu hoặc dãy chỉ là thông tin để sắp xếp và lọc phòng, không phải một danh mục được quản lý riêng.

##### 2.3.1.11 Quy trình cập nhật, đánh dấu giữ chỗ và tạm ngừng sử dụng phòng

Quy trình bắt đầu khi Chủ trọ chọn một phòng trong danh sách và chọn “Chỉnh sửa”, “Đánh dấu giữ chỗ” hoặc “Tạm ngừng sử dụng”. Khi chỉnh sửa, Chủ trọ cập nhật tên phòng, khu hoặc dãy, diện tích, số người ở tối đa, giá thuê tháng hoặc ghi chú; hệ thống kiểm tra dữ liệu, hiển thị thông báo lỗi nếu không hợp lệ và lưu thông tin nếu hợp lệ. Giá thuê mới của phòng không tự thay đổi giá thuê đã thỏa thuận trong hợp đồng đang có hiệu lực. Khi khách đã hẹn thuê một phòng đang Trống, Chủ trọ có thể chọn “Đánh dấu giữ chỗ” và nhập ghi chú giữ chỗ như tên khách, số điện thoại, ngày hẹn nhận phòng (lưu riêng với ghi chú đặc điểm của phòng); hệ thống chuyển phòng sang trạng thái Đã giữ chỗ. Việc nhận và hoàn tiền giữ chỗ do hai bên tự thỏa thuận ngoài ứng dụng; hệ thống không lưu số tiền này. Chủ trọ có thể chọn “Bỏ giữ chỗ” để phòng trở về trạng thái Trống và ghi chú giữ chỗ được xóa. Khi Chủ trọ chọn tạm ngừng sử dụng, hệ thống kiểm tra phòng đang ở trạng thái Trống. Nếu không đáp ứng, hệ thống từ chối và nêu rõ lý do. Nếu đáp ứng, hệ thống chuyển phòng sang trạng thái Tạm ngừng sử dụng; trong thời gian này phòng không nhận hợp đồng mới. Khi phòng sẵn sàng trở lại, Chủ trọ chọn “Mở lại” để hệ thống chuyển phòng về trạng thái Trống. Trạng thái Đang thuê chỉ thay đổi theo nghiệp vụ lập hợp đồng và thanh lý hợp đồng; Chủ trọ không được tự chuyển phòng đang thuê sang Trống.

##### 2.3.1.12 Quy trình tra cứu phòng theo trạng thái

Quy trình tra cứu phòng bắt đầu khi Chủ trọ truy cập mục “Phòng”. Hệ thống hiển thị danh sách phòng của nhà trọ đang làm việc, sắp xếp theo khu hoặc dãy, kèm trạng thái hiện tại của mỗi phòng là Trống, Đã giữ chỗ, Đang thuê hoặc Tạm ngừng sử dụng. Chủ trọ có thể lọc theo trạng thái, lọc theo khu hoặc dãy, hoặc nhập tên phòng để tìm kiếm. Hệ thống cập nhật danh sách theo điều kiện đã chọn; nếu không có phòng phù hợp, hệ thống hiển thị thông báo không tìm thấy kết quả. Khi Chủ trọ chọn một phòng, hệ thống hiển thị thông tin chi tiết gồm thông tin phòng, ghi chú giữ chỗ hoặc hợp đồng đang gắn với phòng nếu có, cùng các thao tác phù hợp với trạng thái hiện tại. Hệ thống chỉ hiển thị dữ liệu thuộc các nhà trọ của Chủ trọ đang đăng nhập.

##### 2.3.1.13 Quy trình khai báo dịch vụ, đơn giá và phương pháp tính

Quy trình khai báo dịch vụ bắt đầu khi Chủ trọ truy cập mục “Dịch vụ” của nhà trọ đang làm việc và chọn “Thêm dịch vụ”. Danh mục dịch vụ được khai báo riêng cho từng nhà trọ và dùng chung cho mọi phòng, mọi hợp đồng của nhà trọ đó. Chủ trọ chọn loại khoản phí là điện, nước hoặc dịch vụ khác, nhập tên dịch vụ, chọn phương pháp tính, nhập đơn giá và đơn vị tính. Hệ thống hỗ trợ ba phương pháp tính: theo chỉ số công tơ, áp dụng cho điện và nước; theo số suất, áp dụng cho nước tính theo người và các dịch vụ tính theo người hoặc theo số lượng như giữ xe; theo mức cố định mỗi tháng cho phòng, áp dụng cho nước khoán và các dịch vụ như rác, wifi. Hệ thống kiểm tra tên dịch vụ không bỏ trống và không trùng trong nhà trọ, đơn giá là số không âm và phương pháp tính phù hợp với loại khoản phí, trong đó điện chỉ tính theo chỉ số công tơ; mỗi nhà trọ chỉ được có tối đa một dịch vụ điện đang dùng và tối đa một dịch vụ nước tính theo chỉ số công tơ đang dùng. Nếu dữ liệu không hợp lệ, hệ thống hiển thị thông báo lỗi để Chủ trọ điều chỉnh. Nếu hợp lệ, hệ thống lưu dịch vụ với đơn giá hiện hành. Dịch vụ nào áp dụng cho khách nào được Chủ trọ chọn khi lập hoặc cập nhật hợp đồng; đối với khoản tính theo số suất, số suất được ghi theo thỏa thuận của từng hợp đồng, không mặc nhiên bằng số người cư trú.

##### 2.3.1.14 Quy trình cập nhật đơn giá và ngừng sử dụng dịch vụ

Quy trình bắt đầu khi Chủ trọ chọn một dịch vụ đã khai báo của nhà trọ đang làm việc và chọn “Cập nhật đơn giá” hoặc “Ngừng sử dụng”. Khi cập nhật đơn giá, Chủ trọ nhập đơn giá mới. Hệ thống kiểm tra đơn giá là số không âm; nếu không hợp lệ, hệ thống hiển thị thông báo lỗi. Nếu hợp lệ, hệ thống thay đơn giá hiện hành của dịch vụ. Đơn giá mới chỉ được dùng cho các phiếu báo phí lập sau thời điểm cập nhật; phiếu đã lập không bị ảnh hưởng vì đơn giá đã được lưu trong từng dòng chi tiết của phiếu. Hệ thống không lưu bảng lịch sử đơn giá theo ngày hiệu lực. Khi Chủ trọ chọn ngừng sử dụng, hệ thống chuyển dịch vụ sang trạng thái ngừng sử dụng: dịch vụ không còn được chọn khi lập hợp đồng mới và không được tính vào các phiếu lập sau thời điểm này, nhưng vẫn được giữ lại để tra cứu các phiếu cũ. Việc thêm hoặc bỏ dịch vụ cho một hợp đồng cụ thể được thực hiện trong quy trình gia hạn và điều chỉnh hợp đồng.

##### 2.3.1.15 Quy trình lập hợp đồng

Quy trình lập hợp đồng bắt đầu sau khi hai bên đã ký hợp đồng ngoài ứng dụng và Chủ trọ chọn một phòng đang ở trạng thái Trống hoặc Đã giữ chỗ rồi chọn “Lập hợp đồng”. Chủ trọ nhập ngày bắt đầu, ngày kết thúc, giá thuê tháng đã thỏa thuận, tiền cọc và ngày nhận cọc, các dịch vụ áp dụng kèm số suất đối với dịch vụ tính theo số suất, chỉ số điện nước ban đầu của từng khoản điện, nước tính theo công tơ, điều khoản khác nếu có và hình ảnh chứng từ đã ký. Chủ trọ có thể ghi thêm hiện trạng phòng khi nhận phòng (tài sản, nội thất, số lượng chìa khóa) và đính kèm hình ảnh; các thông tin này không bắt buộc và Khách thuê xem được trên ứng dụng. Chủ trọ nhập danh sách thành viên gồm họ tên, số điện thoại nếu có, và có thể bổ sung ngày sinh, số căn cước công dân hoặc hộ chiếu, quê quán; Chủ trọ chọn đúng một thành viên làm người đứng tên. Người đứng tên là người đại diện chịu trách nhiệm theo hợp đồng; mọi thành viên có tài khoản đều nhận phiếu báo phí và có thể thanh toán cho phòng. Ngày bắt đầu có thể ở quá khứ khi khách đã ở trước khi Chủ trọ bắt đầu dùng ứng dụng. Khi ngày bắt đầu thuộc tháng trước tháng nhập hợp đồng, chỉ số điện nước ban đầu là chỉ số đọc vào ngày nhập hợp đồng; hệ thống không lập phiếu cho tháng nhập hợp đồng và các tháng trước đó, nên phiếu đầu tiên trên ứng dụng là phiếu của tháng kế tiếp, gồm tiền phòng đầy đủ, dịch vụ và tiền điện nước tính từ chỉ số ban đầu. Khoản khách còn nợ tính đến hết tháng nhập hợp đồng (nếu có) không được nhập khi lập hợp đồng; Chủ trọ ghi khoản này bằng một dòng điều chỉnh “Công nợ tồn trước khi dùng ứng dụng” trên phiếu đầu tiên khi kiểm tra phiếu nháp. Ví dụ, hợp đồng bắt đầu từ tháng 5 và được nhập ngày 20/11 thì phiếu đầu tiên là phiếu tháng 12. Khi ngày bắt đầu thuộc tháng nhập hợp đồng (khách mới nhận phòng), chỉ số điện nước ban đầu là chỉ số lúc khách nhận phòng, và hệ thống lập phiếu của tháng bắt đầu hợp đồng như quy định ở mục 2.3.1.18, kể cả khi Chủ trọ nhập hợp đồng chậm vài ngày so với ngày khách nhận phòng; nếu ngày lập phiếu của tháng đó đã qua, Chủ trọ dùng chức năng “Lập phiếu báo phí” cho hợp đồng. Ngày bắt đầu hợp đồng không được sau ngày hiện tại; khách hẹn nhận phòng vào ngày sau thì Chủ trọ dùng “Đánh dấu giữ chỗ” ở mục 2.3.1.11 và lập hợp đồng khi khách nhận phòng. Hệ thống kiểm tra dữ liệu bắt buộc, ngày bắt đầu không sau ngày hiện tại, ngày kết thúc sau ngày bắt đầu, hợp đồng có đúng một người đứng tên, các số tiền và chỉ số không âm, chỉ số ban đầu có đủ cho mọi khoản tính theo công tơ, và phòng không có hợp đồng khác còn hiệu lực. Nếu số thành viên vượt quá số người ở tối đa của phòng, hệ thống hiển thị cảnh báo để Chủ trọ xác nhận. Nếu dữ liệu không hợp lệ, hệ thống hiển thị thông báo lỗi. Nếu hợp lệ, hệ thống lưu hợp đồng ở trạng thái đang hiệu lực, ghi nhận tiền cọc là tiền cọc đang giữ và không tính vào doanh thu, lưu chỉ số điện nước ban đầu thành một lần ghi chỉ số đã chốt của phòng, chuyển phòng sang trạng thái Đang thuê, xóa ghi chú giữ chỗ của phòng nếu có và thực hiện tạo hoặc liên kết tài khoản cho các thành viên có số điện thoại. Hệ thống chỉ thu tiền theo chu kỳ hằng tháng.

##### 2.3.1.16 Quy trình tạo và liên kết tài khoản Khách thuê

Quy trình tạo và liên kết tài khoản Khách thuê được hệ thống thực hiện khi Chủ trọ lưu hợp đồng hoặc bổ sung thành viên vào hợp đồng. Với từng thành viên, hệ thống kiểm tra thành viên có số điện thoại hay không. Thành viên không có số điện thoại chỉ được ghi nhận là người cư trú và không có tài khoản. Với thành viên có số điện thoại, hệ thống kiểm tra số điện thoại đã có tài khoản hay chưa. Nếu chưa có, hệ thống tạo tài khoản mới với vai trò Khách thuê, sinh mật khẩu ban đầu, liên kết tài khoản với hợp đồng và hiển thị thông tin đăng nhập để Chủ trọ gửi cho khách thông qua chức năng chia sẻ của thiết bị. Nếu số điện thoại đã có tài khoản, hệ thống thông báo cho Chủ trọ, liên kết tài khoản hiện có với thành viên hợp đồng (tài khoản từ đó có quyền truy cập với vai trò Khách thuê đối với hợp đồng này); hệ thống không tạo tài khoản trùng, không thay đổi mật khẩu và giữ nguyên quyền Chủ trọ nếu có. Ở lần đăng nhập đầu tiên, tài khoản mới phải xác minh số điện thoại bằng mã OTP qua SMS; việc đổi mật khẩu ban đầu là tùy chọn. Chủ trọ không đặt lại mật khẩu của khách thuê; khi quên mật khẩu, khách thuê tự thực hiện quy trình quên mật khẩu.

##### 2.3.1.17 Quy trình ghi nhận và chốt chỉ số điện nước

Quy trình ghi nhận chỉ số bắt đầu khi Chủ trọ đọc công tơ thực tế, truy cập mục “Chỉ số điện nước” của nhà trọ đang làm việc và chọn kỳ ghi cùng phòng cần nhập. Chỉ số được ghi vào cuối mỗi tháng; chỉ số của kỳ K là chỉ số công tơ đọc vào cuối tháng K và là căn cứ tính điện nước của tháng K trên phiếu báo phí kỳ K+1, nên cần được chốt trước ngày lập phiếu của tháng K+1. Hệ thống hiển thị chỉ số đã chốt của lần ghi trước. Chủ trọ nhập chỉ số mới và đính kèm hình ảnh đối với những khoản điện, nước đang áp dụng phương pháp tính theo công tơ. Khoản nước tính theo số suất hoặc mức cố định không yêu cầu nhập chỉ số. Hệ thống so sánh với chỉ số lần trước. Nếu chỉ số mới nhỏ hơn chỉ số cũ, hệ thống từ chối và yêu cầu kiểm tra lại. Sau khi kiểm tra, Chủ trọ chọn “Chốt chỉ số”. Hệ thống lưu chỉ số đã chốt cùng hình ảnh. Chỉ số đã chốt là căn cứ tính tiền điện nước của kỳ và được hiển thị cho Khách thuê của phòng. Chỉ số đã chốt chỉ được sửa khi chưa có phiếu báo phí đã phát hành nào có dòng điện, nước ghi nhận lần ghi chỉ số đó; mỗi lần sửa được ghi nhật ký thay đổi. Khách thuê không gửi phản hồi chỉ số trên ứng dụng; khi có ý kiến khác, khách trao đổi trực tiếp với Chủ trọ. Nghiệp vụ thay công tơ không thuộc phạm vi đề tài.

##### 2.3.1.18 Quy trình lập phiếu báo phí nháp

Quy trình lập phiếu báo phí nháp được hệ thống thực hiện khi đến ngày dự kiến lập phiếu của từng nhà trọ, hoặc khi Chủ trọ chọn “Lập phiếu báo phí” cho một hợp đồng. Mỗi phiếu thuộc một hợp đồng và một kỳ tháng M; mỗi hợp đồng chỉ có một phiếu thường cho mỗi kỳ. Với mỗi hợp đồng còn hiệu lực, hệ thống tạo các dòng chi tiết của phiếu; chỉ các dịch vụ đang áp dụng cho hợp đồng và có trạng thái Đang dùng mới được tạo dòng, dịch vụ đã Ngừng không được tính. Dòng tiền phòng (thu trước): tháng đầy đủ bằng giá thuê tháng của hợp đồng; phiếu của tháng bắt đầu hợp đồng, khi ngày bắt đầu nằm giữa tháng, bằng số ngày tính phí, từ ngày bắt đầu đến hết tháng và tính cả hai đầu, nhân với giá thuê tháng chia 30, kết quả làm tròn một lần đến 1.000 đồng gần nhất. Dòng tiền phòng kỳ lẻ này lưu số lượng là 1, đơn giá và số tiền đều là số tiền đã làm tròn; cách tính (số ngày × giá thuê tháng / 30) được ghi ở nội dung của dòng. Dịch vụ tính theo số suất và dịch vụ cố định vẫn thu đủ tháng, không tính lẻ theo ngày; Chủ trọ có thể điều chỉnh trên phiếu nháp. Dòng dịch vụ tính theo số suất bằng đơn giá nhân số suất ghi trên hợp đồng; dòng dịch vụ cố định bằng đơn giá; cả hai thu trước theo tháng M. Dòng điện và nước theo công tơ (thu sau, của tháng M−1): hệ thống lấy chỉ số chốt cuối tháng M−1; nếu đã có, số tiền bằng chỉ số này trừ chỉ số đã tính ở phiếu đã phát hành gần nhất (hoặc chỉ số ban đầu ghi khi lập chính hợp đồng này nếu chưa có phiếu nào tính điện nước) rồi nhân với đơn giá hiện hành; mỗi dòng điện hoặc nước lưu mã lần ghi chỉ số được dùng, chỉ số cũ và chỉ số mới tại thời điểm lập; nếu chưa có, dòng này chưa được tính và phiếu được đánh dấu thiếu chỉ số. Phiếu của tháng bắt đầu hợp đồng không có dòng điện nước; điện nước từ chỉ số ban đầu đến cuối tháng đó được tính ở phiếu tháng kế tiếp. Với hợp đồng có ngày bắt đầu thuộc tháng trước tháng nhập hợp đồng, hệ thống không lập phiếu cho tháng nhập hợp đồng và các tháng trước đó (mục 2.3.1.15). Hệ thống thêm một dòng cho mỗi sự cố đã Hoàn tất có chi phí do Khách thuê chịu mà chưa được tính vào phiếu nào. Mỗi dòng lưu tên khoản, số lượng, đơn giá tại thời điểm lập và số tiền, nên việc thay đổi đơn giá về sau không làm thay đổi phiếu. Hệ thống tính tổng, lưu phiếu ở trạng thái nháp và thông báo để Chủ trọ kiểm tra.

##### 2.3.1.19 Quy trình kiểm tra và phát hành phiếu báo phí

Quy trình bắt đầu khi Chủ trọ mở một phiếu báo phí nháp để kiểm tra. Mỗi lần mở phiếu nháp, hệ thống tính lại các dòng điện, nước theo chỉ số đã chốt hiện tại (kể cả khi chỉ số được chốt hoặc sửa sau khi lập nháp) rồi mới hiển thị. Hệ thống hiển thị các dòng chi tiết gồm tiền phòng, tiền điện nước cùng chỉ số đã dùng, các khoản dịch vụ, chi phí sửa chữa và các dòng điều chỉnh nếu có. Với từng dòng dịch vụ, Chủ trọ có thể giữ số tiền mặc định, nhập số tiền khác hoặc miễn phí với số tiền 0 đồng, kèm lý do nếu muốn. Chủ trọ cũng có thể thêm một dòng điều chỉnh tăng hoặc giảm kèm lý do, chẳng hạn để bù sai lệch của phiếu kỳ trước, hoặc ghi khoản khách còn nợ từ trước khi dùng ứng dụng bằng dòng “Công nợ tồn trước khi dùng ứng dụng” trên phiếu đầu tiên của hợp đồng. Hệ thống giữ nguyên số lượng và đơn giá mặc định của dòng để đối chiếu với số tiền sau điều chỉnh, rồi tính lại tổng; điều chỉnh này chỉ áp dụng cho phiếu đang xét, không thay đổi đơn giá hay dịch vụ áp dụng của các kỳ sau. Chủ trọ cũng có thể xóa phiếu nháp chưa phát hành, chẳng hạn phiếu lập sai kỳ; hệ thống ghi nhận kỳ đó đã bị bỏ và không tự lập lại phiếu nháp cho kỳ đó, nhưng Chủ trọ vẫn có thể lập lại bằng chức năng “Lập phiếu báo phí”. Khi Chủ trọ chọn “Phát hành”, hệ thống tính lại các dòng điện, nước theo chỉ số đã chốt hiện tại, để phiếu dùng đúng chỉ số mới nhất kể cả khi chỉ số được chốt hoặc sửa sau khi lập nháp, rồi kiểm tra phiếu còn khoản điện, nước tính theo công tơ thiếu chỉ số chốt hợp lệ hay không; phiếu của tháng bắt đầu hợp đồng chưa có khoản điện nước nên không áp dụng kiểm tra này. Nếu thiếu, hệ thống từ chối phát hành, chỉ rõ khoản còn thiếu và giữ phiếu ở trạng thái nháp. Nếu đủ, hệ thống chuyển phiếu sang trạng thái đã phát hành, lưu ngày phát hành thực tế và xác định hạn thanh toán bằng ngày phát hành cộng với số ngày cho phép thanh toán của nhà trọ, kể cả khi phiếu được phát hành muộn hơn ngày dự kiến. Hệ thống gửi thông báo phiếu báo phí đến các thành viên có tài khoản của hợp đồng. 

##### 2.3.1.20 Quy trình điều chỉnh phiếu báo phí đã phát hành

Quy trình điều chỉnh phiếu báo phí bắt đầu khi Chủ trọ phát hiện sai lệch trên một phiếu đã phát hành và mở phiếu để kiểm tra. Hệ thống xác định phiếu đã có khoản thanh toán được xác nhận hay chưa. Nếu chưa có, Chủ trọ được chọn “Chỉnh sửa”, cập nhật số tiền của các dòng cần điều chỉnh và nhập lý do. Hệ thống kiểm tra dữ liệu, tính lại tổng tiền, cập nhật trên cùng phiếu và giữ nguyên mã phiếu cùng hạn thanh toán. Hệ thống ghi nhật ký thay đổi gồm người chỉnh sửa, thời điểm, lý do, giá trị trước và sau, đồng thời đánh dấu phiếu “Đã điều chỉnh” để Khách thuê nhận biết. Mã tham chiếu của phiếu không thay đổi và mã VietQR luôn hiển thị số còn thiếu hiện tại của phiếu. Các báo chuyển khoản đang chờ xác nhận của phiếu được giữ nguyên để Chủ trọ xử lý. Hệ thống thông báo nội dung điều chỉnh đến các thành viên có tài khoản của hợp đồng. Nếu phiếu đã có ít nhất một khoản thanh toán được xác nhận, dù là một phần hay toàn bộ, hệ thống không cho phép chỉnh sửa hoặc hủy phiếu. Khi đó Chủ trọ ghi nhận sai lệch bằng một dòng điều chỉnh tăng hoặc giảm kèm lý do trên phiếu báo phí kỳ sau của hợp đồng, hoặc trên phiếu thanh lý nếu hợp đồng sắp kết thúc. Cách làm này giữ nguyên phiếu gốc và lịch sử thanh toán, tránh ghi nhận trùng tiền.

##### 2.3.1.21 Quy trình tra cứu hợp đồng, phiếu báo phí và công nợ của Khách thuê

Quy trình tra cứu bắt đầu khi Khách thuê đăng nhập và mở giao diện dành cho Khách thuê. Hệ thống xác định các hợp đồng mà tài khoản là thành viên chưa rời. Nếu tài khoản chưa gắn với hợp đồng nào, hệ thống thông báo chưa có dữ liệu thuê. Nếu có nhiều hợp đồng, Khách thuê chọn hợp đồng cần xem. Khách thuê chọn nội dung cần xem gồm thông tin phòng và hợp đồng, thông tin bàn giao, phiếu báo phí, chỉ số điện nước hoặc lịch sử thanh toán. Hệ thống kiểm tra quyền của tài khoản đối với dữ liệu được yêu cầu; mọi yêu cầu ngoài phạm vi hợp đồng được cấp đều bị từ chối. Trong phạm vi được phép, hệ thống hiển thị thông tin phòng, thời hạn hợp đồng, họ tên thành viên, dịch vụ, tiền cọc, các dòng chi tiết của phiếu, chỉ số cùng hình ảnh công tơ, hạn thanh toán, số đã trả và số còn thiếu của phòng. Khách thuê không xem được ngày sinh, số căn cước công dân hoặc quê quán của thành viên khác. Đối với phiếu từng được chỉnh sửa sau khi phát hành, hệ thống hiển thị dấu “Đã điều chỉnh”; dòng điều chỉnh cho sai lệch kỳ trước được hiển thị như một dòng riêng kèm lý do. Thành viên của hợp đồng đã thanh lý vẫn xem được lịch sử của hợp đồng đó.

##### 2.3.1.22 Quy trình xem mã VietQR thanh toán

Quy trình xem mã VietQR thanh toán bắt đầu khi Khách thuê mở một phiếu báo phí đã phát hành còn số tiền chưa thanh toán và chọn “Thanh toán”. Mọi thành viên có tài khoản của hợp đồng đều có thể xem mã để thanh toán cho phòng; nghĩa vụ thanh toán thuộc về phiếu của phòng, không chia cho từng người. Hệ thống kiểm tra phiếu còn số còn thiếu lớn hơn 0 và chưa được chuyển vào phiếu thanh lý. Phiếu thanh lý có tổng bằng hoặc nhỏ hơn 0 không có số còn thiếu nên không hiển thị mã. Hệ thống cũng kiểm tra Chủ trọ đã thiết lập tài khoản nhận tiền; nếu chưa, hệ thống thông báo chưa thể hiển thị mã. Nếu hợp lệ, hệ thống tính mã tham chiếu của phiếu từ mã phiếu và hiển thị mã VietQR điền sẵn tài khoản nhận của Chủ trọ, số còn thiếu hiện tại của phiếu và nội dung chuyển khoản chứa mã tham chiếu. Mã tham chiếu cố định cho mỗi phiếu và không được lưu thành dữ liệu riêng; mã VietQR cũng không được lưu mà được tạo lại mỗi lần xem. Khách thuê dùng ứng dụng ngân hàng của mình để quét mã và chuyển khoản; khách có thể chuyển một phần hoặc toàn bộ số còn thiếu, hoặc nhiều lần cho cùng một phiếu bằng cùng một mã. Việc xem mã không tạo bản ghi thanh toán và không làm giảm công nợ; khoản tiền chỉ được ghi nhận khi được xác nhận qua quy trình báo chuyển khoản của Khách thuê hoặc quy trình tự động xác nhận giao dịch ngân hàng.

##### 2.3.1.23 Quy trình báo chuyển khoản và xác nhận thủ công

Quy trình này áp dụng khi Chủ trọ chưa kết nối dịch vụ thông báo biến động số dư hoặc khi khoản chuyển khoản chưa được xác nhận tự động. Sau khi chuyển khoản, Khách thuê mở phiếu báo phí tương ứng, chọn “Tôi đã chuyển”, nhập số tiền đã chuyển và đính kèm hình ảnh chứng từ. Hệ thống kiểm tra số tiền lớn hơn 0, tự ghi họ tên của tài khoản báo chuyển khoản để Chủ trọ biết người báo, tạo bản ghi thanh toán hình thức chuyển khoản ở trạng thái Chờ xác nhận và thông báo cho Chủ trọ; thao tác này không làm giảm công nợ. Chủ trọ mở báo chuyển khoản và kiểm tra số tiền thực nhận trong tài khoản ngân hàng của mình. Nếu đã nhận tiền, Chủ trọ chọn “Xác nhận”; nếu số tiền thực nhận khác số tiền khách báo, Chủ trọ nhập lại số tiền thực nhận trước khi xác nhận. Hệ thống kiểm tra bản ghi vẫn đang ở trạng thái Chờ xác nhận, sau đó chuyển bản ghi sang trạng thái Đã xác nhận và lưu thời điểm xác nhận; các bước này được thực hiện trọn vẹn hoặc không lưu phần nào. Số đã trả và số còn thiếu của phiếu không được lưu riêng mà được tính lại từ các thanh toán đã xác nhận. Nếu chưa nhận được tiền hoặc thông tin không khớp, Chủ trọ chọn “Từ chối” và nhập lý do; bản ghi chuyển sang trạng thái Từ chối và công nợ giữ nguyên. Trong cả hai trường hợp, hệ thống thông báo kết quả cho Khách thuê. Nếu khoản tiền đã được tự động xác nhận và gắn vào chính báo chuyển khoản này, bản ghi đã ở trạng thái Đã xác nhận nên không bị ghi nhận lần thứ hai. Nếu khoản tiền thực nhận đã được tự động ghi nhận bằng một bản ghi khác (ví dụ do số tiền khách báo khác số tiền thực chuyển), Chủ trọ chọn “Từ chối” báo chuyển khoản còn lại để tránh tính hai lần.

##### 2.3.1.24 Quy trình tự động xác nhận giao dịch ngân hàng

Quy trình tự động xác nhận chỉ hoạt động khi Chủ trọ đã kết nối dịch vụ thông báo biến động số dư. Khi có tiền vào tài khoản nhận của Chủ trọ, dịch vụ gửi thông báo giao dịch đến địa chỉ tiếp nhận của Chủ trọ đó. Hệ thống kiểm tra khóa xác thực của thông báo; thông báo không hợp lệ bị từ chối và không được lưu. Tiếp theo, hệ thống kiểm tra mã giao dịch do dịch vụ cung cấp; nếu mã này đã được lưu trước đó, hệ thống bỏ qua thông báo lặp. Với giao dịch mới, hệ thống lưu bản ghi giao dịch ngân hàng của Chủ trọ gồm mã giao dịch, số tiền, thời điểm ngân hàng ghi nhận và nội dung chuyển khoản, rồi tìm mã tham chiếu của phiếu trong nội dung chuyển khoản, trong số các phiếu báo phí của tất cả nhà trọ thuộc Chủ trọ. Nếu nội dung không chứa mã tham chiếu của phiếu nào, giao dịch được lưu ở trạng thái Không ghi nhận kèm lý do, không tạo thanh toán và không gửi thông báo, vì đó có thể là khoản tiền không liên quan đến tiền thuê. Nếu tìm thấy phiếu, hệ thống xử lý theo ba trường hợp. Thứ nhất, nếu phiếu đã được chuyển vào phiếu thanh lý, hoặc phiếu đã có thanh toán chuyển khoản do Chủ trọ xác nhận thủ công với cùng số tiền mà chưa gắn với giao dịch ngân hàng nào (có thể là cùng một khoản tiền đã được xác nhận thủ công), giao dịch được đánh dấu Cần đối chiếu kèm lý do và thông báo cho Chủ trọ; hệ thống không tạo thanh toán. Thứ hai, nếu phiếu có báo chuyển khoản đang Chờ xác nhận với cùng số tiền, hệ thống chọn báo chuyển khoản cũ nhất, gắn giao dịch ngân hàng vào bản ghi đó, chuyển bản ghi sang trạng thái Đã xác nhận và đánh dấu giao dịch Đã khớp trong cùng một giao dịch dữ liệu. Thứ ba, trong các trường hợp còn lại, hệ thống tạo mới một bản ghi thanh toán hình thức chuyển khoản ở trạng thái Đã xác nhận với số tiền thực nhận, gắn với giao dịch ngân hàng và đánh dấu giao dịch Đã khớp. Ở hai trường hợp sau, hệ thống thông báo cho Khách thuê và Chủ trọ. Hệ thống ghi nhận đủ số tiền thực nhận, kể cả khi số tiền vượt số còn thiếu của phiếu; phần vượt được hiển thị là “Dư – cần hoàn cho khách” để Chủ trọ xử lý ngoài ứng dụng. Thông báo đến muộn vẫn được xử lý bình thường vì mã tham chiếu không giới hạn thời gian. Mỗi giao dịch ngân hàng được gắn với tối đa một thanh toán và mỗi thanh toán được gắn với tối đa một giao dịch ngân hàng. Hệ thống không suy đoán theo nội dung chuyển khoản gần giống mã tham chiếu.

##### 2.3.1.25 Quy trình đối chiếu thủ công giao dịch không khớp

Quy trình bắt đầu khi Chủ trọ nhận thông báo và mở màn hình giao dịch ngân hàng của mình, mặc định ở nhóm “Cần đối chiếu”; màn hình có thanh lọc gồm ba nhóm “Cần đối chiếu”, “Đã khớp” và “Không ghi nhận” để Chủ trọ tra cứu lại các giao dịch đã lưu. Danh sách gồm các giao dịch ngân hàng có mã tham chiếu của phiếu nhưng không được tự động ghi nhận do phiếu đã chuyển vào phiếu thanh lý hoặc có thể trùng với khoản đã được Chủ trọ xác nhận thủ công. Giao dịch không chứa mã tham chiếu của ứng dụng không nằm trong danh sách này và chỉ được lưu để tra cứu. Chủ trọ chọn một giao dịch; hệ thống hiển thị số tiền, thời điểm, nội dung chuyển khoản và nguyên nhân không tự ghi nhận. Chủ trọ xử lý giao dịch theo một trong ba hướng. Thứ nhất, nếu giao dịch không phải tiền thuê hoặc không tương ứng với khoản thanh toán nào trên hệ thống, Chủ trọ chọn “Không ghi nhận” và nhập lý do; hệ thống lưu kết quả và không tạo thanh toán mới. Thứ hai, nếu khoản tiền đã được Chủ trọ xác nhận thủ công trước đó và giao dịch này là thông báo về trễ, Chủ trọ chọn “Khớp với khoản đã xác nhận”; hệ thống hiển thị danh sách các bản ghi thanh toán hợp lệ gồm hình thức Chuyển khoản, trạng thái Đã xác nhận, thuộc các nhà trọ của Chủ trọ đó và chưa được liên kết với giao dịch ngân hàng nào. Sau khi Chủ trọ chọn khoản tương ứng và xác nhận, hệ thống chỉ gắn mã thanh toán đó vào giao dịch và chuyển giao dịch sang trạng thái Đã khớp; hệ thống không tạo thanh toán mới, không thay đổi công nợ của phiếu và không gửi thông báo trùng cho Khách thuê. Thứ ba, nếu là khoản thanh toán tiền thuê chưa được ghi nhận, Chủ trọ chọn phiếu báo phí được thanh toán rồi chọn “Xác nhận”. Hệ thống kiểm tra giao dịch chưa được liên kết với thanh toán nào và phiếu được chọn chưa được chuyển vào phiếu thanh lý. Nếu hợp lệ, hệ thống xử lý như trường hợp tự động xác nhận: gắn giao dịch vào báo chuyển khoản cũ nhất đang Chờ xác nhận của phiếu có cùng số tiền, nếu có; nếu không có, tạo một bản ghi thanh toán hình thức chuyển khoản ở trạng thái Đã xác nhận với số tiền thực nhận của giao dịch. Hệ thống lưu thời điểm xác nhận và đánh dấu giao dịch Đã khớp; phần tiền vượt số còn thiếu của phiếu (nếu có) được hiển thị là “Dư – cần hoàn cho khách”. Giao dịch đã xử lý không còn trong danh sách chờ đối chiếu nhưng vẫn được lưu để tra cứu. Với hướng xử lý thứ ba, hệ thống thông báo kết quả cho Khách thuê liên quan.

##### 2.3.1.26 Quy trình ghi nhận thanh toán tiền mặt

Quy trình ghi nhận thanh toán tiền mặt bắt đầu khi Chủ trọ nhận và kiểm đếm tiền mặt từ khách, mở phiếu báo phí của phòng và chọn “Thu tiền mặt”. Chủ trọ nhập số tiền thực nhận, tên người trả và ghi chú nếu có. Hệ thống kiểm tra số tiền lớn hơn 0 và không vượt quá số còn thiếu của phiếu; nếu không hợp lệ, hệ thống hiển thị thông báo lỗi. Sau khi Chủ trọ xác nhận, hệ thống tạo một bản ghi thanh toán hình thức tiền mặt ở trạng thái Đã xác nhận; số đã trả và số còn thiếu của phiếu được tính lại từ các thanh toán đã xác nhận. Một phiếu có thể được thanh toán qua nhiều lần. Hệ thống gửi thông báo cho các thành viên có tài khoản của hợp đồng. Khách thuê không có quyền tự xác nhận Chủ trọ đã nhận tiền mặt.

##### 2.3.1.27 Quy trình theo dõi công nợ và nhắc thanh toán

Quy trình theo dõi công nợ bắt đầu khi Chủ trọ truy cập mục “Công nợ”. Hệ thống tổng hợp các phiếu báo phí đã phát hành của nhà trọ đang làm việc chưa được thanh toán đủ và hiển thị theo phòng, kèm tổng tiền, số đã trả, số còn thiếu và hạn thanh toán. Số còn thiếu được tính bằng tổng tiền của phiếu trừ tổng các thanh toán đã xác nhận; công nợ không được lưu thành dữ liệu riêng. Phiếu thanh lý có tổng bằng hoặc nhỏ hơn 0 được coi là đã tất toán khi phát hành, có số còn thiếu bằng 0 và không được tính vào công nợ. Các báo chuyển khoản đang chờ xác nhận chưa làm giảm công nợ. Phiếu có tổng các thanh toán đã xác nhận vượt tổng tiền của phiếu được coi là đã thanh toán đủ, không tính vào công nợ và hiển thị phần vượt là “Dư – cần hoàn cho khách”; phần dư không được tự động chuyển sang phiếu khác. Chủ trọ hoàn phần dư cho khách ngoài ứng dụng hoặc trừ vào phiếu kỳ sau bằng một dòng điều chỉnh giảm kèm lý do. Hệ thống chỉ đánh dấu phiếu quá hạn kể từ ngày tiếp theo sau hạn thanh toán. Chủ trọ chọn một phiếu để xem chi tiết lịch sử thanh toán. Khi cần, Chủ trọ chọn “Nhắc thanh toán”; hệ thống gửi thông báo nhắc đến các thành viên có tài khoản của hợp đồng. Hệ thống không tự tính tiền phạt chậm trả và không tự chấm dứt hợp đồng do quá hạn.

##### 2.3.1.28 Quy trình gửi yêu cầu sự cố

Quy trình gửi yêu cầu sự cố bắt đầu khi Khách thuê phát hiện thiết bị hư hỏng hoặc vấn đề cần xử lý tại phòng thuê, truy cập mục “Sự cố” và chọn “Tạo yêu cầu”. Nếu Khách thuê thuộc nhiều hợp đồng, Khách thuê chọn phòng có sự cố trước khi nhập mô tả. Khách thuê nhập nội dung mô tả và đính kèm hình ảnh nếu có. Hệ thống kiểm tra nội dung mô tả không bỏ trống; nếu thiếu, hệ thống hiển thị thông báo lỗi. Nếu hợp lệ, hệ thống tạo yêu cầu sự cố gắn với phòng mà Khách thuê đang thuê và với hợp đồng đang hiệu lực của phòng, đặt trạng thái Mới và gửi thông báo cho Chủ trọ. Khách thuê có thể theo dõi trạng thái của yêu cầu trong danh sách sự cố của mình. Chủ trọ cũng có thể tự tạo yêu cầu theo cùng cách khi tự phát hiện vấn đề cần sửa chữa; khi đó yêu cầu gắn với phòng do Chủ trọ chọn và với hợp đồng đang hiệu lực của phòng đó nếu có; nếu phòng không có hợp đồng đang hiệu lực thì yêu cầu không gắn hợp đồng. Người đã gửi yêu cầu (Khách thuê hoặc Chủ trọ tự tạo) được chọn “Hủy yêu cầu” khi yêu cầu còn ở trạng thái Mới, tức Chủ trọ chưa tiếp nhận; hệ thống chuyển yêu cầu sang trạng thái Đã hủy và thông báo cho Chủ trọ nếu do Khách thuê hủy. Yêu cầu Đã hủy không mở lại được, không phát sinh chi phí và không được đưa vào phiếu báo phí. Yêu cầu đã được tiếp nhận thì không hủy được.

##### 2.3.1.29 Quy trình xử lý sự cố và ghi nhận chi phí

Quy trình xử lý sự cố bắt đầu khi Chủ trọ mở một yêu cầu sự cố ở trạng thái Mới và chọn “Tiếp nhận”. Hệ thống chuyển yêu cầu sang trạng thái Đang xử lý; nếu yêu cầu do Khách thuê tạo, hệ thống thông báo cho Khách thuê. Chủ trọ kiểm tra thực tế, tự sửa chữa hoặc liên hệ thợ bên ngoài; các hoạt động này diễn ra ngoài ứng dụng. Trong quá trình xử lý, Chủ trọ cập nhật nguyên nhân; với yêu cầu do Khách thuê tạo, hệ thống thông báo để Khách thuê theo dõi. Khi sửa chữa xong, Chủ trọ nhập kết quả xử lý và cho biết có phát sinh chi phí hay không. Nếu có, Chủ trọ nhập số tiền và chọn bên chịu chi phí là Chủ trọ hoặc Khách thuê; hệ thống chỉ cho chọn Khách thuê chịu khi sự cố được gắn với một hợp đồng (hợp đồng đang hiệu lực của phòng tại thời điểm tạo sự cố), và chi phí được tính vào hợp đồng đó; nếu hợp đồng đó đã thanh lý thì chỉ chọn được Chủ trọ chịu. Chi phí do Chủ trọ chịu được tính là khoản chi của nhà trọ khi thống kê. Chi phí do Khách thuê chịu chỉ được hệ thống đưa thành một dòng trong phiếu báo phí nháp kế tiếp của hợp đồng đã xác định ở trên, hoặc trong phiếu thanh lý của hợp đồng đó, khi sự cố đã ở trạng thái Hoàn tất và phiếu được lập sau thời điểm đó; sự cố chưa Hoàn tất thì chưa được đưa vào phiếu; mỗi sự cố chỉ được tính vào phiếu một lần. Sau khi lưu kết quả, Chủ trọ chọn “Hoàn tất”; hệ thống chuyển yêu cầu sang trạng thái Hoàn tất, lưu thời điểm hoàn tất sự cố (dùng làm mốc lọc khi thống kê chi phí sự cố theo thời gian) và, nếu yêu cầu do Khách thuê tạo, thông báo kết quả, chi phí và bên chịu chi phí cho Khách thuê. Khách thuê chỉ xem kết quả, không xác nhận hay phản hồi trong ứng dụng; khi cần, Khách thuê trao đổi trực tiếp với Chủ trọ ngoài ứng dụng hoặc gửi yêu cầu sự cố mới. Hệ thống lưu trạng thái, nguyên nhân và kết quả trên chính yêu cầu sự cố; các thông báo đã gửi là căn cứ để hai bên xem lại diễn biến.

##### 2.3.1.30 Quy trình gia hạn và điều chỉnh hợp đồng

Khi còn 30 ngày đến ngày kết thúc hợp đồng, hệ thống gửi thông báo cho Chủ trọ để chủ động trao đổi với khách về việc gia hạn hoặc trả phòng. Quy trình gia hạn và điều chỉnh hợp đồng bắt đầu sau khi hai bên đã thống nhất thay đổi ngoài ứng dụng và Chủ trọ mở hợp đồng đang hiệu lực rồi chọn “Cập nhật hợp đồng”. Chủ trọ có thể sửa ngày kết thúc, giá thuê tháng, dịch vụ áp dụng và số suất, điều khoản khác, ghi chú hiện trạng khi nhận phòng cùng hình ảnh, thêm hoặc bớt thành viên, đổi người đứng tên và đính kèm chứng từ mới. Ứng dụng không tiếp nhận đề nghị thay đổi từ Khách thuê và không yêu cầu người đứng tên xác nhận trên ứng dụng. Hệ thống kiểm tra ngày kết thúc sau ngày bắt đầu, hợp đồng vẫn có đúng một người đứng tên và các số tiền không âm. Nếu không hợp lệ, hệ thống hiển thị thông báo lỗi. Nếu hợp lệ, hệ thống cập nhật hợp đồng, ghi nhật ký thay đổi gồm người thực hiện, thời điểm, giá trị trước và sau, và thông báo cho các thành viên. Thay đổi chỉ áp dụng cho các phiếu báo phí lập sau thời điểm cập nhật; phiếu đã lập giữ nguyên số liệu. Thành viên mới có số điện thoại được tạo hoặc liên kết tài khoản theo quy trình tạo và liên kết tài khoản Khách thuê; thành viên rời hợp đồng được ghi ngày rời; từ đó thành viên này không còn xem được hợp đồng và không còn nhận thông báo của hợp đồng trên ứng dụng, còn Chủ trọ vẫn xem được thông tin của thành viên đã rời. Tiền cọc thuộc về hợp đồng và không được chia hoàn riêng cho thành viên rời đi. Khi hợp đồng đã quá ngày kết thúc mà Chủ trọ chưa gia hạn và chưa ghi ngày chấm dứt, hợp đồng vẫn ở trạng thái đang hiệu lực, hệ thống vẫn lập phiếu báo phí bình thường và nhắc Chủ trọ hằng tháng vào ngày dự kiến lập phiếu cho đến khi Chủ trọ gia hạn hoặc ghi ngày chấm dứt.

##### 2.3.1.31 Quy trình yêu cầu trả phòng

Quy trình yêu cầu trả phòng bắt đầu khi Khách thuê có nhu cầu kết thúc việc thuê, mở hợp đồng của mình và chọn “Yêu cầu trả phòng”. Khách thuê nhập ngày dự kiến trả phòng. Hệ thống kiểm tra ngày dự kiến không sớm hơn ngày gửi yêu cầu; nếu không hợp lệ, hệ thống hiển thị thông báo lỗi. Nếu hợp lệ, hệ thống lưu ngày dự kiến vào hợp đồng (là ngày đề nghị trả phòng, lưu riêng với ngày chấm dứt) và thông báo cho Chủ trọ. Chủ trọ xem yêu cầu, trao đổi với khách rồi xác nhận hoặc sửa ngày chấm dứt thành ngày được hai bên chấp thuận; ngày chấm dứt cũng là ngày thanh lý. Hệ thống lưu ngày chấm dứt và thông báo cho các thành viên. Khi khách đổi ý tiếp tục thuê và hợp đồng chưa có phiếu thanh lý đã phát hành, Khách thuê báo cho Chủ trọ; nếu hợp đồng đã có phiếu thanh lý nháp thì Chủ trọ cần xóa phiếu thanh lý nháp trước, sau đó Chủ trọ chọn “Hủy báo trả”; hệ thống xóa ngày đề nghị trả phòng và ngày chấm dứt (nếu đã có), hợp đồng tiếp tục hiệu lực và thông báo cho các thành viên. Khách thuê chỉ gửi yêu cầu trả phòng, không tự hủy báo trả trên ứng dụng. Khi phiếu thanh lý đã phát hành thì không thể hủy báo trả. Hợp đồng vẫn ở trạng thái đang hiệu lực cho đến khi Chủ trọ phát hành phiếu thanh lý, nên phiếu báo phí định kỳ và yêu cầu sự cố vẫn được xử lý bình thường trong thời gian khách còn ở. Chủ trọ cũng có thể tự ghi nhận việc trả phòng khi khách báo trực tiếp bằng cách nhập ngày chấm dứt là ngày hiện tại, một ngày đã qua hoặc một ngày trong tương lai. Đến đúng ngày chấm dứt, hệ thống thông báo cho Chủ trọ để lập phiếu thanh lý theo quy trình bàn giao trả phòng và thanh lý hợp đồng. Việc khách trả phòng trước thời gian đã thanh toán hoặc trước hạn hợp đồng không làm hệ thống tự tính lại tiền thuê theo ngày rời phòng, không mặc định hoàn tiền thuê đã trả trước và không mặc định khấu trừ tiền cọc; các khoản này được xác định khi lập phiếu thanh lý theo hợp đồng và thỏa thuận của hai bên.

##### 2.3.1.32 Quy trình bàn giao trả phòng và thanh lý hợp đồng

Quy trình bắt đầu khi hợp đồng đã có ngày chấm dứt là ngày hiện tại hoặc đã qua, hai bên cùng kiểm tra phòng và Chủ trọ mở hợp đồng rồi chọn “Lập phiếu thanh lý”. Nếu ngày chấm dứt còn ở tương lai, hệ thống chưa cho lập phiếu và chỉ thông báo cho Chủ trọ vào đúng ngày chấm dứt, để chỉ số điện nước được chốt đúng ngày. Hệ thống hiển thị thông tin bàn giao lúc nhận phòng để đối chiếu. Chủ trọ nhập ngày bàn giao, ghi chú hiện trạng phòng, tài sản, số chìa khóa nhận lại, các hư hỏng hoặc thiếu hụt nếu có, chỉ số điện nước cuối và đính kèm hình ảnh. Hệ thống kiểm tra chỉ số cuối không nhỏ hơn chỉ số đã chốt gần nhất; nếu không hợp lệ, hệ thống hiển thị thông báo lỗi. Nếu hợp lệ, hệ thống lưu thông tin bàn giao trả phòng vào hợp đồng, lưu chỉ số cuối thành một lần ghi chỉ số đã chốt của phòng, xóa các phiếu báo phí nháp chưa phát hành của hợp đồng và lập phiếu thanh lý ở trạng thái nháp; từ lúc này hệ thống không tự lập phiếu định kỳ mới cho hợp đồng. Khi phiếu thanh lý còn ở trạng thái Nháp (chưa phát hành), Chủ trọ có thể chọn “Xóa phiếu thanh lý nháp”, chẳng hạn khi nhập nhầm ngày chấm dứt hoặc khách đổi ý; hệ thống xóa hẳn phiếu thanh lý nháp cùng các dòng chi tiết phiếu (không chuyển sang trạng thái đã bỏ như phiếu định kỳ), xóa bản ghi chỉ số điện nước loại trả phòng của hợp đồng, xóa thông tin bàn giao trả phòng đã lưu trên hợp đồng (ngày bàn giao, ghi chú bàn giao) và xóa các ảnh bàn giao trả phòng. Sau khi xóa, hợp đồng trở về trạng thái chưa có phiếu thanh lý; Chủ trọ có thể lập lại phiếu thanh lý hoặc chọn “Hủy báo trả” nếu khách đổi ý. Phiếu thanh lý đã phát hành thì không thể xóa và không thể hủy báo trả.

Phiếu thanh lý là một phiếu báo phí loại thanh lý của hợp đồng, dùng chung cách hiển thị, phát hành và thanh toán với phiếu báo phí thường; mỗi hợp đồng chỉ có một phiếu thanh lý. Hệ thống tạo sẵn các dòng: tiền điện nước tính từ chỉ số đã tính ở phiếu đã phát hành gần nhất (hoặc chỉ số ban đầu khi lập hợp đồng nếu chưa có) đến chỉ số cuối; tiền phòng và dịch vụ của tháng chứa ngày chấm dứt, chỉ tạo khi tháng đó chưa có phiếu báo phí thường đã phát hành, trong đó tiền phòng tính lẻ bằng số ngày từ đầu tháng (hoặc từ ngày bắt đầu hợp đồng nếu hợp đồng bắt đầu trong tháng đó) đến ngày chấm dứt, tính cả hai đầu, nhân với giá thuê tháng chia 30, kết quả làm tròn một lần đến 1.000 đồng gần nhất và không vượt quá giá thuê tháng của hợp đồng (ví dụ ngày chấm dứt là 31/12 thì tiền phòng tháng 12 là giá thuê tháng, không phải 31 ngày × giá thuê / 30), chẳng hạn ngày chấm dứt là 15/12 thì tính từ 1/12 đến 15/12; dòng tiền phòng này lưu số lượng là 1, đơn giá và số tiền đều là số tiền đã làm tròn, cách tính ghi ở nội dung của dòng; dịch vụ của tháng đó thu đủ một tháng, không tính lẻ theo ngày; chi phí sự cố do Khách thuê chịu của các sự cố đã Hoàn tất mà chưa được tính; dòng công nợ các kỳ trước bằng tổng số còn thiếu của các phiếu cũ; và một dòng trừ tiền cọc có số tiền âm bằng tiền cọc đang giữ, trừ vào tổng các khoản trên và không được sửa số tiền. Chủ trọ có thể sửa tiền phòng tháng cuối theo thỏa thuận và thêm các dòng khấu trừ hư hỏng hoặc điều chỉnh; mỗi dòng khấu trừ phải có lý do. Muốn giữ lại một phần tiền cọc, Chủ trọ thêm dòng khấu trừ có lý do thay vì sửa dòng trừ tiền cọc. Nếu tháng chứa ngày chấm dứt đã có phiếu báo phí thường đã phát hành thì tiền phòng và dịch vụ của tháng đó đã được tính ở phiếu thường, hệ thống không tính lại; phần khách chưa trả của phiếu này nằm trong dòng công nợ các kỳ trước; khi hai bên thỏa thuận hoàn tiền cho những ngày không ở, Chủ trọ thêm một dòng điều chỉnh giảm kèm lý do. Tổng của phiếu cho biết kết quả: tổng dương là số khách phải trả thêm; tổng âm là số tiền Chủ trọ cần hoàn cho khách, gồm phần tiền cọc còn lại và, nếu có, tiền thuê đã trả trước cho những ngày không ở.

Khi Chủ trọ chọn “Phát hành”, hệ thống kiểm tra hợp đồng không còn báo chuyển khoản nào ở trạng thái Chờ xác nhận; nếu còn, hệ thống từ chối phát hành và yêu cầu Chủ trọ xác nhận hoặc từ chối hết các báo chuyển khoản đang chờ trước khi thanh lý. Nếu không còn, hệ thống tính lại dòng công nợ các kỳ trước theo số còn thiếu tại thời điểm phát hành, chuyển các phiếu cũ còn thiếu sang trạng thái đã chuyển vào thanh lý để công nợ không bị tính hai lần, chuyển hợp đồng sang trạng thái đã thanh lý, chuyển phòng về trạng thái Trống và thông báo cho các thành viên. Nếu khách phải trả thêm, khách thanh toán theo các quy trình thanh toán thông thường. Nếu tổng âm, phiếu được coi là đã tất toán khi phát hành: hệ thống không hiển thị mã VietQR và không tính phiếu vào công nợ, Chủ trọ hoàn trực tiếp số tiền hoàn lại cho khách ngoài ứng dụng; khoản hoàn này không ghi vào mục Thu chi vì ảnh hưởng của nó đã được thống kê tính trực tiếp từ phiếu thanh lý (xem mục 2.3.1.34), tránh tính hai lần. Nếu tổng bằng 0, hợp đồng kết thúc mà không phát sinh khoản thu hoặc hoàn. Việc khách trả phòng trước hạn không mặc nhiên dẫn đến tính lại tiền thuê, hoàn tiền thuê đã trả trước hoặc mất tiền cọc; các khoản này do Chủ trọ nhập theo thỏa thuận.

##### 2.3.1.33 Quy trình ghi nhận khoản thu chi khác

Quy trình ghi nhận khoản thu chi khác bắt đầu khi phát sinh một khoản thu hoặc chi không thuộc phiếu báo phí nào, chẳng hạn chi mua vật tư, trả tiền điện nước tổng của nhà trọ hoặc một khoản thu khác, và Chủ trọ truy cập mục “Thu chi” của nhà trọ đang làm việc rồi chọn “Thêm khoản”. Chủ trọ chọn loại là thu hoặc chi, nhập nội dung, số tiền, ngày phát sinh và ghi chú nếu có. Hệ thống kiểm tra nội dung không bỏ trống, số tiền lớn hơn 0 và ngày phát sinh hợp lệ; nếu không hợp lệ, hệ thống hiển thị thông báo lỗi. Nếu hợp lệ, hệ thống lưu khoản thu chi và cập nhật danh sách theo thời gian. Các khoản tiền phát sinh từ nghiệp vụ khác như thanh toán phiếu báo phí, tiền cọc hoặc chi phí sửa chữa không được chép vào mục này; màn hình thống kê đọc trực tiếp từ dữ liệu gốc của các nghiệp vụ đó để tránh ghi trùng.

##### 2.3.1.34 Quy trình xem thống kê

Quy trình xem thống kê bắt đầu khi Chủ trọ truy cập mục “Thống kê”. Hệ thống mặc định tổng hợp số liệu của nhà trọ đang làm việc trong tháng hiện tại; Chủ trọ có thể chọn tháng hoặc khoảng thời gian khác và chọn xem một nhà trọ hoặc tất cả nhà trọ của mình. Hệ thống tính trực tiếp từ dữ liệu gốc các chỉ số: tổng tiền thực thu gồm các thanh toán đã xác nhận (không tính phần dư vượt tổng tiền của phiếu vì đó là khoản phải hoàn lại cho khách), các khoản thu khác và phần tiền cọc đã dùng trên các phiếu thanh lý đã phát hành, bằng tiền cọc trừ phần hoàn lại cho khách (ví dụ tiền cọc 3.000.000 đồng, phiếu thanh lý có tổng −2.200.000 đồng thì phần hoàn lại là 2.200.000 đồng và phần tiền cọc đã dùng là 800.000 đồng; nếu phiếu thanh lý có dòng điều chỉnh hoàn tiền thuê đã trả trước và tổng là −4.325.000 đồng thì phần hoàn lại là 4.325.000 đồng và phần tiền cọc đã dùng là −1.325.000 đồng, hệ thống giữ nguyên số âm này mà không làm tròn về 0 vì phần tiền thuê đã thu trước nay được trả lại cho khách); tổng chi gồm các khoản chi khác và chi phí sự cố do Chủ trọ chịu; chênh lệch thu chi; tổng công nợ còn phải thu; tiền cọc đang giữ của các hợp đồng chưa thanh lý; và số phòng theo từng trạng thái. Tiền cọc đang giữ không được cộng vào tiền thực thu. Các chỉ số theo kỳ được lọc theo các mốc thời gian sau: thanh toán phiếu báo phí lọc theo thời điểm xác nhận; khoản thu chi khác lọc theo ngày phát sinh; chi phí sự cố do Chủ trọ chịu lọc theo thời điểm hoàn tất sự cố; phần tiền cọc đã dùng trên phiếu thanh lý lọc theo ngày phát hành phiếu thanh lý. Với phiếu có nhiều lần thanh toán, các khoản thanh toán đã xác nhận được tính lũy kế theo thứ tự thời điểm xác nhận; phần vượt quá tổng tiền của phiếu không được tính vào tổng tiền thực thu. Tổng công nợ còn phải thu, tiền cọc đang giữ của các hợp đồng chưa thanh lý và số phòng theo từng trạng thái là số liệu tại thời điểm xem, không thay đổi theo bộ lọc khoảng thời gian. Nếu khoảng thời gian được chọn không có dữ liệu, các chỉ số thu chi theo kỳ hiển thị giá trị 0. Thống kê chỉ phản ánh dữ liệu thuộc các nhà trọ của Chủ trọ đang đăng nhập.

##### 2.3.1.35 Quy trình gửi thông báo chung

Quy trình gửi thông báo chung bắt đầu khi Chủ trọ cần thông tin đến khách thuê về một nội dung của nhà trọ, chẳng hạn lịch bảo trì hoặc lịch cắt điện nước, truy cập mục “Thông báo” và chọn “Tạo thông báo”. Chủ trọ nhập tiêu đề, nội dung và chọn đối tượng nhận là toàn bộ khách thuê đang có hợp đồng hiệu lực hoặc khách thuê của một số phòng. Hệ thống kiểm tra tiêu đề và nội dung không bỏ trống và có ít nhất một người nhận; nếu không hợp lệ, hệ thống hiển thị thông báo lỗi. Nếu hợp lệ, hệ thống lưu thông báo trong ứng dụng cho từng người nhận, sau đó yêu cầu dịch vụ thông báo chuyển thông báo đến thiết bị của họ. Nếu việc chuyển đến thiết bị không thành công, nội dung vẫn được lưu trong ứng dụng để người nhận xem khi mở ứng dụng. Thông báo thuộc về nhà trọ đang làm việc và chỉ được gửi cho khách thuê của nhà trọ đó.

##### 2.3.1.36 Quy trình xem thông báo

Quy trình xem thông báo bắt đầu khi người dùng truy cập mục “Thông báo” trên ứng dụng hoặc chạm vào một thông báo vừa được chuyển đến thiết bị. Hệ thống hiển thị danh sách thông báo của tài khoản theo thứ tự mới nhất trước, kèm tiêu đề, thời gian nhận và dấu hiệu chưa đọc. Danh sách gồm thông báo về phiếu báo phí, nhắc thanh toán, kết quả xác nhận giao dịch, sự cố, hợp đồng và thông báo chung của nhà trọ. Khi người dùng chọn một thông báo, hệ thống đánh dấu thông báo đã đọc và hiển thị nội dung. Nếu thông báo gắn với một đối tượng cụ thể như phiếu báo phí, yêu cầu sự cố hoặc hợp đồng, hệ thống kiểm tra quyền của tài khoản rồi chuyển người dùng đến màn hình tương ứng; nếu tài khoản không còn quyền đối với dữ liệu đó, hệ thống chỉ hiển thị nội dung thông báo. Người dùng chỉ xem được thông báo gửi cho chính mình và có thể tra cứu lại lịch sử thông báo khi cần.

### **2.3.2 Sơ đồ chức năng** 

##### 2.3.2.1 Sơ đồ chức năng của Chủ trọ 

##### 2.3.2.2 Sơ đồ chức năng của Khách thuê

### **2.3.3 Sơ đồ kiến trúc tổng thể hệ thống**

### **2.3.4 Sơ đồ Use-case tổng quát** 

| **Usecase** | **Tác nhân** | **Mô tả** |
|----|----|:---|
| Quản lý tài khoản và xác thực | Chủ trọ, Khách thuê | Đăng ký tài khoản Chủ trọ, đăng nhập, đăng xuất, quên mật khẩu, đổi mật khẩu và cập nhật họ tên; Chủ trọ thiết lập một tài khoản ngân hàng nhận tiền và kết nối dịch vụ thông báo biến động số dư dùng chung cho các nhà trọ của mình. |
| Quản lý nhà trọ và phòng | Chủ trọ | Thêm và cập nhật từng nhà trọ; thêm một hoặc nhiều phòng, cập nhật phòng, đánh dấu giữ chỗ, tạm ngừng sử dụng và tra cứu phòng theo trạng thái, khu hoặc dãy. |
| Quản lý dịch vụ và đơn giá | Chủ trọ | Khai báo điện, nước và dịch vụ khác của từng nhà trọ cùng cách tính (theo chỉ số công tơ, theo số suất hoặc cố định mỗi tháng) và đơn giá; cập nhật đơn giá hiện hành và ngừng sử dụng dịch vụ. |
| Quản lý hợp đồng và thành viên | Chủ trọ | Lập hợp đồng gồm thời hạn, giá thuê, tiền cọc, chỉ số điện nước ban đầu, dịch vụ áp dụng, thành viên, người đứng tên và chứng từ đã ký; ghi chú hiện trạng khi nhận phòng nếu cần; tạo hoặc liên kết tài khoản Khách thuê; sửa nội dung hợp đồng sau khi hai bên thống nhất ngoài ứng dụng. |
| Quản lý chỉ số điện nước | Chủ trọ | Ghi nhận và chốt chỉ số điện nước theo kỳ kèm hình ảnh công tơ; sửa chỉ số đã chốt khi phiếu báo phí sử dụng chỉ số đó chưa phát hành và có lưu vết. |
| Quản lý phiếu báo phí | Chủ trọ | Tính phí và lập phiếu nháp, điều chỉnh dòng tiền, kiểm tra, xóa phiếu nháp chưa phát hành và phát hành phiếu; điều chỉnh phiếu đã phát hành khi chưa có thanh toán được xác nhận và có lưu vết; khi đã có thanh toán thì ghi điều chỉnh vào phiếu kỳ sau hoặc phiếu thanh lý. |
| Tra cứu thông tin thuê | Khách thuê | Xem thông tin phòng, hợp đồng, thành viên, thông tin bàn giao, phiếu báo phí, chỉ số điện nước, lịch sử thanh toán và công nợ trong phạm vi hợp đồng mà mình là thành viên. |
| Thanh toán VietQR và báo chuyển khoản | Khách thuê | Xem mã VietQR thanh toán điền sẵn số còn thiếu của phiếu, báo đã chuyển khoản kèm số tiền và chứng từ, và theo dõi kết quả xác nhận. |
| Xác nhận thanh toán và đối chiếu giao dịch | Chủ trọ, Dịch vụ thông báo biến động số dư | Chủ trọ xác nhận hoặc từ chối báo chuyển khoản, ghi nhận tiền mặt và đối chiếu giao dịch không khớp; hệ thống tự động ghi nhận giao dịch do dịch vụ thông báo biến động số dư gửi đến khi tìm thấy mã tham chiếu của phiếu. |
| Theo dõi công nợ và nhắc thanh toán | Chủ trọ | Xem số phải trả, đã trả, còn thiếu và khoản quá hạn theo từng phòng; xem lịch sử thanh toán của từng phiếu; gửi nhắc thanh toán đến các thành viên có tài khoản của hợp đồng. |
| Quản lý sự cố | Chủ trọ, Khách thuê | Khách thuê hoặc Chủ trọ tạo yêu cầu sự cố; Chủ trọ tiếp nhận, cập nhật tiến độ, kết quả, chi phí và bên chịu chi phí rồi đánh dấu hoàn tất; Khách thuê theo dõi trạng thái và xem kết quả xử lý. |
| Trả phòng và thanh lý | Chủ trọ, Khách thuê | Khách thuê gửi yêu cầu trả phòng; Chủ trọ xác nhận ngày chấm dứt hoặc hủy báo trả khi khách đổi ý; đến ngày chấm dứt, Chủ trọ lập phiếu thanh lý kèm bàn giao trả phòng và chỉ số cuối, gồm điện nước, tiền phòng và dịch vụ tháng cuối (nếu chưa có phiếu), công nợ cũ, khấu trừ và tiền cọc, rồi phát hành để hoàn tất thanh lý hợp đồng. |
| Quản lý thu chi và thống kê | Chủ trọ | Ghi nhận khoản thu chi khác; xem thống kê tiền thực thu, tổng chi, chênh lệch thu chi, công nợ còn phải thu, tiền cọc đang giữ và số phòng theo trạng thái, theo từng nhà trọ hoặc tất cả nhà trọ. |
| Quản lý thông báo | Chủ trọ, Khách thuê | Chủ trọ gửi thông báo chung của nhà trọ; Chủ trọ và Khách thuê nhận, xem và tra cứu lại thông báo về phiếu báo phí, thanh toán, sự cố và hợp đồng. |

# 

# Chương 3. **THIẾT KẾ**

## **3.1 MÔ HÌNH DỮ LIỆU**

### **3.1.1 Mô hình dữ liệu mức ý niệm**

### **3.1.2 Mô hình dữ liệu mức luận lý**

- TAIKHOAN(**maTaiKhoan**, soDienThoai, matKhau, hoTen, laChuTro, daXacMinhSoDienThoai, maThietBiNhanThongBao, maNganHang, soTaiKhoan, tenChuTaiKhoan, khoaXacThucWebhook, ngayTao, ngayCapNhat): Lưu tài khoản đăng nhập của Chủ trọ và Khách thuê; với Chủ trọ còn lưu tài khoản ngân hàng nhận tiền và khóa kết nối dịch vụ thông báo biến động số dư, dùng chung cho các nhà trọ của mình.

- NHATRO(**maNhaTro**, maTaiKhoan, tenNhaTro, diaChi, ngayLapPhieu, soNgayHanThanhToan, ngayTao, ngayCapNhat): Lưu thông tin nhà trọ của Chủ trọ, gồm thiết lập lập phiếu báo phí.

- PHONG(**maPhong**, maNhaTro, tenPhong, khuDay, dienTich, soNguoiToiDa, giaThueNiemYet, trangThai, ghiChu, ghiChuGiuCho, ngayTao, ngayCapNhat): Lưu thông tin và trạng thái của từng phòng trong nhà trọ.

- DICHVU(**maDichVu**, maNhaTro, tenDichVu, loaiDichVu, cachTinh, donViTinh, donGia, trangThai, ngayTao, ngayCapNhat): Lưu điện, nước và các dịch vụ khác do Chủ trọ khai báo riêng cho từng nhà trọ, kèm cách tính và đơn giá hiện hành.

- HOPDONG(**maHopDong**, maPhong, ngayBatDau, ngayKetThuc, giaThue, tienCoc, ngayNhanCoc, dieuKhoanKhac, ghiChuBanGiaoNhan, ngayChamDut, ngayDuKienTra, ngayBanGiaoTra, ghiChuBanGiaoTra, trangThai, ngayTao, ngayCapNhat): Lưu hợp đồng thuê phòng, gồm thời hạn, giá thuê, tiền cọc, điều khoản khác và thông tin bàn giao khi nhận và trả phòng.

- THANHVIENHOPDONG(**maThanhVien**, maHopDong, maTaiKhoan, hoTen, ngaySinh, soGiayTo, queQuan, laNguoiDungTen, ngayRoi): Lưu những người ở theo hợp đồng, trong đó có đúng một người đứng tên.

- DICHVUHOPDONG(**maHopDong**, **maDichVu**, soSuat): Lưu các dịch vụ áp dụng cho từng hợp đồng cùng số suất tính phí.

- CHISODIENNUOC(maChiSo, maPhong, maHopDong, loaiGhiNhan, kyThang, ngayGhi, chiSoDien, chiSoNuoc, hinhAnhDien, hinhAnhNuoc, ngayTao): Lưu các lần ghi chỉ số điện và nước của từng phòng.

- PHIEUBAOPHI(**maPhieu**, maHopDong, loaiPhieu, kyThang, ngayPhatHanh, hanThanhToan, trangThai, ghiChu, ngayTao, ngayCapNhat): Lưu phiếu báo phí hằng tháng và phiếu thanh lý của hợp đồng.

- CHITIETPHIEU(**maChiTiet**, maPhieu, maDichVu, maSuCo, maChiSo, chiSoCu, chiSoMoi, loaiKhoan, noiDung, soLuong, donGia, soTien, lyDoDieuChinh): Lưu từng dòng tiền cấu thành phiếu báo phí.

- THANHTOAN(**maThanhToan**, maPhieu, hinhThuc, soTien, trangThai, thoiDiemTao, hinhAnhChungTu, tenNguoiTra, lyDoTuChoi, thoiDiemXacNhan, ghiChu): Lưu các lần thanh toán của phiếu báo phí bằng chuyển khoản VietQR hoặc tiền mặt.

- GIAODICHNGANHANG(**maGiaoDich**, maTaiKhoan, maThanhToan, maGiaoDichNganHang, soTien, thoiDiemGiaoDich, noiDungChuyenKhoan, trangThaiDoiChieu, lyDo, ngayTao): Lưu giao dịch tiền vào do dịch vụ thông báo biến động số dư gửi về và kết quả đối chiếu.

- SUCO(maSuCo, maPhong, maHopDong, maTaiKhoan, moTa, trangThai, nguyenNhan, ketQua, chiPhi, benChiuChiPhi, ngayHoanTat, ngayTao, ngayCapNhat): Lưu yêu cầu sự cố, kết quả xử lý, chi phí và bên chịu chi phí.

- KHOANTHUCHI(**maKhoanThuChi**, maNhaTro, loai, noiDung, soTien, ngayPhatSinh, ghiChu, ngayTao): Lưu các khoản thu, chi khác của nhà trọ do Chủ trọ tự ghi nhận.

- THONGBAO(**maThongBao**, maNhaTro, loaiThongBao, tieuDe, noiDung, maDoiTuong, thoiDiemGui): Lưu nội dung thông báo của nhà trọ, gồm thông báo chung và thông báo do hệ thống tự gửi.

- THONGBAONGUOINHAN(**maThongBao**, **maTaiKhoan**, daDoc, thoiDiemDoc): Lưu người nhận của từng thông báo và trạng thái đã đọc.

- HINHANHHOPDONG(**maHinhAnh**, maHopDong, loaiHinhAnh, duongDan): Lưu ảnh chứng từ hợp đồng đã ký và ảnh bàn giao khi nhận, trả phòng.

- HINHANHSUCO(**maHinhAnh**, maSuCo, duongDan): Lưu ảnh đính kèm yêu cầu sự cố.

- MAOTP(**maOTP**, soDienThoai, maBam, mucDich, thoiDiemHetHan, soLanNhapSai, daSuDung, ngayTao): Lưu mã OTP đã gửi để đăng ký, xác minh số điện thoại và khôi phục mật khẩu; đây là bảng kỹ thuật, không thuộc mô hình ý niệm.

- NHATKYTHAYDOI(**maNhatKy**, maTaiKhoan, loaiDoiTuong, maDoiTuong, duLieuTruoc, duLieuSau, lyDo, ngayTao): Lưu vết các lần sửa chỉ số đã chốt, phiếu báo phí đã phát hành và hợp đồng; đây là bảng kỹ thuật, không thuộc mô hình ý niệm.

Ghi chú: thuộc tính in đậm là khóa chính, thuộc tính gạch dưới là khóa ngoại.

Quan hệ giữa các bảng:

- Mỗi tài khoản Chủ trọ có thể sở hữu nhiều nhà trọ, mỗi nhà trọ thuộc về một tài khoản (TAIKHOAN.maTaiKhoan liên kết với NHATRO.maTaiKhoan).

- Mỗi nhà trọ có thể có nhiều phòng, mỗi phòng thuộc về một nhà trọ (NHATRO.maNhaTro liên kết với PHONG.maNhaTro).

- Mỗi nhà trọ có thể khai báo nhiều dịch vụ, mỗi dịch vụ thuộc về một nhà trọ (NHATRO.maNhaTro liên kết với DICHVU.maNhaTro).

- Mỗi phòng có thể có nhiều hợp đồng theo thời gian, mỗi hợp đồng thuộc về một phòng (PHONG.maPhong liên kết với HOPDONG.maPhong).

- Mỗi hợp đồng có một hoặc nhiều thành viên hợp đồng, mỗi thành viên hợp đồng thuộc về một hợp đồng (HOPDONG.maHopDong liên kết với THANHVIENHOPDONG.maHopDong).

- Mỗi tài khoản có thể là thành viên của nhiều hợp đồng, mỗi thành viên hợp đồng liên kết với tối đa một tài khoản (TAIKHOAN.maTaiKhoan liên kết với THANHVIENHOPDONG.maTaiKhoan).

- Mỗi hợp đồng có thể áp dụng nhiều dịch vụ, mỗi dòng dịch vụ áp dụng thuộc về một hợp đồng (HOPDONG.maHopDong liên kết với DICHVUHOPDONG.maHopDong).

- Mỗi dịch vụ có thể được áp dụng cho nhiều hợp đồng, mỗi dòng dịch vụ áp dụng thuộc về một dịch vụ (DICHVU.maDichVu liên kết với DICHVUHOPDONG.maDichVu).

- Mỗi phòng có thể có nhiều lần ghi chỉ số điện nước, mỗi lần ghi thuộc về một phòng (PHONG.maPhong liên kết với CHISODIENNUOC.maPhong).

- Mỗi hợp đồng có thể có lần ghi chỉ số ban đầu và lần ghi chỉ số khi trả phòng, mỗi lần ghi như vậy gắn với tối đa một hợp đồng (HOPDONG.maHopDong liên kết với CHISODIENNUOC.maHopDong).

- Mỗi hợp đồng có thể có nhiều phiếu báo phí, mỗi phiếu báo phí thuộc về một hợp đồng (HOPDONG.maHopDong liên kết với PHIEUBAOPHI.maHopDong).

- Mỗi phiếu báo phí có một hoặc nhiều dòng chi tiết, mỗi dòng chi tiết thuộc về một phiếu báo phí (PHIEUBAOPHI.maPhieu liên kết với CHITIETPHIEU.maPhieu).

- Mỗi dịch vụ có thể được tính trong nhiều dòng chi tiết phiếu, mỗi dòng chi tiết phiếu gắn với tối đa một dịch vụ (DICHVU.maDichVu liên kết với CHITIETPHIEU.maDichVu).

- Mỗi lần ghi chỉ số điện nước có thể được dùng trong nhiều dòng chi tiết phiếu, mỗi dòng chi tiết điện, nước gắn với tối đa một lần ghi chỉ số (CHISODIENNUOC.maChiSo liên kết với CHITIETPHIEU.maChiSo).

- Mỗi sự cố được tính vào tối đa một dòng chi tiết phiếu, mỗi dòng chi tiết phiếu gắn với tối đa một sự cố (SUCO.maSuCo liên kết với CHITIETPHIEU.maSuCo).

- Mỗi phiếu báo phí có thể được trả bằng nhiều lần thanh toán, mỗi thanh toán thuộc về một phiếu báo phí (PHIEUBAOPHI.maPhieu liên kết với THANHTOAN.maPhieu).

- Mỗi tài khoản Chủ trọ có thể nhận nhiều giao dịch ngân hàng, mỗi giao dịch ngân hàng thuộc về một tài khoản Chủ trọ (TAIKHOAN.maTaiKhoan liên kết với GIAODICHNGANHANG.maTaiKhoan).

- Mỗi thanh toán khớp với tối đa một giao dịch ngân hàng, mỗi giao dịch ngân hàng khớp với tối đa một thanh toán (THANHTOAN.maThanhToan liên kết với GIAODICHNGANHANG.maThanhToan).

- Mỗi phòng có thể có nhiều sự cố, mỗi sự cố xảy ra tại một phòng (PHONG.maPhong liên kết với SUCO.maPhong).

- Mỗi hợp đồng có thể có nhiều sự cố, mỗi sự cố gắn với tối đa một hợp đồng (HOPDONG.maHopDong liên kết với SUCO.maHopDong).

- Mỗi tài khoản có thể báo nhiều sự cố, mỗi sự cố do một tài khoản báo (TAIKHOAN.maTaiKhoan liên kết với SUCO.maTaiKhoan).

- Mỗi nhà trọ có thể có nhiều khoản thu chi, mỗi khoản thu chi thuộc về một nhà trọ (NHATRO.maNhaTro liên kết với KHOANTHUCHI.maNhaTro).

- Mỗi nhà trọ có thể gửi nhiều thông báo, mỗi thông báo thuộc về một nhà trọ (NHATRO.maNhaTro liên kết với THONGBAO.maNhaTro).

- Mỗi thông báo có thể được gửi đến nhiều người nhận, mỗi dòng người nhận thuộc về một thông báo (THONGBAO.maThongBao liên kết với THONGBAONGUOINHAN.maThongBao).

- Mỗi tài khoản có thể nhận nhiều thông báo, mỗi dòng người nhận thuộc về một tài khoản (TAIKHOAN.maTaiKhoan liên kết với THONGBAONGUOINHAN.maTaiKhoan).

- Mỗi tài khoản có thể thực hiện nhiều lần sửa dữ liệu được ghi nhật ký, mỗi bản ghi nhật ký do một tài khoản thực hiện (TAIKHOAN.maTaiKhoan liên kết với NHATKYTHAYDOI.maTaiKhoan).

- Mỗi hợp đồng có thể có nhiều hình ảnh, mỗi hình ảnh thuộc về một hợp đồng (HOPDONG.maHopDong liên kết với HINHANHHOPDONG.maHopDong).

- Mỗi sự cố có thể có nhiều hình ảnh, mỗi hình ảnh thuộc về một sự cố (SUCO.maSuCo liên kết với HINHANHSUCO.maSuCo).

Mô hình dữ liệu mức luận lý chuyển 14 thực thể ở mức ý niệm thành 18 bảng quan hệ, bổ sung hai bảng kỹ thuật là MAOTP phục vụ xác thực bằng mã OTP và NHATKYTHAYDOI phục vụ lưu vết các lần sửa dữ liệu quan trọng. Việc chuyển đổi tuân theo các quy tắc sau. Mỗi thực thể trở thành một bảng có khóa chính là số nguyên tự tăng. Với liên kết một – nhiều, khóa chính của bảng phía một được đặt làm khóa ngoại ở bảng phía nhiều. Với hai liên kết một – một giữa Sự cố và Chi tiết phiếu báo phí, giữa Thanh toán và Giao dịch ngân hàng, khóa ngoại được đặt ở một phía kèm ràng buộc không trùng. Hai liên kết nhiều – nhiều giữa Hợp đồng và Dịch vụ, giữa Thông báo và Tài khoản được tách thành các bảng DICHVUHOPDONG và THONGBAONGUOINHAN có khóa chính ghép. Các thuộc tính nhiều giá trị gồm ảnh chứng từ hợp đồng, ảnh bàn giao và ảnh sự cố được tách thành các bảng HINHANHHOPDONG và HINHANHSUCO, vì mỗi ô dữ liệu chỉ chứa một giá trị. Lược đồ đạt dạng chuẩn 3: mỗi ô chỉ chứa một giá trị, các thuộc tính không khóa phụ thuộc đầy đủ vào khóa chính và không phụ thuộc bắc cầu qua một thuộc tính không khóa khác. Các giá trị tính được từ dữ liệu khác như tổng tiền phiếu, số đã thanh toán và công nợ không được lưu riêng mà được tính khi truy vấn; bảng chỉ số điện nước cũng chỉ lưu chỉ số của lần ghi đó mà không lưu lặp lại chỉ số kỳ trước. Ngược lại, đơn giá, chỉ số cũ và chỉ số mới trong từng dòng chi tiết phiếu cùng hạn thanh toán của phiếu được lưu cố định tại thời điểm lập hoặc phát hành phiếu, vì đây là dữ liệu lịch sử, không thay đổi theo đơn giá hay thiết lập hiện hành của nhà trọ. Để hình dễ đọc, bảng NHATKYTHAYDOI chỉ liên kết với TAIKHOAN và không vẽ liên kết đến các bảng được ghi vết, vì cột maDoiTuong có thể trỏ đến nhiều loại đối tượng.

### **3.1.3 Mô hình dữ liệu mức vật lý**

Mô hình dữ liệu mức vật lý mô tả chi tiết 20 bảng được cài đặt trên hệ quản trị cơ sở dữ liệu MySQL thông qua Prisma ORM. Trong các bảng dưới đây, cột K đánh dấu khóa chính, U đánh dấu giá trị không trùng, M đánh dấu thuộc tính bắt buộc và F đánh dấu khóa ngoại. Kiểu ENUM liệt kê các giá trị hợp lệ của thuộc tính trạng thái hoặc phân loại; kiểu JSON lưu dữ liệu có cấu trúc không cần truy vấn riêng. Số tiền được lưu bằng kiểu DECIMAL(15,0) theo đơn vị đồng vì tiền Việt Nam không có phần lẻ. Hình ảnh được lưu thành tệp trên máy chủ, cơ sở dữ liệu chỉ lưu đường dẫn đến tệp.

#### **Bảng TAIKHOAN**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng TAIKHOAN lưu tài khoản đăng nhập của Chủ trọ và Khách thuê.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maTaiKhoan</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã tài khoản, tự tăng</td>
</tr>
<tr>
<td>soDienThoai</td>
<td>VARCHAR(15)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Số điện thoại đăng nhập, không trùng giữa các tài khoản</td>
</tr>
<tr>
<td>matKhau</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mật khẩu đã băm, không lưu dạng gốc</td>
</tr>
<tr>
<td>hoTen</td>
<td>VARCHAR(100)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Họ tên người dùng</td>
</tr>
<tr>
<td>laChuTro</td>
<td>BOOLEAN</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Tài khoản có vai trò Chủ trọ; vai trò Khách thuê được xác định khi tài khoản là thành viên chưa rời của hợp đồng.</td>
</tr>
<tr>
<td>daXacMinhSoDienThoai</td>
<td>BOOLEAN</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Số điện thoại đã được xác minh bằng mã OTP hay chưa</td>
</tr>
<tr>
<td>maThietBiNhanThongBao</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Mã thiết bị để gửi thông báo đẩy; rỗng nếu chưa cấp quyền hoặc khi người dùng đăng xuất</td>
</tr>
<tr>
<td>maNganHang</td>
<td>VARCHAR(20)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Mã ngân hàng nhận tiền theo chuẩn VietQR của Chủ trọ; rỗng nếu chưa thiết lập hoặc không phải Chủ trọ</td>
</tr>
<tr>
<td>soTaiKhoan</td>
<td>VARCHAR(30)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Số tài khoản nhận tiền của Chủ trọ, dùng chung cho các nhà trọ của Chủ trọ</td>
</tr>
<tr>
<td>tenChuTaiKhoan</td>
<td>VARCHAR(100)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Tên chủ tài khoản nhận tiền</td>
</tr>
<tr>
<td>khoaXacThucWebhook</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Khóa kiểm tra thông báo biến động số dư; rỗng nếu Chủ trọ chưa kết nối dịch vụ</td>
</tr>
<tr>
<td>ngayTao</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm tạo bản ghi</td>
</tr>
<tr>
<td>ngayCapNhat</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm cập nhật gần nhất</td>
</tr>
</tbody>
</table>

#### **Bảng NHATRO**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng NHATRO lưu thông tin nhà trọ của Chủ trọ, gồm thiết lập lập phiếu báo phí.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maNhaTro</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã nhà trọ, tự tăng</td>
</tr>
<tr>
<td>maTaiKhoan</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Tài khoản Chủ trọ sở hữu nhà trọ</td>
</tr>
<tr>
<td>tenNhaTro</td>
<td>VARCHAR(100)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Tên nhà trọ</td>
</tr>
<tr>
<td>diaChi</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Địa chỉ nhà trọ</td>
</tr>
<tr>
<td>ngayLapPhieu</td>
<td>TINYINT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Ngày trong tháng dự kiến lập phiếu báo phí, từ 1 đến 28</td>
</tr>
<tr>
<td>soNgayHanThanhToan</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Số ngày cho phép thanh toán tính từ ngày phát hành phiếu</td>
</tr>
<tr>
<td>ngayTao</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm tạo bản ghi</td>
</tr>
<tr>
<td>ngayCapNhat</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm cập nhật gần nhất</td>
</tr>
</tbody>
</table>

Ràng buộc bổ sung: Duy nhất theo cặp (maTaiKhoan, tenNhaTro).

#### **Bảng PHONG**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng PHONG lưu thông tin và trạng thái của từng phòng trong nhà trọ.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maPhong</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã phòng, tự tăng</td>
</tr>
<tr>
<td>maNhaTro</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Nhà trọ chứa phòng</td>
</tr>
<tr>
<td>tenPhong</td>
<td>VARCHAR(50)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Tên hoặc số phòng</td>
</tr>
<tr>
<td>khuDay</td>
<td>VARCHAR(50)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Khu hoặc dãy chứa phòng, dùng để sắp xếp và tra cứu</td>
</tr>
<tr>
<td>dienTich</td>
<td>DECIMAL(6,2)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Diện tích phòng, đơn vị m²</td>
</tr>
<tr>
<td>soNguoiToiDa</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Số người ở tối đa</td>
</tr>
<tr>
<td>giaThueNiemYet</td>
<td>DECIMAL(15,0)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Giá thuê tháng niêm yết, đơn vị đồng</td>
</tr>
<tr>
<td>trangThai</td>
<td>ENUM('TRONG', 'DA_GIU_CHO', 'DANG_THUE', 'TAM_NGUNG')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Trạng thái: Trống, Đã giữ chỗ, Đang thuê hoặc Tạm ngừng</td>
</tr>
<tr>
<td>ghiChu</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Ghi chú về đặc điểm của phòng</td>
</tr>
<tr>
<td>ghiChuGiuCho</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Ghi chú giữ chỗ (tên khách, số điện thoại, ngày hẹn nhận phòng); xóa khi bỏ giữ chỗ hoặc khi lập hợp đồng</td>
</tr>
<tr>
<td>ngayTao</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm tạo bản ghi</td>
</tr>
<tr>
<td>ngayCapNhat</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm cập nhật gần nhất</td>
</tr>
</tbody>
</table>

Ràng buộc bổ sung: Duy nhất theo cặp (maNhaTro, tenPhong).

#### **Bảng DICHVU**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng DICHVU lưu điện, nước và các dịch vụ khác do Chủ trọ khai báo riêng cho từng nhà trọ, kèm cách tính và đơn giá hiện hành.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maDichVu</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã dịch vụ, tự tăng</td>
</tr>
<tr>
<td>maNhaTro</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Nhà trọ khai báo dịch vụ</td>
</tr>
<tr>
<td>tenDichVu</td>
<td>VARCHAR(100)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Tên dịch vụ</td>
</tr>
<tr>
<td>loaiDichVu</td>
<td>ENUM('DIEN', 'NUOC', 'KHAC')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Loại: Điện, Nước hoặc Khác</td>
</tr>
<tr>
<td>cachTinh</td>
<td>ENUM('THEO_CHI_SO', 'THEO_SO_SUAT', 'CO_DINH_THANG')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Cách tính: theo chỉ số công tơ, theo số suất hoặc cố định mỗi tháng</td>
</tr>
<tr>
<td>donViTinh</td>
<td>VARCHAR(30)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Đơn vị tính, ví dụ kWh, m³, người, xe</td>
</tr>
<tr>
<td>donGia</td>
<td>DECIMAL(15,0)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Đơn giá hiện hành, đơn vị đồng</td>
</tr>
<tr>
<td>trangThai</td>
<td>ENUM('DANG_DUNG', 'NGUNG')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Đang dùng hoặc Ngừng; dịch vụ đã từng dùng không bị xóa mà chuyển sang Ngừng</td>
</tr>
<tr>
<td>ngayTao</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm tạo bản ghi</td>
</tr>
<tr>
<td>ngayCapNhat</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm cập nhật gần nhất</td>
</tr>
</tbody>
</table>

Ràng buộc bổ sung: Duy nhất theo cặp (maNhaTro, tenDichVu). Mỗi nhà trọ có tối đa một dịch vụ loaiDichVu là DIEN đang ở trạng thái DANG_DUNG và tối đa một dịch vụ loaiDichVu là NUOC có cachTinh là THEO_CHI_SO đang ở trạng thái DANG_DUNG.

#### **Bảng HOPDONG**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng HOPDONG lưu hợp đồng thuê phòng, gồm thời hạn, giá thuê, tiền cọc, điều khoản khác và thông tin bàn giao khi nhận và trả phòng.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maHopDong</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã hợp đồng, tự tăng</td>
</tr>
<tr>
<td>maPhong</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Phòng được thuê</td>
</tr>
<tr>
<td>ngayBatDau</td>
<td>DATE</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Ngày bắt đầu thuê; có thể ở quá khứ khi khách đã ở trước khi Chủ trọ dùng ứng dụng</td>
</tr>
<tr>
<td>ngayKetThuc</td>
<td>DATE</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Ngày kết thúc theo hợp đồng</td>
</tr>
<tr>
<td>giaThue</td>
<td>DECIMAL(15,0)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Giá thuê tháng đã thỏa thuận, đơn vị đồng</td>
</tr>
<tr>
<td>tienCoc</td>
<td>DECIMAL(15,0)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Tiền cọc bảo đảm, đơn vị đồng</td>
</tr>
<tr>
<td>ngayNhanCoc</td>
<td>DATE</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Ngày Chủ trọ nhận tiền cọc</td>
</tr>
<tr>
<td>dieuKhoanKhac</td>
<td>TEXT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Các điều khoản khác của hợp đồng</td>
</tr>
<tr>
<td>ghiChuBanGiaoNhan</td>
<td>TEXT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Hiện trạng, tài sản và chìa khóa khi nhận phòng</td>
</tr>
<tr>
<td>ngayChamDut</td>
<td>DATE</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Ngày chấm dứt hợp đồng, cũng là ngày thanh lý, do Chủ trọ xác nhận từ đề nghị của Khách thuê hoặc tự nhập theo thỏa thuận của hai bên; rỗng khi chưa có hoặc đã hủy. Chỉ lập được phiếu thanh lý khi ngày này là ngày hiện tại hoặc đã qua</td>
</tr>
<tr>
<td>ngayDuKienTra</td>
<td>DATE</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Ngày Khách thuê đề nghị trả phòng; rỗng nếu chưa có đề nghị hoặc đã hủy báo trả</td>
</tr>
<tr>
<td>ngayBanGiaoTra</td>
<td>DATE</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Ngày bàn giao khi trả phòng, ghi khi lập phiếu thanh lý</td>
</tr>
<tr>
<td>ghiChuBanGiaoTra</td>
<td>TEXT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Hiện trạng và hư hỏng khi trả phòng, ghi khi lập phiếu thanh lý</td>
</tr>
<tr>
<td>trangThai</td>
<td>ENUM('DANG_HIEU_LUC', 'DA_THANH_LY')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Trạng thái: Đang hiệu lực hoặc Đã thanh lý</td>
</tr>
<tr>
<td>ngayTao</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm tạo bản ghi</td>
</tr>
<tr>
<td>ngayCapNhat</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm cập nhật gần nhất</td>
</tr>
</tbody>
</table>

#### **Bảng THANHVIENHOPDONG**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng THANHVIENHOPDONG lưu những người ở theo hợp đồng, trong đó có đúng một người đứng tên.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maThanhVien</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã thành viên, tự tăng</td>
</tr>
<tr>
<td>maHopDong</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Hợp đồng của thành viên</td>
</tr>
<tr>
<td>maTaiKhoan</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td>Tài khoản của thành viên; rỗng nếu thành viên không có số điện thoại</td>
</tr>
<tr>
<td>hoTen</td>
<td>VARCHAR(100)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Họ tên thành viên</td>
</tr>
<tr>
<td>ngaySinh</td>
<td>DATE</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Ngày sinh</td>
</tr>
<tr>
<td>soGiayTo</td>
<td>VARCHAR(20)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Số căn cước công dân hoặc hộ chiếu</td>
</tr>
<tr>
<td>queQuan</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Quê quán</td>
</tr>
<tr>
<td>laNguoiDungTen</td>
<td>BOOLEAN</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Người đại diện chịu trách nhiệm theo hợp đồng</td>
</tr>
<tr>
<td>ngayRoi</td>
<td>DATE</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Ngày thành viên rời hợp đồng; rỗng nếu thành viên còn ở</td>
</tr>
</tbody>
</table>

Ràng buộc bổ sung: Mỗi hợp đồng có đúng một thành viên có laNguoiDungTen bằng true; ràng buộc được kiểm tra khi lưu hợp đồng.

#### **Bảng DICHVUHOPDONG**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng DICHVUHOPDONG lưu các dịch vụ áp dụng cho từng hợp đồng cùng số suất tính phí.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maHopDong</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Hợp đồng áp dụng dịch vụ</td>
</tr>
<tr>
<td>maDichVu</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Dịch vụ được áp dụng</td>
</tr>
<tr>
<td>soSuat</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Số người hoặc số lượng tính phí với dịch vụ tính theo số suất; mặc định 1</td>
</tr>
</tbody>
</table>

#### **Bảng CHISODIENNUOC**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng CHISODIENNUOC lưu các lần ghi chỉ số điện và nước đã chốt của từng phòng.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maChiSo</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã lần ghi chỉ số, tự tăng</td>
</tr>
<tr>
<td>maPhong</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Phòng được ghi chỉ số</td>
</tr>
<tr>
<td>maHopDong</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td>Hợp đồng của lần ghi chỉ số ban đầu hoặc khi trả phòng; rỗng với lần ghi định kỳ</td>
</tr>
<tr>
<td>loaiGhiNhan</td>
<td>ENUM('DINH_KY', 'BAN_DAU', 'TRA_PHONG')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Lần ghi: chốt định kỳ cuối mỗi tháng, ban đầu khi lập hợp đồng hoặc khi trả phòng (lập phiếu thanh lý)</td>
</tr>
<tr>
<td>kyThang</td>
<td>CHAR(7)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Kỳ của lần ghi định kỳ, dạng YYYY-MM: chỉ số đọc vào cuối tháng này, dùng tính điện nước của tháng này trên phiếu kỳ kế tiếp; rỗng với lần ghi ban đầu hoặc khi trả phòng</td>
</tr>
<tr>
<td>ngayGhi</td>
<td>DATE</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Ngày ghi chỉ số</td>
</tr>
<tr>
<td>chiSoDien</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Chỉ số công tơ điện; rỗng nếu điện không tính theo công tơ</td>
</tr>
<tr>
<td>chiSoNuoc</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Chỉ số công tơ nước; rỗng nếu nước không tính theo công tơ</td>
</tr>
<tr>
<td>hinhAnhDien</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Đường dẫn ảnh công tơ điện</td>
</tr>
<tr>
<td>hinhAnhNuoc</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Đường dẫn ảnh công tơ nước</td>
</tr>
<tr>
<td>ngayTao</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm tạo bản ghi</td>
</tr>
</tbody>
</table>

Ràng buộc bổ sung: Duy nhất theo cặp (maPhong, kyThang) khi kyThang có giá trị, để mỗi phòng chỉ có một lần ghi định kỳ cho mỗi kỳ.

#### **Bảng PHIEUBAOPHI**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng PHIEUBAOPHI lưu phiếu báo phí hằng tháng và phiếu thanh lý của hợp đồng.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maPhieu</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã phiếu, tự tăng</td>
</tr>
<tr>
<td>maHopDong</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Hợp đồng của phiếu</td>
</tr>
<tr>
<td>loaiPhieu</td>
<td>ENUM('DINH_KY', 'THANH_LY')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Loại: Định kỳ hằng tháng hoặc Thanh lý</td>
</tr>
<tr>
<td>kyThang</td>
<td>CHAR(7)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Kỳ tính phí, dạng YYYY-MM: tháng của tiền phòng và dịch vụ thu trước, điện nước theo công tơ là của tháng liền trước; với phiếu thanh lý là tháng chứa ngày chấm dứt</td>
</tr>
<tr>
<td>ngayPhatHanh</td>
<td>DATE</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Ngày phát hành; rỗng khi phiếu còn nháp</td>
</tr>
<tr>
<td>hanThanhToan</td>
<td>DATE</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Hạn thanh toán, xác định một lần khi phát hành</td>
</tr>
<tr>
<td>trangThai</td>
<td>ENUM('NHAP', 'DA_PHAT_HANH', 'DA_CHUYEN_THANH_LY', 'DA_BO')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Nháp, Đã phát hành, Đã chuyển vào thanh lý hoặc Đã bỏ (phiếu nháp bị Chủ trọ xóa, không hiển thị và không tính vào công nợ)</td>
</tr>
<tr>
<td>ghiChu</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Ghi chú</td>
</tr>
<tr>
<td>ngayTao</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm tạo bản ghi</td>
</tr>
<tr>
<td>ngayCapNhat</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm cập nhật gần nhất</td>
</tr>
</tbody>
</table>

Ràng buộc bổ sung: Duy nhất theo bộ ba (maHopDong, loaiPhieu, kyThang), để mỗi hợp đồng chỉ có một phiếu mỗi loại cho mỗi kỳ. Trạng thái DA_BO chỉ áp dụng khi Chủ trọ xóa phiếu báo phí định kỳ (DINH_KY) ở trạng thái nháp: phiếu được chuyển sang trạng thái DA_BO và giữ lại bản ghi để hệ thống không tự lập lại phiếu cho cùng kỳ; các dòng chi tiết của phiếu đó bị xóa. Khi Chủ trọ lập lại phiếu cho kỳ đó, bản ghi DA_BO được dùng lại làm phiếu nháp mới. Đối với phiếu thanh lý (THANH_LY) ở trạng thái nháp, khi Chủ trọ xóa, hệ thống xóa hẳn bản ghi phiếu cùng các dòng chi tiết, đồng thời xóa chỉ số điện nước loại trả phòng (TRA_PHONG), thông tin bàn giao trả phòng trên hợp đồng (ngayBanGiaoTra, ghiChuBanGiaoTra) và các ảnh bàn giao trả phòng (BAN_GIAO_TRA) liên quan; phiếu thanh lý đã phát hành không thể xóa.

#### **Bảng CHITIETPHIEU**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng CHITIETPHIEU lưu từng dòng tiền cấu thành phiếu báo phí.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maChiTiet</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã dòng chi tiết, tự tăng</td>
</tr>
<tr>
<td>maPhieu</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Phiếu chứa dòng chi tiết</td>
</tr>
<tr>
<td>maDichVu</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td>Dịch vụ của dòng; rỗng với dòng không phải dịch vụ</td>
</tr>
<tr>
<td>maSuCo</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td>Sự cố phát sinh chi phí; rỗng nếu dòng không gắn sự cố</td>
</tr>
<tr>
<td>maChiSo</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td>Lần ghi chỉ số điện nước được dùng cho dòng điện hoặc nước; rỗng với các dòng khác</td>
</tr>
<tr>
<td>chiSoCu</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Chỉ số cũ tại thời điểm lập của dòng điện hoặc nước; rỗng với các dòng khác</td>
</tr>
<tr>
<td>chiSoMoi</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Chỉ số mới tại thời điểm lập của dòng điện hoặc nước; rỗng với các dòng khác</td>
</tr>
<tr>
<td>loaiKhoan</td>
<td>ENUM('TIEN_PHONG', 'DICH_VU', 'SU_CO', 'CONG_NO_CU', 'KHAU_TRU_COC', 'DIEU_CHINH')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Tiền phòng, dịch vụ, chi phí sự cố, công nợ các kỳ trước, khấu trừ tiền cọc hoặc điều chỉnh</td>
</tr>
<tr>
<td>noiDung</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Diễn giải dòng, ví dụ cách tính tiền phòng kỳ lẻ; với dòng điện, nước, chỉ số lưu ở các cột riêng</td>
</tr>
<tr>
<td>soLuong</td>
<td>DECIMAL(10,2)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Số lượng tính tiền</td>
</tr>
<tr>
<td>donGia</td>
<td>DECIMAL(15,0)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Đơn giá tại thời điểm lập phiếu, đơn vị đồng</td>
</tr>
<tr>
<td>soTien</td>
<td>DECIMAL(15,0)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Số tiền của dòng; âm với dòng khấu trừ tiền cọc hoặc điều chỉnh giảm</td>
</tr>
<tr>
<td>lyDoDieuChinh</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Lý do khi Chủ trọ thay đổi số tiền mặc định của dòng</td>
</tr>
</tbody>
</table>

Ràng buộc bổ sung: maSuCo không trùng khi có giá trị, để mỗi sự cố chỉ được tính vào tối đa một dòng phiếu. Phiếu thanh lý có đúng một dòng loaiKhoan là KHAU_TRU_COC; số tiền của dòng này bằng âm tiền cọc đang giữ và không được sửa. Dòng loaiKhoan là DIEU_CHINH (gồm khấu trừ hư hỏng, giữ lại một phần tiền cọc, hoàn tiền cho những ngày không ở, công nợ tồn trước khi dùng ứng dụng) phải có lyDoDieuChinh. Dòng tiền phòng tính lẻ theo ngày (phiếu của tháng bắt đầu hợp đồng, phiếu thanh lý) lưu soLuong là 1, donGia và soTien đều là số tiền đã làm tròn.

#### **Bảng THANHTOAN**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng THANHTOAN lưu các lần thanh toán của phiếu báo phí: báo chuyển khoản của Khách thuê, khoản tự động ghi nhận từ giao dịch ngân hàng hoặc tiền mặt do Chủ trọ ghi nhận.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maThanhToan</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã thanh toán, tự tăng</td>
</tr>
<tr>
<td>maPhieu</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Phiếu được thanh toán</td>
</tr>
<tr>
<td>hinhThuc</td>
<td>ENUM('CHUYEN_KHOAN', 'TIEN_MAT')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Hình thức: Chuyển khoản hoặc Tiền mặt</td>
</tr>
<tr>
<td>soTien</td>
<td>DECIMAL(15,0)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Số tiền thanh toán, đơn vị đồng; với chuyển khoản có thể vượt số còn thiếu của phiếu, phần vượt là tiền dư cần hoàn cho khách</td>
</tr>
<tr>
<td>trangThai</td>
<td>ENUM('CHO_XAC_NHAN', 'DA_XAC_NHAN', 'TU_CHOI')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Chờ xác nhận (khách đã báo chuyển khoản, chưa làm giảm công nợ), Đã xác nhận hoặc Từ chối</td>
</tr>
<tr>
<td>thoiDiemTao</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm tạo bản ghi</td>
</tr>
<tr>
<td>hinhAnhChungTu</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Đường dẫn ảnh chứng từ khi Khách thuê báo đã chuyển</td>
</tr>
<tr>
<td>tenNguoiTra</td>
<td>VARCHAR(100)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Họ tên người trả tiền: với tiền mặt do Chủ trọ nhập, với chuyển khoản là họ tên của tài khoản Khách thuê báo chuyển khoản do hệ thống tự ghi; rỗng với khoản tự động ghi nhận từ giao dịch ngân hàng</td>
</tr>
<tr>
<td>lyDoTuChoi</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Lý do Chủ trọ từ chối báo chuyển khoản</td>
</tr>
<tr>
<td>thoiDiemXacNhan</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Thời điểm thanh toán được xác nhận</td>
</tr>
<tr>
<td>ghiChu</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Ghi chú</td>
</tr>
</tbody>
</table>

#### **Bảng GIAODICHNGANHANG**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng GIAODICHNGANHANG lưu giao dịch tiền vào do dịch vụ thông báo biến động số dư gửi về và kết quả đối chiếu.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maGiaoDich</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã giao dịch, tự tăng</td>
</tr>
<tr>
<td>maTaiKhoan</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Tài khoản Chủ trọ nhận thông báo giao dịch</td>
</tr>
<tr>
<td>maThanhToan</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td>Thanh toán được khớp; rỗng khi chưa khớp</td>
</tr>
<tr>
<td>maGiaoDichNganHang</td>
<td>VARCHAR(50)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã giao dịch do dịch vụ cung cấp, dùng để bỏ qua thông báo lặp</td>
</tr>
<tr>
<td>soTien</td>
<td>DECIMAL(15,0)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Số tiền nhận được, đơn vị đồng</td>
</tr>
<tr>
<td>thoiDiemGiaoDich</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm ngân hàng ghi nhận giao dịch</td>
</tr>
<tr>
<td>noiDungChuyenKhoan</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Nội dung chuyển khoản</td>
</tr>
<tr>
<td>trangThaiDoiChieu</td>
<td>ENUM('DA_KHOP', 'CAN_DOI_CHIEU', 'KHONG_GHI_NHAN')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Đã khớp; Cần đối chiếu (có mã tham chiếu của phiếu nhưng không tự ghi nhận được: phiếu đã chuyển vào thanh lý hoặc nghi trùng khoản Chủ trọ đã xác nhận thủ công); Không ghi nhận (không chứa mã tham chiếu của ứng dụng, hoặc Chủ trọ xác định không phải tiền thuê)</td>
</tr>
<tr>
<td>lyDo</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Nguyên nhân chưa khớp hoặc lý do không ghi nhận</td>
</tr>
<tr>
<td>ngayTao</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm tạo bản ghi</td>
</tr>
</tbody>
</table>

Ràng buộc bổ sung: maThanhToan không trùng khi có giá trị, để mỗi giao dịch khớp với tối đa một thanh toán và ngược lại. Duy nhất theo cặp (maTaiKhoan, maGiaoDichNganHang) để bỏ qua thông báo lặp trong phạm vi cùng một Chủ trọ mà không gây xung đột giữa các Chủ trọ độc lập.

#### **Bảng SUCO**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng SUCO lưu yêu cầu sự cố, kết quả xử lý, chi phí và bên chịu chi phí.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maSuCo</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã sự cố, tự tăng</td>
</tr>
<tr>
<td>maPhong</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Phòng xảy ra sự cố</td>
</tr>
<tr>
<td>maHopDong</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td>Hợp đồng đang hiệu lực của phòng tại thời điểm tạo sự cố; rỗng nếu phòng không có hợp đồng đang hiệu lực</td>
</tr>
<tr>
<td>maTaiKhoan</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Người báo sự cố, là Khách thuê hoặc Chủ trọ</td>
</tr>
<tr>
<td>moTa</td>
<td>TEXT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mô tả sự cố</td>
</tr>
<tr>
<td>trangThai</td>
<td>ENUM('MOI', 'DANG_XU_LY', 'HOAN_TAT', 'DA_HUY')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mới, Đang xử lý, Hoàn tất hoặc Đã hủy</td>
</tr>
<tr>
<td>nguyenNhan</td>
<td>TEXT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Nguyên nhân do Chủ trọ cập nhật</td>
</tr>
<tr>
<td>ketQua</td>
<td>TEXT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Kết quả xử lý</td>
</tr>
<tr>
<td>chiPhi</td>
<td>DECIMAL(15,0)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Chi phí sửa chữa, đơn vị đồng; rỗng nếu không phát sinh</td>
</tr>
<tr>
<td>benChiuChiPhi</td>
<td>ENUM('CHU_TRO', 'KHACH_THUE')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Bên chịu chi phí: Chủ trọ hoặc Khách thuê</td>
</tr>
<tr>
<td>ngayHoanTat</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Thời điểm Chủ trọ hoàn tất xử lý sự cố; rỗng khi sự cố chưa đạt trạng thái Hoàn tất; dùng làm mốc lọc thống kê chi phí sự cố theo thời gian</td>
</tr>
<tr>
<td>ngayTao</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm tạo bản ghi</td>
</tr>
<tr>
<td>ngayCapNhat</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm cập nhật gần nhất</td>
</tr>
</tbody>
</table>

Ràng buộc bổ sung: Khi benChiuChiPhi là KHACH_THUE, maHopDong phải có giá trị và hợp đồng đó chưa thanh lý; điều kiện được kiểm tra khi lưu. Chỉ chuyển sự cố sang DA_HUY khi trangThai đang là MOI; sự cố DA_HUY không phát sinh chi phí và không được đưa vào phiếu báo phí. Chỉ Chủ trọ được chuyển sự cố sang HOAN_TAT.

#### **Bảng KHOANTHUCHI**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng KHOANTHUCHI lưu các khoản thu, chi khác của nhà trọ do Chủ trọ tự ghi nhận.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maKhoanThuChi</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã khoản thu chi, tự tăng</td>
</tr>
<tr>
<td>maNhaTro</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Nhà trọ ghi nhận khoản thu chi</td>
</tr>
<tr>
<td>loai</td>
<td>ENUM('THU', 'CHI')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Loại: Thu hoặc Chi</td>
</tr>
<tr>
<td>noiDung</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Nội dung khoản thu chi</td>
</tr>
<tr>
<td>soTien</td>
<td>DECIMAL(15,0)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Số tiền, đơn vị đồng</td>
</tr>
<tr>
<td>ngayPhatSinh</td>
<td>DATE</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Ngày phát sinh</td>
</tr>
<tr>
<td>ghiChu</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Ghi chú</td>
</tr>
<tr>
<td>ngayTao</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm tạo bản ghi</td>
</tr>
</tbody>
</table>

#### **Bảng THONGBAO**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng THONGBAO lưu nội dung thông báo của nhà trọ, gồm thông báo chung và thông báo do hệ thống tự gửi.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maThongBao</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã thông báo, tự tăng</td>
</tr>
<tr>
<td>maNhaTro</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Nhà trọ gửi thông báo</td>
</tr>
<tr>
<td>loaiThongBao</td>
<td>ENUM('CHUNG', 'PHIEU_BAO_PHI', 'THANH_TOAN', 'SU_CO', 'HOP_DONG', 'NHAC_NO')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Loại: Chung, Phiếu báo phí, Thanh toán, Sự cố, Hợp đồng hoặc Nhắc nợ</td>
</tr>
<tr>
<td>tieuDe</td>
<td>VARCHAR(150)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Tiêu đề thông báo</td>
</tr>
<tr>
<td>noiDung</td>
<td>TEXT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Nội dung thông báo</td>
</tr>
<tr>
<td>maDoiTuong</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Mã phiếu, sự cố hoặc hợp đồng liên quan theo loại thông báo; rỗng với thông báo chung</td>
</tr>
<tr>
<td>thoiDiemGui</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm gửi</td>
</tr>
</tbody>
</table>

#### **Bảng THONGBAONGUOINHAN**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng THONGBAONGUOINHAN lưu người nhận của từng thông báo và trạng thái đã đọc.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maThongBao</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Thông báo được gửi</td>
</tr>
<tr>
<td>maTaiKhoan</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Tài khoản nhận thông báo</td>
</tr>
<tr>
<td>daDoc</td>
<td>BOOLEAN</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Đã đọc hay chưa</td>
</tr>
<tr>
<td>thoiDiemDoc</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Thời điểm đọc</td>
</tr>
</tbody>
</table>

#### **Bảng HINHANHHOPDONG**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng HINHANHHOPDONG lưu ảnh chứng từ hợp đồng đã ký và ảnh bàn giao khi nhận, trả phòng.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maHinhAnh</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã hình ảnh, tự tăng</td>
</tr>
<tr>
<td>maHopDong</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Hợp đồng của hình ảnh</td>
</tr>
<tr>
<td>loaiHinhAnh</td>
<td>ENUM('CHUNG_TU', 'BAN_GIAO_NHAN', 'BAN_GIAO_TRA')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Loại: Chứng từ hợp đồng, Bàn giao khi nhận phòng hoặc Bàn giao khi trả phòng</td>
</tr>
<tr>
<td>duongDan</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Đường dẫn tệp ảnh trên máy chủ</td>
</tr>
</tbody>
</table>

#### **Bảng HINHANHSUCO**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng HINHANHSUCO lưu ảnh đính kèm yêu cầu sự cố.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maHinhAnh</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã hình ảnh, tự tăng</td>
</tr>
<tr>
<td>maSuCo</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Sự cố của hình ảnh</td>
</tr>
<tr>
<td>duongDan</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Đường dẫn tệp ảnh trên máy chủ</td>
</tr>
</tbody>
</table>

#### **Bảng MAOTP**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng MAOTP lưu mã OTP đã gửi để đăng ký, xác minh số điện thoại và khôi phục mật khẩu; đây là bảng kỹ thuật, không thuộc mô hình ý niệm.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maOTP</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã bản ghi OTP, tự tăng</td>
</tr>
<tr>
<td>soDienThoai</td>
<td>VARCHAR(15)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Số điện thoại nhận mã</td>
</tr>
<tr>
<td>maBam</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã OTP đã băm, không lưu dạng gốc</td>
</tr>
<tr>
<td>mucDich</td>
<td>ENUM('DANG_KY', 'XAC_MINH', 'QUEN_MAT_KHAU')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mục đích: Đăng ký, Xác minh số điện thoại ở lần đăng nhập đầu hoặc Quên mật khẩu</td>
</tr>
<tr>
<td>thoiDiemHetHan</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm mã hết hạn</td>
</tr>
<tr>
<td>soLanNhapSai</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Số lần nhập sai; quá giới hạn thì mã bị vô hiệu</td>
</tr>
<tr>
<td>daSuDung</td>
<td>BOOLEAN</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã đã được dùng hay chưa</td>
</tr>
<tr>
<td>ngayTao</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm tạo bản ghi</td>
</tr>
</tbody>
</table>

#### **Bảng NHATKYTHAYDOI**

<table>
<colgroup>
<col style="width: 18%" />
<col style="width: 27%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 4%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr>
<th colspan="7"><strong>Mô tả</strong>: Bảng NHATKYTHAYDOI lưu vết các lần sửa chỉ số đã chốt, phiếu báo phí đã phát hành và hợp đồng; đây là bảng kỹ thuật, không thuộc mô hình ý niệm.</th>
</tr>
<tr>
<th><strong>Thuộc tính</strong></th>
<th><strong>Kiểu dữ liệu</strong></th>
<th style="text-align: center;"><strong>K</strong></th>
<th style="text-align: center;"><strong>U</strong></th>
<th style="text-align: center;"><strong>M</strong></th>
<th style="text-align: center;"><strong>F</strong></th>
<th><strong>Diễn giải</strong></th>
</tr>
</thead>
<tbody>
<tr>
<td>maNhatKy</td>
<td>INT</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã bản ghi nhật ký, tự tăng</td>
</tr>
<tr>
<td>maTaiKhoan</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;">x</td>
<td>Tài khoản thực hiện thay đổi</td>
</tr>
<tr>
<td>loaiDoiTuong</td>
<td>ENUM('CHI_SO', 'PHIEU_BAO_PHI', 'HOP_DONG')</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Đối tượng bị sửa: Chỉ số điện nước, Phiếu báo phí hoặc Hợp đồng</td>
</tr>
<tr>
<td>maDoiTuong</td>
<td>INT</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Mã của đối tượng bị sửa; tùy loại mà là mã chỉ số, phiếu hoặc hợp đồng</td>
</tr>
<tr>
<td>duLieuTruoc</td>
<td>JSON</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Giá trị trước khi sửa, lưu dạng JSON</td>
</tr>
<tr>
<td>duLieuSau</td>
<td>JSON</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Giá trị sau khi sửa, lưu dạng JSON</td>
</tr>
<tr>
<td>lyDo</td>
<td>VARCHAR(255)</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td>Lý do sửa; rỗng nếu không bắt buộc</td>
</tr>
<tr>
<td>ngayTao</td>
<td>DATETIME</td>
<td style="text-align: center;"></td>
<td style="text-align: center;"></td>
<td style="text-align: center;">x</td>
<td style="text-align: center;"></td>
<td>Thời điểm sửa</td>
</tr>
</tbody>
</table>

## **3.2 MÔ HÌNH XỬ LÝ**

### **3.2.1 Use case chi tiết** 

Mục này đặc tả chi tiết 14 use case đã xác định ở sơ đồ use case tổng quát (mục 2.3.4). Mỗi mục con gồm sơ đồ chi tiết của use case, trong đó mỗi chức năng của use case là một hình elip, và một bảng đặc tả cho chính use case tổng quát đó. Trong bảng, luồng sự kiện chính mô tả việc tác nhân truy cập use case và chọn chức năng; mỗi chức năng được biểu diễn là một use case mở rộng (Extend Use Case) và được đặc tả ở một hàng riêng kèm các rẽ nhánh của nó, theo cách trình bày dùng cho use case dạng "Quản lý". Hệ thống có 37 chức năng, mỗi chức năng tương ứng với một quy trình đã phân tích ở mục 2.3.1; riêng quy trình báo chuyển khoản và xác nhận thủ công (mục 2.3.1.23) được tách thành hai chức năng vì Khách thuê báo chuyển khoản và Chủ trọ xác nhận là hai tác nhân khác nhau. Trong 37 chức năng này, Tạo và liên kết tài khoản Khách thuê là chức năng dùng chung, được gọi từ Lập hợp đồng (Include) và từ Gia hạn và điều chỉnh hợp đồng (Extend). Ngoài ra, Xác thực OTP qua SMS là use case dùng chung bổ sung của use case Quản lý tài khoản và xác thực, được gọi theo kiểu Include hoặc Extend từ các chức năng đăng ký, đăng nhập và quên mật khẩu. Đặc tả mô tả những gì người dùng và hệ thống thực hiện, không mô tả chi tiết giao diện. Mỗi chức năng trong 37 chức năng là căn cứ cho một sơ đồ tuần tự ở mục 3.2.2 và một sơ đồ hoạt động ở mục 3.2.3.

##### 3.2.1.1 Quản lý tài khoản và xác thực

| **Tên use case** | Use case Quản lý tài khoản và xác thực |
| --- | --- |
| **Actor** | Chủ trọ, Khách thuê |
| **Mô tả** | Hỗ trợ Chủ trọ đăng ký tài khoản, thiết lập tài khoản ngân hàng nhận tiền dùng chung cho các nhà trọ của mình và kết nối dịch vụ thông báo biến động số dư; hỗ trợ Chủ trọ và Khách thuê đăng nhập, đăng xuất, khôi phục mật khẩu, đổi mật khẩu và cập nhật họ tên. |
| **Pre-conditions** | Đăng ký tài khoản Chủ trọ, Đăng nhập, Quên mật khẩu: Không yêu cầu điều kiện trước.<br>Đăng xuất, Đổi mật khẩu, Cập nhật thông tin tài khoản: Người dùng đã đăng nhập.<br>Thiết lập tài khoản ngân hàng nhận tiền, Kết nối dịch vụ thông báo biến động số dư: Người dùng đã đăng nhập với vai trò Chủ trọ. |
| **Post-conditions** | Success: Thông tin tài khoản, mật khẩu, trạng thái nhận thông báo đẩy của thiết bị hoặc cấu hình nhận tiền và khóa xác thực thông báo biến động số dư của Chủ trọ được lưu cập nhật; thiết bị được cấp thông tin xác thực khi đăng nhập thành công.<br>Fail: Dữ liệu nhập, mật khẩu hoặc mã OTP không hợp lệ; hệ thống thông báo lỗi và không làm thay đổi dữ liệu. |
| **Luồng sự kiện chính** | 1. Người dùng truy cập ứng dụng và mở nhóm chức năng quản lý tài khoản, xác thực.<br>2. Người dùng chọn một chức năng phù hợp với vai trò của mình.<br>3. Hệ thống thực hiện chức năng được chọn:<br>Extend Use Case: Đăng ký tài khoản Chủ trọ (Chủ trọ, Khách thuê)<br>Extend Use Case: Đăng nhập (Chủ trọ, Khách thuê)<br>Extend Use Case: Đăng xuất (Chủ trọ, Khách thuê)<br>Extend Use Case: Quên mật khẩu (Chủ trọ, Khách thuê)<br>Extend Use Case: Đổi mật khẩu (Chủ trọ, Khách thuê)<br>Extend Use Case: Cập nhật thông tin tài khoản (Chủ trọ, Khách thuê)<br>Extend Use Case: Thiết lập tài khoản ngân hàng nhận tiền (Chủ trọ)<br>Extend Use Case: Kết nối dịch vụ thông báo biến động số dư (Chủ trọ)<br>Use case dùng chung: Xác thực OTP qua SMS (được gọi từ các chức năng khác, không do tác nhân chọn trực tiếp). |
| **Luồng sự kiện phụ** | Người dùng hủy thao tác trước khi xác nhận: hệ thống không lưu thay đổi. |
| **<Extend Use Case>** | Đăng ký tài khoản Chủ trọ<br>1. Chủ trọ nhập họ tên, số điện thoại, mật khẩu và xác nhận mật khẩu.<br>2. Hệ thống kiểm tra tính hợp lệ của dữ liệu (họ tên không để trống, mật khẩu hợp lệ và trùng khớp) và kiểm tra số điện thoại đã có tài khoản hay chưa.<br>3. Thực hiện Include Use Case: Xác thực OTP qua SMS.<br>4. Hệ thống tạo tài khoản với họ tên đã nhập và vai trò Chủ trọ, rồi chuyển người dùng sang chức năng tạo nhà trọ đầu tiên.<br>Rẽ nhánh 1: 2.1 Dữ liệu không hợp lệ → Hệ thống thông báo lỗi để người dùng điều chỉnh.<br>Rẽ nhánh 2: 2.2 Số điện thoại đã có tài khoản mang vai trò Chủ trọ → Hệ thống thông báo tài khoản đã tồn tại và hướng dẫn đăng nhập.<br>Rẽ nhánh 3: 2.3 Số điện thoại đã có tài khoản Khách thuê nhưng chưa có vai trò Chủ trọ → Hệ thống yêu cầu nhập mật khẩu hiện tại; khi mật khẩu đúng và số điện thoại chưa được xác minh thì thực hiện Extend Use Case: Xác thực OTP qua SMS; sau đó hệ thống bổ sung vai trò Chủ trọ cho tài khoản, giữ nguyên mật khẩu, họ tên đã lưu và vai trò Khách thuê. Nếu mật khẩu sai, hệ thống thông báo lỗi và yêu cầu nhập lại. |
| **<Extend Use Case>** | Đăng nhập<br>1. Người dùng nhập số điện thoại và mật khẩu.<br>2. Hệ thống kiểm tra thông tin xác thực.<br>3. Hệ thống kiểm tra trạng thái xác minh số điện thoại của tài khoản; nếu chưa xác minh, thực hiện Extend Use Case: Xác thực OTP qua SMS.<br>4. Hệ thống cấp thông tin xác thực cho thiết bị, ghi nhận mã thiết bị nhận thông báo đẩy (nếu có) và mở giao diện phù hợp: tài khoản chỉ có một vai trò thì vào giao diện của vai trò đó; tài khoản có cả hai vai trò thì vào giao diện của vai trò đã dùng gần nhất trên thiết bị, nếu thiết bị chưa có thông tin này thì mở giao diện Chủ trọ.<br>Rẽ nhánh 1: 2.1 Sai số điện thoại hoặc mật khẩu → Hệ thống thông báo lỗi và yêu cầu nhập lại.<br>Rẽ nhánh 2: 4.1 Tài khoản có cả hai vai trò (có vai trò Chủ trọ, tức laChuTro bằng true, đồng thời là thành viên chưa rời của ít nhất một hợp đồng, kể cả hợp đồng đã thanh lý để xem lịch sử) muốn đổi giao diện → Người dùng chọn nút “Chuyển vai trò” trong mục “Tôi”; hệ thống đổi sang giao diện của vai trò còn lại mà không yêu cầu đăng nhập lại và ghi nhớ vai trò vừa chọn trên thiết bị. Việc chuyển vai trò chỉ đổi giao diện; quyền truy cập dữ liệu luôn được kiểm tra theo dữ liệu của tài khoản. |
| **<Extend Use Case>** | Đăng xuất<br>1. Người dùng chọn chức năng đăng xuất.<br>2. Hệ thống xóa liên kết mã thiết bị nhận thông báo đẩy của tài khoản và xóa thông tin xác thực đang lưu trên thiết bị.<br>3. Hệ thống chuyển người dùng về màn hình chào. |
| **<Extend Use Case>** | Quên mật khẩu<br>1. Người dùng chọn chức năng quên mật khẩu và nhập số điện thoại đăng nhập.<br>2. Hệ thống kiểm tra số điện thoại đã có tài khoản hay chưa.<br>3. Thực hiện Include Use Case: Xác thực OTP qua SMS.<br>4. Người dùng nhập mật khẩu mới và xác nhận mật khẩu mới.<br>5. Hệ thống kiểm tra tính hợp lệ, cập nhật mật khẩu mới và đưa người dùng về màn hình đăng nhập.<br>Rẽ nhánh 1: 2.1 Số điện thoại chưa có tài khoản → Hệ thống thông báo không tìm thấy tài khoản.<br>Rẽ nhánh 2: 5.1 Mật khẩu mới không hợp lệ hoặc không trùng khớp → Hệ thống thông báo lỗi để người dùng nhập lại. |
| **<Extend Use Case>** | Đổi mật khẩu<br>1. Người dùng nhập mật khẩu hiện tại, mật khẩu mới và xác nhận mật khẩu mới.<br>2. Hệ thống kiểm tra mật khẩu hiện tại, tính hợp lệ của mật khẩu mới và sự trùng khớp.<br>3. Hệ thống cập nhật mật khẩu mới và thông báo thành công.<br>Rẽ nhánh 1: 2.1 Mật khẩu hiện tại sai, mật khẩu mới không hợp lệ hoặc không khớp → Hệ thống thông báo lỗi và yêu cầu nhập lại. |
| **<Extend Use Case>** | Cập nhật thông tin tài khoản<br>1. Hệ thống hiển thị họ tên hiện tại và số điện thoại đăng nhập.<br>2. Người dùng chỉnh sửa họ tên và chọn lưu.<br>3. Hệ thống kiểm tra tính hợp lệ và lưu họ tên mới.<br>Rẽ nhánh 1: 3.1 Họ tên để trống hoặc không hợp lệ → Hệ thống thông báo lỗi.<br>Ghi chú: Số điện thoại dùng làm định danh đăng nhập nên không được chỉnh sửa. |
| **<Extend Use Case>** | Thiết lập tài khoản ngân hàng nhận tiền<br>1. Chủ trọ mở mục “Tôi” và chọn thiết lập tài khoản nhận tiền; hệ thống yêu cầu nhập mật khẩu hiện tại.<br>2. Chủ trọ nhập mật khẩu hiện tại; hệ thống kiểm tra mật khẩu.<br>3. Chủ trọ chọn ngân hàng, nhập số tài khoản và tên chủ tài khoản.<br>4. Hệ thống kiểm tra dữ liệu bắt buộc, định dạng hợp lệ và hiển thị lại toàn bộ thông tin để Chủ trọ đối chiếu.<br>5. Chủ trọ xác nhận lưu; hệ thống lưu tài khoản nhận tiền cho Chủ trọ (dùng chung cho tất cả nhà trọ của Chủ trọ) và thông báo thành công.<br>Rẽ nhánh 1: 2.1 Mật khẩu sai → Hệ thống thông báo lỗi và yêu cầu nhập lại.<br>Rẽ nhánh 2: 4.1 Dữ liệu không hợp lệ → Hệ thống thông báo lỗi.<br>Rẽ nhánh 3: 5.1 Chủ trọ chọn sửa lại → Quay lại bước 3. |
| **<Extend Use Case>** | Kết nối dịch vụ thông báo biến động số dư<br>1. Chủ trọ đã đăng ký dịch vụ thông báo biến động số dư bên ngoài ứng dụng, mở mục “Tôi” và chọn kết nối dịch vụ thông báo biến động số dư.<br>2. Hệ thống kiểm tra Chủ trọ đã thiết lập tài khoản ngân hàng nhận tiền.<br>3. Chủ trọ nhập mật khẩu hiện tại; hệ thống kiểm tra mật khẩu.<br>4. Hệ thống sinh và hiển thị địa chỉ tiếp nhận thông báo cùng khóa xác thực riêng cho Chủ trọ.<br>5. Chủ trọ khai báo thông tin này tại dịch vụ thông báo biến động số dư rồi xác nhận hoàn tất; hệ thống lưu cấu hình kết nối của Chủ trọ, áp dụng cho mọi nhà trọ của Chủ trọ, và bắt đầu tiếp nhận thông báo giao dịch hợp lệ.<br>Rẽ nhánh 1: 2.1 Chủ trọ chưa có tài khoản nhận tiền → Hệ thống yêu cầu thiết lập tài khoản nhận tiền trước.<br>Rẽ nhánh 2: 3.1 Mật khẩu sai → Hệ thống thông báo lỗi và yêu cầu nhập lại.<br>Rẽ nhánh 3: 1.1 Chủ trọ đang có kết nối và chọn ngắt kết nối, xác thực lại bằng mật khẩu hiện tại → Hệ thống vô hiệu hóa khóa xác thực; các giao dịch chuyển khoản sau đó được xác nhận thủ công.<br>Ghi chú: Chủ trọ tự sao chép địa chỉ tiếp nhận và khóa xác thực để cấu hình trên dịch vụ biến động số dư bên ngoài; ứng dụng không truy cập tài khoản ngân hàng của Chủ trọ. |
| **<Extend Use Case>** | Xác thực OTP qua SMS<br>Use case dùng chung, được gọi theo hai kiểu: Include (luôn thực hiện) từ Đăng ký tài khoản Chủ trọ (bước 3) và Quên mật khẩu (bước 3); Extend (chỉ thực hiện khi số điện thoại chưa được xác minh) từ Đăng nhập (bước 3) và Đăng ký tài khoản Chủ trọ (nhánh 2.3).<br>1. Hệ thống sinh mã OTP có thời hạn hiệu lực và gửi mã qua SMS đến số điện thoại của người dùng.<br>2. Người dùng nhập mã OTP vào ứng dụng.<br>3. Hệ thống kiểm tra tính chính xác, thời hạn hiệu lực và số lần nhập sai của mã OTP.<br>4. Hệ thống ghi nhận kết quả xác thực hợp lệ (với tài khoản đã có, đánh dấu số điện thoại đã xác minh) và quay về chức năng gọi.<br>Rẽ nhánh 1: 1.1 Gửi SMS không thành công → Hệ thống thông báo lỗi và cho phép yêu cầu gửi lại.<br>Rẽ nhánh 2: 3.1 Mã OTP sai hoặc đã hết hạn → Hệ thống thông báo lỗi; người dùng nhập lại hoặc yêu cầu gửi mã mới.<br>Rẽ nhánh 3: 3.2 Nhập sai mã OTP đủ 5 lần → Hệ thống vô hiệu hóa mã hiện tại; người dùng phải yêu cầu gửi mã OTP mới. |

##### 3.2.1.2 Quản lý nhà trọ và phòng

| **Tên use case** | Use case Quản lý nhà trọ và phòng |
| --- | --- |
| **Actor** | Chủ trọ |
| **Mô tả** | Chủ trọ thêm mới và cập nhật thông tin từng nhà trọ, thêm một hoặc nhiều phòng, cập nhật thông tin phòng, đánh dấu giữ chỗ, tạm ngừng sử dụng phòng và tra cứu phòng theo trạng thái hoặc khu/dãy. |
| **Pre-conditions** | Thêm và cập nhật nhà trọ: Chủ trọ đã đăng nhập.<br>Thêm phòng, Cập nhật/giữ chỗ/tạm ngừng phòng, Tra cứu phòng: Chủ trọ đã đăng nhập, đã có ít nhất một nhà trọ và đang chọn nhà trọ làm việc. |
| **Post-conditions** | Success: Thông tin nhà trọ hoặc phòng được lưu cập nhật; trạng thái phòng chuyển đổi đúng quy tắc nghiệp vụ.<br>Fail: Dữ liệu không hợp lệ hoặc trạng thái phòng hiện tại không cho phép thực hiện thao tác; hệ thống thông báo lỗi và giữ nguyên dữ liệu. |
| **Luồng sự kiện chính** | 1. Chủ trọ truy cập nhóm chức năng quản lý nhà trọ và phòng.<br>2. Hệ thống hiển thị danh sách nhà trọ hoặc danh sách phòng thuộc nhà trọ đang làm việc.<br>3. Chủ trọ chọn thực hiện một trong các chức năng:<br>Extend Use Case: Thêm và cập nhật nhà trọ<br>Extend Use Case: Thêm phòng<br>Extend Use Case: Cập nhật, đánh dấu giữ chỗ và tạm ngừng phòng<br>Extend Use Case: Tra cứu phòng theo trạng thái |
| **Luồng sự kiện phụ** | Chủ trọ hủy thao tác trước khi lưu: hệ thống không lưu thay đổi.<br>Khi Chủ trọ có từ hai nhà trọ trở lên: Chủ trọ chọn nhà trọ đang làm việc; mọi danh sách dữ liệu được lọc riêng theo nhà trọ đang chọn. |
| **<Extend Use Case>** | Thêm và cập nhật nhà trọ<br>1. Chủ trọ chọn thêm nhà trọ mới hoặc chọn một nhà trọ hiện có để cập nhật.<br>2. Chủ trọ nhập tên nhà trọ, địa chỉ, ngày dự kiến lập phiếu báo phí hằng tháng và số ngày cho phép thanh toán (mặc định đề xuất 5 ngày).<br>3. Hệ thống kiểm tra: tên và địa chỉ không để trống; tên nhà trọ không trùng với nhà trọ khác của cùng Chủ trọ; ngày dự kiến lập phiếu từ 1 đến 28; số ngày cho phép thanh toán là số nguyên dương.<br>4. Hệ thống lưu thông tin nhà trọ và thông báo thành công.<br>Rẽ nhánh 1: 1.1 Tài khoản Chủ trọ chưa có nhà trọ nào → Hệ thống yêu cầu tạo nhà trọ đầu tiên.<br>Rẽ nhánh 2: 3.1 Dữ liệu không hợp lệ hoặc trùng tên nhà trọ → Hệ thống thông báo lỗi để Chủ trọ điều chỉnh.<br>Ghi chú: Thay đổi ngày dự kiến lập phiếu và số ngày cho phép thanh toán chỉ áp dụng cho các phiếu chưa phát hành. |
| **<Extend Use Case>** | Thêm phòng<br>1. Chủ trọ nhập tên phòng, khu hoặc dãy (tùy chọn), diện tích (tùy chọn), số người ở tối đa, giá thuê tháng, ghi chú phòng (tùy chọn) và số lượng phòng cần tạo.<br>2. Hệ thống khởi tạo danh sách phòng theo số lượng; nếu số lượng lớn hơn 1, hệ thống lấy tên đã nhập làm tên gốc và đánh số thứ tự liên tiếp từ 1.<br>3. Hệ thống kiểm tra toàn bộ danh sách phòng dự kiến tạo: tên phòng không để trống và không trùng trong cùng nhà trọ; số lượng và số người ở tối đa là số nguyên lớn hơn hoặc bằng 1; diện tích (nếu nhập) là số dương; giá thuê tháng không âm.<br>4. Hệ thống lưu toàn bộ phòng mới với trạng thái Trống và cập nhật danh sách phòng.<br>Rẽ nhánh 1: 3.1 Có dữ liệu không hợp lệ hoặc có tên phòng bị trùng → Hệ thống báo rõ lỗi và tên phòng trùng, không lưu bất kỳ phòng nào trong lần thêm đó. |
| **<Extend Use Case>** | Cập nhật, đánh dấu giữ chỗ và tạm ngừng phòng<br>1. Chủ trọ chọn một phòng và chọn thao tác: chỉnh sửa thông tin, đánh dấu giữ chỗ, bỏ giữ chỗ, tạm ngừng sử dụng hoặc mở lại phòng.<br>2. Chỉnh sửa thông tin: Chủ trọ sửa tên phòng, khu/dãy, diện tích, số người ở tối đa, giá thuê tháng niêm yết hoặc ghi chú phòng; hệ thống kiểm tra hợp lệ và lưu thay đổi (giá thuê niêm yết mới không làm thay đổi giá thuê của hợp đồng đang hiệu lực).<br>3. Đánh dấu giữ chỗ / Bỏ giữ chỗ: Khi đánh dấu giữ chỗ, hệ thống kiểm tra phòng đang ở trạng thái Trống, Chủ trọ nhập ghi chú giữ chỗ (lưu tách biệt với ghi chú phòng) và hệ thống chuyển phòng sang trạng thái Đã giữ chỗ. Khi chọn bỏ giữ chỗ trên phòng Đã giữ chỗ, hệ thống xóa ghi chú giữ chỗ và chuyển phòng về trạng thái Trống.<br>4. Tạm ngừng sử dụng / Mở lại: Khi tạm ngừng, hệ thống kiểm tra phòng đang ở trạng thái Trống và chuyển phòng sang Tạm ngừng sử dụng (không nhận hợp đồng mới). Khi chọn mở lại trên phòng Tạm ngừng sử dụng, hệ thống chuyển phòng về trạng thái Trống.<br>Rẽ nhánh 1: 2.1 Dữ liệu chỉnh sửa không hợp lệ hoặc trùng tên phòng → Hệ thống thông báo lỗi.<br>Rẽ nhánh 2: 3.1 hoặc 4.1 Phòng không ở trạng thái Trống khi chọn giữ chỗ hoặc tạm ngừng → Hệ thống từ chối thao tác và nêu rõ lý do.<br>Ghi chú: Trạng thái Đang thuê chỉ được thiết lập khi lập hợp đồng và kết thúc khi phát hành phiếu thanh lý hợp đồng. |
| **<Extend Use Case>** | Tra cứu phòng theo trạng thái<br>1. Hệ thống hiển thị danh sách phòng của nhà trọ đang làm việc, sắp xếp theo khu hoặc dãy kèm trạng thái hiện tại (Trống, Đã giữ chỗ, Đang thuê, Tạm ngừng sử dụng).<br>2. Chủ trọ chọn điều kiện lọc theo trạng thái, theo khu/dãy hoặc nhập từ khóa tên phòng.<br>3. Hệ thống lọc và cập nhật danh sách phòng thỏa điều kiện.<br>4. Chủ trọ chọn một phòng trong danh sách; hệ thống hiển thị chi tiết phòng, ghi chú giữ chỗ hoặc thông tin hợp đồng đang hiệu lực (nếu có) cùng các thao tác tương ứng với trạng thái phòng.<br>Rẽ nhánh 1: 3.1 Không có phòng thỏa điều kiện tìm kiếm → Hệ thống hiển thị thông báo không tìm thấy kết quả. |

##### 3.2.1.3 Quản lý dịch vụ và đơn giá

| **Tên use case** | Use case Quản lý dịch vụ và đơn giá |
| --- | --- |
| **Actor** | Chủ trọ |
| **Mô tả** | Chủ trọ khai báo danh mục điện, nước và dịch vụ khác cho từng nhà trọ kèm phương pháp tính và đơn giá hiện hành; cập nhật đơn giá hoặc ngừng sử dụng dịch vụ. |
| **Pre-conditions** | Chủ trọ đã đăng nhập và đang chọn nhà trọ làm việc. |
| **Post-conditions** | Success: Dịch vụ mới, đơn giá mới hoặc trạng thái ngừng sử dụng được lưu cập nhật.<br>Fail: Dữ liệu hoặc loại phương pháp tính không hợp lệ; hệ thống thông báo lỗi và giữ nguyên dữ liệu. |
| **Luồng sự kiện chính** | 1. Chủ trọ truy cập chức năng quản lý dịch vụ của nhà trọ đang làm việc.<br>2. Hệ thống hiển thị danh sách các dịch vụ đã khai báo của nhà trọ.<br>3. Chủ trọ chọn thực hiện một trong các chức năng:<br>Extend Use Case: Khai báo dịch vụ, đơn giá và phương pháp tính<br>Extend Use Case: Cập nhật đơn giá và ngừng dịch vụ |
| **Luồng sự kiện phụ** | Chủ trọ hủy thao tác trước khi lưu: hệ thống không lưu thay đổi. |
| **<Extend Use Case>** | Khai báo dịch vụ, đơn giá và phương pháp tính<br>1. Chủ trọ chọn thêm dịch vụ, chọn loại khoản phí (Điện, Nước hoặc Khác), nhập tên dịch vụ, chọn phương pháp tính (theo chỉ số công tơ, theo số suất hoặc cố định mỗi tháng), nhập đơn giá và đơn vị tính.<br>2. Hệ thống kiểm tra: tên dịch vụ và đơn vị tính không để trống; tên dịch vụ không trùng trong cùng nhà trọ; đơn giá không âm; phương pháp tính phù hợp với loại khoản phí (điện chỉ tính theo chỉ số công tơ); mỗi nhà trọ có tối đa một dịch vụ Điện đang dùng và tối đa một dịch vụ Nước tính theo chỉ số công tơ đang dùng.<br>3. Hệ thống lưu dịch vụ mới với trạng thái Đang dùng.<br>Rẽ nhánh 1: 2.1 Dữ liệu không hợp lệ hoặc vi phạm ràng buộc số lượng dịch vụ công tơ → Hệ thống thông báo lỗi để Chủ trọ điều chỉnh. |
| **<Extend Use Case>** | Cập nhật đơn giá và ngừng dịch vụ<br>1. Chủ trọ chọn một dịch vụ trong danh sách và chọn cập nhật đơn giá hoặc ngừng sử dụng.<br>2. Cập nhật đơn giá: Chủ trọ nhập đơn giá mới; hệ thống kiểm tra đơn giá không âm, cập nhật đơn giá hiện hành của dịch vụ.<br>3. Ngừng sử dụng: Hệ thống chuyển trạng thái dịch vụ sang Ngừng; dịch vụ không còn xuất hiện để chọn khi lập hợp đồng mới và không được tính vào các phiếu báo phí lập sau thời điểm ngừng, nhưng vẫn giữ dữ liệu để tra cứu các phiếu cũ.<br>Rẽ nhánh 1: 2.1 Đơn giá mới âm hoặc sai định dạng → Hệ thống thông báo lỗi.<br>Ghi chú: Đơn giá mới chỉ áp dụng cho các phiếu báo phí được lập sau thời điểm cập nhật; các phiếu đã lập giữ nguyên đơn giá đã lưu trên từng dòng chi tiết. |

##### 3.2.1.4 Quản lý hợp đồng và thành viên

| **Tên use case** | Use case Quản lý hợp đồng và thành viên |
| --- | --- |
| **Actor** | Chủ trọ |
| **Mô tả** | Chủ trọ lập hợp đồng thuê phòng kèm hiện trạng phòng khi nhận phòng (nếu có), gia hạn và điều chỉnh hợp đồng; hệ thống tự động tạo hoặc liên kết tài khoản Khách thuê cho thành viên có số điện thoại và tự động nhắc Chủ trọ khi hợp đồng sắp hết hạn hoặc quá ngày kết thúc. |
| **Pre-conditions** | Lập hợp đồng: Chủ trọ đã đăng nhập; nhà trọ đang làm việc có phòng ở trạng thái Trống hoặc Đã giữ chỗ.<br>Gia hạn và điều chỉnh hợp đồng: Chủ trọ đã đăng nhập; hợp đồng đang ở trạng thái Đang hiệu lực.<br>Nhắc thời hạn hợp đồng tự động: Hợp đồng đang ở trạng thái Đang hiệu lực; hệ thống tự thực hiện, không yêu cầu Chủ trọ đăng nhập. |
| **Post-conditions** | Success: Hợp đồng, thành viên, chỉ số ban đầu và hiện trạng phòng khi nhận phòng (nếu có) được lưu; trạng thái phòng chuyển sang Đang thuê (khi lập mới); thay đổi hợp đồng được ghi nhật ký; tài khoản thành viên được tạo hoặc liên kết; thông báo liên quan được lưu và gửi đi.<br>Fail: Dữ liệu không hợp lệ hoặc xung đột trạng thái phòng; hệ thống thông báo lỗi và không lưu thay đổi. |
| **Luồng sự kiện chính** | 1. Chủ trọ truy cập nhóm chức năng quản lý hợp đồng.<br>2. Hệ thống hiển thị danh sách hợp đồng của nhà trọ đang làm việc.<br>3. Chủ trọ chọn thực hiện một trong các chức năng:<br>Extend Use Case: Lập hợp đồng<br>Extend Use Case: Gia hạn và điều chỉnh hợp đồng<br>Use case dùng chung: Tạo và liên kết tài khoản Khách thuê (được gọi từ các chức năng khác, không do tác nhân chọn trực tiếp). |
| **Luồng sự kiện phụ** | Chủ trọ hủy thao tác trước khi lưu: hệ thống không lưu thay đổi.<br>Nhắc thời hạn tự động: Khi hợp đồng còn 30 ngày đến ngày kết thúc, hệ thống lưu thông báo và gửi cho Chủ trọ để trao đổi với khách về việc gia hạn hoặc trả phòng. Khi hợp đồng đã quá ngày kết thúc nhưng chưa gia hạn và chưa có ngày chấm dứt, hợp đồng vẫn giữ trạng thái Đang hiệu lực, hệ thống tiếp tục lập phiếu báo phí định kỳ và nhắc Chủ trọ hằng tháng vào ngày dự kiến lập phiếu. |
| **<Extend Use Case>** | Lập hợp đồng<br>1. Chủ trọ chọn một phòng đang Trống hoặc Đã giữ chỗ và chọn lập hợp đồng.<br>2. Chủ trọ nhập ngày bắt đầu, ngày kết thúc, giá thuê tháng, tiền cọc, ngày nhận cọc, danh sách dịch vụ áp dụng kèm số suất, chỉ số điện nước ban đầu cho các khoản tính theo công tơ, điều khoản khác (tùy chọn), ảnh chứng từ đã ký và có thể ghi hiện trạng phòng khi nhận phòng (tài sản, nội thất, số lượng chìa khóa) kèm hình ảnh (tùy chọn).<br>3. Chủ trọ nhập danh sách thành viên ở gồm họ tên, số điện thoại (nếu có) và có thể bổ sung ngày sinh, số căn cước công dân hoặc hộ chiếu, quê quán; Chủ trọ chọn đúng một thành viên làm người đứng tên.<br>4. Hệ thống kiểm tra: đủ dữ liệu bắt buộc; ngày bắt đầu không sau ngày hiện tại; ngày kết thúc sau ngày bắt đầu; có đúng một người đứng tên; các số tiền và chỉ số không âm; có đủ chỉ số ban đầu cho mọi khoản tính theo công tơ; phòng không có hợp đồng khác đang hiệu lực.<br>5. Hệ thống lưu hợp đồng ở trạng thái Đang hiệu lực, ghi nhận riêng tiền cọc đang giữ (không cộng vào doanh thu), lưu chỉ số điện nước ban đầu thành một bản ghi chỉ số đã chốt của phòng, chuyển phòng sang trạng thái Đang thuê và xóa ghi chú giữ chỗ (nếu có).<br>6. Thực hiện Include Use Case: Tạo và liên kết tài khoản Khách thuê.<br>Rẽ nhánh 1: 2.1 Ngày bắt đầu thuộc tháng trước tháng nhập hợp đồng (khách đã ở trước khi dùng ứng dụng) → Chủ trọ được nhập ngày bắt đầu ở quá khứ và nhập chỉ số công tơ tại ngày nhập hợp đồng làm chỉ số ban đầu; hệ thống không lập phiếu cho tháng nhập hợp đồng và các tháng trước đó, phiếu đầu tiên là phiếu của tháng kế tiếp. Khoản khách còn nợ (nếu có) không nhập khi lập hợp đồng mà Chủ trọ ghi bằng dòng điều chỉnh “Công nợ tồn trước khi dùng ứng dụng” trên phiếu đầu tiên. Khi ngày bắt đầu thuộc tháng nhập hợp đồng, hệ thống lập phiếu của tháng bắt đầu hợp đồng theo quy tắc kỳ lẻ.<br>Rẽ nhánh 2: 4.1 Số lượng thành viên vượt số người ở tối đa của phòng → Hệ thống hiển thị cảnh báo; nếu Chủ trọ xác nhận tiếp tục thì chuyển sang bước 5.<br>Rẽ nhánh 3: 4.2 Dữ liệu không hợp lệ → Hệ thống thông báo lỗi.<br>Rẽ nhánh 4: 4.3 Ngày bắt đầu sau ngày hiện tại → Hệ thống từ chối lưu và hướng dẫn sử dụng chức năng “Đánh dấu giữ chỗ”. |
| **<Extend Use Case>** | Gia hạn và điều chỉnh hợp đồng<br>1. Chủ trọ mở hợp đồng Đang hiệu lực và chọn cập nhật hợp đồng.<br>2. Chủ trọ chỉnh sửa ngày kết thúc, giá thuê tháng, dịch vụ áp dụng và số suất, điều khoản khác, ghi chú hiện trạng khi nhận phòng cùng hình ảnh, thêm hoặc bớt thành viên, đổi người đứng tên hoặc bổ sung ảnh chứng từ.<br>3. Hệ thống kiểm tra: ngày kết thúc sau ngày bắt đầu; hợp đồng vẫn có đúng một người đứng tên; các số tiền và số suất hợp lệ.<br>4. Hệ thống lưu cập nhật hợp đồng và ghi nhật ký thay đổi (người thực hiện, thời điểm, dữ liệu trước và sau).<br>5. Nếu Chủ trọ đã thêm thành viên mới, thực hiện Extend Use Case: Tạo và liên kết tài khoản Khách thuê.<br>6. Hệ thống lưu thông báo và gửi cho các thành viên đang ở của hợp đồng.<br>Rẽ nhánh 1: 3.1 Dữ liệu không hợp lệ → Hệ thống thông báo lỗi.<br>Rẽ nhánh 2: 4.1 Có thành viên rời hợp đồng → Hệ thống ghi nhận ngày rời; từ thời điểm này tài khoản của thành viên đã rời không còn quyền xem hợp đồng và không nhận thông báo mới của hợp đồng, trong khi Chủ trọ vẫn tra cứu được lịch sử thành viên.<br>Ghi chú: Các thay đổi về giá thuê, dịch vụ và số suất chỉ áp dụng cho các phiếu báo phí lập sau thời điểm cập nhật. |
| **<Extend Use Case>** | Tạo và liên kết tài khoản Khách thuê<br>Use case dùng chung, được gọi theo hai kiểu: Include (luôn thực hiện) từ Lập hợp đồng (bước 6); Extend (chỉ thực hiện khi Chủ trọ thêm thành viên mới) từ Gia hạn và điều chỉnh hợp đồng (bước 5).<br>1. Hệ thống duyệt qua từng thành viên vừa được thêm vào hợp đồng.<br>2. Hệ thống kiểm tra thành viên có khai báo số điện thoại hay không.<br>3. Với thành viên có số điện thoại, hệ thống kiểm tra số điện thoại đã có tài khoản trong hệ thống hay chưa.<br>4. Nếu chưa có tài khoản, hệ thống tạo tài khoản mới với vai trò Khách thuê (số điện thoại chưa xác minh), sinh mật khẩu ban đầu và liên kết tài khoản với thành viên hợp đồng.<br>5. Hệ thống hiển thị thông tin đăng nhập ban đầu trên màn hình để Chủ trọ chuyển cho Khách thuê.<br>Rẽ nhánh 1: 2.1 Thành viên không có số điện thoại → Hệ thống chỉ lưu thông tin người cư trú trong hợp đồng, không tạo tài khoản.<br>Rẽ nhánh 2: 3.1 Số điện thoại đã có tài khoản → Hệ thống thông báo cho Chủ trọ, liên kết tài khoản hiện có với thành viên hợp đồng (tài khoản từ đó có quyền truy cập với vai trò Khách thuê đối với hợp đồng này), không tạo tài khoản trùng, không thay đổi mật khẩu và giữ nguyên quyền Chủ trọ nếu có. |

##### 3.2.1.5 Quản lý chỉ số điện nước

| **Tên use case** | Use case Quản lý chỉ số điện nước |
| --- | --- |
| **Actor** | Chủ trọ |
| **Mô tả** | Chủ trọ ghi nhận và chốt chỉ số công tơ điện, nước cuối mỗi tháng kèm hình ảnh cho từng phòng; điều chỉnh chỉ số đã chốt khi phiếu báo phí sử dụng chỉ số đó chưa phát hành. |
| **Pre-conditions** | Chủ trọ đã đăng nhập và đang chọn nhà trọ làm việc; phòng có hợp đồng Đang hiệu lực áp dụng dịch vụ điện hoặc nước tính theo chỉ số công tơ và đã có chỉ số chốt kỳ trước (hoặc chỉ số ban đầu khi lập hợp đồng). |
| **Post-conditions** | Success: Bản ghi chỉ số điện nước đã chốt kèm hình ảnh công tơ được lưu làm căn cứ tính phí và hiển thị cho Khách thuê của phòng; thao tác sửa chỉ số đã chốt được ghi nhật ký thay đổi.<br>Fail: Chỉ số mới nhỏ hơn chỉ số cũ hoặc phiếu báo phí sử dụng chỉ số đó đã phát hành; hệ thống từ chối lưu và giữ nguyên dữ liệu. |
| **Luồng sự kiện chính** | 1. Chủ trọ truy cập chức năng quản lý chỉ số điện nước của nhà trọ đang làm việc.<br>2. Hệ thống hiển thị danh sách phòng đang có hợp đồng Đang hiệu lực của nhà trọ.<br>Extend Use Case: Ghi nhận và chốt chỉ số điện nước |
| **Luồng sự kiện phụ** | Chủ trọ hủy thao tác trước khi chốt: hệ thống không lưu dữ liệu. |
| **<Extend Use Case>** | Ghi nhận và chốt chỉ số điện nước<br>1. Chủ trọ chọn kỳ ghi (tháng K, đọc vào cuối tháng K để tính vào phiếu báo phí kỳ K+1) và chọn phòng cần ghi nhận.<br>2. Hệ thống hiển thị chỉ số đã chốt gần nhất của các khoản điện, nước tính theo công tơ tại phòng đó.<br>3. Chủ trọ nhập chỉ số mới và đính kèm hình ảnh công tơ tương ứng.<br>4. Hệ thống đối chiếu chỉ số mới không nhỏ hơn chỉ số đã chốt lần trước.<br>5. Chủ trọ xác nhận chốt chỉ số; hệ thống lưu chỉ số đã chốt kèm hình ảnh công tơ và cho phép Khách thuê của phòng tra cứu.<br>Rẽ nhánh 1: 4.1 Chỉ số mới nhỏ hơn chỉ số cũ → Hệ thống từ chối chốt chỉ số và thông báo yêu cầu kiểm tra lại.<br>Rẽ nhánh 2: 1.1 Chủ trọ chọn chỉnh sửa một bản ghi chỉ số đã chốt → Hệ thống kiểm tra chưa có phiếu báo phí Đã phát hành nào tham chiếu đến lần ghi chỉ số này; nếu thỏa điều kiện và chỉ số sửa hợp lệ, hệ thống cập nhật chỉ số mới và ghi nhật ký thay đổi (người thực hiện, thời điểm, giá trị trước và sau). Nếu đã có phiếu phát hành sử dụng chỉ số đó, hệ thống từ chối chỉnh sửa. |

##### 3.2.1.6 Quản lý phiếu báo phí

| **Tên use case** | Use case Quản lý phiếu báo phí |
| --- | --- |
| **Actor** | Chủ trọ |
| **Mô tả** | Hệ thống tự động lập phiếu báo phí nháp hằng tháng hoặc Chủ trọ lập thủ công; Chủ trọ kiểm tra, điều chỉnh dòng phí, xóa phiếu nháp lập sai, phát hành phiếu và chỉnh sửa phiếu đã phát hành khi chưa phát sinh thanh toán được xác nhận. |
| **Pre-conditions** | Lập phiếu báo phí nháp tự động theo kỳ: Đến ngày dự kiến lập phiếu của nhà trọ và nhà trọ có hợp đồng Đang hiệu lực (hệ thống tự thực hiện, không yêu cầu Chủ trọ đăng nhập).<br>Lập phiếu nháp thủ công, Kiểm tra và phát hành phiếu, Điều chỉnh phiếu đã phát hành: Chủ trọ đã đăng nhập và đang chọn nhà trọ làm việc có hợp đồng Đang hiệu lực. |
| **Post-conditions** | Success: Phiếu báo phí được lưu ở trạng thái Nháp hoặc Đã phát hành đúng quy tắc tính phí; việc chỉnh sửa phiếu đã phát hành được lưu nhật ký thay đổi; thông báo được lưu và gửi đến người nhận.<br>Fail: Phát hành bị từ chối khi phiếu còn khoản tính theo công tơ thiếu chỉ số đã chốt (thiếu chỉ số không ngăn việc lập phiếu nháp); điều chỉnh bị từ chối khi phiếu đã có thanh toán được xác nhận; dữ liệu nhập không hợp lệ. Hệ thống thông báo lỗi và giữ nguyên dữ liệu. |
| **Luồng sự kiện chính** | 1. Chủ trọ truy cập chức năng quản lý phiếu báo phí.<br>2. Hệ thống hiển thị danh sách phiếu báo phí của nhà trọ đang làm việc theo kỳ tháng và trạng thái.<br>3. Chủ trọ chọn thực hiện một trong các chức năng:<br>Extend Use Case: Lập phiếu báo phí nháp<br>Extend Use Case: Kiểm tra và phát hành phiếu báo phí<br>Extend Use Case: Điều chỉnh phiếu đã phát hành |
| **Luồng sự kiện phụ** | Chủ trọ hủy thao tác trước khi lưu: hệ thống không lưu thay đổi. |
| **<Extend Use Case>** | Lập phiếu báo phí nháp<br>1. Đến ngày dự kiến lập phiếu hằng tháng của nhà trọ, hệ thống tự lập phiếu; hoặc Chủ trọ chọn lập phiếu báo phí cho một hợp đồng ở kỳ tháng M.<br>2. Hệ thống kiểm tra hợp đồng đang ở trạng thái Đang hiệu lực, chưa có phiếu thanh lý, chưa có phiếu định kỳ của kỳ M (phiếu nháp đã bị Chủ trọ xóa cũng được tính là đã có nên hệ thống không tự lập lại) và kỳ M không phải tháng nhập hợp đồng hoặc tháng trước đó của hợp đồng có ngày bắt đầu thuộc tháng trước tháng nhập hợp đồng.<br>3. Hệ thống tính toán và khởi tạo các dòng chi tiết từ những dịch vụ đang áp dụng có trạng thái Đang dùng: tiền phòng kỳ M thu trước (trọn tháng bằng giá thuê hợp đồng; nếu bắt đầu giữa tháng M thì bằng số ngày tính cả hai đầu × giá thuê tháng / 30 làm tròn đến 1.000 đồng), các dịch vụ theo số suất và cố định thu trước đủ tháng M, tiền điện nước theo công tơ thu sau của tháng M−1 (lấy chỉ số chốt cuối tháng M−1 trừ chỉ số đã tính gần nhất hoặc chỉ số ban đầu, nhân đơn giá hiện hành), các khoản chi phí sự cố do Khách thuê chịu đã ở trạng thái Hoàn tất chưa từng đưa vào phiếu.<br>4. Hệ thống lưu cố định đơn giá, số lượng, chỉ số cũ/mới và thành tiền trên từng dòng, lưu phiếu ở trạng thái Nháp và gửi thông báo để Chủ trọ kiểm tra.<br>Rẽ nhánh 1: 2.1 Hợp đồng đã có phiếu định kỳ kỳ M (kể cả phiếu nháp đã bị xóa), đã có phiếu thanh lý hoặc kỳ M là tháng nhập hợp đồng hoặc tháng trước đó của hợp đồng có ngày bắt đầu thuộc tháng trước tháng nhập hợp đồng → Hệ thống bỏ qua, không tạo phiếu; riêng phiếu nháp đã bị xóa, Chủ trọ vẫn lập lại được bằng cách chọn lập phiếu báo phí cho hợp đồng.<br>Rẽ nhánh 2: 3.1 Phiếu thuộc tháng bắt đầu hợp đồng mới → Hệ thống không tạo dòng điện nước (điện nước tháng đầu được tính vào phiếu kỳ kế tiếp).<br>Rẽ nhánh 3: 3.2 Chưa có đủ chỉ số chốt cuối tháng M−1 cho khoản tính theo công tơ → Hệ thống chưa tính dòng thiếu chỉ số và đánh dấu phiếu nháp đang thiếu chỉ số. |
| **<Extend Use Case>** | Kiểm tra và phát hành phiếu báo phí<br>1. Chủ trọ mở một phiếu báo phí Nháp; hệ thống tự động cập nhật lại các dòng điện, nước theo chỉ số đã chốt mới nhất rồi hiển thị chi tiết phiếu.<br>2. Chủ trọ giữ nguyên mức phí mặc định, sửa số tiền hoặc miễn phí (0 đồng) cho dòng dịch vụ (kèm lý do tùy chọn), hoặc thêm dòng điều chỉnh tăng/giảm kèm lý do bắt buộc (kể cả dòng “Công nợ tồn trước khi dùng ứng dụng” trên phiếu đầu tiên của hợp đồng có khách đã ở trước khi dùng ứng dụng); hệ thống giữ nguyên đơn giá mặc định để đối chiếu và tính lại tổng phiếu.<br>3. Chủ trọ chọn phát hành phiếu; hệ thống tính lại dòng điện nước theo chỉ số chốt hiện tại và kiểm tra điều kiện đủ chỉ số chốt hợp lệ cho mọi khoản công tơ (trừ phiếu của tháng bắt đầu hợp đồng).<br>4. Hệ thống chuyển phiếu sang trạng thái Đã phát hành, ghi nhận ngày phát hành thực tế, tính hạn thanh toán bằng ngày phát hành cộng số ngày cho phép thanh toán của nhà trọ, lưu thông báo và gửi đến tất cả thành viên có tài khoản của hợp đồng.<br>Rẽ nhánh 1: 3.1 Phiếu còn khoản tính theo công tơ thiếu chỉ số chốt → Hệ thống từ chối phát hành, chỉ rõ khoản thiếu và giữ phiếu ở trạng thái Nháp.<br>Rẽ nhánh 2: 2.1 Chủ trọ chọn xóa phiếu Nháp chưa phát hành (ví dụ phiếu lập sai kỳ) → Hệ thống xóa các dòng chi tiết, chuyển phiếu sang trạng thái đã bỏ và không tự lập lại phiếu nháp cho kỳ đó. |
| **<Extend Use Case>** | Điều chỉnh phiếu đã phát hành<br>1. Chủ trọ mở một phiếu báo phí Đã phát hành và chọn chỉnh sửa.<br>2. Hệ thống kiểm tra phiếu chưa có bất kỳ khoản thanh toán nào ở trạng thái Đã xác nhận.<br>3. Chủ trọ cập nhật số tiền các dòng cần sửa và nhập lý do điều chỉnh.<br>4. Hệ thống kiểm tra tính hợp lệ của dữ liệu và lý do, tính lại tổng tiền trên cùng mã phiếu (giữ nguyên hạn thanh toán), ghi nhật ký thay đổi (người thực hiện, thời điểm, lý do, dữ liệu trước và sau) và đánh dấu phiếu “Đã điều chỉnh”.<br>5. Hệ thống giữ nguyên mã tham chiếu của phiếu (mã VietQR luôn hiển thị số còn thiếu hiện tại) và các báo chuyển khoản đang chờ xác nhận, rồi lưu thông báo nội dung điều chỉnh và gửi cho các thành viên có tài khoản của hợp đồng.<br>Rẽ nhánh 1: 2.1 Phiếu đã có ít nhất một khoản thanh toán Đã xác nhận → Hệ thống từ chối cho sửa hoặc hủy phiếu; Chủ trọ xử lý chênh lệch bằng cách thêm dòng điều chỉnh kèm lý do vào phiếu báo phí kỳ sau hoặc phiếu thanh lý.<br>Rẽ nhánh 2: 4.1 Dữ liệu số tiền không hợp lệ hoặc bỏ trống lý do điều chỉnh → Hệ thống thông báo lỗi. |

##### 3.2.1.7 Tra cứu thông tin thuê

| **Tên use case** | Use case Tra cứu thông tin thuê |
| --- | --- |
| **Actor** | Khách thuê |
| **Mô tả** | Khách thuê tra cứu thông tin phòng, hợp đồng, thông tin bàn giao, chỉ số điện nước kèm ảnh công tơ, phiếu báo phí, công nợ và lịch sử thanh toán thuộc các hợp đồng mà mình là thành viên chưa rời. |
| **Pre-conditions** | Người dùng đã đăng nhập với vai trò Khách thuê. |
| **Post-conditions** | Success: Hệ thống hiển thị đúng phạm vi dữ liệu của hợp đồng mà tài khoản là thành viên chưa rời (bao gồm cả lịch sử hợp đồng đã thanh lý).<br>Fail: Yêu cầu truy cập dữ liệu ngoài phạm vi hợp đồng được cấp quyền bị hệ thống từ chối. |
| **Luồng sự kiện chính** | 1. Khách thuê truy cập giao diện tra cứu thông tin thuê.<br>2. Hệ thống xác định danh sách các hợp đồng mà tài khoản là thành viên chưa rời.<br>Extend Use Case: Tra cứu hợp đồng, phiếu báo phí và công nợ |
| **Luồng sự kiện phụ** | Không có. |
| **<Extend Use Case>** | Tra cứu hợp đồng, phiếu báo phí và công nợ<br>1. Khách thuê chọn hợp đồng cần xem (nếu thuộc nhiều hợp đồng) và chọn mục thông tin: chi tiết phòng và hợp đồng, thông tin bàn giao, chỉ số điện nước, phiếu báo phí hoặc lịch sử thanh toán.<br>2. Hệ thống kiểm tra quyền truy cập của tài khoản đối với hợp đồng và đối tượng dữ liệu được yêu cầu.<br>3. Hệ thống hiển thị thông tin tương ứng: thông tin phòng, thời hạn, giá thuê, tiền cọc, dịch vụ áp dụng, danh sách họ tên thành viên, thông tin bàn giao nhận/trả phòng, chỉ số và ảnh công tơ, chi tiết từng dòng của phiếu báo phí (kèm nhãn “Đã điều chỉnh” và lý do nếu có), hạn thanh toán, tổng phải trả, số đã trả và số còn thiếu.<br>Rẽ nhánh 1: 1.1 Tài khoản chưa gắn với hợp đồng nào hoặc đã rời khỏi tất cả hợp đồng → Hệ thống hiển thị thông báo chưa có dữ liệu thuê.<br>Rẽ nhánh 2: 2.1 Tài khoản yêu cầu dữ liệu thuộc hợp đồng không có quyền → Hệ thống từ chối truy cập.<br>Ghi chú: Để bảo vệ dữ liệu cá nhân, hệ thống ẩn ngày sinh, số giấy tờ tùy thân và quê quán của các thành viên khác đối với Khách thuê. |

##### 3.2.1.8 Thanh toán VietQR và báo chuyển khoản

| **Tên use case** | Use case Thanh toán VietQR và báo chuyển khoản |
| --- | --- |
| **Actor** | Khách thuê |
| **Mô tả** | Khách thuê xem mã VietQR thanh toán cho phiếu báo phí còn số còn thiếu và gửi báo đã chuyển khoản kèm số tiền và ảnh chứng từ khi khoản chuyển chưa được xác nhận tự động. |
| **Pre-conditions** | Khách thuê đã đăng nhập, là thành viên chưa rời của hợp đồng; phiếu báo phí ở trạng thái Đã phát hành và còn số tiền chưa thanh toán lớn hơn 0. |
| **Post-conditions** | Success: Mã VietQR của phiếu được hiển thị (không lưu và không tạo bản ghi thanh toán), hoặc bản ghi báo chuyển khoản ở trạng thái Chờ xác nhận kèm số tiền và ảnh chứng từ được tạo và thông báo cho Chủ trọ; công nợ của phiếu chưa giảm cho đến khi khoản thanh toán được xác nhận.<br>Fail: Số tiền báo chuyển khoản không hợp lệ, Chủ trọ chưa thiết lập tài khoản nhận tiền hoặc phiếu không còn số còn thiếu; hệ thống thông báo lỗi và giữ nguyên dữ liệu. |
| **Luồng sự kiện chính** | 1. Khách thuê mở chi tiết một phiếu báo phí còn số tiền chưa thanh toán.<br>2. Hệ thống hiển thị số tiền còn thiếu và các báo chuyển khoản hiện có của phiếu.<br>3. Khách thuê chọn thực hiện một trong hai chức năng:<br>Extend Use Case: Xem mã VietQR thanh toán<br>Extend Use Case: Báo chuyển khoản |
| **Luồng sự kiện phụ** | Khách thuê hủy thao tác trước khi xác nhận: hệ thống không lưu thay đổi. |
| **<Extend Use Case>** | Xem mã VietQR thanh toán<br>1. Khách thuê mở phiếu báo phí còn số còn thiếu và chọn “Thanh toán”.<br>2. Hệ thống kiểm tra phiếu còn số còn thiếu lớn hơn 0 và chưa được chuyển vào phiếu thanh lý.<br>3. Hệ thống kiểm tra Chủ trọ đã thiết lập tài khoản ngân hàng nhận tiền.<br>4. Hệ thống tính mã tham chiếu của phiếu từ mã phiếu và hiển thị mã VietQR điền sẵn tài khoản nhận của Chủ trọ, số còn thiếu hiện tại của phiếu và nội dung chuyển khoản chứa mã tham chiếu.<br>Rẽ nhánh 1: 2.1 Phiếu không còn số còn thiếu (bao gồm phiếu thanh lý có tổng nhỏ hơn hoặc bằng 0) hoặc đã chuyển vào phiếu thanh lý → Hệ thống thông báo không hiển thị mã.<br>Rẽ nhánh 2: 3.1 Chủ trọ chưa thiết lập tài khoản ngân hàng nhận tiền → Hệ thống thông báo chưa thể hiển thị mã.<br>Ghi chú: Mã tham chiếu cố định cho mỗi phiếu và không được lưu thành dữ liệu riêng; mã VietQR không được lưu mà được tạo lại mỗi lần xem. Việc xem mã không tạo bản ghi thanh toán và không làm giảm công nợ. Khách thuê quét mã và chuyển khoản trên ứng dụng ngân hàng bên ngoài; có thể chuyển một phần hoặc toàn bộ số còn thiếu, hoặc nhiều lần cho cùng một phiếu bằng cùng một mã. |
| **<Extend Use Case>** | Báo chuyển khoản<br>1. Sau khi chuyển khoản, Khách thuê mở phiếu báo phí tương ứng, chọn “Tôi đã chuyển”, nhập số tiền đã chuyển và đính kèm hình ảnh chứng từ giao dịch.<br>2. Hệ thống kiểm tra số tiền lớn hơn 0.<br>3. Hệ thống tạo bản ghi thanh toán hình thức chuyển khoản ở trạng thái Chờ xác nhận kèm ảnh chứng từ, tự động ghi họ tên của tài khoản Khách thuê báo chuyển khoản, đồng thời lưu thông báo và gửi cho Chủ trọ.<br>Rẽ nhánh 1: 2.1 Số tiền nhỏ hơn hoặc bằng 0 → Hệ thống thông báo lỗi.<br>Ghi chú: Báo chuyển khoản chưa làm giảm công nợ; khoản tiền chỉ được ghi nhận khi Chủ trọ xác nhận hoặc khi hệ thống tự động xác nhận giao dịch ngân hàng tương ứng. |

##### 3.2.1.9 Xác nhận thanh toán và đối chiếu giao dịch

| **Tên use case** | Use case Xác nhận thanh toán và đối chiếu giao dịch |
| --- | --- |
| **Actor** | Chủ trọ, Dịch vụ thông báo biến động số dư |
| **Mô tả** | Hệ thống tiếp nhận thông báo biến động số dư để tự động ghi nhận thanh toán; hỗ trợ Chủ trọ xác nhận hoặc từ chối báo chuyển khoản, đối chiếu thủ công các giao dịch ngân hàng chưa tự ghi nhận và ghi nhận thanh toán tiền mặt. |
| **Pre-conditions** | Xác nhận báo chuyển khoản, Ghi nhận thanh toán tiền mặt: Chủ trọ đã đăng nhập và đang chọn nhà trọ làm việc.<br>Đối chiếu thủ công giao dịch không khớp: Chủ trọ đã đăng nhập.<br>Tự động xác nhận giao dịch ngân hàng: Chủ trọ đã kết nối dịch vụ thông báo biến động số dư (hệ thống tự động xử lý khi nhận thông báo, không yêu cầu Chủ trọ đăng nhập). |
| **Post-conditions** | Success: Khoản thanh toán được chuyển sang hoặc được tạo ở trạng thái Đã xác nhận, liên kết với giao dịch ngân hàng (nếu có); số đã trả và số còn thiếu của phiếu được tính lại từ các thanh toán đã xác nhận, phần vượt tổng tiền phiếu được hiển thị là “Dư – cần hoàn cho khách”; thông báo kết quả được gửi đến người liên quan.<br>Fail: Thông báo sai khóa xác thực, giao dịch trùng lặp, báo chuyển khoản đã bị từ chối hoặc đã được xác nhận trước đó; công nợ của phiếu giữ nguyên. |
| **Luồng sự kiện chính** | 1. Chủ trọ truy cập nhóm chức năng quản lý thanh toán và giao dịch ngân hàng (hoặc Dịch vụ thông báo biến động số dư gửi thông báo giao dịch tiền vào đến hệ thống).<br>2. Với Chủ trọ, hệ thống hiển thị danh sách báo chuyển khoản chờ xác nhận, danh sách giao dịch ngân hàng hoặc thông tin phiếu báo phí.<br>3. Hệ thống thực hiện chức năng tương ứng:<br>Extend Use Case: Xác nhận báo chuyển khoản (Chủ trọ)<br>Extend Use Case: Tự động xác nhận giao dịch ngân hàng (Dịch vụ thông báo biến động số dư)<br>Extend Use Case: Đối chiếu thủ công giao dịch không khớp (Chủ trọ)<br>Extend Use Case: Ghi nhận thanh toán tiền mặt (Chủ trọ) |
| **Luồng sự kiện phụ** | Chủ trọ hủy thao tác trước khi xác nhận: hệ thống không lưu thay đổi. |
| **<Extend Use Case>** | Xác nhận báo chuyển khoản<br>1. Chủ trọ mở một bản ghi báo chuyển khoản đang ở trạng thái Chờ xác nhận để xem thông tin số tiền, người báo và ảnh chứng từ.<br>2. Chủ trọ kiểm tra số tiền thực nhận trong tài khoản ngân hàng của mình rồi chọn xác nhận đã nhận tiền; nếu số tiền thực nhận khác số tiền khách báo, Chủ trọ nhập lại số tiền thực nhận.<br>3. Hệ thống kiểm tra bản ghi vẫn đang ở trạng thái Chờ xác nhận.<br>4. Hệ thống cập nhật bản ghi sang trạng thái Đã xác nhận kèm thời điểm xác nhận, tính lại số còn thiếu của phiếu, lưu thông báo và gửi cho Khách thuê.<br>Rẽ nhánh 1: 2.1 Chủ trọ chọn từ chối và nhập lý do (do chưa nhận được tiền hoặc sai thông tin) → Hệ thống chuyển bản ghi sang trạng thái Từ chối, giữ nguyên công nợ và gửi thông báo kèm lý do cho Khách thuê.<br>Rẽ nhánh 2: 3.1 Bản ghi không còn ở trạng thái Chờ xác nhận (đã được xác nhận tự động trước đó hoặc đã bị từ chối) → Hệ thống từ chối xác nhận để chống ghi nhận trùng.<br>Ghi chú: Nếu khoản tiền thực nhận đã được tự động ghi nhận bằng một bản ghi khác (ví dụ do số tiền khách báo khác số tiền thực chuyển), Chủ trọ chọn từ chối báo chuyển khoản còn lại để tránh tính hai lần. |
| **<Extend Use Case>** | Tự động xác nhận giao dịch ngân hàng<br>1. Khi có tiền vào tài khoản nhận của Chủ trọ, dịch vụ thông báo biến động số dư gửi thông tin giao dịch đến địa chỉ tiếp nhận của Chủ trọ.<br>2. Hệ thống kiểm tra tính hợp lệ của khóa xác thực đi kèm thông báo.<br>3. Hệ thống kiểm tra mã giao dịch ngân hàng chưa từng được lưu trước đó.<br>4. Hệ thống lưu bản ghi giao dịch ngân hàng của Chủ trọ gồm mã giao dịch, số tiền, thời điểm và nội dung chuyển khoản, rồi tìm mã tham chiếu của phiếu trong nội dung chuyển khoản, trong số các phiếu báo phí của tất cả nhà trọ thuộc Chủ trọ.<br>5. Hệ thống kiểm tra phiếu tìm được có thuộc trường hợp phải đối chiếu thủ công hay không: phiếu đã chuyển vào phiếu thanh lý, hoặc phiếu đã có thanh toán chuyển khoản do Chủ trọ xác nhận thủ công với cùng số tiền mà chưa gắn với giao dịch ngân hàng nào.<br>6. Nếu phiếu có báo chuyển khoản đang Chờ xác nhận với cùng số tiền, hệ thống chọn báo chuyển khoản cũ nhất, gắn giao dịch vào bản ghi đó, chuyển bản ghi sang Đã xác nhận và đánh dấu giao dịch Đã khớp; nếu không, hệ thống tạo bản ghi thanh toán hình thức chuyển khoản ở trạng thái Đã xác nhận với số tiền thực nhận, gắn với giao dịch và đánh dấu giao dịch Đã khớp.<br>7. Hệ thống gửi thông báo cho Khách thuê và Chủ trọ.<br>Rẽ nhánh 1: 2.1 Khóa xác thực không hợp lệ → Hệ thống từ chối tiếp nhận và không lưu dữ liệu.<br>Rẽ nhánh 2: 3.1 Mã giao dịch ngân hàng đã tồn tại → Hệ thống bỏ qua thông báo lặp.<br>Rẽ nhánh 3: 4.1 Nội dung chuyển khoản không chứa mã tham chiếu nào của ứng dụng → Hệ thống lưu giao dịch ở trạng thái Không ghi nhận kèm lý do và không gửi thông báo.<br>Rẽ nhánh 4: 5.1 Phiếu thuộc trường hợp phải đối chiếu thủ công → Hệ thống lưu giao dịch ở trạng thái Cần đối chiếu kèm lý do, không tạo thanh toán và gửi thông báo cho Chủ trọ.<br>Ghi chú: Hệ thống ghi nhận đủ số tiền thực nhận, kể cả khi vượt số còn thiếu của phiếu; phần vượt được hiển thị là “Dư – cần hoàn cho khách” để Chủ trọ xử lý ngoài ứng dụng. Thông báo đến muộn vẫn được xử lý bình thường vì mã tham chiếu không giới hạn thời gian. Mỗi giao dịch ngân hàng gắn với tối đa một thanh toán và ngược lại; hệ thống không suy đoán theo nội dung chuyển khoản gần giống mã tham chiếu. |
| **<Extend Use Case>** | Đối chiếu thủ công giao dịch không khớp<br>1. Chủ trọ mở màn hình giao dịch ngân hàng của mình (mặc định lọc nhóm Cần đối chiếu; có thể chuyển xem nhóm Đã khớp hoặc Không ghi nhận).<br>2. Chủ trọ chọn một giao dịch Cần đối chiếu; hệ thống hiển thị số tiền, thời điểm, nội dung chuyển khoản và nguyên nhân chưa tự ghi nhận.<br>3. Chủ trọ chọn một trong ba hướng xử lý: Không ghi nhận, Khớp với khoản đã xác nhận hoặc Xác nhận vào phiếu báo phí. Với khoản tiền thuê chưa được ghi nhận, Chủ trọ chọn phiếu báo phí được thanh toán và chọn xác nhận.<br>4. Với hướng xác nhận vào phiếu báo phí, hệ thống kiểm tra giao dịch ngân hàng chưa liên kết với khoản thanh toán nào và phiếu được chọn chưa được chuyển vào phiếu thanh lý.<br>5. Nếu hợp lệ, hệ thống xử lý như trường hợp tự động xác nhận: gắn giao dịch vào báo chuyển khoản cũ nhất đang Chờ xác nhận của phiếu có cùng số tiền (nếu có), nếu không có thì tạo bản ghi thanh toán chuyển khoản ở trạng thái Đã xác nhận với số tiền thực nhận của giao dịch; sau đó đánh dấu giao dịch Đã khớp và gửi thông báo cho Khách thuê.<br>Rẽ nhánh 1: 3.1 Giao dịch không phải tiền thuê hoặc không tương ứng với khoản thanh toán nào trên hệ thống → Chủ trọ chọn Không ghi nhận và nhập lý do; hệ thống cập nhật trạng thái giao dịch sang Không ghi nhận và không tạo thanh toán.<br>Rẽ nhánh 2: 3.2 Khoản tiền đã được Chủ trọ xác nhận thủ công trước đó (thông báo giao dịch ngân hàng về trễ) → Chủ trọ chọn Khớp với khoản đã xác nhận; hệ thống hiển thị danh sách các bản ghi thanh toán có hình thức Chuyển khoản, trạng thái Đã xác nhận, thuộc các nhà trọ của Chủ trọ và chưa liên kết với giao dịch ngân hàng nào. Sau khi Chủ trọ chọn khoản tương ứng và xác nhận, hệ thống gắn mã thanh toán đó vào giao dịch và chuyển giao dịch sang Đã khớp; hệ thống không tạo thanh toán mới, không thay đổi công nợ của phiếu và không gửi thông báo trùng cho Khách thuê.<br>Rẽ nhánh 3: 4.1 Giao dịch đã liên kết với một khoản thanh toán hoặc phiếu được chọn đã chuyển vào phiếu thanh lý → Hệ thống từ chối ghi nhận.<br>Ghi chú: Phần tiền vượt số còn thiếu của phiếu (nếu có) được hiển thị là “Dư – cần hoàn cho khách”. |
| **<Extend Use Case>** | Ghi nhận thanh toán tiền mặt<br>1. Chủ trọ mở phiếu báo phí Đã phát hành của phòng và chọn thu tiền mặt.<br>2. Chủ trọ nhập số tiền thực nhận, tên người trả và ghi chú (tùy chọn).<br>3. Hệ thống kiểm tra số tiền lớn hơn 0 và không vượt quá số còn thiếu của phiếu.<br>4. Chủ trọ xác nhận; hệ thống tạo bản ghi thanh toán hình thức Tiền mặt ở trạng thái Đã xác nhận, cập nhật lại số còn thiếu và gửi thông báo cho các thành viên có tài khoản của hợp đồng.<br>Rẽ nhánh 1: 3.1 Số tiền không hợp lệ hoặc vượt quá số còn thiếu → Hệ thống thông báo lỗi.<br>Ghi chú: Quá trình cập nhật trạng thái thanh toán và giao dịch ngân hàng được hệ thống đảm bảo tính toàn vẹn đồng bộ, không lưu dở dang từng phần. |

##### 3.2.1.10 Theo dõi công nợ và nhắc thanh toán

| **Tên use case** | Use case Theo dõi công nợ và nhắc thanh toán |
| --- | --- |
| **Actor** | Chủ trọ |
| **Mô tả** | Chủ trọ theo dõi danh sách các phiếu báo phí còn nợ theo từng phòng, xem chi tiết lịch sử thanh toán của phiếu và gửi thông báo nhắc thanh toán đến Khách thuê. |
| **Pre-conditions** | Chủ trọ đã đăng nhập và đang chọn nhà trọ làm việc. |
| **Post-conditions** | Success: Hệ thống hiển thị chính xác số phải trả, số đã trả, số còn thiếu và nhãn quá hạn tính từ dữ liệu gốc; khi nhà trọ không có phiếu còn nợ, hệ thống hiển thị danh sách rỗng (không có công nợ); thông báo nhắc nợ (khi Chủ trọ yêu cầu gửi) được lưu và gửi đến các thành viên có tài khoản của hợp đồng.<br>Fail: Không có tình huống thất bại riêng của nghiệp vụ; khi hệ thống gặp lỗi, hệ thống thông báo lỗi và không gửi thông báo nhắc. |
| **Luồng sự kiện chính** | 1. Chủ trọ truy cập chức năng theo dõi công nợ của nhà trọ đang làm việc.<br>Extend Use Case: Theo dõi công nợ và nhắc thanh toán |
| **Luồng sự kiện phụ** | Không có. |
| **<Extend Use Case>** | Theo dõi công nợ và nhắc thanh toán<br>1. Hệ thống truy xuất tất cả phiếu báo phí Đã phát hành còn số tiền chưa thanh toán lớn hơn 0 (loại trừ các phiếu thanh lý có tổng nhỏ hơn hoặc bằng 0), tính số còn thiếu bằng tổng tiền phiếu trừ tổng các thanh toán Đã xác nhận, đánh dấu quá hạn cho các phiếu từ ngày tiếp theo sau hạn thanh toán và hiển thị theo từng phòng.<br>2. Chủ trọ chọn một phiếu còn nợ để xem chi tiết lịch sử các lần thanh toán.<br>3. Khi cần nhắc nợ, Chủ trọ chọn chức năng nhắc thanh toán trên phiếu; hệ thống lưu thông báo nhắc thanh toán và gửi đến tất cả thành viên có tài khoản của hợp đồng.<br>Rẽ nhánh 1: 1.1 Nhà trọ không có phiếu nào còn nợ → Hệ thống hiển thị danh sách rỗng kèm thông báo hiện không có công nợ.<br>Rẽ nhánh 2: 2.1 Chủ trọ chỉ xem danh sách hoặc lịch sử thanh toán mà không chọn nhắc thanh toán → Kết thúc tại bước 2, không phát sinh thông báo.<br>Ghi chú: Các báo chuyển khoản đang Chờ xác nhận chưa làm giảm công nợ; phiếu có tổng thanh toán đã xác nhận vượt tổng tiền phiếu được coi là đã thanh toán đủ và hiển thị phần vượt là “Dư – cần hoàn cho khách”; hệ thống không tự động cộng phạt chậm trả và không tự chấm dứt hợp đồng khi quá hạn. |

##### 3.2.1.11 Quản lý sự cố

| **Tên use case** | Use case Quản lý sự cố |
| --- | --- |
| **Actor** | Chủ trọ, Khách thuê |
| **Mô tả** | Khách thuê hoặc Chủ trọ tạo và hủy yêu cầu sự cố (khi chưa tiếp nhận); Chủ trọ tiếp nhận, cập nhật nguyên nhân, kết quả xử lý, chi phí và bên chịu chi phí rồi đánh dấu hoàn tất; Khách thuê theo dõi trạng thái và kết quả xử lý. |
| **Pre-conditions** | Người dùng đã đăng nhập. Với Khách thuê: tài khoản là thành viên chưa rời của hợp đồng Đang hiệu lực tại phòng. Với Chủ trọ: đang chọn nhà trọ làm việc có phòng. |
| **Post-conditions** | Success: Yêu cầu sự cố được tạo mới hoặc cập nhật trạng thái (Mới, Đang xử lý, Hoàn tất, Đã hủy); chi phí do Khách thuê chịu khi sự cố Hoàn tất sẵn sàng đưa vào phiếu báo phí kế tiếp; thông báo được lưu và gửi cho bên liên quan.<br>Fail: Thiếu mô tả, sai điều kiện trạng thái hoặc sai quy tắc gán bên chịu chi phí; hệ thống thông báo lỗi và giữ nguyên dữ liệu. |
| **Luồng sự kiện chính** | 1. Người dùng truy cập chức năng quản lý sự cố.<br>2. Hệ thống hiển thị danh sách các yêu cầu sự cố thuộc phạm vi quyền hạn của người dùng.<br>3. Người dùng chọn thực hiện một trong các chức năng:<br>Extend Use Case: Gửi yêu cầu sự cố (Khách thuê, Chủ trọ)<br>Extend Use Case: Xử lý sự cố và ghi nhận chi phí (Chủ trọ) |
| **Luồng sự kiện phụ** | Người dùng hủy thao tác trước khi lưu: hệ thống không lưu thay đổi. |
| **<Extend Use Case>** | Gửi yêu cầu sự cố<br>1. Người dùng chọn tạo yêu cầu sự cố; Khách thuê chọn phòng đang thuê (nếu thuộc nhiều hợp đồng), hoặc Chủ trọ chọn một phòng trong nhà trọ.<br>2. Người dùng nhập nội dung mô tả sự cố và đính kèm hình ảnh (tùy chọn).<br>3. Hệ thống kiểm tra nội dung mô tả không để trống.<br>4. Hệ thống lưu yêu cầu sự cố ở trạng thái Mới, gắn với phòng và hợp đồng Đang hiệu lực của phòng tại thời điểm tạo (nếu có); nếu do Khách thuê tạo, hệ thống lưu thông báo và gửi cho Chủ trọ.<br>Rẽ nhánh 1: 3.1 Nội dung mô tả để trống → Hệ thống thông báo lỗi.<br>Rẽ nhánh 2: 4.1 Người đã tạo yêu cầu chọn “Hủy yêu cầu” khi sự cố vẫn đang ở trạng thái Mới → Hệ thống chuyển sự cố sang trạng thái Đã hủy và gửi thông báo cho Chủ trọ (nếu do Khách thuê hủy). Sự cố đã được Chủ trọ tiếp nhận thì không thể hủy. |
| **<Extend Use Case>** | Xử lý sự cố và ghi nhận chi phí<br>1. Chủ trọ mở yêu cầu sự cố ở trạng thái Mới và chọn tiếp nhận; hệ thống chuyển trạng thái sang Đang xử lý và gửi thông báo cho Khách thuê (nếu sự cố do Khách thuê gửi).<br>2. Chủ trọ cập nhật nguyên nhân sự cố trên ứng dụng (nếu có); nếu sự cố do Khách thuê gửi, hệ thống thông báo để Khách thuê theo dõi.<br>3. Khi sửa chữa xong, Chủ trọ mở sự cố, nhập kết quả xử lý và khai báo thông tin chi phí phát sinh (nếu có).<br>4. Chủ trọ chọn hoàn tất; hệ thống chuyển sự cố sang trạng thái Hoàn tất, lưu thời điểm hoàn tất sự cố (dùng làm mốc lọc thống kê chi phí sự cố theo thời gian) và, nếu sự cố do Khách thuê gửi, lưu thông báo kết quả, chi phí và bên chịu chi phí rồi gửi cho Khách thuê.<br>Rẽ nhánh 1: 3.1 Có phát sinh chi phí sửa chữa → Chủ trọ nhập số tiền dương và chọn bên chịu chi phí (Chủ trọ hoặc Khách thuê). Hệ thống kiểm tra chỉ cho phép chọn Khách thuê chịu khi sự cố có gắn với hợp đồng chưa thanh lý: chi phí Chủ trọ chịu được tính vào tổng chi khi thống kê; chi phí Khách thuê chịu sẽ được tự động đưa đúng một lần vào phiếu báo phí nháp kế tiếp hoặc phiếu thanh lý của hợp đồng đó sau khi sự cố đạt trạng thái Hoàn tất.<br>Ghi chú: Khách thuê chỉ xem kết quả, không xác nhận hay phản hồi trong ứng dụng và không có quyền thay đổi bên chịu chi phí sửa chữa; khi cần, Khách thuê trao đổi trực tiếp với Chủ trọ hoặc gửi yêu cầu sự cố mới. |

##### 3.2.1.12 Trả phòng và thanh lý

| **Tên use case** | Use case Trả phòng và thanh lý |
| --- | --- |
| **Actor** | Chủ trọ, Khách thuê |
| **Mô tả** | Khách thuê gửi đề nghị trả phòng, Chủ trọ xác nhận hoặc trực tiếp ghi nhận ngày chấm dứt hợp đồng và có thể xóa phiếu thanh lý nháp và hủy báo trả khi phiếu thanh lý chưa phát hành; đến ngày chấm dứt, hệ thống nhắc Chủ trọ lập phiếu thanh lý, ghi nhận bàn giao trả phòng, chốt chỉ số cuối và phát hành phiếu thanh lý. |
| **Pre-conditions** | Yêu cầu trả phòng: Người dùng đã đăng nhập; hợp đồng đang ở trạng thái Đang hiệu lực.<br>Bàn giao trả phòng và thanh lý hợp đồng: Chủ trọ đã đăng nhập; hợp đồng Đang hiệu lực, đã có ngày chấm dứt là ngày hiện tại hoặc ngày đã qua và chưa có phiếu thanh lý Đã phát hành.<br>Nhắc lập phiếu thanh lý tự động: Đến đúng ngày chấm dứt của hợp đồng Đang hiệu lực (hệ thống tự thực hiện, không yêu cầu Chủ trọ đăng nhập). |
| **Post-conditions** | Success: Ngày đề nghị trả, ngày chấm dứt được lưu hoặc được xóa (khi hủy báo trả); hoặc phiếu thanh lý nháp được xóa cùng chỉ số trả phòng, thông tin và ảnh bàn giao trả phòng; hoặc biên bản bàn giao trả phòng, chỉ số cuối và phiếu thanh lý được phát hành, các phiếu cũ còn nợ chuyển sang Đã chuyển vào thanh lý, hợp đồng chuyển sang Đã thanh lý và phòng trở về trạng thái Trống.<br>Fail: Ngày không hợp lệ, chưa đến ngày chấm dứt, chỉ số cuối nhỏ hơn chỉ số cũ, thiếu lý do khấu trừ hoặc còn báo chuyển khoản đang chờ xác nhận; hệ thống thông báo lỗi và giữ nguyên trạng thái hợp đồng. |
| **Luồng sự kiện chính** | 1. Người dùng mở thông tin hợp đồng Đang hiệu lực.<br>2. Hệ thống hiển thị trạng thái hợp đồng cùng các thao tác trả phòng, thanh lý phù hợp.<br>3. Người dùng chọn thực hiện một trong các chức năng:<br>Extend Use Case: Yêu cầu trả phòng (Khách thuê, Chủ trọ)<br>Extend Use Case: Bàn giao trả phòng và thanh lý hợp đồng (Chủ trọ) |
| **Luồng sự kiện phụ** | Người dùng hủy thao tác trước khi lưu: hệ thống không lưu thay đổi. |
| **<Extend Use Case>** | Yêu cầu trả phòng<br>1. Khách thuê chọn gửi yêu cầu trả phòng và nhập ngày dự kiến trả phòng.<br>2. Hệ thống kiểm tra ngày dự kiến trả không sớm hơn ngày hiện tại.<br>3. Hệ thống lưu ngày dự kiến trả vào hợp đồng và gửi thông báo cho Chủ trọ.<br>4. Chủ trọ mở yêu cầu, xác nhận hoặc điều chỉnh ngày chấm dứt hợp đồng (cũng là ngày thanh lý).<br>5. Hệ thống lưu ngày chấm dứt vào hợp đồng (giữ hợp đồng ở trạng thái Đang hiệu lực cho đến khi phát hành phiếu thanh lý) và gửi thông báo cho các thành viên hợp đồng.<br>Rẽ nhánh 1: 2.1 Ngày dự kiến trả sớm hơn ngày hiện tại → Hệ thống thông báo lỗi.<br>Rẽ nhánh 2: 1.1 Khách thuê báo trực tiếp ngoài ứng dụng → Chủ trọ mở hợp đồng và tự nhập ngày chấm dứt (có thể là ngày đã qua, ngày hiện tại hoặc ngày tương lai), tiếp tục từ bước 5.<br>Rẽ nhánh 3: 5.1 Ngày chấm dứt nằm ở tương lai → Vào đúng ngày chấm dứt, hệ thống lưu thông báo nhắc Chủ trọ lập phiếu thanh lý.<br>Rẽ nhánh 4: 5.2 Khách đổi ý tiếp tục thuê và hợp đồng đã có ngày đề nghị trả hoặc ngày chấm dứt nhưng chưa có phiếu thanh lý đã phát hành → Khách thuê báo cho Chủ trọ; nếu hợp đồng đang có phiếu thanh lý nháp thì Chủ trọ xóa phiếu nháp đó trước (theo Rẽ nhánh 6 của Extend Use Case Bàn giao trả phòng và thanh lý hợp đồng); sau đó Chủ trọ chọn “Hủy báo trả”, hệ thống xóa ngày đề nghị trả và ngày chấm dứt, giữ hợp đồng tiếp tục hiệu lực và gửi thông báo cho các thành viên. Nếu phiếu thanh lý đã phát hành, hệ thống từ chối hủy báo trả. |
| **<Extend Use Case>** | Bàn giao trả phòng và thanh lý hợp đồng<br>1. Chủ trọ mở hợp đồng và chọn lập phiếu thanh lý; hệ thống kiểm tra hợp đồng đã có ngày chấm dứt là ngày hiện tại hoặc ngày đã qua, sau đó hiển thị thông tin bàn giao lúc nhận phòng để đối chiếu.<br>2. Chủ trọ nhập ngày bàn giao trả phòng, hiện trạng phòng và tài sản, số chìa khóa nhận lại, hư hỏng/thiếu hụt (nếu có), chỉ số điện nước cuối và đính kèm hình ảnh.<br>3. Hệ thống kiểm tra chỉ số điện nước cuối không nhỏ hơn chỉ số đã chốt gần nhất.<br>4. Hệ thống lưu thông tin bàn giao trả phòng, lưu chỉ số cuối thành một lần ghi chỉ số đã chốt loại trả phòng, xóa các phiếu định kỳ Nháp chưa phát hành của hợp đồng, ngừng lập phiếu định kỳ mới và khởi tạo phiếu thanh lý ở trạng thái Nháp gồm các dòng: tiền điện nước đến chỉ số cuối; tiền phòng tính lẻ theo ngày (tối đa không vượt giá thuê tháng) và dịch vụ đủ tháng của tháng chứa ngày chấm dứt (chỉ tạo khi tháng đó chưa có phiếu định kỳ Đã phát hành); chi phí sự cố Hoàn tất do Khách thuê chịu chưa tính; tổng công nợ còn thiếu của các phiếu cũ; và một dòng trừ tiền cọc có giá trị âm cố định bằng tiền cọc đang giữ.<br>5. Chủ trọ điều chỉnh tiền phòng tháng cuối theo thỏa thuận hoặc thêm dòng khấu trừ hư hỏng / điều chỉnh tăng giảm kèm lý do bắt buộc (nếu có); hệ thống tính lại tổng phiếu.<br>6. Chủ trọ chọn phát hành phiếu thanh lý; hệ thống kiểm tra hợp đồng không còn báo chuyển khoản nào ở trạng thái Chờ xác nhận, sau đó tính lại dòng công nợ cũ tại thời điểm phát hành, chuyển các phiếu cũ còn nợ sang trạng thái Đã chuyển vào thanh lý, chuyển hợp đồng sang Đã thanh lý, chuyển phòng về trạng thái Trống và gửi thông báo cho các thành viên.<br>Rẽ nhánh 1: 1.1 Hợp đồng chưa có ngày chấm dứt hoặc ngày chấm dứt còn ở tương lai → Hệ thống từ chối lập phiếu thanh lý.<br>Rẽ nhánh 2: 1.2 Hợp đồng đã có phiếu thanh lý Nháp → Hệ thống mở lại phiếu nháp hiện có để tiếp tục từ bước 5, không tạo phiếu mới.<br>Rẽ nhánh 3: 3.1 Chỉ số cuối nhỏ hơn chỉ số đã chốt gần nhất → Hệ thống thông báo lỗi.<br>Rẽ nhánh 4: 5.1 Chủ trọ sửa số tiền dòng trừ tiền cọc → Hệ thống từ chối; muốn giữ lại một phần tiền cọc, Chủ trọ thêm dòng khấu trừ kèm lý do. 5.2 Chủ trọ thêm dòng khấu trừ hoặc điều chỉnh mà bỏ trống lý do → Hệ thống từ chối và báo lỗi.<br>Rẽ nhánh 5: 6.1 Tổng phiếu thanh lý lớn hơn 0 → Phiếu có số còn thiếu để Khách thuê thanh toán như phiếu thường. 6.2 Tổng phiếu nhỏ hơn hoặc bằng 0 → Hệ thống ghi nhận phiếu đã tất toán ngay khi phát hành, không tính vào công nợ và không hiển thị mã VietQR.<br>Rẽ nhánh 6: 5.3 Chủ trọ mở phiếu thanh lý đang ở trạng thái Nháp và chọn “Xóa phiếu thanh lý nháp” (ví dụ do nhập nhầm ngày chấm dứt hoặc khách đổi ý) → Hệ thống xóa hẳn bản ghi phiếu thanh lý nháp cùng các dòng chi tiết phiếu (không chuyển sang trạng thái Đã bỏ như phiếu định kỳ), xóa bản ghi chỉ số điện nước loại trả phòng của hợp đồng, xóa thông tin bàn giao trả phòng đã lưu trên hợp đồng (ngày bàn giao, ghi chú bàn giao) và xóa các ảnh bàn giao trả phòng. Hợp đồng trở về trạng thái chưa có phiếu thanh lý; Chủ trọ có thể lập lại phiếu thanh lý hoặc chọn “Hủy báo trả” nếu khách đổi ý. Phiếu thanh lý đã phát hành thì không thể xóa.<br>Rẽ nhánh 7: 6.3 Hợp đồng vẫn còn báo chuyển khoản ở trạng thái Chờ xác nhận → Hệ thống từ chối phát hành phiếu thanh lý và yêu cầu Chủ trọ xác nhận hoặc từ chối hết các báo chuyển khoản đang chờ trước khi thanh lý; phiếu thanh lý giữ nguyên trạng thái Nháp.<br>Ghi chú: Khi tổng phiếu thanh lý âm, Chủ trọ hoàn trả tiền mặt/chuyển khoản phần chênh lệch cho Khách thuê ngoài ứng dụng và không nhập lại vào mục Thu chi để tránh tính trùng thống kê. |

##### 3.2.1.13 Quản lý thu chi và thống kê

| **Tên use case** | Use case Quản lý thu chi và thống kê |
| --- | --- |
| **Actor** | Chủ trọ |
| **Mô tả** | Chủ trọ ghi nhận các khoản thu, chi phát sinh ngoài phiếu báo phí và xem báo cáo thống kê thu chi, công nợ, tiền cọc đang giữ cùng tình trạng phòng. |
| **Pre-conditions** | Chủ trọ đã đăng nhập và đã tạo ít nhất một nhà trọ. |
| **Post-conditions** | Success: Khoản thu/chi khác được lưu vào cơ sở dữ liệu; các chỉ số thống kê được tính trực tiếp và chính xác từ dữ liệu gốc theo phạm vi nhà trọ và kỳ thời gian đã chọn.<br>Fail: Dữ liệu khoản thu/chi không hợp lệ; hệ thống thông báo lỗi và không lưu bản ghi. |
| **Luồng sự kiện chính** | 1. Chủ trọ truy cập mục Thu chi hoặc mục Thống kê.<br>2. Hệ thống hiển thị danh sách khoản thu chi hoặc bảng chỉ số thống kê của nhà trọ đang làm việc.<br>3. Chủ trọ chọn thực hiện một trong hai chức năng:<br>Extend Use Case: Ghi nhận khoản thu chi khác<br>Extend Use Case: Xem thống kê |
| **Luồng sự kiện phụ** | Chủ trọ hủy thao tác trước khi lưu: hệ thống không lưu thay đổi. |
| **<Extend Use Case>** | Ghi nhận khoản thu chi khác<br>1. Chủ trọ chọn thêm khoản thu chi, chọn phân loại (Thu hoặc Chi), nhập nội dung, số tiền, ngày phát sinh và ghi chú (tùy chọn).<br>2. Hệ thống kiểm tra nội dung không để trống, số tiền lớn hơn 0 và ngày phát sinh hợp lệ.<br>3. Hệ thống lưu bản ghi khoản thu chi cho nhà trọ đang làm việc và cập nhật danh sách theo thứ tự thời gian.<br>Rẽ nhánh 1: 2.1 Nội dung để trống, số tiền nhỏ hơn hoặc bằng 0 hoặc ngày sai định dạng → Hệ thống thông báo lỗi.<br>Ghi chú: Các khoản thanh toán phiếu báo phí, tiền đặt cọc hợp đồng và chi phí sửa chữa sự cố không nhập tại đây vì đã được tổng hợp trực tiếp từ dữ liệu gốc. |
| **<Extend Use Case>** | Xem thống kê<br>1. Hệ thống mặc định chọn phạm vi nhà trọ đang làm việc và kỳ thống kê là tháng hiện tại.<br>2. Chủ trọ có thể thay đổi khoảng thời gian thống kê và chọn xem một nhà trọ hoặc tổng hợp tất cả nhà trọ thuộc quyền sở hữu của mình.<br>3. Hệ thống truy vấn và tính trực tiếp từ dữ liệu gốc các chỉ số: tổng thực thu (gồm các thanh toán Đã xác nhận không tính phần vượt tổng tiền của phiếu, khoản thu khác và phần tiền cọc đã dùng trên các phiếu thanh lý Đã phát hành bằng tiền cọc trừ phần hoàn lại cho khách), tổng chi (gồm khoản chi khác và chi phí sự cố Hoàn tất do Chủ trọ chịu), chênh lệch thu chi, tổng công nợ còn phải thu, tổng tiền cọc đang giữ của các hợp đồng chưa thanh lý và số lượng phòng theo từng trạng thái.<br>4. Hệ thống hiển thị kết quả thống kê lên màn hình.<br>Rẽ nhánh 1: 3.1 Khoảng thời gian được chọn không có dữ liệu phát sinh → Hệ thống hiển thị giá trị 0 cho các chỉ số thu chi.<br>Ghi chú: Tiền cọc đang giữ của hợp đồng chưa thanh lý không được cộng vào tổng thực thu; nếu phiếu thanh lý hoàn trả cả tiền thuê đã thu trước làm phần tiền cọc đã dùng mang giá trị âm, hệ thống giữ nguyên giá trị âm này khi cộng vào thực thu để phản ánh đúng dòng tiền thực tế. Các chỉ số theo kỳ được lọc theo các mốc thời gian sau: thanh toán phiếu báo phí lọc theo thời điểm xác nhận; khoản thu chi khác lọc theo ngày phát sinh; chi phí sự cố do Chủ trọ chịu lọc theo thời điểm hoàn tất sự cố; phần tiền cọc đã dùng trên phiếu thanh lý lọc theo ngày phát hành phiếu thanh lý. Với phiếu có nhiều lần thanh toán, các khoản thanh toán Đã xác nhận được tính lũy kế theo thứ tự thời điểm xác nhận; phần vượt quá tổng tiền của phiếu không được tính vào tổng thực thu. Tổng công nợ còn phải thu, tiền cọc đang giữ của các hợp đồng chưa thanh lý và số phòng theo từng trạng thái là số liệu tại thời điểm xem, không thay đổi theo bộ lọc khoảng thời gian. |

##### 3.2.1.14 Quản lý thông báo

| **Tên use case** | Use case Quản lý thông báo |
| --- | --- |
| **Actor** | Chủ trọ, Khách thuê |
| **Mô tả** | Chủ trọ tạo và gửi thông báo chung đến Khách thuê trong phạm vi nhà trọ đang làm việc; Chủ trọ và Khách thuê xem nội dung, trạng thái đọc và điều hướng từ thông báo đến đối tượng nghiệp vụ liên quan. |
| **Pre-conditions** | Người dùng đã đăng nhập. Với Gửi thông báo chung: người dùng có vai trò Chủ trọ và nhà trọ đang làm việc có hợp đồng Đang hiệu lực với thành viên có tài khoản. |
| **Post-conditions** | Success: Thông báo chung được lưu cho từng người nhận hợp lệ và gửi yêu cầu đẩy đến thiết bị; thông báo được người dùng mở chuyển sang trạng thái đã đọc kèm thời điểm đọc.<br>Fail: Tiêu đề, nội dung để trống hoặc không có người nhận hợp lệ; hệ thống thông báo lỗi và không lưu thông báo. |
| **Luồng sự kiện chính** | 1. Người dùng truy cập mục Thông báo trên ứng dụng.<br>2. Hệ thống hiển thị danh sách thông báo của tài khoản đang đăng nhập.<br>3. Người dùng thực hiện chức năng phù hợp với vai trò:<br>Extend Use Case: Gửi thông báo chung (Chủ trọ)<br>Extend Use Case: Xem thông báo (Chủ trọ, Khách thuê) |
| **Luồng sự kiện phụ** | Chủ trọ hủy thao tác trước khi gửi: hệ thống không lưu thông báo. |
| **<Extend Use Case>** | Gửi thông báo chung<br>1. Chủ trọ chọn tạo thông báo mới, nhập tiêu đề, nội dung và chọn phạm vi người nhận trong nhà trọ đang làm việc (toàn bộ Khách thuê đang có hợp đồng hiệu lực hoặc Khách thuê của một số phòng được chọn).<br>2. Hệ thống kiểm tra tiêu đề, nội dung không để trống và xác định có ít nhất một tài khoản người nhận hợp lệ (thành viên chưa rời của hợp đồng Đang hiệu lực).<br>3. Hệ thống lưu thông báo loại Chung và gắn danh sách người nhận ở trạng thái chưa đọc.<br>4. Hệ thống gửi thông báo đẩy đến các thiết bị đã đăng ký của người nhận.<br>Rẽ nhánh 1: 2.1 Thiếu tiêu đề/nội dung hoặc các phòng được chọn không có thành viên nào có tài khoản → Hệ thống thông báo lỗi.<br>Rẽ nhánh 2: 4.1 Gửi thông báo đẩy đến thiết bị thất bại → Nội dung thông báo vẫn được lưu trong ứng dụng để người nhận xem khi mở mục Thông báo. |
| **<Extend Use Case>** | Xem thông báo<br>1. Người dùng mở danh sách thông báo trên ứng dụng hoặc chạm vào thông báo đẩy trên thiết bị.<br>2. Hệ thống hiển thị danh sách thông báo gửi cho tài khoản theo thứ tự thời gian mới nhất trước (gồm tiêu đề, thời điểm gửi và dấu hiệu chưa đọc).<br>3. Người dùng chọn một thông báo; hệ thống đánh dấu đã đọc (kèm thời điểm đọc) và hiển thị chi tiết nội dung.<br>4. Nếu thông báo có gắn mã đối tượng liên quan (phiếu báo phí, sự cố, hợp đồng) và người dùng chọn xem chi tiết đối tượng, hệ thống kiểm tra quyền truy cập hiện tại của tài khoản rồi điều hướng đến thông tin đối tượng đó.<br>Rẽ nhánh 1: 4.1 Tài khoản không còn quyền truy cập đối tượng liên quan (ví dụ thành viên đã rời hợp đồng) → Hệ thống chỉ hiển thị nội dung thông báo và không chuyển đến đối tượng liên quan. |

### **3.2.2 Sơ đồ tuần tự** 

Mục này trình bày sơ đồ tuần tự của 37 chức năng đã đặc tả ở mục 3.2.1, theo thứ tự các use case. Mỗi sơ đồ thể hiện thông điệp trao đổi giữa người dùng, ứng dụng di động, máy chủ, cơ sở dữ liệu và dịch vụ bên ngoài (nếu có) trong luồng chính và nhánh ngoại lệ chính của chức năng. Để sơ đồ dễ đọc, các nhánh rẽ khác không được vẽ lại mà được trình bày trong bảng đặc tả use case tương ứng.

##### 3.2.2.1 Sơ đồ tuần tự đăng ký tài khoản Chủ trọ

##### 3.2.2.2 Sơ đồ tuần tự đăng nhập

##### 3.2.2.3 Sơ đồ tuần tự đăng xuất

##### 3.2.2.4 Sơ đồ tuần tự quên mật khẩu

##### 3.2.2.5 Sơ đồ tuần tự đổi mật khẩu

##### 3.2.2.6 Sơ đồ tuần tự cập nhật thông tin tài khoản

##### 3.2.2.7 Sơ đồ tuần tự thiết lập tài khoản ngân hàng nhận tiền

##### 3.2.2.8 Sơ đồ tuần tự kết nối dịch vụ thông báo biến động số dư

##### 3.2.2.9 Sơ đồ tuần tự thêm và cập nhật nhà trọ

##### 3.2.2.10 Sơ đồ tuần tự thêm phòng

##### 3.2.2.11 Sơ đồ tuần tự cập nhật, đánh dấu giữ chỗ và tạm ngừng phòng

##### 3.2.2.12 Sơ đồ tuần tự tra cứu phòng theo trạng thái

##### 3.2.2.13 Sơ đồ tuần tự khai báo dịch vụ, đơn giá và phương pháp tính

##### 3.2.2.14 Sơ đồ tuần tự cập nhật đơn giá và ngừng dịch vụ

##### 3.2.2.15 Sơ đồ tuần tự lập hợp đồng

##### 3.2.2.16 Sơ đồ tuần tự tạo và liên kết tài khoản Khách thuê

##### 3.2.2.17 Sơ đồ tuần tự gia hạn và điều chỉnh hợp đồng

##### 3.2.2.18 Sơ đồ tuần tự ghi nhận và chốt chỉ số điện nước

##### 3.2.2.19 Sơ đồ tuần tự lập phiếu báo phí nháp

##### 3.2.2.20 Sơ đồ tuần tự kiểm tra và phát hành phiếu báo phí

##### 3.2.2.21 Sơ đồ tuần tự điều chỉnh phiếu đã phát hành

##### 3.2.2.22 Sơ đồ tuần tự tra cứu hợp đồng, phiếu báo phí và công nợ

##### 3.2.2.23 Sơ đồ tuần tự xem mã VietQR thanh toán

##### 3.2.2.24 Sơ đồ tuần tự báo chuyển khoản

##### 3.2.2.25 Sơ đồ tuần tự xác nhận báo chuyển khoản

##### 3.2.2.26 Sơ đồ tuần tự tự động xác nhận giao dịch ngân hàng

##### 3.2.2.27 Sơ đồ tuần tự đối chiếu thủ công giao dịch không khớp

##### 3.2.2.28 Sơ đồ tuần tự ghi nhận thanh toán tiền mặt

##### 3.2.2.29 Sơ đồ tuần tự theo dõi công nợ và nhắc thanh toán

##### 3.2.2.30 Sơ đồ tuần tự gửi yêu cầu sự cố

##### 3.2.2.31 Sơ đồ tuần tự xử lý sự cố và ghi nhận chi phí

##### 3.2.2.32 Sơ đồ tuần tự yêu cầu trả phòng

##### 3.2.2.33 Sơ đồ tuần tự bàn giao trả phòng và thanh lý hợp đồng

##### 3.2.2.34 Sơ đồ tuần tự ghi nhận khoản thu chi khác

##### 3.2.2.35 Sơ đồ tuần tự xem thống kê

##### 3.2.2.36 Sơ đồ tuần tự gửi thông báo chung

##### 3.2.2.37 Sơ đồ tuần tự xem thông báo

### **3.2.3 Sơ đồ hoạt động** 

Mục này trình bày sơ đồ hoạt động của 37 chức năng đã đặc tả ở mục 3.2.1. Mỗi sơ đồ được chia làn theo tác nhân và hệ thống, thể hiện trình tự các bước và các điểm rẽ nhánh chính của chức năng, từ góc nhìn nghiệp vụ. Các nhánh rẽ khác và quy tắc tính toán chi tiết được trình bày trong bảng đặc tả use case ở mục 3.2.1 và các quy trình ở mục 2.3.1.

##### 3.2.3.1 Sơ đồ hoạt động đăng ký tài khoản Chủ trọ

##### 3.2.3.2 Sơ đồ hoạt động đăng nhập

##### 3.2.3.3 Sơ đồ hoạt động đăng xuất

##### 3.2.3.4 Sơ đồ hoạt động quên mật khẩu

##### 3.2.3.5 Sơ đồ hoạt động đổi mật khẩu

##### 3.2.3.6 Sơ đồ hoạt động cập nhật thông tin tài khoản

##### 3.2.3.7 Sơ đồ hoạt động thiết lập tài khoản ngân hàng nhận tiền

##### 3.2.3.8 Sơ đồ hoạt động kết nối dịch vụ thông báo biến động số dư

##### 3.2.3.9 Sơ đồ hoạt động thêm và cập nhật nhà trọ

##### 3.2.3.10 Sơ đồ hoạt động thêm phòng

##### 3.2.3.11 Sơ đồ hoạt động cập nhật, đánh dấu giữ chỗ và tạm ngừng phòng

##### 3.2.3.12 Sơ đồ hoạt động tra cứu phòng theo trạng thái

##### 3.2.3.13 Sơ đồ hoạt động khai báo dịch vụ, đơn giá và phương pháp tính

##### 3.2.3.14 Sơ đồ hoạt động cập nhật đơn giá và ngừng dịch vụ

##### 3.2.3.15 Sơ đồ hoạt động lập hợp đồng

##### 3.2.3.16 Sơ đồ hoạt động tạo và liên kết tài khoản Khách thuê

##### 3.2.3.17 Sơ đồ hoạt động gia hạn và điều chỉnh hợp đồng

##### 3.2.3.18 Sơ đồ hoạt động ghi nhận và chốt chỉ số điện nước

##### 3.2.3.19 Sơ đồ hoạt động lập phiếu báo phí nháp

##### 3.2.3.20 Sơ đồ hoạt động kiểm tra và phát hành phiếu báo phí

##### 3.2.3.21 Sơ đồ hoạt động điều chỉnh phiếu đã phát hành

##### 3.2.3.22 Sơ đồ hoạt động tra cứu hợp đồng, phiếu báo phí và công nợ

##### 3.2.3.23 Sơ đồ hoạt động xem mã VietQR thanh toán

##### 3.2.3.24 Sơ đồ hoạt động báo chuyển khoản

##### 3.2.3.25 Sơ đồ hoạt động xác nhận báo chuyển khoản

##### 3.2.3.26 Sơ đồ hoạt động tự động xác nhận giao dịch ngân hàng

##### 3.2.3.27 Sơ đồ hoạt động đối chiếu thủ công giao dịch không khớp

##### 3.2.3.28 Sơ đồ hoạt động ghi nhận thanh toán tiền mặt

##### 3.2.3.29 Sơ đồ hoạt động theo dõi công nợ và nhắc thanh toán

##### 3.2.3.30 Sơ đồ hoạt động gửi yêu cầu sự cố

##### 3.2.3.31 Sơ đồ hoạt động xử lý sự cố và ghi nhận chi phí

##### 3.2.3.32 Sơ đồ hoạt động yêu cầu trả phòng

##### 3.2.3.33 Sơ đồ hoạt động bàn giao trả phòng và thanh lý hợp đồng

##### 3.2.3.34 Sơ đồ hoạt động ghi nhận khoản thu chi khác

##### 3.2.3.35 Sơ đồ hoạt động xem thống kê

##### 3.2.3.36 Sơ đồ hoạt động gửi thông báo chung

##### 3.2.3.37 Sơ đồ hoạt động xem thông báo

## **3.3 HỆ THỐNG MÀN HÌNH**

Giao diện ứng dụng được thiết kế cho màn hình điện thoại theo hướng đơn giản, mỗi màn hình phục vụ một nhiệm vụ chính. Sau màn hình chào, người dùng đăng nhập và vào giao diện của vai trò Chủ trọ hoặc Khách thuê; tài khoản có cả hai vai trò đổi giao diện bằng nút “Chuyển vai trò” ở mục “Tôi”. Mỗi vai trò có thanh điều hướng dưới cùng riêng. Giao diện Chủ trọ tập trung vào phòng, hợp đồng, chỉ số, phiếu báo phí và công nợ; giao diện Khách thuê tập trung vào phiếu báo phí cần thanh toán, lịch sử thanh toán, sự cố và thông báo. Các số tiền được hiển thị phân biệt rõ số phải trả, số đã trả và số còn thiếu; trạng thái phòng, phiếu và giao dịch được thể hiện bằng nhãn chữ để người dùng không phải đoán theo màu sắc.

**Hình 3‑91:** Giao diện màn hình chào

Hình 3-92: Giao diện đăng nhập

Hình 3-93: Giao diện đăng ký tài khoản Chủ trọ và xác minh OTP

Hình 3-94: Giao diện trang chủ của Chủ trọ

Hình 3-95: Giao diện danh sách phòng theo trạng thái

Hình 3-96: Giao diện thêm phòng

Hình 3-97: Giao diện khai báo dịch vụ và đơn giá

Hình 3-98: Giao diện lập hợp đồng

Hình 3-99: Giao diện ghi nhận và chốt chỉ số điện nước

Hình 3-100: Giao diện chi tiết phiếu báo phí của Chủ trọ

Hình 3-101: Giao diện theo dõi công nợ

Hình 3-102: Giao diện lập phiếu thanh lý

Hình 3-103: Giao diện giao dịch ngân hàng

Hình 3-104: Giao diện quản lý sự cố

Hình 3-105: Giao diện thống kê

Hình 3-106: Giao diện trang chủ của Khách thuê

Hình 3-107: Giao diện phiếu báo phí của Khách thuê

Hình 3-108: Giao diện thanh toán VietQR

Hình 3-109: Giao diện thông báo

Hình 3-110: Giao diện mục “Tôi”

# Chương 4. **THỬ NGHIỆM**

## **4.1 CÁC KỊCH BẢN THỬ NGHIỆM**

Các kịch bản thử nghiệm được xây dựng từ các chức năng ở mục 3.2.1 và các quy tắc nghiệp vụ ở mục 2.3.1, tập trung vào những điểm dễ sai: tính tiền phòng lẻ và kỳ tính phí (phiếu kỳ M thu trước tiền phòng, dịch vụ của tháng M và thu sau điện nước của tháng M−1), tính phiếu thanh lý và tiền cọc, xác nhận thanh toán, cách ly dữ liệu giữa các chủ trọ và chống ghi nhận trùng giao dịch. Thử nghiệm được thực hiện trên bản dựng ứng dụng chạy trên điện thoại Android, máy chủ Node.js và cơ sở dữ liệu MySQL với dữ liệu mẫu; các ngày trong kịch bản thuộc năm 2026. Dịch vụ SMS OTP chạy ở chế độ thử nghiệm; thông báo giao dịch ngân hàng được mô phỏng bằng cách gửi yêu cầu đúng định dạng của dịch vụ thông báo biến động số dư đến địa chỉ tiếp nhận. Cột “Kết quả thực tế” và “Trạng thái” được ghi sau khi thực hiện từng kịch bản.

### **4.1.1 Thử nghiệm tài khoản và xác thực** 

| **Test Case** | **Mô tả** | **Các bước thực hiện** | **Kết quả mong đợi** | **Kết quả thực tế** | **Trạng thái** |
| --- | --- | --- | --- | --- | --- |
| 1 | Đăng ký tài khoản Chủ trọ thành công. | B1. Trên màn hình chào, chọn “Đăng ký Chủ trọ”.<br>B2. Nhập họ tên, số điện thoại chưa đăng ký, mật khẩu hợp lệ, xác nhận mật khẩu.<br>B3. Nhập đúng mã OTP.<br>B4. Xem bảng TAIKHOAN và nhật ký máy chủ. | Màn hình chào chỉ có “Đăng nhập” và “Đăng ký Chủ trọ”, không có bước chọn vai trò. Tài khoản được tạo với vai trò Chủ trọ, họ tên đã nhập được lưu; ứng dụng chuyển đến màn hình tạo nhà trọ đầu tiên. Cột matKhau chỉ chứa giá trị băm; nhật ký máy chủ không chứa mật khẩu. |  |  |
| 2 | Đăng ký với dữ liệu không hợp lệ. | B1. Chọn “Đăng ký Chủ trọ”.<br>B2. Lần lượt nhập từng bộ dữ liệu: (a) họ tên để trống, các trường khác hợp lệ; (b) số điện thoại đã có tài khoản Chủ trọ.<br>B3. Chọn tiếp tục sau mỗi bộ dữ liệu. | (a) Hệ thống báo họ tên không được để trống. (b) Hệ thống thông báo số điện thoại đã được đăng ký và hướng dẫn đăng nhập. Cả hai trường hợp không gửi OTP và không tạo tài khoản. |  |  |
| 3 | Bổ sung vai trò Chủ trọ cho tài khoản Khách thuê chưa xác minh số điện thoại. | B1. Chọn “Đăng ký Chủ trọ”, nhập số điện thoại của một tài khoản Khách thuê chưa xác minh.<br>B2. Nhập đúng mật khẩu hiện tại.<br>B3. Nhập đúng mã OTP. | Sau bước 2 hệ thống gửi OTP trước khi bổ sung vai trò; sau bước 3 tài khoản có cả hai vai trò, mật khẩu không đổi. |  |  |
| 4 | Nhập sai mã OTP 5 lần. | B1. Thực hiện đăng ký đến bước nhập OTP.<br>B2. Nhập sai mã 5 lần.<br>B3. Nhập mã đúng. | Sau lần sai thứ 5 mã bị vô hiệu; lần nhập mã đúng vẫn bị từ chối, người dùng phải yêu cầu gửi mã mới. |  |  |
| 5 | Đăng nhập sai mật khẩu và lần đăng nhập đầu của tài khoản Khách thuê mới. | B1. Nhập số điện thoại của tài khoản Khách thuê mới và một mật khẩu sai, chọn “Đăng nhập”.<br>B2. Nhập mật khẩu ban đầu do Chủ trọ chia sẻ, chọn “Đăng nhập”.<br>B3. Nhập mã OTP gửi qua SMS. | Sau bước 1 hệ thống thông báo thông tin đăng nhập không đúng, không cấp thông tin xác thực. Sau bước 2 hệ thống yêu cầu xác minh số điện thoại; sau bước 3 người dùng vào thẳng giao diện Khách thuê, không có bước chọn vai trò. |  |  |
| 6 | Tài khoản có hai vai trò: chuyển vai trò và đăng xuất. | B1. Đăng nhập bằng tài khoản vừa là Chủ trọ vừa là Khách thuê trên một thiết bị chưa dùng và đã cấp quyền thông báo.<br>B2. Vào “Tôi”, chọn “Chuyển vai trò” sang Khách thuê.<br>B3. Vào “Tôi”, chọn “Đăng xuất”, rồi kiểm tra bảng TAIKHOAN.<br>B4. Phát hành một phiếu báo phí cho hợp đồng của tài khoản này.<br>B5. Đăng nhập lại bằng tài khoản này. | Sau bước 1 ứng dụng mở giao diện Chủ trọ. Sau bước 2 ứng dụng chuyển sang giao diện Khách thuê mà không phải đăng nhập lại. Sau bước 3 ứng dụng xóa thông tin xác thực trên thiết bị, chuyển về màn hình chào và cột maThietBiNhanThongBao của tài khoản rỗng; ở bước 4 thiết bị không nhận thông báo đẩy của tài khoản này. Sau bước 5 ứng dụng mở giao diện Khách thuê, là vai trò đã dùng gần nhất trên thiết bị. |  |  |
| 7 | Quên mật khẩu qua SMS OTP. | B1. Chọn “Quên mật khẩu”, nhập số điện thoại đăng nhập.<br>B2. Nhập đúng mã OTP.<br>B3. Nhập mật khẩu mới và xác nhận.<br>B4. Đăng nhập bằng mật khẩu cũ, rồi bằng mật khẩu mới. | Mật khẩu được cập nhật; ở bước 4 mật khẩu cũ bị từ chối, mật khẩu mới đăng nhập thành công. |  |  |

### **4.1.2 Thử nghiệm quản lý nhà trọ và phòng**

| **Test Case** | **Mô tả** | **Các bước thực hiện** | **Kết quả mong đợi** | **Kết quả thực tế** | **Trạng thái** |
| --- | --- | --- | --- | --- | --- |
| 1 | Tạo nhà trọ thứ hai, đổi nhà trọ đang làm việc và nhập ngày lập phiếu không hợp lệ. | B1. Tài khoản Chủ trọ đã có nhà trọ A, tạo thêm nhà trọ B.<br>B2. Chọn nhà trọ B ở đầu màn hình, mở danh sách phòng.<br>B3. Vào “Thông tin nhà trọ”, nhập ngày dự kiến lập phiếu là 29, chọn “Lưu”. | Nhà trọ B được tạo; sau bước 2 danh sách phòng, hợp đồng, phiếu báo phí và công nợ chỉ hiển thị dữ liệu của nhà trọ B. Ở bước 3 hệ thống báo ngày lập phiếu phải từ 1 đến 28, không lưu. |  |  |
| 2 | Thêm phòng hàng loạt, tên trùng và tạm ngừng phòng đang thuê. | B1. Chọn “Thêm phòng”, nhập tên gốc “Phòng”, giá thuê 3.000.000, số lượng 10, chọn “Lưu”.<br>B2. Thêm tiếp tên gốc “Phòng”, số lượng 5.<br>B3. Chọn một phòng có trạng thái Đang thuê, chọn “Tạm ngừng sử dụng”. | Sau bước 1 hệ thống tạo 10 phòng từ “Phòng 1” đến “Phòng 10”, cùng giá thuê, trạng thái Trống. Ở bước 2 hệ thống báo tên phòng bị trùng và không lưu phòng nào. Ở bước 3 hệ thống từ chối và nêu lý do phòng đang có hợp đồng còn hiệu lực. |  |  |
| 3 | Giữ chỗ phòng, bỏ giữ chỗ và lập hợp đồng cho phòng đã giữ chỗ. | B1. Chọn phòng Trống có ghi chú phòng “Cửa sổ hướng đông”, chọn “Đánh dấu giữ chỗ”, nhập ghi chú giữ chỗ “Anh Nam, hẹn 05/12”.<br>B2. Chọn “Bỏ giữ chỗ”.<br>B3. Đánh dấu giữ chỗ lại, rồi lập hợp đồng cho phòng đó. | Sau bước 1 phòng ở trạng thái Đã giữ chỗ, ghi chú phòng giữ nguyên, ghi chú giữ chỗ được lưu riêng và hệ thống không lưu số tiền nào. Sau bước 2 ghi chú giữ chỗ bị xóa, ghi chú phòng vẫn còn. Sau bước 3 phòng chuyển sang Đang thuê. |  |  |

### **4.1.3 Thử nghiệm dịch vụ và đơn giá**

| **Test Case** | **Mô tả** | **Các bước thực hiện** | **Kết quả mong đợi** | **Kết quả thực tế** | **Trạng thái** |
| --- | --- | --- | --- | --- | --- |
| 1 | Khai báo dịch vụ không hợp lệ. | B1. Chọn “Thêm dịch vụ”, loại Khác (giữ xe), chọn cách tính theo chỉ số công tơ, chọn “Lưu”.<br>B2. Nhà trọ đã có một dịch vụ điện đang dùng; thêm một dịch vụ loại Điện khác, chọn “Lưu”. | Ở bước 1 hệ thống báo cách tính theo chỉ số công tơ chỉ áp dụng cho điện và nước, không lưu. Ở bước 2 hệ thống từ chối, nêu mỗi nhà trọ chỉ có một dịch vụ điện đang dùng. |  |  |
| 2 | Cập nhật đơn giá và ngừng sử dụng dịch vụ. | B1. Phiếu nháp kỳ 2026-12 đã lập với đơn giá điện 3.500 đồng/kWh; cập nhật đơn giá điện thành 4.000 đồng/kWh.<br>B2. Mở lại phiếu kỳ 2026-12, rồi lập phiếu kỳ 2027-01.<br>B3. Chọn dịch vụ wifi đang áp dụng cho hợp đồng, chọn “Ngừng sử dụng”.<br>B4. Mở phiếu cũ có dòng wifi, rồi lập hợp đồng mới. | Sau bước 2 phiếu kỳ 2026-12 vẫn dùng 3.500 đồng/kWh, phiếu kỳ 2027-01 dùng 4.000 đồng/kWh; hệ thống không ghi nhật ký thay đổi cho đơn giá vì dòng phiếu đã lưu sẵn đơn giá lúc lập. Sau bước 3 dịch vụ chuyển sang Ngừng, không bị xóa. Ở bước 4 phiếu cũ giữ nguyên dòng wifi và hợp đồng mới không chọn được wifi. |  |  |

### **4.1.4 Thử nghiệm hợp đồng và thành viên**

| **Test Case** | **Mô tả** | **Các bước thực hiện** | **Kết quả mong đợi** | **Kết quả thực tế** | **Trạng thái** |
| --- | --- | --- | --- | --- | --- |
| 1 | Lập hợp đồng thành công kèm chỉ số ban đầu và thông tin bàn giao. | B1. Chọn phòng Trống, chọn “Lập hợp đồng”.<br>B2. Nhập giá thuê 3.000.000, tiền cọc 3.000.000, một người đứng tên có tài khoản, chỉ số điện ban đầu 1.200, chỉ số nước ban đầu 300, ghi chú hiện trạng “2 chìa khóa, 1 điều hòa” và đính kèm một ảnh bàn giao.<br>B3. Chọn “Lưu”.<br>B4. Đăng nhập tài khoản Khách thuê của hợp đồng và mở hợp đồng. | Hợp đồng ở trạng thái Đang hiệu lực; phòng chuyển sang Đang thuê; chỉ số ban đầu được lưu thành một lần ghi đã chốt của phòng; tiền cọc được ghi là tiền cọc đang giữ, không tính vào doanh thu. Ghi chú hiện trạng và ảnh bàn giao được lưu trong hợp đồng và Khách thuê xem được; hệ thống không gửi thông báo bàn giao riêng. |  |  |
| 2 | Lập hợp đồng với dữ liệu không hợp lệ. | B1. Ngày hiện tại là 20/11. Lập hợp đồng lần lượt với từng bộ dữ liệu: (a) dịch vụ điện tính theo công tơ nhưng bỏ trống chỉ số điện ban đầu; (b) hai thành viên cùng được đánh dấu là người đứng tên; (c) ngày bắt đầu 01/12.<br>B2. Chọn “Lưu” sau mỗi bộ dữ liệu. | Hệ thống không lưu hợp đồng nào. (a) Báo thiếu chỉ số ban đầu. (b) Báo hợp đồng phải có đúng một người đứng tên. (c) Báo ngày bắt đầu không được sau ngày hiện tại và hướng dẫn dùng “Đánh dấu giữ chỗ”. |  |  |
| 3 | Thành viên của hợp đồng: tài khoản có sẵn, người cư trú không tài khoản và vượt số người tối đa. | B1. Phòng có số người ở tối đa là 2. Lập hợp đồng với 3 thành viên: thành viên A có số điện thoại của một tài khoản Chủ trọ khác, thành viên B chỉ có họ tên, thành viên C có số điện thoại chưa có tài khoản.<br>B2. Chọn “Lưu”, nhận cảnh báo và chọn tiếp tục. | Hệ thống hiển thị cảnh báo vượt số người tối đa; sau khi Chủ trọ xác nhận, hợp đồng được lưu. Thành viên A được liên kết với tài khoản hiện có, để có quyền Khách thuê đối với hợp đồng đó, không tạo tài khoản trùng và không đổi mật khẩu; thành viên B được ghi nhận là người cư trú, không tạo tài khoản; thành viên C được tạo tài khoản Khách thuê mới. |  |  |
| 4 | Hợp đồng có ngày bắt đầu ở quá khứ và công nợ tồn trước khi dùng ứng dụng. | B1. Ngày hiện tại là 20/11. Lập hợp đồng có ngày bắt đầu 05/05, giá thuê 3.000.000, chỉ số điện ban đầu 1.200 (chỉ số đọc ngày nhập), đơn giá điện 3.500 đồng/kWh.<br>B2. Đến ngày lập phiếu của nhà trọ, xem danh sách phiếu của hợp đồng ở kỳ 2026-11.<br>B3. Chốt chỉ số điện cuối tháng 11 là 1.260, rồi lập phiếu kỳ 2026-12.<br>B4. Mở phiếu nháp, thêm dòng điều chỉnh “Công nợ tồn trước khi dùng ứng dụng” 500.000 kèm lý do, chọn “Lưu”. | Hợp đồng được lưu. Sau bước 2 hợp đồng chưa có phiếu kỳ 2026-11 và các kỳ trước đó. Sau bước 3 phiếu kỳ 2026-12 là phiếu đầu tiên, có tiền phòng đầy đủ 3.000.000 và dòng điện tháng 11 là 60 kWh × 3.500 = 210.000. Sau bước 4 dòng điều chỉnh được lưu và tổng phiếu tăng 500.000. |  |  |

### **4.1.5 Thử nghiệm chỉ số điện nước**

| **Test Case** | **Mô tả** | **Các bước thực hiện** | **Kết quả mong đợi** | **Kết quả thực tế** | **Trạng thái** |
| --- | --- | --- | --- | --- | --- |
| 1 | Chốt chỉ số nhỏ hơn lần trước và sửa chỉ số đã chốt. | B1. Chỉ số kỳ 2026-10 đã chốt là 1.300. Nhập chỉ số kỳ 2026-11 là 1.250, chọn “Chốt chỉ số”.<br>B2. Nhập lại chỉ số kỳ 2026-11 là 1.350 và chốt; phiếu kỳ 2026-12 còn ở trạng thái nháp. Sửa chỉ số kỳ 2026-11 thành 1.360.<br>B3. Phát hành phiếu kỳ 2026-12, rồi thử sửa chỉ số kỳ 2026-11 lần nữa. | Ở bước 1 hệ thống từ chối và yêu cầu kiểm tra lại. Ở bước 2 chỉ số được cập nhật, nhật ký thay đổi lưu người sửa, thời điểm, giá trị trước và sau; khi phát hành, dòng điện của phiếu kỳ 2026-12 được tính theo chỉ số 1.360. Ở bước 3 hệ thống từ chối vì phiếu dùng chỉ số đó đã phát hành, chỉ số giữ nguyên. |  |  |

### **4.1.6 Thử nghiệm tính phí và phiếu báo phí**

| **Test Case** | **Mô tả** | **Các bước thực hiện** | **Kết quả mong đợi** | **Kết quả thực tế** | **Trạng thái** |
| --- | --- | --- | --- | --- | --- |
| 1 | Phiếu của tháng bắt đầu hợp đồng khi hợp đồng bắt đầu giữa tháng và được nhập sau ngày lập phiếu. | B1. Ngày lập phiếu của nhà trọ là ngày 20. Ngày 24/11 lập hợp đồng giá thuê 3.500.000, ngày bắt đầu 21/11.<br>B2. Chọn “Lập phiếu báo phí” cho hợp đồng, kỳ 2026-11. | Phiếu kỳ 2026-11 có tiền phòng 10 ngày (21/11 đến 30/11, tính cả hai đầu) = 10 × 3.500.000 / 30 = 1.166.666,67, làm tròn thành 1.167.000; phiếu không có dòng điện nước. |  |  |
| 2 | Phiếu tháng đầy đủ, mỗi hợp đồng một phiếu thường cho mỗi kỳ. | B1. Hợp đồng ở kịch bản 1, chỉ số điện ban đầu 1.200, đơn giá điện 3.500 đồng/kWh, giữ xe 100.000/xe với 2 suất, rác cố định 30.000/tháng; chốt chỉ số điện cuối tháng 11 là 1.260.<br>B2. Lập phiếu kỳ 2026-12.<br>B3. Chọn lập phiếu kỳ 2026-12 lần nữa. | Sau bước 2 phiếu có tiền phòng 3.500.000; dòng điện tháng 11 là 60 kWh × 3.500 = 210.000, lưu mã lần ghi chỉ số vừa chốt, chỉ số cũ 1.200 và chỉ số mới 1.260; dòng giữ xe 200.000; dòng rác 30.000; tổng 3.940.000. Ở bước 3 hệ thống không tạo phiếu thứ hai. |  |  |
| 3 | Kiểm tra phiếu nháp và phát hành. | B1. Phiếu nháp kỳ 2026-12 có khoản điện theo công tơ (chỉ số ban đầu 1.200, đơn giá 3.500 đồng/kWh) và rác cố định 30.000, chưa chốt chỉ số cuối tháng 11. Chọn “Phát hành”.<br>B2. Chốt chỉ số điện cuối tháng 11 là 1.260, rồi mở lại phiếu nháp.<br>B3. Nhập 0 đồng cho dòng rác, chọn “Lưu”.<br>B4. Số ngày cho phép thanh toán của nhà trọ là 5, ngày dự kiến lập phiếu là ngày 5. Phát hành phiếu vào ngày 10. | Ở bước 1 hệ thống từ chối, chỉ rõ khoản điện còn thiếu; phiếu giữ trạng thái nháp. Ở bước 2 dòng điện được tính theo chỉ số vừa chốt (60 kWh × 3.500 = 210.000) và tổng được tính lại trước khi hiển thị. Ở bước 3 hệ thống chấp nhận và tính lại tổng. Ở bước 4 hạn thanh toán là ngày 15 (ngày phát hành thực tế cộng 5 ngày). |  |  |
| 4 | Xóa phiếu nháp. | B1. Hợp đồng đang hiệu lực, chỉ có tiền phòng và dịch vụ cố định, có phiếu nháp kỳ 2026-12 do hệ thống lập. Chủ trọ chọn xóa phiếu nháp.<br>B2. Chạy lại tác vụ lập phiếu định kỳ của kỳ 2026-12.<br>B3. Chọn “Lập phiếu báo phí” cho hợp đồng, kỳ 2026-12.<br>B4. Phát hành phiếu, rồi mở phiếu đã phát hành. | Sau bước 1 phiếu nháp bị xóa. Ở bước 2 hệ thống không tự lập lại phiếu kỳ 2026-12 cho hợp đồng. Ở bước 3 hệ thống lập phiếu nháp mới cho kỳ đó. Ở bước 4 phiếu đã phát hành không có thao tác xóa; chỉ điều chỉnh được. |  |  |
| 5 | Điều chỉnh phiếu đã phát hành. | B1. Phiếu kỳ 2026-12 đã phát hành, tổng 3.940.000, chưa có thanh toán được xác nhận, có một báo chuyển khoản 1.000.000 đang Chờ xác nhận. Ghi lại mã tham chiếu của phiếu. Chủ trọ giảm dòng giữ xe từ 200.000 xuống 150.000, nhập lý do.<br>B2. Khách thuê mở phiếu, chọn “Thanh toán”.<br>B3. Chủ trọ xác nhận báo chuyển khoản 1.000.000, rồi chọn điều chỉnh phiếu.<br>B4. Trên phiếu nháp kỳ 2027-01, thêm dòng điều chỉnh giảm 100.000 kèm lý do. | Sau bước 1 phiếu được cập nhật trên cùng mã phiếu, giữ hạn thanh toán, được đánh dấu Đã điều chỉnh và ghi nhật ký; tổng là 3.890.000; báo chuyển khoản 1.000.000 vẫn Chờ xác nhận. Ở bước 2 mã VietQR có mã tham chiếu không đổi và số tiền bằng số còn thiếu hiện tại là 3.890.000. Ở bước 3 việc điều chỉnh bị từ chối vì phiếu đã có thanh toán được xác nhận, phiếu giữ nguyên. Ở bước 4 dòng −100.000 kèm lý do được lưu trên phiếu kỳ 2027-01. |  |  |

### **4.1.7 Thử nghiệm thanh toán VietQR và xác nhận thủ công**

| **Test Case** | **Mô tả** | **Các bước thực hiện** | **Kết quả mong đợi** | **Kết quả thực tế** | **Trạng thái** |
| --- | --- | --- | --- | --- | --- |
| 1 | Xem mã VietQR thanh toán. | B1. Chủ trọ đã thiết lập tài khoản nhận tiền; phiếu đã phát hành tổng 1.200.000, chưa thanh toán. Thành viên A của hợp đồng mở phiếu, chọn “Thanh toán”.<br>B2. Thành viên B của cùng hợp đồng mở phiếu, chọn “Thanh toán”.<br>B3. Kiểm tra bảng thanh toán và công nợ của phiếu.<br>B4. Lần lượt thử chọn “Thanh toán” trong ba trường hợp: (a) Chủ trọ chưa thiết lập tài khoản nhận tiền; (b) phiếu đã thanh toán đủ; (c) phiếu đã chuyển vào phiếu thanh lý. | Ở bước 1 và 2 mã VietQR hiển thị tài khoản nhận của Chủ trọ, số tiền 1.200.000 và nội dung chứa mã tham chiếu; thành viên A và B thấy cùng một mã tham chiếu. Ở bước 3 hệ thống không tạo bản ghi thanh toán và số còn thiếu không đổi. Ở bước 4 hệ thống không hiển thị mã và nêu lý do: (a) chưa thể hiển thị mã vì chưa có tài khoản nhận tiền; (b) và (c) phiếu không còn số còn thiếu hoặc đã chuyển vào phiếu thanh lý. |  |  |
| 2 | Báo chuyển khoản, xác nhận, từ chối và nhập lại số tiền thực nhận. | B1. Phiếu tổng 1.200.000, chưa thanh toán. Thành viên A (họ tên “Nguyễn Văn A”) chọn “Tôi đã chuyển”, nhập 700.000 và đính kèm ảnh chứng từ; xem công nợ.<br>B2. Chủ trọ mở báo chuyển khoản, chọn “Xác nhận”; xem công nợ.<br>B3. Thành viên B báo chuyển khoản 500.000; Chủ trọ chọn “Từ chối”, nhập lý do.<br>B4. Thành viên C báo chuyển khoản 500.000; Chủ trọ nhập lại số tiền thực nhận 450.000, chọn “Xác nhận”. | Sau bước 1 báo chuyển khoản ở trạng thái Chờ xác nhận, hiển thị người báo là “Nguyễn Văn A” do hệ thống tự ghi, Chủ trọ nhận thông báo, số còn thiếu vẫn 1.200.000. Sau bước 2 thanh toán 700.000 Đã xác nhận, số còn thiếu 500.000, thành viên A nhận thông báo. Sau bước 3 báo của thành viên B chuyển sang Từ chối, số còn thiếu giữ nguyên 500.000, thành viên B nhận thông báo kèm lý do. Sau bước 4 thanh toán được ghi 450.000 và số còn thiếu là 50.000. |  |  |
| 3 | Thu tiền mặt nhiều lần. | B1. Phiếu còn thiếu 1.000.000. Chủ trọ ghi nhận tiền mặt 600.000.<br>B2. Ghi nhận tiếp 500.000.<br>B3. Ghi nhận 400.000. | Sau bước 1 còn thiếu 400.000; bước 2 bị từ chối vì vượt số còn thiếu; sau bước 3 phiếu đã thanh toán đủ. |  |  |

### **4.1.8 Thử nghiệm tự động đối chiếu giao dịch ngân hàng**

| **Test Case** | **Mô tả** | **Các bước thực hiện** | **Kết quả mong đợi** | **Kết quả thực tế** | **Trạng thái** |
| --- | --- | --- | --- | --- | --- |
| 1 | Giao dịch hợp lệ được tự động xác nhận. | B1. Chủ trọ có nhà trọ A và B, đã kết nối dịch vụ thông báo biến động số dư. Phiếu của một phòng thuộc nhà trọ B còn thiếu 1.200.000, không có báo chuyển khoản.<br>B2. Ba ngày sau khi phát hành phiếu, gửi thông báo giao dịch đúng khóa, nội dung chứa mã tham chiếu của phiếu, số tiền 1.200.000. | Hệ thống tìm đúng phiếu thuộc nhà trọ B của cùng Chủ trọ, tạo thanh toán chuyển khoản Đã xác nhận 1.200.000 gắn với giao dịch; giao dịch ở trạng thái Đã khớp; phiếu đã thanh toán đủ; Khách thuê và Chủ trọ nhận thông báo. |  |  |
| 2 | Giao dịch được gắn vào báo chuyển khoản đang chờ có cùng số tiền. | B1. Phiếu còn thiếu 1.200.000; Khách thuê báo chuyển khoản 1.200.000 (Chờ xác nhận).<br>B2. Gửi thông báo giao dịch 1.200.000 với đúng mã tham chiếu. | Báo chuyển khoản chuyển sang Đã xác nhận và gắn với giao dịch; giao dịch ở trạng thái Đã khớp; số đã trả của phiếu tăng 1.200.000 đúng một lần, không có bản ghi thanh toán thứ hai; Khách thuê và Chủ trọ nhận thông báo. |  |  |
| 3 | Thông báo giao dịch không hợp lệ hoặc không liên quan. | B1. Gửi thông báo giao dịch với khóa xác thực sai.<br>B2. Gửi lại đúng thông báo đã được xử lý ở kịch bản 1 (cùng mã giao dịch).<br>B3. Gửi thông báo giao dịch 200.000 với nội dung “chuyen tien an trua”. | Bước 1: máy chủ trả mã lỗi 401, không có bản ghi giao dịch hay thanh toán nào được tạo. Bước 2: máy chủ bỏ qua, số thanh toán và công nợ không đổi. Bước 3: giao dịch được lưu ở trạng thái Không ghi nhận kèm lý do, không gửi thông báo và không xuất hiện trong danh sách cần đối chiếu. |  |  |
| 4 | Số tiền giao dịch khác số còn thiếu hoặc khác số tiền khách báo. | B1. Phiếu còn thiếu 1.200.000. Gửi thông báo giao dịch 1.500.000 với đúng mã tham chiếu; xem công nợ và thống kê tiền thực thu.<br>B2. Phiếu khác còn thiếu 1.200.000 có báo chuyển khoản 1.200.000 đang Chờ xác nhận. Gửi thông báo giao dịch 1.000.000 với đúng mã tham chiếu.<br>B3. Chủ trọ mở báo chuyển khoản 1.200.000, chọn “Từ chối”. | Sau bước 1 hệ thống ghi đủ 1.500.000, phiếu đã thanh toán đủ, không còn trong công nợ và hiển thị “Dư – cần hoàn cho khách” 300.000; tiền thực thu trong thống kê chỉ tính 1.200.000. Sau bước 2 hệ thống tạo thanh toán Đã xác nhận 1.000.000 gắn với giao dịch, báo 1.200.000 vẫn Chờ xác nhận, số còn thiếu là 200.000. Sau bước 3 báo chuyển sang Từ chối, số còn thiếu vẫn 200.000 (không bị tính hai lần). |  |  |
| 5 | Giao dịch cần đối chiếu và xử lý thủ công. | B1. Chủ trọ đã xác nhận thủ công một báo chuyển khoản 1.200.000 chưa gắn giao dịch ngân hàng. Gửi thông báo giao dịch 1.200.000 với cùng mã tham chiếu.<br>B2. Mở màn hình giao dịch ngân hàng, chọn giao dịch ở bước 1, chọn “Khớp với khoản đã xác nhận”, chọn khoản chuyển khoản 1.200.000 đã xác nhận trước đó trong danh sách rồi xác nhận; chọn lần lượt các nhóm “Cần đối chiếu”, “Đã khớp”, “Không ghi nhận”.<br>B3. Phiếu cũ đã chuyển vào phiếu thanh lý. Gửi thông báo giao dịch 800.000 với mã tham chiếu của phiếu cũ.<br>B4. Chọn giao dịch ở bước 3, chọn phiếu thanh lý và chọn “Xác nhận”; xác nhận lại giao dịch này lần nữa. | Sau bước 1 giao dịch ở trạng thái Cần đối chiếu kèm lý do nghi trùng, Chủ trọ nhận thông báo, hệ thống không tạo thanh toán thứ hai. Sau bước 2 giao dịch chuyển sang Đã khớp, gắn với khoản thanh toán đã xác nhận trước đó, không tạo thanh toán mới, công nợ của phiếu không đổi, không gửi thông báo trùng cho Khách thuê; màn hình mặc định ở nhóm Cần đối chiếu và mỗi nhóm chỉ hiển thị các giao dịch đúng trạng thái. Sau bước 3 giao dịch ở trạng thái Cần đối chiếu kèm lý do phiếu đã chuyển vào phiếu thanh lý, không tạo thanh toán. Sau bước 4 thanh toán 800.000 được ghi vào phiếu thanh lý, giao dịch chuyển sang Đã khớp; lần xác nhận thứ hai bị từ chối. |  |  |

### **4.1.9 Thử nghiệm công nợ và nhắc thanh toán**

| **Test Case** | **Mô tả** | **Các bước thực hiện** | **Kết quả mong đợi** | **Kết quả thực tế** | **Trạng thái** |
| --- | --- | --- | --- | --- | --- |
| 1 | Đánh dấu quá hạn, nhắc thanh toán và phiếu thanh lý có tổng âm. | B1. Hợp đồng có hai thành viên có tài khoản; phiếu có hạn thanh toán ngày 15, chưa trả đủ. Xem công nợ vào ngày 15 và ngày 16.<br>B2. Để phiếu quá hạn 10 ngày, xem lại phiếu và công nợ.<br>B3. Chủ trọ chọn “Nhắc thanh toán”.<br>B4. Phát hành một phiếu thanh lý có tổng âm, mở màn hình công nợ. | Ở bước 1 ngày 15 chưa đánh dấu quá hạn, ngày 16 phiếu được đánh dấu quá hạn. Ở bước 2 số phải trả không tăng và hợp đồng không bị tự chấm dứt. Ở bước 3 cả hai thành viên nhận thông báo nhắc. Ở bước 4 phiếu thanh lý không xuất hiện trong danh sách còn nợ. |  |  |

### **4.1.10 Thử nghiệm quản lý sự cố**

| **Test Case** | **Mô tả** | **Các bước thực hiện** | **Kết quả mong đợi** | **Kết quả thực tế** | **Trạng thái** |
| --- | --- | --- | --- | --- | --- |
| 1 | Khách thuê gửi và hủy yêu cầu sự cố. | B1. Khách thuê là thành viên hợp đồng của phòng 1 và phòng 2. Vào “Sự cố”, chọn “Tạo yêu cầu”, chọn phòng 2, nhập mô tả, đính kèm ảnh.<br>B2. Tạo yêu cầu khác nhưng để trống mô tả.<br>B3. Mở yêu cầu ở bước 1 khi còn Mới, chọn “Hủy yêu cầu”.<br>B4. Tạo yêu cầu mới, Chủ trọ chọn “Tiếp nhận”, rồi Khách thuê thử hủy yêu cầu. | Sau bước 1 yêu cầu gắn với phòng 2, trạng thái Mới, Chủ trọ nhận thông báo. Ở bước 2 hệ thống báo lỗi, không tạo yêu cầu. Sau bước 3 yêu cầu chuyển sang Đã hủy, Chủ trọ nhận thông báo. Ở bước 4 hệ thống không cho hủy, yêu cầu giữ trạng thái Đang xử lý. |  |  |
| 2 | Xử lý sự cố đến Hoàn tất và chi phí do Khách thuê chịu. | B1. Chủ trọ tiếp nhận yêu cầu do Khách thuê tạo, nhập nguyên nhân.<br>B2. Nhập kết quả, chi phí 200.000, bên chịu chi phí là Khách thuê, chọn “Lưu”.<br>B3. Lập phiếu nháp kỳ tiếp theo khi sự cố còn Đang xử lý.<br>B4. Chủ trọ chọn “Hoàn tất”; Khách thuê mở yêu cầu.<br>B5. Lập phiếu nháp kỳ kế tiếp, rồi lập phiếu nháp kỳ sau nữa. | Sau bước 1 yêu cầu chuyển sang Đang xử lý, Khách thuê nhận thông báo. Phiếu ở bước 3 không có dòng sự cố. Sau bước 4 sự cố chuyển sang Hoàn tất; Khách thuê nhận thông báo kết quả, chi phí và bên chịu chi phí, chỉ xem được, không có thao tác xác nhận hay phản hồi. Ở bước 5 phiếu kỳ kế tiếp có dòng sự cố 200.000, phiếu kỳ sau nữa không tính lại khoản này. |  |  |
| 3 | Sự cố do Chủ trọ tự tạo và ràng buộc bên chịu chi phí. | B1. Chủ trọ tạo yêu cầu sự cố cho một phòng, tiếp nhận, nhập kết quả, chi phí 250.000, bên chịu là Chủ trọ, chọn “Hoàn tất”.<br>B2. Một sự cố được tạo khi hợp đồng của phòng còn hiệu lực, sau đó hợp đồng được thanh lý. Chủ trọ nhập chi phí 150.000, chọn bên chịu là Khách thuê. | Ở bước 1 yêu cầu chuyển sang Hoàn tất mà không chờ ai xác nhận. Ở bước 2 hệ thống từ chối và chỉ cho chọn Chủ trọ chịu. |  |  |

### **4.1.11 Thử nghiệm gia hạn, trả phòng và thanh lý hợp đồng**

Dữ liệu chung cho các kịch bản 3 và 4: hợp đồng giá thuê 3.000.000, tiền cọc đang giữ 3.000.000, dịch vụ rác cố định 30.000/tháng, đơn giá điện 3.500 đồng/kWh, ngày lập phiếu của nhà trọ là ngày 20, chỉ số điện đã tính ở phiếu phát hành gần nhất là 1.500, ngày chấm dứt 15/12.

| **Test Case** | **Mô tả** | **Các bước thực hiện** | **Kết quả mong đợi** | **Kết quả thực tế** | **Trạng thái** |
| --- | --- | --- | --- | --- | --- |
| 1 | Gia hạn hợp đồng và điều chỉnh giá thuê. | B1. Chủ trọ mở hợp đồng đang hiệu lực, sửa ngày kết thúc từ 31/12/2026 thành 30/06/2027, chọn “Lưu”.<br>B2. Phiếu kỳ 2026-12 đã lập với giá thuê 3.000.000. Sửa giá thuê thành 3.200.000.<br>B3. Lập phiếu kỳ 2027-01. | Ngày kết thúc được cập nhật ngay, không cần Khách thuê xác nhận; nhật ký thay đổi được lưu; các thành viên nhận thông báo. Phiếu kỳ 2026-12 giữ 3.000.000; phiếu kỳ 2027-01 có tiền phòng 3.200.000. |  |  |
| 2 | Yêu cầu trả phòng và Chủ trọ hủy báo trả. | B1. Khách thuê chọn “Yêu cầu trả phòng”, nhập ngày đã qua.<br>B2. Nhập ngày 15/12 hợp lệ; Chủ trọ xác nhận ngày chấm dứt 15/12.<br>B3. Khách thuê mở hợp đồng.<br>B4. Chủ trọ chọn “Hủy báo trả”.<br>B5. Đến ngày 15/12.<br>B6. Chủ trọ lập phiếu thanh lý nháp cho hợp đồng, rồi thử chọn “Hủy báo trả” khi phiếu nháp chưa bị xóa. | Ở bước 1 hệ thống báo lỗi, không lưu. Sau bước 2 hợp đồng có ngày đề nghị và ngày chấm dứt, các thành viên nhận thông báo. Ở bước 3 Khách thuê không có thao tác “Hủy báo trả”. Sau bước 4 ngày đề nghị và ngày chấm dứt bị xóa, hợp đồng tiếp tục hiệu lực, các thành viên nhận thông báo. Ở bước 5 Chủ trọ không nhận thông báo lập phiếu thanh lý. Ở bước 6 hệ thống không cho hủy báo trả khi còn phiếu thanh lý nháp và yêu cầu Chủ trọ xóa phiếu nháp trước; ngày chấm dứt giữ nguyên. |  |  |
| 3 | Thanh lý khi tháng cuối chưa có phiếu thường. | B1. Ngày hiện tại là 01/12; Chủ trọ xác nhận ngày chấm dứt 15/12, chọn “Lập phiếu thanh lý”.<br>B2. Ngày 15/12, phiếu kỳ 2026-12 chưa lập; chọn “Lập phiếu thanh lý”, nhập chỉ số điện cuối 1.450.<br>B3. Nhập lại chỉ số điện cuối 1.550.<br>B4. Sửa số tiền dòng trừ tiền cọc; thêm dòng khấu trừ hư hỏng 300.000 không nhập lý do; rồi nhập lý do “vỡ kính cửa sổ”.<br>B5. Chọn “Phát hành”. | Ở bước 1 hệ thống từ chối; hợp đồng vẫn Đang hiệu lực. Ở bước 2 hệ thống báo lỗi chỉ số, chưa tạo phiếu thanh lý. Sau bước 3 phiếu thanh lý có: tiền phòng 15 ngày (1/12–15/12) = 15 × 3.000.000 / 30 = 1.500.000; rác tháng 12 là 30.000; điện 50 kWh × 3.500 = 175.000; dòng trừ tiền cọc −3.000.000. Ở bước 4 việc sửa dòng trừ tiền cọc bị từ chối, dòng khấu trừ không lý do báo lỗi thiếu lý do, sau khi nhập lý do dòng khấu trừ được lưu; tổng là 1.500.000 + 30.000 + 175.000 + 300.000 − 3.000.000 = −995.000. Sau bước 5 phiếu được tất toán, không hiển thị mã VietQR và không tính vào công nợ; hợp đồng chuyển sang Đã thanh lý; phòng chuyển về Trống. |  |  |
| 4 | Thanh lý khi tháng cuối đã có phiếu thường còn nợ và có báo chuyển khoản đang chờ. | B1. Phiếu kỳ 2026-12 đã phát hành, còn thiếu 3.530.000 và có một báo chuyển khoản 500.000 đang Chờ xác nhận.<br>B2. Ngày 15/12 lập phiếu thanh lý với chỉ số điện cuối 1.550, thêm khấu trừ hư hỏng 300.000 có lý do.<br>B3. Chọn “Phát hành” khi báo chuyển khoản 500.000 vẫn đang Chờ xác nhận.<br>B4. Chủ trọ xác nhận báo chuyển khoản 500.000 vào phiếu kỳ 2026-12, rồi chọn “Phát hành” phiếu thanh lý lần nữa.<br>B5. Khách thuê mở phiếu thanh lý, chọn “Thanh toán”. | Sau bước 2 phiếu thanh lý không có dòng tiền phòng và rác tháng 12; có dòng điện 175.000, công nợ các kỳ trước 3.530.000, khấu trừ 300.000 và trừ tiền cọc −3.000.000; tổng 1.005.000. Sau bước 3 hệ thống từ chối phát hành và yêu cầu Chủ trọ xác nhận hoặc từ chối hết các báo chuyển khoản đang chờ; phiếu thanh lý vẫn ở trạng thái Nháp và hợp đồng vẫn Đang hiệu lực. Sau bước 4 báo chuyển khoản chuyển sang Đã xác nhận, phiếu kỳ 2026-12 còn thiếu 3.030.000 và chuyển sang Đã chuyển vào thanh lý; công nợ các kỳ trước được tính lại là 3.030.000, tổng phiếu thanh lý là 505.000. Sau bước 5 số còn thiếu của phiếu thanh lý là 505.000 và mã VietQR hiển thị số tiền này. |  |  |
| 5 | Thanh lý ở tháng 31 ngày và khi có phiếu nháp lập thủ công. | B1. Hợp đồng giá thuê 3.000.000, ngày chấm dứt 31/12; Chủ trọ đã lập thủ công phiếu nháp kỳ 2026-12, chưa phát hành; tháng 12 chưa có phiếu thường đã phát hành.<br>B2. Ngày 31/12 lập phiếu thanh lý.<br>B3. Đến ngày lập phiếu tiếp theo của nhà trọ, trước khi phát hành phiếu thanh lý. | Sau bước 2 phiếu nháp kỳ 2026-12 bị xóa; dòng tiền phòng tháng 12 của phiếu thanh lý là 3.000.000, không phải 3.100.000. Ở bước 3 hệ thống không tạo phiếu thường cho hợp đồng. |  |  |
| 6 | Xóa phiếu thanh lý nháp. | B1. Hợp đồng có ngày chấm dứt 15/12; Chủ trọ lập phiếu thanh lý nháp kèm thông tin bàn giao trả phòng, chỉ số điện cuối và ảnh bàn giao trả phòng.<br>B2. Chủ trọ mở phiếu thanh lý nháp, chọn “Xóa phiếu thanh lý nháp”.<br>B3. Chủ trọ lập lại phiếu thanh lý mới cho cùng hợp đồng.<br>B4. Chủ trọ phát hành phiếu thanh lý, rồi thử xóa phiếu và chọn “Hủy báo trả”. | Sau bước 2 hệ thống xóa hẳn phiếu thanh lý nháp cùng các dòng chi tiết (không chuyển sang trạng thái Đã bỏ), xóa bản ghi chỉ số điện nước loại trả phòng, thông tin bàn giao trả phòng trên hợp đồng và các ảnh bàn giao trả phòng; hợp đồng trở về trạng thái chưa có phiếu thanh lý. Ở bước 3 phiếu mới được lập, không xung đột với quy tắc mỗi hợp đồng chỉ có một phiếu thanh lý. Ở bước 4 hệ thống từ chối xóa phiếu và từ chối hủy báo trả vì phiếu thanh lý đã phát hành. |  |  |

### **4.1.12 Thử nghiệm thu chi, thống kê và thông báo**

| **Test Case** | **Mô tả** | **Các bước thực hiện** | **Kết quả mong đợi** | **Kết quả thực tế** | **Trạng thái** |
| --- | --- | --- | --- | --- | --- |
| 1 | Khoản chi, tiền cọc và tiền cọc đã dùng trong thống kê. | B1. Vào “Thu chi”, thêm khoản chi 150.000 mua vật tư.<br>B2. Hoàn tất sự cố có chi phí 250.000, bên chịu là Chủ trọ.<br>B3. Lập hợp đồng mới với tiền cọc 3.000.000.<br>B4. Xem thống kê tháng.<br>B5. Với một hợp đồng khác: tiền cọc 3.000.000, phiếu tháng 12 tổng 3.030.000 đã thanh toán đủ, phiếu thanh lý đã phát hành gồm điện 175.000, dòng trừ tiền cọc −3.000.000 và dòng điều chỉnh −1.500.000 (tổng −4.325.000). Xem thống kê tháng 12. | Sau bước 4 tổng khoản chi tăng 400.000 (150.000 + 250.000); doanh thu không tăng; tiền cọc đang giữ hiển thị riêng và tăng 3.000.000. Ở bước 5 phần tiền cọc đã dùng là −1.325.000 và được cộng vào tổng tiền thực thu (nếu chỉ có hợp đồng này, tổng tiền thực thu là 3.030.000 − 1.325.000 = 1.705.000); tiền cọc đang giữ của hợp đồng bằng 0. |  |  |
| 2 | Gửi thông báo chung theo phòng và khi dịch vụ thông báo đẩy không khả dụng. | B1. Tạo thông báo chọn đối tượng là hai phòng.<br>B2. Đăng nhập Khách thuê ở phòng khác.<br>B3. Ngắt kết nối dịch vụ thông báo đẩy, phát hành một phiếu báo phí.<br>B4. Khách thuê mở mục “Thông báo”. | Chỉ Khách thuê của hai phòng được chọn nhận thông báo ở bước 1; Khách thuê ở phòng khác không nhận (bước 2). Ở bước 3 và 4 thông báo vẫn có trong mục “Thông báo”; việc chuyển đến thiết bị được ghi nhận là không thành công. |  |  |
| 3 | Mốc lọc thời gian của các chỉ số thống kê. | B1. Chuẩn bị dữ liệu: thanh toán phiếu báo phí được xác nhận ngày 02/12; khoản thu chi khác phát sinh ngày 05/12; sự cố có chi phí do Chủ trọ chịu được tạo trong tháng 11 và hoàn tất ngày 10/12; phiếu thanh lý có ngày chấm dứt trong tháng 11 được phát hành ngày 20/12.<br>B2. Xem thống kê tháng 12, sau đó xem tháng 11.<br>B3. Chọn khoảng thời gian không chứa các mốc trên. | Ở bước 2, thống kê tháng 12 tính thanh toán theo thời điểm xác nhận, khoản thu chi khác theo ngày phát sinh, chi phí sự cố do Chủ trọ chịu theo thời điểm hoàn tất (không theo ngày tạo sự cố) và phần tiền cọc đã dùng theo ngày phát hành phiếu thanh lý; thống kê tháng 11 không tính các khoản này. Ở bước 3 các chỉ số theo kỳ hiển thị giá trị 0. |  |  |
| 4 | Phần dư lũy kế và nhóm chỉ số tức thời. | B1. Phiếu tổng 1.200.000 có hai thanh toán Đã xác nhận: 1.000.000 xác nhận trước và 500.000 xác nhận sau.<br>B2. Xem thống kê tháng chứa hai lần xác nhận.<br>B3. Chọn tháng khác không có phát sinh; xem tổng công nợ còn phải thu, tiền cọc đang giữ và số phòng theo từng trạng thái. | Ở bước 2 các thanh toán được tính lũy kế theo thứ tự thời điểm xác nhận: tổng tiền thực thu của phiếu là 1.200.000 (1.000.000 + 200.000); phần vượt 300.000 không được tính vào tổng tiền thực thu và hiển thị là “Dư – cần hoàn cho khách”. Ở bước 3 các chỉ số theo kỳ hiển thị 0, còn tổng công nợ, tiền cọc đang giữ và số phòng theo từng trạng thái giữ nguyên số liệu tại thời điểm xem. |  |  |

### **4.1.13 Thử nghiệm phân quyền, toàn vẹn dữ liệu và yêu cầu chất lượng**

| **Test Case** | **Mô tả** | **Các bước thực hiện** | **Kết quả mong đợi** | **Kết quả thực tế** | **Trạng thái** |
| --- | --- | --- | --- | --- | --- |
| 1 | Phân quyền theo dữ liệu của tài khoản. | B1. Lần lượt gọi API trong các tình huống: (a) Chủ trọ A xem phòng thuộc nhà trọ của Chủ trọ B; (b) Khách thuê xem phiếu báo phí thuộc hợp đồng khác; (c) Khách thuê sửa chỉ số hoặc thu tiền mặt của chính phòng mình; (d) tài khoản có hai vai trò, đang ở giao diện Khách thuê, xem phòng thuộc nhà trọ do chính mình sở hữu.<br>B2. Chủ trọ bớt một thành viên khỏi hợp đồng; thành viên đó đăng nhập và mở hợp đồng. | Các tình huống (a), (b), (c): máy chủ trả mã lỗi 403, không trả dữ liệu, dữ liệu không đổi. Tình huống (d): máy chủ trả dữ liệu bình thường vì quyền được kiểm tra theo dữ liệu của tài khoản, không theo vai trò đang chọn. Ở bước 2 thành viên không còn xem được hợp đồng và không nhận thông báo của hợp đồng. |  |  |
| 2 | Toàn vẹn dữ liệu khi lỗi giữa chừng và khi thao tác đồng thời. | B1. Giả lập lỗi sau bước chuyển báo chuyển khoản sang Đã xác nhận và trước bước đánh dấu giao dịch ngân hàng đã khớp; kiểm tra cơ sở dữ liệu.<br>B2. Gửi thông báo giao dịch hợp lệ, đồng thời Chủ trọ chọn “Xác nhận” trên báo chuyển khoản của cùng phiếu và cùng số tiền. | Ở bước 1 cả hai bước đều không được lưu: báo chuyển khoản giữ trạng thái cũ, giao dịch ngân hàng chưa khớp, số đã trả của phiếu (tính từ các thanh toán đã xác nhận) không đổi. Ở bước 2 chỉ một thanh toán được ghi nhận; thao tác còn lại nhận thông báo đã ghi nhận. |  |  |
| 3 | Thời gian phản hồi tra cứu (NFR01). | B1. Nạp dữ liệu mẫu 100 phòng và 1.000 phiếu.<br>B2. Chạy 10 phiên đồng thời gọi các API tra cứu phổ biến. | Ít nhất 95% yêu cầu hoàn tất trong 3 giây. |  |  |
| 4 | Hiển thị trên màn hình nhỏ (NFR08). | B1. Mở các màn hình đăng nhập, phiếu báo phí, thanh toán, nhập chỉ số, gửi sự cố trên điện thoại màn hình nhỏ nhất trong phạm vi hỗ trợ. | Nhãn và nút hiển thị đầy đủ, không bị che khuất, không phải cuộn ngang. |  |  |
| 5 | Khôi phục dữ liệu từ bản sao lưu (NFR07). | B1. Sao lưu cơ sở dữ liệu và thư mục tệp.<br>B2. Khôi phục lên máy chủ khác.<br>B3. Đăng nhập và mở dữ liệu. | Dữ liệu được khôi phục đến thời điểm sao lưu; ghi nhận thời gian khôi phục để so với mục tiêu 8 giờ. |  |  |

## **4.2 XỬ LÝ CÁC TRƯỜNG HỢP NGOẠI LỆ**

Ngoài các kịch bản chức năng, hệ thống được thiết kế để xử lý các tình huống ngoài ý muốn mà không làm sai lệch dữ liệu. Các trường hợp dưới đây được kiểm tra trong quá trình thử nghiệm:

- **Mất kết nối mạng hoặc thông tin xác thực hết hạn:** Ứng dụng hiển thị thông báo lỗi và cho phép thử lại; khi thông tin xác thực hết hạn, ứng dụng thông báo và đưa người dùng về màn hình đăng nhập. Thao tác chưa được máy chủ xác nhận không được hiển thị như đã thành công.

- **Gửi lặp yêu cầu do bấm nút nhiều lần:** Nút gửi bị khóa trong lúc chờ phản hồi; ở máy chủ, các ràng buộc duy nhất ngăn tạo trùng phòng, trùng phiếu báo phí hoặc trùng giao dịch ngân hàng.

- **Thông báo giao dịch đến trễ, lặp hoặc sai định dạng:** Thông báo lặp được bỏ qua theo mã giao dịch; thông báo đến trễ vẫn được xử lý bình thường vì mã tham chiếu của phiếu không giới hạn thời gian, trừ trường hợp phiếu đã chuyển vào phiếu thanh lý hoặc nghi trùng với khoản đã xác nhận thủ công thì giao dịch được đưa vào danh sách cần đối chiếu; thông báo sai định dạng hoặc sai khóa bị từ chối và được ghi nhật ký máy chủ.

- **Dịch vụ bên ngoài không phản hồi:** Khi dịch vụ SMS OTP lỗi, người dùng được thông báo gửi mã không thành công và có thể yêu cầu gửi lại; khi dịch vụ thông báo đẩy lỗi, nội dung vẫn được lưu trong mục “Thông báo”.

- **Tệp tải lên không hợp lệ:** Tệp sai định dạng hoặc vượt dung lượng cho phép bị từ chối kèm thông báo; dữ liệu nghiệp vụ đi kèm không bị lưu dở dang.

- **Truy cập bằng liên kết cũ:** Khi người dùng mở một thông báo hoặc liên kết đến dữ liệu đã bị hủy hoặc không còn quyền truy cập, ứng dụng chỉ hiển thị nội dung thông báo hoặc thông báo không có quyền, không làm ứng dụng dừng hoạt động.

- **Người dùng từ chối cấp quyền máy ảnh hoặc thư viện ảnh:** Ứng dụng thông báo cần cấp quyền để đính kèm ảnh; các chức năng không bắt buộc ảnh vẫn hoạt động bình thường.

# Chương 5. **KẾT LUẬN**

## **5.1 KẾT QUẢ ĐỐI CHIẾU VỚI MỤC TIÊU**

### **5.1.1 Ứng dụng dành cho Chủ trọ**

| STT |     CHỨC NĂNG     | KẾT QUẢ |
|:---:|:-----------------:|:-------:|
|  1  | Giao diện quản lý |   Đạt   |

### **5.1.2 Ứng dụng dành cho Khách thuê**

| STT |      CHỨC NĂNG       | KẾT QUẢ |
|:---:|:--------------------:|:-------:|
|  1  | Giao diện người dùng |   Đạt   |

## **5.2 CÁC VẤN ĐỀ CÒN TỒN ĐỌNG**

## **5.3 MỞ RỘNG**

- Bổ sung thêm chức năng nhắn tin.

<!-- -->

- 

# **PHỤ LỤC HƯỚNG DẪN**

\[\[Phụ lục hướng dẫn cài đặt và sử dụng ứng dụng sẽ được viết sau khi hoàn thành sản phẩm.\]\]

# **TÀI LIỆU THAM KHẢO**

1.  LOZIDO, “Tính năng phần mềm quản lý nhà cho thuê,” \[Trực tuyến\]. Địa chỉ: <https://quanlytro.me/tinh-nang-phan-mem-quan-ly-nha-tro.html>. \[Truy cập: 13/11/2026\].

2.  Resident, “Tính năng của Resident,” \[Trực tuyến\]. Địa chỉ: <https://resident.vn/tinh-nang/>. \[Truy cập: 13/11/2026\].

3.  Meta, “Introduction – React Native,” \[Trực tuyến\]. Địa chỉ: https://reactnative.dev/docs/getting-started. \[Truy cập: 13/11/2026\].

4.  Expo, “Expo Documentation,” \[Trực tuyến\]. Địa chỉ: https://docs.expo.dev/. \[Truy cập: 13/11/2026\].

5.  Microsoft, “TypeScript Handbook – The Basics,” \[Trực tuyến\]. Địa chỉ: https://www.typescriptlang.org/docs/handbook/2/basic-types.html. \[Truy cập: 13/11/2026\].

6.  OpenJS Foundation, “Don't Block the Event Loop (or the Worker Pool),” \[Trực tuyến\]. Địa chỉ: https://nodejs.org/learn/asynchronous-work/dont-block-the-event-loop. \[Truy cập: 13/11/2026\].

7.  Express.js, “Using middleware,” \[Trực tuyến\]. Địa chỉ: https://expressjs.com/en/guide/using-middleware/. \[Truy cập: 13/11/2026\].

8.  Oracle, “MySQL 8.4 Reference Manual – InnoDB Transaction Model,” \[Trực tuyến\]. Địa chỉ: https://dev.mysql.com/doc/refman/8.4/en/innodb-transaction-model.html. \[Truy cập: 13/11/2026\].

9.  Prisma, “Database drivers (Prisma ORM v7),” \[Trực tuyến\]. Địa chỉ: https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/database-drivers. \[Truy cập: 13/11/2026\].
