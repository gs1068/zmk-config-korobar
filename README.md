# zmk-config-korobar

KOROBAR（キーボードの手前や分割キーボードの左右の間に置く無線の小型トラックボール）の ZMK ファーム。

- 単体: Bluetooth のトラックボールとして使う（`korobar_standalone.uf2`）
- 連携: 使い手の ZMK 分割キーボードの一部になる（`korobar_peripheral.uf2`）
- USB の受信機: もう 1 枚の XIAO を PC に挿して KOROBAR を受ける（`korobar_dongle.uf2`・KOROBAR には `korobar_peripheral.uf2`）

設計（値と判断）は korobar リポジトリ（`src/kbd/domain/spec/v1/pins.py`・`src/kbd/domain/policy/operation.py`）。

```sh
task build      # build/korobar_standalone.uf2・korobar_peripheral.uf2・korobar_dongle.uf2
task examples   # 連携の例（examples/）のキーボードの側が組めるか
```

GitHub に push すると `.github/workflows/build.yml`（ZMK 本家の build-user-config）が `build.yaml` の組み合わせを組む（未確認）。

## 単体の操作（config/korobar.keymap）

どれも実機では未確認。 値は korobar の `policy/operation.py` の【暫定】に合わせた仮の値で、実機で詰める。

| 操作 | 動き |
|---|---|
| 左クリックを玉を動かさずに 0.4 秒押して離す | ドラッグロック（左ボタンを押したまま・LED 橙）。 次の左クリックで離す。 押している間に玉が動いたらロックしない（もう片方の手で押さえたドラッグ） |
| 手前の側面 左 / 右 | 玉スクロール（LED 青）/ 精密モード（LED 緑・加速なしで 1/3）を切り替える |
| 玉スクロール | 動き出しで縦か横かを決めて固定（縦に寄せる）。 0.3 秒止まると決め直す。 48 カウントで 1 ノッチ |
| 精密モードでつまみ | Ctrl＋ホイール（ズーム） |
| 奥の側面 左を長押し | 押して話す（下） |
| 奥の側面の同時押し（縦置きでは手前の同時押しも） | 設定（LED 紫）。 左右クリック・手前の側面 左 = 接続先 1〜3、手前の側面 右 = 接続先を消す、手前の丸 戻る / 進む = 横置き右手 / 左手、奥の丸 戻る = 縦置き |
| 側面のボタンが 3 秒押されたまま | 離したことにして、指を離すまで無視する（握ったときや縁に当てて置いたとき）。 上面のクリックは対象外 |

置き方は再起動しても残る（settings）。 横置き左手は本体を 180° 回した右手の鏡写し（左右クリックと手前・奥の役割を入れ替え、玉を 180° 回す）。
縦置きは両側とも手前の役割で、玉を時計回りに 90° 回す（立てる向きは未決）。

LED（D10・NFC1・NFC2）は PWM で混色する。 電池が 10 % を切ると 10 秒ごとに赤を短く点ける。 入力が止まって休むと消す。
陰極共通とみて点く向きを決めた。 陽極共通なら `boards/shields/korobar/korobar.dtsi` の `korobar_leds` の極性を
`PWM_POLARITY_INVERTED` にする。 LED の部品・抵抗が決まっていないので、色と明るさは未確認。

### 押して話す（音声入力）

KOROBAR を手に持って、PC やイヤホンのマイクで AI や音声入力に話すため。 奥の側面 左を 0.3 秒より長く押している間、
F18 を押し続ける（短く押すとコピー）。 キーは `config/korobar.keymap` の `PTT_KEY` で変える。

- macOS: 標準の音声入力のショートカットには F18 を割り当てられない。 superwhisper・Wispr Flow など
  「押している間だけ聞く」キーを選べるアプリで F18 を割り当てる
- Windows: 音声入力（Win+H）を使うなら `#define PTT_KEY LG(H)` にする。 Win+H は押すたびに入る／出るなので、
  長押しで聞き始め、もう一度長押しで止める

## 連携: 自分の ZMK 分割キーボードに KOROBAR を足す

KOROBAR に `korobar_peripheral.uf2` を書き、キーボードの zmk-config に 2 行足して組み直す。
キーマップと `.conf` は書き換えない。 キーの配置も変えない（玉・ボタン・つまみは入力の事象として届く）。
分割していない ZMK の無線キーボードも同じ 2 行で受けられる。

`config/west.yml`（モジュールを足す）:

```yaml
    - name: zmk-config-korobar
      remote: <この リポジトリの置き場>
      revision: main
```

`build.yaml`（中央になる側の行に snippet を足す。 分割なら左など中央の半分だけ）:

```yaml
  - board: nice_nano//zmk
    shield: corne_left
    snippet: korobar
```

例は `examples/corne_snippet/`・`examples/unibody_snippet/`（ZMK の出荷時のキーマップのまま）。

### 割り当てを変えたいとき（任意）

snippet の代わりに、キーマップと `.conf` に直接書いてもよい:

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

左クリックの長押しのドラッグロックも中央で動く（ふつうの左クリックにするには `&korobar_left { bindings = <&mkp LCLK>; };`）。
置き方は自分のキーマップのどこかに置いて選ぶ（KOROBAR の側で切り替わり、再起動しても残る）:

```c
&korobar_orient KOROBAR_ORIENT_RIGHT   // LEFT・VERTICAL・NEXT（次へ回す）
```

側面の押されっぱなしの無視と玉の向きは KOROBAR の側で動く。 レイヤーとドラッグロックはキーボードの側の状態なので、
連携では KOROBAR の LED は電池の点滅だけ。 玉スクロールの軸の固定（`korobar,input-processor-axis-snap`）は
キーボードの側の層の設定に合わせて自分で入れる。 押して話すは、入力の事象から hold-tap を動かす（未確認）。

例は `examples/corne/`（ZMK の Corne の出荷時のキーマップに 1 行、`.conf` に 2 行）。

分割していない ZMK の無線キーボードでも受けられる。 `.conf` で分割の中央の役を有効にする
（例は `examples/unibody/`・REVIUNG41）:

```
CONFIG_ZMK_POINTING=y
CONFIG_ZMK_SPLIT=y
CONFIG_ZMK_SPLIT_ROLE_CENTRAL=y
CONFIG_ZMK_SPLIT_BLE_CENTRAL_PERIPHERALS=1
```

## USB の受信機

もう 1 枚の XIAO BLE を PC に挿して受信機にする。 受信機に `korobar_dongle.uf2`、KOROBAR に `korobar_peripheral.uf2` を書く。

- PC からは USB のマウスに見える。 PC の Bluetooth の出来・設定に左右されにくく、受信機を挿し替えれば別の PC へ移せる
- 中は Bluetooth のまま（受信機と KOROBAR のあいだは ZMK の分割と同じ BLE）。 独自の 2.4 GHz の無線ではない
- 受信機の割り当ては `config/korobar_dongle.keymap`（中身は `dts/korobar/central.dtsi` の出荷時のまま）
- 受信機にキーが無いので、置き方は受信機からは選べない。 置き方は KOROBAR の settings に残るので、
  単体のファームで選んでから `korobar_peripheral.uf2` を書けば残る見込み（未確認）
- ZMK のキーボードの左右も同じ受信機につなぐなら `CONFIG_ZMK_SPLIT_BLE_CENTRAL_PERIPHERALS` を上げる
- 実機では未確認

PAW3222 のドライバ（`src/paw3222.c`）は sekigon-gonnoc/zmk-driver-paw3222 の写しに Y の分解能を足したもの（Apache-2.0・`LICENSES/Apache-2.0.txt`）。
