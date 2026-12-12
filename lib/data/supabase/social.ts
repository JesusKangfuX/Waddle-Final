/**
 * ส่วนหน้าร้าน (โปรไฟล์แบบตะกร้า TikTok) ผู้ติดตาม รีวิวโปรไฟล์ กิจกรรม และของหาย ของ DataSource (โหมด supabase) — fork D2
 *
 * socialPart มี: getStorefront, updateStorefront, setFollow, setMyAvatar, listMyFollowers, listFollowing,
 *   listProfileReviews, submitProfileReview, demoSellerPostNew,
 *   listActivities, getActivity, createActivity, joinActivity, leaveActivity,
 *   listLostFound, getLostFound, createLostFound, resolveLostFound
 * (getUser / listUsers / listReviewsFor อยู่ใน session.ts ของ D1)
 *
 * อ่านตรงจากตาราง (อ่านได้ทุกคน) · เขียนผ่าน rpc() (migration 660) · รูปอัปโหลดขึ้น bucket avatars/banners ก่อน
 */
import type { DataSource } from "@/lib/data/source";
import type { Activity, LostFoundPost, ProfileReview, StorefrontView, UserSummary } from "@/lib/data/types";
import { createClient } from "@/lib/supabase/client";
import { rpc } from "@/lib/data/supabase/rpc";
import { mapUser, type Row } from "@/lib/data/supabase/mappers";
import { currentUserId, myBlockedIds, requireUserId } from "@/lib/data/supabase/session";
import { publicImage, publicUrl, uploadDataUrl } from "@/lib/data/supabase/uploads";
import { buildMarketItems } from "@/lib/data/supabase/market-items";
import { loadActivities, loadMarketSource } from "@/lib/data/supabase/market";
import { defaultStorefront, mapLostFound, mapStorefront, sortLostFound, toIso, type LostFoundRow, type StorefrontRow } from "@/lib/data/supabase/market-mappers";

const sb = () => createClient();

/** path ใน bucket banners → URL (URL/data URL ส่งต่อตามเดิม) */
function bannerUrl(v: string): string {
  return /^(https?:|data:)/.test(v) ? v : publicUrl("banners", v);
}

async function usersByIds(ids: string[]): Promise<UserSummary[]> {
  if (!ids.length) return [];
  const { data } = await sb().from("user_summary_view").select("*").in("id", ids);
  const byId = new Map(((data ?? []) as Row[]).map((r) => [String(r.id), mapUser(r)]));
  return ids.map((id) => byId.get(id)).filter((u): u is UserSummary => Boolean(u));
}

/**
 * คนที่เคยทำงาน/ซื้อขายกับ userId จริง (พอร์ต workedTogether ของ mock)
 * ใช้: รีวิวหลังจบงาน (อ่านได้ทุกคน) + งาน/ห้องแชทตลาดที่ฉันเห็นได้ตาม RLS
 * TODO(backend): ให้แม่นสำหรับคนดูที่ไม่เกี่ยวข้อง ควรมีฟังก์ชัน security definer worked_together(a, b) ฝั่งฐานข้อมูล
 */
async function workedWith(userId: string): Promise<Set<string>> {
  const [reviews, tasks, threads] = await Promise.all([
    sb().from("reviews").select("from_id, to_id").or(`from_id.eq.${userId},to_id.eq.${userId}`),
    sb().from("tasks").select("requester_id, ant_id").or(`requester_id.eq.${userId},ant_id.eq.${userId}`),
    sb().from("thread_view").select("participant_ids").not("listing_id", "is", null),
  ]);
  const out = new Set<string>();
  for (const r of (reviews.data ?? []) as { from_id: string; to_id: string }[]) out.add(r.from_id === userId ? r.to_id : r.from_id);
  for (const t of (tasks.data ?? []) as { requester_id: string; ant_id: string | null }[]) {
    if (!t.ant_id) continue;
    out.add(t.requester_id === userId ? t.ant_id : t.requester_id);
  }
  for (const th of (threads.data ?? []) as { participant_ids: string[] | null }[]) {
    const ids = th.participant_ids ?? [];
    if (ids.includes(userId)) ids.forEach((id) => id !== userId && out.add(id));
  }
  return out;
}

async function fetchLostFound(id: string): Promise<LostFoundPost | null> {
  const { data } = await sb().from("lost_found").select("*").eq("id", id).maybeSingle();
  return data ? mapLostFound(data as LostFoundRow) : null;
}

export const socialPart: Pick<
  DataSource,
  | "getStorefront"
  | "updateStorefront"
  | "setFollow"
  | "setMyAvatar"
  | "listMyFollowers"
  | "listFollowing"
  | "listProfileReviews"
  | "submitProfileReview"
  | "demoSellerPostNew"
  | "listActivities"
  | "getActivity"
  | "createActivity"
  | "joinActivity"
  | "leaveActivity"
  | "cancelActivity"
  | "updateActivity"
  | "updateLostFound"
  | "deleteLostFound"
  | "listLostFound"
  | "getLostFound"
  | "createLostFound"
  | "resolveLostFound"
> = {
  /* ---------------- หน้าร้าน ---------------- */
  async getStorefront(userId): Promise<StorefrontView | null> {
    const uid = await currentUserId();
    const [profileRes, sfRes, followsRes, prRes, shopRes, src, followingRes] = await Promise.all([
      sb().from("profiles").select("id, tone, rating, review_count").eq("id", userId).maybeSingle(),
      sb().from("storefronts").select("*").eq("user_id", userId).maybeSingle(),
      sb().from("follows").select("follower_id, at").eq("followee_id", userId).order("at", { ascending: true }),
      sb().from("profile_reviews").select("rating").eq("to_id", userId),
      sb().from("stores").select("id, name").eq("owner_id", userId).maybeSingle(),
      loadMarketSource(userId),
      sb().from("follows").select("followee_id", { count: "exact", head: true }).eq("follower_id", userId),
    ]);
    const profile = profileRes.data as { tone: UserSummary["tone"]; rating: number | string; review_count: number } | null;
    if (!profile) return null;
    const followerIds = ((followsRes.data ?? []) as { follower_id: string }[]).map((f) => f.follower_id);
    const sf = sfRes.data ? mapStorefront(sfRes.data as StorefrontRow, followerIds, bannerUrl) : defaultStorefront(userId, profile.tone, followerIds);
    const items = buildMarketItems(src, { sellerId: userId });
    const prRatings = ((prRes.data ?? []) as { rating: number }[]).map((r) => r.rating);
    const base = profile.review_count;
    const reviewCount = base + prRatings.length;
    const rating = reviewCount ? (Number(profile.rating) * base + prRatings.reduce((s, r) => s + r, 0)) / reviewCount : 0;
    const shop = shopRes.data as { id: string; name: string } | null;
    const view: StorefrontView = {
      ...sf,
      pinnedIds: sf.pinnedIds.filter((id) => items.some((i) => i.id === id)),
      followers: sf.baseFollowers + followerIds.length,
      followingCount: followingRes.count ?? 0,
      following: Boolean(uid && followerIds.includes(uid)),
      isMe: uid === userId,
      itemsCount: items.length,
      soldTotal: items.reduce((s, i) => s + i.soldCount, 0),
      rating: Math.round(rating * 10) / 10,
      reviewCount,
    };
    if (shop) {
      view.shopId = shop.id;
      view.shopName = shop.name;
    }
    return view;
  },

  async updateStorefront(input) {
    const uid = await requireUserId();
    const args: Record<string, unknown> = {
      p_theme: input.theme,
      p_headline: input.headline,
      p_pinned_ids: input.pinnedIds,
      p_bio: input.bio,
    };
    // แบนเนอร์: ไม่ส่ง = คงเดิม (ค่าเริ่มต้นของฟังก์ชัน) · null = ลบ · data URL = อัปโหลดขึ้น banners/<uid>/ ก่อน
    if (input.bannerImage === null) args.p_banner_image = null;
    else if (input.bannerImage !== undefined) {
      if (input.bannerImage.startsWith("data:")) {
        if (!input.bannerImage.startsWith("data:image/")) throw new Error("ไฟล์แบนเนอร์ต้องเป็นรูปภาพ");
        args.p_banner_image = publicUrl("banners", await uploadDataUrl("banners", `${uid}/`, input.bannerImage));
      } else args.p_banner_image = input.bannerImage;
    }
    // หมวดย่อย: ไม่ส่ง = คงเดิม (เหมือน mock)
    if (input.sections !== undefined) args.p_sections = input.sections;
    await rpc("update_storefront", args);
  },

  async setFollow(userId, follow) {
    await rpc("set_follow", { p_user: userId, p_follow: follow });
  },

  async setMyAvatar(avatar) {
    let value = avatar;
    if (avatar && avatar.startsWith("data:")) {
      if (!avatar.startsWith("data:image/")) throw new Error("รูปโปรไฟล์ไม่ถูกต้อง");
      const uid = await requireUserId();
      value = publicUrl("avatars", await uploadDataUrl("avatars", `${uid}/`, avatar));
    }
    await rpc("set_my_avatar", { p_avatar: value });
  },

  async listMyFollowers() {
    const uid = await currentUserId();
    if (!uid) return [];
    const { data } = await sb().from("follows").select("follower_id").eq("followee_id", uid).order("at", { ascending: true });
    return usersByIds(((data ?? []) as { follower_id: string }[]).map((f) => f.follower_id));
  },

  async listFollowing() {
    const uid = await currentUserId();
    if (!uid) return [];
    const [res, blocked] = await Promise.all([sb().from("follows").select("followee_id").eq("follower_id", uid).order("at", { ascending: true }), myBlockedIds(uid)]);
    const ids = ((res.data ?? []) as { followee_id: string }[]).map((f) => f.followee_id).filter((id) => !blocked.has(id));
    return usersByIds(ids);
  },

  async listProfileReviews(userId): Promise<ProfileReview[]> {
    const uid = await currentUserId();
    const [prRes, rvRes, blocked, worked] = await Promise.all([
      sb().from("profile_reviews").select("*").eq("to_id", userId),
      sb().from("reviews").select("id, to_id, from_id, rating, comment, at").eq("to_id", userId),
      myBlockedIds(uid),
      workedWith(userId),
    ]);
    type PR = { id: string; to_id: string; from_id: string; rating: number; comment: string; tags: string[] | null; at: string };
    type RV = { id: string; to_id: string; from_id: string; rating: number; comment: string; at: string };
    const fromProfile: ProfileReview[] = ((prRes.data ?? []) as PR[]).map((r) => ({
      id: r.id,
      toId: r.to_id,
      fromId: r.from_id,
      rating: r.rating,
      comment: r.comment,
      tags: r.tags ?? [],
      at: toIso(r.at),
      source: "profile",
      verified: worked.has(r.from_id),
    }));
    const fromTasks: ProfileReview[] = ((rvRes.data ?? []) as RV[]).map((r) => ({
      id: r.id,
      toId: r.to_id,
      fromId: r.from_id,
      rating: r.rating,
      comment: r.comment,
      tags: [],
      at: toIso(r.at),
      source: "task",
      verified: true,
    }));
    return [...fromProfile, ...fromTasks].filter((r) => !blocked.has(r.fromId)).sort((a, b) => b.at.localeCompare(a.at));
  },

  async submitProfileReview(userId, input) {
    await rpc("submit_profile_review", {
      p_user: userId,
      p_rating: Math.round(input.rating),
      p_comment: input.comment,
      p_tags: input.tags,
    });
  },

  async demoSellerPostNew(userId) {
    return rpc<string>("demo_seller_post_new", { p_user: userId });
  },

  /* ---------------- กิจกรรม ---------------- */
  async listActivities(category = "all"): Promise<Activity[]> {
    const uid = await currentUserId();
    const [list, blocked] = await Promise.all([loadActivities(category === "all" ? undefined : { category }), myBlockedIds(uid)]);
    return list.filter((a) => !blocked.has(a.hostId)).sort((a, b) => a.startAt.localeCompare(b.startAt));
  },
  async getActivity(id) {
    return (await loadActivities({ id }))[0] ?? null;
  },
  async createActivity(input) {
    const uid = await requireUserId();
    const id = await rpc<string>("create_activity", {
      p_title: input.title,
      p_category: input.category,
      p_start_at: input.startAt,
      p_place: input.place,
      p_capacity: input.capacity,
      p_description: input.description,
      // frontend2: โปสเตอร์ ปิดรับสมัคร ขนาดทีม รางวัล จำนวนวัน ลิงก์ ระดับ วิชา ของที่ต้องเตรียม
      p_extra: {
        poster: (await publicImage(uid, input.poster)) ?? null,
        deadline: input.deadline ?? null,
        teamSize: input.teamSize ?? null,
        prize: input.prize ?? null,
        days: input.days ?? null,
        link: input.link ?? null,
        level: input.level ?? null,
        subject: input.subject ?? null,
        bring: input.bring ?? null,
      },
    });
    const a = (await loadActivities({ id }))[0];
    if (!a) throw new Error("สร้างกิจกรรมแล้ว แต่โหลดไม่สำเร็จ ลองรีเฟรช");
    return a;
  },
  async joinActivity(id) {
    // เข้าร่วมแล้วได้ห้องแชทกลุ่มของกิจกรรม (migration v2) → คืน id ห้อง
    return (await rpc<string | null>("join_activity", { p_activity: id })) ?? "";
  },
  async leaveActivity(id) {
    await rpc("leave_activity", { p_activity: id });
  },
  async cancelActivity(id) {
    await rpc("cancel_activity", { p_activity: id });
  },
  async updateActivity(id, input) {
    const uid = await requireUserId();
    await rpc("update_activity", {
      p_activity: id,
      p_title: input.title,
      p_start_at: input.startAt,
      p_place: input.place,
      p_capacity: input.capacity,
      p_description: input.description,
      p_extra: {
        poster: (await publicImage(uid, input.poster)) ?? null,
        deadline: input.deadline ?? null,
        teamSize: input.teamSize ?? null,
        prize: input.prize ?? null,
        days: input.days ?? null,
        link: input.link ?? null,
        level: input.level ?? null,
        subject: input.subject ?? null,
        bring: input.bring ?? null,
      },
    });
  },

  /* ---------------- ของหาย ---------------- */
  async listLostFound(type): Promise<LostFoundPost[]> {
    const uid = await currentUserId();
    let q = sb().from("lost_found").select("*");
    if (type) q = q.eq("type", type);
    const [res, blocked] = await Promise.all([q, myBlockedIds(uid)]);
    if (res.error) throw new Error("โหลดของหายไม่สำเร็จ ลองอีกครั้ง");
    return sortLostFound(((res.data ?? []) as LostFoundRow[]).map(mapLostFound).filter((p) => !blocked.has(p.posterId)));
  },
  getLostFound: (id) => fetchLostFound(id),
  async createLostFound(input) {
    const id = await rpc<string>("create_lost_found", {
      p_type: input.type,
      p_title: input.title,
      p_description: input.description,
      p_place: input.place,
      p_valuable: input.valuable,
      p_category: input.category,
    });
    const p = await fetchLostFound(id);
    if (!p) throw new Error("โพสต์แล้ว แต่โหลดไม่สำเร็จ ลองรีเฟรช");
    return p;
  },
  async resolveLostFound(id) {
    await rpc("resolve_lost_found", { p_id: id });
  },
  async deleteLostFound(id) {
    await rpc("delete_lost_found", { p_id: id });
  },
  async updateLostFound(id, input) {
    await rpc("update_lost_found", {
      p_id: id,
      p_title: input.title,
      p_description: input.description,
      p_place: input.place,
      p_valuable: input.valuable,
      p_category: input.category,
    });
  },
};
