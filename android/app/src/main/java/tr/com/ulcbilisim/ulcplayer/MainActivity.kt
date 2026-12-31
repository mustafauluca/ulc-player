package tr.com.ulcbilisim.ulcplayer

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Delete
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
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.core.stringSetPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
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

private val Context.playerPrefs by preferencesDataStore("ulc_player_settings")

private object PrefKeys {
    val FIRST_LAUNCH_DONE = booleanPreferencesKey("first_launch_setup_done")
    val DEFAULT_FOLDER_URI = stringPreferencesKey("default_folder_uri")
    val HIDDEN_FOLDER_URIS = stringSetPreferencesKey("hidden_folder_uris")
    val TRANSITION_MODE = stringPreferencesKey("transition_mode")
    val CROSSFADE_SEC = intPreferencesKey("crossfade_sec")
    val MATCH_BPM = booleanPreferencesKey("match_bpm")
    val AVOID_FADE_OUT = booleanPreferencesKey("avoid_fade_out")
    val SKIP_SILENCE = booleanPreferencesKey("skip_silence")
    val BACKGROUND_PLAYBACK = booleanPreferencesKey("background_playback")
}

private enum class UlcTab(val label: String, val icon: ImageVector) {
    FOLDER("Klasör", Icons.Rounded.Folder),
    PLAYLISTS("Listeler", Icons.Rounded.QueueMusic),
    FILES("Dosyalar", Icons.Rounded.FolderOpen),
    YOUTUBE("YouTube", Icons.Rounded.SmartDisplay)
}

private fun requiredPermissions(): Array<String> =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        arrayOf(Manifest.permission.READ_MEDIA_AUDIO, Manifest.permission.POST_NOTIFICATIONS)
    } else {
        arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE)
    }

private fun hasAudioPermission(context: Context): Boolean {
    val perm = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        Manifest.permission.READ_MEDIA_AUDIO
    } else {
        Manifest.permission.READ_EXTERNAL_STORAGE
    }
    return ContextCompat.checkSelfPermission(context, perm) == PackageManager.PERMISSION_GRANTED
}

private fun formatFolderLabel(rawUri: String): String {
    if (rawUri.isBlank()) return "Henüz seçilmedi"
    val decoded = Uri.decode(rawUri)
    val afterTree = decoded.substringAfter("/tree/", decoded)
    return afterTree.substringAfter(":", afterTree).ifBlank { decoded }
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
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var selectedTab by remember { mutableStateOf(UlcTab.FOLDER) }
    var showSettings by remember { mutableStateOf(false) }
    var showFirstLaunchDialog by remember { mutableStateOf(false) }
    var prefsLoaded by remember { mutableStateOf(false) }

    var audioPermissionGranted by remember { mutableStateOf(hasAudioPermission(context)) }
    var defaultFolderUri by remember { mutableStateOf("") }
    var hiddenFolderUris by remember { mutableStateOf(setOf<String>()) }

    var isPlaying by remember { mutableStateOf(false) }
    var progress by remember { mutableFloatStateOf(0.28f) }
    var crossfadeSec by remember { mutableIntStateOf(5) }
    var transitionMode by remember { mutableStateOf(TransitionMode.SMART) }
    var matchBpm by remember { mutableStateOf(true) }
    var avoidFadeOut by remember { mutableStateOf(true) }
    var skipSilence by remember { mutableStateOf(true) }
    var backgroundPlayback by remember { mutableStateOf(true) }
    var youtubeIdInput by remember { mutableStateOf("") }
    var activeYoutubeId by remember { mutableStateOf("") }

    // Persistable SAF default folder picker
    val defaultFolderPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocumentTree()
    ) { uri: Uri? ->
        if (uri != null) {
            try {
                context.contentResolver.takePersistableUriPermission(
                    uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION
                )
            } catch (_: SecurityException) {
            }
            defaultFolderUri = uri.toString()
            scope.launch {
                context.playerPrefs.edit {
                    it[PrefKeys.DEFAULT_FOLDER_URI] = uri.toString()
                    it[PrefKeys.FIRST_LAUNCH_DONE] = true
                }
            }
        }
        showFirstLaunchDialog = false
    }

    // Persistable SAF hidden folder picker
    val hiddenFolderPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocumentTree()
    ) { uri: Uri? ->
        if (uri != null) {
            val next = hiddenFolderUris + uri.toString()
            hiddenFolderUris = next
            scope.launch {
                context.playerPrefs.edit { it[PrefKeys.HIDDEN_FOLDER_URIS] = next }
            }
        }
    }

    // Runtime audio (+ notifications on API 33+) permission launcher
    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) {
        audioPermissionGranted = hasAudioPermission(context)
        if (showFirstLaunchDialog) {
            defaultFolderPicker.launch(null)
        }
    }

    // Load saved settings & show first-launch permission/folder prompt once
    LaunchedEffect(Unit) {
        val prefs = context.playerPrefs.data.first()
        defaultFolderUri = prefs[PrefKeys.DEFAULT_FOLDER_URI].orEmpty()
        hiddenFolderUris = prefs[PrefKeys.HIDDEN_FOLDER_URIS].orEmpty()
        crossfadeSec = (prefs[PrefKeys.CROSSFADE_SEC] ?: 5).coerceIn(1, 12)
        transitionMode = runCatching {
            TransitionMode.valueOf(prefs[PrefKeys.TRANSITION_MODE] ?: TransitionMode.SMART.name)
        }.getOrDefault(TransitionMode.SMART)
        matchBpm = prefs[PrefKeys.MATCH_BPM] ?: true
        avoidFadeOut = prefs[PrefKeys.AVOID_FADE_OUT] ?: true
        skipSilence = prefs[PrefKeys.SKIP_SILENCE] ?: true
        backgroundPlayback = prefs[PrefKeys.BACKGROUND_PLAYBACK] ?: true

        val setupDone = prefs[PrefKeys.FIRST_LAUNCH_DONE] ?: false
        audioPermissionGranted = hasAudioPermission(context)
        if (!setupDone || !audioPermissionGranted || defaultFolderUri.isBlank()) {
            showFirstLaunchDialog = !setupDone
        }
        prefsLoaded = true
    }

    fun persistSettings() {
        scope.launch {
            context.playerPrefs.edit {
                it[PrefKeys.TRANSITION_MODE] = transitionMode.name
                it[PrefKeys.CROSSFADE_SEC] = crossfadeSec
                it[PrefKeys.MATCH_BPM] = matchBpm
                it[PrefKeys.AVOID_FADE_OUT] = avoidFadeOut
                it[PrefKeys.SKIP_SILENCE] = skipSilence
                it[PrefKeys.BACKGROUND_PLAYBACK] = backgroundPlayback
            }
        }
    }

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
                        onClick = {
                            audioPermissionGranted = hasAudioPermission(context)
                            showSettings = true
                        },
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
                            text = if (defaultFolderUri.isBlank()) "Klasör seçilmedi" else formatFolderLabel(defaultFolderUri),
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
                UlcTab.FOLDER -> Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = "Varsayılan Klasör",
                        color = UlcTextPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 20.sp
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(UlcCard, RoundedCornerShape(14.dp))
                            .padding(16.dp)
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(
                                text = formatFolderLabel(defaultFolderUri),
                                color = UlcTextPrimary,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 14.sp
                            )
                            Text(
                                text = if (audioPermissionGranted) {
                                    "Müzik erişim izni verildi. Yalnızca bu klasördeki .mp3 ve .wav dosyaları gösterilir."
                                } else {
                                    "Müzik dosyalarınızı görmek için klasör ve ses izni gereklidir."
                                },
                                color = UlcTextSecondary,
                                fontSize = 13.sp
                            )
                            if (!audioPermissionGranted || defaultFolderUri.isBlank()) {
                                Button(
                                    onClick = {
                                        if (!audioPermissionGranted) {
                                            permissionLauncher.launch(requiredPermissions())
                                        } else {
                                            defaultFolderPicker.launch(null)
                                        }
                                    },
                                    colors = ButtonDefaults.buttonColors(containerColor = UlcAccentAmber),
                                    modifier = Modifier.heightIn(min = 48.dp)
                                ) {
                                    Text("İzin Ver ve Klasör Seç", color = UlcBackground, fontWeight = FontWeight.SemiBold)
                                }
                            }
                        }
                    }
                }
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
                        "Gizlenen klasör sayısı: ${hiddenFolderUris.size}",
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

    // First-launch folder & audio permission prompt
    if (prefsLoaded && showFirstLaunchDialog) {
        AlertDialog(
            onDismissRequest = {
                showFirstLaunchDialog = false
                scope.launch {
                    context.playerPrefs.edit { it[PrefKeys.FIRST_LAUNCH_DONE] = true }
                }
            },
            containerColor = UlcCard,
            title = {
                Text(
                    text = "Klasör ve Ses İzni",
                    color = UlcTextPrimary,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Text(
                    text = "ULC Player yalnızca cihazınızdaki .mp3 ve .wav dosyalarını çalmak için ses izni ve seçtiğiniz müzik klasörüne erişim ister. Bu ayarları daha sonra Ayarlar menüsünden değiştirebilirsiniz.",
                    color = UlcTextSecondary,
                    fontSize = 14.sp
                )
            },
            confirmButton = {
                Button(
                    onClick = { permissionLauncher.launch(requiredPermissions()) },
                    colors = ButtonDefaults.buttonColors(containerColor = UlcAccentAmber),
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Text("İzin Ver ve Klasör Seç", color = UlcBackground, fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(
                    onClick = {
                        showFirstLaunchDialog = false
                        scope.launch {
                            context.playerPrefs.edit { it[PrefKeys.FIRST_LAUNCH_DONE] = true }
                        }
                    },
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Text("Daha Sonra", color = UlcTextSecondary)
                }
            }
        )
    }

    if (showSettings) {
        AlertDialog(
            onDismissRequest = {
                persistSettings()
                showSettings = false
            },
            containerColor = UlcCard,
            title = { Text("Ayarlar", color = UlcTextPrimary, fontWeight = FontWeight.Bold) },
            text = {
                Column(
                    modifier = Modifier.verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text("Müzik Klasörü ve İzinler", color = UlcAccentAmber, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                    Text(
                        text = "Varsayılan: ${formatFolderLabel(defaultFolderUri)}",
                        color = UlcTextPrimary,
                        fontSize = 13.sp
                    )
                    Button(
                        onClick = { defaultFolderPicker.launch(null) },
                        colors = ButtonDefaults.buttonColors(containerColor = UlcAccentAmber),
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 48.dp)
                    ) {
                        Text("Varsayılan Klasörü Değiştir", color = UlcBackground, fontWeight = FontWeight.SemiBold)
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            onClick = { permissionLauncher.launch(requiredPermissions()) },
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                        ) {
                            Text(
                                text = if (audioPermissionGranted) "İzni Yenile" else "İzin İste",
                                color = UlcAccentCyan,
                                fontSize = 12.sp,
                                maxLines = 1
                            )
                        }
                        OutlinedButton(
                            onClick = {
                                val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                                    data = Uri.fromParts("package", context.packageName, null)
                                }
                                context.startActivity(intent)
                            },
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                        ) {
                            Text("Sistem İzni", color = UlcTextPrimary, fontSize = 12.sp, maxLines = 1)
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("Gizlenen Klasörler (${hiddenFolderUris.size})", color = UlcTextPrimary, fontSize = 13.sp)
                        TextButton(
                            onClick = { hiddenFolderPicker.launch(null) },
                            modifier = Modifier.heightIn(min = 44.dp)
                        ) {
                            Text("Klasör Ekle", color = UlcAccentCyan, fontSize = 12.sp)
                        }
                    }
                    hiddenFolderUris.forEach { uriStr ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(UlcBackground, RoundedCornerShape(10.dp))
                                .padding(horizontal = 12.dp, vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = formatFolderLabel(uriStr),
                                color = UlcTextSecondary,
                                fontSize = 12.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                            IconButton(
                                onClick = {
                                    val next = hiddenFolderUris - uriStr
                                    hiddenFolderUris = next
                                    scope.launch {
                                        context.playerPrefs.edit { it[PrefKeys.HIDDEN_FOLDER_URIS] = next }
                                    }
                                },
                                modifier = Modifier.size(44.dp)
                            ) {
                                Icon(Icons.Rounded.Delete, contentDescription = "Kaldır", tint = UlcTextSecondary)
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(4.dp))
                    Text("Geçiş Modu", color = UlcAccentAmber, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf(
                            TransitionMode.OFF to "Kapalı",
                            TransitionMode.NORMAL to "Normal",
                            TransitionMode.SMART to "Smart"
                        ).forEach { (mode, label) ->
                            val selected = transitionMode == mode
                            OutlinedButton(
                                onClick = {
                                    transitionMode = mode
                                    persistSettings()
                                },
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 44.dp)
                            ) {
                                Text(
                                    text = label,
                                    color = if (selected) UlcAccentAmber else UlcTextSecondary,
                                    fontSize = 11.sp,
                                    maxLines = 1
                                )
                            }
                        }
                    }

                    Text("Crossfade: $crossfadeSec sn", color = UlcTextPrimary, fontSize = 13.sp)
                    Slider(
                        value = crossfadeSec.toFloat(),
                        onValueChange = { crossfadeSec = it.toInt().coerceIn(1, 12) },
                        valueRange = 1f..12f
                    )
                    SettingSwitch("BPM eşleştirme (öncelikli)", matchBpm) { matchBpm = it; persistSettings() }
                    SettingSwitch("Fade-out öncesi geçiş", avoidFadeOut) { avoidFadeOut = it; persistSettings() }
                    SettingSwitch("Sessiz baş/son atla", skipSilence) { skipSilence = it; persistSettings() }
                    SettingSwitch("Arka planda çalma", backgroundPlayback) { backgroundPlayback = it; persistSettings() }
                    Text(
                        text = "ULC Player · Sürüm ${BuildConfig.VERSION_NAME}\nMustafa ULUCA · ulcbilisim.com.tr",
                        color = UlcTextSecondary,
                        fontSize = 12.sp
                    )
                }
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        persistSettings()
                        showSettings = false
                    },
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
