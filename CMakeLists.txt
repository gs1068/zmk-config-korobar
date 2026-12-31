# KOROBAR のファームの部品。 ZMK のモジュール（zephyr/module.yml）として読まれる。

# include/dt-bindings/korobar/ を C からも読む
zephyr_include_directories(include)
if(CONFIG_PAW3222)
  zephyr_library_named(korobar_paw3222)
  zephyr_library_sources(src/paw3222.c)
endif()

if(CONFIG_KOROBAR_INPUT_PROCESSOR_ACCEL)
  zephyr_library_named(korobar_input_processor_accel)
  zephyr_library_include_directories(${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(src/accel.c src/input_processor_accel.c)
endif()

if(CONFIG_KOROBAR_BEHAVIOR_DRAG_LOCK)
  zephyr_library_named(korobar_behavior_drag_lock)
  zephyr_library_include_directories(${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(src/behavior_drag_lock.c)
endif()

if(CONFIG_KOROBAR_STATUS_LED)
  zephyr_library_named(korobar_status_led)
  zephyr_library_include_directories(${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(src/status_led.c)
endif()

if(CONFIG_KOROBAR_INPUT_PROCESSOR_AXIS_SNAP)
  zephyr_library_named(korobar_input_processor_axis_snap)
  zephyr_library_include_directories(${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(src/input_processor_axis_snap.c)
endif()

if(CONFIG_KOROBAR_ORIENT)
  zephyr_library_named(korobar_orient)
  zephyr_library_include_directories(${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(src/behavior_orient.c)
endif()

if(CONFIG_KOROBAR_INPUT_PROCESSOR_ORIENT)
  zephyr_library_named(korobar_input_processor_orient)
  zephyr_library_include_directories(${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(src/input_processor_orient.c)
endif()

if(CONFIG_KOROBAR_KSCAN_FILTER)
  zephyr_library_named(korobar_kscan_filter)
  zephyr_library_sources(src/kscan_filter.c)
endif()

if(CONFIG_KOROBAR_LINK)
  zephyr_library_named(korobar_link)
  zephyr_library_include_directories(${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(src/split_link.c)
  if(CONFIG_KOROBAR_HID_FORWARD)
    zephyr_library_sources(src/hid_forward.c)
    # ZMK が HID の報告を送るところを包む（src/hid_forward.c）
    zephyr_ld_options(-Wl,--wrap=zmk_endpoint_send_report -Wl,--wrap=zmk_endpoint_send_mouse_report)
  endif()
endif()

if(CONFIG_KOROBAR_BEHAVIOR_LINK)
  zephyr_library_named(korobar_behavior_link)
  zephyr_library_include_directories(${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(src/behavior_link.c)
endif()

if(CONFIG_KOROBAR_SLEEP)
  zephyr_library_named(korobar_sleep)
  zephyr_library_include_directories(${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(src/sleep.c)
  zephyr_library_sources_ifdef(CONFIG_KOROBAR_BEHAVIOR_SOFT_OFF src/behavior_soft_off.c)
endif()

if(CONFIG_KOROBAR_BEHAVIOR_FOLLOW_LAYER)
  zephyr_library_named(korobar_behavior_follow_layer)
  zephyr_library_include_directories(${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(src/behavior_follow_layer.c)
endif()

if(CONFIG_KOROBAR_INPUT_PROCESSOR_HID_FORWARD)
  zephyr_library_named(korobar_input_processor_hid_forward)
  zephyr_library_include_directories(${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(src/input_processor_hid_forward.c)
  zephyr_library_sources_ifdef(CONFIG_ZMK_SPLIT_ROLE_CENTRAL src/layer_sync.c)
endif()

# Studio の custom subsystem の proto の見出し（proto/zmk/custom.pb.h）は app にだけ付くので、app で組む
if(CONFIG_KOROBAR_SETTINGS)
  target_sources(app PRIVATE src/korobar_settings.c)
endif()

if(CONFIG_KOROBAR_BEHAVIOR_SETTING)
  zephyr_library_named(korobar_behavior_setting)
  zephyr_library_include_directories(${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(src/behavior_setting.c)
endif()

if(CONFIG_KOROBAR_INPUT_PROCESSOR_KNOB_ACCEL)
  zephyr_library_named(korobar_input_processor_knob_accel)
  zephyr_library_include_directories(${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(src/input_processor_knob_accel.c)
endif()

if(CONFIG_KOROBAR_BEHAVIOR_HOST_NEXT)
  zephyr_library_named(korobar_behavior_host_next)
  zephyr_library_include_directories(${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(src/behavior_host_next.c)
endif()
