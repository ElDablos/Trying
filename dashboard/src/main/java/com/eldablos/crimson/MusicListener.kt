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
    }

    private fun watch(controllers: List<MediaController>) {
        watched.forEach { it.unregisterCallback(callback) }
        watched.clear()
        controllers.forEach {
            it.registerCallback(callback)
            watched += it
        }
    }

    private fun refresh() = NowPlaying.update(this, NowPlaying.activeController(this))
}
