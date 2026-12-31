/*
 * 押しているキーの集まりの差（src/lib/key_set.h）。
 */
#include "key_set.h"

bool key_set_contains(const uint16_t *set, size_t n, uint16_t code) {
    for (size_t i = 0; i < n; i++) {
        if (set[i] == code) {
            return true;
        }
    }
    return false;
}

bool key_set_add(uint16_t *set, size_t *n, size_t cap, uint16_t code) {
    if (code == 0 || key_set_contains(set, *n, code)) {
        return true;
    }
    if (*n >= cap) {
        return false;
    }
    set[(*n)++] = code;
    return true;
}

void key_set_diff(const uint16_t *prev, size_t n_prev, const uint16_t *now, size_t n_now,
                  void (*cb)(uint16_t code, bool pressed, void *ctx), void *ctx) {
    for (size_t i = 0; i < n_prev; i++) {
        if (!key_set_contains(now, n_now, prev[i])) {
            cb(prev[i], false, ctx);
        }
    }
    for (size_t i = 0; i < n_now; i++) {
        if (!key_set_contains(prev, n_prev, now[i])) {
            cb(now[i], true, ctx);
        }
    }
}
