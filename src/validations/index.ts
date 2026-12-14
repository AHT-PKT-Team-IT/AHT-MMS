import { z } from "zod";

const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày phải theo định dạng YYYY-MM-DD");
const optStr = (max: number) =>
  z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null));

export const priorityEnum = z.enum(["Low", "Medium", "High", "Critical"]);

// ---------- Equipment ----------
export const equipmentCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Mã thiết bị tối thiểu 2 ký tự")
    .max(50)
    .regex(/^[A-Za-z0-9._-]+$/, "Mã chỉ gồm chữ, số, dấu . _ -")
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().min(1, "Bắt buộc nhập tên thiết bị").max(150),
  categoryId: z.coerce.number().int().positive("Chọn loại thiết bị"),
  locationId: z.coerce.number().int().positive("Chọn vị trí"),
  manufacturer: optStr(100),
  model: optStr(100),
  serialNumber: optStr(100),
  ipAddress: z
    .string()
    .trim()
    .max(45)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null))
    .refine((v) => !v || /^[0-9a-fA-F:.]+$/.test(v), "Địa chỉ IP không hợp lệ"),
  macAddress: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v ? v.toUpperCase() : null))
    .refine((v) => !v || /^([0-9A-F]{2}[:-]){5}[0-9A-F]{2}$/.test(v), "Địa chỉ MAC không hợp lệ"),
  purchaseDate: dateStr.optional().nullable().or(z.literal("")).transform((v) => v || null),
  warrantyExpiry: dateStr.optional().nullable().or(z.literal("")).transform((v) => v || null),
  status: z.enum(["Operational", "UnderMaintenance", "OutOfService"]).default("Operational"),
  notes: optStr(2000),
});
export const equipmentUpdateSchema = equipmentCreateSchema.partial().omit({ code: true });
export type EquipmentInput = z.infer<typeof equipmentCreateSchema>;

export const listQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.string().optional(),
  categoryId: z.coerce.number().int().optional(),
  locationId: z.coerce.number().int().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(20),
  sort: z.string().optional(),
});

// ---------- Maintenance Plan ----------
export const planCreateSchema = z.object({
  equipmentId: z.coerce.number().int().positive("Chọn thiết bị"),
  name: z.string().trim().min(1, "Bắt buộc nhập tên kế hoạch").max(150),
  description: optStr(2000),
  frequencyType: z.enum(["Day", "Week", "Month", "Quarter", "Year", "Custom"]),
  frequencyValue: z.coerce.number().int().min(1, "Chu kỳ phải lớn hơn 0").max(3650),
  scheduleMode: z.enum(["FromCompletion", "Fixed"]).default("FromCompletion"),
  startDate: dateStr,
  nextDueDate: dateStr.optional(),
  ownerId: z.coerce.number().int().positive().optional().nullable(),
  checklist: z.array(z.string().trim().min(1).max(200)).max(50).optional(),
});
export const planUpdateSchema = planCreateSchema.partial().omit({ equipmentId: true });
export const planStatusSchema = z.object({ status: z.enum(["Active", "Paused", "Retired"]) });

// ---------- Work Order ----------
export const workOrderCreateSchema = z.object({
  equipmentId: z.coerce.number().int().positive("Chọn thiết bị"),
  planId: z.coerce.number().int().positive().optional().nullable(),
  incidentId: z.coerce.number().int().positive().optional().nullable(),
  title: z.string().trim().min(1, "Bắt buộc nhập tiêu đề").max(150),
  description: optStr(4000),
  type: z.enum(["Preventive", "Corrective", "Inspection", "Other"]),
  priority: priorityEnum.default("Medium"),
  technicianId: z.coerce.number().int().positive().optional().nullable(),
  scheduledDate: dateStr.optional().nullable(),
  dueDate: dateStr.optional().nullable(),
});

export const workOrderTransitionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("assign"), technicianId: z.coerce.number().int().positive(), dueDate: dateStr.optional() }),
  z.object({ action: z.literal("start") }),
  z.object({ action: z.literal("hold"), reason: z.string().trim().min(3, "Nhập lý do tạm dừng").max(1000) }),
  z.object({ action: z.literal("resume") }),
  z.object({
    action: z.literal("complete"),
    result: z.string().trim().min(3, "Bắt buộc nhập kết quả khi hoàn thành").max(4000),
    cause: optStr(2000),
    correctiveAction: optStr(2000),
    materialsUsed: optStr(2000),
    checklist: z.array(z.object({ item: z.string(), done: z.boolean() })).optional(),
    laborCost: z.coerce.number().min(0).optional().nullable(),
    materialCost: z.coerce.number().min(0).optional().nullable(),
  }),
  z.object({ action: z.literal("verify") }),
  z.object({ action: z.literal("cancel"), reason: z.string().trim().min(3, "Hủy phiếu cần nhập lý do").max(1000) }),
]);
export type WorkOrderTransition = z.infer<typeof workOrderTransitionSchema>;

export const workLogSchema = z.object({
  action: z.string().trim().min(1, "Nhập nội dung công việc").max(4000),
  result: optStr(4000),
  startedAt: z.string().datetime().optional().nullable(),
  endedAt: z.string().datetime().optional().nullable(),
});

// ---------- Incident ----------
export const incidentCreateSchema = z.object({
  equipmentId: z.coerce.number().int().positive("Chọn thiết bị"),
  title: z.string().trim().min(1, "Bắt buộc nhập tiêu đề").max(150),
  description: z.string().trim().min(5, "Mô tả tối thiểu 5 ký tự").max(4000),
  priority: priorityEnum.default("Medium"),
  occurredAt: z.string().datetime().optional(),
});

export const incidentUpdateSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("triage"), priority: priorityEnum }),
  z.object({ action: z.literal("createWorkOrder"), technicianId: z.coerce.number().int().positive().optional(), dueDate: dateStr.optional() }),
  z.object({ action: z.literal("linkWorkOrder"), workOrderId: z.coerce.number().int().positive() }),
  z.object({ action: z.literal("resolve"), resolution: z.string().trim().min(3, "Nhập kết quả xử lý").max(4000) }),
  z.object({ action: z.literal("close") }),
]);

// ---------- Admin ----------
const passwordSchema = z
  .string()
  .min(12, "Mật khẩu tối thiểu 12 ký tự")
  .max(200)
  .regex(/[A-Z]/, "Cần ít nhất 1 chữ hoa")
  .regex(/[a-z]/, "Cần ít nhất 1 chữ thường")
  .regex(/[0-9]/, "Cần ít nhất 1 chữ số");

export const userUpdateSchema = z.object({
  fullName: z.string().trim().min(1).max(150),
  email: z.string().trim().email().optional().nullable().or(z.literal("")).transform((v) => v || null),
});

export const userCreateSchema = userUpdateSchema.extend({
  username: z.string().trim().min(3).max(50).regex(/^[a-zA-Z0-9._-]+$/),
  role: z.enum(["Administrator", "Manager", "Technician", "Reporter"]),
  password: passwordSchema,
  employeeCode: optStr(50),
  department: optStr(100),
});

export const passwordResetSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string().max(200).optional() })
  .refine((v) => v.password === v.confirmPassword, { message: "Mật khẩu xác nhận không khớp", path: ["confirmPassword"] });

export const catalogSchema = z.object({
  name: z.string().trim().min(1).max(150),
  description: optStr(500),
});

export const thresholdsSchema = z.object({
  upcoming: z.coerce.number().int().min(1).max(60),
  approaching: z.coerce.number().int().min(0).max(30),
});
