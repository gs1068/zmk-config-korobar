#pragma once

#include <stdbool.h>
#include <stdint.h>

void orient_rel(uint8_t orient, uint16_t rel_x, uint16_t rel_y, uint16_t *code, int32_t *value);

uint8_t orient_role(uint8_t orient, uint8_t pos, const uint8_t *left_hand, const uint8_t *vertical);

bool orient_role_count(uint8_t *count, uint8_t role, bool pressed);
