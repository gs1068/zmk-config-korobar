# 機器に頼らない計算（src/lib/）の単体試験。 native_sim の ztest で動かす（task test:unit）
cmake_minimum_required(VERSION 3.20.0)
find_package(Zephyr REQUIRED HINTS $ENV{ZEPHYR_BASE})
project(korobar_unit)

set(ROOT ${CMAKE_CURRENT_SOURCE_DIR}/../..)
target_include_directories(app PRIVATE ${ROOT}/src ${ROOT}/include)
target_sources(app PRIVATE
  ${ROOT}/src/lib/accel.c
  ${ROOT}/src/lib/axis_snap.c
  ${ROOT}/src/lib/key_set.c
  ${ROOT}/src/lib/knob_curve.c
  ${ROOT}/src/lib/orient.c
  src/test_fixed.c
  src/test_accel.c
  src/test_knob.c
  src/test_axis_snap.c
  src/test_orient.c
  src/test_key_set.c
  src/test_host.c
)
target_compile_options(app PRIVATE -Wall -Wextra -Werror -Wno-unused-parameter)
