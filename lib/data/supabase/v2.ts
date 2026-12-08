/**
 * ส่วนที่ frontend เพิ่ม (Modhiw-main 7 ธ.ค.) บนฐานจริง — งานในมอ ร้าน ตลาด บัญชี
 * (ฟรีแลนซ์และการเงินยังอยู่ใน bridge.ts)
 */
import type { DataSource } from "@/lib/data/source";

type V2Keys =
  | "addPickupPoint" | "deletePickupPoint" | "updateTask" | "deleteTask"
  | "bidJob" | "withdrawBid" | "acceptBid" | "declineBid" | "demoTaskBid" | "demoAcceptMyBid" | "demoAutoRelease"
  | "addShopStaff" | "removeShopStaff" | "seedShopDemo" | "remindShopCustomer"
  | "getFavoriteStoreIds" | "getFavoriteItemIds" | "listFavoriteMenu" | "toggleFavoriteItem" | "toggleFavoriteStore"
  | "updateRequest" | "requestLoginCode" | "confirmLoginCode" | "setMyName" | "setMyUsername"
  | "updateListing" | "setListingStatus" | "deleteListing" | "getActivityChat";

const todo = (name: string) => async (): Promise<never> => {
  throw new Error(`ยังไม่รองรับบนฐานจริง (${name})`);
};

export const v2Part = {
  addPickupPoint: todo("addPickupPoint"),
  deletePickupPoint: todo("deletePickupPoint"),
  updateTask: todo("updateTask"),
  deleteTask: todo("deleteTask"),
  bidJob: todo("bidJob"),
  withdrawBid: todo("withdrawBid"),
  acceptBid: todo("acceptBid"),
  declineBid: todo("declineBid"),
  demoTaskBid: todo("demoTaskBid"),
  demoAcceptMyBid: todo("demoAcceptMyBid"),
  demoAutoRelease: todo("demoAutoRelease"),
  addShopStaff: todo("addShopStaff"),
  removeShopStaff: todo("removeShopStaff"),
  seedShopDemo: todo("seedShopDemo"),
  remindShopCustomer: todo("remindShopCustomer"),
  getFavoriteStoreIds: todo("getFavoriteStoreIds"),
  getFavoriteItemIds: todo("getFavoriteItemIds"),
  listFavoriteMenu: todo("listFavoriteMenu"),
  toggleFavoriteItem: todo("toggleFavoriteItem"),
  toggleFavoriteStore: todo("toggleFavoriteStore"),
  updateRequest: todo("updateRequest"),
  requestLoginCode: todo("requestLoginCode"),
  confirmLoginCode: todo("confirmLoginCode"),
  setMyName: todo("setMyName"),
  setMyUsername: todo("setMyUsername"),
  updateListing: todo("updateListing"),
  setListingStatus: todo("setListingStatus"),
  deleteListing: todo("deleteListing"),
  getActivityChat: todo("getActivityChat"),
} satisfies Pick<DataSource, V2Keys>;
