package com.simats.notice2action.ui.theme

import android.app.Activity
import android.content.Context
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat

private val DarkColorScheme = darkColorScheme(
    primary = Color(0xFF3B82F6),
    secondary = Color(0xFF60A5FA),
    tertiary = Color(0xFF818CF8),
    background = Color(0xFF0F172A),
    surface = Color(0xFF1E293B),
    onPrimary = Color.White,
    onBackground = Color(0xFFF8FAFC),
    onSurface = Color(0xFFF8FAFC)
)

private val LightColorScheme = lightColorScheme(
    primary = Color(0xFF2563EB),
    secondary = Color(0xFF4F46E5),
    tertiary = Color(0xFF4338CA),
    background = Color(0xFFF8FAFC),
    surface = Color.White,
    onPrimary = Color.White,
    onBackground = Color(0xFF0F172A),
    onSurface = Color(0xFF0F172A)
)

object AppThemeManager {
    private const val PREF_NAME = "notice2action_theme_prefs"
    private const val KEY_APPEARANCE = "selected_appearance"

    var selectedAppearance by mutableStateOf("Light")

    fun init(context: Context) {
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val saved = prefs.getString(KEY_APPEARANCE, "Light")
        selectedAppearance = if (saved in setOf("Light", "Dark", "System")) saved!! else "Light"
    }

    fun setAppearance(context: Context, mode: String) {
        val normalized = if (mode in setOf("Light", "Dark", "System")) mode else "Light"
        selectedAppearance = normalized
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_APPEARANCE, normalized)
            .apply()
    }

    val isDark: Boolean
        @Composable
        get() = when (selectedAppearance) {
            "Dark" -> true
            "Light" -> false
            else -> isSystemInDarkTheme()
        }

    val backgroundColor: Color
        @Composable
        get() = if (isDark) Color(0xFF0F172A) else Color(0xFFF8FAFC)

    val cardColor: Color
        @Composable
        get() = if (isDark) Color(0xFF1E293B) else Color.White

    val subtleSurfaceColor: Color
        @Composable
        get() = if (isDark) Color(0xFF334155) else Color(0xFFF1F5F9)

    val accentSurfaceColor: Color
        @Composable
        get() = if (isDark) Color(0xFF1E3A8A).copy(alpha = 0.45f) else Color(0xFFEEF2FF)

    val borderColor: Color
        @Composable
        get() = if (isDark) Color(0xFF334155) else Color(0xFFE2E8F0)

    val primaryColor: Color
        @Composable
        get() = if (isDark) Color(0xFF60A5FA) else Color(0xFF2563EB)

    val textColor: Color
        @Composable
        get() = if (isDark) Color(0xFFF8FAFC) else Color(0xFF0F172A)

    val subTextColor: Color
        @Composable
        get() = if (isDark) Color(0xFF94A3B8) else Color(0xFF64748B)
}

@Composable
fun Notice2actionTheme(
    content: @Composable () -> Unit
) {
    val isDark = AppThemeManager.isDark
    val colorScheme = if (isDark) DarkColorScheme else LightColorScheme
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window
            if (window != null) {
                val controller = WindowCompat.getInsetsController(window, view)
                controller.isAppearanceLightStatusBars = !isDark
                controller.isAppearanceLightNavigationBars = !isDark
            }
        }
    }

    MaterialTheme(
        colorScheme = colorScheme,
        typography = Typography,
        content = content
    )
}
