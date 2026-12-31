#pragma once

#include <drivers/behavior.h>
#include <zmk/behavior.h>

static inline int korobar_behavior_noop(struct zmk_behavior_binding *binding,
                                        struct zmk_behavior_binding_event event) {
    return ZMK_BEHAVIOR_OPAQUE;
}

#if IS_ENABLED(CONFIG_ZMK_BEHAVIOR_METADATA)
#define KOROBAR_BEHAVIOR_NO_METADATA                                                               \
    .get_parameter_metadata = zmk_behavior_get_empty_param_metadata,
#else
#define KOROBAR_BEHAVIOR_NO_METADATA
#endif
