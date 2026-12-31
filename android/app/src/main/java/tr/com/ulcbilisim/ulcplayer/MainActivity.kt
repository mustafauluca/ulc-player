package tr.com.ulcbilisim.ulcplayer

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.Toast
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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.FormatListBulleted
import androidx.compose.material.icons.automirrored.rounded.PlaylistAdd
import androidx.compose.material.icons.automirrored.rounded.PlaylistPlay
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.QueueMusic
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.SelectAll
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material.icons.rounded.SkipPrevious
import androidx.compose.material.icons.rounded.SmartDisplay
import androidx.compose.material.icons.rounded.ViewAgenda
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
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
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.compose.material3.SliderDefaults
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import tr.com.ulcbilisim.ulcplayer.ads.AdManager
import tr.com.ulcbilisim.ulcplayer.audio.AudioFolderGroup
import tr.com.ulcbilisim.ulcplayer.audio.AudioScanner
import tr.com.ulcbilisim.ulcplayer.audio.AudioTrackItem
import tr.com.ulcbilisim.ulcplayer.audio.TransitionMode
import tr.com.ulcbilisim.ulcplayer.data.HistoryEntry
import tr.com.ulcbilisim.ulcplayer.data.HistoryStore
import tr.com.ulcbilisim.ulcplayer.data.PlaylistStore
import tr.com.ulcbilisim.ulcplayer.data.UserPlaylist
import tr.com.ulcbilisim.ulcplayer.theme.UlcAccentAmber
import java.util.UUID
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
    val PLAYLISTS_JSON = stringPreferencesKey("playlists_json")
    val PLAY_HISTORY_JSON = stringPreferencesKey("play_history_json")
    val HISTORY_HOURS = intPreferencesKey("history_hours")
    val COMPACT_LIST_VIEW = booleanPreferencesKey("compact_list_view")
    val ROTATION_LOCKED = booleanPreferencesKey("rotation_locked")
}

private const val QUICK_PREFS_NAME = "ulc_quick_prefs"
private const val QUICK_KEY_ROTATION_LOCKED = "rotation_locked"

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

private fun formatDuration(ms: Long): String {
    if (ms <= 0L) return ""
    val totalSec = ms / 1000L
    val min = totalSec / 60L
    val sec = totalSec % 60L
    return "%d:%02d".format(min, sec)
}

private fun formatSizeMb(bytes: Long): String {
    if (bytes <= 0L) return ""
    val mb = bytes / (1024.0 * 1024.0)
    return "%.1f MB".format(mb)
}

class MainActivity : ComponentActivity() {
    private fun applyRotationLock(locked: Boolean) {
        requestedOrientation = if (locked) {
            ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
        } else {
            ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val quickPrefs = getSharedPreferences(QUICK_PREFS_NAME, Context.MODE_PRIVATE)
        val initialRotationLocked = quickPrefs.getBoolean(QUICK_KEY_ROTATION_LOCKED, true)
        applyRotationLock(initialRotationLocked)
        enableEdgeToEdge()
        val adManager = AdManager(applicationContext)

        setContent {
            LaunchedEffect(Unit) {
                adManager.requestConsentAndMaybeShowOnce(this@MainActivity, isUnder18 = false)
            }
            UlcPlayerTheme {
                UlcPlayerApp(
                    initialRotationLocked = initialRotationLocked,
                    onRotationLockChanged = { locked ->
                        quickPrefs.edit().putBoolean(QUICK_KEY_ROTATION_LOCKED, locked).apply()
                        applyRotationLock(locked)
                    }
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun UlcPlayerApp(
    initialRotationLocked: Boolean,
    onRotationLockChanged: (Boolean) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val isProFlavor = !BuildConfig.ADS_ENABLED
    val accentPrimary = if (isProFlavor) Color(0xFF10B981) else UlcAccentAmber
    val accentSecondary = if (isProFlavor) Color(0xFFFACC15) else UlcAccentCyan

    var selectedTab by remember { mutableStateOf(UlcTab.FOLDER) }
    var showSettings by remember { mutableStateOf(false) }
    var showFirstLaunchDialog by remember { mutableStateOf(false) }
    var prefsLoaded by remember { mutableStateOf(false) }

    var audioPermissionGranted by remember { mutableStateOf(hasAudioPermission(context)) }
    var defaultFolderUri by remember { mutableStateOf("") }
    var hiddenFolderUris by remember { mutableStateOf(setOf<String>()) }

    // Scanned audio libraries
    var safTracks by remember { mutableStateOf<List<AudioTrackItem>>(emptyList()) }
    var deviceTracks by remember { mutableStateOf<List<AudioTrackItem>>(emptyList()) }
    var folderGroups by remember { mutableStateOf<List<AudioFolderGroup>>(emptyList()) }
    var openedDeviceFolder by remember { mutableStateOf<String?>(null) }
    var isScanning by remember { mutableStateOf(false) }
    var scanNonce by remember { mutableIntStateOf(0) }
    var showAllDeviceInFolderTab by remember { mutableStateOf(false) }

    // Playlists, history archive, view mode & multi-selection state
    var playlists by remember { mutableStateOf(PlaylistStore.defaultPlaylists()) }
    var playHistory by remember { mutableStateOf<List<HistoryEntry>>(emptyList()) }
    var historyHours by remember { mutableIntStateOf(6) }
    var compactListView by remember { mutableStateOf(true) }
    var rotationLocked by remember { mutableStateOf(initialRotationLocked) }
    var openedPlaylistId by remember { mutableStateOf<String?>(null) }
    var showQueueInPlaylists by remember { mutableStateOf(false) }
    var showHistoryInPlaylists by remember { mutableStateOf(false) }
    var folderSelectionMode by remember { mutableStateOf(false) }
    var folderSelectedIds by remember { mutableStateOf(setOf<String>()) }
    var deviceFolderSelectionMode by remember { mutableStateOf(false) }
    var deviceFolderSelectedIds by remember { mutableStateOf(setOf<String>()) }
    var pendingPlaylistTracks by remember { mutableStateOf<List<AudioTrackItem>?>(null) }
    var showNewPlaylistDialog by remember { mutableStateOf(false) }
    var cachedDurations by remember { mutableStateOf<Map<String, Long>>(emptyMap()) }

    // Playback queue & state
    var playQueue by remember { mutableStateOf<List<AudioTrackItem>>(emptyList()) }
    var currentIndex by remember { mutableIntStateOf(-1) }
    var currentTrack by remember { mutableStateOf<AudioTrackItem?>(null) }
    var isPlaying by remember { mutableStateOf(false) }
    var progress by remember { mutableFloatStateOf(0f) }
    var isSeeking by remember { mutableStateOf(false) }
    var seekProgress by remember { mutableFloatStateOf(0f) }
    var positionMs by remember { mutableLongStateOf(0L) }
    var durationMs by remember { mutableLongStateOf(0L) }
    var activeDeck by remember { mutableIntStateOf(0) }
    var isCrossfading by remember { mutableStateOf(false) }
    val crossfadeJobRef = remember { arrayOf<Job?>(null) }

    var crossfadeSec by remember { mutableIntStateOf(5) }
    var transitionMode by remember { mutableStateOf(TransitionMode.SMART) }
    var matchBpm by remember { mutableStateOf(true) }
    var avoidFadeOut by remember { mutableStateOf(true) }
    var skipSilence by remember { mutableStateOf(true) }
    var backgroundPlayback by remember { mutableStateOf(true) }
    var youtubeIdInput by remember { mutableStateOf("") }
    var activeYoutubeId by remember { mutableStateOf("") }

    // Compute tracks played within configured 6/12/24h window for top-left * marker
    val recentHistoryEntries = remember(playHistory, historyHours) {
        HistoryStore.filterByHours(playHistory, historyHours)
    }
    val recentTrackIds = remember(recentHistoryEntries) {
        recentHistoryEntries.map { it.track.id }.toSet()
    }

    // Dual ExoPlayer decks (handleAudioFocus=false on both prevents one deck pausing/ducking the other during overlap)
    val decks = remember {
        val attrs = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build()
        arrayOf(
            ExoPlayer.Builder(context)
                .setAudioAttributes(attrs, false)
                .setHandleAudioBecomingNoisy(true)
                .build(),
            ExoPlayer.Builder(context)
                .setAudioAttributes(attrs, false)
                .setHandleAudioBecomingNoisy(true)
                .build()
        )
    }

    DisposableEffect(Unit) {
        onDispose {
            crossfadeJobRef[0]?.cancel()
            decks[0].release()
            decks[1].release()
        }
    }

    fun recordPlayedTrack(track: AudioTrackItem) {
        val enriched = if (track.durationMs <= 0L) {
            track.copy(durationMs = cachedDurations[track.id] ?: 0L)
        } else {
            track
        }
        val updated = HistoryStore.pruneTo24h(listOf(HistoryEntry(enriched, System.currentTimeMillis())) + playHistory)
        playHistory = updated
        scope.launch {
            context.playerPrefs.edit { it[PrefKeys.PLAY_HISTORY_JSON] = HistoryStore.encode(updated) }
        }
    }

    fun cancelActiveCrossfade() {
        crossfadeJobRef[0]?.cancel()
        crossfadeJobRef[0] = null
        isCrossfading = false
    }

    fun playTrackAt(trackList: List<AudioTrackItem>, index: Int) {
        if (index !in trackList.indices) return
        val track = trackList[index]
        cancelActiveCrossfade()
        playQueue = trackList
        currentIndex = index
        currentTrack = track
        val player = decks[activeDeck]
        val other = decks[1 - activeDeck]
        other.pause()
        other.volume = 0f
        player.volume = 1f
        player.setMediaItem(MediaItem.fromUri(track.uri))
        player.prepare()
        player.play()
        isPlaying = true
        positionMs = 0L
        durationMs = track.durationMs.takeIf { it > 0L } ?: (cachedDurations[track.id] ?: 0L)
        progress = 0f
        recordPlayedTrack(track)
    }

    fun enqueueNext(track: AudioTrackItem) {
        val mutable = playQueue.toMutableList()
        if (currentIndex in mutable.indices) {
            mutable.removeAll { it.id == track.id && mutable.indexOf(it) != currentIndex }
            val safeCurrent = mutable.indexOfFirst { it.id == currentTrack?.id }.coerceAtLeast(0)
            mutable.add((safeCurrent + 1).coerceAtMost(mutable.size), track)
            currentIndex = safeCurrent
            playQueue = mutable
        } else {
            playTrackAt(listOf(track), 0)
        }
    }

    fun enqueueEnd(track: AudioTrackItem) {
        if (playQueue.isEmpty()) {
            playTrackAt(listOf(track), 0)
        } else if (playQueue.none { it.id == track.id }) {
            playQueue = playQueue + track
        }
        Toast.makeText(context, "\"${track.title}\" sıraya eklendi", Toast.LENGTH_SHORT).show()
    }

    fun enqueueMany(tracks: List<AudioTrackItem>) {
        if (tracks.isEmpty()) return
        if (playQueue.isEmpty()) {
            playTrackAt(tracks, 0)
            Toast.makeText(context, "${tracks.size} parça sıraya eklendi ve başlatıldı", Toast.LENGTH_SHORT).show()
        } else {
            val existingIds = playQueue.map { it.id }.toSet()
            val toAdd = tracks.filter { it.id !in existingIds }
            if (toAdd.isNotEmpty()) {
                playQueue = playQueue + toAdd
                Toast.makeText(context, "${toAdd.size} parça sıraya eklendi", Toast.LENGTH_SHORT).show()
            } else {
                Toast.makeText(context, "Seçili parçalar zaten sırada", Toast.LENGTH_SHORT).show()
            }
        }
    }

    fun savePlaylists(updated: List<UserPlaylist>) {
        playlists = updated
        scope.launch {
            context.playerPrefs.edit { it[PrefKeys.PLAYLISTS_JSON] = PlaylistStore.encode(updated) }
        }
    }

    fun addTracksToPlaylist(playlistId: String, tracks: List<AudioTrackItem>) {
        if (tracks.isEmpty()) return
        val target = playlists.firstOrNull { it.id == playlistId } ?: return
        val existingIds = target.tracks.map { it.id }.toSet()
        val toAdd = tracks.filter { it.id !in existingIds }
        val updated = playlists.map { pl ->
            if (pl.id == playlistId) pl.copy(tracks = pl.tracks + toAdd) else pl
        }
        savePlaylists(updated)
        val msg = if (toAdd.isNotEmpty()) {
            "${toAdd.size} parça \"${target.name}\" listesine eklendi"
        } else {
            "Seçili parçalar \"${target.name}\" listesinde zaten var"
        }
        Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
    }

    fun createPlaylistAndMaybeAdd(name: String, initialTracks: List<AudioTrackItem> = emptyList()) {
        val trimmed = name.trim()
        if (trimmed.isEmpty()) return
        val newPl = UserPlaylist(
            id = "pl_${UUID.randomUUID().toString().take(8)}",
            name = trimmed,
            isSystemLiked = false,
            tracks = initialTracks.distinctBy { it.id }
        )
        savePlaylists(playlists + newPl)
        val msg = if (newPl.tracks.isNotEmpty()) {
            "\"$trimmed\" oluşturuldu (${newPl.tracks.size} parça eklendi)"
        } else {
            "\"$trimmed\" listesi oluşturuldu"
        }
        Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
    }

    fun removeTrackFromPlaylist(playlistId: String, trackId: String) {
        val updated = playlists.map { pl ->
            if (pl.id == playlistId) pl.copy(tracks = pl.tracks.filterNot { it.id == trackId }) else pl
        }
        savePlaylists(updated)
    }

    fun deletePlaylistById(playlistId: String) {
        val updated = playlists.filterNot { it.id == playlistId && !it.isSystemLiked }
        savePlaylists(updated)
        if (openedPlaylistId == playlistId) openedPlaylistId = null
        Toast.makeText(context, "Liste silindi", Toast.LENGTH_SHORT).show()
    }

    fun startCrossfadeToNext() {
        if (playQueue.isEmpty() || isCrossfading) return
        val nextIndex = if (currentIndex + 1 < playQueue.size) currentIndex + 1 else 0
        val nextTrack = playQueue[nextIndex]
        val outgoingDeck = activeDeck
        val incomingDeck = 1 - activeDeck
        val outPlayer = decks[outgoingDeck]
        val inPlayer = decks[incomingDeck]

        if (transitionMode == TransitionMode.OFF || nextTrack.id == currentTrack?.id || !outPlayer.isPlaying) {
            playTrackAt(playQueue, nextIndex)
            return
        }

        cancelActiveCrossfade()
        isCrossfading = true
        inPlayer.volume = 0f
        inPlayer.setMediaItem(MediaItem.fromUri(nextTrack.uri))
        inPlayer.prepare()

        val fadeDurationMs = (crossfadeSec.coerceIn(1, 12) * 1000L)
        crossfadeJobRef[0] = scope.launch {
            // Wait briefly until incoming deck finishes buffering so fade is audible from the start
            var waited = 0L
            while (inPlayer.playbackState == Player.STATE_BUFFERING && waited < 1200L) {
                delay(40L)
                waited += 40L
            }
            if (inPlayer.playbackState == Player.STATE_IDLE) {
                isCrossfading = false
                playTrackAt(playQueue, nextIndex)
                return@launch
            }
            inPlayer.play()
            recordPlayedTrack(nextTrack)

            val stepDelay = 40L
            val steps = (fadeDurationMs / stepDelay).toInt().coerceIn(12, 300)
            for (i in 1..steps) {
                val t = i / steps.toFloat()
                val smooth = if (transitionMode == TransitionMode.SMART) t * t * (3f - 2f * t) else t
                outPlayer.volume = cos(smooth * PI * 0.5).toFloat().coerceIn(0f, 1f)
                inPlayer.volume = sin(smooth * PI * 0.5).toFloat().coerceIn(0f, 1f)
                delay(stepDelay)
            }
            outPlayer.pause()
            outPlayer.volume = 0f
            inPlayer.volume = 1f
            activeDeck = incomingDeck
            currentIndex = nextIndex
            currentTrack = nextTrack
            isCrossfading = false
            isPlaying = inPlayer.isPlaying
        }
    }

    fun playPrevious() {
        if (playQueue.isEmpty()) return
        val prevIndex = if (currentIndex > 0) currentIndex - 1 else playQueue.lastIndex
        playTrackAt(playQueue, prevIndex)
    }

    // Persistent playback polling loop (keyed on Unit so buffering state NEVER kills crossfade or progress tracking!)
    LaunchedEffect(Unit) {
        while (true) {
            val player = decks[activeDeck]
            val pos = player.currentPosition.coerceAtLeast(0L)
            val liveDur = player.duration.takeIf { it > 0L } ?: 0L
            val activeItem = currentTrack
            if (liveDur > 0L && activeItem != null && cachedDurations[activeItem.id] != liveDur) {
                cachedDurations = cachedDurations + (activeItem.id to liveDur)
            }
            val dur = if (liveDur > 0L) liveDur else (activeItem?.durationMs ?: 0L)
            positionMs = pos
            durationMs = dur
            if (!isSeeking) {
                progress = if (dur > 0L) (pos.toFloat() / dur.toFloat()).coerceIn(0f, 1f) else 0f
            }
            isPlaying = player.isPlaying || (player.playbackState == Player.STATE_BUFFERING && player.playWhenReady)

            if (!isCrossfading && player.isPlaying && dur > 3000L && playQueue.size > 1) {
                val remainingMs = dur - pos
                val effectiveFadeMs = (crossfadeSec.coerceIn(1, 12) * 1000L)
                    .coerceAtMost((dur * 0.45).toLong().coerceAtLeast(1000L))
                val triggerMs = if (transitionMode == TransitionMode.OFF) 350L else effectiveFadeMs
                if (remainingMs in 1..triggerMs) {
                    startCrossfadeToNext()
                }
            } else if (!isCrossfading && player.playbackState == Player.STATE_ENDED && playQueue.isNotEmpty()) {
                val nextIndex = if (currentIndex + 1 < playQueue.size) currentIndex + 1 else 0
                playTrackAt(playQueue, nextIndex)
            }
            delay(180L)
        }
    }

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
            showAllDeviceInFolderTab = false
            scanNonce++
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
            scanNonce++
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
        scanNonce++
        if (showFirstLaunchDialog) {
            defaultFolderPicker.launch(null)
        }
    }

    // Load saved settings & trigger first-launch dialog once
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
        playlists = PlaylistStore.decode(prefs[PrefKeys.PLAYLISTS_JSON])
        playHistory = HistoryStore.decode(prefs[PrefKeys.PLAY_HISTORY_JSON])
        historyHours = (prefs[PrefKeys.HISTORY_HOURS] ?: 6).takeIf { it in listOf(6, 12, 24) } ?: 6
        compactListView = prefs[PrefKeys.COMPACT_LIST_VIEW] ?: true
        val savedRotationLock = prefs[PrefKeys.ROTATION_LOCKED] ?: true
        rotationLocked = savedRotationLock
        onRotationLockChanged(savedRotationLock)

        val setupDone = prefs[PrefKeys.FIRST_LAUNCH_DONE] ?: false
        audioPermissionGranted = hasAudioPermission(context)
        if (!setupDone) {
            showFirstLaunchDialog = true
        }
        prefsLoaded = true
        scanNonce++
    }

    // Actually scan SAF folder & MediaStore whenever folder, permission, hidden folders, or refresh changes
    LaunchedEffect(prefsLoaded, defaultFolderUri, audioPermissionGranted, hiddenFolderUris, scanNonce) {
        if (!prefsLoaded) return@LaunchedEffect
        isScanning = true
        val scannedSaf = if (defaultFolderUri.isNotBlank()) {
            AudioScanner.scanSafTree(context, defaultFolderUri, hiddenFolderUris)
        } else {
            emptyList()
        }
        val scannedDevice = if (audioPermissionGranted) {
            AudioScanner.scanMediaStore(context, hiddenFolderUris)
        } else {
            emptyList()
        }
        safTracks = scannedSaf
        deviceTracks = scannedDevice
        folderGroups = AudioScanner.groupByFolder(scannedDevice)
        if (scannedSaf.isEmpty() && scannedDevice.isNotEmpty()) {
            showAllDeviceInFolderTab = true
        }
        isScanning = false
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
                it[PrefKeys.HISTORY_HOURS] = historyHours
                it[PrefKeys.COMPACT_LIST_VIEW] = compactListView
                it[PrefKeys.ROTATION_LOCKED] = rotationLocked
            }
        }
    }

    Scaffold(
        containerColor = UlcBackground,
        topBar = {
            TopAppBar(
                title = {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "ULC Player",
                            fontWeight = FontWeight.Bold,
                            color = UlcTextPrimary
                        )
                        if (isProFlavor) {
                            Text(
                                text = "PRO",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = UlcBackground,
                                modifier = Modifier
                                    .background(accentSecondary, RoundedCornerShape(6.dp))
                                    .padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = UlcBackground),
                actions = {
                    IconButton(
                        onClick = {
                            compactListView = !compactListView
                            persistSettings()
                        },
                        modifier = Modifier.size(44.dp)
                    ) {
                        Icon(
                            imageVector = if (compactListView) Icons.Rounded.ViewAgenda else Icons.AutoMirrored.Rounded.FormatListBulleted,
                            contentDescription = if (compactListView) "Kart Görünümü" else "Kompakt Liste",
                            tint = UlcTextPrimary
                        )
                    }
                    IconButton(
                        onClick = { scanNonce++ },
                        modifier = Modifier.size(44.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Refresh,
                            contentDescription = "Yenile",
                            tint = accentSecondary
                        )
                    }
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
                            tint = accentPrimary
                        )
                    }
                }
            )
        },
        bottomBar = {
            Column(modifier = Modifier.background(UlcCard)) {
                val displayedProgress = if (isSeeking) seekProgress else progress
                val displayedPosMs = if (isSeeking && durationMs > 0L) {
                    (seekProgress * durationMs).toLong()
                } else {
                    positionMs
                }
                Slider(
                    value = displayedProgress.coerceIn(0f, 1f),
                    onValueChange = { value ->
                        if (durationMs > 0L && currentTrack != null) {
                            isSeeking = true
                            seekProgress = value
                        }
                    },
                    onValueChangeFinished = {
                        if (durationMs > 0L && currentTrack != null) {
                            cancelActiveCrossfade()
                            val other = decks[1 - activeDeck]
                            other.pause()
                            other.volume = 0f
                            val active = decks[activeDeck]
                            active.volume = 1f
                            val targetMs = (seekProgress * durationMs).toLong().coerceIn(0L, durationMs)
                            active.seekTo(targetMs)
                            positionMs = targetMs
                            progress = seekProgress
                        }
                        isSeeking = false
                    },
                    enabled = currentTrack != null && durationMs > 0L,
                    colors = SliderDefaults.colors(
                        thumbColor = accentPrimary,
                        activeTrackColor = accentPrimary,
                        inactiveTrackColor = UlcBackground
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(26.dp)
                        .padding(horizontal = 8.dp)
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 62.dp)
                        .padding(start = 14.dp, end = 10.dp, top = 0.dp, bottom = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = currentTrack?.title
                                ?: if (defaultFolderUri.isBlank()) "Klasör seçilmedi" else formatFolderLabel(defaultFolderUri),
                            color = UlcTextPrimary,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 14.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        val subText = if (currentTrack != null) {
                            buildString {
                                if (isCrossfading) {
                                    append("Crossfade · ")
                                }
                                if (durationMs > 0L) {
                                    append(formatDuration(displayedPosMs).ifEmpty { "0:00" })
                                    append(" / ")
                                    append(formatDuration(durationMs))
                                } else {
                                    append(currentTrack!!.artist)
                                }
                            }
                        } else {
                            "${safTracks.size + if (safTracks.isEmpty()) deviceTracks.size else 0} parça hazır"
                        }
                        Text(
                            text = subText,
                            color = if (isCrossfading) accentSecondary else UlcTextSecondary,
                            fontSize = 11.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        CrossfadeCurveCanvas(
                            mode = transitionMode,
                            colorA = accentPrimary,
                            colorB = accentSecondary,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(14.dp)
                        )
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = { playPrevious() }, modifier = Modifier.size(48.dp)) {
                            Icon(Icons.Rounded.SkipPrevious, contentDescription = "Önceki", tint = UlcTextPrimary)
                        }
                        IconButton(
                            onClick = {
                                val player = decks[activeDeck]
                                if (currentTrack == null) {
                                    val source = if (safTracks.isNotEmpty()) safTracks else deviceTracks
                                    if (source.isNotEmpty()) {
                                        playTrackAt(source, 0)
                                    }
                                } else if (player.isPlaying) {
                                    player.pause()
                                    isPlaying = false
                                } else {
                                    player.play()
                                    isPlaying = true
                                }
                            },
                            modifier = Modifier
                                .size(48.dp)
                                .background(accentPrimary, RoundedCornerShape(12.dp))
                        ) {
                            Icon(
                                imageVector = if (isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                                contentDescription = if (isPlaying) "Duraklat" else "Oynat",
                                tint = UlcBackground
                            )
                        }
                        IconButton(onClick = { startCrossfadeToNext() }, modifier = Modifier.size(48.dp)) {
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
                                selectedIconColor = accentPrimary,
                                selectedTextColor = accentPrimary,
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
                .padding(horizontal = 14.dp, vertical = 6.dp)
        ) {
            when (selectedTab) {
                UlcTab.FOLDER -> {
                    val displayedTracks = if (showAllDeviceInFolderTab && safTracks.isEmpty()) deviceTracks else safTracks
                    val folderHeading = when {
                        showAllDeviceInFolderTab && safTracks.isEmpty() && deviceTracks.isNotEmpty() -> "Tüm Müzikler"
                        defaultFolderUri.isNotBlank() -> formatFolderLabel(defaultFolderUri)
                        else -> "Klasör Seçilmedi"
                    }
                    val allSelected = displayedTracks.isNotEmpty() && folderSelectedIds.size == displayedTracks.size
                    LazyColumn(
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                        modifier = Modifier.fillMaxSize()
                    ) {
                        item {
                            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 2.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Text(
                                        text = folderHeading,
                                        color = UlcTextPrimary,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 18.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f)
                                    )
                                    if (displayedTracks.isNotEmpty()) {
                                        TextButton(
                                            onClick = {
                                                if (allSelected) {
                                                    folderSelectedIds = emptySet()
                                                    folderSelectionMode = false
                                                } else {
                                                    folderSelectionMode = true
                                                    folderSelectedIds = displayedTracks.map { it.id }.toSet()
                                                }
                                            },
                                            modifier = Modifier.heightIn(min = 36.dp)
                                        ) {
                                            Icon(
                                                imageVector = Icons.Rounded.SelectAll,
                                                contentDescription = null,
                                                tint = accentPrimary,
                                                modifier = Modifier.size(16.dp)
                                            )
                                            Spacer(modifier = Modifier.size(4.dp))
                                            Text(
                                                text = if (allSelected) "Temizle" else "Tümünü Seç",
                                                color = accentPrimary,
                                                fontWeight = FontWeight.SemiBold,
                                                fontSize = 12.sp,
                                                maxLines = 1
                                            )
                                        }
                                    }
                                    Text(
                                        text = "${displayedTracks.size} parça",
                                        color = accentSecondary,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Medium,
                                        maxLines = 1
                                    )
                                }
                                if (folderSelectionMode && folderSelectedIds.isNotEmpty()) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .background(UlcCard, RoundedCornerShape(12.dp))
                                            .padding(horizontal = 8.dp, vertical = 6.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        OutlinedButton(
                                            onClick = {
                                                val picked = displayedTracks.filter { it.id in folderSelectedIds }
                                                enqueueMany(picked)
                                                folderSelectionMode = false
                                                folderSelectedIds = emptySet()
                                            },
                                            modifier = Modifier
                                                .weight(1f)
                                                .heightIn(min = 40.dp)
                                        ) {
                                            Text(
                                                text = "Sıraya Ekle (${folderSelectedIds.size})",
                                                color = accentSecondary,
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                maxLines = 1
                                            )
                                        }
                                        Button(
                                            onClick = {
                                                val picked = displayedTracks.filter { it.id in folderSelectedIds }
                                                if (picked.isNotEmpty()) {
                                                    pendingPlaylistTracks = picked
                                                }
                                            },
                                            colors = ButtonDefaults.buttonColors(containerColor = accentPrimary),
                                            modifier = Modifier
                                                .weight(1f)
                                                .heightIn(min = 40.dp)
                                        ) {
                                            Icon(
                                                imageVector = Icons.AutoMirrored.Rounded.PlaylistAdd,
                                                contentDescription = null,
                                                tint = UlcBackground,
                                                modifier = Modifier.size(16.dp)
                                            )
                                            Spacer(modifier = Modifier.size(4.dp))
                                            Text(
                                                text = "Listeye Ekle",
                                                color = UlcBackground,
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                maxLines = 1
                                            )
                                        }
                                        IconButton(
                                            onClick = {
                                                folderSelectionMode = false
                                                folderSelectedIds = emptySet()
                                            },
                                            modifier = Modifier.size(38.dp)
                                        ) {
                                            Icon(
                                                Icons.Rounded.Close,
                                                contentDescription = "Kapat",
                                                tint = UlcTextSecondary,
                                                modifier = Modifier.size(18.dp)
                                            )
                                        }
                                    }
                                }
                            }
                        }
                        if (isScanning) {
                            item {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 24.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    CircularProgressIndicator(color = accentPrimary)
                                }
                            }
                        } else if (displayedTracks.isEmpty()) {
                            item {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .background(UlcCard, RoundedCornerShape(14.dp))
                                        .padding(18.dp)
                                ) {
                                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                        Text(
                                            text = if (!audioPermissionGranted) {
                                                "Müziklerinizi listelemek için ses izni ve klasör seçimi gereklidir."
                                            } else {
                                                "Bu klasörde .mp3 veya .wav dosyası bulunamadı. Ayarlardan farklı bir klasör seçebilirsiniz."
                                            },
                                            color = UlcTextSecondary,
                                            fontSize = 13.sp
                                        )
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            Button(
                                                onClick = { defaultFolderPicker.launch(null) },
                                                colors = ButtonDefaults.buttonColors(containerColor = accentPrimary),
                                                modifier = Modifier.heightIn(min = 44.dp)
                                            ) {
                                                Text("Klasör Seç", color = UlcBackground, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                                            }
                                            if (!audioPermissionGranted) {
                                                OutlinedButton(
                                                    onClick = { permissionLauncher.launch(requiredPermissions()) },
                                                    modifier = Modifier.heightIn(min = 44.dp)
                                                ) {
                                                    Text("Ses İzni Ver", color = accentSecondary, fontSize = 13.sp)
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        } else {
                            itemsIndexed(displayedTracks, key = { _, item -> item.id }) { idx, track ->
                                TrackRow(
                                    track = track,
                                    isActive = currentTrack?.id == track.id,
                                    isPlaying = currentTrack?.id == track.id && isPlaying,
                                    isRecentlyPlayed = track.id in recentTrackIds,
                                    compactMode = compactListView,
                                    displayDurationMs = track.durationMs.takeIf { it > 0L } ?: (cachedDurations[track.id] ?: 0L),
                                    accentPrimary = accentPrimary,
                                    accentSecondary = accentSecondary,
                                    selectionMode = folderSelectionMode,
                                    selected = track.id in folderSelectedIds,
                                    onToggleSelect = {
                                        folderSelectionMode = true
                                        folderSelectedIds = if (track.id in folderSelectedIds) {
                                            folderSelectedIds - track.id
                                        } else {
                                            folderSelectedIds + track.id
                                        }
                                    },
                                    onPlayNow = { playTrackAt(displayedTracks, idx) },
                                    onPlayNext = { enqueueNext(track) },
                                    onAddToQueue = { enqueueEnd(track) },
                                    onAddToPlaylist = { pendingPlaylistTracks = listOf(track) }
                                )
                            }
                        }
                    }
                }
                UlcTab.PLAYLISTS -> {
                    val activePlaylist = openedPlaylistId?.let { id -> playlists.firstOrNull { it.id == id } }
                    if (showHistoryInPlaylists) {
                        val historyTracks = recentHistoryEntries.map { it.track }
                        LazyColumn(
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                            modifier = Modifier.fillMaxSize()
                        ) {
                            item {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    IconButton(
                                        onClick = { showHistoryInPlaylists = false },
                                        modifier = Modifier.size(48.dp)
                                    ) {
                                        Icon(
                                            Icons.AutoMirrored.Rounded.ArrowBack,
                                            contentDescription = "Geri",
                                            tint = UlcTextPrimary
                                        )
                                    }
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "Son $historyHours Saat",
                                            color = UlcTextPrimary,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 18.sp
                                        )
                                        Text(
                                            text = "${historyTracks.size} çalınan parça",
                                            color = UlcTextSecondary,
                                            fontSize = 12.sp
                                        )
                                    }
                                    if (historyTracks.isNotEmpty()) {
                                        TextButton(
                                            onClick = {
                                                playHistory = emptyList()
                                                scope.launch {
                                                    context.playerPrefs.edit { it[PrefKeys.PLAY_HISTORY_JSON] = "[]" }
                                                }
                                            },
                                            modifier = Modifier.heightIn(min = 44.dp)
                                        ) {
                                            Text("Temizle", color = accentSecondary, fontSize = 12.sp)
                                        }
                                    }
                                }
                            }
                            if (historyTracks.isEmpty()) {
                                item {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .background(UlcCard, RoundedCornerShape(14.dp))
                                            .padding(16.dp)
                                    ) {
                                        Text(
                                            text = "Son $historyHours saat içinde çalınmış parça yok. Süreyi Ayarlar menüsünden (6 / 12 / 24 saat) değiştirebilirsiniz.",
                                            color = UlcTextSecondary,
                                            fontSize = 13.sp
                                        )
                                    }
                                }
                            } else {
                                itemsIndexed(historyTracks, key = { idx, item -> "hist-${item.id}-$idx" }) { idx, track ->
                                    TrackRow(
                                        track = track,
                                        isActive = currentTrack?.id == track.id,
                                        isPlaying = currentTrack?.id == track.id && isPlaying,
                                        isRecentlyPlayed = true,
                                        compactMode = compactListView,
                                        displayDurationMs = track.durationMs.takeIf { it > 0L } ?: (cachedDurations[track.id] ?: 0L),
                                        accentPrimary = accentPrimary,
                                        accentSecondary = accentSecondary,
                                        onPlayNow = { playTrackAt(historyTracks, idx) },
                                        onPlayNext = { enqueueNext(track) },
                                        onAddToQueue = { enqueueEnd(track) },
                                        onAddToPlaylist = { pendingPlaylistTracks = listOf(track) }
                                    )
                                }
                            }
                        }
                    } else if (showQueueInPlaylists) {
                        val queueSnapshot = playQueue
                        LazyColumn(
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                            modifier = Modifier.fillMaxSize()
                        ) {
                            item {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    IconButton(
                                        onClick = { showQueueInPlaylists = false },
                                        modifier = Modifier.size(48.dp)
                                    ) {
                                        Icon(
                                            Icons.AutoMirrored.Rounded.ArrowBack,
                                            contentDescription = "Geri",
                                            tint = UlcTextPrimary
                                        )
                                    }
                                    Text(
                                        text = "Çalma Sırası (${queueSnapshot.size})",
                                        color = UlcTextPrimary,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 18.sp,
                                        modifier = Modifier.weight(1f)
                                    )
                                    if (queueSnapshot.isNotEmpty()) {
                                        TextButton(
                                            onClick = { playQueue = emptyList(); currentIndex = -1 },
                                            modifier = Modifier.heightIn(min = 44.dp)
                                        ) {
                                            Text("Temizle", color = accentSecondary, fontSize = 12.sp)
                                        }
                                    }
                                }
                            }
                            if (queueSnapshot.isEmpty()) {
                                item {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .background(UlcCard, RoundedCornerShape(14.dp))
                                            .padding(16.dp)
                                    ) {
                                        Text(
                                            text = "Sırada parça yok. Klasör veya Dosyalar sekmesinden parça ekleyebilirsiniz.",
                                            color = UlcTextSecondary,
                                            fontSize = 13.sp
                                        )
                                    }
                                }
                            } else {
                                itemsIndexed(queueSnapshot, key = { idx, item -> "${item.id}-$idx" }) { idx, track ->
                                    TrackRow(
                                        track = track,
                                        isActive = currentTrack?.id == track.id,
                                        isPlaying = currentTrack?.id == track.id && isPlaying,
                                        isRecentlyPlayed = track.id in recentTrackIds,
                                        compactMode = compactListView,
                                        displayDurationMs = track.durationMs.takeIf { it > 0L } ?: (cachedDurations[track.id] ?: 0L),
                                        accentPrimary = accentPrimary,
                                        accentSecondary = accentSecondary,
                                        onPlayNow = { playTrackAt(queueSnapshot, idx) },
                                        onPlayNext = { enqueueNext(track) },
                                        onAddToQueue = { enqueueEnd(track) },
                                        onAddToPlaylist = { pendingPlaylistTracks = listOf(track) }
                                    )
                                }
                            }
                        }
                    } else if (activePlaylist != null) {
                        LazyColumn(
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.fillMaxSize()
                        ) {
                            item {
                                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        IconButton(
                                            onClick = { openedPlaylistId = null },
                                            modifier = Modifier.size(48.dp)
                                        ) {
                                            Icon(
                                                Icons.AutoMirrored.Rounded.ArrowBack,
                                                contentDescription = "Geri",
                                                tint = UlcTextPrimary
                                            )
                                        }
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = activePlaylist.name,
                                                color = UlcTextPrimary,
                                                fontWeight = FontWeight.Bold,
                                                fontSize = 18.sp,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                            Text(
                                                text = "${activePlaylist.tracks.size} parça",
                                                color = UlcTextSecondary,
                                                fontSize = 12.sp
                                            )
                                        }
                                    }
                                    if (activePlaylist.tracks.isNotEmpty()) {
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            Button(
                                                onClick = { playTrackAt(activePlaylist.tracks, 0) },
                                                colors = ButtonDefaults.buttonColors(containerColor = accentPrimary),
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .heightIn(min = 44.dp)
                                            ) {
                                                Text("Tümünü Çal", color = UlcBackground, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                                            }
                                            OutlinedButton(
                                                onClick = { enqueueMany(activePlaylist.tracks) },
                                                modifier = Modifier
                                                    .weight(1f)
                                                    .heightIn(min = 44.dp)
                                            ) {
                                                Text("Sıraya Ekle", color = accentSecondary, fontSize = 13.sp)
                                            }
                                        }
                                    }
                                }
                            }
                            if (activePlaylist.tracks.isEmpty()) {
                                item {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .background(UlcCard, RoundedCornerShape(14.dp))
                                            .padding(16.dp)
                                    ) {
                                        Text(
                                            text = "Bu listede henüz parça yok. Klasörlere girip Tümünü Seç veya parça menüsünden Listeye Ekle seçeneğini kullanabilirsiniz.",
                                            color = UlcTextSecondary,
                                            fontSize = 13.sp
                                        )
                                    }
                                }
                            } else {
                                itemsIndexed(activePlaylist.tracks, key = { idx, item -> "${item.id}-$idx" }) { idx, track ->
                                    TrackRow(
                                        track = track,
                                        isActive = currentTrack?.id == track.id,
                                        isPlaying = currentTrack?.id == track.id && isPlaying,
                                        isRecentlyPlayed = track.id in recentTrackIds,
                                        compactMode = compactListView,
                                        displayDurationMs = track.durationMs.takeIf { it > 0L } ?: (cachedDurations[track.id] ?: 0L),
                                        accentPrimary = accentPrimary,
                                        accentSecondary = accentSecondary,
                                        removeLabel = "Listeden Kaldır",
                                        onRemove = { removeTrackFromPlaylist(activePlaylist.id, track.id) },
                                        onPlayNow = { playTrackAt(activePlaylist.tracks, idx) },
                                        onPlayNext = { enqueueNext(track) },
                                        onAddToQueue = { enqueueEnd(track) },
                                        onAddToPlaylist = { pendingPlaylistTracks = listOf(track) }
                                    )
                                }
                            }
                        }
                    } else {
                        LazyColumn(
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.fillMaxSize()
                        ) {
                            item {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "Çalma Listeleri",
                                        color = UlcTextPrimary,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 20.sp
                                    )
                                    Button(
                                        onClick = { showNewPlaylistDialog = true },
                                        colors = ButtonDefaults.buttonColors(containerColor = accentPrimary),
                                        modifier = Modifier.heightIn(min = 44.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.Add,
                                            contentDescription = null,
                                            tint = UlcBackground,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Spacer(modifier = Modifier.size(4.dp))
                                        Text("Yeni Liste", color = UlcBackground, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                                    }
                                }
                            }
                            item {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .background(UlcCard, RoundedCornerShape(14.dp))
                                        .clickable { showQueueInPlaylists = true }
                                        .padding(horizontal = 16.dp, vertical = 14.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.QueueMusic,
                                        contentDescription = null,
                                        tint = accentSecondary,
                                        modifier = Modifier.size(26.dp)
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "Aktif Çalma Sırası",
                                            color = UlcTextPrimary,
                                            fontWeight = FontWeight.SemiBold,
                                            fontSize = 15.sp
                                        )
                                        Text(
                                            text = "${playQueue.size} parça sırada",
                                            color = UlcTextSecondary,
                                            fontSize = 12.sp
                                        )
                                    }
                                }
                            }
                            item {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .background(UlcCard, RoundedCornerShape(14.dp))
                                        .clickable { showHistoryInPlaylists = true }
                                        .padding(horizontal = 16.dp, vertical = 14.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.History,
                                        contentDescription = null,
                                        tint = accentPrimary,
                                        modifier = Modifier.size(26.dp)
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "Çalma Arşivi (Son $historyHours Saat)",
                                            color = UlcTextPrimary,
                                            fontWeight = FontWeight.SemiBold,
                                            fontSize = 15.sp
                                        )
                                        Text(
                                            text = "${recentHistoryEntries.size} parça · * işareti ile gösterilir",
                                            color = UlcTextSecondary,
                                            fontSize = 12.sp
                                        )
                                    }
                                }
                            }
                            items(playlists, key = { it.id }) { pl ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .background(UlcCard, RoundedCornerShape(14.dp))
                                        .clickable { openedPlaylistId = pl.id }
                                        .padding(start = 16.dp, end = 6.dp, top = 10.dp, bottom = 10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Rounded.PlaylistPlay,
                                        contentDescription = null,
                                        tint = accentPrimary,
                                        modifier = Modifier.size(26.dp)
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = pl.name,
                                            color = UlcTextPrimary,
                                            fontWeight = FontWeight.SemiBold,
                                            fontSize = 15.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Text(
                                            text = "${pl.tracks.size} parça",
                                            color = UlcTextSecondary,
                                            fontSize = 12.sp
                                        )
                                    }
                                    if (pl.tracks.isNotEmpty()) {
                                        IconButton(
                                            onClick = { playTrackAt(pl.tracks, 0) },
                                            modifier = Modifier.size(44.dp)
                                        ) {
                                            Icon(Icons.Rounded.PlayArrow, contentDescription = "Çal", tint = accentPrimary)
                                        }
                                    }
                                    if (!pl.isSystemLiked) {
                                        IconButton(
                                            onClick = { deletePlaylistById(pl.id) },
                                            modifier = Modifier.size(44.dp)
                                        ) {
                                            Icon(Icons.Rounded.Delete, contentDescription = "Sil", tint = UlcTextSecondary)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                UlcTab.FILES -> {
                    val activeFolder = openedDeviceFolder
                    if (activeFolder != null) {
                        val tracksInFolder = folderGroups.firstOrNull { it.name == activeFolder }?.tracks.orEmpty()
                        LazyColumn(
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.fillMaxSize()
                        ) {
                            item {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    IconButton(
                                        onClick = {
                                            openedDeviceFolder = null
                                            deviceFolderSelectionMode = false
                                            deviceFolderSelectedIds = emptySet()
                                        },
                                        modifier = Modifier.size(48.dp)
                                    ) {
                                        Icon(
                                            Icons.AutoMirrored.Rounded.ArrowBack,
                                            contentDescription = "Geri",
                                            tint = UlcTextPrimary
                                        )
                                    }
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = activeFolder,
                                            color = UlcTextPrimary,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 18.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Text(
                                            text = "${tracksInFolder.size} müzik dosyası",
                                            color = UlcTextSecondary,
                                            fontSize = 12.sp
                                        )
                                    }
                                }
                            }
                            if (tracksInFolder.isNotEmpty()) {
                                item {
                                    MultiSelectActionBar(
                                        totalCount = tracksInFolder.size,
                                        selectedCount = deviceFolderSelectedIds.size,
                                        selectionMode = deviceFolderSelectionMode,
                                        accentPrimary = accentPrimary,
                                        accentSecondary = accentSecondary,
                                        onToggleSelectAll = {
                                            if (deviceFolderSelectedIds.size == tracksInFolder.size && tracksInFolder.isNotEmpty()) {
                                                deviceFolderSelectedIds = emptySet()
                                            } else {
                                                deviceFolderSelectionMode = true
                                                deviceFolderSelectedIds = tracksInFolder.map { it.id }.toSet()
                                            }
                                        },
                                        onCancelSelection = {
                                            deviceFolderSelectionMode = false
                                            deviceFolderSelectedIds = emptySet()
                                        },
                                        onAddSelectedToQueue = {
                                            val picked = tracksInFolder.filter { it.id in deviceFolderSelectedIds }
                                            enqueueMany(picked)
                                            deviceFolderSelectionMode = false
                                            deviceFolderSelectedIds = emptySet()
                                        },
                                        onAddSelectedToPlaylist = {
                                            val picked = tracksInFolder.filter { it.id in deviceFolderSelectedIds }
                                            if (picked.isNotEmpty()) {
                                                pendingPlaylistTracks = picked
                                            }
                                        }
                                    )
                                }
                            }
                            itemsIndexed(tracksInFolder, key = { _, item -> item.id }) { idx, track ->
                                TrackRow(
                                    track = track,
                                    isActive = currentTrack?.id == track.id,
                                    isPlaying = currentTrack?.id == track.id && isPlaying,
                                    isRecentlyPlayed = track.id in recentTrackIds,
                                    compactMode = compactListView,
                                    displayDurationMs = track.durationMs.takeIf { it > 0L } ?: (cachedDurations[track.id] ?: 0L),
                                    accentPrimary = accentPrimary,
                                    accentSecondary = accentSecondary,
                                    selectionMode = deviceFolderSelectionMode,
                                    selected = track.id in deviceFolderSelectedIds,
                                    onToggleSelect = {
                                        deviceFolderSelectionMode = true
                                        deviceFolderSelectedIds = if (track.id in deviceFolderSelectedIds) {
                                            deviceFolderSelectedIds - track.id
                                        } else {
                                            deviceFolderSelectedIds + track.id
                                        }
                                    },
                                    onPlayNow = { playTrackAt(tracksInFolder, idx) },
                                    onPlayNext = { enqueueNext(track) },
                                    onAddToQueue = { enqueueEnd(track) },
                                    onAddToPlaylist = { pendingPlaylistTracks = listOf(track) }
                                )
                            }
                        }
                    } else {
                        LazyColumn(
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.fillMaxSize()
                        ) {
                            item {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "Cihazdaki Müzik Klasörleri",
                                        color = UlcTextPrimary,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 18.sp
                                    )
                                    Text(
                                        text = "${deviceTracks.size} dosya",
                                        color = accentSecondary,
                                        fontSize = 12.sp
                                    )
                                }
                            }
                            if (!audioPermissionGranted) {
                                item {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .background(UlcCard, RoundedCornerShape(14.dp))
                                            .padding(16.dp)
                                    ) {
                                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                            Text(
                                                text = "Telefondaki tüm .mp3 ve .wav klasörlerini görmek için ses erişim izni verin.",
                                                color = UlcTextSecondary,
                                                fontSize = 13.sp
                                            )
                                            Button(
                                                onClick = { permissionLauncher.launch(requiredPermissions()) },
                                                colors = ButtonDefaults.buttonColors(containerColor = accentPrimary),
                                                modifier = Modifier.heightIn(min = 48.dp)
                                            ) {
                                                Text("Ses İzni Ver", color = UlcBackground, fontWeight = FontWeight.SemiBold)
                                            }
                                        }
                                    }
                                }
                            } else if (isScanning) {
                                item {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(vertical = 24.dp),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        CircularProgressIndicator(color = accentPrimary)
                                    }
                                }
                            } else if (folderGroups.isEmpty()) {
                                item {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .background(UlcCard, RoundedCornerShape(14.dp))
                                            .padding(16.dp)
                                    ) {
                                        Text(
                                            text = "Cihazda gizlenmeyen .mp3 veya .wav dosyası içeren klasör bulunamadı.",
                                            color = UlcTextSecondary,
                                            fontSize = 13.sp
                                        )
                                    }
                                }
                            } else {
                                items(folderGroups, key = { it.name }) { group ->
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .background(UlcCard, RoundedCornerShape(14.dp))
                                            .clickable { openedDeviceFolder = group.name }
                                            .padding(horizontal = 16.dp, vertical = 14.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.Folder,
                                            contentDescription = null,
                                            tint = accentPrimary,
                                            modifier = Modifier.size(28.dp)
                                        )
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = group.name,
                                                color = UlcTextPrimary,
                                                fontWeight = FontWeight.SemiBold,
                                                fontSize = 15.sp,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                            Text(
                                                text = "${group.tracks.size} parça (.mp3 / .wav)",
                                                color = UlcTextSecondary,
                                                fontSize = 12.sp
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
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
                        label = { Text("YouTube Video Kimliği veya Bağlantısı") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    TextButton(
                        onClick = { activeYoutubeId = extractYoutubeId(youtubeIdInput) },
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .widthIn(min = 120.dp)
                    ) {
                        Text("IFrame ile Aç", color = accentSecondary, fontWeight = FontWeight.SemiBold)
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
                    text = "ULC Player cihazınızdaki .mp3 ve .wav dosyalarını listelemek ve çalmak için ses izni ile seçtiğiniz müzik klasörüne erişim ister. Bu ayarları daha sonra Ayarlar menüsünden değiştirebilirsiniz.",
                    color = UlcTextSecondary,
                    fontSize = 14.sp
                )
            },
            confirmButton = {
                Button(
                    onClick = { permissionLauncher.launch(requiredPermissions()) },
                    colors = ButtonDefaults.buttonColors(containerColor = accentPrimary),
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
                    Text("Müzik Klasörü ve İzinler", color = accentPrimary, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                    Text(
                        text = "Varsayılan: ${formatFolderLabel(defaultFolderUri)}",
                        color = UlcTextPrimary,
                        fontSize = 13.sp
                    )
                    Button(
                        onClick = { defaultFolderPicker.launch(null) },
                        colors = ButtonDefaults.buttonColors(containerColor = accentPrimary),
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
                                color = accentSecondary,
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
                            Text("Klasör Ekle", color = accentSecondary, fontSize = 12.sp)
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
                                    scanNonce++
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
                    Text("Geçiş Modu", color = accentPrimary, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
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
                                    color = if (selected) accentPrimary else UlcTextSecondary,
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
                    SettingSwitch("Kompakt liste görünümü", compactListView) { compactListView = it; persistSettings() }
                    SettingSwitch("Ekran yönünü kilitle (Dikey)", rotationLocked) {
                        rotationLocked = it
                        onRotationLockChanged(it)
                        persistSettings()
                    }
                    Spacer(modifier = Modifier.height(4.dp))
                    Text("Çalma Arşivi (* işareti süresi)", color = accentPrimary, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf(6, 12, 24).forEach { hrs ->
                            val selected = historyHours == hrs
                            OutlinedButton(
                                onClick = {
                                    historyHours = hrs
                                    persistSettings()
                                },
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 44.dp)
                            ) {
                                Text(
                                    text = "$hrs saat",
                                    color = if (selected) accentPrimary else UlcTextSecondary,
                                    fontSize = 12.sp,
                                    maxLines = 1
                                )
                            }
                        }
                    }
                    Text(
                        text = "ULC Player${if (isProFlavor) " Pro" else ""} · Sürüm ${BuildConfig.VERSION_NAME}\nMustafa ULUCA · ulcbilisim.com.tr",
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
                    Text("Tamam", color = accentPrimary)
                }
            }
        )
    }

    // Playlist picker dialog (Select existing playlist OR create new & add)
    val tracksToAddToPlaylist = pendingPlaylistTracks
    if (tracksToAddToPlaylist != null) {
        var newListName by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { pendingPlaylistTracks = null },
            containerColor = UlcCard,
            title = {
                Text(
                    text = "Çalma Listesi Seç (${tracksToAddToPlaylist.size})",
                    color = UlcTextPrimary,
                    fontWeight = FontWeight.Bold
                )
            },
            text = {
                Column(
                    modifier = Modifier.verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = "Yeni Liste Oluştur ve Ekle",
                        color = accentPrimary,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 13.sp
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedTextField(
                            value = newListName,
                            onValueChange = { newListName = it },
                            placeholder = { Text("Liste adı...") },
                            singleLine = true,
                            modifier = Modifier.weight(1f)
                        )
                        Button(
                            onClick = {
                                if (newListName.isNotBlank()) {
                                    createPlaylistAndMaybeAdd(newListName, tracksToAddToPlaylist)
                                    pendingPlaylistTracks = null
                                    folderSelectionMode = false
                                    folderSelectedIds = emptySet()
                                    deviceFolderSelectionMode = false
                                    deviceFolderSelectedIds = emptySet()
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = accentPrimary),
                            modifier = Modifier.heightIn(min = 48.dp)
                        ) {
                            Text("Oluştur", color = UlcBackground, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                        }
                    }
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "Mevcut Listeler",
                        color = UlcTextSecondary,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 12.sp
                    )
                    playlists.forEach { pl ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(UlcBackground, RoundedCornerShape(10.dp))
                                .clickable {
                                    addTracksToPlaylist(pl.id, tracksToAddToPlaylist)
                                    pendingPlaylistTracks = null
                                    folderSelectionMode = false
                                    folderSelectedIds = emptySet()
                                    deviceFolderSelectionMode = false
                                    deviceFolderSelectedIds = emptySet()
                                }
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = pl.name,
                                color = UlcTextPrimary,
                                fontWeight = FontWeight.Medium,
                                fontSize = 14.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                            Text(
                                text = "${pl.tracks.size} parça",
                                color = accentSecondary,
                                fontSize = 12.sp
                            )
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(
                    onClick = { pendingPlaylistTracks = null },
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Text("Kapat", color = UlcTextSecondary)
                }
            }
        )
    }

    // Create empty playlist dialog from Listeler tab
    if (showNewPlaylistDialog) {
        var nameInput by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showNewPlaylistDialog = false },
            containerColor = UlcCard,
            title = {
                Text("Yeni Çalma Listesi", color = UlcTextPrimary, fontWeight = FontWeight.Bold)
            },
            text = {
                OutlinedTextField(
                    value = nameInput,
                    onValueChange = { nameInput = it },
                    label = { Text("Liste Adı") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (nameInput.isNotBlank()) {
                            createPlaylistAndMaybeAdd(nameInput)
                            showNewPlaylistDialog = false
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = accentPrimary),
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Text("Oluştur", color = UlcBackground, fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(
                    onClick = { showNewPlaylistDialog = false },
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Text("Vazgeç", color = UlcTextSecondary)
                }
            }
        )
    }
}

@Composable
private fun MultiSelectActionBar(
    totalCount: Int,
    selectedCount: Int,
    selectionMode: Boolean,
    accentPrimary: Color,
    accentSecondary: Color,
    onToggleSelectAll: () -> Unit,
    onCancelSelection: () -> Unit,
    onAddSelectedToQueue: () -> Unit,
    onAddSelectedToPlaylist: () -> Unit
) {
    val allSelected = totalCount > 0 && selectedCount == totalCount
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(UlcCard, RoundedCornerShape(14.dp))
            .padding(horizontal = 10.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            TextButton(
                onClick = onToggleSelectAll,
                modifier = Modifier.heightIn(min = 42.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.SelectAll,
                    contentDescription = null,
                    tint = accentPrimary,
                    modifier = Modifier.size(18.dp)
                )
                Spacer(modifier = Modifier.size(6.dp))
                Text(
                    text = if (allSelected) "Seçimi Temizle" else "Tümünü Seç ($totalCount)",
                    color = accentPrimary,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp
                )
            }
            if (selectionMode) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = "$selectedCount seçili",
                        color = UlcTextSecondary,
                        fontSize = 12.sp
                    )
                    IconButton(
                        onClick = onCancelSelection,
                        modifier = Modifier.size(40.dp)
                    ) {
                        Icon(Icons.Rounded.Close, contentDescription = "Kapat", tint = UlcTextSecondary, modifier = Modifier.size(18.dp))
                    }
                }
            }
        }
        if (selectedCount > 0) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = onAddSelectedToQueue,
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 44.dp)
                ) {
                    Text(
                        text = "Sıraya Ekle ($selectedCount)",
                        color = accentSecondary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1
                    )
                }
                Button(
                    onClick = onAddSelectedToPlaylist,
                    colors = ButtonDefaults.buttonColors(containerColor = accentPrimary),
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 44.dp)
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.PlaylistAdd,
                        contentDescription = null,
                        tint = UlcBackground,
                        modifier = Modifier.size(17.dp)
                    )
                    Spacer(modifier = Modifier.size(4.dp))
                    Text(
                        text = "Listeye Ekle",
                        color = UlcBackground,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1
                    )
                }
            }
        }
    }
}

@Composable
private fun TrackRow(
    track: AudioTrackItem,
    isActive: Boolean,
    isPlaying: Boolean = false,
    isRecentlyPlayed: Boolean = false,
    compactMode: Boolean = true,
    displayDurationMs: Long = track.durationMs,
    accentPrimary: Color,
    accentSecondary: Color = UlcAccentCyan,
    selectionMode: Boolean = false,
    selected: Boolean = false,
    onToggleSelect: (() -> Unit)? = null,
    removeLabel: String? = null,
    onRemove: (() -> Unit)? = null,
    onPlayNow: () -> Unit,
    onPlayNext: () -> Unit,
    onAddToQueue: () -> Unit,
    onAddToPlaylist: () -> Unit
) {
    var menuExpanded by remember { mutableStateOf(false) }
    val durText = formatDuration(displayDurationMs)

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .background(
                if (selected) Color(0xFF263345) else if (isActive) Color(0xFF232A38) else UlcCard,
                RoundedCornerShape(if (compactMode) 10.dp else 14.dp)
            )
            .clickable {
                if (selectionMode && onToggleSelect != null) {
                    onToggleSelect()
                } else {
                    onPlayNow()
                }
            }
    ) {
        // Small "*" marker in the top-left corner for tracks played in the last 6/12/24h window
        if (isRecentlyPlayed) {
            Text(
                text = "*",
                color = accentSecondary,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 16.sp,
                lineHeight = 14.sp,
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .padding(start = 6.dp, top = 2.dp)
            )
        }
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(
                    start = if (selectionMode) 2.dp else if (isRecentlyPlayed) 14.dp else 10.dp,
                    end = 2.dp,
                    top = if (compactMode) 2.dp else 7.dp,
                    bottom = if (compactMode) 2.dp else 7.dp
                )
                .heightIn(min = if (compactMode) 46.dp else 54.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(if (compactMode) 4.dp else 8.dp)
        ) {
            if (selectionMode && onToggleSelect != null) {
                Checkbox(
                    checked = selected,
                    onCheckedChange = { onToggleSelect() },
                    colors = CheckboxDefaults.colors(
                        checkedColor = accentPrimary,
                        uncheckedColor = UlcTextSecondary,
                        checkmarkColor = UlcBackground
                    )
                )
            } else if (!compactMode) {
                Icon(
                    imageVector = if (isActive) Icons.Rounded.GraphicEq else Icons.Rounded.MusicNote,
                    contentDescription = null,
                    tint = if (isActive) accentPrimary else UlcTextSecondary,
                    modifier = Modifier.size(20.dp)
                )
            }

            if (compactMode) {
                Text(
                    text = track.title,
                    color = if (isActive) accentPrimary else UlcTextPrimary,
                    fontWeight = if (isActive) FontWeight.SemiBold else FontWeight.Medium,
                    fontSize = 13.5.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                if (durText.isNotEmpty()) {
                    Text(
                        text = durText,
                        color = UlcTextSecondary,
                        fontSize = 11.5.sp,
                        maxLines = 1,
                        modifier = Modifier.padding(horizontal = 4.dp)
                    )
                }
            } else {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = track.title,
                        color = if (isActive) accentPrimary else UlcTextPrimary,
                        fontWeight = if (isActive) FontWeight.SemiBold else FontWeight.Medium,
                        fontSize = 14.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    val meta = buildString {
                        append(track.artist)
                        append(" · .")
                        append(track.extension)
                        if (durText.isNotEmpty()) {
                            append(" · ")
                            append(durText)
                        } else {
                            val mb = formatSizeMb(track.sizeBytes)
                            if (mb.isNotEmpty()) {
                                append(" · ")
                                append(mb)
                            }
                        }
                    }
                    Text(
                        text = meta,
                        color = UlcTextSecondary,
                        fontSize = 12.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            // Direct Play button
            IconButton(
                onClick = onPlayNow,
                modifier = Modifier.size(if (compactMode) 40.dp else 44.dp)
            ) {
                Icon(
                    imageVector = if (isActive && isPlaying) Icons.Rounded.GraphicEq else Icons.Rounded.PlayArrow,
                    contentDescription = "Hemen Çal",
                    tint = accentPrimary,
                    modifier = Modifier.size(if (compactMode) 22.dp else 24.dp)
                )
            }

            // Vertical 3-dots menu
            Box {
                IconButton(
                    onClick = { menuExpanded = true },
                    modifier = Modifier.size(if (compactMode) 38.dp else 44.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.MoreVert,
                        contentDescription = "Seçenekler",
                        tint = UlcTextSecondary
                    )
                }
                DropdownMenu(
                    expanded = menuExpanded,
                    onDismissRequest = { menuExpanded = false }
                ) {
                    DropdownMenuItem(
                        text = { Text("Hemen Çal") },
                        onClick = { menuExpanded = false; onPlayNow() }
                    )
                    DropdownMenuItem(
                        text = { Text("Sıraya Al") },
                        onClick = { menuExpanded = false; onAddToQueue() }
                    )
                    DropdownMenuItem(
                        text = { Text("Sıradaki Yap") },
                        onClick = { menuExpanded = false; onPlayNext() }
                    )
                    DropdownMenuItem(
                        text = { Text("Listeye Ekle") },
                        onClick = { menuExpanded = false; onAddToPlaylist() }
                    )
                    if (onToggleSelect != null && !selectionMode) {
                        DropdownMenuItem(
                            text = { Text("Seç") },
                            onClick = { menuExpanded = false; onToggleSelect() }
                        )
                    }
                    if (removeLabel != null && onRemove != null) {
                        DropdownMenuItem(
                            text = { Text(removeLabel) },
                            onClick = { menuExpanded = false; onRemove() }
                        )
                    }
                }
            }
        }
    }
}

private fun extractYoutubeId(input: String): String {
    val trimmed = input.trim()
    if (Regex("^[A-Za-z0-9_-]{11}$").matches(trimmed)) return trimmed
    val uri = runCatching { Uri.parse(trimmed) }.getOrNull() ?: return trimmed
    uri.getQueryParameter("v")?.let { if (Regex("^[A-Za-z0-9_-]{11}$").matches(it)) return it }
    val seg = uri.lastPathSegment.orEmpty()
    if (Regex("^[A-Za-z0-9_-]{11}$").matches(seg)) return seg
    return trimmed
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
private fun CrossfadeCurveCanvas(
    mode: TransitionMode,
    colorA: Color = UlcAccentAmber,
    colorB: Color = UlcAccentCyan,
    modifier: Modifier = Modifier
) {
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
        drawPath(pathA, color = colorA, style = Stroke(width = 3f, cap = StrokeCap.Round))
        drawPath(pathB, color = colorB, style = Stroke(width = 3f, cap = StrokeCap.Round))
    }
}
