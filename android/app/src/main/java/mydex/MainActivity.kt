package mydex

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Color.TRANSPARENT
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.windowInsetsBottomHeight
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.viewmodel.compose.viewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Title bar and navigation are dark in every theme, so the system icons stay light.
        enableEdgeToEdge(SystemBarStyle.dark(TRANSPARENT), SystemBarStyle.dark(TRANSPARENT))
        setContent { App() }
    }
}

/** Android 17 asks the user before an app may talk to devices on the local network. */
@Composable
private fun LocalNetworkPermission() {
    if (Build.VERSION.SDK_INT < 37) return
    val context = LocalContext.current
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {}
    LaunchedEffect(Unit) {
        val permission = Manifest.permission.ACCESS_LOCAL_NETWORK
        if (ContextCompat.checkSelfPermission(context, permission) != PackageManager.PERMISSION_GRANTED) {
            ask.launch(permission)
        }
    }
}

@Composable
private fun App(model: Model = viewModel()) {
    val theme = model.theme
    val dark = theme?.dark ?: isSystemInDarkTheme()
    DexTheme(dexColors(theme?.type ?: 0, dark)) {
        Surface(Modifier.fillMaxSize()) {
            LocalNetworkPermission()
            if (model.pairing == null) ConnectScreen(model) else MainScreen(model)
        }
    }
}

@Composable
private fun ConnectScreen(model: Model) {
    var scanning by rememberSaveable { mutableStateOf(false) }
    var host by rememberSaveable { mutableStateOf("") }
    var port by rememberSaveable { mutableStateOf("47800") }
    var code by rememberSaveable { mutableStateOf("") }
    val manual = pairingOf(listOf(host), port, code)
    val colors = LocalDex.current

    if (scanning) {
        BackHandler { scanning = false }
        Box(Modifier.fillMaxSize().safeDrawingPadding()) {
            QrCamera {
                scanning = false
                model.connect(it)
            }
            DexButton(stringResource(R.string.cancel), { scanning = false }, Modifier.padding(16.dp))
        }
        return
    }

    Column(Modifier.fillMaxSize()) {
        TitleBar()
        Column(
            Modifier.weight(1f).imePadding().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            PageHeader(stringResource(R.string.connect_title), stringResource(R.string.connect_help))
            Column(Modifier.fillMaxWidth().panel().padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                DexButton(
                    stringResource(R.string.scan_qr), { scanning = true },
                    Modifier.fillMaxWidth(), primary = true, enabled = !model.connecting
                )
                if (model.connecting) LinearProgressIndicator(Modifier.fillMaxWidth())
                model.message?.let { Text(it, color = colors.focus) }
                Text(stringResource(R.string.manual), color = colors.muted)
                OutlinedTextField(
                    host, { host = it }, Modifier.fillMaxWidth(), singleLine = true,
                    label = { Text(stringResource(R.string.address)) },
                    placeholder = { Text("192.168.1.20") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri)
                )
                OutlinedTextField(
                    port, { port = it }, Modifier.fillMaxWidth(), singleLine = true,
                    label = { Text(stringResource(R.string.port)) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
                )
                OutlinedTextField(
                    code, { code = it }, Modifier.fillMaxWidth(), singleLine = true,
                    label = { Text(stringResource(R.string.code)) },
                    placeholder = { Text("XXXX-XXXX-XXXX") },
                    keyboardOptions = KeyboardOptions(
                        capitalization = KeyboardCapitalization.Characters, autoCorrectEnabled = false
                    )
                )
                DexButton(
                    stringResource(R.string.connect), { manual?.let(model::connect) },
                    Modifier.fillMaxWidth(), enabled = manual != null && !model.connecting
                )
            }
        }
        // Behind the light system icons at the bottom.
        Box(Modifier.fillMaxWidth().background(colors.rail).windowInsetsBottomHeight(WindowInsets.navigationBars))
    }
}

@Composable
private fun MainScreen(model: Model) {
    var tab by rememberSaveable { mutableIntStateOf(0) }
    val colors = LocalDex.current
    val snackbar = remember { SnackbarHostState() }
    LaunchedEffect(model.message) {
        model.message?.let {
            // Cleared only after showing, as clearing restarts this effect.
            snackbar.showSnackbar(it)
            model.message = null
        }
    }
    // Pick up a theme changed on the PC.
    LifecycleResumeEffect(tab) {
        model.refreshTheme()
        onPauseOrDispose {}
    }
    val card = model.selected
    if (card != null) BackHandler { model.closeCard() }
    // Keeps search text, open binder and scroll positions while another page is shown.
    val pages = rememberSaveableStateHolder()

    Scaffold(
        snackbarHost = { SnackbarHost(snackbar) },
        topBar = {
            TitleBar {
                TextButton(model::disconnect) { Text(stringResource(R.string.disconnect), color = colors.railText) }
            }
        },
        bottomBar = {
            NavigationBar(containerColor = colors.rail) {
                listOf(
                    R.string.scan to R.drawable.ic_camera,
                    R.string.search to R.drawable.ic_search,
                    R.string.binders to R.drawable.ic_binder
                ).forEachIndexed { index, (label, icon) ->
                    NavigationBarItem(
                        selected = tab == index,
                        onClick = {
                            model.closeCard()
                            tab = index
                        },
                        icon = { Icon(painterResource(icon), null) },
                        label = { Text(stringResource(label)) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = colors.accent, selectedTextColor = colors.accent,
                            indicatorColor = colors.sidebarActive,
                            unselectedIconColor = colors.railText, unselectedTextColor = colors.railText
                        )
                    )
                }
            }
        }
    ) { padding ->
        Column(Modifier.fillMaxSize().padding(padding)) {
            if (model.busy) LinearProgressIndicator(Modifier.fillMaxWidth()) else Box(Modifier.height(4.dp))
            if (card != null) CardPage(model, card) else pages.SaveableStateProvider(tab) {
                when (tab) {
                    0 -> ScanPage(model)
                    1 -> SearchPage(model)
                    else -> BinderPage(model)
                }
            }
        }
    }
}
