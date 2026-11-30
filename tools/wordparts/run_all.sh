#!/bin/zsh
# 영어·일본어·중국어·스페인어·인니어 사용자용 단어 칩을 동시에 만들고 앱에 넣어요. 키는 한 번만 묻고 저장하지 않아요.
# 다시 실행하면 안 된 것만 이어서 해요. 언어마다 $8 넘으면 멈춰요.
cd "$(dirname "$0")/../.."
read -s "GEMINI_API_KEY?Gemini API 키 (안 보여요): "; echo
export GEMINI_API_KEY
for l in en ja zh es id; do
  (PARTS_NATIVE=$l python3 -u tools/wordparts/gen_parts.py all > tools/wordparts/log_$l.txt 2>&1; PARTS_NATIVE=$l python3 tools/wordparts/gen_parts.py --apply >> tools/wordparts/log_$l.txt 2>&1; echo "== $l 끝: $(tail -1 tools/wordparts/log_$l.txt)") &
done
wait
unset GEMINI_API_KEY
echo "===== 단어 칩 모두 끝"
