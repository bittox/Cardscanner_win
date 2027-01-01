package mydex

import android.app.Application
import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONException
import java.io.IOException
import java.util.Locale

class Model(application: Application) : AndroidViewModel(application) {
    private val preferences = application.getSharedPreferences("mydex", Context.MODE_PRIVATE)

    var pairing by mutableStateOf(preferences.getString("pairing", null)?.let(::parsePairing))
        private set
    private var api = pairing?.let(::Api)

    var language by mutableStateOf(
        preferences.getString("language", null) ?: if (Locale.getDefault().language == "de") "de" else "en"
    )
        private set

    /** The last theme seen on the PC; null follows the phone's light or dark setting. */
    var theme by mutableStateOf(
        preferences.getString("theme", null)?.split(':')?.let { parts ->
            parts[0].toIntOrNull()?.let { DexTheme(it.coerceIn(0, 18), parts.getOrNull(1) == "dark") }
        }
    )
        private set

    /** Silent: the look is not worth an error message, and older PC versions lack it. */
    fun refreshTheme() {
        val current = api ?: return
        viewModelScope.launch {
            try {
                val loaded = withContext(Dispatchers.IO) { current.theme() }
                if (current !== api) return@launch
                theme = loaded
                preferences.edit().putString("theme", "${loaded.type}:${if (loaded.dark) "dark" else "light"}").apply()
            } catch (_: IOException) {
            } catch (_: JSONException) {
            }
        }
    }

    /** Exposure compensation of the camera, kept from one card to the next. */
    var brightness by mutableIntStateOf(0)

    private var pending by mutableIntStateOf(0)
    val busy get() = pending > 0

    var connecting by mutableStateOf(false)
        private set

    /** Shown once as a snackbar or on the connect screen. */
    var message by mutableStateOf<String?>(null)

    var scanResult by mutableStateOf<Matches?>(null)
        private set
    var searchResult by mutableStateOf<Matches?>(null)
        private set
    var binders by mutableStateOf<Binders?>(null)
        private set
    var binder by mutableStateOf<BinderContent?>(null)
        private set
    private var openBinderId: String? = null

    /** The binder that cards are added to, chosen on the phone; null means the default of the PC. */
    private var chosenBinderId by mutableStateOf(preferences.getString("target", null))

    val targetBinder: Binder?
        get() = binders?.run {
            list.find { it.id == chosenBinderId } ?: list.find { it.id == defaultId } ?: list.firstOrNull()
        }

    /** Copies per card in one binder, for the result lists. */
    private var counts by mutableStateOf<Pair<String, Map<String, Int>>?>(null)

    /** Null while the numbers of the target binder are not known. */
    fun countInTarget(card: Card): Int? =
        counts?.takeIf { it.first == targetBinder?.id }?.let { it.second[countKey(card)] ?: 0 }

    private fun countKey(card: Card) = "${card.language}:${card.id}"

    fun chooseBinder(id: String) {
        chosenBinderId = id
        preferences.edit().putString("target", id).apply()
    }

    fun loadCounts() {
        val chosen = chosenBinderId
        request({
            val list = binders()
            val target = list.list.find { it.id == chosen }
                ?: list.list.find { it.id == list.defaultId }
                ?: list.list.firstOrNull()
            list to target?.let { binder(it.id) }
        }) { (list, content) ->
            binders = list
            counts = content?.let { it.id to it.cards.associate { card -> countKey(card) to card.quantity } }
        }
    }

    /** The button in a result list. */
    fun addToTarget(card: Card) {
        val target = targetBinder ?: return
        request({ change(target.id, card.language, card.id, 1) }) { quantity ->
            message = text(R.string.added)
            counts?.takeIf { it.first == target.id }?.let {
                counts = target.id to it.second + (countKey(card) to quantity)
            }
        }
    }

    /** The card whose detail page is open, and its prices once loaded. */
    var selected by mutableStateOf<Card?>(null)
        private set
    var detail by mutableStateOf<CardDetail?>(null)
        private set

    private fun text(id: Int) = getApplication<Application>().getString(id)

    private fun describe(error: Exception): String = when {
        error is ApiException && error.status == 401 -> text(R.string.error_code)
        error is ApiException && error.status == 429 -> text(R.string.error_blocked)
        error is ApiException && error.status == 409 -> text(R.string.error_busy)
        error is ApiException -> error.message.orEmpty()
        else -> text(R.string.error_unreachable)
    }

    fun connect(target: Pairing) {
        if (connecting) return
        connecting = true
        message = null
        viewModelScope.launch {
            try {
                val connected = withContext(Dispatchers.IO) { Api(target).apply { connect() } }
                api = connected
                pairing = target
                preferences.edit().putString("pairing", target.toUri()).apply()
            } catch (error: IOException) {
                message = describe(error)
            } finally {
                connecting = false
            }
        }
    }

    fun disconnect() {
        preferences.edit().remove("pairing").apply()
        api = null
        pairing = null
        message = null
        clearResults()
    }

    private fun clearResults() {
        scanResult = null
        searchResult = null
        binders = null
        binder = null
        openBinderId = null
        counts = null
        closeCard()
    }

    fun chooseLanguage(value: String) {
        language = value
        preferences.edit().putString("language", value).apply()
        scanResult = null
        searchResult = null
    }

    private fun <T> request(block: Api.() -> T, done: (T) -> Unit) {
        val current = api ?: return
        pending++
        viewModelScope.launch {
            try {
                val result = withContext(Dispatchers.IO) { current.block() }
                if (current === api) done(result)
            } catch (error: IOException) {
                if (current === api) message = describe(error)
            } catch (error: JSONException) {
                if (current === api) message = text(R.string.error_answer)
            } finally {
                pending--
            }
        }
    }

    fun scan(jpeg: ByteArray) {
        val lang = language
        request({ scan(jpeg, lang) }) { scanResult = it }
    }

    fun nextScan() {
        scanResult = null
    }

    fun search(query: String) {
        val lang = language
        if (query.isNotBlank()) request({ search(query.trim(), lang) }) { searchResult = it }
    }

    fun openCard(card: Card) {
        selected = card
        detail = null
        loadCard(card)
    }

    private fun loadCard(card: Card) {
        request({ card(card.language, card.id) to binders() }) { (loaded, list) ->
            binders = list
            if (selected?.id == card.id) detail = loaded
        }
    }

    fun closeCard() {
        selected = null
        detail = null
    }

    fun addSelected(binderId: String) {
        val card = selected ?: return
        request({ change(binderId, card.language, card.id, 1) }) {
            message = text(R.string.added)
            if (selected?.id == card.id) loadCard(card)
            if (openBinderId == binderId) loadBinder(binderId)
        }
    }

    fun loadBinders() {
        request({ binders() }) { binders = it }
    }

    fun openBinder(id: String) {
        openBinderId = id
        // Keep showing the binder while it is refreshed.
        if (binder?.id != id) binder = null
        loadBinder(id)
    }

    private fun loadBinder(id: String) {
        request({ binder(id) }) { if (openBinderId == id) binder = it }
    }

    fun closeBinder() {
        openBinderId = null
        binder = null
        loadBinders()
    }

    fun change(binderId: String, card: Card, delta: Int) {
        request({
            change(binderId, card.language, card.id, delta)
            binder(binderId)
        }) { if (openBinderId == binderId) binder = it }
    }
}
