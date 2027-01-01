package mydex

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import java.text.NumberFormat
import java.util.Currency

private fun money(amount: Double, currency: String): String =
    NumberFormat.getCurrencyInstance().apply { this.currency = Currency.getInstance(currency) }.format(amount)

private val PAGE_PADDING = PaddingValues(16.dp)

@Composable
private fun CardImage(card: Card, modifier: Modifier, high: Boolean = false, description: String? = null) {
    AsyncImage(
        card.image?.let { it + if (high) "/high.webp" else "/low.webp" }, description,
        modifier.aspectRatio(63f / 88f).clip(RoundedCornerShape(6.dp)).background(LocalDex.current.imageBackground)
    )
}

@Composable
private fun CardFacts(card: Card) {
    Text("${card.setName} · #${card.localId}", color = LocalDex.current.muted, fontSize = 13.sp)
}

/** A search or scan result, like .result on the desktop. */
@Composable
private fun CardRow(model: Model, card: Card) {
    val count = model.countInTarget(card)
    val addLabel = stringResource(R.string.add_to_binder)
    Row(
        Modifier.fillMaxWidth().panel(8).clickable { model.openCard(card) }.padding(10.dp),
        horizontalArrangement = Arrangement.spacedBy(14.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        CardImage(card, Modifier.width(72.dp))
        Column(Modifier.weight(1f)) {
            Text(card.name, fontWeight = FontWeight.Bold)
            CardFacts(card)
            if (count != null) Text(
                stringResource(R.string.count_in_binder, count),
                color = if (count > 0) LocalDex.current.focus else LocalDex.current.muted,
                fontWeight = if (count > 0) FontWeight.Bold else FontWeight.Normal,
                fontSize = 13.sp
            )
        }
        if (model.targetBinder != null) DexButton(
            "+", { model.addToTarget(card) },
            Modifier.width(52.dp).semantics { contentDescription = "$addLabel: ${card.name}" },
            primary = true, enabled = !model.busy, padding = PaddingValues(horizontal = 4.dp)
        )
    }
}

/** Which binder the "+" of the results adds to. */
@Composable
private fun TargetBinder(model: Model) {
    val binders = model.binders ?: return
    val target = model.targetBinder
    if (target == null) {
        Text(stringResource(R.string.no_binder))
        return
    }
    DexSelect(
        binders.list, target,
        { if (it.id == target.id) stringResource(R.string.target_binder, it.name) else it.name },
        { model.chooseBinder(it.id); model.loadCounts() },
        Modifier.fillMaxWidth()
    )
}

@Composable
private fun MatchCount(matches: Matches) {
    val text = when {
        matches.total == 0 -> stringResource(R.string.no_matches)
        matches.total > matches.cards.size -> stringResource(R.string.first_matches, matches.cards.size, matches.total)
        else -> stringResource(R.string.matches, matches.total)
    }
    Text(text, color = LocalDex.current.muted, fontSize = 13.sp)
}

@Composable
fun ScanPage(model: Model) {
    val result = model.scanResult
    if (result == null) {
        Column(Modifier.fillMaxSize().padding(12.dp).panel().padding(12.dp)) {
            Row(Modifier.fillMaxWidth().padding(bottom = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    stringResource(R.string.scan_title), Modifier.weight(1f),
                    style = MaterialTheme.typography.headlineSmall
                )
                LanguageSelect(model)
            }
            CardCamera(model.busy, model.brightness, { model.brightness = it }, model::scan) { model.message = it }
        }
        return
    }
    BackHandler { model.nextScan() }
    // Also runs again after the card page, where copies may have been added.
    LaunchedEffect(result) { model.loadCounts() }
    LazyColumn(
        Modifier.fillMaxSize(), contentPadding = PAGE_PADDING,
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        item { PageHeader(stringResource(R.string.matching_title)) }
        item { DexButton(stringResource(R.string.next_card), model::nextScan, Modifier.fillMaxWidth(), primary = true) }
        item { MatchCount(result) }
        item { TargetBinder(model) }
        items(result.cards, key = { it.id }) { card -> CardRow(model, card) }
    }
}

@Composable
fun SearchPage(model: Model) {
    var query by rememberSaveable { mutableStateOf("") }
    val keyboard = LocalSoftwareKeyboardController.current
    val colors = LocalDex.current
    fun search() {
        keyboard?.hide()
        model.search(query)
    }
    val found = model.searchResult
    LaunchedEffect(found) { if (found != null) model.loadCounts() }
    LazyColumn(
        Modifier.fillMaxSize(), contentPadding = PAGE_PADDING,
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        item { PageHeader(stringResource(R.string.matching_title)) }
        item { LanguageSelect(model) }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    query, { query = it.take(100) },
                    Modifier.weight(1f),
                    singleLine = true,
                    placeholder = { Text(stringResource(R.string.search_hint)) },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = colors.control, unfocusedContainerColor = colors.control
                    ),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                    keyboardActions = KeyboardActions(onSearch = { search() })
                )
                DexButton(stringResource(R.string.search), ::search, primary = true, enabled = query.isNotBlank())
            }
        }
        if (found != null) {
            item { MatchCount(found) }
            item { TargetBinder(model) }
            items(found.cards, key = { it.id }) { card -> CardRow(model, card) }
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
        LazyColumn(
            Modifier.fillMaxSize(), contentPadding = PAGE_PADDING,
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item { PageHeader(stringResource(R.string.your_binders), stringResource(R.string.binders_intro)) }
            items(model.binders?.list.orEmpty(), key = { it.id }) { item ->
                val colors = LocalDex.current
                Column(
                    Modifier.fillMaxWidth().panel(13).clickable {
                        openId = item.id
                        model.openBinder(item.id)
                    }.padding(16.dp)
                ) {
                    val standard = item.id == model.binders?.defaultId
                    Text(item.name, fontWeight = FontWeight.Bold, color = if (standard) colors.focus else colors.text)
                    Text(stringResource(R.string.card_count, item.cards), color = colors.muted, fontSize = 13.sp)
                }
            }
        }
        return
    }

    fun back() {
        openId = null
        model.closeBinder()
    }
    BackHandler { back() }
    val shown = binder?.takeIf { it.id == openId }
    LazyVerticalGrid(
        GridCells.Adaptive(150.dp), Modifier.fillMaxSize(), contentPadding = PAGE_PADDING,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item(span = { GridItemSpan(maxLineSpan) }) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                DexButton(stringResource(R.string.all_binders), ::back)
                if (shown != null) PageHeader(shown.name)
                if (shown?.cards?.isEmpty() == true) Text(stringResource(R.string.empty_binder))
            }
        }
        items(shown?.cards.orEmpty(), key = { it.language + ":" + it.id }) { card ->
            BinderTile(model, openId!!, card)
        }
    }
}

/** A card in a binder, like .tile on the desktop. */
@Composable
private fun BinderTile(model: Model, binderId: String, card: Card) {
    val colors = LocalDex.current
    Column(Modifier.panel(13).padding(10.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Box(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp)).background(colors.imageBackground)
                .clickable { model.openCard(card) }.padding(8.dp),
            contentAlignment = Alignment.Center
        ) { CardImage(card, Modifier.fillMaxWidth(), description = card.name) }
        Text(card.name, fontWeight = FontWeight.Bold, maxLines = 1)
        CardFacts(card)
        Text(
            card.cardmarketEur?.let { "Cardmarket · ${money(it, "EUR")}" } ?: stringResource(R.string.no_price),
            color = colors.muted, fontSize = 13.sp, minLines = 2
        )
        Row(verticalAlignment = Alignment.CenterVertically) {
            val compact = PaddingValues(horizontal = 4.dp)
            DexButton("−", { model.change(binderId, card, -1) }, Modifier.width(46.dp), enabled = !model.busy, padding = compact)
            Text("${card.quantity}", Modifier.weight(1f), textAlign = TextAlign.Center, fontWeight = FontWeight.Bold)
            DexButton("+", { model.change(binderId, card, 1) }, Modifier.width(46.dp), enabled = !model.busy, padding = compact)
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
    val colors = LocalDex.current
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        DexButton(stringResource(R.string.back), model::closeCard)
        Column(
            Modifier.fillMaxWidth().panel().padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            CardImage(card, Modifier.fillMaxWidth(0.7f), high = true, description = card.name)
            Text(card.name, style = MaterialTheme.typography.headlineSmall, textAlign = TextAlign.Center)
            Text(
                "${card.setName} · #${card.localId}" + (detail?.rarity?.let { " · $it" } ?: ""),
                color = colors.muted, fontSize = 13.sp, textAlign = TextAlign.Center
            )
            for (holding in detail?.owned.orEmpty()) {
                Text(
                    stringResource(R.string.in_binder, holding.binderName, holding.quantity),
                    Modifier.clip(RoundedCornerShape(6.dp)).background(colors.ownershipBackground)
                        .padding(horizontal = 8.dp, vertical = 3.dp),
                    color = colors.ownershipText, fontWeight = FontWeight.SemiBold, fontSize = 13.sp
                )
            }

            if (detail == null) {
                if (!model.busy) DexButton(stringResource(R.string.retry), { model.openCard(card) })
                return@Column
            }
            if (detail.prices.isEmpty()) Text(stringResource(R.string.no_price), color = colors.muted)
            // One box per marketplace, side by side.
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                for ((source, prices) in detail.prices.groupBy { it.source }) {
                    Column(
                        Modifier.weight(1f).clip(RoundedCornerShape(10.dp)).background(colors.raised).padding(11.dp)
                    ) {
                        Text(source, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        for (price in prices) {
                            Text(priceLabel(price.label), color = colors.muted, fontSize = 12.sp)
                            Text(money(price.amount, price.currency), fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }

            if (binders == null || binders.list.isEmpty()) {
                Text(stringResource(R.string.no_binder))
                return@Column
            }
            val target = model.targetBinder ?: return@Column
            DexSelect(binders.list, target, { it.name }, { model.chooseBinder(it.id) }, Modifier.fillMaxWidth())
            DexButton(
                stringResource(R.string.add_to_binder), { model.addSelected(target.id) },
                Modifier.fillMaxWidth(), primary = true, enabled = !model.busy
            )
        }
    }
}
