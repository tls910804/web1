import { IN_APP } from '../constants';

/** 파일을 기기에 저장해요. 아이폰 앱은 내려받기가 안 돼서 공유 창(파일에 저장)을 띄워요. 사용자가 창을 닫으면 false */
export async function saveFile(file: File): Promise<boolean> {
  if (IN_APP) {
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if ((e as Error).name === 'AbortError') return false; throw e; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  return true;
}
