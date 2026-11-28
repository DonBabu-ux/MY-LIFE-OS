package com.mylifeos.ota

import android.content.Context

object OtaBundleLoader {
    /**
     * Returns a verified downloaded JS bundle for release builds, or null so React Native
     * falls back to the bundle embedded in the APK. Invalid downloads are discarded and
     * never executed.
     */
    fun resolve(context: Context): String? {
        val metadata = OtaStorage.read(context, OtaPaths.APPLIED_KEY) ?: return null
        val bundle = OtaPaths.appliedBundle(context)
        if (!OtaStorage.isValid(bundle, metadata)) {
            OtaStorage.clear(context, OtaPaths.APPLIED_KEY)
            bundle.delete()
            return null
        }
        return bundle.absolutePath
    }
}
