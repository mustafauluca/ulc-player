package tr.com.ulcbilisim.ulcplayer.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val UlcBackground = Color(0xFF0E1116)
val UlcCard = Color(0xFF1A1F29)
val UlcBorder = Color(0xFF2A3242)
val UlcAccentAmber = Color(0xFFFFB020)
val UlcAccentCyan = Color(0xFF4CC9F0)
val UlcTextPrimary = Color(0xFFF2F4F8)
val UlcTextSecondary = Color(0xFF9AA3B2)

private val UlcColorScheme = darkColorScheme(
    primary = UlcAccentAmber,
    onPrimary = UlcBackground,
    secondary = UlcAccentCyan,
    onSecondary = UlcBackground,
    background = UlcBackground,
    onBackground = UlcTextPrimary,
    surface = UlcCard,
    onSurface = UlcTextPrimary,
    onSurfaceVariant = UlcTextSecondary
)

val UlcTypography = Typography(
    headlineSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 22.sp,
        color = UlcTextPrimary
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        color = UlcTextPrimary
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        color = UlcTextPrimary
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
        color = UlcTextSecondary
    )
)

@Composable
fun UlcPlayerTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = UlcColorScheme,
        typography = UlcTypography,
        content = content
    )
}
