package app.aadhaar

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.provider.MediaStore
import android.util.Base64
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.util.concurrent.Executors

private const val PICK = 45182
private const val LIMIT = 5 * 1024 * 1024

class AadhaarPhotoModule : Module() {
  private var pending: Promise? = null
  private val worker = Executors.newSingleThreadExecutor()

  override fun definition() = ModuleDefinition {
    Name("AadhaarPhoto")
    AsyncFunction("choose") { promise: Promise ->
      if (pending != null) {
        promise.resolve("photoError")
        return@AsyncFunction
      }
      // No EXTRA_OUTPUT. The camera returns its preview bitmap without a file destination.
      val gallery = Intent(Intent.ACTION_GET_CONTENT).apply {
        addCategory(Intent.CATEGORY_OPENABLE)
        type = "image/*"
        putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/jpeg", "image/png"))
        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, false)
      }
      val request = Intent.createChooser(gallery, null).apply {
        putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(Intent(MediaStore.ACTION_IMAGE_CAPTURE)))
      }
      pending = promise
      try {
        appContext.throwingActivity.startActivityForResult(request, PICK)
      } catch (_: Exception) {
        pending = null
        promise.resolve("photoError")
      }
    }

    OnActivityResult { _, (code, result, data) ->
      if (code != PICK) return@OnActivityResult
      val promise = pending ?: return@OnActivityResult
      pending = null
      if (result != Activity.RESULT_OK || data == null) {
        promise.resolve(null)
        return@OnActivityResult
      }
      worker.execute {
        try {
          val bytes = ByteArrayOutputStream()
          val bitmap = data.extras?.get("data") as? Bitmap
          if (bitmap != null) {
            bitmap.compress(Bitmap.CompressFormat.JPEG, 95, bytes)
          } else {
            val uri = requireNotNull(data.data)
            require(uri.scheme == "content")
            val resolver = requireNotNull(appContext.reactContext).contentResolver
            requireNotNull(resolver.openInputStream(uri)).use { stream ->
              val buffer = ByteArray(16384)
              while (bytes.size() <= LIMIT) {
                val n = stream.read(buffer)
                if (n < 0) break
                bytes.write(buffer, 0, n)
              }
            }
          }
          promise.resolve(if (bytes.size() > LIMIT) "large" else Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP))
        } catch (_: Exception) {
          promise.resolve("photoError")
        }
      }
    }
    OnDestroy { worker.shutdown() }
  }
}
