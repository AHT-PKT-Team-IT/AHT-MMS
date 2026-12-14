# Maintenance Management System (MMS)

Ứng dụng web quản lý vòng đời bảo trì thiết bị — **Next.js 14 (App Router) + TypeScript + Prisma + Managed PostgreSQL**, triển khai Full Cloud trên **Vercel** (theo Project Plan v2.0, 14/12/2026).

## Đã có trong mã nguồn

| Module | Trang | API |
|---|---|---|
| Đăng nhập (Auth.js Credentials, JWT, bcrypt) | `/login` | `/api/auth/*` |
| Dashboard: KPI, WO theo trạng thái, bảo trì theo tháng, việc đến hạn, sự cố ưu tiên cao, lọc vị trí/loại | `/` | — |
| Thiết bị: CRUD, tìm/lọc/sắp xếp/phân trang, chi tiết 6 tab, soft delete (Retired) | `/equipment` | `/api/equipment` |
| Kế hoạch bảo trì: chu kỳ ngày/tuần/tháng/quý/năm/tùy chỉnh, tạm dừng/kích hoạt, lịch tháng | `/maintenance/plans`, `/maintenance/calendar` | `/api/maintenance-plans` |
| Work Order: state machine, phân công, nhật ký, checklist, kết quả, chi phí, Manager xác nhận | `/maintenance/work-orders` | `/api/work-orders` |
| Lịch sử bảo trì | `/maintenance/history` | — |
| Sự cố: báo cáo, phân loại, tạo/liên kết WO, Resolved → Closed | `/incidents` | `/api/incidents` |
| Tệp đính kèm (Vercel Blob, whitelist MIME + kiểm tra magic bytes + giới hạn MB) | các trang chi tiết | `/api/attachments` |
| Thông báo trong ứng dụng, đánh dấu đã đọc | chuông trên topbar | `/api/notifications` |
| Kỹ thuật viên & khối lượng công việc | `/technicians` | — |
| Báo cáo + xuất Excel | `/reports` | `/api/reports?kind=&format=xlsx` |
| Quản trị: người dùng, danh mục/vị trí, ngưỡng cảnh báo, lịch sử cron, Audit Logs | `/admin/*` | `/api/admin/*` |
| Tác vụ nền nhắc lịch (Vercel Cron 01:00 UTC = 08:00 GMT+7) | — | `/api/cron/reminders` |

## Cấu trúc

```
src/
  app/(auth)/login          Trang đăng nhập
  app/(dashboard)/...       Giao diện quản trị (Server Components)
  app/api/...               Route Handlers: auth → Zod → RBAC → Service → JSON
  components/               UI dùng chung (Badge, Card, Kpi, Tabs, AppShell…)
  features/                 Form & thao tác client theo nghiệp vụ
  services/                 Business logic: equipment, plan, workorder, incident, reminder, report…
  lib/                      prisma singleton, auth, rbac, dates (timezone), storage, api helpers
  validations/              Zod schemas
prisma/schema.prisma        15 bảng (13 theo mục 7 + system_settings, cron_runs)
prisma/seed.ts              Roles, Admin, danh mục, vị trí, ngưỡng cảnh báo
vercel.json                 Cron job
```

## Chạy local

Yêu cầu: Node.js 20+, một PostgreSQL (Neon/Supabase free tier hoặc Docker).

```bash
cp .env.example .env          # điền DATABASE_URL, DIRECT_URL, NEXTAUTH_SECRET, CRON_SECRET
npm install
npx prisma migrate dev --name init     # tạo bảng lần đầu
SEED_ADMIN_PASSWORD='MatKhauManh2026!' npm run db:seed
npm run dev                            # http://localhost:3000
```

Thử tác vụ nhắc lịch thủ công:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/reminders
```

## Triển khai Vercel

1. Tạo database Managed PostgreSQL; lấy chuỗi **Pooled** (`DATABASE_URL`) và **Direct** (`DIRECT_URL`), bật `sslmode=require`.
2. Tạo Vercel Blob store → `BLOB_READ_WRITE_TOKEN`.
3. Import repo GitHub vào Vercel; khai báo biến môi trường riêng cho Preview và Production: `DATABASE_URL`, `DIRECT_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `CRON_SECRET`, `BLOB_READ_WRITE_TOKEN`, `APP_TIMEZONE`, `MAX_UPLOAD_MB`.
4. Chạy `npx prisma migrate deploy` (từ CI hoặc máy quản trị) rồi seed tài khoản admin.
5. Build command đã khai báo trong `vercel.json`: `npx prisma generate && next build`. Cron được Vercel đọc từ `vercel.json`.
6. Gắn custom domain; nếu cần giới hạn truy cập: Vercel Deployment Protection / Firewall IP allowlist / SSO.

## Quy tắc nghiệp vụ đã cài đặt

- **Phân quyền** (`src/lib/rbac.ts`): kiểm tra ở middleware và lặp lại trong từng Route Handler/Service. Technician chỉ xem/cập nhật WO được giao; Reporter chỉ xem sự cố của mình; Administrator không mặc định duyệt nghiệp vụ.
- **Work Order**: Pending → Assigned → InProgress → Completed; OnHold từ Assigned/InProgress; Cancelled bắt buộc lý do; Completed bắt buộc kết quả. Lịch kế tiếp **chỉ** cập nhật khi Manager **xác nhận** (trong `prisma.$transaction`).
- **Ngày kế tiếp**: mỗi kế hoạch chọn `FromCompletion` (mặc định) hoặc `Fixed`.
- **Cảnh báo idempotent**: `notifications.dedupe_key` UNIQUE theo kế hoạch/kỳ/ngưỡng/người nhận + `createMany({ skipDuplicates })`. "Gần đến hạn" bỏ qua nếu kỳ đó đã có WO. Kế hoạch Paused/Retired không sinh cảnh báo. Ngày tính theo `APP_TIMEZONE`.
- **Một kỳ – một WO**: ràng buộc UNIQUE `(plan_id, plan_cycle_date)`.
- **Soft delete**: thiết bị chuyển Retired (chặn nếu còn WO mở), kế hoạch của thiết bị chuyển Retired theo.
- **Audit**: tạo/sửa/ngừng thiết bị, đổi lịch, mọi chuyển trạng thái WO/Incident, tài khoản, cấu hình.
- **Bảo mật**: bcrypt cost 12, so sánh với hash giả khi user không tồn tại, kiểm tra Origin cho mutation, header bảo mật, không trả `passwordHash`, cron dùng `timingSafeEqual`.

## Điểm khác so với tài liệu kế hoạch

- Trạng thái/ưu tiên dùng **PostgreSQL enum** của Prisma thay cho `VARCHAR + CHECK` (cùng tập giá trị, an toàn kiểu hơn).
- Thêm bảng `system_settings` (ngưỡng cảnh báo) và `cron_runs` (giám sát tác vụ nền, cảnh báo trên Dashboard nếu >36 giờ không chạy thành công).
- Thêm cột: `schedule_mode`, `status` (Plan), `plan_cycle_date`, `verified_at/by`, `cancel_reason`, `hold_reason`, chi phí `NUMERIC(15,2)`, `dedupe_key`.
- Xuất PDF chưa cài thư viện riêng — tạm dùng In → Lưu PDF của trình duyệt.

## Việc còn lại (theo mục 14.3 – cần chốt nghiệp vụ)

- [ ] Rate limiting cho `/api/auth` (Upstash Redis hoặc Vercel WAF).
- [ ] Đổi mật khẩu / đặt lại mật khẩu; SSO (Entra ID / Google) nếu được duyệt.
- [ ] Quy trình escalation cho Incident Critical (hiện: thông báo tới mọi Manager).
- [ ] Email/SMTP sau khi được phê duyệt.
- [ ] Xuất PDF bằng `@react-pdf/renderer`; import thiết bị từ Excel.
- [ ] Bổ sung test tự động (Vitest cho services, Playwright cho TC-01…TC-15).
- [ ] Thời gian lưu lịch sử và chính sách backup/restore PITR.
