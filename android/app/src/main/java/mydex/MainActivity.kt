package mydex

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.viewmodel.compose.viewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent { Theme { Surface(Modifier.fillMaxSize()) { App() } } }
    }
}

// The colours of the desktop program.
@Composable
private fun Theme(content: @Composable () -> Unit) {
    val colors = if (isSystemInDarkTheme()) darkColorScheme(
        primary = Color(0xFFD6EF77), onPrimary = Color(0xFF24281F),
        secondaryContainer = Color(0xFF364332), onSecondaryContainer = Color(0xFFEBEEE5),
        background = Color(0xFF191D18), surface = Color(0xFF191D18), surfaceContainer = Color(0xFF242A21),
        onBackground = Color(0xFFEBEEE5), onSurface = Color(0xFFEBEEE5), onSurfaceVariant = Color(0xFFBEC7B6)
    ) else lightColorScheme(
        primary = Color(0xFF4F6B24), onPrimary = Color.White,
        secondaryContainer = Color(0xFFD6EF77), onSecondaryContainer = Color(0xFF24281F),
        background = Color(0xFFF5F4ED), surface = Color(0xFFF5F4ED), surfaceContainer = Color(0xFFE8EBDD),
        onBackground = Color(0xFF24281F), onSurface = Color(0xFF24281F), onSurfaceVariant = Color(0xFF656B5C)
    )
    MaterialTheme(colorScheme = colors, content = content)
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
    LocalNetworkPermission()
    if (model.pairing == null) ConnectScreen(model) else MainScreen(model)
}

@Composable
private fun ConnectScreen(model: Model) {
    var scanning by rememberSaveable { mutableStateOf(false) }
    var host by rememberSaveable { mutableStateOf("") }
    var port by rememberSaveable { mutableStateOf("47800") }
    var code by rememberSaveable { mutableStateOf("") }
    val manual = pairingOf(listOf(host), port, code)

    if (scanning) {
        BackHandler { scanning = false }
        Box(Modifier.fillMaxSize().safeDrawingPadding()) {
            QrCamera {
                scanning = false
                model.connect(it)
            }
            Button({ scanning = false }, Modifier.padding(16.dp)) { Text(stringResource(R.string.cancel)) }
        }
        return
    }

    Column(
        Modifier.fillMaxSize().safeDrawingPadding().verticalScroll(rememberScrollState()).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(stringResource(R.string.connect_title), style = MaterialTheme.typography.headlineMedium)
        Text(stringResource(R.string.connect_help))
        Button({ scanning = true }, Modifier.fillMaxWidth(), enabled = !model.connecting) {
            Text(stringResource(R.string.scan_qr))
        }
        if (model.connecting) LinearProgressIndicator(Modifier.fillMaxWidth())
        model.message?.let { Text(it, color = MaterialTheme.colorScheme.error) }
        Text(stringResource(R.string.manual), style = MaterialTheme.typography.titleMedium)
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
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters, autoCorrectEnabled = false)
        )
        OutlinedButton(
            { manual?.let(model::connect) }, Modifier.fillMaxWidth(),
            enabled = manual != null && !model.connecting
        ) { Text(stringResource(R.string.connect)) }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun MainScreen(model: Model) {
    var tab by rememberSaveable { mutableIntStateOf(0) }
    val snackbar = remember { SnackbarHostState() }
    LaunchedEffect(model.message) {
        model.message?.let {
            // Cleared only after showing, as clearing restarts this effect.
            snackbar.showSnackbar(it)
            model.message = null
        }
    }
    val card = model.selected
    if (card != null) BackHandler { model.closeCard() }
    // Keeps search text, open binder and scroll positions while another page is shown.
    val pages = rememberSaveableStateHolder()

    Scaffold(
        snackbarHost = { SnackbarHost(snackbar) },
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.app_name)) },
                actions = {
                    TextButton({ model.chooseLanguage(if (model.language == "de") "en" else "de") }) {
                        Text(stringResource(R.string.card_language, model.language.uppercase()))
                    }
                    TextButton(model::disconnect) { Text(stringResource(R.string.disconnect)) }
                }
            )
        },
        bottomBar = {
            NavigationBar {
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
                        label = { Text(stringResource(label)) }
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
