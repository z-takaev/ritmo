cmake_minimum_required(VERSION 3.22.1)
project(ritmo_speech)

get_filename_component(PROJECT_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../../../../../.." ABSOLUTE)
get_filename_component(MODULE_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../../../.." ABSOLUTE)
if(ANDROID_ABI STREQUAL "arm64-v8a")
  set(RUST_TARGET aarch64-linux-android)
elseif(ANDROID_ABI STREQUAL "x86_64")
  set(RUST_TARGET x86_64-linux-android)
elseif(ANDROID_ABI STREQUAL "armeabi-v7a")
  set(RUST_TARGET armv7-linux-androideabi)
else()
  set(RUST_TARGET i686-linux-android)
endif()

set(RUST_LIBRARY "${MODULE_ROOT}/android/build/rust/${RUST_TARGET}/release/libtinyasr.a")
file(GLOB RUST_SOURCES "${MODULE_ROOT}/vendor/tinyasr/src/*.rs")
find_program(NODE_EXECUTABLE node REQUIRED)
add_custom_command(OUTPUT "${RUST_LIBRARY}"
  COMMAND "${NODE_EXECUTABLE}" "${PROJECT_ROOT}/scripts/build-speech-native.mjs"
    "${RUST_TARGET}" "${ANDROID_NDK}" "${ANDROID_PLATFORM_LEVEL}"
  DEPENDS ${RUST_SOURCES} "${MODULE_ROOT}/vendor/tinyasr/Cargo.toml"
    "${PROJECT_ROOT}/scripts/build-speech-native.mjs"
  VERBATIM)
add_custom_target(tinyasr_build DEPENDS "${RUST_LIBRARY}")
add_library(tinyasr STATIC IMPORTED)
set_target_properties(tinyasr PROPERTIES IMPORTED_LOCATION "${RUST_LIBRARY}")
add_dependencies(tinyasr tinyasr_build)
add_library(ritmo_speech SHARED speech.cpp)
target_include_directories(ritmo_speech PRIVATE "${MODULE_ROOT}/vendor/tinyasr/include")
target_link_options(ritmo_speech PRIVATE "-Wl,-z,max-page-size=16384")
target_link_libraries(ritmo_speech tinyasr android log dl m)
