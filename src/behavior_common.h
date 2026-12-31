/*
 * KOROBAR の behavior に共通の決まり文句。
 */
#pragma once

#include <drivers/behavior.h>
#include <zmk/behavior.h>

/* 押したときだけ働く behavior の「離した」 */
static inline int korobar_behavior_noop(struct zmk_behavior_binding *binding,
                                        struct zmk_behavior_binding_event event) {
    return ZMK_BEHAVIOR_OPAQUE;
}

/* DYA Studio に引数の説明を出さない（引数はキーマップで書く） */
#if IS_ENABLED(CONFIG_ZMK_BEHAVIOR_METADATA)
#define KOROBAR_BEHAVIOR_NO_METADATA                                                               \
    .get_parameter_metadata = zmk_behavior_get_empty_param_metadata,
#else
#define KOROBAR_BEHAVIOR_NO_METADATA
#endif
