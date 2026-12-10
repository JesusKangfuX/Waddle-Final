/** สถานะออนไลน์ (เดโม) — ค่าคงที่ต่อคน: ออนไลน์อยู่ หรือใช้งานล่าสุดกี่นาทีที่แล้ว */
const ONLINE = new Set(["u-ton", "u-ice", "u-kao", "u-mew", "u-may"]);

export function presenceOf(userId: string | undefined): { online: boolean; label: string } {
  if (!userId) return { online: false, label: "" };
  if (ONLINE.has(userId)) return { online: true, label: "ออนไลน์อยู่" };
  let h = 0;
  for (const c of userId) h = (h * 31 + c.charCodeAt(0)) % 997;
  const mins = 5 + (h % 50) * (h % 3 === 0 ? 4 : 1);
  return { online: false, label: mins >= 60 ? `ใช้งานล่าสุด ${Math.floor(mins / 60)} ชม.ที่แล้ว` : `ใช้งานล่าสุด ${mins} นาทีที่แล้ว` };
}
