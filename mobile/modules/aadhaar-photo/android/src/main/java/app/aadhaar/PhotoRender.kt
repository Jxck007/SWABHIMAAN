package app.aadhaar

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import kotlin.math.max
import kotlin.math.min

/** Decodes, turns upright and re-encodes a photo, which also drops its location and other metadata.
 * `square` crops the middle to an `edge` x `edge` picture; otherwise `edge` is the longest side. */
internal fun renderPhoto(source: ByteArray, edge: Int, square: Boolean, quality: Int): ByteArray {
  val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
  BitmapFactory.decodeByteArray(source, 0, source.size, bounds)
  require(bounds.outWidth > 0 && bounds.outHeight > 0)
  val side = if (square) min(bounds.outWidth, bounds.outHeight) else max(bounds.outWidth, bounds.outHeight)
  var sample = 1
  while (side / (sample * 2) >= edge) sample *= 2
  val bitmap = requireNotNull(
    BitmapFactory.decodeByteArray(source, 0, source.size, BitmapFactory.Options().apply { inSampleSize = sample })
  )
  val orientation = try {
    ExifInterface(ByteArrayInputStream(source))
      .getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
  } catch (_: Exception) {
    ExifInterface.ORIENTATION_NORMAL
  }
  val width = if (square) min(bitmap.width, bitmap.height) else bitmap.width
  val height = if (square) width else bitmap.height
  val scale = min(1f, edge.toFloat() / max(width, height))
  val matrix = Matrix().apply {
    postScale(scale, scale)
    when (orientation) {
      ExifInterface.ORIENTATION_ROTATE_90 -> postRotate(90f)
      ExifInterface.ORIENTATION_ROTATE_180 -> postRotate(180f)
      ExifInterface.ORIENTATION_ROTATE_270 -> postRotate(270f)
    }
  }
  val upright = Bitmap.createBitmap(bitmap, (bitmap.width - width) / 2, (bitmap.height - height) / 2, width, height, matrix, true)
  return ByteArrayOutputStream().also { upright.compress(Bitmap.CompressFormat.JPEG, quality, it) }.toByteArray()
}
