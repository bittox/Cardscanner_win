package mydex

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import java.text.NumberFormat
import java.util.Currency

private fun money(amount: Double, currency: String): String =
    NumberFormat.getCurrencyInstance().apply { this.currency = Currency.getInstance(currency) }.format(amount)

@Composable
private fun CardRow(card: Card, onClick: () -> Unit, extra: @Composable () -> Unit = {}) {
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(14.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        AsyncImage(card.image?.let { "$it/low.webp" }, null, Modifier.width(72.dp).aspectRatio(63f / 88f))
        Column(Modifier.weight(1f)) {
            Text(card.name, style = MaterialTheme.typography.titleMedium)
            Text("${card.setName} · #${card.localId}", color = MaterialTheme.colorScheme.onSurfaceVariant)
            extra()
        }
    }
    HorizontalDivider()
}

@Composable
private fun MatchCount(matches: Matches) {
    val text = when {
        matches.total == 0 -> stringResource(R.string.no_matches)
        matches.total > matches.cards.size -> stringResource(R.string.first_matches, matches.cards.size, matches.total)
        else -> stringResource(R.string.matches, matches.total)
    }
    Text(text, Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
}

@Composable
fun ScanPage(model: Model) {
    val result = model.scanResult
    if (result == null) {
        CardCamera(model.busy, model::scan) { model.message = it }
        return
    }
    BackHandler { model.nextScan() }
    Column {
        Button(model::nextScan, Modifier.fillMaxWidth().padding(horizontal = 16.dp)) {
            Text(stringResource(R.string.next_card))
        }
        MatchCount(result)
        LazyColumn(Modifier.fillMaxSize()) {
            items(result.cards, key = { it.id }) { card -> CardRow(card, { model.openCard(card) }) }
        }
    }
}

@Composable
fun SearchPage(model: Model) {
    var query by rememberSaveable { mutableStateOf("") }
    val keyboard = LocalSoftwareKeyboardController.current
    fun search() {
        keyboard?.hide()
        model.search(query)
    }
    Column {
        OutlinedTextField(
            query, { query = it.take(100) },
            Modifier.fillMaxWidth().padding(horizontal = 16.dp),
            singleLine = true,
            label = { Text(stringResource(R.string.search_hint)) },
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
            keyboardActions = KeyboardActions(onSearch = { search() })
        )
        val result = model.searchResult ?: return@Column
        MatchCount(result)
        LazyColumn(Modifier.fillMaxSize()) {
            items(result.cards, key = { it.id }) { card -> CardRow(card, { model.openCard(card) }) }
        }
    }
}

@Composable
fun BinderPage(model: Model) {
    val binder = model.binder
    var openId by rememberSaveable { mutableStateOf<String?>(null) }
    LaunchedEffect(Unit) {
        val id = openId
        if (id == null) model.loadBinders() else model.openBinder(id)
    }

    if (openId == null) {
        LazyColumn(Modifier.fillMaxSize()) {
            items(model.binders?.list.orEmpty(), key = { it.id }) { item ->
                Column(
                    Modifier.fillMaxWidth().clickable {
                        openId = item.id
                        model.openBinder(item.id)
                    }.padding(16.dp)
                ) {
                    Text(item.name, style = MaterialTheme.typography.titleMedium)
                    Text(stringResource(R.string.card_count, item.cards), color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                HorizontalDivider()
            }
        }
        return
    }

    fun back() {
        openId = null
        model.closeBinder()
    }
    BackHandler { back() }
    Column {
        TextButton(::back, Modifier.padding(horizontal = 4.dp)) { Text(stringResource(R.string.all_binders)) }
        if (binder == null || binder.id != openId) return@Column
        Text(binder.name, Modifier.padding(horizontal = 16.dp), style = MaterialTheme.typography.headlineSmall)
        if (binder.cards.isEmpty()) Text(stringResource(R.string.empty_binder), Modifier.padding(16.dp))
        LazyColumn(Modifier.fillMaxSize()) {
            items(binder.cards, key = { it.language + ":" + it.id }) { card ->
                CardRow(card, { model.openCard(card) }) {
                    card.cardmarketEur?.let { Text("Cardmarket · ${money(it, "EUR")}") }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        OutlinedButton({ model.change(binder.id, card, -1) }, enabled = !model.busy) { Text("−") }
                        Text("${card.quantity}", Modifier.padding(horizontal = 16.dp))
                        OutlinedButton({ model.change(binder.id, card, 1) }, enabled = !model.busy) { Text("+") }
                    }
                }
            }
        }
    }
}

private fun priceLabel(label: String) = when (label) {
    "trend" -> "Trend"
    "trend-holo" -> "Holo-Trend"
    "normal" -> "Standard"
    "holofoil" -> "Holo"
    "reverse-holofoil" -> "Reverse Holo"
    else -> label
}

@Composable
fun CardPage(model: Model, card: Card) {
    val detail = model.detail
    val binders = model.binders
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        TextButton(model::closeCard) { Text(stringResource(R.string.back)) }
        AsyncImage(
            card.image?.let { "$it/high.webp" }, card.name,
            Modifier.fillMaxWidth(0.65f).aspectRatio(63f / 88f).align(Alignment.CenterHorizontally)
        )
        Text(card.name, style = MaterialTheme.typography.headlineSmall)
        Text("${card.setName} · #${card.localId}" + (detail?.rarity?.let { " · $it" } ?: ""))

        if (detail == null) {
            if (!model.busy) Button({ model.openCard(card) }) { Text(stringResource(R.string.retry)) }
            return@Column
        }
        if (detail.prices.isEmpty()) Text(stringResource(R.string.no_price))
        for (price in detail.prices) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("${price.source} · ${priceLabel(price.label)}")
                Text(money(price.amount, price.currency), style = MaterialTheme.typography.titleMedium)
            }
        }
        for (holding in detail.owned) {
            Text(
                stringResource(R.string.in_binder, holding.binderName, holding.quantity),
                color = MaterialTheme.colorScheme.primary
            )
        }

        if (binders == null || binders.list.isEmpty()) {
            Text(stringResource(R.string.no_binder))
            return@Column
        }
        var chosen by rememberSaveable { mutableStateOf<String?>(null) }
        var menu by remember { mutableStateOf(false) }
        val target = binders.list.find { it.id == chosen }
            ?: binders.list.find { it.id == binders.defaultId }
            ?: binders.list.first()
        OutlinedButton({ menu = true }, Modifier.fillMaxWidth()) { Text(target.name + "  ▾") }
        DropdownMenu(menu, { menu = false }) {
            for (item in binders.list) {
                DropdownMenuItem({ Text(item.name) }, {
                    chosen = item.id
                    menu = false
                })
            }
        }
        Button(
            { model.addSelected(target.id) },
            Modifier.fillMaxWidth().padding(bottom = 24.dp),
            enabled = !model.busy
        ) { Text(stringResource(R.string.add_to_binder)) }
    }
}
