# zmk-config-korobar

KOROBAR（キーボードの手前や分割キーボードの左右の間に置く無線の小型トラックボール）の ZMK ファーム。

- 単体: Bluetooth のトラックボールとして使う（`korobar_standalone.uf2`）
- 連携: 使い手の ZMK 分割キーボードの一部になる（`korobar_peripheral.uf2`）

設計（値と判断）は korobar リポジトリ（`src/kbd/domain/spec/v1/pins.py`・`src/kbd/domain/policy/operation.py`）。

```sh
task build   # build/korobar_standalone.uf2・build/korobar_peripheral.uf2
```

## 連携: 自分の ZMK 分割キーボードに KOROBAR を足す

KOROBAR に `korobar_peripheral.uf2` を書き、キーボードの zmk-config に 4 行足して組み直す。
キーの配置は変えない（玉・ボタン・つまみは入力の事象として届く）。

`config/west.yml`:

```yaml
    - name: zmk-config-korobar
      remote: <この リポジトリの置き場>
      revision: main
```

キーマップ（`#include <behaviors.dtsi>` の後）:

```c
#include <korobar/central.dtsi>
```

`.conf`:

```
CONFIG_ZMK_POINTING=y
CONFIG_ZMK_SPLIT_BLE_CENTRAL_PERIPHERALS=2
```

側面のボタンの割り当ては変えられる:

```c
&korobar_buttons { bindings = <&kp LC(X)>, <&kp LC(A)>, <&kp LC(V)>, <&kp LC(Z)>, <&kp LC(Y)>; };
&korobar_ptt { bindings = <&korobar_ptt_ht F18 LC(C)>; };   // 奥の側面 左: 長押しで押して話す・短く押してコピー
```

例は `examples/corne/`（ZMK の Corne の出荷時のキーマップに 1 行、`.conf` に 2 行）。

分割していない ZMK の無線キーボードでも受けられる。 `.conf` で分割の中央の役を有効にする
（例は `examples/unibody/`・REVIUNG41）:

```
CONFIG_ZMK_POINTING=y
CONFIG_ZMK_SPLIT=y
CONFIG_ZMK_SPLIT_ROLE_CENTRAL=y
CONFIG_ZMK_SPLIT_BLE_CENTRAL_PERIPHERALS=1
```

PAW3222 のドライバ（`src/paw3222.c`）は sekigon-gonnoc/zmk-driver-paw3222 の写しに Y の分解能を足したもの（Apache-2.0・`LICENSES/Apache-2.0.txt`）。
