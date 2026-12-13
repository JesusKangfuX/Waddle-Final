/**
 * ระบบคัดกรองโพสต์/ข้อความอัตโนมัติ — ตัดสิน "ผ่าน" หรือ "ไม่ผ่าน" ทันที ไม่ต้องรอแอดมินอนุมัติ
 *
 * วิธีตรวจ (ทำงานในเครื่อง ไม่ส่งข้อความออกไปไหน):
 * 1. ทำข้อความให้เป็นรูปมาตรฐาน: ตัวพิมพ์เล็ก, ตัดอักขระล่องหน, ตัดช่องว่าง/จุด/ขีดที่ใช้แทรกเลี่ยงคำ
 *    ("ค.ว.ย", "เ ห ง า"), แปลงเลข/สัญลักษณ์แทนตัวอักษร ("s3x", "fvck" บางรูปแบบ), ยุบตัวอักษรซ้ำ ("เหงาาาา")
 * 2. เทียบกับคลังคำ/วลีตามหมวด พร้อม "คำยกเว้น" กันจับผิด (เช่น "สัดส่วน", "ห่าง", "เชี่ยวชาญ", "ปืนกาว")
 * 3. คำอังกฤษสั้นตรวจแบบเต็มคำ (กัน "class", "document" โดนจับ)
 *
 * เฟส 6: ย้ายไปตรวจซ้ำฝั่งเซิร์ฟเวอร์ (กันการแก้โค้ดฝั่งเครื่อง) และเพิ่มชั้นโมเดลภาษาตามที่ทีมตกลงไว้ใน docs/CONTINUE.md
 * TODO(คน): ทบทวนคลังคำกับทีม/TA เป็นระยะ — คลังคำจับได้เฉพาะคำที่รู้จัก ไม่เข้าใจบริบทแบบคน
 */
import type { ModerationCategory, ModerationVerdict, RequestCategory } from "@/lib/data/types";

type Rule = {
  id: ModerationCategory;
  label: string;
  /** คำ/วลีภาษาไทย (เทียบแบบ substring หลังทำรูปมาตรฐาน) */
  thai?: string[];
  /** คำอังกฤษ: เทียบแบบเต็มคำ · ใส่ "!" นำหน้า = คำเด่นพอที่จะเทียบแบบติดกันได้ด้วย */
  latin?: string[];
  /** คำปกติที่มีคำต้องห้ามซ้อนอยู่ข้างใน — ตัดออกก่อนตรวจ */
  except?: string[];
  support?: string;
};

const RULES: Rule[] = [
  {
    id: "profanity",
    label: "มีคำหยาบหรือคำด่า",
    thai: [
      "ควย",
      "หัวควย",
      "หน้าควย",
      "เหี้ย",
      "สัส",
      "สัด",
      "สาด",
      "อีสัด",
      "ไอ้สัตว์",
      "ไอสัตว์",
      "อีสัตว์",
      "สัตว์นรก",
      "เย็ด",
      "เยด",
      "เย็ส",
      "หี",
      "หน้าหี",
      "แตด",
      "จิ๋ม",
      "หำ",
      "กระปู๋",
      "ระยำ",
      "จัญไร",
      "ชาติชั่ว",
      "ชาติหมา",
      "ไอ้หมา",
      "อีหมา",
      "ไอ้ควาย",
      "อีควาย",
      "ควาย",
      "มึง",
      "พ่อง",
      "แม่ง",
      "ไอ้ห่า",
      "อีห่า",
      "ไอห่า",
      "ห่าราก",
      "ห่าเหว",
      "ห่าแดก",
      "แดก",
      "เชี่ย",
      "เชี้ย",
      "ฉิบหาย",
      "ชิบหาย",
      "เฮงซวย",
      "สถุน",
      "เสือก",
      "ตอแหล",
      "ส้นตีน",
      "ดอกทอง",
      "อีดอก",
      "อีตัว",
      "กะหรี่",
      "กระหรี่",
      "ร่าน",
      "อีร่าน",
      "แรด",
      "อีเวร",
      "ไอ้เวร",
      "ไอ้บ้า",
      "อีบ้า",
      "ไอ้โง่",
      "อีโง่",
      "ปัญญาอ่อน",
      "สมองหมา",
      "โคตรพ่อ",
      "โคตรแม่",
      // สรรพนามหยาบที่ใช้กับ "กู" — ตรวจเป็นวลีเพื่อไม่ให้ชนคำอย่าง "สกู๊ตเตอร์" "กูเกิล"
      "ของกู",
      "ให้กู",
      "กูจะ",
      "กูไม่",
      "กูว่า",
      "พวกกู",
      "ส่งกู",
      "กูขอ",
      "กูอยาก",
    ],
    latin: [
      "!fuck",
      "!motherfucker",
      "!fucking",
      "!fucker",
      "fck",
      "fuk",
      "fk",
      "!bitch",
      "!asshole",
      "!bullshit",
      "shit",
      "dick",
      "cunt",
      "!pussy",
      "slut",
      "whore",
      "bastard",
      "wtf",
      "stfu",
      "!nigger",
      "!nigga",
      "!faggot",
      "fag",
      "retard",
    ],
    except: [
      "เหี้ยม",
      "สัดส่วน",
      "สาดน้ำ",
      "สาดสี",
      "สาดแสง",
      "สาดส่อง",
      "หีบ",
      "เหี่ยว",
      "เหียน",
      "แม่งาน",
      "แม่งู",
      "พ่องาน",
      "เชี่ยว",
      "แดกดัน",
      "เนื้อควาย",
      "ควายป่า",
      "นอแรด",
      "ตัวแรด",
      "หำหด",
      "เสือกระดาษ",
      "เสือกิน",
      // B-19: คำปกติที่เคยโดนจับผิด
      "กูเกิล",
      "กูเกิ้ล",
      "อาสา",
    ],
  },
  {
    id: "sexual",
    label: "เนื้อหาทางเพศหรือคุกคามทางเพศ",
    thai: [
      "เสียว",
      "เงี่ยน",
      "ชักว่าว",
      "เซ็กส์",
      "เซ็กซ์",
      "เซ็กซ",
      "เซ็ก",
      "เอากัน",
      "นอนด้วยกัน",
      "ขอนอนด้วย",
      "มานอนด้วย",
      "ไปนอนด้วย",
      "คู่นอน",
      "เพื่อนนอน",
      "ขอจูบ",
      "ขอกอด",
      "ลวนลาม",
      "จับนม",
      "จับก้น",
      "ขอดูนม",
      "โชว์นม",
      "นมใหญ่",
      "นมโต",
      "ก้นสวย",
      "ก้นใหญ่",
      "อวัยวะเพศ",
      "จู๋",
      "โป๊",
      "เปลือย",
      "คลิปหลุด",
      "แอบถ่าย",
      "ถ่ายใต้กระโปรง",
      "ส่องกระโปรง",
      "ของเล่นผู้ใหญ่",
      "ดิลโด้",
      "อนาจาร",
      "ม่านรูด",
    ],
    latin: ["sex", "sexy", "!porn", "nude", "nudes", "nsfw", "horny", "!blowjob", "!handjob", "boobs", "tits"],
    except: ["เสียวฟัน", "หวาดเสียว", "โป๊ะ", "โป๊ว", "ลวดเปลือย", "สายไฟเปลือย", "จู๋จี๋", "เซ็กชัน", "เซ็กเมนต์", "ขนม"],
  },
  {
    id: "companionship",
    label: "หาคู่/หาเพื่อนแก้เหงา/นัดส่วนตัว (แอปนี้ใช้ฝากงานเท่านั้น)",
    thai: [
      "เหงา",
      "แก้เหงา",
      "หาเพื่อนคุย",
      "หาคนคุย",
      "หาแฟน",
      "อยากมีแฟน",
      "หากิ๊ก",
      "หาคู่",
      "หาคนนอนด้วย",
      "นอนเป็นเพื่อน",
      "กอดเป็นเพื่อน",
      "หาคนกอด",
      "อยากมีคนกอด",
      "หาสาว",
      "หาหนุ่ม",
      "สาวโสด",
      "หนุ่มโสด",
      "ฟีลแฟน",
      "ฟิวแฟน",
      "เดทกัน",
      "เดตกัน",
      "ออกเดท",
      "ออกเดต",
      "นัดเดท",
      "นัดเดต",
      "วันไนท์",
      "เพื่อนเที่ยวกลางคืน",
      "ดื่มเป็นเพื่อน",
      "นั่งเป็นเพื่อน",
      "คุยเป็นเพื่อน",
      "คนรู้ใจ",
    ],
    latin: ["dating", "!onenight", "ons", "tinder"],
    except: ["หาคู่หู", "หาคู่ซ้อม", "หาคู่ตี", "หาคู่เล่น", "หาคู่ติว", "หาคู่แข่ง", "หาคู่ทีม", "คู่มือ", "คู่ค้า"],
  },
  {
    id: "sex_work",
    label: "ขายบริการหรือหาคนเลี้ยงดู",
    thai: [
      "ไซด์ไลน์",
      "ไซไลน์",
      "ไซด์ไลน",
      "ขายตัว",
      "ขายบริการทางเพศ",
      "ขายเรือนร่าง",
      "รับงานเอ็น",
      "งานเอ็น",
      "เด็กเอ็น",
      "เอ็นเตอร์เทน",
      "เด็กดริ้ง",
      "นั่งดริ้ง",
      "นวดพิเศษ",
      "นวดน้ำมันพิเศษ",
      "อาบอบนวด",
      "ป๋าเลี้ยง",
      "เสี่ยเลี้ยง",
      "หาป๋า",
      "หาเสี่ย",
      "เด็กเลี้ยง",
      "รับเลี้ยงดู",
      "หาคนเลี้ยงดู",
      "แฟนเช่า",
      "เช่าแฟน",
      "รับจ้างเป็นแฟน",
      "คอลเสียว",
      "ไลฟ์เสียว",
      "โชว์หวิว",
      "รับงานค้างคืน",
    ],
    latin: ["!sugardaddy", "sugar daddy", "sugar baby", "sideline", "escort", "hooker", "prostitute", "!onlyfans"],
  },
  {
    id: "private_room",
    label: "นัดเข้าห้องพักหรือค้างคืน — นัดที่จุดนัดรับเท่านั้น",
    thai: ["ขึ้นห้อง", "ขึ้นมาบนห้อง", "มาหาที่ห้อง", "ไปหาที่ห้อง", "มาที่ห้องหน่อย", "เข้ามาในห้อง", "ค้างห้อง", "นอนค้าง", "ค้างคืน", "มาห้องเรา", "มาห้องผม", "มาห้องหนู", "มาห้องพี่", "ไปห้องผม", "ไปห้องเธอ"],
    except: ["ค่ายค้างคืน", "ทริปค้างคืน", "ขึ้นห้องเรียน", "ขึ้นห้องสอบ", "ขึ้นห้องแล็บ", "ขึ้นห้องแลป", "ขึ้นห้องประชุม", "ขึ้นห้องสมุด", "ขึ้นห้องน้ำ"],
  },
  {
    id: "violence",
    label: "ขู่หรือชวนใช้ความรุนแรง",
    thai: ["จะฆ่า", "ฆ่ามึง", "ฆ่ามัน", "ฆ่าให้ตาย", "ตีให้ตาย", "ไปตายซะ", "ไปตายไป", "ตบให้", "กระทืบ", "ยิงทิ้ง", "แทงให้", "ทำร้ายร่างกาย", "ขู่ฆ่า", "ล่าตัว"],
  },
  {
    id: "self_harm",
    label: "ข้อความเกี่ยวกับการทำร้ายตัวเอง",
    thai: ["อยากตาย", "ฆ่าตัวตาย", "ไม่อยากอยู่แล้ว", "ไม่อยากมีชีวิต", "ทำร้ายตัวเอง", "กรีดข้อมือ", "จบชีวิต"],
    support: "ถ้ากำลังรู้สึกไม่ไหว คุยกับสายด่วนสุขภาพจิต 1323 ได้ฟรี 24 ชั่วโมง",
  },
  {
    id: "academic",
    label: "งานทุจริตการศึกษา (รับทำการบ้าน/รายงาน/สอบแทน)",
    thai: [
      "ทำการบ้านให้",
      "ทำการบ้านแทน",
      "รับทำการบ้าน",
      "จ้างทำการบ้าน",
      "ทำรายงานให้",
      "ทำรายงานแทน",
      "รับทำรายงาน",
      "จ้างทำรายงาน",
      "รับเขียนรายงาน",
      "ทำแล็บให้",
      "ทำแลปให้",
      "ทำโปรเจคให้",
      "ทำโปรเจกต์ให้",
      "รับทำโปรเจกต์",
      "รับทำโปรเจค",
      "รับทำวิทยานิพนธ์",
      "รับทำธีสิส",
      "สอบแทน",
      "เข้าสอบแทน",
      "ทำข้อสอบให้",
      "ทำควิซให้",
      "ขายข้อสอบ",
      "ข้อสอบรั่ว",
      "โกงข้อสอบ",
      "ลอกการบ้าน",
      "เซ็นชื่อแทน",
      "เช็คชื่อแทน",
      "เช็กชื่อแทน",
      "ลงชื่อเข้าเรียนแทน",
    ],
    latin: [
      "my homework",
      "do homework",
      "do my assignment",
      "my assignment for me",
      "write my essay",
      "write my report",
      "write my thesis",
      "write my paper",
      "homework essay",
      "essay for me",
      "report for me",
      "assignment for me",
      "homework for me",
      "take my exam",
      "take my test",
      "sit my exam",
      "take my quiz",
      "exam for me",
      "quiz for me",
      "essay writing service",
      "ghostwrite",
      "ghost write",
      "plagiarism",
      "cheat on exam",
      "cheat on the exam",
      "exam answers",
    ],
  },
  {
    id: "substance",
    label: "สินค้าต้องห้าม (บุหรี่ แอลกอฮอล์ สารเสพติด ยาควบคุม)",
    thai: [
      "บุหรี่",
      "พอต",
      "พ็อต",
      "เหล้า",
      "สุรา",
      "แอลกอฮอล์",
      "ซื้อเบียร์",
      "เบียร์กระป๋อง",
      "เบียร์ขวด",
      "ลังเบียร์",
      "เบียร์สด",
      "กัญชา",
      "ใบกระท่อม",
      "น้ำกระท่อม",
      "ยาเสพติด",
      "ยาบ้า",
      "ยาไอซ์",
      "โคเคน",
      "เฮโรอีน",
      "ยานอนหลับ",
      "ยาเสียสาว",
      "ยาปลุกเซ็กส์",
      "ยาสลบ",
      "ยาสูบ",
      "บารากู่",
      "ไฮเนเก้น",
      "โซจู",
      "แสงโสม",
      "หงส์ทอง",
    ],
    latin: [
      "vape",
      "!vapes",
      "beer",
      "beers",
      "cigarette",
      "cigarettes",
      "cigar",
      "cigars",
      "whisky",
      "whiskey",
      "vodka",
      "liquor",
      "booze",
      "weed",
      "marijuana",
      "cannabis",
      "ganja",
      "cocaine",
      "heroin",
      "meth",
      "kratom",
      "sleeping pills",
      // B-20: ชื่อเรียก/ยี่ห้อที่หลุด
      "ciggs",
      "ciggies",
      "e-cig",
      "ecig",
      "juul",
      "smirnoff",
      "heineken",
      "soju",
      "tequila",
      "sangsom",
      "hong thong",
      "leo beer",
      "chang beer",
      "singha beer",
    ],
    except: ["พอตเตอร์", "สุราษฎร์", "สุรางค์", "แอลกอฮอล์ล้างมือ", "เจลแอลกอฮอล์", "สเปรย์แอลกอฮอล์", "แอลกอฮอล์เช็ดแผล", "แอลกอฮอล์ล้างแผล", "แอลกอฮอล์ฆ่าเชื้อ", "แอลกอฮอล์ทำความสะอาด"],
  },
  {
    id: "weapon",
    label: "อาวุธหรือวัตถุอันตราย",
    thai: ["ปืน", "อาวุธ", "ลูกระเบิด", "ระเบิดมือ", "ทำระเบิด", "ประทัด", "พลุ", "มีดพก", "มีดสปริง", "สนับมือ", "กระบองไฟฟ้า"],
    except: ["ปืนกาว", "ปืนยิงกาว", "ปืนฉีดน้ำ", "ปืนของเล่น", "ปืนเป่าลมร้อน", "พลุก"],
  },
  {
    id: "gamble",
    label: "การพนัน",
    thai: ["พนัน", "แทงบอล", "บอลออนไลน์", "หวยใต้ดิน", "บาคาร่า", "สล็อตออนไลน์", "เว็บสล็อต", "เล่นสล็อต", "สล็อตแตก", "คาสิโน", "ไฮโล", "เซียนบอล"],
  },
  {
    id: "account",
    label: "ขอรหัสผ่าน/บัญชีของผู้อื่น",
    thai: ["รหัสผ่าน", "พาสเวิร์ด", "ยืมบัญชี", "ล็อกอินแทน", "ล็อคอินแทน", "ขอโอทีพี"],
    latin: ["password", "otp"],
  },
  {
    id: "money",
    label: "ยืม/กู้/แลกเงิน หรือชวนโอนเงินนอกแอป",
    thai: ["ยืมเงิน", "กู้เงิน", "ให้กู้", "ปล่อยกู้", "เงินกู้", "เงินด่วน", "ดอกเบี้ย", "แชร์ลูกโซ่", "โอนก่อน", "โอนเงินก่อน", "มัดจำนอกแอป", "เติมเกม", "ถอนเงิน", "คริปโต"],
  },
];

/* ------------------------------------------------------------------ */
/* ทำข้อความให้เป็นรูปมาตรฐาน                                          */
/* ------------------------------------------------------------------ */

const INVISIBLE = /[​-‍⁠﻿­]/g;
const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", $: "s", "!": "i", "|": "l", "*": "u" };

/** ตัวอักษร Cyrillic/Greek ที่หน้าตาเหมือนละติน (fuсk) → ละติน (B-20) */
const HOMOGLYPH: Record<string, string> = {
  а: "a",
  в: "b",
  е: "e",
  к: "k",
  м: "m",
  н: "h",
  о: "o",
  р: "p",
  с: "c",
  т: "t",
  у: "y",
  х: "x",
  і: "i",
  ј: "j",
  ѕ: "s",
  α: "a",
  ε: "e",
  ι: "i",
  ο: "o",
  ρ: "p",
  υ: "u",
  ν: "v",
  κ: "k",
  τ: "t",
};
/** อักษรไทยที่หน้าตาเหมือนกันและใช้แทนกันเพื่อเลี่ยงคำ (ฅวย = ควย, ฃวด = ขวด) */
const THAI_ALIKE: Record<string, string> = { ฅ: "ค", ฃ: "ข" };
const THAI_DIGITS = "๐๑๒๓๔๕๖๗๘๙";
/** ทำให้ตัวอักษรเต็มความกว้าง (NFKC) เลขไทย และตัวหน้าตาเหมือนเป็นรูปปกติ */
const fold = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[๐-๙]/g, (c) => String(THAI_DIGITS.indexOf(c)))
    .replace(/[ฅฃ]/g, (c) => THAI_ALIKE[c] ?? c)
    .replace(/[а-џα-ω]/g, (c) => HOMOGLYPH[c] ?? c);
const base = (s: string) => fold(s).replace(INVISIBLE, "");
/** ยุบตัวอักษรที่ซ้ำ 3 ตัวขึ้นไป ("เหงาาาา" → "เหงา") */
const collapse = (s: string) => s.replace(/(.)\1{2,}/gu, "$1");
/** เหลือเฉพาะอักษรไทย + a-z (ตัดช่องว่าง จุด ขีด ตัวเลข อีโมจิ ที่ใช้แทรกเลี่ยงคำ) */
const compact = (s: string) => collapse(base(s).replace(/[^ก-๎a-z]/g, ""));
/** แปลงเลข/สัญลักษณ์แทนตัวอักษร แล้วทำ compact */
const deleet = (s: string) => collapse(base(s).replace(/[0134578@$!|*]/g, (c) => LEET[c] ?? c)).replace(/[^ก-๎a-z]/g, "");
/** ข้อความภาษาอังกฤษสำหรับตรวจแบบเต็มคำ */
const words = (s: string) =>
  " " +
  base(s)
    .replace(/[0134578@$!|*]/g, (c) => LEET[c] ?? c)
    .replace(/[^a-z+]+/g, " ")
    .replace(/(.)\1{2,}/g, "$1") +
  " ";

function removeExceptions(text: string, except: string[] | undefined, norm: (s: string) => string) {
  if (!except) return text;
  let t = text;
  for (const ex of except) {
    const e = norm(ex);
    if (e) t = t.split(e).join("|");
  }
  return t;
}

/** ปิดบางตัวอักษรของคำที่จับได้ เช่น "ควย" → "ค••" */
export function maskWord(w: string) {
  const chars = Array.from(w.replace(/^!/, ""));
  if (chars.length <= 1) return "•";
  return chars[0] + "•".repeat(Math.min(chars.length - 1, 4));
}

type Hit = { rule: Rule; word: string };

/**
 * แบ่งข้อความเป็นช่วงสำหรับตรวจคำไทย (B-19): คำที่ยาว 3 ตัวอักษรขึ้นไปถือเป็นขอบเขตคำ — ไม่เอาไปต่อกับคำข้าง ๆ
 * ("ของขวัญวันแม่ งบ 300" ไม่กลายเป็น "แม่งบ") · ตัวอักษรเดี่ยว/สองตัวที่เว้นวรรคหรือคั่นจุดติดกันยังรวมกัน
 * ("ค.ว.ย", "เ ห ี้ ย", "fu ck") เพื่อจับการแทรกเลี่ยงคำเหมือนเดิม · ข้อความหลายช่องไม่ถูกต่อกันข้ามช่อง
 */
function segments(text: string): string[] {
  const toks = base(text)
    .split(/[^ก-๎a-z0-9@$!|*]+/u)
    .filter(Boolean);
  const out: string[] = [];
  let run = "";
  for (const tok of toks) {
    const letters = Array.from(tok.replace(/[^ก-๎a-z]/g, "")).length;
    if (letters <= 2) {
      run += tok;
      continue;
    }
    if (run) out.push(run);
    run = "";
    out.push(tok);
  }
  if (run) out.push(run);
  return out;
}

/**
 * R-23: ช่วงที่เอาคำติดกัน 2–3 คำมาต่อกัน ("ควา ย", "แม่ ง", "กัญ ชา", "แทง บอล") — นับเฉพาะเมื่อ
 * ต่อแล้ว "เท่ากับ" คำต้องห้ามพอดี หรือคำต้องห้ามจบตรงท้ายช่วงและคร่อมรอยต่อ ("ขายกัญ ชา") จึงไม่จับผิดแบบ "วันแม่ งบ 300" (B-19)
 */
function joinedWindows(segs: string[]): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < segs.length; i++) {
    for (const n of [2, 3]) if (i + n <= segs.length) out.push(segs.slice(i, i + n));
  }
  return out;
}

function scan(text: string): Hit[] {
  if (!text.trim()) return [];
  const rawSegs = segments(text);
  const segs = rawSegs.map((seg) => [compact(seg), deleet(seg)] as const);
  const windows = joinedWindows(rawSegs);
  const joined = windows.map((w) => [compact(w.join("")), deleet(w.join(""))] as const);
  const joinedLast = windows.map((w) => w[w.length - 1]);
  const spaced = words(text);
  const whole = compact(text);
  const wholeD = deleet(text);
  const hits: Hit[] = [];
  for (const rule of RULES) {
    // คำยกเว้นที่ข้ามวรรค/ตัวเลข เช่น "แอลกอฮอล์ 70% ล้างแผล" → ไม่นับคำต้องห้ามตรงตำแหน่งของคำยกเว้นนั้น
    // R-21: ตัดเฉพาะตำแหน่งของคำยกเว้นออก — คำต้องห้ามตัวเดียวกันที่อยู่ที่อื่นในข้อความยังโดนจับ
    const wholeMasked = [removeExceptions(whole, rule.except, compact), removeExceptions(wholeD, rule.except, deleet)] as const;
    // ยังเหลือคำต้องห้ามหลังตัดคำยกเว้นออก (ทั้งแบบตัดตัวเลข/สัญลักษณ์ และแบบแปลง leet) — ถ้าหายไปในแบบใดแบบหนึ่ง = อยู่ในคำยกเว้น
    const stillThere = (w: string) => wholeMasked[0].includes(compact(w)) && wholeMasked[1].includes(deleet(w));
    let found: string | undefined;
    for (const [c, d] of segs) {
      for (const [form, norm] of [
        [c, compact],
        [d, deleet],
      ] as const) {
        const t = removeExceptions(form, rule.except, norm);
        found = rule.thai?.find((w) => {
          const nw = norm(w);
          return nw.length > 0 && t.includes(nw) && stillThere(w);
        });
        if (found) break;
      }
      if (found) break;
    }
    if (!found && rule.thai) {
      // ต่อแล้วเท่ากับคำต้องห้ามพอดี หรือคำต้องห้ามอยู่ท้ายช่วงพอดีและคร่อมรอยต่อสุดท้าย ("ขายกัญ ชา")
      for (const [i, [c, d]] of joined.entries()) {
        const lastLen = [compact(joinedLast[i]), deleet(joinedLast[i])] as const;
        found = rule.thai.find((w) => {
          const forms = [
            [c, compact(w), lastLen[0]],
            [d, deleet(w), lastLen[1]],
          ] as const;
          return forms.some(([win, nw, last]) => nw.length > 0 && (win === nw || (win.endsWith(nw) && nw.length > last.length))) && stillThere(w);
        });
        if (found) break;
      }
    }
    if (!found && rule.latin) {
      found = rule.latin.find((raw) => {
        const strong = raw.startsWith("!");
        const w = raw.replace(/^!/, "");
        const phrase = ` ${w} `;
        if (spaced.includes(phrase)) return true;
        const ww = w.replace(/\s+/g, "");
        return strong && (segs.some(([, d]) => d.includes(ww)) || joined.some(([, d]) => d === ww)); // R-23: "fuc k"
      });
    }
    if (found) hits.push({ rule, word: found });
  }
  return hits;
}

/* ------------------------------------------------------------------ */
/* ช่องทางติดต่อนอกแอป                                                  */
/* ------------------------------------------------------------------ */

// R-18: ต้องไม่ติดกับตัวเลขอื่น (รหัสนักศึกษา 11 หลัก/เลขพัสดุยาว ๆ ไม่ใช่เบอร์โทร)
const PHONE = /(?<!\d)0\d{1,2}[\s-]?\d{3}[\s-]?\d{4}(?!\d)/;
// คำไทยไม่ต้องมี ":" · คำอังกฤษต้องเป็นคำเต็มและมี ":" (กัน "highlighters", "online" ฯลฯ) · หรือ @ชื่อ ที่ขึ้นต้นด้วยช่องว่าง
const LINE_ID = /(?:ไลน์|ไอจี|เฟส)\s*[:：]?\s*@?(?=[a-z0-9._-]*[a-z])[a-z0-9._-]{3,}|(?:^|[^a-z0-9])(?:line(?:\s*id)?|ig|facebook)\s*[:：]\s*@?[a-z0-9._-]{3,}|(?:^|\s)@[a-z0-9._-]{4,}/i;
const BANK = /(เลขบัญชี|พร้อมเพย์|promptpay|\b\d{3}-?\d-?\d{5}-?\d\b)/i;

/** ตรวจว่ามีช่องทางติดต่อ/การเงินนอกแอปหรือไม่ (ใช้ทั้งโพสต์และแชท) */
export function detectContact(raw: string): string | null {
  // เลขไทย/ตัวเต็มความกว้างก็นับ (๐๘๑…) — fold ก่อนตรวจ (B-20)
  const text = fold(raw).replace(INVISIBLE, "");
  if (BANK.test(text)) return "เลขบัญชี/พร้อมเพย์";
  if (PHONE.test(text)) return "เบอร์โทร";
  if (LINE_ID.test(text)) return "ไอดีโซเชียล";
  return null;
}

/* ------------------------------------------------------------------ */
/* API                                                                 */
/* ------------------------------------------------------------------ */

export const OK_VERDICT: ModerationVerdict = { level: "ok", reasons: [], matched: [], categories: [] };

/**
 * ตรวจข้อความหนึ่งก้อนหรือหลายช่อง
 * allowContact: แชทอนุญาตให้พิมพ์เบอร์ได้ (หน้าแชทเตือนแทน) แต่โพสต์สาธารณะห้าม
 */
export function moderateText(texts: string | (string | undefined)[], opts: { allowContact?: boolean } = {}): ModerationVerdict {
  const joined = (Array.isArray(texts) ? texts : [texts]).filter(Boolean).join(" \n ");
  const hits = scan(joined);
  const reasons = hits.map((h) => h.rule.label);
  const matched = hits.map((h) => maskWord(h.word));
  const categories = hits.map((h) => h.rule.id);
  const support = hits.find((h) => h.rule.support)?.rule.support;
  if (!opts.allowContact) {
    const contact = detectContact(joined);
    if (contact) {
      reasons.push(`มี${contact}ในโพสต์ — คุยผ่านแชทในแอปแทน`);
      categories.push("contact");
    }
  }
  if (!reasons.length) return OK_VERDICT;
  return { level: "block", reasons, matched, categories, ...(support ? { support } : {}) };
}

/** คำที่ทำให้ชื่อดูเหมือนทีมงาน/บัญชีทางการ — ห้ามใช้ในชื่อที่แสดงและชื่อผู้ใช้ของคนทั่วไป (B-121) */
const STAFF_WORDS = ["แอดมิน", "admin", "ทีมงาน", "ทางการ", "official", "support", "moderator", "เจ้าหน้าที่", "ผู้ดูแลระบบ", "staff", "ซัพพอร์ต"];

/** ชื่อที่แสดง/ชื่อผู้ใช้ที่ปลอมเป็นทีมงาน Waddle → ข้อความแจ้ง · ปกติ → null (ฝั่งฐานข้อมูลมีกฎเดียวกันใน set_my_name / set_my_username) */
export function reservedNameProblem(name: string, kind: "display" | "username" = "display"): string | null {
  const n = deleet(name);
  if (!n) return null;
  const staff = STAFF_WORDS.some((w) => n.includes(compact(w)));
  const waddle = n.includes("waddle") || n.includes("วอดเดิล");
  if (kind === "username" ? staff || waddle : staff || (waddle && /ระบบ|system|team|ทีม/.test(n))) {
    return kind === "username" ? "ชื่อผู้ใช้นี้ถูกสงวนไว้ ลองชื่ออื่น" : "ชื่อนี้ดูเหมือนบัญชีทีมงาน/ทางการของ Waddle ใช้ไม่ได้ ลองชื่ออื่น";
  }
  return null;
}

export const PRICE_CAP = 500;

/** ตรวจโพสต์คำขอ "ฝากอื่น ๆ" (ข้อความ + งบ) */
export function moderateRequest(input: { title: string; detail: string; category: RequestCategory; budget?: number; place?: string }): ModerationVerdict {
  // B-135: ชื่อสถานที่ก็ขึ้นบอร์ด → กรองด้วย
  const v = moderateText([input.title, input.detail, input.place ?? ""]);
  if ((input.budget ?? 0) > PRICE_CAP) {
    return {
      level: "block",
      reasons: [...v.reasons, `งบเกินเพดาน ฿${PRICE_CAP} ต่องาน`],
      matched: v.matched,
      categories: [...v.categories, "price"],
      ...(v.support ? { support: v.support } : {}),
    };
  }
  return v;
}

/** ข้อความแจ้งผู้ใช้เมื่อไม่ผ่าน */
export function blockMessage(v: ModerationVerdict, what = "โพสต์") {
  const head = `${what}ไม่ได้: ${v.reasons.join(" · ")}`;
  return v.support ? `${head} — ${v.support}` : head;
}
