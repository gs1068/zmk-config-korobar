#include <stdint.h>

#include <zephyr/kernel.h>

/* src/korobar_settings.c の __weak を置き換える */
uint8_t korobar_active_host(void);

uint8_t korobar_active_host(void) {
    const int64_t t = k_uptime_get();
    return t >= 3000 && t < 6000 ? 1 : 0;
}
