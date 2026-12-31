#pragma once

#include <stddef.h>
#include <stdint.h>

struct link_event {
    uint8_t type;
    uint16_t code;
    uint32_t value;
};

#define LINK_DROP_INCOMING SIZE_MAX

/* 離すは最後まで捨てない（捨てるとキーボードで押されたままになる） */
size_t link_drop(const struct link_event *queue, size_t n, const struct link_event *incoming,
                 uint8_t rel_type, uint8_t key_type, size_t drop[2]);
