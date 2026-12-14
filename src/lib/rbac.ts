import type { RoleName } from "@prisma/client";

/**
 * Ma trận quyền (mục 2). Nguyên tắc least privilege.
 * Kiểm tra quyền luôn thực hiện ở server; ẩn nút trên UI chỉ là tiện ích.
 */
export const PERMISSIONS = {
  "dashboard:view": ["Administrator", "Manager", "Technician"],
  "equipment:view": ["Administrator", "Manager", "Technician", "Reporter"],
  "equipment:manage": ["Administrator", "Manager"],
  "catalog:manage": ["Administrator"],
  "plan:view": ["Administrator", "Manager", "Technician"],
  "plan:manage": ["Manager"],
  "workorder:view": ["Administrator", "Manager", "Technician"],
  "workorder:create": ["Manager"],
  "workorder:assign": ["Manager"],
  /** Technician chỉ cập nhật phiếu được giao – kiểm tra thêm trong service */
  "workorder:execute": ["Manager", "Technician"],
  /** Xác nhận hoàn thành: Manager (Administrator không mặc định duyệt nghiệp vụ) */
  "workorder:verify": ["Manager"],
  "workorder:cancel": ["Manager"],
  "incident:create": ["Administrator", "Manager", "Technician", "Reporter"],
  "incident:view_all": ["Administrator", "Manager", "Technician"],
  "incident:manage": ["Manager"],
  "technician:view": ["Administrator", "Manager"],
  "report:view": ["Administrator", "Manager"],
  "report:export": ["Administrator", "Manager"],
  "admin:users": ["Administrator"],
  "admin:settings": ["Administrator"],
  "admin:audit": ["Administrator"],
} as const satisfies Record<string, readonly RoleName[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: RoleName | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  return (PERMISSIONS[permission] as readonly RoleName[]).includes(role);
}

export class AuthError extends Error {
  constructor(public status: 401 | 403, message: string) {
    super(message);
  }
}
