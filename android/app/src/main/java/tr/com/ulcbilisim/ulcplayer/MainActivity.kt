package tr.com.ulcbilisim.ulcplayer

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.QueueMusic
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material.icons.rounded.SkipPrevious
import androidx.compose.material.icons.rounded.SmartDisplay
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import tr.com.ulcbilisim.ulcplayer.ads.AdManager
import tr.com.ulcbilisim.ulcplayer.audio.TransitionMode
import tr.com.ulcbilisim.ulcplayer.theme.UlcAccentAmber
import tr.com.ulcbilisim.ulcplayer.theme.UlcAccentCyan
import tr.com.ulcbilisim.ulcplayer.theme.UlcBackground
import tr.com.ulcbilisim.ulcplayer.theme.UlcCard
import tr.com.ulcbilisim.ulcplayer.theme.UlcPlayerTheme
import tr.com.ulcbilisim.ulcplayer.theme.UlcTextPrimary
import tr.com.ulcbilisim.ulcplayer.theme.UlcTextSecondary
import tr.com.ulcbilisim.ulcplayer.ui.youtube.OfficialYouTubePlayer
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

private enum class UlcTab(val label: String, val icon: ImageVector) {
    FOLDER("Klasör", Icons.Rounded.Folder),
    PLAYLISTS("Listeler", Icons.Rounded.QueueMusic),
    FILES("Dosyalar", Icons.Rounded.FolderOpen),
    YOUTUBE("YouTube", Icons.Rounded.SmartDisplay)
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val adManager = AdManager(applicationContext)

        setContent {
            LaunchedEffect(Unit) {
                adManager.requestConsentAndMaybeShowOnce(this@MainActivity, isUnder18 = false)
            }
            UlcPlayerTheme {
                UlcPlayerApp()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun UlcPlayerApp() {
    var selectedTab by remember { mutableStateOf(UlcTab.FOLDER) }
    var showSettings by remember { mutableStateOf(false) }
    var isPlaying by remember { mutableStateOf(false) }
    var progress by remember { mutableFloatStateOf(0.28f) }
    var crossfadeSec by remember { mutableIntStateOf(5) }
    var transitionMode by remember { mutableStateOf(TransitionMode.SMART) }
    var matchBpm by remember { mutableStateOf(true) }
    var avoidFadeOut by remember { mutableStateOf(true) }
    var skipSilence by remember { mutableStateOf(true) }
    var backgroundPlayback by remember { mutableStateOf(true) }
    var defaultFolder by remember { mutableStateOf("/Music") }
    var youtubeIdInput by remember { mutableStateOf("") }
    var activeYoutubeId by remember { mutableStateOf("") }

    Scaffold(
        containerColor = UlcBackground,
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        text = "ULC Player",
                        fontWeight = FontWeight.Bold,
                        color = UlcTextPrimary
                    )
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = UlcBackground),
                actions = {
                    IconButton(
                        onClick = { showSettings = true },
                        modifier = Modifier.size(48.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Settings,
                            contentDescription = "Ayarlar",
                            tint = UlcAccentAmber
                        )
                    }
                }
            )
        },
        bottomBar = {
            Column(modifier = Modifier.background(UlcCard)) {
                LinearProgressIndicator(
                    progress = { progress },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(3.dp),
                    color = UlcAccentAmber,
                    trackColor = UlcBackground
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 68.dp)
                        .padding(horizontal = 16.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Müzik Kütüphanesi",
                            color = UlcTextPrimary,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 14.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        CrossfadeCurveCanvas(
                            mode = transitionMode,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(20.dp)
                        )
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = { progress = 0f }, modifier = Modifier.size(48.dp)) {
                            Icon(Icons.Rounded.SkipPrevious, contentDescription = "Önceki", tint = UlcTextPrimary)
                        }
                        IconButton(
                            onClick = { isPlaying = !isPlaying },
                            modifier = Modifier
                                .size(48.dp)
                                .background(UlcAccentAmber, RoundedCornerShape(12.dp))
                        ) {
                            Icon(
                                imageVector = if (isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                                contentDescription = if (isPlaying) "Duraklat" else "Oynat",
                                tint = UlcBackground
                            )
                        }
                        IconButton(onClick = { progress = 0f }, modifier = Modifier.size(48.dp)) {
                            Icon(Icons.Rounded.SkipNext, contentDescription = "Sonraki", tint = UlcTextPrimary)
                        }
                    }
                }
                NavigationBar(containerColor = UlcBackground) {
                    UlcTab.entries.forEach { tab ->
                        val selected = tab == selectedTab
                        NavigationBarItem(
                            selected = selected,
                            onClick = { selectedTab = tab },
                            icon = { Icon(tab.icon, contentDescription = tab.label) },
                            label = { Text(tab.label, maxLines = 1) },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = UlcAccentAmber,
                                selectedTextColor = UlcAccentAmber,
                                unselectedIconColor = UlcTextSecondary,
                                unselectedTextColor = UlcTextSecondary,
                                indicatorColor = UlcCard
                            )
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .padding(horizontal = 16.dp, vertical = 12.dp)
        ) {
            when (selectedTab) {
                UlcTab.FOLDER -> SimpleInfoList(
                    title = "Varsayılan Klasör ($defaultFolder)",
                    rows = listOf(
                        "Yalnızca seçili klasördeki .mp3 ve .wav dosyaları listelenir.",
                        "Tümünü çal, karıştır ve tekrar kontrolleri hazır.",
                        "Her parçada Beğen, Sıradaki Yap, Sıraya Ekle ve Listeye Ekle işlemleri sunulur."
                    )
                )
                UlcTab.PLAYLISTS -> SimpleInfoList(
                    title = "Çalma Listeleri",
                    rows = listOf(
                        "Beğenilenler otomatik liste olarak Room veritabanında tutulur.",
                        "Liste oluşturma, yeniden adlandırma, silme ve sıralama desteklenir."
                    )
                )
                UlcTab.FILES -> SimpleInfoList(
                    title = "Dosya Tarayıcısı",
                    rows = listOf(
                        "Yalnızca mp3/wav içeren ve gizlenmeyen klasörler görünür.",
                        "MediaStore ve Storage Access Framework kullanılır; MANAGE_EXTERNAL_STORAGE istenmez."
                    )
                )
                UlcTab.YOUTUBE -> Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = "YouTube (Resmi IFrame)",
                        color = UlcTextPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp
                    )
                    Text(
                        text = "Yalnızca resmi IFrame oynatıcısı ekran açıkken kullanılır. İndirme, dönüştürme ve arka plan oynatma yoktur.",
                        color = UlcTextSecondary,
                        fontSize = 13.sp
                    )
                    OutlinedTextField(
                        value = youtubeIdInput,
                        onValueChange = { youtubeIdInput = it },
                        label = { Text("YouTube Video Kimliği") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    TextButton(
                        onClick = { activeYoutubeId = youtubeIdInput.trim() },
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .widthIn(min = 120.dp)
                    ) {
                        Text("IFrame ile Aç", color = UlcAccentCyan, fontWeight = FontWeight.SemiBold)
                    }
                    if (activeYoutubeId.isNotBlank()) {
                        OfficialYouTubePlayer(videoId = activeYoutubeId)
                    }
                }
            }
        }
    }

    if (showSettings) {
        AlertDialog(
            onDismissRequest = { showSettings = false },
            containerColor = UlcCard,
            title = { Text("Ayarlar", color = UlcTextPrimary, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Crossfade: $crossfadeSec sn", color = UlcTextPrimary, fontSize = 13.sp)
                    Slider(
                        value = crossfadeSec.toFloat(),
                        onValueChange = { crossfadeSec = it.toInt().coerceIn(1, 12) },
                        valueRange = 1f..12f
                    )
                    SettingSwitch("BPM eşleştirme (öncelikli)", matchBpm) { matchBpm = it }
                    SettingSwitch("Fade-out öncesi geçiş", avoidFadeOut) { avoidFadeOut = it }
                    SettingSwitch("Sessiz baş/son atla", skipSilence) { skipSilence = it }
                    SettingSwitch("Arka planda çalma", backgroundPlayback) { backgroundPlayback = it }
                    Text(
                        text = "ULC Player · Sürüm ${BuildConfig.VERSION_NAME}\nMustafa ULUCA · ulcbilisim.com.tr",
                        color = UlcTextSecondary,
                        fontSize = 12.sp
                    )
                }
            },
            confirmButton = {
                TextButton(
                    onClick = { showSettings = false },
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Text("Tamam", color = UlcAccentAmber)
                }
            }
        )
    }
}

@Composable
private fun SettingSwitch(label: String, checked: Boolean, onCheckedChange: (Boolean) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onCheckedChange(!checked) }
            .heightIn(min = 48.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(label, color = UlcTextPrimary, fontSize = 13.sp, modifier = Modifier.weight(1f))
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}

@Composable
private fun SimpleInfoList(title: String, rows: List<String>) {
    LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Text(title, color = UlcTextPrimary, fontWeight = FontWeight.Bold, fontSize = 18.sp)
            Spacer(modifier = Modifier.height(4.dp))
        }
        items(rows) { row ->
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(UlcCard, RoundedCornerShape(14.dp))
                    .padding(16.dp)
            ) {
                Text(row, color = UlcTextSecondary, fontSize = 14.sp)
            }
        }
    }
}

@Composable
private fun CrossfadeCurveCanvas(mode: TransitionMode, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val pathA = Path()
        val pathB = Path()
        val steps = 24
        for (i in 0..steps) {
            val t = i / steps.toFloat()
            val x = t * w
            val smooth = if (mode == TransitionMode.SMART) t * t * (3f - 2f * t) else t
            val gainA = if (mode == TransitionMode.OFF) (if (t < 0.5f) 1f else 0f) else cos(smooth * PI * 0.5).toFloat()
            val gainB = if (mode == TransitionMode.OFF) (if (t < 0.5f) 0f else 1f) else sin(smooth * PI * 0.5).toFloat()
            val yA = (1f - gainA) * (h - 4f) + 2f
            val yB = (1f - gainB) * (h - 4f) + 2f
            if (i == 0) {
                pathA.moveTo(x, yA)
                pathB.moveTo(x, yB)
            } else {
                pathA.lineTo(x, yA)
                pathB.lineTo(x, yB)
            }
        }
        drawLine(Color(0xFF2A3242), Offset(0f, h - 2f), Offset(w, h - 2f), strokeWidth = 1.5f)
        drawPath(pathA, color = UlcAccentAmber, style = Stroke(width = 3f, cap = StrokeCap.Round))
        drawPath(pathB, color = UlcAccentCyan, style = Stroke(width = 3f, cap = StrokeCap.Round))
    }
}
