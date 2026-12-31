package tr.com.ulcbilisim.ulcplayer.data.db

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "track_analysis")
data class TrackAnalysisEntity(
    @PrimaryKey val contentUri: String,
    val bpm: Int?,
    val introSilenceMs: Long,
    val outroSilenceMs: Long,
    val fadeOutStartMs: Long?,
    val analyzedAt: Long
)

@Entity(tableName = "playlists")
data class PlaylistEntity(
    @PrimaryKey val id: String,
    val name: String,
    val isSystemLiked: Boolean = false,
    val sortOrder: Int = 0
)

@Entity(tableName = "youtube_references")
data class YouTubeReferenceEntity(
    @PrimaryKey val videoId: String,
    val title: String,
    val channelName: String,
    val sourceUrl: String,
    val addedAt: Long
)

@Dao
interface UlcDao {
    @Query("SELECT * FROM track_analysis WHERE contentUri = :uri LIMIT 1")
    suspend fun getAnalysis(uri: String): TrackAnalysisEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAnalysis(entity: TrackAnalysisEntity)

    @Query("SELECT * FROM playlists ORDER BY isSystemLiked DESC, sortOrder ASC")
    fun observePlaylists(): Flow<List<PlaylistEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertPlaylist(entity: PlaylistEntity)

    @Query("DELETE FROM playlists WHERE id = :id AND isSystemLiked = 0")
    suspend fun deletePlaylist(id: String)

    @Query("SELECT * FROM youtube_references ORDER BY addedAt DESC")
    fun observeYouTubeReferences(): Flow<List<YouTubeReferenceEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun addYouTubeReference(entity: YouTubeReferenceEntity)
}

@Database(
    entities = [TrackAnalysisEntity::class, PlaylistEntity::class, YouTubeReferenceEntity::class],
    version = 1,
    exportSchema = false
)
abstract class UlcDatabase : RoomDatabase() {
    abstract fun ulcDao(): UlcDao
}
