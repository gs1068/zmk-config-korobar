/*
 * 接続先を次へ（src/behavior_host_next.c）。 機器に頼らない純粋な関数（tests/unit で試す）。
 */
#pragma once

#include <stdint.h>

/* 今の接続先 now（0 始まり・負は無し）の次。 count 個を回り、範囲の外からは 0 へ */
static inline uint8_t host_next(int now, uint8_t count) {
    return (uint8_t)((now < 0 || now >= count - 1) ? 0 : now + 1);
}
