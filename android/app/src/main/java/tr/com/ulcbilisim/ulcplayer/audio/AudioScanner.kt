package tr.com.ulcbilisim.ulcplayer.audio

import android.content.ContentUris
import android.content.Context
import android.net.Uri
import android.os.Build
import android.provider.DocumentsContract
import android.provider.MediaStore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

data class AudioTrackItem(
    val id: String,
    val uri: Uri,
    val title: String,
    val artist: String,
    val folderName: String,
    val extension: String,
    val durationMs: Long,
    val sizeBytes: Long,
    val source: String
)

data class AudioFolderGroup(
    val name: String,
    val tracks: List<AudioTrackItem>
)

private val SUPPORTED_EXTENSIONS = setOf("mp3", "wav")
private val SUPPORTED_MIME_TYPES = setOf(
    "audio/mpeg",
    "audio/mp3",
    "audio/x-mp3",
    "audio/mpeg3",
    "audio/wav",
    "audio/x-wav",
    "audio/wave",
    "audio/vnd.wave"
)

private fun extractExtension(displayName: String, mimeType: String?): String? {
    val ext = displayName.substringAfterLast('.', "").lowercase()
    if (ext in SUPPORTED_EXTENSIONS) return ext
    val mime = mimeType?.lowercase().orEmpty()
    if (mime in SUPPORTED_MIME_TYPES) {
        return if (mime.contains("wav")) "wav" else "mp3"
    }
    return null
}

private fun cleanTrackTitle(displayName: String, metaTitle: String? = null): String {
    val candidate = metaTitle?.trim().orEmpty()
    if (candidate.isNotBlank() && !candidate.equals("<unknown>", ignoreCase = true)) {
        return candidate
    }
    return displayName.substringBeforeLast('.').ifBlank { displayName }
}

private fun normalizeFolderLabel(raw: String): String {
    val decoded = Uri.decode(raw)
    val afterTree = decoded.substringAfter("/tree/", decoded)
    return afterTree.substringAfter(":", afterTree).trim('/').ifBlank { "Ana Klasör" }
}

object AudioScanner {

    suspend fun scanSafTree(
        context: Context,
        treeUriString: String,
        hiddenFolderUris: Set<String>
    ): List<AudioTrackItem> = withContext(Dispatchers.IO) {
        if (treeUriString.isBlank()) return@withContext emptyList()
        val treeUri = runCatching { Uri.parse(treeUriString) }.getOrNull() ?: return@withContext emptyList()
        val rootDocId = runCatching { DocumentsContract.getTreeDocumentId(treeUri) }.getOrNull()
            ?: return@withContext emptyList()

        val hiddenLabels = hiddenFolderUris.map { normalizeFolderLabel(it).lowercase() }.toSet()
        val rootFolderLabel = normalizeFolderLabel(treeUriString)
        val results = mutableListOf<AudioTrackItem>()
        val visitedDocs = mutableSetOf<String>()

        fun walk(parentDocId: String, currentFolderLabel: String, depth: Int) {
            if (depth > 8 || !visitedDocs.add(parentDocId)) return
            val childrenUri = runCatching {
                DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, parentDocId)
            }.getOrNull() ?: return

            val projection = arrayOf(
                DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_MIME_TYPE,
                DocumentsContract.Document.COLUMN_SIZE
            )

            runCatching {
                context.contentResolver.query(childrenUri, projection, null, null, null)?.use { cursor ->
                    val idIdx = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_DOCUMENT_ID)
                    val nameIdx = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
                    val mimeIdx = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_MIME_TYPE)
                    val sizeIdx = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_SIZE)

                    while (cursor.moveToNext()) {
                        val docId = if (idIdx >= 0) cursor.getString(idIdx).orEmpty() else continue
                        val displayName = if (nameIdx >= 0) cursor.getString(nameIdx).orEmpty() else ""
                        val mimeType = if (mimeIdx >= 0) cursor.getString(mimeIdx) else null
                        val size = if (sizeIdx >= 0 && !cursor.isNull(sizeIdx)) cursor.getLong(sizeIdx) else 0L

                        if (mimeType == DocumentsContract.Document.MIME_TYPE_DIR) {
                            val subLabel = displayName.ifBlank { docId.substringAfterLast('/') }
                            val subNorm = normalizeFolderLabel(docId).lowercase()
                            if (subLabel.lowercase() !in hiddenLabels && subNorm !in hiddenLabels) {
                                walk(docId, subLabel, depth + 1)
                            }
                        } else {
                            val ext = extractExtension(displayName, mimeType) ?: continue
                            val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, docId)
                            results.add(
                                AudioTrackItem(
                                    id = "saf:$docId",
                                    uri = docUri,
                                    title = cleanTrackTitle(displayName),
                                    artist = currentFolderLabel,
                                    folderName = currentFolderLabel,
                                    extension = ext,
                                    durationMs = 0L,
                                    sizeBytes = size,
                                    source = "SAF"
                                )
                            )
                        }
                    }
                }
            }
        }

        walk(rootDocId, rootFolderLabel, 0)
        results.sortedBy { it.title.lowercase() }
    }

    suspend fun scanMediaStore(
        context: Context,
        hiddenFolderUris: Set<String>
    ): List<AudioTrackItem> = withContext(Dispatchers.IO) {
        val hiddenLabels = hiddenFolderUris.map { normalizeFolderLabel(it).lowercase() }.toSet()
        val results = mutableListOf<AudioTrackItem>()

        val collection = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL)
        } else {
            MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
        }

        val projectionList = mutableListOf(
            MediaStore.Audio.Media._ID,
            MediaStore.Audio.Media.TITLE,
            MediaStore.Audio.Media.DISPLAY_NAME,
            MediaStore.Audio.Media.ARTIST,
            MediaStore.Audio.Media.DURATION,
            MediaStore.Audio.Media.SIZE,
            MediaStore.Audio.Media.MIME_TYPE
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            projectionList.add(MediaStore.Audio.Media.RELATIVE_PATH)
            projectionList.add(MediaStore.Audio.Media.BUCKET_DISPLAY_NAME)
        } else {
            @Suppress("DEPRECATION")
            projectionList.add(MediaStore.Audio.Media.DATA)
        }

        val sortOrder = "${MediaStore.Audio.Media.TITLE} ASC"

        runCatching {
            context.contentResolver.query(
                collection,
                projectionList.toTypedArray(),
                null,
                null,
                sortOrder
            )?.use { cursor ->
                val idIdx = cursor.getColumnIndex(MediaStore.Audio.Media._ID)
                val titleIdx = cursor.getColumnIndex(MediaStore.Audio.Media.TITLE)
                val nameIdx = cursor.getColumnIndex(MediaStore.Audio.Media.DISPLAY_NAME)
                val artistIdx = cursor.getColumnIndex(MediaStore.Audio.Media.ARTIST)
                val durIdx = cursor.getColumnIndex(MediaStore.Audio.Media.DURATION)
                val sizeIdx = cursor.getColumnIndex(MediaStore.Audio.Media.SIZE)
                val mimeIdx = cursor.getColumnIndex(MediaStore.Audio.Media.MIME_TYPE)
                val relIdx = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    cursor.getColumnIndex(MediaStore.Audio.Media.RELATIVE_PATH)
                } else -1
                val bucketIdx = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    cursor.getColumnIndex(MediaStore.Audio.Media.BUCKET_DISPLAY_NAME)
                } else -1
                @Suppress("DEPRECATION")
                val dataIdx = if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
                    cursor.getColumnIndex(MediaStore.Audio.Media.DATA)
                } else -1

                while (cursor.moveToNext()) {
                    val id = if (idIdx >= 0) cursor.getLong(idIdx) else continue
                    val displayName = if (nameIdx >= 0) cursor.getString(nameIdx).orEmpty() else ""
                    val mimeType = if (mimeIdx >= 0) cursor.getString(mimeIdx) else null
                    val ext = extractExtension(displayName, mimeType) ?: continue

                    val size = if (sizeIdx >= 0 && !cursor.isNull(sizeIdx)) cursor.getLong(sizeIdx) else 0L
                    if (size <= 0L) continue

                    val folderName = when {
                        bucketIdx >= 0 && !cursor.isNull(bucketIdx) -> cursor.getString(bucketIdx).orEmpty()
                        relIdx >= 0 && !cursor.isNull(relIdx) -> cursor.getString(relIdx).orEmpty().trimEnd('/').substringAfterLast('/')
                        dataIdx >= 0 && !cursor.isNull(dataIdx) -> cursor.getString(dataIdx).orEmpty().substringBeforeLast('/').substringAfterLast('/')
                        else -> "Müzikler"
                    }.ifBlank { "Müzikler" }

                    val relPathLower = when {
                        relIdx >= 0 && !cursor.isNull(relIdx) -> cursor.getString(relIdx).orEmpty().trim('/').lowercase()
                        dataIdx >= 0 && !cursor.isNull(dataIdx) -> cursor.getString(dataIdx).orEmpty().lowercase()
                        else -> folderName.lowercase()
                    }
                    if (hiddenLabels.any { hidden -> folderName.lowercase() == hidden || relPathLower.contains(hidden) }) {
                        continue
                    }

                    val artistRaw = if (artistIdx >= 0) cursor.getString(artistIdx).orEmpty().trim() else ""
                    val artist = if (artistRaw.isBlank() || artistRaw.equals("<unknown>", ignoreCase = true)) {
                        "Bilinmeyen Sanatçı"
                    } else {
                        artistRaw
                    }

                    val titleMeta = if (titleIdx >= 0) cursor.getString(titleIdx) else null
                    val duration = if (durIdx >= 0 && !cursor.isNull(durIdx)) cursor.getLong(durIdx) else 0L
                    val contentUri = ContentUris.withAppendedId(collection, id)

                    results.add(
                        AudioTrackItem(
                            id = "ms:$id",
                            uri = contentUri,
                            title = cleanTrackTitle(displayName, titleMeta),
                            artist = artist,
                            folderName = folderName,
                            extension = ext,
                            durationMs = duration,
                            sizeBytes = size,
                            source = "MediaStore"
                        )
                    )
                }
            }
        }

        results.sortedBy { it.title.lowercase() }
    }

    fun groupByFolder(tracks: List<AudioTrackItem>): List<AudioFolderGroup> =
        tracks.groupBy { it.folderName }
            .entries
            .sortedBy { it.key.lowercase() }
            .map { (name, items) -> AudioFolderGroup(name = name, tracks = items.sortedBy { it.title.lowercase() }) }
}
