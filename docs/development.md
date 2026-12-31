# 開発

## 置き場所

```
src/
  korobar.h            部品どうしの受け渡し。 外した部品は static inline の空の関数になる
  korobar_settings.c   KOROBAR だけの設定（custom settings に登録・まとめて残す）
  behavior_*.c         &korobar_* の behavior（共通の決まり文句は behavior_common.h）
  input_processor_*.c  玉とつまみの入力プロセッサ
  kscan_filter.c       置き方でボタンを入れ替える・押されっぱなしを無視する
  split_link.c         キーボードの分割の周辺になる（GATT・広告・組）
  hid_forward.c        つながっている間、HID の報告をキーボードへ回す
  status_led.c sleep.c paw3222.c
  lib/                 機器に頼らない計算（加速の曲線・軸の固定・置き方・キーの差など）。 tests/unit で試す
include/dt-bindings/korobar/   キーマップと C で同じ値（設定の番号・置き方・LED・連携の事象）
dts/bindings/                  devicetree の約束事
web/                           専用の設定ページ（React・three.js）
```

## 検査と試験

| | 何を見るか | 回す所 |
|---|---|---|
| `task check` | C の整形（clang-format 18）・名前と置き場所（`tools/check_repo.py`）・コメント（`tools/check_comments.py`）・ファームとページで同じ設定の値（`tools/check_sync.py`）・Python（ruff）・web の型と Lint と単体試験（vitest）・ピンが korobar の回路と合うか | pre-commit・CI |
| `task check:analyze` | KOROBAR のコードを警告ゼロ（`-Wall -Wextra -Wshadow -Wmissing-prototypes -Werror`）と GCC の静的解析（`-fanalyzer`）で組む | CI |
| `task test:unit` | `src/lib/` の単体試験（ztest・ASAN・UBSAN） | CI |
| `task test:behavior` | パソコンの上の KOROBAR（native_sim）に玉とボタンの模擬を入れ、設定が HID の出力を変えるかをスナップショットで照合（ASAN・UBSAN） | CI |
| `task test:studio` | パソコンの上の KOROBAR に設定ページの読み書きのコードをつなぎ、書く・残る・立ち上げ直す・出荷時に戻すを照合 | CI |
| `task test:web` | 設定ページの見本をブラウザ（Playwright）で操作し、接続先ごとの設定・使う OS・置き方が残るか、出荷時に戻るかを照合 | CI |
| `task examples` | 連携の例（Corne・REVIUNG41・snippet だけ）が組めるか | CI |
| `task test` | BabbleSim で KOROBAR・キーボード・パソコンの無線をつないで照合 | CI |

Claude Code で編集すると、`.claude/settings.json` のフックがその場でコメントと名前の決まりを見る。 決まりの中身は `CLAUDE.md`。

警告を広げてエラーにするのは KOROBAR のコードだけ（`CONFIG_KOROBAR_WERROR`）。 ZMK や他のモジュールの警告では止めない。

初回は `task setup:fork`（KOROBAR を組む ZMK の fork）と `task setup:upstream`（キーボードの側を組む ZMK 本家）。
BabbleSim は `task test:setup`。
