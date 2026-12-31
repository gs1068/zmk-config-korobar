# パソコンの上の KOROBAR（tests/studio）だけで使う。 ZMK Studio は「USB でつながっている間」だけ UART の口で返事を
# するので、Studio（src/studio/rpc.c）から見たときだけ USB を選んでいることにする。 本体のファームには入らない。
# zmk/endpoints.h は app にだけ付くので、app で組む
target_sources(app PRIVATE ${CMAKE_CURRENT_LIST_DIR}/sim_usb.c)
zephyr_ld_options(-Wl,--wrap=zmk_endpoint_get_selected)
