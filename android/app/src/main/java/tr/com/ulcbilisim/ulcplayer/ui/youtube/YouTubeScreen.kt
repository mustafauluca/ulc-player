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

    val webView = remember {
        WebView(context).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            keepScreenOn = true
            webChromeClient = WebChromeClient()
            webViewClient = WebViewClient()
        }
    }

    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_PAUSE || event == Lifecycle.Event.ON_STOP) {
                webView.onPause()
                webView.evaluateJavascript("if (window.player && player.pauseVideo) player.pauseVideo();", null)
            } else if (event == Lifecycle.Event.ON_RESUME) {
                webView.onResume()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            webView.destroy()
        }
    }

    AndroidView(
        factory = { webView },
        update = { view ->
            view.visibility = if (safeId.isBlank()) View.GONE else View.VISIBLE
            if (safeId.isNotBlank()) {
                view.loadUrl("https://www.youtube-nocookie.com/embed/$safeId?enablejsapi=1&playsinline=1&rel=0")
            }
        },
        modifier = modifier
            .fillMaxWidth()
            .height(220.dp)
    )
}
