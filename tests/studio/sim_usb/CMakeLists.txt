target_sources(app PRIVATE ${CMAKE_CURRENT_LIST_DIR}/sim_usb.c)
# ZMK Studio は USB でつながっている間だけ UART で返事をするので、選んでいる口を USB に見せる
zephyr_ld_options(-Wl,--wrap=zmk_endpoint_get_selected)
