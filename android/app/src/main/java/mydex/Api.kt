package mydex

import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.Proxy
import java.net.URI
import java.net.URL
import java.net.URLDecoder
import java.net.URLEncoder

// Client for the API of the desktop program (companion-api.md). No Android classes,
// so that it can be tested on the JVM. All calls block.

data class Pairing(val hosts: List<String>, val port: Int, val code: String) {
    fun toUri(): String = "mydex://pair?v=1&port=$port&code=$code" + hosts.joinToString("") { "&host=$it" }
}

private val LOCAL_ADDRESS = Regex(
    """(?:127|10)(?:\.\d{1,3}){3}|(?:192\.168|169\.254|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){2}"""
)

/** Returns null unless every part is usable. Only local network addresses are accepted. */
fun pairingOf(hosts: List<String>, port: String, code: String): Pairing? {
    val number = port.trim().toIntOrNull() ?: return null
    val cleanCode = code.replace("-", "").replace(" ", "").uppercase()
    val local = hosts.map { it.trim() }.filter { LOCAL_ADDRESS.matches(it) }
    if (local.isEmpty() || number !in 1..65535 || !Regex("[A-Z0-9]{12}").matches(cleanCode)) return null
    return Pairing(local, number, cleanCode)
}

/** Reads the content of the QR code shown by the desktop program. */
fun parsePairing(text: String): Pairing? {
    val uri = try {
        URI(text.trim())
    } catch (_: Exception) {
        return null
    }
    if (uri.scheme != "mydex" || uri.host != "pair") return null
    val query = uri.rawQuery?.split('&')?.map {
        val parts = it.split('=', limit = 2)
        parts[0] to URLDecoder.decode(parts.getOrElse(1) { "" }, "UTF-8")
    } ?: return null
    fun all(name: String) = query.filter { it.first == name }.map { it.second }
    if (all("v") != listOf("1")) return null
    return pairingOf(all("host"), all("port").firstOrNull() ?: "", all("code").firstOrNull() ?: "")
}

data class Card(
    val id: String,
    val language: String,
    val name: String,
    val localId: String,
    val setName: String,
    val image: String?,
    val quantity: Int = 0,
    val cardmarketEur: Double? = null
)

data class Price(val source: String, val currency: String, val label: String, val amount: Double)
data class Holding(val binderId: String, val binderName: String, val quantity: Int)
data class CardDetail(val card: Card, val rarity: String?, val prices: List<Price>, val owned: List<Holding>)
data class Binder(val id: String, val name: String, val cards: Int)
data class Binders(val defaultId: String?, val list: List<Binder>)
data class BinderContent(val id: String, val name: String, val cards: List<Card>)
data class Matches(val total: Int, val cards: List<Card>)

/** The theme chosen on the PC: 0 is the default, 1 to 18 are the Pokémon types. */
data class DexTheme(val type: Int, val dark: Boolean)

/** An answer from the desktop program that reports a failure. */
class ApiException(val status: Int, message: String) : IOException(message)

private fun JSONArray.objects() = (0 until length()).map { getJSONObject(it) }
private fun JSONObject.text(name: String) = if (isNull(name)) null else getString(name)

private fun card(json: JSONObject) = Card(
    id = json.getString("id"),
    language = json.getString("language"),
    name = json.getString("name"),
    localId = json.getString("localId"),
    setName = json.getString("setName"),
    image = json.text("image"),
    quantity = json.optInt("quantity"),
    cardmarketEur = if (json.isNull("cardmarketEur")) null else json.getDouble("cardmarketEur")
)

private fun encode(value: String) = URLEncoder.encode(value, "UTF-8").replace("+", "%20")

class Api(private val pairing: Pairing) {
    /** The address that answered last. A PC can have several; only one may be reachable. */
    @Volatile
    private var host: String? = null

    /** Tries all addresses of the pairing and returns the version of the desktop program. */
    fun connect(): String {
        var failure: IOException? = null
        for (candidate in pairing.hosts) {
            try {
                val status = send(candidate, "/status", null, null, 5_000)
                if (status.optString("app") != "My Dex") throw IOException("Not a My Dex server.")
                host = candidate
                return status.getString("version")
            } catch (error: IOException) {
                // A rejected code says more than an unreachable second address.
                if (failure !is ApiException) failure = error
            } catch (error: JSONException) {
                if (failure == null) failure = IOException(error)
            }
        }
        throw failure ?: IOException("No address.")
    }

    private fun send(
        target: String,
        path: String,
        body: ByteArray?,
        type: String?,
        readTimeout: Int
    ): JSONObject {
        val url = URL("http://$target:${pairing.port}/api/v1$path")
        val connection = url.openConnection(Proxy.NO_PROXY) as HttpURLConnection
        try {
            connection.connectTimeout = 3_000
            connection.readTimeout = readTimeout
            connection.instanceFollowRedirects = false
            connection.setRequestProperty("Authorization", "Bearer ${pairing.code}")
            if (body != null) {
                connection.requestMethod = "POST"
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", type)
                connection.setFixedLengthStreamingMode(body.size)
                connection.outputStream.use { it.write(body) }
            }
            val status = connection.responseCode
            val stream = if (status < 400) connection.inputStream else connection.errorStream
            val text = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (status != 200) {
                val message = try {
                    JSONObject(text).optString("error")
                } catch (_: JSONException) {
                    ""
                }
                throw ApiException(status, message.ifEmpty { "HTTP $status" })
            }
            return JSONObject(text)
        } finally {
            connection.disconnect()
        }
    }

    private fun request(
        path: String,
        body: ByteArray? = null,
        type: String? = null,
        readTimeout: Int = 45_000
    ): JSONObject {
        if (host == null) connect()
        try {
            return send(host!!, path, body, type, readTimeout)
        } catch (error: ApiException) {
            throw error
        } catch (error: IOException) {
            // The PC may have a new address; look again next time.
            host = null
            throw error
        }
    }

    private fun matches(json: JSONObject) =
        Matches(json.getInt("total"), json.getJSONArray("matches").objects().map(::card))

    fun scan(jpeg: ByteArray, language: String): Matches =
        matches(request("/scan?language=$language", jpeg, "image/jpeg", 130_000))

    fun search(query: String, language: String): Matches =
        matches(request("/search?language=$language&q=${encode(query)}"))

    fun card(language: String, id: String): CardDetail {
        val json = request("/cards/$language/${encode(id)}")
        return CardDetail(
            card = card(json),
            rarity = json.text("rarity"),
            prices = json.getJSONArray("prices").objects().map {
                Price(it.getString("source"), it.getString("currency"), it.getString("label"), it.getDouble("amount"))
            },
            owned = json.getJSONArray("owned").objects().map {
                Holding(it.getString("binderId"), it.getString("binderName"), it.getInt("quantity"))
            }
        )
    }

    fun theme(): DexTheme {
        val json = request("/theme", readTimeout = 10_000)
        return DexTheme(json.getInt("type").coerceIn(0, 18), json.getString("mode") == "dark")
    }

    fun binders(): Binders {
        val json = request("/binders")
        return Binders(
            json.text("defaultBinderId"),
            json.getJSONArray("binders").objects().map {
                Binder(it.getString("id"), it.getString("name"), it.getInt("cards"))
            }
        )
    }

    fun binder(id: String): BinderContent {
        val json = request("/binders/${encode(id)}")
        return BinderContent(json.getString("id"), json.getString("name"), json.getJSONArray("cards").objects().map(::card))
    }

    /** Adds (delta 1) or removes (delta -1) one copy and returns the new quantity. */
    fun change(binderId: String, language: String, cardId: String, delta: Int): Int {
        val body = JSONObject().put("language", language).put("cardId", cardId).put("delta", delta)
        return request("/binders/${encode(binderId)}/cards", body.toString().toByteArray(), "application/json")
            .getInt("quantity")
    }
}
