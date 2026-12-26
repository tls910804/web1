const MIN = 14; // 그룹방은 만 14세부터

/** 생년월일(YYYY-MM-DD)로 만 14세가 되는 때. 있을 수 없는 날짜(앞날, 3년 안, 120년 전)면 null */
export function opensAt(birth: string, now = Date.now()): number | null {
  const [, y, m, d] = (/^(\d{4})-(\d\d)-(\d\d)$/.exec(birth) ?? []).map(Number), t = new Date(y, m - 1, d);
  if (!y || t.getMonth() !== m - 1 || t.getDate() !== d) return null;
  const years = (now - t.getTime()) / (365.25 * 864e5);
  return years < 3 || years > 120 ? null : new Date(y + MIN, m - 1, d).getTime();
}
