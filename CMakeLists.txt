# KOROBAR のファームの部品。 ZMK のモジュール（zephyr/module.yml）として読まれる。
# 部品は Kconfig（devicetree にノードがあると入る）で選び、1 つの library にまとめて組む。

# include/dt-bindings/korobar/ を devicetree と C から読む
zephyr_include_directories(include)

set(korobar_sources)
macro(korobar_source cfg)
  if(${cfg})
    list(APPEND korobar_sources ${ARGN})
  endif()
endmacro()

korobar_source(CONFIG_KOROBAR_PAW3222 src/paw3222.c)
korobar_source(CONFIG_KOROBAR_INPUT_PROCESSOR_ACCEL src/lib/accel.c src/input_processor_accel.c)
korobar_source(CONFIG_KOROBAR_INPUT_PROCESSOR_KNOB_ACCEL src/lib/knob_curve.c src/input_processor_knob_accel.c)
korobar_source(CONFIG_KOROBAR_INPUT_PROCESSOR_AXIS_SNAP src/lib/axis_snap.c src/input_processor_axis_snap.c)
korobar_source(CONFIG_KOROBAR_INPUT_PROCESSOR_ORIENT src/lib/orient.c src/input_processor_orient.c)
korobar_source(CONFIG_KOROBAR_INPUT_PROCESSOR_HID_FORWARD src/input_processor_hid_forward.c)
korobar_source(CONFIG_KOROBAR_KSCAN_FILTER src/lib/orient.c src/kscan_filter.c)
korobar_source(CONFIG_KOROBAR_BEHAVIOR_ORIENT src/behavior_orient.c)
korobar_source(CONFIG_KOROBAR_BEHAVIOR_DRAG_LOCK src/behavior_drag_lock.c)
korobar_source(CONFIG_KOROBAR_BEHAVIOR_LINK src/behavior_link.c)
korobar_source(CONFIG_KOROBAR_BEHAVIOR_FOLLOW_LAYER src/behavior_follow_layer.c)
korobar_source(CONFIG_KOROBAR_BEHAVIOR_SETTING src/behavior_setting.c)
korobar_source(CONFIG_KOROBAR_BEHAVIOR_HOST_NEXT src/behavior_host_next.c)
korobar_source(CONFIG_KOROBAR_BEHAVIOR_SOFT_OFF src/behavior_soft_off.c)
korobar_source(CONFIG_KOROBAR_STATUS_LED src/status_led.c)
korobar_source(CONFIG_KOROBAR_SLEEP src/sleep.c)
korobar_source(CONFIG_KOROBAR_LINK src/split_link.c)
korobar_source(CONFIG_KOROBAR_HID_FORWARD src/lib/key_set.c src/hid_forward.c)
if(CONFIG_KOROBAR_INPUT_PROCESSOR_HID_FORWARD AND CONFIG_ZMK_SPLIT_ROLE_CENTRAL)
  list(APPEND korobar_sources src/layer_sync.c)
endif()

# 自分のコードだけ警告を広げる（ZMK・Zephyr・ほかのモジュールには掛けない）。 CI と試験は
# CONFIG_KOROBAR_WERROR=y で、警告を 1 つでも出したら止める
set(korobar_warnings
  -Wall -Wextra -Wshadow -Wmissing-prototypes
  -Wno-unused-parameter -Wno-missing-field-initializers
)
if(CONFIG_KOROBAR_WERROR)
  list(APPEND korobar_warnings -Werror)
endif()
# GCC の静的解析（NULL の参照・解放後の使用・漏れ・未初期化の読み出しなど）。 task check:analyze
if(CONFIG_KOROBAR_ANALYZER)
  list(APPEND korobar_warnings -fanalyzer)
endif()

if(korobar_sources)
  list(REMOVE_DUPLICATES korobar_sources)
  zephyr_library_named(korobar)
  # ZMK の見出し（drivers/input_processor.h・zmk/*.h）は app にだけ付くので、library にも足す
  zephyr_library_include_directories(include src ${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(${korobar_sources})
  zephyr_library_compile_options(${korobar_warnings})
endif()

if(CONFIG_KOROBAR_HID_FORWARD)
  # ZMK が HID の報告を送るところを包む（src/hid_forward.c）
  zephyr_ld_options(-Wl,--wrap=zmk_endpoint_send_report -Wl,--wrap=zmk_endpoint_send_mouse_report)
endif()

# Studio の custom subsystem の proto の見出し（proto/zmk/custom.pb.h）は app にだけ付くので、app で組む
if(CONFIG_KOROBAR_SETTINGS)
  target_sources(app PRIVATE src/korobar_settings.c)
  set_property(SOURCE src/korobar_settings.c TARGET_DIRECTORY app APPEND PROPERTY COMPILE_OPTIONS ${korobar_warnings})
endif()
