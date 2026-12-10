#!/usr/bin/env bash
# 사용량 추출 단위 시험. 서버에 연결하지 않는다. 사용: bash scripts/test-ingest.sh
set -u
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/py-find.sh"
find_py || exit 1
exec $PY_CMD "$here/../test/test_ingest.py" "$@"
