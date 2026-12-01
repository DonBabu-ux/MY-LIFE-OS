# ---------------------------------------------------------------------------
# MyLifeOS R8 / ProGuard rules (release builds)
#
# React Native ships its own consumer rules via the react-android AAR, and
# AndroidX, MLKit and kotlinx-coroutines also ship consumer rules. The rules
# below preserve the entry points of the bundled on-device AI / document SDKs
# that are reached through JNI or reflection and would otherwise be stripped.
# ---------------------------------------------------------------------------

# Keep JNI entry points for every bundled native library (Hermes, LiteRT-LM,
# Whisper, MLKit bindings). Native code resolves these by name at runtime.
-keepclasseswithmembernames,includedescriptorclasses class * {
    native <methods>;
}

# Keep annotations and generic signatures used by reflection-based libraries.
-keepattributes *Annotation*, Signature, InnerClasses, EnclosingMethod

# --- LiteRT-LM (on-device LLM runtime) -------------------------------------
-keep class com.google.ai.edge.litertlm.** { *; }
-dontwarn com.google.ai.edge.litertlm.**

# --- Whisper / FFmpeg-Kit (on-device speech) -------------------------------
-keep class com.arthenica.ffmpegkit.** { *; }
-keep class com.whisper.** { *; }
-dontwarn com.arthenica.ffmpegkit.**
-dontwarn com.whisper.**

# --- MLKit text recognition & document scanner -----------------------------
-keep class com.google.mlkit.** { *; }
-keep class com.google.android.gms.internal.mlkit_** { *; }
-dontwarn com.google.mlkit.**
-dontwarn com.google.android.gms.**

# --- PDFBox-Android (reflection-based PDF handling) ------------------------
-keep class com.tom_roush.pdfbox.** { *; }
-dontwarn com.tom_roush.pdfbox.**

# --- Kotlinx coroutines -----------------------------------------------------
-keepclassmembers class kotlinx.coroutines.** { volatile <fields>; }
-dontwarn kotlinx.coroutines.**

# --- Keep the React Native bridge / TurboModule reflection surface ---------
-keep class com.facebook.react.** { *; }
-keep class com.facebook.hermes.** { *; }
-keep class com.facebook.jni.** { *; }
-dontwarn com.facebook.react.**

# --- Optional/transitive classes referenced but not bundled ----------------
# These are compile-time-only references in some SDKs. Suppressing the
# missing-class warnings keeps R8 from failing the release build.
-dontwarn org.bouncycastle.**
-dontwarn org.apache.**
-dontwarn javax.annotation.**
-dontwarn com.google.protobuf.**
-dontwarn org.conscrypt.**
-dontwarn org.chromium.**

# Do not abort the build on benign missing-reference warnings emitted by
# third-party SDKs. Shrinking/obfuscation behaviour is unaffected.
-ignorewarnings

