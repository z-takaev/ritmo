#include <jni.h>
#include <fstream>
#include <memory>
#include <stdexcept>
#include <string>
#include <vector>
#include "tinyasr.h"

namespace {
struct Recognition {
  tinyasr_models *models = nullptr;
  tinyasr_session *session = nullptr;
  ~Recognition() {
    tinyasr_session_free(session);
    tinyasr_free(models);
  }
};

std::vector<uint8_t> readFile(const std::string &path) {
  std::ifstream input(path, std::ios::binary | std::ios::ate);
  if (!input) throw std::runtime_error("Не удалось прочитать модель. Повторите загрузку.");
  const auto size = input.tellg();
  if (size <= 0 || size > 64 * 1024 * 1024)
    throw std::runtime_error("Некорректный размер модели.");
  std::vector<uint8_t> bytes(static_cast<size_t>(size));
  input.seekg(0);
  if (!input.read(reinterpret_cast<char *>(bytes.data()), size))
    throw std::runtime_error("Не удалось прочитать модель.");
  return bytes;
}

std::string utf8(JNIEnv *env, jstring value) {
  const char *chars = env->GetStringUTFChars(value, nullptr);
  std::string result(chars);
  env->ReleaseStringUTFChars(value, chars);
  return result;
}

// JNI NewStringUTF uses modified UTF-8. Decode through Java's UTF-8 constructor
// so punctuation and any supplementary characters survive without corruption.
jstring javaString(JNIEnv *env, const char *value) {
  const std::string text(value ? value : "[]");
  auto bytes = env->NewByteArray(static_cast<jsize>(text.size()));
  env->SetByteArrayRegion(bytes, 0, static_cast<jsize>(text.size()),
                         reinterpret_cast<const jbyte *>(text.data()));
  auto stringClass = env->FindClass("java/lang/String");
  auto constructor = env->GetMethodID(stringClass, "<init>", "([BLjava/lang/String;)V");
  auto charset = env->NewStringUTF("UTF-8");
  return static_cast<jstring>(env->NewObject(stringClass, constructor, bytes, charset));
}
void fail(JNIEnv *env, const char *message) {
  auto exception = env->FindClass("java/lang/IllegalStateException");
  auto constructor = env->GetMethodID(exception, "<init>", "(Ljava/lang/String;)V");
  env->Throw(static_cast<jthrowable>(env->NewObject(exception, constructor, javaString(env, message))));
}
}

extern "C" JNIEXPORT jlong JNICALL
Java_com_ritmo_speech_SpeechEngine_create(JNIEnv *env, jobject, jstring directory) {
  try {
    auto recognition = std::make_unique<Recognition>();
    const auto path = utf8(env, directory);
    auto asr = readFile(path + "/en-ru-uk.tzf");
    auto vad = readFile(path + "/silero_vad.onnx");
    char error[512] = {};
    recognition->models = tinyasr_load(asr.data(), asr.size(), vad.data(), vad.size(), error, sizeof(error));
    if (!recognition->models) throw std::runtime_error("Модель повреждена или несовместима. Повторите загрузку.");
    recognition->session = tinyasr_session_new(recognition->models, "ru", "ru", nullptr, 4, 0);
    if (!recognition->session) throw std::runtime_error("Не удалось запустить распознавание.");
    return reinterpret_cast<jlong>(recognition.release());
  } catch (const std::exception &error) {
    fail(env, error.what());
    return 0;
  }
}

extern "C" JNIEXPORT jstring JNICALL
Java_com_ritmo_speech_SpeechEngine_push(JNIEnv *env, jobject, jlong handle, jshortArray samples, jint count) {
  auto recognition = reinterpret_cast<Recognition *>(handle);
  std::vector<jshort> pcm(count);
  env->GetShortArrayRegion(samples, 0, count, pcm.data());
  std::vector<float> audio(count);
  for (int i = 0; i < count; ++i) audio[i] = pcm[i] / 32768.0f;
  return javaString(env, tinyasr_session_push(recognition->session, audio.data(), audio.size()));
}

extern "C" JNIEXPORT jstring JNICALL
Java_com_ritmo_speech_SpeechEngine_finish(JNIEnv *env, jobject, jlong handle) {
  return javaString(env, tinyasr_session_finish(reinterpret_cast<Recognition *>(handle)->session));
}

extern "C" JNIEXPORT void JNICALL
Java_com_ritmo_speech_SpeechEngine_destroy(JNIEnv *, jobject, jlong handle) {
  delete reinterpret_cast<Recognition *>(handle);
}
