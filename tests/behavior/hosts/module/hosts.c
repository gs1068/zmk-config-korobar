/* 3 秒から接続先 2、6 秒から接続先 1 に戻したことにする（src/korobar_settings.c の __weak を
 * 置き換える） */
#include <stdint.h>

#include <zephyr/kernel.h>

uint8_t korobar_active_host(void);

uint8_t korobar_active_host(void) {
    const int64_t t = k_uptime_get();
    return t >= 3000 && t < 6000 ? 1 : 0;
}
