# zmk-config-korobar

KOROBAR（キーボードの手前や分割キーボードの左右の間に置く無線の小型トラックボール）の ZMK ファーム。

- KOROBAR（`korobar.uf2`）: Bluetooth のトラックボール。 KOROBAR を受けるように組んだ ZMK キーボード
  （下の「キーボードとつなぐ」の 2 行）があれば、書き換えずにキーボードの一部にもなる（実機では未確認）
- USB の受信機（`korobar_dongle.uf2`）: もう 1 枚の XIAO を PC に挿して KOROBAR を受ける

KOROBAR の設定（ボタンの割り当て・玉とつまみの速さと加速・置き方・LED）は KOROBAR の中にあり、専用の設定ページ（`web/`）か
DYA Studio で変える。 割り当てと速さは、直接つないだときとキーボードの子機のときで別々に持てる。 キーボードの側に KOROBAR の設定は無い。

設計（値と判断）は korobar リポジトリ（`src/kbd/domain/spec/v1/pins.py`・`src/kbd/domain/policy/operation.py`）。

```sh
task setup:fork  # 初回だけ。 KOROBAR 用の ZMK の fork を Docker のボリュームに用意する（数 GB）
task build       # build/korobar.uf2（fork）・korobar_dongle.uf2（本家）
task examples    # キーボードの側の例（examples/）が ZMK 本家で組めるか
task check:hw    # ピンとスイッチの組が korobar の回路（pins.py）と合っているか
task test        # BabbleSim で KOROBAR（fork）・キーボード（本家）・パソコンを繋いで照合する（tests/ble）
```

KOROBAR のファームは DYA Studio に対応した ZMK の fork（cormoran/zmk の main+dya・`config/west.yml`・
zmk-config-aun44 と同じ版）で組む。 キーボードの側（`snippets/korobar`・`dts/korobar/central.dtsi`・
`src/input_processor_hid_forward.c`・`src/layer_sync.c`）は ZMK 本家で組めるように保つ。

GitHub に push すると `.github/workflows/build.yml` が `build.yaml` の組み合わせを組む（未確認）。

## KOROBAR の設定を変える（専用の設定ページ）

`web/` は KOROBAR 専用の設定ページ（Vite・React・three.js の静的なサイト）。 Chrome / Edge で開き、KOROBAR に USB か
Bluetooth でつなぐ。 3D の本体の上でボタン・玉・つまみを選び、その場で変えると KOROBAR の中に残る。

```sh
cd web && npm install
npm run dev     # http://localhost:5173/ （?demo で機器なしの見本）
npm run check   # 型・ESLint・stylelint・Prettier・未使用の検査
```

| 変えられるもの | 中身 |
|---|---|
| 割り当て | ボタンごとに、キー（全キー・修飾キーとの組み合わせ）・ショートカット（Mac / Windows）・マウス・メディア・層・接続・ファームの全 behavior |
| 玉 | 速さ 25〜400 %・加速の強さ 0〜100 %・精密モードの速さ 10〜100 %（無段階） |
| つまみ | 加速の強さ 0〜100 % |
| 左クリック | ドラッグロックに入る長押しの時間 200〜1000 ms |
| 本体 | 置き方・状態の LED |

- 「つなぎ方」を **直接** と **キーボードの子機** で切り替える。 速さと加速は別々に残り（`include/dt-bindings/korobar/settings.h`）、
  割り当ては直接が層 0（基本）、キーボードの子機が層 1（KB接続時・キーボードとつながっている間だけ効く）に入る。
  層 1 の「直接と同じ」（&trans）は層 0 の割り当てが効く
- 設定は ZMK の派生版の custom settings に「korobar」の名前で載る（`src/korobar_settings.c`）。 DYA Studio の設定の欄にも出る
- 設定の層でつまみを回すと、いまのつなぎ方の加速が 10 % ずつ変わる（`&korobar_set KOROBAR_P_ACCEL KOROBAR_SET_UP`・LED が強さに応じて 1〜5 回点滅）

## KOROBAR の設定を変える（DYA Studio）

[DYA Studio](https://studio.dya.cormoran.works/) を Chrome / Edge で開き、KOROBAR に USB か Bluetooth でつなぐ。
その場で変えられ、KOROBAR の中に残る。 組み直し・書き直しは要らない。 編集のロックは切ってある。

| 欄 | 変えられるもの |
|---|---|
| キーマップ | ボタンの割り当て・層・コンボ・マクロ・つまみ（層ごと） |
| 入力（玉） | カーソルの速さ（mouse）・玉スクロールの速さと向き・軸の固定・効く層（scroll） |
| 接続 | パソコンの接続先の名前・切り替え・消去 |
| 設定 | 寝るまでの時間など |

- Bluetooth でつなぐときは、KOROBAR をそのパソコンの接続先にしておく（キーボードとつながったままでもよい）
- 単体でもキーボードとつながっていても、KOROBAR は自分のキーマップで解決する。 &kp LC(C) のようなキーも、
  マウスのボタン・玉・つまみのスクロールも、つながっている間はキーボードを通ってパソコンへ届く
- ファームの出荷時の値は `config/korobar.keymap` と `boards/shields/korobar/korobar.overlay`。 DYA Studio で変えた
  値は KOROBAR の中だけに残り、このリポジトリには戻らない。 「すべての設定をリセット」でファームの値に戻る

### キーボードの層に合わせる

つながっている間、KOROBAR の層 1（KB接続時）が効き、キーボードのいちばん上の層の番号 n が KOROBAR に届いて、
KOROBAR の層 n + 1（KB1〜KB4 = 層 2〜5）が効く。
出荷時は層 1〜5 を全部 &trans にしてあるので何も変わらない。 DYA Studio で KOROBAR の層 2〜5 に割り当てを置くと、
キーボードの層ごとに KOROBAR のボタンが変わる（例: キーボードの LOWER（層 1）を押している間、側面のボタンを
コピー・貼り付けにする）。 玉を層でスクロールにするには、DYA Studio の scroll の効く層にその番号を足す。

- KOROBAR の層 0 は基本、1 は KB接続時、2〜5 はキーボードの層 1〜4、6〜8 は KOROBAR の自分の層（玉スクロール・精密・設定）。
  自分の層は番号が大きいので、合わせた層の上に重なる
- キーボードの層 5 以上と層 0 では、合わせた層を外す。 単体のときは合わせない（自分の層だけ）
- キーボードの層が変わってから KOROBAR に届くまで、接続の間隔と待ち（キーボードが決める・7.5 ms × 最大 30 回）の
  分だけ遅れる。 層のキーを押してすぐ KOROBAR のボタンを押すと、前の層で解決されることがある（未確認）

### できないこと

- キーボードの層の中で KOROBAR のボタンを個別に決める（キーボードのキーマップに KOROBAR のボタンの割り当てを書く）
  ことはできない。 層の番号を合わせて、KOROBAR の同じ番号の層で決める
- キーボードの層の順番が変わると、合わせる番号も変わる（番号で合わせる）
- キーボードの側の機能（キーボードの auto-mouse の層など）は、KOROBAR から届いたマウスの報告でも動くが、
  キーボードの設定による

## 単体の操作（config/korobar.keymap・出荷時）

どれも実機では未確認。 値は korobar の `policy/operation.py` の【暫定】に合わせた仮の値で、実機で詰める。

| 操作 | 動き |
|---|---|
| 左クリックを玉を動かさずに 0.4 秒押して離す | ドラッグロック（左ボタンを押したまま・LED が 2 秒ごとに光る）。 次の左クリックで離す。 押している間に玉が動いたらロックしない（もう片方の手で押さえたドラッグ） |
| 手前の側面 左 / 右 | 玉スクロール / 精密モード（どちらも LED が 2 秒ごとに光る・精密は加速なしで玉の速さの 33 %）を切り替える |
| 玉スクロール | 縦に寄せて軸を固定する。 48 カウントで 1 ノッチ（DYA Studio の scroll で変える） |
| 精密モードでつまみ | Ctrl＋ホイール（ズーム） |
| 奥の側面 左 / 右 | コピー / 貼り付け |
| 奥の側面 左を長押し | 押して話す（下） |
| 手前の側面の右寄り / 奥の側面の右寄り | 進む / 戻る |
| 奥の側面の同時押し（縦置きでは手前の同時押しも） | 設定（LED ゆっくり点滅）。 左右クリック・手前の側面 左 = 接続先 1〜3、手前の側面 右 = 接続先を消す、戻る = 置き方を 横置き右手 → 左手 → 縦置き の順に回す（LED がその番号の数だけ点滅）、奥の側面 右 = キーボードとつなぐ（OFF の後）、進む = キーボードとつなぎ直す |
| 設定で左右クリックを同時に 1 秒より長く押して離す | 切る（電源のスイッチの代わり）。 左右クリックの片方で起きる |
| 側面のボタンが 3 秒押されたまま | 離したことにして、指を離すまで無視する（握ったときや縁に当てて置いたとき）。 上面のクリックは対象外 |

キーボードとつながっていても同じ（設定の層も使える）。 置き方は再起動しても残る（settings）。 横置き左手は本体を
180° 回した右手の鏡写し（左右クリックと手前・奥の役割を入れ替え、玉を 180° 回す）。 縦置きは側面のボタンが両側とも手前の役割で（戻る／進むはそのまま）、
玉を時計回りに 90° 回す（縦置きの操作は korobar で未決）。

LED は手前の長い側面の窓の赤 1 個（D10・ピンを上げると点く・約 1.5 mA）。 割り当ては korobar で未決なので仮:

| 状態 | 点け方（出荷時） |
|---|---|
| ドラッグロック・玉スクロール・精密モードの間 | 2 秒ごとに 0.1 秒点ける |
| 設定の層にいる間 | 0.5 秒ずつ点滅 |
| 接続先 1〜3 を選んだ・置き方を変えた（右手 1・左手 2・縦置き 3） | その数だけ点滅 |
| 電池が 10 % を切った | 10 秒ごとに 1 回短く点ける（充電中は点けない） |
| 充電中（XIAO の充電 IC の CHG・P0.17） | 点けたまま（ほかの状態が無いとき）。 満ちたら消える |

上にある状態ほど先に出す（数の点滅は続く状態を止めて割り込む）。 入力が止まって休むと、充電中のほかは消す。
寝る前に消す（System OFF でもピンの出力が残るので）。 点け方はキーマップで変えられる:

```dts
#include <dt-bindings/korobar/led.h>
&status_led { scroll-style = <KOROBAR_LED_ON>; };  /* OFF・ON・SLOW・PULSE（2 秒ごとに 0.1 秒） */
```

電池で動く間は点けたままにしない（150 mAh を約 100 時間で使い切る・korobar の `spec.status_led` の LED_DECISION）。
充電中は USB の電源なので点けたまま。 点滅の長さは実機で詰める（未確認）。

### 切る・寝る・起きる（電源のスイッチは無い）

- 切る: 設定（奥の側面の同時押し）に入り、左右クリックを同時に 1 秒より長く押して離す。 両方の指が離れてから切れる
- 寝る: 1 時間操作が無いと切ったのと同じ状態になる（`config/korobar.conf`・DYA Studio の設定でも変えられる）。
  USB の電源につながっている間は寝ない（ZMK の決まり）
- 起きる: 上面の左クリックか右クリックを押す。 起きると最初から立ち上がり、前の接続先へつなぎ直す
  （立ち上がるまで押し続けていると、そのクリックがパソコンへ届くかもしれない・未確認）。 側面のボタン・戻る／進む・
  つまみ・玉では起きない（手に持ったり鞄に入れたりして押されても起きない）。 奥の側面 左と手前の側面 左を
  同時に押したときだけ起きる
- 寝ている間は nRF52840 の System OFF。 無線（パソコンへの HID とキーボード向けの知らせ）は止まり、
  玉のセンサーは Power down にする

仕組み（`src/sleep.c`・`boards/shields/korobar/korobar.dtsi` の `click_waker`）: スイッチはチャーリープレックスで、
線 2（D3）を読むのは左クリック（線 3 から）・右クリック（線 1 から）・手前の側面 左（線 4 から）だけ。 寝る前に
線 1・線 3（D2・D4）を上げ、線 4（D5）は外したままにして、線 2 の上がりで起きる。 ZMK の寝る（操作が無いとき）は
この起こし手を用意しないので、ZMK の soft off（切る）に回している。 どれも実機では未確認（起きるまでの時間・
寝ている間の電流・押されたまま寝たときの振る舞い）。

### 押して話す（音声入力）

KOROBAR を手に持って、PC やイヤホンのマイクで AI や音声入力に話すため。 奥の側面 左を 0.3 秒より長く押している間、
F18 を押し続ける（短く押すとコピー）。 キーは DYA Studio で変える（ファームの値は `config/korobar.keymap` の `PTT_KEY`）。

- macOS: 標準の音声入力のショートカットには F18 を割り当てられない。 superwhisper・Wispr Flow など
  「押している間だけ聞く」キーを選べるアプリで F18 を割り当てる
- Windows: 音声入力（Win+H）なら LG(H) にする。 Win+H は押すたびに入る／出るなので、長押しで聞き始め、
  もう一度長押しで止める

## キーボードとつなぐ（実機では未確認）

KOROBAR は、パソコンへの Bluetooth のマウスのまま、KOROBAR を受けるように組んだ ZMK キーボードからも見つかる。
キーボードがつながると、KOROBAR は自分のキーマップで解決した HID の報告（マウスの動き・ボタン・スクロール・キー）を
パソコンへ送らずキーボードへ回し、キーボードがパソコンへ出す。 キーボードの電源を切るなどして離れると、自動で
パソコンへのマウスに戻る。 書き換えは要らない。

キーボードの zmk-config に 2 行足して組み直す（キーマップと `.conf` は書き換えない。 ZMK 本家のキーボードでよい）。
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
- パソコンの接続先（BT_SEL・BT_CLR）とキーボードの組は別に持つ。 BT_CLR でキーボードの組は消えない

### 仕組み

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

## USB の受信機

もう 1 枚の XIAO BLE を PC に挿して受信機にする。 受信機に `korobar_dongle.uf2`、KOROBAR に `korobar.uf2` を書く。
受信機はキーの無いキーボードと同じで、KOROBAR はキーボードとつなぐときと同じようにつながる。

- PC からは USB のマウスとキーボードに見える。 PC の Bluetooth の出来・設定に左右されにくく、受信機を挿し替えれば
  別の PC へ移せる
- 中は Bluetooth のまま（受信機と KOROBAR のあいだは ZMK の分割と同じ BLE）。 独自の 2.4 GHz の無線ではない
- 受信機に設定は無い（`config/korobar_dongle.keymap`）。 KOROBAR の設定は DYA Studio で KOROBAR に入れる
- ZMK のキーボードの左右も同じ受信機につなぐなら `CONFIG_ZMK_SPLIT_BLE_CENTRAL_PERIPHERALS` を上げる
- 実機では未確認

PAW3222 のドライバ（`src/paw3222.c`）は sekigon-gonnoc/zmk-driver-paw3222 の写しに Y の分解能を足したもの（Apache-2.0・`LICENSES/Apache-2.0.txt`）。
