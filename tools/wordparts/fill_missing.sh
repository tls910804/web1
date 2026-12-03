#!/bin/zsh
# 비어 있는 단어 칩만 6개 언어 차례로 채우고 앱에 넣어요. 키는 한 번만 묻고 저장하지 않아요.
# 한 언어라도 실패하면 바로 멈춰요 (한도 있는 API에서 재시도로 낭비하지 않게).
cd "$(dirname "$0")/../.."
read -s "GEMINI_API_KEY?Gemini API 키 (안 보여요): "; echo
export GEMINI_API_KEY
for l in ${@:-ko ja zh id es en}; do
  echo "== $l"
  PARTS_NATIVE=$l python3 -u tools/wordparts/gen_parts.py all || { echo "!! $l 에서 멈췄어요"; unset GEMINI_API_KEY; exit 1; }
  PARTS_NATIVE=$l python3 tools/wordparts/gen_parts.py --apply
done
unset GEMINI_API_KEY
echo "===== 단어 칩 채우기 끝"
