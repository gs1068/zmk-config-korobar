#pragma once

#include <stdint.h>

static inline uint8_t host_next(int now, uint8_t count) {
    return (uint8_t)((now < 0 || now >= count - 1) ? 0 : now + 1);
}
