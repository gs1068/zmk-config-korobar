#include "link_drop.h"

#include <stdbool.h>

static bool is_press(const struct link_event *e, uint8_t key_type) {
    return e->type == key_type && e->value != 0;
}

static bool is_release(const struct link_event *e, uint8_t key_type) {
    return e->type == key_type && e->value == 0;
}

static size_t one(size_t *drop, size_t i) {
    drop[0] = i;
    return 1;
}

size_t link_drop(const struct link_event *queue, size_t n, const struct link_event *incoming,
                 uint8_t rel_type, uint8_t key_type, size_t drop[2]) {
    if (incoming->type == rel_type) {
        return one(drop, LINK_DROP_INCOMING);
    }
    for (size_t i = 0; i < n; i++) {
        if (queue[i].type == rel_type) {
            return one(drop, i);
        }
    }
    for (size_t i = 0; i < n; i++) {
        if (!is_press(&queue[i], key_type)) {
            continue;
        }
        for (size_t j = i + 1; j < n; j++) {
            if (is_release(&queue[j], key_type) && queue[j].code == queue[i].code) {
                drop[0] = i;
                drop[1] = j;
                return 2;
            }
        }
    }
    if (is_press(incoming, key_type)) {
        return one(drop, LINK_DROP_INCOMING);
    }
    for (size_t i = 0; i < n; i++) {
        if (queue[i].type != key_type) {
            return one(drop, i);
        }
    }
    for (size_t i = 0; i < n; i++) {
        if (is_press(&queue[i], key_type)) {
            return one(drop, i);
        }
    }
    return one(drop, n > 0 ? 0 : LINK_DROP_INCOMING);
}
