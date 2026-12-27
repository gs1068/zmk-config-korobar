# zmk-config-korobar

KOROBAR（キーボードの手前や分割キーボードの左右の間に置く無線の小型トラックボール）の ZMK ファーム。

- 単体: Bluetooth のトラックボールとして使う（`korobar_standalone.uf2`）。 使い手の ZMK キーボードが
  KOROBAR を受ける設定（下の「連携」の 2 行）なら、書き換えずにキーボードの一部にもなる（実機では未確認）
- 連携（予備）: キーボードの一部としてだけ使う（`korobar_peripheral.uf2`）。 単体のファームの連携を実機で確かめるまで残す
- USB の受信機: もう 1 枚の XIAO を PC に挿して KOROBAR を受ける（`korobar_dongle.uf2`・KOROBAR には `korobar_peripheral.uf2`）

設計（値と判断）は korobar リポジトリ（`src/kbd/domain/spec/v1/pins.py`・`src/kbd/domain/policy/operation.py`）。

```sh
task build      # build/korobar_standalone.uf2・korobar_peripheral.uf2・korobar_dongle.uf2
task examples   # 連携の例（examples/）のキーボードの側が組めるか
task test       # BabbleSim で単体のファーム・キーボード・パソコンを繋いで照合する（tests/ble）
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
| 奥の側面の同時押し（縦置きでは手前の同時押しも） | 設定（LED 紫）。 左右クリック・手前の側面 左 = 接続先 1〜3、手前の側面 右 = 接続先を消す、手前の丸 戻る / 進む = 横置き右手 / 左手、奥の丸 戻る = 縦置き、奥の側面 右 = キーボードとつなぐ（OFF の後）、奥の丸 進む = キーボードとつなぎ直す |
| 設定で左右クリックを同時に 1 秒より長く押して離す | 切る（電源のスイッチの代わり）。 左右クリックの片方で起きる |
| 側面のボタンが 3 秒押されたまま | 離したことにして、指を離すまで無視する（握ったときや縁に当てて置いたとき）。 上面のクリックは対象外 |

置き方は再起動しても残る（settings）。 横置き左手は本体を 180° 回した右手の鏡写し（左右クリックと手前・奥の役割を入れ替え、玉を 180° 回す）。
縦置きは両側とも手前の役割で、玉を時計回りに 90° 回す（立てる向きは未決）。

LED（D10・NFC1・NFC2）は PWM で混色する。 電池が 10 % を切ると 10 秒ごとに赤を短く点ける。 入力が止まって休むと消す。
LED は陽極共通（korobar の回路）なので、極性は `PWM_POLARITY_INVERTED`（ピンを下げると点く）。 寝る前は PWM を
止めてピンを高インピーダンスにし、点きっぱなしにしない。 LED の部品・抵抗が決まっていないので、色と明るさは未確認。

### 切る・寝る・起きる（電源のスイッチは無い）

- 切る: 設定（奥の側面の同時押し）に入り、左右クリックを同時に 1 秒より長く押して離す。 両方の指が離れてから切れる
- 寝る: 1 時間操作が無いと切ったのと同じ状態になる（`config/korobar.conf` の `CONFIG_ZMK_IDLE_SLEEP_TIMEOUT`）。
  USB の電源につながっている間は寝ない（ZMK の決まり）
- 起きる: 上面の左クリックか右クリックを押す。 起きると最初から立ち上がり、前の接続先へつなぎ直す
  （立ち上がるまで押し続けていると、そのクリックがパソコンへ届くかもしれない・未確認）。 側面のボタン・戻る／進む・つまみ・玉では起きない
  （手に持ったり鞄に入れたりして押されても起きない）。 奥の側面 左と手前の側面 左を同時に押したときだけ起きる
- 寝ている間は nRF52840 の System OFF。 無線（パソコンへの HID とキーボード向けの知らせ）は止まり、
  玉のセンサーは Power down にする

仕組み（`src/sleep.c`・`boards/shields/korobar/korobar.dtsi` の `click_waker`）: スイッチはチャーリープレックスで、
線 2（D3）を読むのは左クリック（線 3 から）・右クリック（線 1 から）・手前の側面 左（線 4 から）だけ。 寝る前に
線 1・線 3（D2・D4）を上げ、線 4（D5）は外したままにして、線 2 の上がりで起きる。 ZMK の寝る（操作が無いとき）は
この起こし手を用意しないので、ZMK の soft off（切る）に回している。 連携の周辺のファームも同じ（切る操作は無い）。
どれも実機では未確認（起きるまでの時間・寝ている間の電流・押されたまま寝たときの振る舞い）。

### 押して話す（音声入力）

KOROBAR を手に持って、PC やイヤホンのマイクで AI や音声入力に話すため。 奥の側面 左を 0.3 秒より長く押している間、
F18 を押し続ける（短く押すとコピー）。 キーは `config/korobar.keymap` の `PTT_KEY` で変える。

- macOS: 標準の音声入力のショートカットには F18 を割り当てられない。 superwhisper・Wispr Flow など
  「押している間だけ聞く」キーを選べるアプリで F18 を割り当てる
- Windows: 音声入力（Win+H）を使うなら `#define PTT_KEY LG(H)` にする。 Win+H は押すたびに入る／出るなので、
  長押しで聞き始め、もう一度長押しで止める

## 単体のファームのまま、キーボードの一部になる（実機では未確認）

`korobar_standalone.uf2` は、パソコンへの Bluetooth のマウスのまま、KOROBAR を受けるように組んだ ZMK キーボード
（下の「連携」の 2 行）からも見つかる。 キーボードがつながると玉・ボタン・つまみはキーボードへ回り
（キーボードのキーマップ・レイヤーで動く）、KOROBAR からパソコンへは送らない。 キーボードの電源を切るなどして
離れると、自動でパソコンへのマウスに戻る。 書き換えは要らない。

- 初めて: キーボードに KOROBAR を受ける設定を入れて組み直し、両方の電源を入れる。 KOROBAR はまだ組んだ
  キーボードが無い間、誰にでも見つかるように知らせているので、キーボードが見つけて組む
- つながっている間、KOROBAR のボタンはキーボードへ回るので、KOROBAR の設定（奥の側面の同時押し）には入れない。
  KOROBAR を単体のマウスに戻すには、キーボードのキーマップに `&korobar_link KOROBAR_LINK_OFF` を置いて押す
  （KOROBAR へ届き、離れて知らせるのをやめる。 組は残す）。 またつなぐには KOROBAR の設定で 奥の側面 右
  （`KOROBAR_LINK_ON`）。 キーボードの電源を切っても単体に戻る
- 別のキーボードに替える: キーボードから離れた状態で、KOROBAR の設定の 奥の丸 進む（つなぎ直す・`KOROBAR_LINK_PAIR`）。
  KOROBAR の側のキーボードとの組を消して、また誰にでも見つかるようにする。 前のキーボードの側にも KOROBAR の組が
  残っているので、前のキーボードとまたつなぐときはキーボードの側の組も消す（ZMK の分割の左右を組み直すのと同じ。
  `settings_reset`）
- パソコンの接続先（BT_SEL・BT_CLR）とキーボードの組は別に持つ。 BT_CLR でキーボードの組は消えない

仕組み（`src/split_link.c`）: ZMK の分割の周辺と同じ GATT のサービスを出し、パソコン向けとは別の広告のセット・
別の Bluetooth の識別（アドレス）でキーボードに知らせる。 キーボードは分割の周辺と思ってつなぐ。 置き方
（`&korobar_orient`）もキーボードから届く。 ZMK の分割の内側の約束事に合わせているので、ZMK の版が上がって
分割の通信が変わると、キーボードとつながらなくなるおそれがある（そのときは `korobar_peripheral.uf2` を使う）。

玉・ボタン・つまみは 1 つの input-split（reg 20）で送る。 ZMK の中央は、1 つの周辺に入力の特性が 2 つ以上あると
1 つ目しか購読しない（BabbleSim で確かめた）ので、予備の `korobar_peripheral.uf2` も 1 つにまとめた。

確かめたこと（BabbleSim・`task test`・`tests/ble/`）:

- join: snippet で組んだ ZMK キーボードが単体のファームを見つけて組み、玉の動き・左クリック（キーボードの側の
  ドラッグロック）が届く。 キーボードの `&korobar_orient` が KOROBAR に届いて玉の向きが変わる。 キーボードが
  接続先に入ったのを外す
- standalone: キーボードが無いとき、パソコン役に玉の動きと左クリックが届く
- fallback: パソコン役がキーボードにつながり、KOROBAR の玉とクリックがキーボードを通ってパソコン役に届く。
  つながっている間 KOROBAR は自分の HID の報告を作らず、キーボードの `&korobar_link KOROBAR_LINK_OFF` で離れると
  自分の HID の報告に戻る

実機では、電波の混み具合（パソコンとキーボードに同時につなぐ）・遅れ・電池の持ち・つまみ（模擬が無い）を確かめていない。

## 連携: 自分の ZMK 分割キーボードに KOROBAR を足す

KOROBAR に `korobar_standalone.uf2`（または予備の `korobar_peripheral.uf2`）を書き、キーボードの zmk-config に 2 行足して組み直す。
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

キーマップのどこかに `#define` を書く（snippet でも、下の直接読む書き方でも同じ）。 snippet はキーマップより
後に読まれるので、キーマップに `&korobar_buttons { ... };` と書くとラベルがまだ無くて組めない。 `#define` は
キーマップと snippet が一続きに前処理されるので効く（組めることを確かめた）。

```c
#define KOROBAR_LEFT_BINDING &mkp LCLK                  // 左クリック（出荷時: &korobar_drag・ドラッグロック）
#define KOROBAR_PTT_BINDING &korobar_ptt_ht F19 LC(C)   // 奥の側面 左（長押し / 短く押す。 出荷時 F18 / コピー）
#define KOROBAR_SIDE_BINDINGS <&kp LC(X)>, <&kp LC(A)>, <&kp LC(V)>, <&kp LC(Z)>, <&kp LC(Y)>
                                                        // 手前の側面 左・右、奥の側面 右、奥の丸 戻る・進む
#define KOROBAR_PTT_TAPPING_TERM_MS 300                 // 押して話すの長押しの時間
#define KOROBAR_ACCEL_MIN 330                           // 加速: ゆっくりのときの倍率（×1000）
#define KOROBAR_ACCEL_MAX 570                           //       速いときの倍率（×1000）
#define KOROBAR_ACCEL_SPEED_LOW 1000                    //       その速さ
#define KOROBAR_ACCEL_SPEED_HIGH 3000
```

右クリック・手前の丸 戻る／進むはマウスのボタンのまま。 例は `examples/corne_snippet_custom/`。

#### 層ごとに玉を変える（スクロールの層など）

`KOROBAR_LISTENER_LAYERS` に、KOROBAR の聞き手（`zmk,input-listener`）の層ごとの設定を書く。 その層が
いちばん上で効いている間だけ、玉の動きを変えられる。 例: RAISE（層 2）を押している間、玉でスクロールする
（軸を 1 つに固定し、16 カウントで 1 ノッチ）:

```c
#define KOROBAR_LISTENER_LAYERS                                                              \
    raise_scroll {                                                                           \
        layers = <2>;                                                                        \
        input-processors = <&korobar_snap &zip_xy_to_scroll_mapper &zip_scroll_scaler 1 16>; \
        process-next;                                                                        \
    };

/ {
    korobar_snap: korobar_snap {
        compatible = "korobar,input-processor-axis-snap";
        #input-processor-cells = <0>;
    };
};
```

`process-next` を付ける。 付けないと、その層では基本の `input-processors`（ボタンの割り当てと加速）が飛ばされ、
側面のボタンが効かなくなる。 付けると、層の設定で玉の動きをスクロールに変えたあと、基本の設定でボタンを behavior に
変える（加速は縦横の移動にだけ掛かるので、スクロールには掛からない）。

#### 層ごとにボタンを変える（今はできない・案）

ZMK の聞き手の層ごとの設定では、behavior に変えたボタンを止められない（ZMK の input_listener.c が層の設定の
結果を捨てる）。 層ごとに別の `zmk,input-processor-behaviors` を置くと、基本の割り当てと二重に動くか、
左右クリックがマウスのボタンとしても届く。 そのため層ごとのボタンの割り当ては用意していない。
案: 「いちばん上の層に応じて bindings の中から 1 つ選んで押す」小さな behavior（`&korobar_by_layer` のようなもの。
押したときの層を覚えて同じものを離す）を作り、`KOROBAR_SIDE_BINDINGS` の 1 つに置く。 要るなら作る。

#### snippet を使わずに直接読む

snippet の代わりに、キーマップと `.conf` に直接書いてもよい（`#define` はこの `#include` より前に書く）:

キーマップ（`#include <behaviors.dtsi>` の後）:

```c
#include <korobar/central.dtsi>
```

`.conf`:

```
CONFIG_ZMK_POINTING=y
CONFIG_ZMK_SPLIT_BLE_CENTRAL_PERIPHERALS=2
```

左クリックの長押しのドラッグロックは中央で動く。 置き方は自分のキーマップのどこかに置いて選ぶ（KOROBAR の側で
切り替わり、再起動しても残る）:

```c
&korobar_orient KOROBAR_ORIENT_RIGHT   // LEFT・VERTICAL・NEXT（次へ回す）
```

側面の押されっぱなしの無視と玉の向きは KOROBAR の側で動く。 レイヤーとドラッグロックはキーボードの側の状態なので、
連携では KOROBAR の LED は電池の点滅だけ。 押して話すは、入力の事象から hold-tap を動かす（未確認）。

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
