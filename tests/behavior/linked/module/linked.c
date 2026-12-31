/* 3 秒からキーボードの子機としてつながっていることにする（src/korobar_settings.c の __weak
 * を置き換える） */
#include <stdbool.h>

#include <zephyr/kernel.h>

bool korobar_link_active(void) { return k_uptime_get() >= 3000; }
