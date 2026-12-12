import "server-only";

/** เทียบรหัสแบบใช้เวลาเท่ากัน (กันเดารหัสจากเวลาตอบ) */
export function sameSecret(a: string, b: string) {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
