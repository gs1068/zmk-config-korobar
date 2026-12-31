# tests/behavior/linked だけで使う。 3 秒からキーボードの子機としてつながっていることにする
target_sources(app PRIVATE ${CMAKE_CURRENT_LIST_DIR}/linked.c)
