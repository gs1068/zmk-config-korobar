# tests/behavior/hosts だけで使う。 時間で接続先 1 → 2 → 1 と切り替えたことにする
target_sources(app PRIVATE ${CMAKE_CURRENT_LIST_DIR}/hosts.c)
