# 파이썬 3.8 이상을 찾는다(macOS·Linux는 python3, Windows는 python 또는 py -3인 경우가 많다).
# 찾으면 PY_CMD 에 실행 명령을 담고, 없으면 쉬운 안내를 보여 주고 1을 돌려준다.
# 이 파일은 source 해서 쓴다(직접 실행하지 않는다).
find_py() {
  local c
  for c in "python3" "python" "py -3"; do
    # Windows에는 "python3"라는 이름으로 마이크로소프트 스토어 안내 창만 여는 가짜 명령이 있다. 실제로 3.8 이상인지 실행해서 확인한다.
    if $c -c 'import sys;sys.exit(0 if sys.version_info>=(3,8) else 1)' >/dev/null 2>&1; then
      PY_CMD="$c"
      # 한글이 깨지지 않게 UTF-8로 고정한다(Windows 기본은 cp949 등).
      export PYTHONUTF8=1 PYTHONIOENCODING=utf-8
      return 0
    fi
  done
  echo "오류: 파이썬 3(3.8 이상)이 필요합니다. 아래 주소에서 설치한 뒤 Claude Code를 다시 시작하세요." >&2
  echo "      https://www.python.org/downloads/  (설치 첫 화면에서 'Add python.exe to PATH'를 꼭 체크하세요)" >&2
  return 1
}
