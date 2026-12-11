/**
 * เหรียญ Waddle + คูปอง (migration 20261210002600 · frontend2) — อ่าน/เขียนผ่าน RPC ทั้งหมด
 * เช็กอินรายวัน · ดูโฆษณา (DEMO) · ภารกิจรายวัน → แลกคูปองส่วนลด/ส่งฟรี → ใช้ตอนจ่าย (payTask couponId)
 */
import type { DataSource } from "@/lib/data/source";
import type { Coupon, RewardsView } from "@/lib/data/types";
import { rpc } from "@/lib/data/supabase/rpc";

export const rewardsPart: Pick<
  DataSource,
  | "getRewards"
  | "checkIn"
  | "watchAd"
  | "claimQuest"
  | "redeemCoupon"
  | "listMyCoupons"
> = {
  // อ่านอย่างเดียว → silent: ถ้าแจ้ง "ข้อมูลเปลี่ยน" ทุก useQuery จะโหลดใหม่แล้วเรียก get_rewards ซ้ำวนไม่หยุด (D-124)
  async getRewards() {
    return rpc<RewardsView>("get_rewards", {}, { silent: true });
  },
  async checkIn() {
    return rpc<number>("check_in");
  },
  async watchAd() {
    return rpc<number>("watch_ad");
  },
  async claimQuest(id) {
    return rpc<number>("claim_quest", { p_quest: id });
  },
  async redeemCoupon(offerId) {
    await rpc<Coupon>("redeem_coupon", { p_offer: offerId });
  },
  async listMyCoupons() {
    return (await rpc<Coupon[]>("list_my_coupons", {}, { silent: true })) ?? [];
  },
};
