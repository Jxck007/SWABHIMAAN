package app.aadhaar

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.MediaStore
import android.util.Base64
import androidx.core.content.FileProvider
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.util.concurrent.Executors

private const val PICK = 45182
private const val LIMIT = 5 * 1024 * 1024
private const val SOURCE_LIMIT = 40 * 1024 * 1024
private const val CARD_EDGE = 2048
private const val AVATAR_EDGE = 256

private class Request(val promise: Promise, val avatar: Boolean, val photo: File?)

class AadhaarPhotoModule : Module() {
  private var pending: Request? = null
  private val worker = Executors.newSingleThreadExecutor()

  private fun folder(context: Context) = File(context.cacheDir, "aadhaar-photo")

  override fun definition() = ModuleDefinition {
    Name("AadhaarPhoto")

    // A photo left behind if the app was closed while the camera was open.
    OnCreate { appContext.reactContext?.let { folder(it).deleteRecursively() } }

    AsyncFunction("choose") { camera: Boolean, avatar: Boolean, promise: Promise ->
      if (pending != null) {
        promise.resolve("photoError")
        return@AsyncFunction
      }
      var photo: File? = null
      try {
        val activity = appContext.throwingActivity
        val intent = if (camera) {
          // The camera app needs a private file for a full size photo. It is deleted as soon as it is read.
          val file = File(folder(activity).apply { mkdirs() }, "camera.jpg")
          photo = file
          val uri: Uri = FileProvider.getUriForFile(activity, activity.packageName + ".aadhaar.photo", file)
          Intent(MediaStore.ACTION_IMAGE_CAPTURE)
            .putExtra(MediaStore.EXTRA_OUTPUT, uri)
            .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        } else {
          Intent(Intent.ACTION_GET_CONTENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "image/*"
            if (!avatar) putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/jpeg", "image/png"))
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, false)
          }
        }
        pending = Request(promise, avatar, photo)
        activity.startActivityForResult(intent, PICK)
      } catch (_: Exception) {
        pending = null
        photo?.delete()
        promise.resolve("photoError")
      }
    }

    OnActivityResult { _, (code, result, data) ->
      if (code != PICK) return@OnActivityResult
      val request = pending ?: return@OnActivityResult
      pending = null
      worker.execute {
        try {
          val uri = data?.data
          if (result != Activity.RESULT_OK || (request.photo == null && uri == null)) {
            request.promise.resolve(null)
            return@execute
          }
          // Our own camera photo and profile pictures are resized, so only a chosen Aadhaar file has the 5 MB limit.
          val resized = request.avatar || request.photo != null
          val limit = if (resized) SOURCE_LIMIT else LIMIT
          val source = if (request.photo != null) {
            request.photo.inputStream().use { read(it, limit) }
          } else {
            require(uri?.scheme == "content")
            val resolver = requireNotNull(appContext.reactContext).contentResolver
            requireNotNull(resolver.openInputStream(requireNotNull(uri))).use { read(it, limit) }
          }
          if (source == null) {
            request.promise.resolve("large")
            return@execute
          }
          val bytes = when {
            request.avatar -> renderPhoto(source, AVATAR_EDGE, true, 84)
            resized -> renderPhoto(source, CARD_EDGE, false, 90)
            else -> source
          }
          request.promise.resolve(Base64.encodeToString(bytes, Base64.NO_WRAP))
        } catch (_: Exception) {
          request.promise.resolve("photoError")
        } catch (_: OutOfMemoryError) {
          request.promise.resolve("photoError")
        } finally {
          request.photo?.delete()
        }
      }
    }
    OnDestroy { worker.shutdown() }
  }

  /** The whole stream, or null when it is larger than `limit`. */
  private fun read(stream: InputStream, limit: Int): ByteArray? {
    val bytes = ByteArrayOutputStream()
    val buffer = ByteArray(16384)
    while (true) {
      val count = stream.read(buffer)
      if (count < 0) return bytes.toByteArray()
      if (bytes.size() + count > limit) return null
      bytes.write(buffer, 0, count)
    }
  }
}
