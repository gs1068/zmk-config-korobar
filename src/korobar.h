#pragma once

#include <stdbool.h>
#include <stdint.h>

#include <zephyr/sys/util.h>

#if IS_ENABLED(CONFIG_KOROBAR_STATUS_LED)
void korobar_led_drag_lock(bool on);
void korobar_led_count(uint8_t n);
void korobar_led_refresh(void);
void korobar_led_orient(uint8_t orient);
void korobar_led_off(void);
void korobar_led_resume(void);
#else
static inline void korobar_led_drag_lock(bool on) {}
static inline void korobar_led_count(uint8_t n) {}
static inline void korobar_led_refresh(void) {}
static inline void korobar_led_orient(uint8_t orient) {}
static inline void korobar_led_off(void) {}
static inline void korobar_led_resume(void) {}
#endif

bool korobar_kscan_pressed(uint8_t pos);

int korobar_sleep_now(void);

int32_t korobar_setting_get(uint8_t id);
int korobar_setting_set(uint8_t id, int32_t value);
#if IS_ENABLED(CONFIG_KOROBAR_SETTINGS)
void korobar_settings_flush(void);
#else
static inline void korobar_settings_flush(void) {}
#endif
int32_t korobar_profile_get(uint8_t p);
int32_t korobar_profile_step(uint8_t p, int32_t step);
uint8_t korobar_orient_get(void);

bool korobar_link_active(void);

uint8_t korobar_active_host(void);

#if IS_ENABLED(CONFIG_KOROBAR_LINK)
int korobar_link_report(uint8_t reg, uint8_t type, uint16_t code, int32_t value, bool sync);
void korobar_link_pair(void);
void korobar_link_off(void);
void korobar_link_on(void);
#endif

#if IS_ENABLED(CONFIG_KOROBAR_HID_FORWARD)
void korobar_hid_forward_reset(void);
#else
static inline void korobar_hid_forward_reset(void) {}
#endif

#if IS_ENABLED(CONFIG_KOROBAR_BEHAVIOR_DRAG_LOCK)
void korobar_drag_lock_reset(void);
#else
static inline void korobar_drag_lock_reset(void) {}
#endif

#if IS_ENABLED(CONFIG_KOROBAR_BEHAVIOR_FOLLOW_LAYER) && IS_ENABLED(CONFIG_KOROBAR_LINK)
void korobar_follow_layer_link(bool now);
#else
static inline void korobar_follow_layer_link(bool now) {}
#endif

void korobar_layer_sync_present(bool now);
