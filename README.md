<p align="center">
  <img src="docs/images/hero.png" alt="KOROBAR" width="100%">
</p>

<h1 align="center">KOROBAR</h1>

<p align="center">
  <b>ZMK キーボードの一部になる、無線の小型トラックボール</b><br>
  キーボードの手前に。 分割キーボードなら左右の間に。
</p>

<p align="center">
  <a href="https://gs1068.github.io/zmk-config-korobar/?demo"><b>▶ 設定ページを触ってみる</b></a>
  &nbsp;·&nbsp;
  <a href="#zmk-キーボードの子機にする">キーボードとつなぐ</a>
  &nbsp;·&nbsp;
  <a href="#組む">組む</a>
  &nbsp;·&nbsp;
  <a href="README.en.md">English</a>
</p>

<br>

|  |  |
|---|---|
| 🎯 **何でも割り当てる** | 全キー・ショートカット・マウス・メディア・層。 Mac / Windows の切り替えはひと押しで Ctrl と ⌘ が入れ替わる |
| 🎚️ **無段階** | 玉とつまみの速さ・加速を、スライダーで好きなだけ細かく |
| ⌨️ **キーボードの子機になる** | ZMK で動くキーボードなら、一体型でも分割でも。 キーボードの層に合わせてボタンも変わる |
| 🔀 **相手ごとに覚える** | 接続先 1〜3 とキーボードの子機で、玉の速さ・加速・精密を別々に。 Mac は遅め、iPad は速め、も切り替えなし |
| 💾 **設定は本体に** | ブラウザで変えた設定は KOROBAR の中に残る。 キーボードの側に何も持たない |

> [!NOTE]
> 開発中。 実機ではまだ確かめていない。

## 設定ページ

ブラウザ（Chrome / Edge）で開いて、USB か Bluetooth でつなぐだけ。 アプリのインストールは要らない。

[![設定ページ](docs/images/settings.png)](https://gs1068.github.io/zmk-config-korobar/?demo)

**https://gs1068.github.io/zmk-config-korobar/**

## ZMK キーボードの子機にする

キーボードの zmk-config に 2 か所足すだけ。 キーマップはそのまま。

```yaml
# config/west.yml
    - name: zmk-config-korobar
      url: https://github.com/gs1068/zmk-config-korobar
      revision: main
```

```yaml
# build.yaml（分割なら中央になる側に）
    snippet: korobar
```

## 組む

```sh
task setup:fork   # 初回だけ（task setup:upstream も）
task build        # build/korobar.uf2・korobar_dongle.uf2
task check        # 整形・Lint・単体試験・ピンの照合
```

## もっと詳しく

| | |
|---|---|
| [設定を変える](docs/settings.md) | 設定ページ・DYA Studio・キーボードの層に合わせる |
| [本体の操作](docs/operation.md) | 出荷時の割り当て・LED・切る／寝る／起きる・押して話す |
| [キーボードとつなぐ](docs/keyboard.md) | 子機にする手順と仕組み |
| [USB の受信機](docs/dongle.md) | もう 1 枚の XIAO を受信機にする |
| [基板が届いたら](docs/bringup.md) | 最初に電源を入れるときの確かめの順と期待の値 |
| [開発](docs/development.md) | 置き場所・検査と試験 |

<sub>PAW3222 のドライバ（`src/paw3222.c`）は sekigon-gonnoc/zmk-driver-paw3222 の写しに手を加えたもの（Apache-2.0）。 ほかは MIT。</sub>
