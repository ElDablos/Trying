package com.eldablos.crimsonkitchen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class WebTest {
    @Test fun onlyTheRecipeSite() {
        assertTrue(Web.mayFetch("https://www.themealdb.com/api/json/v1/1/filter.php?i=chicken_breast"))
        assertTrue(Web.mayFetch("https://www.themealdb.com/api/json/v1/1/lookup.php?i=52772"))
        for (u in listOf("http://www.themealdb.com/api/json/v1/1/lookup.php?i=1", "https://www.themealdb.com.evil.example/api/json/v1/1/lookup.php?i=1", "https://evil.example/", "https://www.themealdb.com/api/json/v1/1/../../x.php?i=1", "file:///data"))
            assertFalse(u, Web.mayFetch(u))
        assertTrue(Web.mayShow("https://www.themealdb.com/images/media/meals/abc.jpg"))
        assertFalse(Web.mayShow("https://www.themealdb.com/images/../x"))
        assertFalse(Web.mayOpen("javascript:alert(1)"))
        assertTrue(Web.mayOpen("https://www.flickr.com/photos/someone/123"))
    }

    @Test fun onlyItsOwnFiles() {
        assertEquals("index.html", Web.file(Web.HOME))
        assertEquals("img/katsu.jpg", Web.file(Web.HOME + "img/katsu.jpg"))
        assertEquals("photos/m52772.jpg", Web.file(Web.HOME + "photos/m52772.jpg?1798467091"))
        assertNull(Web.file(Web.HOME + "photos/../kitchen.json"))
        assertNull(Web.file(Web.HOME + "photos/%2e%2e/kitchen.json"))
        assertNull(Web.file("https://evil.example/index.html"))
        assertEquals("text/javascript", Web.type("app.js"))
    }
}
