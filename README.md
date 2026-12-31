# zmk-config-korobar

KOROBAR（キーボードの手前や分割キーボードの左右の間に置く、無線の小型トラックボール）の ZMK ファームと設定ページ。

[![設定ページ](docs/images/settings.png)](https://gs1068.github.io/zmk-config-korobar/?demo)

**設定ページ → https://gs1068.github.io/zmk-config-korobar/** （Chrome / Edge・機器なしで触るなら [見本](https://gs1068.github.io/zmk-config-korobar/?demo)）

- ボタンにどんなキーでもショートカットでも割り当てられる
- 玉とつまみの速さ・加速は無段階
- パソコンに直接つなぐときと、キーボードの子機のときで、別々に設定できる
- 設定は KOROBAR の中に残る

> 実機ではまだ確かめていない。

## ZMK キーボードの子機にする

キーボードの zmk-config に 2 行足すだけ。 キーマップはそのまま。

```yaml
# config/west.yml
    - name: zmk-config-korobar
      url: https://github.com/gs1068/zmk-config-korobar
      revision: main
```

```yaml
# build.yaml（中央になる側に）
    snippet: korobar
```

キーボードの層に合わせて KOROBAR のボタンも変わる。

## 組む

```sh
task setup:fork   # 初回だけ
task build        # build/korobar.uf2・korobar_dongle.uf2
task test         # BabbleSim で KOROBAR・キーボード・パソコンをつないで照合
task check        # 整形・Lint・ピンの照合
```

## もっと詳しく

| | |
|---|---|
| [設定を変える](docs/settings.md) | 設定ページ・DYA Studio・キーボードの層に合わせる |
| [本体の操作](docs/operation.md) | 出荷時の割り当て・LED・切る／寝る／起きる・押して話す |
| [キーボードとつなぐ](docs/keyboard.md) | 子機にする手順と仕組み |
| [USB の受信機](docs/dongle.md) | もう 1 枚の XIAO を受信機にする |

設計は korobar リポジトリ。 PAW3222 のドライバ（`src/paw3222.c`）は sekigon-gonnoc/zmk-driver-paw3222 の写しに手を加えたもの（Apache-2.0・`LICENSES/Apache-2.0.txt`）。 ほかは MIT。
