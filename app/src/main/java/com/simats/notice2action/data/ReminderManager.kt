package com.simats.notice2action.data

import android.content.Context
import androidx.compose.runtime.mutableStateListOf
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

data class ReminderItemModel(
    val id: String = UUID.randomUUID().toString(),
    val taskId: String = UUID.randomUUID().toString(),
    val userId: String = UserSession.currentUser?.id?.toString() ?: "0",
    val title: String,
    val scheduledTime: String,
    val deadline: String,
    var initialEnabled: Boolean = true,
    var status: String = "active",
    val isPast: Boolean = false,
    val sourceDocument: String = "Notice Document",
    val timingPreset: String = "1 day before (9:00 AM)"
)

object ReminderManager {
    private const val PREF_NAME = "notice2action_reminders_pref"
    private const val KEY_REMINDERS_PREFIX = "saved_reminders_json_"

    val reminders = mutableStateListOf<ReminderItemModel>()
    private var initializedForUserId: Int = -1

    private fun resolveUserId(context: Context): Int {
        return UserSession.currentUser?.id ?: SessionManager.getSavedUser(context)?.id ?: 0
    }

    private fun prefsKeyForUser(userId: Int): String = "$KEY_REMINDERS_PREFIX$userId"

    fun init(context: Context, forceReload: Boolean = false) {
        val userId = resolveUserId(context)
        if (userId <= 0) {
            reminders.clear()
            initializedForUserId = -1
            return
        }
        if (!forceReload && initializedForUserId == userId) return
        initializedForUserId = userId

        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val jsonStr = prefs.getString(prefsKeyForUser(userId), null)

        reminders.clear()

        if (!jsonStr.isNullOrBlank()) {
            try {
                val array = JSONArray(jsonStr)
                for (i in 0 until array.length()) {
                    val obj = array.getJSONObject(i)
                    val remId = obj.optString("id", UUID.randomUUID().toString())
                    if (remId == "rem_init_1" || remId == "rem_init_2") continue
                    reminders.add(
                        ReminderItemModel(
                            id = remId,
                            taskId = obj.optString("taskId", UUID.randomUUID().toString()),
                            userId = obj.optString("userId", userId.toString()),
                            title = obj.optString("title", ""),
                            scheduledTime = obj.optString("scheduledTime", ""),
                            deadline = obj.optString("deadline", ""),
                            initialEnabled = obj.optBoolean("initialEnabled", true),
                            status = obj.optString("status", "active"),
                            isPast = obj.optBoolean("isPast", false),
                            sourceDocument = obj.optString("sourceDocument", "Notice Document"),
                            timingPreset = obj.optString("timingPreset", "1 day before (9:00 AM)")
                        )
                    )
                }
            } catch (_: Exception) {}
        }
        // Do NOT seed starter reminders; reminders remain empty until user inserts a document or creates one
    }

    fun clearSessionData() {
        reminders.clear()
        initializedForUserId = -1
    }

    fun addFromActionTask(
        task: ActionTask,
        documentTitle: String,
        preset: String = "1 day before (9:00 AM)",
        context: Context? = null
    ): ReminderItemModel {
        val existingIndex = reminders.indexOfFirst { it.title.equals(task.title, ignoreCase = true) }
        if (existingIndex != -1) {
            val existingItem = reminders[existingIndex]
            val updatedItem = existingItem.copy(initialEnabled = true, status = "active")
            reminders[existingIndex] = updatedItem
            if (context != null) {
                NotificationHelper.scheduleTaskReminder(context, updatedItem)
                saveToPrefs(context)
            }
            return updatedItem
        }

        val calculatedScheduled = if (task.dateTime.contains("•")) {
            val parts = task.dateTime.split("•")
            "${parts.first().trim()} • 9:00 AM"
        } else {
            "${task.dateTime} • 9:00 AM"
        }

        val uid = if (context != null) resolveUserId(context).toString() else (UserSession.currentUser?.id?.toString() ?: "0")
        val newReminder = ReminderItemModel(
            id = UUID.randomUUID().toString(),
            taskId = task.id,
            userId = uid,
            title = task.title,
            scheduledTime = calculatedScheduled,
            deadline = task.dateTime,
            initialEnabled = true,
            status = "active",
            isPast = false,
            sourceDocument = documentTitle,
            timingPreset = preset
        )
        reminders.add(0, newReminder)
        if (context != null) {
            NotificationHelper.scheduleTaskReminder(context, newReminder)
            saveToPrefs(context)
        }
        return newReminder
    }

    fun isReminderActive(taskTitle: String): Boolean {
        return reminders.any { it.title.equals(taskTitle, ignoreCase = true) && it.initialEnabled && it.status == "active" }
    }

    fun isReminderActiveById(reminderId: String): Boolean {
        return reminders.any { it.id == reminderId && it.initialEnabled && it.status == "active" }
    }

    fun addCustomReminder(
        title: String,
        deadline: String,
        scheduled: String,
        source: String = "Custom Reminder",
        preset: String = "1 day before (9:00 AM)",
        context: Context? = null
    ) {
        val uid = if (context != null) resolveUserId(context).toString() else (UserSession.currentUser?.id?.toString() ?: "0")
        val newReminder = ReminderItemModel(
            id = UUID.randomUUID().toString(),
            taskId = UUID.randomUUID().toString(),
            userId = uid,
            title = title,
            scheduledTime = scheduled,
            deadline = deadline,
            initialEnabled = true,
            status = "active",
            isPast = false,
            sourceDocument = source,
            timingPreset = preset
        )
        reminders.add(0, newReminder)
        if (context != null) {
            NotificationHelper.scheduleTaskReminder(context, newReminder)
            saveToPrefs(context)
        }
    }

    fun editReminder(
        id: String,
        newTitle: String,
        newDeadline: String,
        newScheduled: String,
        preset: String = "1 day before (9:00 AM)",
        context: Context? = null
    ) {
        val index = reminders.indexOfFirst { it.id == id }
        if (index != -1) {
            val oldItem = reminders[index]
            if (context != null) {
                NotificationHelper.cancelTaskReminder(context, oldItem.id, oldItem.title)
            }
            val updated = oldItem.copy(
                title = newTitle,
                deadline = newDeadline,
                scheduledTime = newScheduled,
                timingPreset = preset,
                status = "active",
                initialEnabled = true
            )
            reminders[index] = updated
            if (context != null) {
                NotificationHelper.scheduleTaskReminder(context, updated)
                saveToPrefs(context)
            }
        }
    }

    fun completeTaskReminders(taskTitle: String, context: Context? = null) {
        var changed = false
        reminders.forEachIndexed { index, item ->
            if (item.title.equals(taskTitle, ignoreCase = true) || item.id == taskTitle) {
                val updated = item.copy(status = "completed", initialEnabled = false)
                reminders[index] = updated
                changed = true
                if (context != null) {
                    NotificationHelper.cancelTaskReminder(context, item.id, item.title)
                }
            }
        }
        if (changed && context != null) {
            saveToPrefs(context)
        }
    }

    fun toggleReminder(id: String, context: Context? = null) {
        val index = reminders.indexOfFirst { it.id == id }
        if (index != -1) {
            val current = reminders[index]
            val newStatus = !current.initialEnabled
            val newStatusStr = if (newStatus) "active" else "cancelled"
            reminders[index] = current.copy(initialEnabled = newStatus, status = newStatusStr)
            if (context != null) {
                if (newStatus) {
                    NotificationHelper.scheduleTaskReminder(context, reminders[index])
                } else {
                    NotificationHelper.cancelTaskReminder(context, current.id, current.title)
                }
                saveToPrefs(context)
            }
        }
    }

    fun removeReminder(id: String, context: Context? = null) {
        val reminder = reminders.find { it.id == id || it.taskId == id }
        if (reminder != null) {
            if (context != null) {
                NotificationHelper.cancelTaskReminder(context, reminder.id, reminder.title)
            }
            reminder.status = "deleted"
            reminders.remove(reminder)
            if (context != null) {
                saveToPrefs(context)
            }
        }
    }

    fun reschedulePendingReminders(context: Context) {
        init(context)
        reminders.filter { it.status == "active" && it.initialEnabled && !it.isPast }.forEach { item ->
            NotificationHelper.scheduleTaskReminder(context, item)
        }
    }

    fun getUpcomingReminders(): List<ReminderItemModel> = reminders.filter { !it.isPast && it.status == "active" }

    fun getPastReminders(): List<ReminderItemModel> = reminders.filter { it.isPast && it.status == "active" }

    fun getActiveCount(): Int = reminders.count { !it.isPast && it.initialEnabled && it.status == "active" }

    fun getScheduledCount(): Int = reminders.count { !it.isPast && it.status == "active" }

    private fun saveToPrefs(context: Context) {
        val userId = resolveUserId(context)
        if (userId <= 0) return
        try {
            val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            val array = JSONArray()
            reminders.forEach { r ->
                val obj = JSONObject().apply {
                    put("id", r.id)
                    put("taskId", r.taskId)
                    put("userId", r.userId)
                    put("title", r.title)
                    put("scheduledTime", r.scheduledTime)
                    put("deadline", r.deadline)
                    put("initialEnabled", r.initialEnabled)
                    put("status", r.status)
                    put("isPast", r.isPast)
                    put("sourceDocument", r.sourceDocument)
                    put("timingPreset", r.timingPreset)
                }
                array.put(obj)
            }
            prefs.edit().putString(prefsKeyForUser(userId), array.toString()).apply()

            // Sync with backend
            if (array.length() > 0) {
                CoroutineScope(Dispatchers.IO).launch {
                    try {
                        val body = JSONObject().apply {
                            put("user_id", userId)
                            put("reminders", array)
                        }
                        ApiClient.postJson("reminders/sync_reminders.php", body)
                    } catch (_: Exception) {}
                }
            }
        } catch (_: Exception) {}
    }
}
