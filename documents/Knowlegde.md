1. Local chạy được thì chưa chắc gì lên môi trường sẽ chạy được, 
 Vì local và production dùng hai runtime khác nhau:
- Local backend chạy bằng Next.js/Node, parser request.formData() thường xử lý dễ hơn dù header chưa hoàn toàn chuẩn.
- Production chạy trên Cloudflare Workers, parser Web API nghiêm ngặt hơn.


2. Git Action CI/CD dùng file yml để chỉnh theo nhu cầu

3. Supabase cho host online free và có cơ thế xác thực user tiện lợi

4. Hiểu sâu hơn về các Client- Sever hoạt động

5. Có thêm góc nhìn của 1 người muốn build product, thì thực sự việc thay đổi và phát triển muốn thay đổi liên tục

6. Khi triển khai, em chọn Next.js App Router để xây API vì dự án có quy mô vừa, luồng nghiệp vụ tập trung và cần triển khai lên Cloudflare Workers. Next.js giúp em xây nhanh API, xác thực, validation và tích hợp Supabase/Google trong cùng hệ sinh thái JavaScript.  

Tuy nhiên, nhìn theo yêu cầu học phần thì NestJS là phần em chưa áp dụng. Đây là điểm em cần bổ sung ở dự án sau, nhất là khi hệ thống lớn hơn và cần cấu trúc module/service/DTO rõ ràng hơn.

7. Xây dựng automation browser bằng Playwright và TypeScript theo Page Object Model giúp tách thao tác trang khỏi kịch bản nghiệp vụ, tái sử dụng fixtures và dữ liệu test. Luồng E2E nên dùng một bản ghi xuyên suốt tạo, sửa, xóa để tránh tạo dữ liệu thừa.

8. Đặt browser tests thành project riêng `tests/` giúp frontend/backend không phải mang dependency kiểm thử. Đưa E2E vào sau bước deploy thành công giúp kiểm tra dịch vụ thực tế; vì test có thao tác xóa dữ liệu nên cần tài khoản và kho dữ liệu riêng, không bật retry tự động.
