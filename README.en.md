<p align="center">
  <img src="docs/images/hero.png" alt="KOROBAR" width="100%">
</p>

<h1 align="center">KOROBAR</h1>

<p align="center">
  <b>A tiny wireless trackball that becomes part of your ZMK keyboard</b><br>
  In front of your keyboard, or between the halves of a split.
</p>

<p align="center">
  <a href="https://gs1068.github.io/zmk-config-korobar/?demo"><b>▶ Try the settings page</b></a>
  &nbsp;·&nbsp;
  <a href="#use-it-with-a-zmk-keyboard">Use with a keyboard</a>
  &nbsp;·&nbsp;
  <a href="#build">Build</a>
  &nbsp;·&nbsp;
  <a href="README.md">日本語</a>
</p>

<br>

|  |  |
|---|---|
| 🎯 **Assign anything** | Any key, shortcut, mouse button, media key or layer. Switching Mac / Windows rewrites every shortcut in one click |
| 🎚️ **Stepless** | Ball and knob speed and acceleration on continuous sliders |
| ⌨️ **Joins your keyboard** | Any ZMK keyboard, unibody or split. Buttons follow the keyboard's layers |
| 🔀 **Remembers each host** | Hosts 1–3 and keyboard mode each keep their own speed, acceleration and precision |
| 💾 **Settings live on the device** | Changes made in the browser are stored in KOROBAR. Nothing to add on the keyboard side |

> [!NOTE]
> In development. Not yet verified on real hardware.

## Settings page

Open it in Chrome or Edge and connect over USB or Bluetooth. Nothing to install.

[![Settings page](docs/images/settings.png)](https://gs1068.github.io/zmk-config-korobar/?demo)

**https://gs1068.github.io/zmk-config-korobar/** (the UI is in Japanese)

## Use it with a ZMK keyboard

Two additions to your keyboard's zmk-config. Your keymap stays as it is.

```yaml
# config/west.yml
    - name: zmk-config-korobar
      url: https://github.com/gs1068/zmk-config-korobar
      revision: main
```

```yaml
# build.yaml (on the central half for splits)
    snippet: korobar
```

## Build

```sh
task setup:fork   # once (also task setup:upstream)
task build        # build/korobar.uf2, korobar_dongle.uf2
task check        # format, lint, unit tests, pin check
```

Development notes are in Japanese: [docs/development.md](docs/development.md).

<sub>The PAW3222 driver (`src/paw3222.c`) is a modified copy of sekigon-gonnoc/zmk-driver-paw3222 (Apache-2.0). Everything else is MIT.</sub>
