package com.eldablos.crimsonkitchen

import java.net.HttpURLConnection
import java.net.URL

/** What the screens may load. They live inside the app; only recipes and their photos come from outside. */
object Web {
    const val HOME = "https://kitchen.crimson.local/"
    private const val MAX = 3_000_000
    private val API = Regex("https://www\\.themealdb\\.com/api/json/v1/1/[a-z]+\\.php\\?[a-z]=[A-Za-z0-9_]+")
    private val PHOTO = Regex("https://www\\.themealdb\\.com/images/[\\w./-]+")
    private val PAGE = Regex("https://(www\\.)?(themealdb\\.com|flickr\\.com|creativecommons\\.org)/\\S*")

    fun mayFetch(url: String) = API.matches(url)
    fun mayShow(url: String) = PHOTO.matches(url) && ".." !in url
    fun mayOpen(url: String) = PAGE.matches(url)

    /** The app's own file behind one of our addresses, or null when it isn't one. */
    fun file(url: String): String? {
        if (!url.startsWith(HOME)) return null
        val p = url.removePrefix(HOME).substringBefore('?').substringBefore('#').ifEmpty { "index.html" }
        return p.takeIf { Regex("[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)*\\.[a-z0-9]+").matches(it) }
    }

    fun type(file: String) = when (file.substringAfterLast('.')) {
        "html" -> "text/html"
        "js" -> "text/javascript"
        "css" -> "text/css"
        "jpg" -> "image/jpeg"
        "ttf" -> "font/ttf"
        else -> "application/octet-stream"
    }

    fun fetch(url: String): String {
        require(mayFetch(url)) { "That address isn't allowed" }
        val c = URL(url).openConnection() as HttpURLConnection
        try {
            c.connectTimeout = 12_000
            c.readTimeout = 15_000
            c.instanceFollowRedirects = false
            if (c.responseCode != 200) error("The recipe site answered ${c.responseCode}")
            val out = java.io.ByteArrayOutputStream()
            c.inputStream.use { s ->
                val b = ByteArray(16_384)
                while (true) {
                    val n = s.read(b)
                    if (n < 0) break
                    out.write(b, 0, n)
                    if (out.size() > MAX) error("Too much came back")
                }
            }
            return out.toString("UTF-8")
        } finally {
            c.disconnect()
        }
    }
}
