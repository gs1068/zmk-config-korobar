/*
 * 状態の LED の点け方（dts/bindings/korobar,status-led.yaml の *-style）。 キーマップの &status_led { … } で変える。
 */
#pragma once

#define KOROBAR_LED_OFF 0   /* 点けない */
#define KOROBAR_LED_ON 1    /* 点けたまま（約 1.5 mA。 電池 150 mAh を約 100 時間で使い切る） */
#define KOROBAR_LED_SLOW 2  /* 0.5 秒ずつ点けて消す */
#define KOROBAR_LED_PULSE 3 /* 2 秒ごとに 0.1 秒だけ点ける（点けたままの約 1/20 の電流） */
