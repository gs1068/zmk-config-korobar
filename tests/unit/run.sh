#!/bin/sh
set -eu
# fork の workspace は Kconfig の警告を出すモジュールを含むので、本家の workspace（/ws）で組む
cd /ws && mkdir -p /ws/build && west zephyr-export > /dev/null
west build -p always -s /src/tests/unit -d /ws/build/unit -b native_sim > /ws/build/unit.log 2>&1 || {
    tail -40 /ws/build/unit.log
    exit 1
}
# native_sim は試験が済んでも止まらないので timeout で止め、終わりの印で判定する
out=$(timeout 60 /ws/build/unit/zephyr/zephyr.exe 2>&1 || true)
echo "$out" | grep -E "^SUITE|FAIL|runtime error|Sanitizer" || true
echo "$out" | grep -q "PROJECT EXECUTION SUCCESSFUL" || exit 1
! echo "$out" | grep -qE "runtime error|AddressSanitizer|FAIL -"
