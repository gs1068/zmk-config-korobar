# zmk-config-korobar

KOROBAR（キーボードの手前や分割キーボードの左右の間に置く無線の小型トラックボール）の ZMK ファーム。

- 単体: Bluetooth のトラックボールとして使う（`korobar_standalone.uf2`）
- 連携: 使い手の ZMK 分割キーボードの一部になる（作成中）

設計（値と判断）は korobar リポジトリ（`src/kbd/domain/spec/v1/pins.py`・`src/kbd/domain/policy/operation.py`）。

```sh
task build   # build/korobar_standalone.uf2
```

PAW3222 のドライバ（`src/paw3222.c`）は sekigon-gonnoc/zmk-driver-paw3222 の写しに Y の分解能を足したもの（Apache-2.0・`LICENSES/Apache-2.0.txt`）。
