# キーボードとつなぐ（実機では未確認）

KOROBAR は、パソコンへの Bluetooth のマウスのまま、KOROBAR を受けるように組んだ ZMK キーボードからも見つかる。
キーボードがつながると、KOROBAR は自分のキーマップで解決した HID の報告（マウスの動き・ボタン・スクロール・キー）を
パソコンへ送らずキーボードへ回し、キーボードがパソコンへ出す。 キーボードの電源を切るなどして離れると、自動で
パソコンへのマウスに戻る。 書き換えは要らない。

キーボードの zmk-config に 2 行足して組み直す（キーマップと `.conf` は書き換えない。 ZMK 本家のキーボードでよい）。
分割していない ZMK の無線キーボードも同じ 2 行で受けられる。

`config/west.yml`（モジュールを足す）:

```yaml
    - name: zmk-config-korobar
      url: https://github.com/gs1068/zmk-config-korobar
      revision: main
```

`build.yaml`（中央になる側の行に snippet を足す。 分割なら左など中央の半分だけ）:

```yaml
  - board: nice_nano//zmk
    shield: corne_left
    snippet: korobar
```

例は `examples/corne_snippet/`・`examples/unibody_snippet/`（ZMK の出荷時のキーマップのまま）。
snippet を使わずに、キーマップに `#include <korobar/central.dtsi>`、`.conf` に `snippets/korobar/korobar.conf` の
中身を書いてもよい（例は `examples/corne/`・`examples/unibody/`）。

- 初めて: 両方の電源を入れる。 KOROBAR はまだ組んだキーボードが無い間、誰にでも見つかるように知らせているので、
  キーボードが見つけて組む
- キーボードのキーマップに置けるもの（KOROBAR へ届く）: `&korobar_orient KOROBAR_ORIENT_RIGHT`（LEFT・VERTICAL・
  NEXT）で置き方、`&korobar_link KOROBAR_LINK_OFF` で KOROBAR を単体のマウスに戻す（離れて知らせるのをやめる。
  組は残す。 またつなぐには KOROBAR の設定の 奥の側面 右・`KOROBAR_LINK_ON`）
- 別のキーボードに替える: キーボードから離れた状態で、KOROBAR の設定の 進む（つなぎ直す・`KOROBAR_LINK_PAIR`）。
  KOROBAR の側のキーボードとの組を消して、また誰にでも見つかるようにする。 前のキーボードの側にも KOROBAR の組が
  残っているので、前のキーボードとまたつなぐときはキーボードの側の組も消す（ZMK の分割の左右を組み直すのと同じ。
  `settings_reset`）
- パソコンの接続先（&korobar_host・BT_CLR）とキーボードの組は別に持つ。 BT_CLR でキーボードの組は消えない

## 仕組み

- つながり（`src/split_link.c`）: ZMK 本家の分割の周辺と同じ GATT のサービスを出し、パソコン向けとは別の広告の
  セット・別の Bluetooth の識別（アドレス）でキーボードに知らせる。 キーボードは分割の周辺と思ってつなぐ。
  約束事（UUID・特性の並び・大きさ）は本家の値を `src/split_link.c` に写して持つ（fork の見出しを読まない）。
  ZMK 本家の版が上がって分割の通信が変わると、キーボードとつながらなくなるおそれがある
- HID の報告を回す（`src/hid_forward.c`）: ZMK が報告を送るところ（`zmk_endpoint_send_report`・
  `zmk_endpoint_send_mouse_report`）をリンカの `--wrap` で包み、つながっている間は報告の差分を入力の事象にして
  1 つの input-split（reg 20）で送る。 約束事は `include/dt-bindings/korobar/inputs.h`:

  | 中身 | 型 | 番号 | 値 |
  |---|---|---|---|
  | マウスのボタン | KEY | `INPUT_BTN_0` + n | 1 押す・0 離す |
  | 移動・スクロール | REL | `REL_X`・`REL_Y`・`REL_WHEEL`・`REL_HWHEEL` | 量 |
  | キー（キーボードのページ・修飾キーを含む） | KEY | `0xE000` \| 用途 | 1・0 |
  | キー（コンシューマーのページ） | KEY | `0xC000` \| 用途（〜0xFFF） | 1・0 |
  | いる印 | KEY | `0xFFF0` | つながっている間 1 |

  KEY にするのは、KOROBAR が離れたとき ZMK の input-split が押したままの KEY を離すから（5 個まで）
- キーボードの側（`dts/korobar/central.dtsi`）: 聞き手（`zmk,input-listener`）がマウスの報告にし、
  `src/input_processor_hid_forward.c` がキーを ZMK のキーの事象にする。 いる印を見て、`src/layer_sync.c` が
  いちばん上の層を `&korobar_klayer`（GLOBAL）で KOROBAR へ送る（層が変わるたび・つながったとき）
- ZMK の中央は、1 つの周辺に入力の特性が 2 つ以上あると 1 つ目しか購読しない（BabbleSim で確かめた）ので、
  全部を 1 つの特性で送る

確かめたこと（BabbleSim・`task test`・`tests/ble/`。 KOROBAR は fork、キーボードとパソコン役は本家で組む）:
`tests/ble/*/snapshot.log` を参照。 実機では、電波の混み具合（パソコンとキーボードに同時につなぐ）・遅れ・
電池の持ち・つまみ（模擬が無い）・DYA Studio での編集を確かめていない。
