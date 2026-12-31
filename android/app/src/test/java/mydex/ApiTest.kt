package mydex

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.File

class ApiTest {
    @Test
    fun readsTheQrCode() {
        val pairing = parsePairing("mydex://pair?v=1&port=47800&code=ABCDEFGH2345&host=192.168.1.5&host=10.0.0.2")
        assertEquals(Pairing(listOf("192.168.1.5", "10.0.0.2"), 47800, "ABCDEFGH2345"), pairing)
        assertEquals(pairing, parsePairing(pairing!!.toUri()))
    }

    @Test
    fun rejectsForeignCodesAndAddressesOutsideTheLocalNetwork() {
        assertNull(parsePairing("https://example.com/"))
        assertNull(parsePairing("mydex://pair?v=2&port=47800&code=ABCDEFGH2345&host=192.168.1.5"))
        assertNull(parsePairing("mydex://pair?v=1&port=47800&code=ABCDEFGH2345&host=8.8.8.8"))
        assertNull(pairingOf(listOf("example.com"), "47800", "ABCD-EFGH-2345"))
        assertNull(pairingOf(listOf("192.168.1.5"), "70000", "ABCD-EFGH-2345"))
        assertNull(pairingOf(listOf("192.168.1.5"), "47800", "ABCD"))
    }

    @Test
    fun cropStaysInsideThePhotoAndHasCardProportions() {
        val (x, y, width, height) = cropFor(1080, 1800, 2448, 4080)
        assertTrue(x >= 0 && y >= 0 && x + width <= 2448 && y + height <= 4080)
        assertEquals(63.0 / 88.0, width.toDouble() / height, 0.01)
    }

    /** Runs only against a started desktop program: MYDEX_TEST_URI and MYDEX_TEST_PHOTO. */
    @Test
    fun talksToTheDesktopProgram() {
        val uri = System.getenv("MYDEX_TEST_URI")
        val photo = System.getenv("MYDEX_TEST_PHOTO")
        assumeTrue(uri != null && photo != null)
        val pairing = parsePairing(uri!!)!!
        val api = Api(pairing)
        assertTrue(api.connect().isNotEmpty())
        assertTrue(api.theme().type in 0..18)

        val scanned = api.scan(File(photo!!).readBytes(), "de")
        val card = scanned.cards.first()
        println("scan: ${card.name} (${card.id}), ${scanned.total} matches")
        assertTrue(api.search("Pikachu", "de").total > 0)
        assertTrue(api.card(card.language, card.id).prices.isNotEmpty())

        val binders = api.binders()
        val binderId = binders.defaultId!!
        val before = api.binder(binderId).cards.find { it.id == card.id }?.quantity ?: 0
        assertEquals(before + 1, api.change(binderId, "de", card.id, 1))
        assertTrue(api.card("de", card.id).owned.any { it.binderId == binderId })
        assertEquals(before, api.change(binderId, "de", card.id, -1))

        try {
            Api(pairing.copy(code = "ZZZZZZZZZZZZ")).binders()
            fail("A wrong code was accepted")
        } catch (error: ApiException) {
            assertEquals(401, error.status)
        }
    }
}
