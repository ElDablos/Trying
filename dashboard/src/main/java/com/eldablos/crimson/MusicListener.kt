package com.eldablos.crimson

import android.content.BroadcastReceiver
import android.content.ComponentName
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.service.notification.NotificationListenerService
import com.eldablos.crimson.core.Theme

/**
 * Runs while the app has notification access. The access lets it follow the phone's media sessions, so
 * the widget's music row updates as songs change, play or pause.
 */
class MusicListener : NotificationListenerService() {
    private var sessions: MediaSessionManager? = null
    private var installs: BroadcastReceiver? = null
    private var unlocks: BroadcastReceiver? = null
    private var playing = false
    private val watched = mutableListOf<MediaController>()

    private val callback = object : MediaController.Callback() {
        override fun onMetadataChanged(metadata: MediaMetadata?) = refresh()
        override fun onPlaybackStateChanged(state: PlaybackState?) = refresh()
        override fun onSessionDestroyed() = refresh()
    }

    private val sessionsChanged = MediaSessionManager.OnActiveSessionsChangedListener { controllers ->
        watch(controllers.orEmpty())
        refresh()
    }

    override fun onListenerConnected() {
        Theme.load(this)
        // Always running, so it's also what notices a new app the moment it's installed.
        if (installs == null) installs = NewApps.watch(this)
        // Picking the phone up: the earbuds' batteries are brought up to date.
        if (unlocks == null) unlocks = object : BroadcastReceiver() {
            override fun onReceive(context: android.content.Context, intent: android.content.Intent) = Noise.check(context, 2 * 60_000L)
        }.also { registerReceiver(it, android.content.IntentFilter(android.content.Intent.ACTION_USER_PRESENT)) }
        val manager = getSystemService(MediaSessionManager::class.java) ?: return
        sessions = manager
        val component = ComponentName(this, MusicListener::class.java)
        try {
            manager.addOnActiveSessionsChangedListener(sessionsChanged, component)
            watch(manager.getActiveSessions(component).orEmpty())
            refresh()
        } catch (e: SecurityException) {
            // Access was switched off just now.
        }
    }

    override fun onListenerDisconnected() {
        sessions?.removeOnActiveSessionsChangedListener(sessionsChanged)
        watch(emptyList())
        stopInstalls()
    }

    override fun onDestroy() {
        stopInstalls()
        super.onDestroy()
    }

    private fun stopInstalls() {
        installs?.let { runCatching { unregisterReceiver(it) } }
        installs = null
        unlocks?.let { runCatching { unregisterReceiver(it) } }
        unlocks = null
    }

    private fun watch(controllers: List<MediaController>) {
        watched.forEach { it.unregisterCallback(callback) }
        watched.clear()
        controllers.forEach {
            it.registerCallback(callback)
            watched += it
        }
    }

    private fun refresh() {
        val controller = NowPlaying.activeController(this)
        NowPlaying.update(this, controller)
        // Taking an earbud out pauses the music, and putting it back starts it: a good moment to look at them.
        val now = controller?.playbackState?.state == PlaybackState.STATE_PLAYING
        if (now != playing) { playing = now; Noise.check(this, 5_000L) }
    }
}
