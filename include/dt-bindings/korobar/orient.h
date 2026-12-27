/*
 * 置き方（korobar の policy.operation「置き方の設定」）。 &korobar_orient の引数。
 */
#pragma once

#define KOROBAR_ORIENT_RIGHT 0    /* 横置き・右手（出荷時） */
#define KOROBAR_ORIENT_LEFT 1     /* 横置き・左手（本体を 180° 回す） */
#define KOROBAR_ORIENT_VERTICAL 2 /* 縦置き（本体を 90° 回す） */
#define KOROBAR_ORIENT_COUNT 3
#define KOROBAR_ORIENT_NEXT 0xff  /* 次の置き方へ回す */
