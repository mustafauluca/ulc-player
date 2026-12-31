package tr.com.ulcbilisim.ulcplayer.ads

import android.app.Activity
import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.preferencesDataStore
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.MobileAds
import com.google.android.gms.ads.RequestConfiguration
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.ump.ConsentRequestParameters
import com.google.android.ump.UserMessagingPlatform
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

private val Context.adPrefs by preferencesDataStore("ulc_ads_prefs")

class AdManager(private val context: Context) {
    private val firstLaunchShownKey = booleanPreferencesKey("first_launch_interstitial_shown")
    private val testInterstitialId = "ca-app-pub-3940256099942544/1033173712"

    suspend fun requestConsentAndMaybeShowOnce(activity: Activity, isUnder18: Boolean) {
        val alreadyShown = context.adPrefs.data.first()[firstLaunchShownKey] ?: false
        if (alreadyShown) return

        val rating = if (isUnder18) {
            RequestConfiguration.MAX_AD_CONTENT_RATING_G
        } else {
            RequestConfiguration.MAX_AD_CONTENT_RATING_PG
        }
        MobileAds.setRequestConfiguration(
            RequestConfiguration.Builder()
                .setMaxAdContentRating(rating)
                .setTagForUnderAgeOfConsent(
                    if (isUnder18) RequestConfiguration.TAG_FOR_UNDER_AGE_OF_CONSENT_TRUE
                    else RequestConfiguration.TAG_FOR_UNDER_AGE_OF_CONSENT_FALSE
                )
                .build()
        )

        val consentInfo = UserMessagingPlatform.getConsentInformation(activity)
        val params = ConsentRequestParameters.Builder().build()
        consentInfo.requestConsentInfoUpdate(
            activity,
            params,
            {
                UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity) {
                    if (consentInfo.canRequestAds()) {
                        MobileAds.initialize(activity) {}
                        loadAndShowOnce(activity)
                    }
                }
            },
            { }
        )
    }

    private fun loadAndShowOnce(activity: Activity) {
        InterstitialAd.load(
            activity,
            testInterstitialId,
            AdRequest.Builder().build(),
            object : InterstitialAdLoadCallback() {
                override fun onAdLoaded(ad: InterstitialAd) {
                    ad.show(activity)
                    CoroutineScope(Dispatchers.IO).launch {
                        context.adPrefs.edit { it[firstLaunchShownKey] = true }
                    }
                }

                override fun onAdFailedToLoad(error: LoadAdError) = Unit
            }
        )
    }
}
