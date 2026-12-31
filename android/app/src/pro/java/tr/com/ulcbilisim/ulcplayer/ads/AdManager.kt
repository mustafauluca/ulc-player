package tr.com.ulcbilisim.ulcplayer.ads

import android.app.Activity
import android.content.Context

class AdManager(@Suppress("UNUSED_PARAMETER") context: Context) {
    suspend fun requestConsentAndMaybeShowOnce(
        @Suppress("UNUSED_PARAMETER") activity: Activity,
        @Suppress("UNUSED_PARAMETER") isUnder18: Boolean
    ) = Unit
}
