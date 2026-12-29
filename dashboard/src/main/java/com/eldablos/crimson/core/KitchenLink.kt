package com.eldablos.crimson.core

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.content.pm.PackageManager
import android.database.Cursor
import android.net.Uri
import android.os.Binder
import android.os.Bundle
import android.os.ParcelFileDescriptor
import com.eldablos.crimson.assistant.Brains
import com.eldablos.crimson.assistant.Gemini
import com.eldablos.crimson.money.MoneyWidget
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

/**
 * What the separate Crimson Kitchen app may ask: your shifts and food money, to log a shop or a takeaway, and
 * to put a question to the AI (the keys never leave this app). Only Kitchen, signed with the same key, gets an answer.
 */
class KitchenLink : ContentProvider() {
    override fun onCreate() = true

    override fun call(method: String, arg: String?, extras: Bundle?): Bundle {
        val c = context ?: return problem("Not ready")
        if (!trusted(c, callingPackage)) throw SecurityException("Only Crimson Kitchen may ask")
        val who = Binder.clearCallingIdentity()
        return try {
            when (method) {
                "status" -> Bundle().apply { putString("json", status(c).toString()) }
                "spend" -> spend(c, extras?.getString("id").orEmpty(), extras?.getDouble("amount") ?: 0.0, extras?.getString("what").orEmpty())
                "receipt" -> receipt(c, extras?.getParcelable("photo", ParcelFileDescriptor::class.java), extras?.getString("shelf"))
                "bill" -> bill(c, extras?.getString("id").orEmpty(), JSONObject(extras?.getString("json") ?: "{}"))
                "ask" -> ask(c, extras?.getString("system").orEmpty(), extras?.getString("text").orEmpty(), extras?.getParcelable("photo", ParcelFileDescriptor::class.java))
                else -> problem("Update Crimson first")
            }
        } catch (e: Exception) {
            problem("Crimson had a problem with that")
        } finally {
            Binder.restoreCallingIdentity(who)
        }
    }

    override fun query(uri: Uri, projection: Array<String>?, selection: String?, args: Array<String>?, sort: String?): Cursor? = null
    override fun getType(uri: Uri): String? = null
    override fun insert(uri: Uri, values: ContentValues?): Uri? = null
    override fun delete(uri: Uri, selection: String?, args: Array<String>?) = 0
    override fun update(uri: Uri, values: ContentValues?, selection: String?, args: Array<String>?) = 0

    companion object {
        private const val KITCHEN = "com.eldablos.crimsonkitchen"
        private const val FOOD = "Food & drink"
        private fun problem(text: String) = Bundle().apply { putString("error", text) }

        /** [pkg] is what Android itself says is asking. A copycat with the same name can't have our signing key. */
        fun trusted(c: Context, pkg: String?) = pkg == KITCHEN && c.packageManager.checkSignatures(KITCHEN, c.packageName) == PackageManager.SIGNATURE_MATCH

        fun status(c: Context, today: LocalDate = LocalDate.now()): JSONObject {
            val out = JSONObject().put("ai", Brains.available(c))
            val coming = Shifts.all(c).filterKeys { !it.isBefore(today.minusDays(1)) && it.isBefore(today.plusDays(35)) }
            if (coming.isNotEmpty()) {
                val s = JSONObject()
                for ((d, x) in coming) s.put(d.toString(), JSONArray().put("%02d:%02d".format(x.start.hour, x.start.minute)).put("%02d:%02d".format(x.end.hour, x.end.minute)))
                out.put("shifts", s).put("until", coming.keys.max().toString())
            }
            val now = runCatching { Budget.outlook(c, today, 3).firstOrNull { it.now } }.getOrNull()
            if (now != null) {
                out.put("food", Spending.between(c, now.payday, today).filter { it.category == FOOD }.sumOf { it.amount })
                now.shares.firstOrNull { it.name == FOOD && it.amount > 0 }?.let { out.put("share", it.amount) }
            }
            return out
        }

        /** Logs it once: the same [id] again changes nothing. */
        @Synchronized
        fun spend(c: Context, id: String, amount: Double, what: String): Bundle {
            if (id.isBlank() || !(amount > 0 && amount < 1000)) return problem("That amount doesn't look right")
            val p = c.getSharedPreferences("kitchen", Context.MODE_PRIVATE)
            val seen = p.getString("spent", "").orEmpty().split('\n').filter { it.isNotBlank() }
            if (id !in seen) {
                Spending.add(c, amount, what.replace(Regex("\\s+"), " ").trim().take(60).ifEmpty { "Groceries" })
                p.edit().putString("spent", (seen + id).takeLast(60).joinToString("\n")).apply()
                runCatching { MoneyWidget.refresh(c) }
            }
            return Bundle().apply { putBoolean("ok", true) }
        }

        private fun receipt(c: Context, photo: ParcelFileDescriptor?, shelf: String?): Bundle {
            val bytes = photo?.let { f -> ParcelFileDescriptor.AutoCloseInputStream(f).use { it.readBytes() } } ?: return problem("There's no photo to read.")
            val r = Receipts.read(c, listOf(bytes), shelf?.let { runCatching { JSONObject(it) }.getOrNull() })
            return r.receipts.firstOrNull()?.let { Bundle().apply { putString("json", it.toString()) } } ?: problem(r.error ?: "I couldn't read that one.")
        }

        /** Logs a receipt's money, unless this receipt is in already (from Jarvis, or an earlier photo). */
        @Synchronized
        fun bill(c: Context, id: String, r: JSONObject): Bundle {
            if (id.isBlank() || !(r.optDouble("gbp") > 0 && r.optDouble("gbp") < 5000)) return problem("That amount doesn't look right")
            val again = Receipts.seen(c, r)
            if (!again) Receipts.log(c, r)
            return Bundle().apply { putString("json", JSONObject().put("again", again).toString()) }
        }

        private fun ask(c: Context, system: String, text: String, photo: ParcelFileDescriptor?): Bundle {
            val parts = JSONArray().put(JSONObject().put("text", text.take(14_000)))
            photo?.let { f -> parts.put(Gemini.inline(ParcelFileDescriptor.AutoCloseInputStream(f).use { it.readBytes() }, "image/jpeg")) }
            val body = JSONObject().put("systemInstruction", JSONObject().put("parts", JSONArray().put(JSONObject().put("text", system.take(2_000)))))
                .put("contents", JSONArray().put(JSONObject().put("role", "user").put("parts", parts)))
            val r = Brains.generate(c, body, text.take(300), false, null, null, null)
            val said = r.json?.let { Gemini.text(it) }?.takeIf { it.isNotBlank() } ?: return problem(r.error ?: "The AI didn't answer. Try again in a minute.")
            return Bundle().apply { putString("text", said) }
        }
    }
}
