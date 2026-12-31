#pragma once

#include <zephyr/dt-bindings/input/input-event-codes.h>

/* reg は 1 つだけ: ZMK の中央は 1 周辺に入力の特性が 2 つ以上だと 1 つ目しか購読しない（BabbleSim で確認） */
#define KOROBAR_SPLIT_INPUT 20

/* KEY の事象にするのは、KOROBAR が離れたとき ZMK の input-split が押したままの KEY を離すから */
#define KOROBAR_CODE_KEYBOARD 0xE000
#define KOROBAR_CODE_CONSUMER 0xC000
#define KOROBAR_CODE_PAGE_MASK 0xF000
#define KOROBAR_CODE_PRESENT 0xFFF0

#define KOROBAR_KEYBOARD_USAGE_MASK 0x00FF
#define KOROBAR_CONSUMER_USAGE_MASK 0x0FFF
#define KOROBAR_HID_MODIFIER_FIRST 0xE0
