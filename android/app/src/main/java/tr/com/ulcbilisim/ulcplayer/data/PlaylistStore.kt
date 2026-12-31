package tr.com.ulcbilisim.ulcplayer.data

import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject
import tr.com.ulcbilisim.ulcplayer.audio.AudioTrackItem

data class UserPlaylist(
    val id: String,
    val name: String,
    val isSystemLiked: Boolean = false,
    val tracks: List<AudioTrackItem> = emptyList()
)

object PlaylistStore {
    const val LIKED_ID = "liked"

    fun defaultPlaylists(): List<UserPlaylist> = listOf(
        UserPlaylist(id = LIKED_ID, name = "Beğenilenler", isSystemLiked = true, tracks = emptyList())
    )

    fun decode(raw: String?): List<UserPlaylist> {
        if (raw.isNullOrBlank()) return defaultPlaylists()
        val parsed = runCatching {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val obj = arr.optJSONObject(i) ?: continue
                    val id = obj.optString("id").trim()
                    val name = obj.optString("name").trim()
                    if (id.isEmpty() || name.isEmpty()) continue
                    val isLiked = obj.optBoolean("isSystemLiked", id == LIKED_ID)
                    val tracksArr = obj.optJSONArray("tracks") ?: JSONArray()
                    val tracks = buildList {
                        for (j in 0 until tracksArr.length()) {
                            val t = tracksArr.optJSONObject(j) ?: continue
                            val uriStr = t.optString("uri").trim()
                            val trackId = t.optString("id").trim()
                            if (uriStr.isEmpty() || trackId.isEmpty()) continue
                            add(
                                AudioTrackItem(
                                    id = trackId,
                                    uri = Uri.parse(uriStr),
                                    title = t.optString("title", "Parça"),
                                    artist = t.optString("artist", "Bilinmeyen Sanatçı"),
                                    folderName = t.optString("folderName", "Müzikler"),
                                    extension = t.optString("extension", "mp3"),
                                    durationMs = t.optLong("durationMs", 0L),
                                    sizeBytes = t.optLong("sizeBytes", 0L),
                                    source = t.optString("source", "MediaStore")
                                )
                            )
                        }
                    }
                    add(UserPlaylist(id = id, name = name, isSystemLiked = isLiked, tracks = tracks))
                }
            }
        }.getOrDefault(emptyList())

        return if (parsed.none { it.id == LIKED_ID }) {
            defaultPlaylists() + parsed
        } else {
            parsed
        }
    }

    fun encode(playlists: List<UserPlaylist>): String {
        val arr = JSONArray()
        for (pl in playlists) {
            val obj = JSONObject()
            obj.put("id", pl.id)
            obj.put("name", pl.name)
            obj.put("isSystemLiked", pl.isSystemLiked)
            val tracksArr = JSONArray()
            for (track in pl.tracks) {
                val t = JSONObject()
                t.put("id", track.id)
                t.put("uri", track.uri.toString())
                t.put("title", track.title)
                t.put("artist", track.artist)
                t.put("folderName", track.folderName)
                t.put("extension", track.extension)
                t.put("durationMs", track.durationMs)
                t.put("sizeBytes", track.sizeBytes)
                t.put("source", track.source)
                tracksArr.put(t)
            }
            obj.put("tracks", tracksArr)
            arr.put(obj)
        }
        return arr.toString()
    }
}

data class HistoryEntry(
    val track: AudioTrackItem,
    val playedAtMs: Long
)

object HistoryStore {
    const val MAX_RETENTION_MS = 24L * 3_600_000L

    fun pruneTo24h(entries: List<HistoryEntry>, nowMs: Long = System.currentTimeMillis()): List<HistoryEntry> =
        entries
            .filter { nowMs - it.playedAtMs <= MAX_RETENTION_MS }
            .sortedByDescending { it.playedAtMs }
            .distinctBy { it.track.id }

    fun filterByHours(
        entries: List<HistoryEntry>,
        hours: Int,
        nowMs: Long = System.currentTimeMillis()
    ): List<HistoryEntry> {
        val windowMs = hours.coerceIn(1, 24).toLong() * 3_600_000L
        return entries
            .filter { nowMs - it.playedAtMs in 0..windowMs }
            .sortedByDescending { it.playedAtMs }
    }

    fun decode(raw: String?): List<HistoryEntry> {
        if (raw.isNullOrBlank()) return emptyList()
        val now = System.currentTimeMillis()
        val parsed = runCatching {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val obj = arr.optJSONObject(i) ?: continue
                    val playedAt = obj.optLong("playedAtMs", 0L)
                    if (playedAt <= 0L || now - playedAt > MAX_RETENTION_MS) continue
                    val uriStr = obj.optString("uri").trim()
                    val trackId = obj.optString("id").trim()
                    if (uriStr.isEmpty() || trackId.isEmpty()) continue
                    add(
                        HistoryEntry(
                            track = AudioTrackItem(
                                id = trackId,
                                uri = Uri.parse(uriStr),
                                title = obj.optString("title", "Parça"),
                                artist = obj.optString("artist", "Bilinmeyen Sanatçı"),
                                folderName = obj.optString("folderName", "Müzikler"),
                                extension = obj.optString("extension", "mp3"),
                                durationMs = obj.optLong("durationMs", 0L),
                                sizeBytes = obj.optLong("sizeBytes", 0L),
                                source = obj.optString("source", "MediaStore")
                            ),
                            playedAtMs = playedAt
                        )
                    )
                }
            }
        }.getOrDefault(emptyList())
        return pruneTo24h(parsed, now)
    }

    fun encode(entries: List<HistoryEntry>): String {
        val arr = JSONArray()
        for (entry in pruneTo24h(entries)) {
            val t = entry.track
            val obj = JSONObject()
            obj.put("id", t.id)
            obj.put("uri", t.uri.toString())
            obj.put("title", t.title)
            obj.put("artist", t.artist)
            obj.put("folderName", t.folderName)
            obj.put("extension", t.extension)
            obj.put("durationMs", t.durationMs)
            obj.put("sizeBytes", t.sizeBytes)
            obj.put("source", t.source)
            obj.put("playedAtMs", entry.playedAtMs)
            arr.put(obj)
        }
        return arr.toString()
    }
}
