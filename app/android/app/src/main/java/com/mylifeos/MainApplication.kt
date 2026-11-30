/*
 * MyLifeOS
 * Original Author: Don Babu
 * Original Repository:
 * https://github.com/DonBabu-ux/MY-LIFE-OS
 *
 * Copyright (c) 2026 Don Babu.
 *
 * This file is part of MyLifeOS. MyLifeOS is a personal operating system
 * for managing personal life data including finances, receipts, notes,
 * diary, tasks, shopping, activity, contacts and personal analytics.
 *
 * DO NOT remove or modify this copyright notice.
 */
package com.mylifeos

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeHost
import com.facebook.react.ReactPackage
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.load
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.facebook.react.defaults.DefaultReactNativeHost
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.soloader.SoLoader
import com.mylifeos.ai.AiPackage
import com.mylifeos.caller.CallerPackage
import com.mylifeos.notifications.MyLifeNotificationsPackage
import com.mylifeos.ota.OtaBundleLoader
import com.mylifeos.ota.OtaPackage
import com.mylifeos.security.SecureRandomPackage
import com.mylifeos.usage.UsagePackage

class MainApplication : Application(), ReactApplication {

  override val reactNativeHost: ReactNativeHost =
      object : DefaultReactNativeHost(this) {
        override fun getPackages(): List<ReactPackage> =
            PackageList(this).packages.apply {
              // Local-only notification engine (no remote push service).
              add(MyLifeNotificationsPackage())
              // Android SecureRandom bridge for Web Crypto/uuid compatibility.
              add(SecureRandomPackage())
              // Verified GitHub-release JS OTA updates (manual, opt-in checks only).
              add(OtaPackage())
              // Offline-first AI: LiteRT-LM, whisper.cpp, ML Kit and PDF engine.
              add(AiPackage())
              // Local, permission-gated call-log lookup for M.Y.O.S. Caller ID.
              add(CallerPackage())
              // Permission-gated Android usage statistics collector.
              add(UsagePackage())
            }

        /**
         * Release builds use a verified downloaded bundle when one has been applied.
         * Debug builds always use Metro's bundle so local development is unaffected.
         */
        override fun getJSBundleFile(): String? =
            if (BuildConfig.DEBUG) null else OtaBundleLoader.resolve(applicationContext)

        override fun getJSMainModuleName(): String = "index"

        override fun getUseDeveloperSupport(): Boolean = BuildConfig.DEBUG

        override val isNewArchEnabled: Boolean = BuildConfig.IS_NEW_ARCHITECTURE_ENABLED
        override val isHermesEnabled: Boolean = BuildConfig.IS_HERMES_ENABLED
      }

  override val reactHost: ReactHost
    get() = getDefaultReactHost(applicationContext, reactNativeHost)

  override fun onCreate() {
    super.onCreate()
    SoLoader.init(this, OpenSourceMergedSoMapping)
    if (BuildConfig.IS_NEW_ARCHITECTURE_ENABLED) {
      // If you opted-in for the New Architecture, we load the native entry point for this app.
      load()
    }
  }
}
