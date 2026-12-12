// 언어 코드 → { 한국어 원문: 번역 }. 번역이 없는 문구는 영어(없으면 한국어 원문)로 보인다.
// de·fr·pt·ru는 아직 '내 언어'로 고를 수 없어서(NATIVE_LANGS) 앱에 싣지 않아요. 켤 때 여기에 더해요.
import { en } from './en';
import { es } from './es';
import { id } from './id';
import { ja } from './ja';
import { vi } from './vi';
import { zh } from './zh';

export const LOCALES: Record<string, Record<string, string>> = { en, ja, zh, es, vi, id };
