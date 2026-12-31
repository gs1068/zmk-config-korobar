/*
 * 押しているキーの集まりの差（src/hid_forward.c）。 機器に頼らない純粋な関数（tests/unit で試す）。
 */
#pragma once

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

/* code を集まりに足す（0 と重複は足さない）。 cap を超えたら足さずに偽 */
bool key_set_add(uint16_t *set, size_t *n, size_t cap, uint16_t code);

bool key_set_contains(const uint16_t *set, size_t n, uint16_t code);

/* prev から now への差を、離す（pressed=false）を先に、押すを後に cb へ渡す */
void key_set_diff(const uint16_t *prev, size_t n_prev, const uint16_t *now, size_t n_now,
                  void (*cb)(uint16_t code, bool pressed, void *ctx), void *ctx);
