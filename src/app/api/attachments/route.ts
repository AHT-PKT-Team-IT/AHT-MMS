import { z } from "zod";
import { AppError, handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { uploadFile } from "@/lib/storage";
import { getIncident } from "@/services/incident.service";
import { getWorkOrder } from "@/services/workorder.service";
import { can } from "@/lib/rbac";

export const dynamic = "force-dynamic";

const metaSchema = z.object({
  entityType: z.enum(["Equipment", "WorkOrder", "Incident"]),
  entityId: z.coerce.number().int().positive(),
});

/** Upload multipart/form-data: file, entityType, entityId */
export const POST = handle(async (req) => {
  const user = await requireUser();
  const form = await req.formData();
  const meta = metaSchema.parse({ entityType: form.get("entityType"), entityId: form.get("entityId") });
  const file = form.get("file");
  if (!(file instanceof File)) throw new AppError(422, "Chưa chọn tệp.");

  // Kiểm tra quyền trên đối tượng đính kèm
  if (meta.entityType === "Equipment" && !can(user.role, "equipment:manage")) throw new AppError(403, "Không có quyền.");
  if (meta.entityType === "WorkOrder" && !(await getWorkOrder(meta.entityId, user))) throw new AppError(404, "Không tìm thấy Work Order.");
  if (meta.entityType === "Incident" && !(await getIncident(meta.entityId, user))) throw new AppError(404, "Không tìm thấy sự cố.");

  const stored = await uploadFile(file, meta.entityType.toLowerCase());
  const att = await prisma.attachment.create({
    data: {
      entityType: meta.entityType,
      entityId: meta.entityId,
      originalFileName: file.name.slice(0, 255),
      uploadedById: user.id,
      ...stored,
    },
  });
  return ok(att, 201);
});
