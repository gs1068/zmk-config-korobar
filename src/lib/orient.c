/*
 * 置き方の変換（src/lib/orient.h）。
 */
#include "orient.h"

#include <dt-bindings/korobar/orient.h>

void orient_rel(uint8_t orient, uint16_t rel_x, uint16_t rel_y, uint16_t *code, int32_t *value) {
    switch (orient) {
    case KOROBAR_ORIENT_LEFT:
        *value = -*value;
        break;
    case KOROBAR_ORIENT_VERTICAL:
        if (*code == rel_x) {
            *code = rel_y;
        } else {
            *code = rel_x;
            *value = -*value;
        }
        break;
    default:
        break;
    }
}

uint8_t orient_role(uint8_t orient, uint8_t pos, const uint8_t *left_hand,
                    const uint8_t *vertical) {
    switch (orient) {
    case KOROBAR_ORIENT_LEFT:
        return left_hand[pos];
    case KOROBAR_ORIENT_VERTICAL:
        return vertical[pos];
    default:
        return pos;
    }
}

bool orient_role_count(uint8_t *count, uint8_t role, bool pressed) {
    if (pressed) {
        return count[role]++ == 0;
    }
    if (count[role] == 0) {
        return false; /* 押していない役割の離す（数えずに捨てる） */
    }
    return --count[role] == 0;
}
