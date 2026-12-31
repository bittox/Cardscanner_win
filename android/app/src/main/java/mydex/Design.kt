package mydex

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Text
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp

// The look of the desktop program. Names and values follow its style.css.

/** CSS color-mix(in srgb, first share, second). */
private fun mix(first: Color, share: Float, second: Color) = Color(
    first.red * share + second.red * (1 - share),
    first.green * share + second.green * (1 - share),
    first.blue * share + second.blue * (1 - share)
)

data class DexColors(
    val dark: Boolean,
    val type: Int,
    val text: Color,
    val background: Color,
    val surface: Color,
    val control: Color,
    val raised: Color,
    val selected: Color,
    val line: Color,
    val accent: Color,
    val accentText: Color,
    val accentLine: Color,
    val focus: Color,
    val muted: Color,
    val sidebar: Color,
    val sidebarActive: Color,
    val ownershipBackground: Color,
    val ownershipText: Color,
    val imageBackground: Color
) {
    /** The dark frame: title bar and navigation. */
    val rail get() = mix(accent, 0.30f, Color(0xFF151923))
    val railText get() = Color(0xFFE4E9DC)
}

private val TYPE_COLORS = longArrayOf(
    0xFFA8A899, 0xFFA84C3D, 0xFF87B5E5, 0xFF864AB8, 0xFF956833, 0xFFA8995B, 0xFF83AD25, 0xFF633C64, 0xFF9999A8,
    0xFFE53B19, 0xFF278BCC, 0xFF58A951, 0xFFE5C600, 0xFFE55973, 0xFF68BAAC, 0xFF4D64AB, 0xFF463E3E, 0xFFD480CF
)

fun typeColor(type: Int): Color? = if (type in 1..18) Color(TYPE_COLORS[type - 1]) else null

fun dexColors(type: Int, dark: Boolean): DexColors {
    val base = if (dark) DexColors(
        dark = true, type = 0,
        text = Color(0xFFEBEEE5), background = Color(0xFF191D18), surface = Color(0xFF242A21),
        control = Color(0xFF1B2219), raised = Color(0xFF30392B), selected = Color(0xFF364332),
        line = Color(0xFF444C3E), accent = Color(0xFFD6EF77), accentText = Color(0xFF24281F),
        accentLine = Color(0xFFC4DC68), focus = Color(0xFFD6EF77), muted = Color(0xFFBEC7B6),
        sidebar = Color(0xFF11150F), sidebarActive = Color(0xFF364332),
        ownershipBackground = Color(0xFF35452A), ownershipText = Color(0xFFD3EFAA), imageBackground = Color(0xFF30392B)
    ) else DexColors(
        dark = false, type = 0,
        text = Color(0xFF24281F), background = Color(0xFFF5F4ED), surface = Color(0xFFFDFCF7),
        control = Color.White, raised = Color(0xFFF1F3EA), selected = Color(0xFFEDF2E2),
        line = Color(0xFFDFDFD2), accent = Color(0xFFD6EF77), accentText = Color(0xFF24281F),
        accentLine = Color(0xFFC4DC68), focus = Color(0xFF657F37), muted = Color(0xFF656B5C),
        sidebar = Color(0xFF20271E), sidebarActive = Color(0xFF364332),
        ownershipBackground = Color(0xFFE4EDCF), ownershipText = Color(0xFF355021), imageBackground = Color(0xFFE9EBDF)
    )
    val color = typeColor(type) ?: return base
    val accent = mix(color, 0.61f, Color.White)
    val accentLine = mix(color, 0.77f, Color(0xFF362E30))
    val typed = if (dark) {
        val ink = Color(0xFF14161C)
        base.copy(
            background = mix(color, 0.08f, Color(0xFF101217)),
            surface = mix(color, 0.13f, ink),
            control = mix(color, 0.10f, ink),
            raised = mix(color, 0.19f, ink),
            selected = mix(color, 0.25f, ink),
            line = mix(color, 0.30f, ink),
            focus = accent,
            sidebar = mix(color, 0.12f, Color(0xFF0C0E14)),
            sidebarActive = mix(color, 0.28f, Color(0xFF101217))
        )
    } else {
        base.copy(
            background = mix(color, 0.17f, Color(0xFFFCFCFC)),
            surface = mix(color, 0.06f, Color.White),
            control = mix(color, 0.04f, Color.White),
            raised = mix(color, 0.20f, Color.White),
            selected = mix(color, 0.35f, Color.White),
            line = mix(color, 0.42f, Color(0xFFD2D3D8)),
            focus = mix(color, 0.35f, Color(0xFF151923)),
            sidebar = mix(color, 0.23f, Color(0xFF11141B)),
            sidebarActive = mix(color, 0.37f, Color(0xFF11141B))
        )
    }
    return typed.copy(
        type = type, accent = accent, accentLine = accentLine,
        ownershipBackground = typed.selected, ownershipText = typed.text, imageBackground = typed.raised
    )
}

val LocalDex = staticCompositionLocalOf { dexColors(0, false) }

private fun heading(size: Int) = TextStyle(
    fontFamily = FontFamily.Serif, fontWeight = FontWeight.Medium,
    fontSize = size.sp, lineHeight = (size * 1.15f).sp, letterSpacing = (-0.03).em
)

@Composable
fun DexTheme(colors: DexColors, content: @Composable () -> Unit) {
    // Material controls draw text and lines with "primary", so it gets the readable focus colour.
    // Filled accent buttons are DexButton.
    val base = if (colors.dark) darkColorScheme() else lightColorScheme()
    val scheme = base.copy(
        primary = colors.focus, onPrimary = if (colors.dark) colors.accentText else Color.White,
        secondaryContainer = colors.selected, onSecondaryContainer = colors.text,
        background = colors.background, onBackground = colors.text,
        surface = colors.background, onSurface = colors.text, onSurfaceVariant = colors.muted,
        surfaceContainerLowest = colors.control, surfaceContainerLow = colors.surface,
        surfaceContainer = colors.surface, surfaceContainerHigh = colors.surface,
        surfaceContainerHighest = colors.raised,
        outline = colors.line, outlineVariant = colors.line
    )
    val type = Typography().let {
        it.copy(headlineLarge = heading(40), headlineMedium = heading(34), headlineSmall = heading(26))
    }
    val shapes = Shapes(
        extraSmall = RoundedCornerShape(8.dp), small = RoundedCornerShape(8.dp),
        medium = RoundedCornerShape(13.dp), large = RoundedCornerShape(17.dp)
    )
    CompositionLocalProvider(LocalDex provides colors) {
        MaterialTheme(colorScheme = scheme, typography = type, shapes = shapes, content = content)
    }
}

/** A bordered surface, like .panel. */
@Composable
fun Modifier.panel(radius: Int = 17): Modifier {
    val colors = LocalDex.current
    val shape = RoundedCornerShape(radius.dp)
    return clip(shape).background(colors.surface).border(1.dp, colors.line, shape)
}

@Composable
fun DexButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    primary: Boolean = false,
    enabled: Boolean = true,
    padding: PaddingValues = PaddingValues(horizontal = 16.dp, vertical = 9.dp)
) {
    val colors = LocalDex.current
    val container = if (primary) colors.accent else colors.control
    val content = if (primary) colors.accentText else colors.text
    Button(
        onClick, modifier.heightIn(min = 44.dp), enabled = enabled,
        shape = RoundedCornerShape(8.dp),
        border = BorderStroke(1.dp, (if (primary) colors.accentLine else colors.line).copy(alpha = if (enabled) 1f else 0.46f)),
        colors = ButtonDefaults.buttonColors(
            containerColor = container, contentColor = content,
            disabledContainerColor = container.copy(alpha = 0.46f), disabledContentColor = content.copy(alpha = 0.46f)
        ),
        contentPadding = padding
    ) { Text(text, fontWeight = if (primary) FontWeight.Bold else FontWeight.Normal) }
}

/** A closed selection box with its menu, like a select element. */
@Composable
fun <T> DexSelect(
    options: List<T>,
    selected: T,
    label: @Composable (T) -> String,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier
) {
    var open by remember { mutableStateOf(false) }
    // As wide as its text, unless the modifier asks for more.
    Box(modifier, propagateMinConstraints = true) {
        DexButton(label(selected) + "  ▾", { open = true })
        DropdownMenu(open, { open = false }) {
            for (option in options) {
                DropdownMenuItem({ Text(label(option)) }, {
                    open = false
                    onSelect(option)
                })
            }
        }
    }
}

@Composable
fun LanguageSelect(model: Model) {
    val german = stringResource(R.string.german)
    val english = stringResource(R.string.english)
    DexSelect(listOf("de", "en"), model.language, { if (it == "de") german else english }, model::chooseLanguage)
}

private val TYPE_ICONS = intArrayOf(
    R.drawable.type_normal, R.drawable.type_fighting, R.drawable.type_flying, R.drawable.type_poison,
    R.drawable.type_ground, R.drawable.type_rock, R.drawable.type_bug, R.drawable.type_ghost,
    R.drawable.type_steel, R.drawable.type_fire, R.drawable.type_water, R.drawable.type_grass,
    R.drawable.type_electric, R.drawable.type_psychic, R.drawable.type_ice, R.drawable.type_dragon,
    R.drawable.type_dark, R.drawable.type_fairy
)

/** The dark bar at the top, with the mark of the program. */
@Composable
fun TitleBar(actions: @Composable RowScope.() -> Unit = {}) {
    val colors = LocalDex.current
    Row(
        Modifier.fillMaxWidth().background(colors.rail).statusBarsPadding().height(56.dp).padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Box(
            Modifier.size(30.dp).clip(RoundedCornerShape(8.dp)).background(colors.accent),
            contentAlignment = Alignment.Center
        ) { Text("✦", color = colors.accentText) }
        Text(
            stringResource(R.string.app_name), Modifier.weight(1f),
            color = Color.White, fontWeight = FontWeight.Bold, fontSize = 17.sp
        )
        actions()
    }
}

/** The coloured header of every page: "your collection" and the symbol of the theme. */
@Composable
fun Banner(modifier: Modifier = Modifier) {
    val colors = LocalDex.current
    val fill = if (colors.dark) mix(typeColor(colors.type) ?: colors.accent, 0.40f, Color(0xFF151923)) else colors.accent
    val rail = colors.rail
    Row(
        modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(fill)
            .drawBehind { drawRect(rail, size = Size(size.width * 0.18f, size.height)) }
            .heightIn(min = 72.dp).padding(14.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.fillMaxWidth(0.18f))
        Text(
            stringResource(R.string.your_collection), Modifier.weight(1f).padding(start = 8.dp),
            color = if (colors.dark) Color.White else Color(0xFF181B23),
            fontSize = 12.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.08.em
        )
        Box(
            Modifier.size(40.dp).clip(CircleShape).background(if (colors.dark) Color(0xFFF0E9DD) else Color(0xFFFFF9EE)),
            contentAlignment = Alignment.Center
        ) {
            val color = typeColor(colors.type)
            if (color == null) Text("✦", color = Color(0xFF20243B), fontSize = 20.sp)
            else Image(
                painterResource(TYPE_ICONS[colors.type - 1]), null,
                Modifier.size(32.dp).clip(CircleShape).background(color)
            )
        }
    }
}

/** Banner, serif title and explanation, as at the top of each desktop view. */
@Composable
fun PageHeader(title: String, intro: String? = null) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Banner()
        Text(title, Modifier.padding(top = 8.dp), style = MaterialTheme.typography.headlineLarge)
        if (intro != null) Text(intro, color = LocalDex.current.muted)
    }
}
