package com.eldablos.crimson.core

import com.eldablos.crimson.assistant.Quick
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate

class ReceiptsTest {
    private val today = LocalDate.of(2027, 1, 5)
    private val rate = { cur: String, _: LocalDate -> when (cur) { "GBP" -> Money.Rate(1.0, true); "EUR" -> Money.Rate(.87, true); else -> Money.Rate(0.0, false) } }
    private fun tidy(s: String) = Receipts.tidy(Receipts.parse(s)!!.first(), today, rate)

    private val maxima = """Here you go: ```json
{"receipts":[{"shop":"Maxima","date":"2027-01-04","time":"17:42","currency":"EUR","kind":"groceries","category":"Food & drink","total":10.00,"items":[
{"original":"Kiaul. sprandinė","name":"Pork neck","price":3.79,"count":1,"grams":542,"food":true,"where":"fridge","days":3,"per100":[230,17,0,18],"same":null},
{"original":"Kiaušiniai M10","name":"Eggs","price":"2,21","count":1,"pieces":10,"food":true,"same":"egg"},
{"original":"Šiukšlių maišai","name":"Bin bags","price":3.90,"count":1,"food":false},
{"original":"Užstatas","name":"Bottle deposit","price":0.10,"count":1,"food":false}]}]}
```"""

    @Test fun eurosBecomePoundsAndFoodIsKeptApart() {
        val r = tidy(maxima)!!
        assertEquals(8.70, r.getDouble("gbp"), .001)
        assertEquals(5.22, r.getDouble("foodGbp"), .001)
        assertEquals("€10.00 at £0.870 to €1", r.getString("was"))
        assertEquals("", r.getString("warn"))
        val i = r.getJSONArray("items")
        assertEquals("Pork neck", i.getJSONObject(0).getString("name"))
        assertEquals("Kiaul. sprandinė", i.getJSONObject(0).getString("original"))
        assertEquals("a decimal comma", 1.92, i.getJSONObject(1).getDouble("gbp"), .001)
        assertTrue("looked for, and none", i.getJSONObject(0).has("same") && i.getJSONObject(0).isNull("same"))
        assertFalse(i.getJSONObject(2).getBoolean("food"))
        val e = Receipts.event("j1", r)
        assertFalse(e.getBoolean("gbpShop"))
        assertEquals(5.22, e.getDouble("spent"), .001)
    }

    @Test fun poundsStayAsTheyAre() {
        val r = tidy("""{"receipts":[{"shop":"Tesco","date":"2027-01-05","currency":"£","total":4.5,"items":[{"original":"Eggs","name":"Eggs","price":4.5}]}]}""")!!
        assertEquals(4.5, r.getDouble("gbp"), 0.0)
        assertEquals("", r.getString("was"))
        assertFalse("same words aren't shown twice", r.getJSONArray("items").getJSONObject(0).has("original"))
    }

    @Test fun saysWhenTheSumsDontMeet() {
        assertTrue(tidy("""{"receipts":[{"currency":"GBP","total":20,"items":[{"name":"Milk","price":2}]}]}""")!!.getString("warn").contains("misread"))
        val none = tidy("""{"receipts":[{"currency":"GBP","total":null,"items":[{"name":"Milk","price":2},{"name":"Bread","price":1.5}]}]}""")!!
        assertEquals(3.5, none.getDouble("gbp"), .001)
        assertTrue(none.getString("warn").contains("added the lines up"))
    }

    @Test fun datesThatCantBeRightAreToday() {
        for (d in listOf("2029-01-04", "2019-01-04", "rubbish")) assertEquals(today.toString(), tidy("""{"receipts":[{"date":"$d","total":3,"items":[]}]}""")!!.getString("date"))
    }

    @Test fun notAReceipt() {
        assertNull(Receipts.parse("Sorry, I can't see one."))
        assertEquals(0, Receipts.parse("""{"receipts":[]}""")!!.size)
        assertNull("money nobody knows the worth of", tidy("""{"receipts":[{"currency":"XYZ","total":3,"items":[]}]}"""))
        assertNull(tidy("""{"receipts":[{"items":[]}]}"""))
    }

    @Test fun restaurantsArentStocked() {
        val r = tidy("""{"receipts":[{"shop":"Pizza place","kind":"restaurant","currency":"EUR","total":20,"items":[{"name":"Pizza","price":20,"food":true}]}]}""")!!
        assertTrue(r.getBoolean("out"))
        assertEquals(17.4, r.getDouble("foodGbp"), .001)
        assertFalse(r.getJSONArray("items").getJSONObject(0).getBoolean("food"))
    }

    @Test fun sameReceiptSameKey() {
        val a = tidy(maxima)!!
        val b = tidy(maxima.replace("\"Maxima\"", "\"MAXIMA LT\"").replace("Eggs", "Egg"))!!
        assertEquals(Receipts.key(a), Receipts.key(b))
        assertFalse(Receipts.key(a) == Receipts.key(tidy(maxima.replace("17:42", "18:10"))!!))
    }

    @Test fun rates() {
        assertEquals(.8712, Money.frankfurter("""{"amount":1.0,"base":"EUR","date":"2027-01-04","rates":{"GBP":0.8712}}""")!!, 0.0)
        val xml = "<Cube time='2027-01-04'><Cube currency='USD' rate='1.2'/><Cube currency='GBP' rate='0.87'/></Cube>"
        assertEquals(.87, Money.ecb(xml, "EUR")!!, 0.0)
        assertEquals(.725, Money.ecb(xml, "USD")!!, .0001)
        assertNull(Money.ecb(xml, "ZZZ"))
    }

    @Test fun whatCountsAsSendingAReceipt() {
        for (s in listOf("Here's my receipt: add it.", "receipt", "Štai čekis", "mano kvitas is Maximos", "add these receipts")) assertTrue(s, Quick.isReceipt(s))
        for (s in listOf("Is this receipt right?", "I ate everything on this receipt", "make a pdf of this receipt", "here's my rota")) assertFalse(s, Quick.isReceipt(s))
    }

    /** Without this Android hides Kitchen from Crimson, and nothing reaches it. */
    @Test fun manifestAsksToSeeKitchen() {
        val m = listOf("src/main/AndroidManifest.xml", "dashboard/src/main/AndroidManifest.xml").map { java.io.File(it) }.first { it.exists() }.readText()
        assertTrue(m.substringAfter("<queries>").substringBefore("</queries>").contains("\"com.eldablos.crimsonkitchen\""))
    }

    @Test fun platesAreRead() {
        val s = Plates.parse("""```json
{"food":true,"dish":"Chicken doner kebab in flatbread","meal":null,"sure":"medium","unsure":"how much garlic sauce is inside.","items":[{"name":"Flatbread","grams":120,"kcal":330,"protein":11,"carbs":64,"fat":3},{"name":""},{"name":"Doner meat","grams":180,"kcal":430,"protein":40,"carbs":6,"fat":27}]}```""").seen!!
        assertEquals("Chicken doner kebab in flatbread", s.dish)
        assertEquals(2, s.items.length())
        assertNull(s.meal)
        assertEquals("how much garlic sauce is inside", s.unsure)
        assertTrue(Plates.parse("""{"food":false}""").error!!.contains("can't see any food"))
        assertTrue(Plates.parse("Sorry!").error!!.contains("brighter"))
        assertTrue(Plates.prompt(1, "only ate half").contains("only ate half"))
    }

    @Test fun whatCountsAsMyMeal() {
        for (s in listOf("This is my food: work out the calories and log it.", "I'm eating this", "my lunch", "having a kebab", "I ate half of it", "suvalgiau pusę", "mano vakarienė")) assertTrue(s, Quick.isMeal(s))
        for (s in listOf("What did I eat yesterday", "is this ok to eat?", "had this yesterday", "a recipe for this", "my rota", "Have a look at what I've attached.", "should I have this")) assertFalse(s, Quick.isMeal(s))
        assertEquals("change_food", Quick.parse("I only had half of that", java.time.LocalDateTime.of(2027, 1, 5, 12, 0))?.tool)
    }

    @Test fun promptAsksForKitchensOwnNames() {
        assertTrue(Receipts.prompt(1, JSONObject().put("egg", "Eggs")).contains("egg=Eggs"))
        assertFalse(Receipts.prompt(2, null).contains("Codes"))
    }

    @Test fun portionsAreCountedByTheAppNotTheAi() {
        for (t in listOf("I had this twice. Its beef cutlets with mash and cabbage and carrots mix", "x2", "2 plates of this", "suvalgiau du kartus")) assertEquals(t, 2.0, Plates.times(t)!!, 0.0)
        assertEquals(3.0, Plates.times("had it three times")!!, 0.0)
        for (t in listOf("", "two of them", "around 35 of them with sour cream", "2 eggs and toast", "This is my food", "I have this twice a week", "twice cooked pork", "two sausages")) assertNull(t, Plates.times(t))
        val ai = """{"food":true,"dish":"Beef cutlets","portions":2,"items":[{"name":"Beef cutlets","grams":190,"pieces":2,"kcal":341,"protein":25},{"name":"Mash","grams":180,"kcal":177}]}"""
        val s = Plates.parse(ai, "I had this twice").seen!!
        assertEquals(2.0, s.portions, 0.0)
        val m = Plates.multiply(s.items, s.portions)
        assertEquals(682, m.getJSONObject(0).getInt("kcal")); assertEquals(4, m.getJSONObject(0).getInt("pieces")); assertEquals(354, m.getJSONObject(1).getInt("kcal"))
        assertEquals(341, s.items.getJSONObject(0).getInt("kcal"))
        assertEquals(0.5, Plates.parse(ai.replace("\"portions\":2", "\"portions\":0.5"), "half of it").seen!!.portions, 0.0)
        assertEquals(1.0, Plates.parse(ai.replace("\"portions\":2,", ""), "").seen!!.portions, 0.0)
        assertTrue(Plates.prompt(1, "I had this twice").contains("numbers for ONE"))
    }

    @Test fun questionsAboutTheLastMealGoToTheDiary() {
        val now = java.time.LocalDateTime.of(2027, 1, 5, 15, 46)
        for (t in listOf("Dis you count this twice?", "Did you count this twice?", "have you logged it twice", "Update kitchen app", "is kitchen up to date?")) assertEquals(t, "last_meal", com.eldablos.crimson.assistant.Quick.parse(t, now)?.tool)
        assertEquals(2, com.eldablos.crimson.assistant.Quick.parse("I had it twice", now)!!.args.getInt("portions"))
        assertEquals(1, com.eldablos.crimson.assistant.Quick.parse("I had the same again", now)!!.args.getInt("more"))
        for (t in listOf("add it again", "did you set my alarms twice", "open kitchen", "I had two eggs")) org.junit.Assert.assertNotEquals(t, "last_meal", com.eldablos.crimson.assistant.Quick.parse(t, now)?.tool)
    }

    @Test fun foodPhotosAreKnownHoweverItsSaid() {
        val q = com.eldablos.crimson.assistant.Quick
        for (t in listOf("Im making this for dinner, will eat around 35 of them with Grietine 30%", "This and i will eat around 35 of them with Grietine 30%", "gonna have this", "ordered this for lunch")) assertTrue(t, q.isMeal(t))
        for (t in listOf("what is this?", "should I eat this?", "here's my rota", "my new shift")) assertFalse(t, q.isMeal(t))
        for (t in listOf("Try again", "try again please", "retry", "again!")) assertTrue(t, q.isAgain(t))
        for (t in listOf("remind me again tomorrow", "same again")) assertFalse(t, q.isAgain(t))
    }

    @Test fun noClaimingWhatWasntDone() {
        val c = com.eldablos.crimson.assistant.Agent
        for (t in listOf("I\u2019ve added a second entry for the same meal. Your total today is now 2,552 kcal", "Yes \u2013 I logged the beef-cutlet meal twice", "Your alarm is set for 7.")) assertTrue(t, c.claims(t))
        for (t in listOf("You're working Friday 9 to 6.", "Great. Let me know if you need anything else.", "I can add it if you like.", "I haven't logged that yet.", "You logged 640 kcal at lunch.")) assertFalse(t, c.claims(t))
    }
}
