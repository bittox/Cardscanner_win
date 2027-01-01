package mydex

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Matrix
import android.util.Size
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraState
import androidx.camera.core.FocusMeteringAction
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.view.CameraController
import androidx.camera.view.LifecycleCameraController
import androidx.camera.view.PreviewView
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.google.zxing.BarcodeFormat
import com.google.zxing.BinaryBitmap
import com.google.zxing.DecodeHintType
import com.google.zxing.PlanarYUVLuminanceSource
import com.google.zxing.ReaderException
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.asExecutor
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executor
import kotlin.coroutines.resume
import kotlin.math.roundToInt

/** Shows the content only once the camera may be used, otherwise asks for it. */
@Composable
private fun WithCamera(content: @Composable () -> Unit) {
    val context = LocalContext.current
    var granted by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
        )
    }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted = it }
    LaunchedEffect(Unit) { if (!granted) ask.launch(Manifest.permission.CAMERA) }
    if (granted) content() else Column(
        Modifier.fillMaxSize().padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(stringResource(R.string.camera_needed), textAlign = TextAlign.Center)
        DexButton(
            stringResource(R.string.allow_camera), { ask.launch(Manifest.permission.CAMERA) },
            Modifier.padding(top = 16.dp), primary = true
        )
    }
}

// Never shut down: CameraX may still deliver a result after the screen has been left.
private val cameraWork = Dispatchers.IO.asExecutor()

@Composable
private fun Preview(controller: LifecycleCameraController, onView: (PreviewView) -> Unit) {
    val owner = LocalLifecycleOwner.current
    DisposableEffect(owner) {
        controller.bindToLifecycle(owner)
        onDispose { controller.unbind() }
    }
    AndroidView(
        factory = { context ->
            PreviewView(context).also {
                // TextureView respects Compose clipping and overlays.
                it.implementationMode = PreviewView.ImplementationMode.COMPATIBLE
                it.controller = controller
                onView(it)
            }
        },
        modifier = Modifier.fillMaxSize().clipToBounds()
    )
}

/**
 * Focuses and meters the exposure on a point of the preview. Returns when the camera has
 * settled, or after a while: a photo is still better than none.
 */
private suspend fun focusOn(
    controller: LifecycleCameraController,
    preview: PreviewView,
    point: Offset,
    main: Executor
) {
    val control = controller.cameraControl ?: return
    val target = preview.meteringPointFactory.createPoint(point.x, point.y)
    // Fails quietly on cameras with a fixed focus.
    val result = control.startFocusAndMetering(FocusMeteringAction.Builder(target).build())
    withTimeoutOrNull(3_000) {
        suspendCancellableCoroutine { waiting -> result.addListener({ waiting.resume(Unit) }, main) }
    }
}

/** Applies the chosen brightness (exposure compensation), if the camera supports it. */
private fun applyBrightness(controller: LifecycleCameraController, brightness: Int) {
    val exposure = controller.cameraInfo?.exposureState ?: return
    if (!exposure.isExposureCompensationSupported) return
    val range = exposure.exposureCompensationRange
    controller.cameraControl?.setExposureCompensationIndex(brightness.coerceIn(range.lower, range.upper))
}

/** Turns the capture into an upright JPEG of the area inside the frame. */
private fun cardJpeg(image: ImageProxy, viewWidth: Int, viewHeight: Int): ByteArray {
    val source = image.toBitmap()
    val visible = image.cropRect
    val rotation = Matrix().apply { postRotate(image.imageInfo.rotationDegrees.toFloat()) }
    val upright = Bitmap.createBitmap(
        source, visible.left, visible.top, visible.width(), visible.height(), rotation, true
    )
    val (x, y, width, height) = cropFor(viewWidth, viewHeight, upright.width, upright.height)
    // The PC does not use more detail than this.
    val scale = minOf(1f, 1800f / width, 2400f / height)
    val card = Bitmap.createBitmap(upright, x, y, width, height, Matrix().apply { postScale(scale, scale) }, true)
    return ByteArrayOutputStream().use {
        card.compress(Bitmap.CompressFormat.JPEG, 92, it)
        it.toByteArray()
    }
}

@Composable
fun CardCamera(
    busy: Boolean,
    brightness: Int,
    onBrightness: (Int) -> Unit,
    onPhoto: (ByteArray) -> Unit,
    onError: (String) -> Unit
) = WithCamera {
    val context = LocalContext.current
    val controller = remember {
        LifecycleCameraController(context).apply {
            setEnabledUseCases(CameraController.IMAGE_CAPTURE)
            // Tapping is handled here, to show where the camera focuses.
            isTapToFocusEnabled = false
            imageCaptureMode = ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY
            imageCaptureResolutionSelector = ResolutionSelector.Builder()
                .setResolutionStrategy(
                    ResolutionStrategy(Size(3264, 2448), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER)
                )
                .build()
        }
    }
    var view by remember { mutableStateOf<PreviewView?>(null) }
    var taking by remember { mutableStateOf(false) }
    var torch by remember { mutableStateOf(false) }
    val photo by rememberUpdatedState(onPhoto)
    val failed by rememberUpdatedState(onError)
    val failure = stringResource(R.string.error_photo)
    val scope = rememberCoroutineScope()
    val main = remember { ContextCompat.getMainExecutor(context) }
    val owner = LocalLifecycleOwner.current
    val level by rememberUpdatedState(brightness)
    var tapped by remember { mutableStateOf<Offset?>(null) }
    var camera by remember { mutableStateOf(controller.cameraInfo) }

    // The camera is there only once the preview has been laid out.
    LaunchedEffect(controller) {
        while (controller.cameraInfo == null) delay(100)
        camera = controller.cameraInfo
    }
    // The camera forgets light and brightness when it is closed, e.g. in the background.
    DisposableEffect(camera) {
        val state = camera?.cameraState
        val observer = androidx.lifecycle.Observer<CameraState> {
            if (it.type == CameraState.Type.OPEN) {
                applyBrightness(controller, level)
                controller.enableTorch(torch)
            }
        }
        state?.observe(owner, observer)
        onDispose { state?.removeObserver(observer) }
    }
    LaunchedEffect(tapped) {
        if (tapped != null) {
            delay(1_200)
            tapped = null
        }
    }

    fun shoot(width: Int, height: Int) {
        try {
            controller.takePicture(cameraWork, object : ImageCapture.OnImageCapturedCallback() {
                override fun onCaptureSuccess(image: ImageProxy) {
                    val jpeg = try {
                        image.use { cardJpeg(it, width, height) }
                    } catch (_: Exception) {
                        null
                    } catch (_: OutOfMemoryError) {
                        null
                    }
                    main.execute {
                        taking = false
                        if (jpeg != null) photo(jpeg) else failed(failure)
                    }
                }

                override fun onError(exception: ImageCaptureException) {
                    main.execute {
                        taking = false
                        failed(failure)
                    }
                }
            })
        } catch (_: IllegalStateException) {
            // The camera is still starting.
            taking = false
        }
    }

    fun take() {
        val preview = view ?: return
        val width = preview.width
        val height = preview.height
        if (width == 0 || height == 0) return
        taking = true
        scope.launch {
            // Sharpness and exposure are set for the card, not for the table around it.
            applyBrightness(controller, level)
            val card = cardFrame(width.toFloat(), height.toFloat())
            focusOn(controller, preview, Offset(card.left + card.width / 2, card.top + card.height / 2), main)
            shoot(width, height)
        }
    }

    val colors = LocalDex.current
    Column(Modifier.fillMaxSize()) {
        // The viewfinder of the desktop. The buttons sit below it, so they never cover the card.
        Box(Modifier.fillMaxWidth().weight(1f).clip(RoundedCornerShape(11.dp)).background(colors.sidebar)) {
            Preview(controller) { view = it }
            Canvas(
                Modifier.fillMaxSize().pointerInput(Unit) {
                    detectTapGestures { point ->
                        val preview = view ?: return@detectTapGestures
                        if (taking) return@detectTapGestures
                        tapped = point
                        scope.launch { focusOn(controller, preview, point, main) }
                    }
                }
            ) {                val frame = cardFrame(size.width, size.height)
                val window = RoundRect(
                    frame.left, frame.top, frame.left + frame.width, frame.top + frame.height,
                    CornerRadius(13.dp.toPx())
                )
                // Darken everything outside the card.
                val outside = Path().apply {
                    fillType = PathFillType.EvenOdd
                    addRect(Rect(Offset.Zero, size))
                    addRoundRect(window)
                }
                drawPath(outside, Color(0x55000000))
                drawPath(Path().apply { addRoundRect(window) }, colors.accent, style = Stroke(2.dp.toPx()))
                tapped?.let { drawCircle(Color.White, 28.dp.toPx(), it, style = Stroke(2.dp.toPx())) }
            }
            if (busy || taking) Column(
                Modifier.align(Alignment.Center),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                CircularProgressIndicator(color = colors.accent)
                if (busy) Text(stringResource(R.string.recognizing), color = Color.White)
            }
        }
        val exposure = camera?.exposureState?.takeIf { it.isExposureCompensationSupported }
        if (exposure != null) {
            val range = exposure.exposureCompensationRange
            val value = brightness.coerceIn(range.lower, range.upper)
            Row(Modifier.padding(top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                val steps = value * exposure.exposureCompensationStep.toFloat()
                Text(stringResource(R.string.brightness), Modifier.padding(end = 10.dp), fontSize = 13.sp)
                Slider(
                    value.toFloat(),
                    {
                        onBrightness(it.roundToInt())
                        applyBrightness(controller, it.roundToInt())
                    },
                    Modifier.weight(1f),
                    valueRange = range.lower.toFloat()..range.upper.toFloat()
                )
                Text(
                    if (value == 0) "0" else "%+.1f".format(steps),
                    Modifier.width(40.dp), textAlign = TextAlign.End, fontSize = 13.sp
                )
            }
        }
        Row(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            DexButton(
                stringResource(R.string.scan), ::take,
                Modifier.weight(1f), primary = true, enabled = !busy && !taking
            )
            DexButton(stringResource(if (torch) R.string.light_off else R.string.light_on), {
                torch = !torch
                controller.enableTorch(torch)
            })
        }
    }
}

private fun readQr(image: ImageProxy): String? {
    val plane = image.planes[0]
    val buffer = plane.buffer
    // The last row may be shorter than the row stride.
    val data = ByteArray(plane.rowStride * image.height)
    buffer.get(data, 0, minOf(buffer.remaining(), data.size))
    val source = PlanarYUVLuminanceSource(
        data, plane.rowStride, image.height, 0, 0, image.width, image.height, false
    )
    return try {
        QRCodeReader().decode(
            BinaryBitmap(HybridBinarizer(source)),
            mapOf(DecodeHintType.POSSIBLE_FORMATS to listOf(BarcodeFormat.QR_CODE), DecodeHintType.TRY_HARDER to true)
        ).text
    } catch (_: ReaderException) {
        null
    }
}

/** Calls onPairing once, as soon as the QR code of the desktop program is in view. */
@Composable
fun QrCamera(onPairing: (Pairing) -> Unit) = WithCamera {
    val context = LocalContext.current
    val found by rememberUpdatedState(onPairing)
    val controller = remember {
        LifecycleCameraController(context).apply { setEnabledUseCases(CameraController.IMAGE_ANALYSIS) }
    }
    DisposableEffect(Unit) {
        val main = ContextCompat.getMainExecutor(context)
        var done = false
        controller.setImageAnalysisAnalyzer(cameraWork) { image ->
            image.use {
                val pairing = if (done) null else readQr(it)?.let(::parsePairing)
                if (pairing != null) {
                    done = true
                    main.execute { found(pairing) }
                }
            }
        }
        onDispose { controller.clearImageAnalysisAnalyzer() }
    }
    Preview(controller) {}
}
