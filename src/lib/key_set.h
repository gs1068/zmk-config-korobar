#pragma once

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

bool key_set_add(uint16_t *set, size_t *n, size_t cap, uint16_t code);

bool key_set_contains(const uint16_t *set, size_t n, uint16_t code);

void key_set_diff(const uint16_t *prev, size_t n_prev, const uint16_t *now, size_t n_now,
                  void (*cb)(uint16_t code, bool pressed, void *ctx), void *ctx);
