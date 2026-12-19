package com.teletodrive.app

import android.net.Uri

object AppConfig {
    const val APP_NAME = "TeleToDrive"
    const val PACKAGE_NAME = "com.teletodrive.app"
    const val VERSION_NAME = "1.0.0"

    const val DEVELOPER_NAME = "Muhammed Omor"
    const val DEVELOPER_PORTFOLIO_URL = "https://omor.is-a.dev"

    private const val FALLBACK_SERVER_URL =
        "https://ais-pre-x5t2l4o5bnkmojc7dldmg5-862469253471.asia-northeast1.run.app"

    val DEFAULT_SERVER_URL: String
        get() = normalizeHttpsUrl(BuildConfig.BUILD_SERVER_URL) ?: FALLBACK_SERVER_URL

    const val PREFS_NAME = "teletodrive_prefs"
    const val KEY_SERVER_URL = "server_url"

    fun normalizeHttpsUrl(raw: String?): String? {
        val trimmed = raw?.trim().orEmpty()
        if (trimmed.isEmpty()) return null
        val uri = runCatching { Uri.parse(trimmed) }.getOrNull() ?: return null
        val scheme = uri.scheme?.lowercase() ?: return null
        val host = uri.host ?: return null
        if (scheme != "https" || host.isBlank()) return null
        return trimmed.trimEnd('/')
    }

    fun isSameOrigin(target: Uri, baseOriginUrl: String): Boolean {
        val base = runCatching { Uri.parse(baseOriginUrl) }.getOrNull() ?: return false
        return target.scheme.equals(base.scheme, ignoreCase = true) &&
            target.host.equals(base.host, ignoreCase = true) &&
            effectivePort(target) == effectivePort(base)
    }

    private fun effectivePort(uri: Uri): Int {
        return if (uri.port != -1) uri.port
        else if (uri.scheme.equals("https", ignoreCase = true)) 443
        else 80
    }
}
