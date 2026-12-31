#include <stdbool.h>

#include <zephyr/kernel.h>

/* src/korobar_settings.c の __weak を置き換える */
bool korobar_link_active(void) { return k_uptime_get() >= 3000; }
