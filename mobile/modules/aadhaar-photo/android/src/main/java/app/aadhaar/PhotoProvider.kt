package app.aadhaar

import androidx.core.content.FileProvider

/** Its own class, so this authority never clashes with another library's FileProvider. */
class PhotoProvider : FileProvider()
