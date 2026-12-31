package tr.com.ulcbilisim.ulcplayer.ui.youtube

import android.annotation.SuppressLint
import android.view.View
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun OfficialYouTubePlayer(videoId: String, modifier: Modifier = Modifier) {
    val safeId = remember(videoId) { videoId.replace(Regex("[^A-Za-z0-9_-]"), "") }
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val baseUrl = remember(context) { "https://${context.packageName}" }
    val lastLoadedId = remember { arrayOf("") }

    val webView = remember {
        WebView(context).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.loadWithOverviewMode = true
            settings.useWideViewPort = true
            keepScreenOn = true
            setBackgroundColor(android.graphics.Color.BLACK)
            webChromeClient = WebChromeClient()
            webViewClient = WebViewClient()
        }
    }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_PAUSE || event == Lifecycle.Event.ON_STOP) {
                webView.evaluateJavascript(
                    "(function(){var f=document.getElementById('yt-frame');if(f&&f.contentWindow){f.contentWindow.postMessage(JSON.stringify({event:'command',func:'pauseVideo',args:''}),'*');}})();",
                    null
                )
                webView.onPause()
            } else if (event == Lifecycle.Event.ON_RESUME) {
                webView.onResume()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            webView.loadUrl("about:blank")
            webView.destroy()
        }
    }

    AndroidView(
        factory = { webView },
        update = { view ->
            if (safeId.isBlank()) {
                view.visibility = View.GONE
                if (lastLoadedId[0].isNotEmpty()) {
                    lastLoadedId[0] = ""
                    view.loadUrl("about:blank")
                }
            } else {
                view.visibility = View.VISIBLE
                if (lastLoadedId[0] != safeId) {
                    lastLoadedId[0] = safeId
                    val encodedOrigin = android.net.Uri.encode(baseUrl)
                    val embedUrl =
                        "https://www.youtube-nocookie.com/embed/$safeId?enablejsapi=1&playsinline=1&rel=0&origin=$encodedOrigin"
                    val html = """
                        <!DOCTYPE html>
                        <html>
                        <head>
                          <meta charset="utf-8" />
                          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
                          <meta name="referrer" content="strict-origin-when-cross-origin" />
                          <style>
                            html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #000; overflow: hidden; }
                            iframe { border: 0; width: 100%; height: 100%; }
                          </style>
                        </head>
                        <body>
                          <iframe
                            id="yt-frame"
                            src="$embedUrl"
                            referrerpolicy="strict-origin-when-cross-origin"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowfullscreen>
                          </iframe>
                        </body>
                        </html>
                    """.trimIndent()
                    view.loadDataWithBaseURL(baseUrl, html, "text/html", "utf-8", null)
                }
            }
        },
        modifier = modifier
            .fillMaxWidth()
            .height(220.dp)
    )
}
