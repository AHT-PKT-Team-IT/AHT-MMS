"use client";

import { useRouter } from "next/navigation";
import { api, ConfirmButton } from "@/components/client";

/** Soft delete – không dùng nút Delete nổi bật (mục 8.7) */
export function RetireButton({ url, confirm, label = "Ngừng sử dụng" }: { url: string; confirm: string; label?: string }) {
  const router = useRouter();
  return (
    <ConfirmButton
      label={label}
      confirm={confirm}
      className="btn-secondary"
      onConfirm={async () => {
        const res = await api(url, "DELETE");
        if (res.error) alert(res.error);
        router.refresh();
      }}
    />
  );
}
