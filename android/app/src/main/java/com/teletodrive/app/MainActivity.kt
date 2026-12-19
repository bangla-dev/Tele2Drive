package com.teletodrive.app

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.Color
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.text.InputType
import android.view.View
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var progressBar: ProgressBar
    private lateinit var errorOverlay: LinearLayout
    private lateinit var errorMessage: TextView
    private lateinit var customViewContainer: FrameLayout

    private var customView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var currentServerUrl: String = ""
    private var pageHasError: Boolean = false

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = filePathCallback ?: return@registerForActivityResult
        filePathCallback = null
        val uris = mutableListOf<Uri>()
        val data = result.data
        if (result.resultCode == RESULT_OK && data != null) {
            val clipData = data.clipData
            if (clipData != null) {
                for (i in 0 until clipData.itemCount) {
                    clipData.getItemAt(i)?.uri?.let { uris.add(it) }
                }
            } else {
                data.data?.let { uris.add(it) }
            }
        }
        callback.onReceiveValue(if (uris.isEmpty()) null else uris.toTypedArray())
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        val root = findViewById<View>(R.id.rootContainer)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val barsAndIme = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime()
            )
            v.setPadding(barsAndIme.left, barsAndIme.top, barsAndIme.right, barsAndIme.bottom)
            insets
        }

        webView = findViewById(R.id.webView)
        swipeRefresh = findViewById(R.id.swipeRefresh)
        progressBar = findViewById(R.id.progressBar)
        errorOverlay = findViewById(R.id.errorOverlay)
        errorMessage = findViewById(R.id.errorMessage)
        customViewContainer = findViewById(R.id.customViewContainer)

        currentServerUrl = loadServerUrl()

        setupButtons()
        setupWebView()
        setupBackNavigation()

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            loadApp()
        }
    }

    private fun setupButtons() {
        findViewById<Button>(R.id.btnRetry).setOnClickListener {
            pageHasError = false
            errorOverlay.visibility = View.GONE
            loadApp()
        }
        findViewById<Button>(R.id.btnServerSettings).setOnClickListener {
            showServerSettingsDialog()
        }
        findViewById<Button>(R.id.btnDeveloper).setOnClickListener {
            showDeveloperDialog()
        }
    }

    private fun isOnline(): Boolean {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val network = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(network) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        swipeRefresh.setColorSchemeColors(Color.parseColor("#2AABEE"))
        swipeRefresh.setProgressBackgroundColorSchemeColor(Color.parseColor("#121C29"))
        swipeRefresh.setOnRefreshListener {
            if (isOnline()) webView.reload()
            else {
                swipeRefresh.isRefreshing = false
                showOfflineError("No internet connection")
            }
        }
        swipeRefresh.setOnChildScrollUpCallback { _, _ ->
            customView != null || webView.scrollY > 0
        }

        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.allowFileAccess = false
        settings.allowContentAccess = true
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        settings.mediaPlaybackRequiresUserGesture = false
        settings.setSupportMultipleWindows(false)
        settings.cacheMode = if (isOnline()) WebSettings.LOAD_DEFAULT else WebSettings.LOAD_CACHE_ELSE_NETWORK
        settings.userAgentString = "${settings.userAgentString} TeleToDriveAndroid/${AppConfig.VERSION_NAME}"

        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, true)
        }

        webView.setBackgroundColor(Color.parseColor("#0B111A"))
        webView.addJavascriptInterface(TeleToDriveBridge(), "TeleToDriveNative")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val uri = request.url ?: return false
                val scheme = uri.scheme?.lowercase().orEmpty()
                if (scheme == "file" && uri.toString().startsWith("file:///android_asset/")) {
                    return false
                }
                if (AppConfig.isSameOrigin(uri, currentServerUrl)) {
                    return false
                }
                if (scheme == "https") {
                    openExternalUrl(uri.toString())
                    return true
                }
                if (scheme == "tg" || scheme == "mailto" || scheme == "tel") {
                    runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                    return true
                }
                return true
            }

            override fun onPageFinished(view: WebView, url: String) {
                super.onPageFinished(view, url)
                swipeRefresh.isRefreshing = false
                progressBar.visibility = View.GONE
                CookieManager.getInstance().flush()
                if (!pageHasError && !url.startsWith("file:///android_asset/")) {
                    errorOverlay.visibility = View.GONE
                }
            }

            override fun onReceivedError(
                view: WebView,
                request: WebResourceRequest,
                error: WebResourceError
            ) {
                super.onReceivedError(view, request, error)
                if (request.isForMainFrame) {
                    showOfflineError(error.description?.toString().orEmpty())
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView, newProgress: Int) {
                progressBar.progress = newProgress
                progressBar.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
            }

            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                if (view == null) return
                if (customView != null) {
                    callback?.onCustomViewHidden()
                    return
                }
                customView = view
                customViewCallback = callback
                customViewContainer.addView(
                    view,
                    FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT,
                        FrameLayout.LayoutParams.MATCH_PARENT
                    )
                )
                customViewContainer.visibility = View.VISIBLE
                swipeRefresh.visibility = View.GONE
                window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                WindowInsetsControllerCompat(window, window.decorView).apply {
                    hide(WindowInsetsCompat.Type.systemBars())
                    systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                }
                requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR
            }

            override fun onHideCustomView() {
                exitFullscreenVideo()
            }

            override fun onShowFileChooser(
                webView: WebView,
                filePathCallback: ValueCallback<Array<Uri>>,
                fileChooserParams: FileChooserParams
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback
                return try {
                    val intent = fileChooserParams.createIntent().apply {
                        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                    }
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Exception) {
                    this@MainActivity.filePathCallback?.onReceiveValue(null)
                    this@MainActivity.filePathCallback = null
                    Toast.makeText(this@MainActivity, R.string.file_picker_error, Toast.LENGTH_SHORT).show()
                    false
                }
            }
        }

        webView.setDownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
            enqueueNativeDownload(url, userAgent, contentDisposition, mimeType)
        }
    }

    private fun exitFullscreenVideo() {
        val view = customView ?: return
        customViewContainer.removeView(view)
        customViewContainer.visibility = View.GONE
        swipeRefresh.visibility = View.VISIBLE
        customView = null
        customViewCallback?.onCustomViewHidden()
        customViewCallback = null
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WindowInsetsControllerCompat(window, window.decorView).show(WindowInsetsCompat.Type.systemBars())
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
    }

    private fun showOfflineError(detail: String) {
        pageHasError = true
        swipeRefresh.isRefreshing = false
        progressBar.visibility = View.GONE
        errorMessage.text = getString(R.string.offline_desc, detail)
        errorOverlay.visibility = View.VISIBLE
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (customView != null) {
                    exitFullscreenVideo()
                    return
                }
                if (errorOverlay.visibility == View.VISIBLE) {
                    finish()
                    return
                }
                webView.evaluateJavascript(
                    "(function(){ return (window.__ttdHandleBack && window.__ttdHandleBack()) ? '1' : '0'; })()"
                ) { result ->
                    if (result != "\"1\"") {
                        if (webView.canGoBack()) {
                            webView.goBack()
                        } else {
                            isEnabled = false
                            onBackPressedDispatcher.onBackPressed()
                        }
                    }
                }
            }
        })
    }

    private fun loadApp() {
        pageHasError = false
        errorOverlay.visibility = View.GONE
        progressBar.visibility = View.VISIBLE
        if (!isOnline()) {
            webView.loadUrl("file:///android_asset/offline.html")
            return
        }
        webView.settings.cacheMode = WebSettings.LOAD_DEFAULT
        webView.loadUrl(currentServerUrl)
    }

    private fun loadServerUrl(): String {
        val prefs = getSharedPreferences(AppConfig.PREFS_NAME, Context.MODE_PRIVATE)
        val saved = prefs.getString(AppConfig.KEY_SERVER_URL, null)
        return AppConfig.normalizeHttpsUrl(saved) ?: AppConfig.DEFAULT_SERVER_URL
    }

    private fun saveServerUrl(url: String) {
        val prefs = getSharedPreferences(AppConfig.PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(AppConfig.KEY_SERVER_URL, url).apply()
        currentServerUrl = url
        loadApp()
    }

    private fun showServerSettingsDialog() {
        val input = EditText(this).apply {
            inputType = InputType.TYPE_TEXT_VARIATION_URI
            setText(currentServerUrl)
            hint = getString(R.string.server_url_hint)
            setTextColor(Color.parseColor("#EEF4FB"))
            setHintTextColor(Color.parseColor("#8EA3BA"))
        }
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            val pad = (20 * resources.displayMetrics.density).toInt()
            setPadding(pad, pad / 2, pad, 0)
            addView(input)
        }

        MaterialAlertDialogBuilder(this)
            .setTitle(R.string.server_url_title)
            .setMessage(R.string.server_url_desc)
            .setView(container)
            .setPositiveButton(R.string.save) { _, _ ->
                val valid = AppConfig.normalizeHttpsUrl(input.text?.toString())
                if (valid == null) {
                    Toast.makeText(this, R.string.server_url_invalid, Toast.LENGTH_LONG).show()
                } else {
                    saveServerUrl(valid)
                }
            }
            .setNeutralButton(R.string.reset_default) { _, _ ->
                saveServerUrl(AppConfig.DEFAULT_SERVER_URL)
            }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }

    private fun showDeveloperDialog() {
        MaterialAlertDialogBuilder(this)
            .setTitle(R.string.developer_title)
            .setMessage(
                getString(
                    R.string.developer_details,
                    AppConfig.DEVELOPER_NAME,
                    AppConfig.PACKAGE_NAME,
                    AppConfig.DEVELOPER_PORTFOLIO_URL
                )
            )
            .setPositiveButton(R.string.open_portfolio) { _, _ ->
                openExternalUrl(AppConfig.DEVELOPER_PORTFOLIO_URL)
            }
            .setNegativeButton(R.string.close, null)
            .show()
    }

    private fun openExternalUrl(rawUrl: String) {
        val valid = AppConfig.normalizeHttpsUrl(rawUrl) ?: return
        val uri = Uri.parse(valid)
        try {
            val colors = CustomTabColorSchemeParams.Builder()
                .setToolbarColor(Color.parseColor("#0B111A"))
                .build()
            CustomTabsIntent.Builder()
                .setDefaultColorSchemeParams(colors)
                .setShowTitle(true)
                .build()
                .launchUrl(this, uri)
        } catch (_: Exception) {
            try {
                startActivity(Intent(Intent.ACTION_VIEW, uri))
            } catch (_: ActivityNotFoundException) {
                Toast.makeText(this, R.string.browser_not_found, Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun enqueueNativeDownload(
        url: String,
        userAgent: String,
        contentDisposition: String,
        mimeType: String
    ) {
        val safeUrl = AppConfig.normalizeHttpsUrl(url) ?: run {
            Toast.makeText(this, R.string.download_blocked, Toast.LENGTH_SHORT).show()
            return
        }
        try {
            val fileName = URLUtil.guessFileName(safeUrl, contentDisposition, mimeType)
            val request = DownloadManager.Request(Uri.parse(safeUrl)).apply {
                setMimeType(mimeType)
                val cookies = CookieManager.getInstance().getCookie(safeUrl)
                if (!cookies.isNullOrEmpty()) addRequestHeader("Cookie", cookies)
                addRequestHeader("User-Agent", userAgent)
                setTitle(fileName)
                setDescription(getString(R.string.downloading_from, AppConfig.APP_NAME))
                setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
            }
            val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            dm.enqueue(request)
            Toast.makeText(this, getString(R.string.download_started, fileName), Toast.LENGTH_SHORT).show()
        } catch (_: Exception) {
            Toast.makeText(this, R.string.download_failed, Toast.LENGTH_SHORT).show()
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        exitFullscreenVideo()
        filePathCallback?.onReceiveValue(null)
        filePathCallback = null
        webView.destroy()
        super.onDestroy()
    }

    inner class TeleToDriveBridge {
        @JavascriptInterface
        fun retryConnection() {
            runOnUiThread { loadApp() }
        }

        @JavascriptInterface
        fun openExternal(url: String) {
            runOnUiThread { openExternalUrl(url) }
        }

        @JavascriptInterface
        fun shareText(title: String, text: String, url: String) {
            runOnUiThread {
                val safeUrl = AppConfig.normalizeHttpsUrl(url).orEmpty()
                val shareBody = if (safeUrl.isNotEmpty()) "$text\n$safeUrl" else text
                val sendIntent = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_SUBJECT, title)
                    putExtra(Intent.EXTRA_TEXT, shareBody)
                }
                startActivity(Intent.createChooser(sendIntent, title))
            }
        }

        @JavascriptInterface
        fun vibrateLight() {
            runOnUiThread {
                val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    (getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
                } else {
                    @Suppress("DEPRECATION")
                    getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createOneShot(18, VibrationEffect.DEFAULT_AMPLITUDE))
                } else {
                    @Suppress("DEPRECATION")
                    vibrator.vibrate(18)
                }
            }
        }

        @JavascriptInterface
        fun openServerSettings() {
            runOnUiThread { showServerSettingsDialog() }
        }

        @JavascriptInterface
        fun openDeveloperInfo() {
            runOnUiThread { showDeveloperDialog() }
        }

        @JavascriptInterface
        fun getPackageInfo(): String {
            return JSONObject()
                .put("appName", AppConfig.APP_NAME)
                .put("packageName", AppConfig.PACKAGE_NAME)
                .put("version", AppConfig.VERSION_NAME)
                .put("developer", AppConfig.DEVELOPER_NAME)
                .put("portfolio", AppConfig.DEVELOPER_PORTFOLIO_URL)
                .toString()
        }
    }
}
