/**
 * ข้อมูลตัวอย่าง "จ้างฟรีแลนซ์" — ข้อมูลสมมติทั้งหมด
 * คนรับงาน = นักศึกษา มจธ. · ลูกค้ามีทั้งคนในมอและบุคคลทั่วไป · บริการทำออนไลน์ นัดเจอ หรือได้ทั้งสองแบบ
 */
import type { AppNotification, ChatMessage, ChatThread, Gig, JobPost, Proposal, Quote, Task, UserSummary } from "@/lib/data/types";

/** ข้อมูลตัวอย่างเดิมเขียนเป็นแพ็กเกจ → แปลงเป็นราคาเริ่มต้น + ขอบเขต + ประวัติราคา (D-094) */
type SeedPackage = { key: "basic" | "standard" | "premium"; name: string; price: number; days: number; revisions: number; includes: string[] };
type SeedGig = Omit<Gig, "minPrice" | "days" | "includes" | "recentPrices"> & { packages: SeedPackage[] };

/** บริการตัวอย่างที่ยังไม่มีประวัติงานในแอป → โชว์ราคาในผลงานตัวอย่างแทน */
const NO_HISTORY = new Set(["g-gift"]);

function fromPackages({ packages, ...g }: SeedGig): Gig {
  const sorted = [...packages].sort((a, b) => a.price - b.price);
  const main = packages.find((p) => p.key === "standard") ?? sorted[0];
  const noHistory = NO_HISTORY.has(g.id);
  // ราคางานที่จบแล้ว (ตัวอย่าง): วนตามราคาแพ็กเกจเดิม ปรับขึ้นลงเล็กน้อย ไม่ต่ำกว่าราคาเริ่มต้น
  const steps = [1, 1.15, 0.95, 1.3, 1.05, 1.5, 1, 1.2];
  const recentPrices = noHistory
    ? undefined
    : Array.from({ length: Math.min(g.ordersDone, 12) }, (_, i) => Math.max(sorted[0].price, Math.round((sorted[i % sorted.length].price * steps[i % steps.length]) / 50) * 50));
  return {
    ...g,
    minPrice: sorted[0].price,
    days: main.days,
    includes: main.includes,
    recentPrices,
    portfolio: noHistory ? g.portfolio.map((p, i) => ({ ...p, price: sorted[i % sorted.length].price })) : g.portfolio,
  };
}

const ME_ID = "u-me";

export function createFreelanceSeed(now: number) {
  const ago = (min: number) => new Date(now - min * 60_000).toISOString();
  const day = (d: number) => new Date(now + d * 86_400_000).toISOString();

  /** นักศึกษาฟรีแลนซ์ + ลูกค้าบุคคลทั่วไป (ใช้ในรีวิว/งานตัวอย่าง) */
  const users: UserSummary[] = [
    { id: "u-ice", avatar: "preset:goose-coder", phone: "08x-xxx-4021 (ตัวอย่าง)", name: "ไอซ์", faculty: "คณะเทคโนโลยีสารสนเทศ", year: 4, tone: "sky", rating: 4.9, reviewCount: 29, antJobsDone: 3, verified: true, joinedAt: day(-420), bio: "ทำเว็บร้านค้าและแอปต้นแบบ ตอบแชทไว อธิบายภาษาคน" },
    { id: "u-kao", avatar: "preset:goose-photo", phone: "09x-xxx-6620 (ตัวอย่าง)", name: "ข้าว", faculty: "คณะครุศาสตร์อุตสาหกรรมและเทคโนโลยี (เทคโนโลยีมีเดีย)", year: 3, tone: "sun", rating: 4.8, reviewCount: 17, antJobsDone: 5, verified: true, joinedAt: day(-260), bio: "ถ่ายรูปสินค้า ตัดต่อคลิปสั้น โทนสว่างสดใส" },
    { id: "u-jane", phone: "08x-xxx-1180 (ตัวอย่าง)", name: "คุณเจน", faculty: "บุคคลทั่วไป · เจ้าของร้านกาแฟ", tone: "orange", rating: 5, reviewCount: 2, antJobsDone: 0, verified: false, joinedAt: day(-40) },
    { id: "u-art", phone: "09x-xxx-7733 (ตัวอย่าง)", name: "คุณอาร์ต", faculty: "บุคคลทั่วไป · ร้านอุปกรณ์ไอที", tone: "grass", rating: 4.8, reviewCount: 3, antJobsDone: 0, verified: false, joinedAt: day(-75) },
    { id: "u-fon", avatar: "preset:goose-beauty", phone: "08x-xxx-5174 (ตัวอย่าง)", name: "ฝน", faculty: "คณะสถาปัตยกรรมศาสตร์และการออกแบบ", year: 2, tone: "red", rating: 4.9, reviewCount: 12, antJobsDone: 4, verified: true, joinedAt: day(-150), bio: "แต่งหน้า-ทำผมรับปริญญา ห่อของขวัญ ทำช่อดอกไม้ตามธีม" },
    { id: "u-mint", phone: "06x-xxx-2299 (ตัวอย่าง)", name: "น้องมินต์", faculty: "บุคคลทั่วไป · นักเรียน ม.6", tone: "red", rating: 5, reviewCount: 1, antJobsDone: 0, verified: false, joinedAt: day(-20) },
  ];

  const pk = (key: SeedPackage["key"], price: number, days: number, revisions: number, includes: string[]): SeedPackage => ({
    key,
    name: key === "basic" ? "เริ่มต้น" : key === "standard" ? "มาตรฐาน" : "จัดเต็ม",
    price,
    days,
    revisions,
    includes,
  });

  const seedGigs: SeedGig[] = [
    {
      id: "g-web-shop", tags: ["เว็บร้านค้า", "LINE OA", "Shopify"], ownerId: "u-ice", category: "web", mode: "online", emoji: "🛍️", tone: "sky",
      title: "ทำเว็บไซต์ร้านค้า / ร้านกาแฟ",
      summary: "เว็บสวยบนมือถือ มีเมนู แผนที่ ปุ่มแชท LINE",
      description: "เหมาะกับร้านเล็ก ๆ ที่อยากมีหน้าเว็บให้ลูกค้าค้นเจอใน Google\nส่งแบบร่างให้ดูก่อนเริ่มทำจริง ขอแก้ได้จนพอใจ\nส่งงานเป็นลิงก์เว็บจริง + วิดีโอสอนแก้ข้อความเอง",
      packages: [
        pk("basic", 1500, 5, 2, ["เว็บ 1 หน้า", "ใส่เมนู/สินค้า 10 รายการ", "ปุ่มโทร + LINE + Google Maps"]),
        pk("standard", 3000, 7, 3, ["เว็บ 3 หน้า", "สินค้า 30 รายการ", "ฟอร์มติดต่อ/จองโต๊ะ", "สอนแก้ข้อความเอง"]),
        pk("premium", 6000, 14, 5, ["เว็บ 5 หน้า", "ระบบจองคิว/สั่งของ", "ขึ้นเว็บจริง + ตั้งชื่อโดเมนให้", "ดูแลฟรี 1 เดือน"]),
      ],
      portfolio: [
        { id: "pf-1", title: "เว็บร้านกาแฟหน้ามอ", caption: "เมนู + แผนที่ + จองโต๊ะ", emoji: "☕", tone: "orange", photo: "/freelance/web-cafe.jpg" },
        { id: "pf-2", title: "เว็บร้านเค้กโฮมเมด", caption: "สั่งล่วงหน้าผ่าน LINE", emoji: "🍰", tone: "red", photo: "/freelance/web-cake.jpg" },
        { id: "pf-3", title: "เว็บร้านซักอบรีด", caption: "เช็กราคา + เวลาเปิดปิด", emoji: "🧺", tone: "sky", photo: "/freelance/web-laundry.jpg" },
      ],
      reviews: [
        { id: "gr-1", fromId: "u-jane", rating: 5, comment: "ทำเว็บร้านกาแฟให้ สวยมาก ลูกค้าทักเข้ามาเยอะขึ้น คุยง่าย ส่งตรงเวลา", at: ago(60 * 24 * 6) },
        { id: "gr-2", fromId: "u-art", rating: 5, comment: "แก้ให้จนพอใจ แถมสอนวิธีอัปเดตสินค้าเอง", at: ago(60 * 24 * 20) },
      ],
      rating: 4.9, ordersDone: 23, responseHours: 1, createdAt: ago(60 * 24 * 90), isExample: true,
    },
    {
      id: "g-app", tags: ["แอปต้นแบบ", "Figma", "Flutter"], ownerId: "u-ice", category: "web", mode: "online", emoji: "📱", tone: "grass",
      title: "ออกแบบแอปมือถือต้นแบบ (Figma) + ทำแอปจริง",
      summary: "เริ่มจากหน้าจอต้นแบบให้กดลองได้ แล้วค่อยทำจริง",
      description: "เหมาะกับคนที่มีไอเดียแอปแต่ยังไม่แน่ใจหน้าตา\nเริ่มจาก Figma ให้กดลองบนมือถือ ปรับจนพอใจแล้วค่อยเขียนแอปจริง",
      packages: [
        pk("basic", 2500, 7, 2, ["ต้นแบบ Figma 5 หน้าจอ", "ลิงก์กดลองบนมือถือ"]),
        pk("standard", 7000, 14, 3, ["ต้นแบบ 12 หน้าจอ", "แอปจริง 3 หน้าหลัก (Flutter)"]),
        pk("premium", 15000, 30, 5, ["แอปจริงครบทุกหน้า", "ต่อฐานข้อมูล", "ส่งขึ้น TestFlight / Play ภายใน"]),
      ],
      portfolio: [
        { id: "pf-4", title: "แอปสะสมแต้มร้านชา", caption: "Figma 10 หน้าจอ", emoji: "🧋", tone: "grass", photo: "/freelance/app-phone.jpg" },
        { id: "pf-5", title: "แอปจองสนามแบด", caption: "Flutter + Firebase", emoji: "🏸", tone: "sky", photo: "/freelance/app-badminton.jpg" },
      ],
      reviews: [{ id: "gr-3", fromId: "u-art", rating: 5, comment: "ต้นแบบสวย กดลองได้จริง เอาไปคุยกับนักลงทุนได้เลย", at: ago(60 * 24 * 12) }],
      rating: 5, ordersDone: 6, responseHours: 2, createdAt: ago(60 * 24 * 60), isExample: true,
    },
    {
      id: "g-web-port", tags: ["พอร์ตโฟลิโอ", "เรซูเม่", "ยื่นฝึกงาน"], ownerId: "u-nut", category: "web", mode: "online", emoji: "💼", tone: "ink",
      title: "ทำเว็บพอร์ตโฟลิโอ / เว็บประวัติส่วนตัว",
      summary: "เว็บโชว์ผลงาน ใช้สมัครงานหรือรับลูกค้า",
      description: "ส่งรูปผลงานและประวัติมา ทำเป็นเว็บหน้าเดียวพร้อมลิงก์แชร์ได้ทันที",
      packages: [
        pk("basic", 900, 4, 2, ["เว็บ 1 หน้า", "ผลงาน 6 ชิ้น"]),
        pk("standard", 1800, 6, 3, ["เว็บ 3 หน้า", "ผลงาน 15 ชิ้น", "ฟอร์มติดต่อ"]),
        pk("premium", 3500, 10, 4, ["ออกแบบเฉพาะตัว", "ผลงานไม่จำกัด", "ตั้งชื่อโดเมนให้"]),
      ],
      portfolio: [
        { id: "pf-6", title: "พอร์ตช่างภาพ", caption: "แกลเลอรีเต็มจอ", emoji: "📸", tone: "sun", photo: "/freelance/port-photographer.jpg" },
        { id: "pf-7", title: "เว็บเรซูเม่", caption: "ดาวน์โหลด PDF ได้", emoji: "🧑‍💻", tone: "sky", photo: "/freelance/port-resume.jpg" },
      ],
      reviews: [],
      rating: 4.8, ordersDone: 11, responseHours: 3, createdAt: ago(60 * 24 * 40), isExample: true,
    },
    {
      id: "g-logo", tags: ["โลโก้", "มินิมอล", "Illustrator"], ownerId: "u-ton", category: "design", mode: "online", emoji: "✏️", tone: "red",
      title: "ออกแบบโลโก้ + นามบัตร",
      summary: "ร่าง 3 แบบให้เลือก ส่งไฟล์พร้อมใช้ทุกขนาด",
      description: "เล่าเรื่องร้านหรือแบรนด์ให้ฟัง แล้วร่างให้เลือก 3 แนวทาง\nส่งไฟล์ PNG / SVG / PDF พร้อมใช้ทั้งป้าย สติกเกอร์ และโซเชียล",
      packages: [
        pk("basic", 800, 3, 2, ["โลโก้ 1 แบบ (เลือกจาก 3 ร่าง)", "ไฟล์ PNG + SVG"]),
        pk("standard", 1500, 5, 3, ["โลโก้ + นามบัตร", "คู่มือสี/ฟอนต์ 1 หน้า"]),
        pk("premium", 3000, 7, 5, ["โลโก้ + นามบัตร + ป้ายร้าน", "ชุดรูปโปรไฟล์โซเชียล"]),
      ],
      portfolio: [
        { id: "pf-8", title: "โลโก้ร้านข้าวมันไก่", caption: "มินิมอล สีส้ม", emoji: "🐔", tone: "orange", photo: "/freelance/logo-sketch.jpg" },
        { id: "pf-9", title: "โลโก้ชมรมดนตรี", caption: "ลายเส้นมือ", emoji: "🎸", tone: "ink", photo: "/freelance/logo-music.jpg" },
        { id: "pf-10", title: "นามบัตรร้านดอกไม้", caption: "พาสเทล", emoji: "💐", tone: "red", photo: "/freelance/card-florist.jpg" },
      ],
      reviews: [{ id: "gr-4", fromId: "u-jane", rating: 5, comment: "ได้โลโก้ที่ใช่ในรอบเดียว ไฟล์ครบมาก", at: ago(60 * 24 * 30) }],
      rating: 4.9, ordersDone: 34, responseHours: 2, createdAt: ago(60 * 24 * 200), isExample: true,
    },
    {
      id: "g-illus", tags: ["ภาพประกอบ", "สติกเกอร์ LINE", "การ์ตูน"], ownerId: "u-mew", category: "design", mode: "online", emoji: "🎨", tone: "sun",
      title: "วาดภาพประกอบ / สติกเกอร์ LINE ลายน่ารัก",
      summary: "ลายเส้นน่ารัก สีสดใส วาดตามคาแรกเตอร์ที่ต้องการ",
      description: "วาดตัวการ์ตูนประจำร้าน สติกเกอร์ LINE หรือภาพประกอบโพสต์\nส่งภาพร่างก่อนลงสี",
      packages: [
        pk("basic", 500, 4, 2, ["ภาพประกอบ 1 ภาพ", "ไฟล์ PNG พื้นใส"]),
        pk("standard", 1200, 7, 3, ["สติกเกอร์ 8 ลาย", "ขนาดตามเกณฑ์ LINE"]),
        pk("premium", 2500, 12, 4, ["สติกเกอร์ 16 ลาย", "ตัวการ์ตูนประจำร้าน + ท่าทาง 4 ท่า"]),
      ],
      portfolio: [
        { id: "pf-11", title: "สติกเกอร์ห่านมดหิ้ว", caption: "16 ลาย", emoji: "🪿", tone: "sun", photo: "/freelance/sticker-goslings.jpg" },
        { id: "pf-12", title: "มาสคอตร้านชา", caption: "ท่าทาง 4 ท่า", emoji: "🍵", tone: "grass", photo: "/freelance/mascot-tea.jpg" },
      ],
      reviews: [{ id: "gr-5", fromId: "u-mint", rating: 5, comment: "วาดน่ารักมาก ตรงตามที่ขอเลย", at: ago(60 * 24 * 3) }],
      rating: 5, ordersDone: 15, responseHours: 4, createdAt: ago(60 * 24 * 10), isExample: true,
    },
    {
      id: "g-slide", tags: ["สไลด์", "PowerPoint", "Canva"], ownerId: ME_ID, category: "design", mode: "online", emoji: "📊", tone: "orange",
      title: "ทำสไลด์นำเสนอและอินโฟกราฟิกสำหรับธุรกิจ",
      summary: "สไลด์ขายของ แนะนำร้าน สรุปข้อมูลให้อ่านง่าย",
      description: "ส่งเนื้อหามา จัดหน้าให้สวยอ่านง่าย ใช้นำเสนอลูกค้าหรือโพสต์โซเชียล\n(ไม่รับทำสไลด์งานส่งอาจารย์)",
      packages: [
        pk("basic", 400, 2, 2, ["สไลด์ 5 หน้า", "ไฟล์ PDF + PowerPoint"]),
        pk("standard", 900, 4, 3, ["สไลด์ 12 หน้า", "ไอคอน + กราฟ"]),
        pk("premium", 1800, 6, 4, ["สไลด์ 20 หน้า", "อินโฟกราฟิก 2 ภาพ"]),
      ],
      portfolio: [
        { id: "pf-13", title: "สไลด์แนะนำร้านอุปกรณ์ไอที", caption: "10 หน้า", emoji: "🖥️", tone: "sky", photo: "/freelance/slide-meeting.jpg" },
        { id: "pf-14", title: "อินโฟกราฟิกเมนูใหม่", caption: "โพสต์ IG", emoji: "🥤", tone: "orange", photo: "/freelance/info-drink.jpg" },
      ],
      reviews: [],
      rating: 4.8, ordersDone: 5, responseHours: 2, createdAt: ago(60 * 24 * 25), isExample: true,
    },
    {
      id: "g-photo", tags: ["รับปริญญา", "ถ่ายบุคคล", "ถ่ายนอกสถานที่"], ownerId: "u-kao", category: "photo", mode: "onsite", area: "ในมอ บางมด หรือสวนสาธารณะฝั่งธนฯ", emoji: "📷", tone: "sun",
      title: "ถ่ายรูปรับปริญญา / รูปบุคคล",
      summary: "นัดถ่ายในมอ วันซ้อมหรือวันจริง ส่งไฟล์แต่งแล้วออนไลน์",
      description: "ถ่ายรูปรับปริญญา รูปโปรไฟล์ หรือรูปกับครอบครัว/เพื่อน โทนสว่างสดใส\nส่งไฟล์แต่งสีแล้วผ่านลิงก์ Google Drive ภายใน 3–5 วัน",
      packages: [
        pk("basic", 900, 3, 1, ["ถ่าย 1 ชั่วโมง · 1 คน", "แต่งสี 20 รูป"]),
        pk("standard", 1800, 4, 2, ["ถ่าย 2 ชั่วโมง · กับครอบครัว/เพื่อนได้", "แต่งสี 50 รูป"]),
        pk("premium", 3500, 5, 3, ["ครึ่งวัน (วันรับจริง)", "แต่งสีทุกรูปที่เลือก", "วิดีโอสั้น 1 คลิป"]),
      ],
      portfolio: [
        { id: "pf-16", title: "รับปริญญาหน้าตึก", caption: "โทนสว่าง", emoji: "🎓", tone: "sky", photo: "/freelance/grad-portrait.jpg" },
        { id: "pf-18", title: "รูปโปรไฟล์ยื่นฝึกงาน", caption: "พื้นหลังเรียบ", emoji: "🧑‍💼", tone: "sun", photo: "/freelance/profile-headshot.jpg" },
      ],
      reviews: [{ id: "gr-7", fromId: "u-mint", rating: 5, comment: "ถ่ายสนุก ได้รูปสวยทุกมุม ส่งไฟล์ไวมาก", at: ago(60 * 24 * 14) }],
      rating: 4.9, ordersDone: 14, responseHours: 3, createdAt: ago(60 * 24 * 120), isExample: true,
    },
    {
      id: "g-product", tags: ["รูปสินค้า", "พื้นขาว", "Shopee"], ownerId: "u-kao", category: "photo", mode: "both", area: "ในมอ หรือร้านลูกค้าแถวฝั่งธนฯ", emoji: "📦", tone: "sky",
      title: "ถ่ายรูปสินค้าพื้นขาว สำหรับขายออนไลน์",
      summary: "ส่งของมาถ่าย หรือนัดถ่ายที่ร้าน ไฟล์พร้อมลง Shopee/IG",
      description: "ถ่ายสินค้าพื้นขาวและภาพจัดฉาก แต่งสีให้ตรงของจริง\nส่งของมาที่จุดนัดรับในมอ หรือนัดถ่ายที่ร้านก็ได้",
      packages: [
        pk("basic", 600, 3, 1, ["สินค้า 5 ชิ้น", "แต่งสี 10 รูป"]),
        pk("standard", 1500, 4, 2, ["สินค้า 15 ชิ้น", "แต่งสี 30 รูป"]),
        pk("premium", 3000, 5, 3, ["สินค้า 30 ชิ้น", "ภาพจัดฉาก 5 รูป", "วิดีโอสั้น 1 คลิป"]),
      ],
      portfolio: [{ id: "pf-15", title: "รูปสินค้าร้านเทียนหอม", caption: "พื้นขาว", emoji: "🕯️", tone: "sun", photo: "/freelance/product-candle.jpg" }],
      reviews: [{ id: "gr-6", fromId: "u-art", rating: 5, comment: "รูปสินค้าคมมาก ขายดีขึ้นจริง", at: ago(60 * 24 * 9) }],
      rating: 4.8, ordersDone: 12, responseHours: 3, createdAt: ago(60 * 24 * 100), isExample: true,
    },
    {
      id: "g-reels", tags: ["TikTok", "Reels", "ตัดต่อวิดีโอ"], ownerId: "u-kao", category: "photo", mode: "online", emoji: "🎬", tone: "orange",
      title: "ตัดต่อคลิป TikTok / Reels รีวิวสินค้า",
      summary: "ส่งฟุตเทจมา ตัดให้กระชับ ใส่ซับ ใส่เพลง",
      description: "คลิปแนวตั้ง 15–60 วินาที ใส่ซับไทย เพลงไม่ติดลิขสิทธิ์ และข้อความชวนซื้อ",
      packages: [
        pk("basic", 300, 2, 2, ["คลิป 1 คลิป ≤ 30 วิ", "ซับไทย"]),
        pk("standard", 800, 3, 3, ["คลิป 3 คลิป", "ซับ + เพลง + ปก"]),
        pk("premium", 2000, 5, 4, ["คลิป 8 คลิป", "วางแผนคอนเทนต์ 1 เดือน"]),
      ],
      portfolio: [{ id: "pf-17", title: "รีวิวคุกกี้โฮมเมด", caption: "ยอดวิว 12k", emoji: "🍪", tone: "orange", photo: "/freelance/reels-cookies.jpg" }],
      reviews: [],
      rating: 4.7, ordersDone: 9, responseHours: 5, createdAt: ago(60 * 24 * 50), isExample: true,
    },
    {
      id: "g-translate", tags: ["แปลเอกสาร", "อังกฤษ", "พิสูจน์อักษร"], ownerId: "u-may", category: "writing", mode: "online", emoji: "🌐", tone: "grass",
      title: "แปลเอกสาร ไทย ⇄ อังกฤษ",
      summary: "เอกสารธุรกิจ เมนู เว็บไซต์ (ไม่รับงานส่งอาจารย์)",
      description: "แปลให้อ่านเป็นธรรมชาติ ไม่แปลตรงตัว ตรวจคำศัพท์เฉพาะทางให้\nไม่รับแปลการบ้านหรือรายงานส่งอาจารย์",
      packages: [
        pk("basic", 300, 1, 1, ["1 หน้า A4"]),
        pk("standard", 800, 2, 2, ["3 หน้า A4", "ตรวจทาน 1 รอบ"]),
        pk("premium", 2000, 4, 3, ["8 หน้า A4", "พิสูจน์อักษร"]),
      ],
      portfolio: [{ id: "pf-18", title: "เมนูร้านอาหาร 2 ภาษา", caption: "40 รายการ", emoji: "🍜", tone: "grass", photo: "/freelance/translate-menu.jpg" }],
      reviews: [{ id: "gr-7", fromId: "u-jane", rating: 5, comment: "แปลเมนูให้ลูกค้าต่างชาติ อ่านง่ายมาก", at: ago(60 * 24 * 15) }],
      rating: 4.9, ordersDone: 27, responseHours: 2, createdAt: ago(60 * 24 * 300), isExample: true,
    },
    {
      id: "g-tutor", tags: ["คณิต", "ฟิสิกส์", "ติวสอบ"], ownerId: "u-bank", category: "tutor", mode: "both", area: "ห้องสมุด มจธ. หรือร้านกาแฟแถวบางมด", emoji: "📐", tone: "sky",
      title: "ติวคณิต-ฟิสิกส์ ม.ปลาย ออนไลน์",
      summary: "สอนให้เข้าใจ ไม่ใช่ทำการบ้านให้ · เรียนผ่านวิดีโอคอล",
      description: "ติวทีละเรื่องตามที่ยังไม่เข้าใจ มีแบบฝึกหัดให้ลองทำ\nสอนเท่านั้น ไม่รับทำการบ้านหรือข้อสอบแทน",
      packages: [
        pk("basic", 300, 3, 0, ["1 ชั่วโมง"]),
        pk("standard", 1100, 14, 0, ["4 ชั่วโมง", "แบบฝึกหัด + เฉลย"]),
        pk("premium", 2000, 30, 0, ["8 ชั่วโมง", "สรุปเนื้อหาเป็นไฟล์"]),
      ],
      portfolio: [{ id: "pf-19", title: "สรุปฟิสิกส์ ม.5", caption: "แจกฟรีให้นักเรียน", emoji: "🧲", tone: "sky", photo: "/freelance/tutor-notes.jpg" }],
      reviews: [{ id: "gr-8", fromId: "u-mint", rating: 5, comment: "อธิบายเข้าใจง่ายมาก คะแนนสอบดีขึ้น", at: ago(60 * 24 * 4) }],
      rating: 4.8, ordersDone: 41, responseHours: 1, createdAt: ago(60 * 24 * 400), isExample: true,
    },
    {
      id: "g-python", tags: ["Python", "เขียนโปรแกรม", "ติวออนไลน์"], ownerId: "u-nut", category: "tutor", mode: "online", emoji: "🐍", tone: "grass",
      title: "สอนเขียนโปรแกรม Python เบื้องต้น",
      summary: "เริ่มจากศูนย์ ทำโปรเจกต์เล็ก ๆ ของตัวเองได้",
      description: "เรียนผ่านวิดีโอคอล แชร์จอ ทำตามไปด้วยกัน",
      packages: [
        pk("basic", 350, 3, 0, ["1 ชั่วโมง"]),
        pk("standard", 1200, 14, 0, ["4 ชั่วโมง", "โจทย์ฝึก"]),
        pk("premium", 2200, 30, 0, ["8 ชั่วโมง", "ทำโปรเจกต์ส่วนตัว 1 ชิ้น"]),
      ],
      portfolio: [],
      reviews: [],
      rating: 4.7, ordersDone: 8, responseHours: 4, createdAt: ago(60 * 24 * 30), isExample: true,
    },
    {
      id: "g-cad", tags: ["SolidWorks", "พิมพ์ 3 มิติ", "เรนเดอร์"], ownerId: "u-ton", category: "cad", mode: "online", emoji: "🧊", tone: "ink",
      title: "ขึ้นโมเดล 3D / ไฟล์ STL สำหรับพิมพ์ 3 มิติ",
      summary: "จากรูปหรือภาพร่าง เป็นไฟล์พร้อมพิมพ์",
      description: "ส่งรูปหรือภาพร่างพร้อมขนาด ขึ้นโมเดลให้ ส่งไฟล์ STL / STEP",
      packages: [
        pk("basic", 500, 3, 2, ["ชิ้นงานง่าย 1 ชิ้น", "ไฟล์ STL"]),
        pk("standard", 1500, 5, 3, ["ชิ้นงาน 3 ชิ้น / ประกอบกัน", "STL + STEP"]),
        pk("premium", 3500, 10, 4, ["ชิ้นงานซับซ้อน", "ภาพเรนเดอร์ 3 มุม"]),
      ],
      portfolio: [{ id: "pf-20", title: "ขาตั้งโทรศัพท์พับได้", caption: "พิมพ์จริงแล้ว", emoji: "📲", tone: "ink", photo: "/freelance/cad-print.jpg" }],
      reviews: [],
      rating: 4.8, ordersDone: 12, responseHours: 3, createdAt: ago(60 * 24 * 70), isExample: true,
    },
    {
      id: "g-excel", tags: ["Excel", "Google Sheets", "สูตรอัตโนมัติ"], ownerId: "u-bank", category: "it", mode: "online", emoji: "📈", tone: "grass",
      title: "ทำ Google Sheet / Excel อัตโนมัติ + แดชบอร์ด",
      summary: "สต็อก รายรับรายจ่าย ยอดขาย ดูสรุปได้ในหน้าเดียว",
      description: "ออกแบบชีตให้กรอกง่าย คำนวณเอง และมีหน้าสรุปเป็นกราฟ",
      packages: [
        pk("basic", 500, 2, 2, ["ชีต 1 แผ่น", "สูตรคำนวณอัตโนมัติ"]),
        pk("standard", 1200, 4, 3, ["ชีต 3 แผ่น", "แดชบอร์ดกราฟ"]),
        pk("premium", 2500, 7, 4, ["ระบบสต็อก/ขายครบ", "สอนใช้งาน 1 ชั่วโมง"]),
      ],
      portfolio: [{ id: "pf-21", title: "ชีตสต็อกร้านชาไข่มุก", caption: "แจ้งเตือนของใกล้หมด", emoji: "🧋", tone: "grass", photo: "/freelance/excel-chart.jpg" }],
      reviews: [{ id: "gr-9", fromId: "u-art", rating: 4, comment: "ใช้งานง่าย ประหยัดเวลาไปเยอะ", at: ago(60 * 24 * 18) }],
      rating: 4.6, ordersDone: 14, responseHours: 2, createdAt: ago(60 * 24 * 150), isExample: true,
    },
    {
      id: "g-pc", tags: ["ซ่อมคอม", "ลงวินโดวส์", "ล้างเครื่อง"], ownerId: "u-nut", category: "it", mode: "onsite", area: "ในมอ หรือหอพักรอบมอ (นัดที่ล็อบบี้)", emoji: "🛠️", tone: "sky",
      title: "ซ่อมคอม ลงโปรแกรม ล้างเครื่อง",
      summary: "นัดเจอในมอ ดูอาการให้ฟรีก่อนตกลงราคา",
      description: "คอมช้า ติดไวรัส ลงวินโดวส์ใหม่ ลงโปรแกรมเรียน\nนัดเจอที่ล็อบบี้หรือจุดนัดรับในมอ ทำต่อหน้าเจ้าของเครื่อง",
      packages: [
        pk("basic", 200, 1, 0, ["ลงโปรแกรม 3 ตัว", "ตรวจไวรัส"]),
        pk("standard", 500, 1, 0, ["ลงวินโดวส์ใหม่", "ย้ายไฟล์เดิมให้"]),
        pk("premium", 900, 2, 0, ["ล้างเครื่อง + เปลี่ยนแผ่นระบายความร้อน", "ตั้งค่าเครื่องพร้อมเรียน"]),
      ],
      portfolio: [{ id: "pf-22", title: "ล้างโน้ตบุ๊กเกมมิ่ง", caption: "อุณหภูมิลด 15°C", emoji: "💻", tone: "sky", photo: "/freelance/pc-repair.jpg" }],
      reviews: [{ id: "gr-10", fromId: "u-may", rating: 5, comment: "มาถึงตรงเวลา อธิบายทุกขั้น เครื่องเร็วขึ้นมาก", at: ago(60 * 24 * 7) }],
      rating: 4.9, ordersDone: 52, responseHours: 1, createdAt: ago(60 * 24 * 220), isExample: true,
    },
    {
      id: "g-acoustic", tags: ["ดนตรีสด", "กีตาร์", "งานเลี้ยง"], ownerId: "u-pun", category: "event", mode: "onsite", area: "กรุงเทพฯ ฝั่งธนฯ และในมอ", emoji: "🎸", tone: "red",
      title: "เล่นดนตรีอะคูสติก งานเลี้ยง / คาเฟ่",
      summary: "ร้องเล่นสด 1–3 ชั่วโมง เพลงไทยสากล ขอเพลงได้",
      description: "เล่นกีตาร์และร้องสด เหมาะกับงานวันเกิด งานเลี้ยงเล็ก ๆ หรือคาเฟ่วันหยุด\nมีลำโพงพกพาของตัวเอง",
      packages: [
        pk("basic", 1200, 7, 0, ["เล่นสด 1 ชั่วโมง", "เพลง 12–15 เพลง"]),
        pk("standard", 2500, 7, 0, ["เล่นสด 2 ชั่วโมง", "ขอเพลงล่วงหน้า 5 เพลง"]),
        pk("premium", 3500, 10, 0, ["เล่นสด 3 ชั่วโมง", "ลำโพง + ไมค์ 2 ตัว"]),
      ],
      portfolio: [{ id: "pf-23", title: "คาเฟ่วันเสาร์ ซอยพุทธบูชา", caption: "เล่นประจำเดือนละ 2 ครั้ง", emoji: "☕", tone: "orange", photo: "/freelance/music-cafe.jpg" }],
      reviews: [{ id: "gr-11", fromId: "u-jane", rating: 5, comment: "ลูกค้าในร้านชอบมาก บรรยากาศดีขึ้นเยอะ", at: ago(60 * 24 * 11) }],
      rating: 5, ordersDone: 7, responseHours: 3, createdAt: ago(60 * 24 * 35), isExample: true,
    },
    /* หมวด "อื่น ๆ": ฟรีแลนซ์ตั้งชื่อประเภทงานเอง (D-049) */
    {
      id: "g-makeup", ownerId: "u-fon", category: "other", customType: "แต่งหน้า/ทำผม", tags: ["รับปริญญา", "แต่งหน้า", "ทำผม"],
      mode: "onsite", area: "ในมอ หรือหอพัก/ที่พักรอบมอ", emoji: "💄", tone: "red",
      title: "แต่งหน้า-ทำผม วันรับปริญญา / วันซ้อม",
      summary: "แต่งติดทนทั้งวัน ทำผมเรียบร้อยรับหมวกครุย นัดเช้าได้",
      description: "แต่งหน้าลุคธรรมชาติหรือลุคถ่ายรูป ใช้เครื่องสำอางของตัวเอง (แจ้งแพ้อะไรได้)\nนัดล่วงหน้าอย่างน้อย 3 วัน · วันจริงเริ่มได้ตั้งแต่ 05:30 น.",
      packages: [
        pk("basic", 800, 3, 1, ["แต่งหน้า 1 ลุค", "ติดขนตา"]),
        pk("standard", 1500, 3, 1, ["แต่งหน้า + ทำผม", "แก้ระหว่างวัน 1 ครั้ง"]),
        pk("premium", 2500, 5, 2, ["แต่งหน้า + ทำผม 2 ลุค", "ตามแก้ช่วงถ่ายรูป 2 ชม."]),
      ],
      portfolio: [
        { id: "pf-30", title: "ลุครับปริญญาโทนส้มอิฐ", caption: "ติดทนถึงเย็น", emoji: "🎓", tone: "orange", photo: "/freelance/makeup-palette.jpg" },
        { id: "pf-31", title: "ทำผมเก็บรับหมวก", caption: "ไม่หลุดตอนลมแรง", emoji: "💇", tone: "red", photo: "/freelance/hair-salon.jpg" },
      ],
      reviews: [{ id: "gr-30", fromId: "u-mint", rating: 5, comment: "พี่สาวชอบมาก แต่งไวและติดทนทั้งวัน", at: ago(60 * 24 * 6) }],
      rating: 4.9, ordersDone: 11, responseHours: 2, createdAt: ago(60 * 24 * 90), isExample: true,
    },
    {
      id: "g-gift", ownerId: "u-fon", category: "other", customType: "งานฝีมือ/ห่อของขวัญ", tags: ["ช่อดอกไม้", "ห่อของขวัญ", "ช่อขนม"],
      mode: "both", area: "ในมอ (นัดรับที่จุดนัดรับ)", emoji: "💐", tone: "sun",
      title: "ห่อของขวัญ & ทำช่อดอกไม้/ช่อขนมตามธีม",
      summary: "บอกสีและงบ ทำช่อหรือห่อของให้ นัดรับในมอได้",
      description: "ช่อดอกไม้แห้ง ช่อขนม ห่อของขวัญวันเกิด/รับปริญญา\nส่งรูปแบบร่างให้เลือกก่อนทำ",
      packages: [
        pk("basic", 150, 2, 1, ["ห่อของขวัญ 1 ชิ้น", "การ์ดเขียนมือ"]),
        pk("standard", 350, 2, 1, ["ช่อขนม/ดอกไม้แห้งเล็ก", "ริบบิ้นตามสีที่ชอบ"]),
        pk("premium", 700, 3, 2, ["ช่อใหญ่ตามธีม", "กล่องใส่ + การ์ด"]),
      ],
      portfolio: [{ id: "pf-32", title: "ช่อขนมรับปริญญา", caption: "ธีมส้ม-ขาว", emoji: "💐", tone: "sun", photo: "/freelance/gift-bouquet.jpg" }],
      reviews: [],
      rating: 5, ordersDone: 6, responseHours: 3, createdAt: ago(60 * 24 * 40), isExample: true,
    },
  ];
  const gigs: Gig[] = seedGigs.map(fromPackages);

  /* งานตัวอย่าง: ฉันจ้างโลโก้ (ส่งงานแล้ว รอตรวจ) · ฉันรับทำสไลด์ให้ลูกค้าบุคคลทั่วไป (กำลังทำ) */
  const logoBrief = "โลโก้ชมรมหุ่นยนต์ มจธ. ใช้ทำเสื้อและสติกเกอร์ โทนส้ม-กรม ขอแบบเรียบ ๆ อ่านง่าย";
  const tasks: Task[] = [
    {
      id: "t-o1", kind: "freelance", title: "โลโก้ชมรมหุ่นยนต์", status: "delivered", createdAt: ago(60 * 26),
      requesterId: ME_ID, antId: "u-ton",
      pickup: { label: "ออนไลน์ · ส่งงานเป็นไฟล์/ลิงก์" }, dropoff: { label: "ออนไลน์ · ส่งงานเป็นไฟล์/ลิงก์" },
      items: [{ name: "ออกแบบโลโก้ + นามบัตร · ตามใบเสนอราคา", qty: 1, price: 1500, detail: "ส่งงานใน 5 วัน · ขอแก้ได้ไม่จำกัด" }],
      itemsTotal: 1500, fee: 0, total: 1500, contactPhone: "08x-xxx-2468 (ตัวอย่าง)", note: logoBrief,
      timeline: [
        { status: "awaiting_payment", at: ago(60 * 26) },
        { status: "paid", at: ago(60 * 25) },
        { status: "in_progress", at: ago(60 * 24) },
        { status: "delivered", at: ago(40) },
      ],
      threadId: "th-o1",
      freelance: {
        gigId: "g-logo", mode: "online", quoteId: "q-o1", brief: logoBrief, days: 5, revisionsTotal: 3, revisionsLeft: 3,
        deliveries: [{ note: "ส่งร่างโลโก้ 3 แบบ + นามบัตร เลือกแบบที่ชอบได้เลย ถ้าอยากปรับสีหรือฟอนต์กด “ขอแก้” ได้", link: "https://example.com/logo-robot-club (ตัวอย่าง)", at: ago(40) }],
        revisionNotes: [],
      },
    },
    {
      id: "t-o2", kind: "freelance", title: "สไลด์แนะนำร้านอุปกรณ์ไอที 12 หน้า", status: "in_progress", createdAt: ago(60 * 30),
      requesterId: "u-art", antId: ME_ID,
      pickup: { label: "ออนไลน์ · ส่งงานเป็นไฟล์/ลิงก์" }, dropoff: { label: "ออนไลน์ · ส่งงานเป็นไฟล์/ลิงก์" },
      items: [{ name: "ทำสไลด์นำเสนอและอินโฟกราฟิกสำหรับธุรกิจ · ตามใบเสนอราคา", qty: 1, price: 900, detail: "ส่งงานใน 4 วัน · ขอแก้ได้ไม่จำกัด" }],
      itemsTotal: 900, fee: 0, total: 900, contactPhone: "09x-xxx-7733 (ตัวอย่าง)",
      note: "สไลด์แนะนำร้านไว้เปิดให้ลูกค้าองค์กรดู มีโลโก้และรูปสินค้าให้แล้วในลิงก์",
      timeline: [
        { status: "awaiting_payment", at: ago(60 * 30) },
        { status: "paid", at: ago(60 * 29) },
        { status: "in_progress", at: ago(60 * 28) },
      ],
      threadId: "th-o2",
      freelance: {
        gigId: "g-slide", mode: "online", brief: "สไลด์แนะนำร้านไว้เปิดให้ลูกค้าองค์กรดู มีโลโก้และรูปสินค้าให้แล้วในลิงก์", days: 4, revisionsTotal: 3, revisionsLeft: 3,
        deliveries: [],
        revisionNotes: [],
      },
    },
  ];

  const quotes: Quote[] = [
    {
      id: "q-o1", threadId: "th-o1", gigId: "g-logo", sellerId: "u-ton", buyerId: ME_ID, title: "โลโก้ชมรมหุ่นยนต์",
      scope: "โลโก้ 1 แบบ (ร่าง 3 แนวให้เลือก) + นามบัตร · ไฟล์ PNG/SVG/PDF", price: 1500, days: 5, revisions: 3,
      status: "accepted", createdAt: ago(60 * 26 + 5), taskId: "t-o1",
    },
  ];

  const threads: ChatThread[] = [
    { id: "th-o1", taskId: "t-o1", gigId: "g-logo", title: "โลโก้ชมรมหุ่นยนต์", participantIds: [ME_ID, "u-ton"], lastMessage: "ส่งร่าง 3 แบบแล้วนะครับ ลองดูได้เลย", lastAt: ago(39), unread: 1 },
    { id: "th-o2", taskId: "t-o2", gigId: "g-slide", title: "สไลด์แนะนำร้านอุปกรณ์ไอที", participantIds: ["u-art", ME_ID], lastMessage: "ขอโทนสีน้ำเงินนะครับ", lastAt: ago(60 * 27), unread: 0 },
  ];

  const messages: ChatMessage[] = [
    { id: "mo-1", threadId: "th-o1", senderId: "system", text: "ห้องสอบถามบริการ · ตกลงราคาด้วยใบเสนอราคาในแชทเท่านั้น ห้ามโอนเงินนอกแอป", at: ago(60 * 27) },
    { id: "mo-2", threadId: "th-o1", senderId: ME_ID, text: "สวัสดีค่ะ อยากได้โลโก้ชมรมหุ่นยนต์ เอาไปทำเสื้อกับสติกเกอร์ค่ะ", at: ago(60 * 27 - 1) },
    { id: "mo-3", threadId: "th-o1", senderId: "u-ton", text: "ได้ครับ แพ็กเกจมาตรฐานได้ทั้งโลโก้และนามบัตร เดี๋ยวส่งใบเสนอราคาให้นะครับ", at: ago(60 * 26 + 10) },
    { id: "mo-4", threadId: "th-o1", senderId: "u-ton", text: "ใบเสนอราคา ฿1,500 · ส่งใน 5 วัน", at: ago(60 * 26 + 5), quoteId: "q-o1" },
    { id: "mo-5", threadId: "th-o1", senderId: "system", text: "ยอมรับใบเสนอราคาแล้ว · ชำระ (DEMO) แล้ว ระบบถือเงินไว้จนผู้จ้างกด “อนุมัติงาน”", at: ago(60 * 25) },
    { id: "mo-6", threadId: "th-o1", senderId: "u-ton", text: "ส่งร่าง 3 แบบแล้วนะครับ ลองดูได้เลย", at: ago(39) },
    { id: "mo-7", threadId: "th-o2", senderId: "system", text: "ห้องสอบถามบริการ · ตกลงราคาด้วยใบเสนอราคาในแชทเท่านั้น ห้ามโอนเงินนอกแอป", at: ago(60 * 31) },
    { id: "mo-8", threadId: "th-o2", senderId: "u-art", text: "สวัสดีครับ อยากได้สไลด์แนะนำร้าน 12 หน้า แพ็กเกจมาตรฐานครับ", at: ago(60 * 30) },
    { id: "mo-9", threadId: "th-o2", senderId: "u-art", text: "ขอโทนสีน้ำเงินนะครับ", at: ago(60 * 27) },
  ];

  const notifications: AppNotification[] = [
    { id: "n-o1", kind: "task", title: "ส่งมอบแล้ว", body: "โลโก้ชมรมหุ่นยนต์ — อนุมัติหรือขอแก้ได้", at: ago(40), read: false, href: "/tasks/t-o1" },
  ];

  const ahead = (min: number) => new Date(now + min * 60_000).toISOString();

  /* โพสต์หาฟรีแลนซ์: ของฉัน 1 โพสต์ (มีข้อเสนอ 2 ราย) + ของลูกค้าบุคคลทั่วไป 2 โพสต์ (ให้ฉันส่งข้อเสนอในโหมดรับงาน) */
  const jobPosts: JobPost[] = [
    {
      id: "jp-1", requesterId: ME_ID, category: "web", mode: "online",
      title: "ทำเว็บพอร์ตโฟลิโอสำหรับยื่นฝึกงาน",
      detail: "อยากได้เว็บหน้าเดียวโชว์ผลงานโปรเจกต์หุ่นยนต์ 4 ชิ้น มีรูป วิดีโอ และปุ่มดาวน์โหลดเรซูเม่ ใช้ยื่นฝึกงานต้นเดือนหน้า",
      references: "เว็บตัวอย่างที่ชอบ: เว็บพอร์ตแบบเลื่อนหน้าเดียว มีวิดีโอเต็มจอ · มีรูปและคลิปโปรเจกต์ใน Google Drive แล้ว",
      budgetRange: "1k3k", dueDays: 7, status: "open", createdAt: ago(60 * 5), expiresAt: ahead(60 * 24 * 6),
    },
    {
      id: "jp-2", requesterId: "u-jane", category: "design", mode: "online",
      title: "ออกแบบเมนูร้านกาแฟ + โปสเตอร์โปรโมชัน",
      detail: "ร้านกาแฟหน้ามอ ต้องการเมนู A3 2 หน้า (ไทย/อังกฤษ) และโปสเตอร์โปร 1 ชิ้นสำหรับ IG โทนอบอุ่น มีโลโก้ร้านให้แล้ว",
      references: "มีโลโก้ร้าน (AI) และรูปเมนู 12 อย่าง · ชอบโทนน้ำตาลครีมแบบคาเฟ่ญี่ปุ่น",
      budgetRange: "unsure", fixedPrice: 1500, dueDays: 5, status: "open", createdAt: ago(60 * 3), expiresAt: ahead(60 * 24 * 4),
    },
    {
      id: "jp-3", requesterId: "u-art", category: "photo", mode: "onsite", place: "ร้านอุปกรณ์ไอที ซอยประชาอุทิศ 45",
      title: "ถ่ายรูปสินค้า 20 ชิ้นที่ร้าน",
      detail: "ถ่ายสินค้าไอทีพื้นขาวสำหรับลงเว็บ 20 ชิ้น มีโต๊ะและไฟให้ ต้องการไฟล์แต่งสีแล้วภายใน 3 วัน",
      budgetRange: "unsure", dueDays: 3, status: "open", createdAt: ago(60 * 9), expiresAt: ahead(60 * 24 * 2),
    },
    {
      id: "jp-4", requesterId: "u-mint", category: "other", customType: "แต่งหน้า/ทำผม", mode: "onsite", place: "หอพักใกล้ มจธ. บางมด (เช้าวันรับปริญญา)",
      title: "หาช่างแต่งหน้า-ทำผม วันรับปริญญาพี่สาว",
      detail: "แต่งหน้า + ทำผม 1 คน เริ่ม 06:00 น. ลุคธรรมชาติ ผิวแพ้ง่ายนิดหน่อย",
      answers: [{ q: "ขนาดงาน", a: "ครั้งเดียว/ชิ้นเดียว" }, { q: "ต้องการเมื่อไร", a: "ไม่รีบ" }],
      budgetRange: "1k3k", dueDays: 10, status: "open", createdAt: ago(60 * 2), expiresAt: ahead(60 * 24 * 7),
    },
  ];
  const proposals: Proposal[] = [
    { id: "pp-1", jobId: "jp-1", freelancerId: "u-nut", price: 1200, days: 5, revisions: 2, scope: ["เว็บ 1 หน้าเลื่อนยาว", "ผลงาน 4 ชิ้น + วิดีโอ YouTube", "ปุ่มดาวน์โหลดเรซูเม่"], message: "ทำเว็บพอร์ตให้มาหลายคนแล้วครับ ส่งแบบร่างให้ดูภายใน 2 วัน", gigId: "g-web-port", status: "active", createdAt: ago(60 * 4) },
    { id: "pp-2", jobId: "jp-1", freelancerId: "u-ice", price: 1500, days: 4, revisions: 3, scope: ["เว็บ 1 หน้า เปิดในมือถือสวย", "ผลงาน 4 ชิ้น + วิดีโอ", "ตั้งชื่อเว็บ (โดเมนฟรี)", "สอนแก้เองหลังส่งงาน"], milestones: [{ title: "แบบร่าง / ส่วนแรก", percent: 30 }, { title: "งานเสร็จ", percent: 70 }], message: "ส่งแบบร่างให้ดูก่อน ถ้าชอบค่อยทำต่อ แบ่งจ่าย 2 งวดได้ครับ", gigId: "g-web-shop", status: "active", createdAt: ago(60 * 2) },
  ];

  return { users, gigs, quotes, tasks, threads, messages, notifications, jobPosts, proposals };
}
