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

if(CONFIG_KOROBAR_KSCAN_INPUT)
  zephyr_library_named(korobar_kscan_input)
  zephyr_library_sources(src/kscan_input.c)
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
  zephyr_library_sources_ifdef(CONFIG_KOROBAR_KSCAN_SPLIT src/kscan_split.c)
  zephyr_library_sources_ifdef(CONFIG_KOROBAR_INPUT_SPLIT_ROUTER src/input_split_router.c)
  zephyr_library_sources_ifdef(CONFIG_KOROBAR_SENSOR_SPLIT src/sensor_split.c)
endif()

if(CONFIG_KOROBAR_BEHAVIOR_LINK)
  zephyr_library_named(korobar_behavior_link)
  zephyr_library_include_directories(${CMAKE_SOURCE_DIR}/include)
  zephyr_library_sources(src/behavior_link.c)
endif()

if(CONFIG_KOROBAR_INPUT_MERGE)
  zephyr_library_named(korobar_input_merge)
  zephyr_library_sources(src/input_merge.c)
endif()
