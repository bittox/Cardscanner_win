package mydex

/** The card outline on the preview, and the part of the photo that is sent to the PC. */
data class Frame(val left: Float, val top: Float, val width: Float, val height: Float)

/** Centred, with the proportions of a trading card (63 x 88 mm). */
fun cardFrame(viewWidth: Float, viewHeight: Float): Frame {
    val height = minOf(viewHeight * 0.83f, viewWidth * 0.86f * 88f / 63f)
    val width = height * 63f / 88f
    return Frame((viewWidth - width) / 2f, (viewHeight - height) / 2f, width, height)
}

/**
 * The frame in pixels of an upright photo that shows exactly what the preview shows.
 * Both have the same proportions, so the preview size scales straight onto the photo.
 */
fun cropFor(viewWidth: Int, viewHeight: Int, photoWidth: Int, photoHeight: Int): IntArray {
    val frame = cardFrame(viewWidth.toFloat(), viewHeight.toFloat())
    val x = (frame.left / viewWidth * photoWidth).toInt().coerceIn(0, photoWidth - 1)
    val y = (frame.top / viewHeight * photoHeight).toInt().coerceIn(0, photoHeight - 1)
    val width = (frame.width / viewWidth * photoWidth).toInt().coerceIn(1, photoWidth - x)
    val height = (frame.height / viewHeight * photoHeight).toInt().coerceIn(1, photoHeight - y)
    return intArrayOf(x, y, width, height)
}
