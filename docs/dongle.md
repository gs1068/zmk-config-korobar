# USB の受信機

もう 1 枚の XIAO BLE を PC に挿して受信機にする。 受信機に `korobar_dongle.uf2`、KOROBAR に `korobar.uf2` を書く。
受信機はキーの無いキーボードと同じで、KOROBAR はキーボードとつなぐときと同じようにつながる。

- PC からは USB のマウスとキーボードに見える。 PC の Bluetooth の出来・設定に左右されにくく、受信機を挿し替えれば
  別の PC へ移せる
- 中は Bluetooth のまま（受信機と KOROBAR のあいだは ZMK の分割と同じ BLE）。 独自の 2.4 GHz の無線ではない
- 受信機に設定は無い（`config/korobar_dongle.keymap`）。 KOROBAR の設定は DYA Studio で KOROBAR に入れる
- ZMK のキーボードの左右も同じ受信機につなぐなら `CONFIG_ZMK_SPLIT_BLE_CENTRAL_PERIPHERALS` を上げる
- 実機では未確認
