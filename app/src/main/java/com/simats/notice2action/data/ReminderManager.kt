package com.simats.notice2action.data

import android.content.Context
import androidx.compose.runtime.mutableStateListOf
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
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
    private const val KEY_DELETED_REMINDERS_PREFIX = "deleted_reminders_json_"

    private val NON_DOCUMENT_SOURCES = setOf(
        "",
        "custom reminder",
        "custom schedule",
        "voice assistant",
        "system test"
    )

    val reminders = mutableStateListOf<ReminderItemModel>()
    private var initializedForUserId: Int = -1

    private fun resolveUserId(context: Context): Int {
        return UserSession.currentUser?.id ?: SessionManager.getSavedUser(context)?.id ?: 0
    }

    private fun prefsKeyForUser(userId: Int): String = "$KEY_REMINDERS_PREFIX$userId"
    private fun deletedKeyForUser(userId: Int): String = "$KEY_DELETED_REMINDERS_PREFIX$userId"

    private fun reminderMatchKey(title: String, sourceDocument: String): String {
        return "${sourceDocument.trim().lowercase()}::${title.trim().lowercase()}"
    }

    private fun getDeletedKeys(context: Context, userId: Int = resolveUserId(context)): Set<String> {
        if (userId <= 0) return emptySet()
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(deletedKeyForUser(userId), null) ?: return emptySet()
        return try {
            val arr = JSONArray(raw)
            buildSet {
                for (i in 0 until arr.length()) {
                    val v = arr.optString(i).trim()
                    if (v.isNotEmpty()) add(v)
                }
            }
        } catch (_: Exception) {
            emptySet()
        }
    }

    private fun markReminderDeleted(context: Context, item: ReminderItemModel) {
        val userId = resolveUserId(context)
        if (userId <= 0) return
        val additions = buildList {
            if (item.id.isNotBlank()) add("id:${item.id.trim()}")
            if (item.taskId.isNotBlank()) add("task:${item.taskId.trim()}")
            if (item.title.isNotBlank()) add("key:${reminderMatchKey(item.title, item.sourceDocument)}")
        }
        if (additions.isEmpty()) return
        val updated = (getDeletedKeys(context, userId) + additions).distinct()
        val arr = JSONArray().apply { updated.forEach { put(it) } }
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(deletedKeyForUser(userId), arr.toString())
            .commit()
    }

    private fun unmarkReminderDeleted(
        context: Context,
        title: String,
        sourceDocument: String,
        taskId: String = ""
    ) {
        val userId = resolveUserId(context)
        if (userId <= 0) return
        val toRemove = buildSet {
            if (taskId.isNotBlank()) add("task:${taskId.trim()}")
            if (title.isNotBlank()) add("key:${reminderMatchKey(title, sourceDocument)}")
        }
        val existing = getDeletedKeys(context, userId)
        if (existing.none { it in toRemove }) return
        val remaining = existing.filterNot { it in toRemove }
        val arr = JSONArray().apply { remaining.forEach { put(it) } }
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(deletedKeyForUser(userId), arr.toString())
            .commit()
    }

    private fun isReminderDeleted(
        context: Context,
        id: String,
        taskId: String,
        title: String,
        sourceDocument: String
    ): Boolean {
        if (DocumentManager.isDocumentDeleted(context, sourceDocument)) return true
        val deleted = getDeletedKeys(context)
        return ("id:${id.trim()}" in deleted) ||
            (taskId.isNotBlank() && "task:${taskId.trim()}" in deleted) ||
            (title.isNotBlank() && "key:${reminderMatchKey(title, sourceDocument)}" in deleted)
    }

    private fun defaultFollowUpScheduledTime(): String {
        val cal = Calendar.getInstance().apply {
            add(Calendar.DAY_OF_YEAR, 1)
            set(Calendar.HOUR_OF_DAY, 9)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        return SimpleDateFormat("dd MMM yyyy • h:mm a", Locale.US).format(cal.time)
    }

    fun init(context: Context, forceReload: Boolean = false) {
        NotificationHelper.loadPreferences(context)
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
                    val taskId = obj.optString("taskId", UUID.randomUUID().toString())
                    val title = obj.optString("title", "")
                    val status = obj.optString("status", "active")
                    val sourceDoc = obj.optString("sourceDocument", "Notice Document")
                    if (remId == "rem_init_1" || remId == "rem_init_2") continue
                    if (status.equals("deleted", ignoreCase = true)) continue
                    if (isReminderDeleted(context, remId, taskId, title, sourceDoc)) continue
                    reminders.add(
                        ReminderItemModel(
                            id = remId,
                            taskId = taskId,
                            userId = obj.optString("userId", userId.toString()),
                            title = title,
                            scheduledTime = obj.optString("scheduledTime", ""),
                            deadline = obj.optString("deadline", ""),
                            initialEnabled = obj.optBoolean("initialEnabled", true),
                            status = status,
                            isPast = obj.optBoolean("isPast", false),
                            sourceDocument = sourceDoc,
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
        preset: String = NotificationHelper.defaultPreset,
        context: Context? = null
    ): ReminderItemModel {
        if (context != null) {
            unmarkReminderDeleted(context, task.title, documentTitle, task.id)
        }
        val hasExplicitDeadline = task.dateTime.isNotBlank() &&
            !task.dateTime.equals("Refer notice instructions", ignoreCase = true) &&
            !task.dateTime.equals("Upcoming", ignoreCase = true) &&
            !task.dateTime.equals("No deadline in file", ignoreCase = true)

        val effectiveDeadline = if (hasExplicitDeadline) task.dateTime.trim() else "No deadline in file"
        val effectivePreset = if (hasExplicitDeadline) preset else "Follow-up alert"
        val calculatedScheduled = if (hasExplicitDeadline) {
            NotificationHelper.formatScheduledLabel(effectiveDeadline, preset)
        } else {
            defaultFollowUpScheduledTime()
        }

        val existingIndex = reminders.indexOfFirst {
            it.taskId == task.id ||
                (it.title.equals(task.title, ignoreCase = true) && it.sourceDocument.equals(documentTitle, ignoreCase = true))
        }
        if (existingIndex != -1) {
            val existingItem = reminders[existingIndex]
            val updatedItem = existingItem.copy(
                scheduledTime = calculatedScheduled,
                deadline = effectiveDeadline,
                timingPreset = effectivePreset,
                sourceDocument = documentTitle,
                initialEnabled = true,
                status = "active"
            )
            reminders[existingIndex] = updatedItem
            if (context != null) {
                NotificationHelper.scheduleTaskReminder(context, updatedItem)
                saveToPrefs(context)
            }
            return updatedItem
        }

        val uid = if (context != null) resolveUserId(context).toString() else (UserSession.currentUser?.id?.toString() ?: "0")
        val newReminder = ReminderItemModel(
            id = UUID.randomUUID().toString(),
            taskId = task.id,
            userId = uid,
            title = task.title,
            scheduledTime = calculatedScheduled,
            deadline = effectiveDeadline,
            initialEnabled = true,
            status = "active",
            isPast = false,
            sourceDocument = documentTitle,
            timingPreset = effectivePreset
        )
        reminders.add(0, newReminder)
        if (context != null) {
            NotificationHelper.scheduleTaskReminder(context, newReminder)
            saveToPrefs(context)
        }
        return newReminder
    }

    fun ensureDocumentReminder(context: Context, result: NoticeAnalysisResult) {
        val docTitle = result.documentTitle.trim()
        if (docTitle.isEmpty()) return
        val hasDocReminder = reminders.any {
            it.sourceDocument.trim().equals(docTitle, ignoreCase = true) && it.status != "deleted"
        }
        if (hasDocReminder) return

        val candidateAction = result.actions.firstOrNull { it.dateTime.isNotBlank() }
            ?: result.actions.firstOrNull()
            ?: ActionTask(
                id = "doc_rem_${UUID.randomUUID()}",
                title = "Review $docTitle",
                description = result.simpleExplanation.ifBlank { "Follow up on uploaded notice." },
                dateTime = result.primaryDeadline,
                priorityText = "Medium",
                category = result.category,
                documentTitle = docTitle
            )
        addFromActionTask(
            task = if (candidateAction.dateTime.isBlank()) candidateAction.copy(dateTime = result.primaryDeadline) else candidateAction,
            documentTitle = docTitle,
            context = context
        )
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
        preset: String = NotificationHelper.defaultPreset,
        context: Context? = null
    ) {
        if (context != null) {
            unmarkReminderDeleted(context, title, source)
        }
        val uid = if (context != null) resolveUserId(context).toString() else (UserSession.currentUser?.id?.toString() ?: "0")
        val resolvedScheduled = if (scheduled.isBlank() || scheduled == deadline) {
            NotificationHelper.formatScheduledLabel(deadline, preset)
        } else {
            scheduled
        }
        val newReminder = ReminderItemModel(
            id = UUID.randomUUID().toString(),
            taskId = UUID.randomUUID().toString(),
            userId = uid,
            title = title,
            scheduledTime = resolvedScheduled,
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
            val resolvedScheduled = if (newScheduled.isBlank() || newScheduled == newDeadline) {
                NotificationHelper.formatScheduledLabel(newDeadline, preset)
            } else {
                newScheduled
            }
            val updated = oldItem.copy(
                title = newTitle,
                deadline = newDeadline,
                scheduledTime = resolvedScheduled,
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
        val matching = reminders.filter { it.id == id || it.taskId == id }
        if (matching.isNotEmpty()) {
            matching.forEach { reminder ->
                if (context != null) {
                    NotificationHelper.cancelTaskReminder(context, reminder.id, reminder.title)
                    markReminderDeleted(context, reminder)
                }
                reminder.status = "deleted"
                reminders.remove(reminder)
            }
            if (context != null) {
                saveToPrefs(context)
            }
        }
    }

    fun removeRemindersForDocument(documentTitle: String, context: Context? = null) {
        val matching = reminders.filter { it.sourceDocument.equals(documentTitle, ignoreCase = true) }
        if (matching.isNotEmpty()) {
            matching.forEach { reminder ->
                if (context != null) {
                    NotificationHelper.cancelTaskReminder(context, reminder.id, reminder.title)
                    markReminderDeleted(context, reminder)
                }
                reminder.status = "deleted"
                reminders.remove(reminder)
            }
            if (context != null) {
                saveToPrefs(context)
            }
        }
    }

    fun pruneOrphanedDocumentReminders(context: Context) {
        val userId = resolveUserId(context)
        if (userId <= 0) return
        val activeDocTitles = DocumentManager.documents
            .map { it.documentTitle.trim().lowercase() }
            .filter { it.isNotEmpty() }
            .toSet()

        val orphaned = reminders.filter { item ->
            val src = item.sourceDocument.trim().lowercase()
            src !in NON_DOCUMENT_SOURCES && src !in activeDocTitles
        }
        if (orphaned.isNotEmpty()) {
            orphaned.forEach { item ->
                NotificationHelper.cancelTaskReminder(context, item.id, item.title)
                markReminderDeleted(context, item)
                item.status = "deleted"
                reminders.remove(item)
            }
            saveToPrefs(context)
        }
    }

    fun reschedulePendingReminders(context: Context) {
        init(context)
        reminders.filter { it.status == "active" && it.initialEnabled && !it.isPast }.forEach { item ->
            NotificationHelper.scheduleTaskReminder(context, item)
        }
    }

    fun getUpcomingReminders(): List<ReminderItemModel> =
        reminders.filter { !it.isPast && it.status != "completed" && it.status != "deleted" }

    fun getPastReminders(): List<ReminderItemModel> =
        reminders.filter { (it.isPast || it.status == "completed") && it.status != "deleted" }

    fun getActiveCount(): Int = reminders.count { !it.isPast && it.initialEnabled && it.status == "active" }

    fun getScheduledCount(): Int =
        reminders.count { !it.isPast && it.status != "completed" && it.status != "deleted" }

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
            prefs.edit().putString(prefsKeyForUser(userId), array.toString()).commit()

            // Sync with backend (including empty state when all reminders are deleted)
            CoroutineScope(Dispatchers.IO).launch {
                try {
                    val body = JSONObject().apply {
                        put("user_id", userId)
                        put("reminders", array)
                    }
                    ApiClient.postJson("reminders/sync_reminders.php", body)
                } catch (_: Exception) {}
            }
        } catch (_: Exception) {}
    }
}
