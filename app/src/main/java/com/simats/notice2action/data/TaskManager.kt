package com.simats.notice2action.data

import android.content.Context
import androidx.compose.runtime.mutableStateListOf
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

object TaskManager {
    private const val PREF_NAME = "notice2action_tasks_pref"
    private const val KEY_TASKS_PREFIX = "saved_tasks_json_"
    private const val KEY_DELETED_TASKS_PREFIX = "deleted_tasks_json_"

    val tasks = mutableStateListOf<ActionTask>()
    private var initializedForUserId: Int = -1

    private fun resolveUserId(context: Context): Int {
        return UserSession.currentUser?.id ?: SessionManager.getSavedUser(context)?.id ?: 0
    }

    private fun prefsKeyForUser(userId: Int): String = "$KEY_TASKS_PREFIX$userId"
    private fun deletedKeyForUser(userId: Int): String = "$KEY_DELETED_TASKS_PREFIX$userId"

    private fun getDeletedTaskIds(context: Context, userId: Int = resolveUserId(context)): Set<String> {
        if (userId <= 0) return emptySet()
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(deletedKeyForUser(userId), null) ?: return emptySet()
        return try {
            val arr = JSONArray(raw)
            buildSet {
                for (i in 0 until arr.length()) {
                    val id = arr.optString(i).trim()
                    if (id.isNotEmpty()) add(id)
                }
            }
        } catch (_: Exception) {
            emptySet()
        }
    }

    private fun markTaskDeleted(context: Context, taskId: String) {
        val userId = resolveUserId(context)
        if (userId <= 0 || taskId.isBlank()) return
        val updated = (getDeletedTaskIds(context, userId) + taskId.trim()).distinct()
        val arr = JSONArray().apply { updated.forEach { put(it) } }
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(deletedKeyForUser(userId), arr.toString())
            .commit()
    }

    private fun unmarkTaskDeleted(context: Context, taskId: String) {
        val userId = resolveUserId(context)
        if (userId <= 0 || taskId.isBlank()) return
        val existing = getDeletedTaskIds(context, userId)
        if (taskId.trim() !in existing) return
        val remaining = existing.filterNot { it == taskId.trim() }
        val arr = JSONArray().apply { remaining.forEach { put(it) } }
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(deletedKeyForUser(userId), arr.toString())
            .commit()
    }

    fun init(context: Context, forceReload: Boolean = false) {
        val userId = resolveUserId(context)
        if (userId <= 0) {
            tasks.clear()
            initializedForUserId = -1
            return
        }
        if (!forceReload && initializedForUserId == userId) return
        initializedForUserId = userId

        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val jsonStr = prefs.getString(prefsKeyForUser(userId), null)

        tasks.clear()

        if (!jsonStr.isNullOrBlank()) {
            val deletedTaskIds = getDeletedTaskIds(context, userId)
            try {
                val array = JSONArray(jsonStr)
                for (i in 0 until array.length()) {
                    val obj = array.getJSONObject(i)
                    val parsed = parseTaskFromJson(obj)
                    if (parsed.id != "task_init_1" &&
                        parsed.id != "task_init_2" &&
                        parsed.id !in deletedTaskIds &&
                        !DocumentManager.isDocumentDeleted(context, parsed.documentTitle)
                    ) {
                        tasks.add(parsed)
                    }
                }
            } catch (_: Exception) {}
        }

        // Do NOT seed starter tasks; tasks stay empty until a document or custom task is added
        syncWithBackend(context)
    }

    fun clearSessionData() {
        tasks.clear()
        initializedForUserId = -1
    }

    fun addTask(context: Context, task: ActionTask, documentTitle: String = "Notice Document") {
        val userId = resolveUserId(context)
        if (userId > 0) {
            initializedForUserId = userId
        }
        val existingIndex = tasks.indexOfFirst { it.id == task.id || it.title.equals(task.title, ignoreCase = true) }
        val enrichedTask = if (task.documentTitle.isBlank()) task.copy(documentTitle = documentTitle) else task
        unmarkTaskDeleted(context, enrichedTask.id)

        if (existingIndex != -1) {
            tasks[existingIndex] = enrichedTask
        } else {
            tasks.add(0, enrichedTask)
        }

        saveToPrefs(context)

        // Automatically create reminder ONLY when the task has an actual deadline in the file
        if (enrichedTask.dateTime.isNotBlank() &&
            !enrichedTask.dateTime.equals("Refer notice instructions", ignoreCase = true) &&
            !enrichedTask.dateTime.equals("Upcoming", ignoreCase = true)
        ) {
            ReminderManager.addFromActionTask(enrichedTask, documentTitle, context = context)
        }

        // Asynchronously save to backend
        if (userId > 0) {
            CoroutineScope(Dispatchers.IO).launch {
                try {
                    val body = JSONObject().apply {
                        put("id", enrichedTask.id)
                        put("user_id", userId)
                        put("title", enrichedTask.title)
                        put("description", enrichedTask.description)
                        put("dateTime", enrichedTask.dateTime)
                        put("priority", enrichedTask.priorityText)
                        put("status", if (enrichedTask.isCompleted) "completed" else "pending")
                        put("category", enrichedTask.category)
                        val checklistArr = JSONArray()
                        enrichedTask.checklistItems.forEach { checklistArr.put(it) }
                        put("checklist", checklistArr)
                    }
                    ApiClient.postJson("tasks/save_task.php", body)
                } catch (_: Exception) {}
            }
        }
    }

    fun toggleTaskCompletion(context: Context, taskId: String) {
        val index = tasks.indexOfFirst { it.id == taskId }
        if (index != -1) {
            val oldTask = tasks[index]
            val newCompleted = !oldTask.isCompleted
            val updated = oldTask.copy(
                isCompleted = newCompleted,
                statusText = if (newCompleted) "Completed" else "Pending"
            )
            tasks[index] = updated
            saveToPrefs(context)

            if (newCompleted) {
                ReminderManager.completeTaskReminders(updated.title, context)
                StreakAndAchievementManager.recordTaskCompleted(context)
            } else {
                StreakAndAchievementManager.recordTaskUncompleted(context)
            }

            // Sync with backend
            CoroutineScope(Dispatchers.IO).launch {
                try {
                    val body = JSONObject().apply {
                        put("task_id", taskId)
                        put("status", if (newCompleted) "completed" else "pending")
                    }
                    ApiClient.postJson("tasks/update_task_status.php", body)
                } catch (_: Exception) {}
            }
        }
    }

    fun deleteTask(context: Context, taskId: String) {
        val matching = tasks.filter { it.id == taskId }
        if (matching.isNotEmpty()) {
            tasks.removeAll { it.id == taskId }
            markTaskDeleted(context, taskId)
            saveToPrefs(context)
            ReminderManager.removeReminder(taskId, context)

            CoroutineScope(Dispatchers.IO).launch {
                try {
                    val body = JSONObject().apply { put("task_id", taskId) }
                    ApiClient.postJson("tasks/delete_task.php", body)
                } catch (_: Exception) {}
            }
        }
    }

    fun deleteTasksForDocument(context: Context, documentTitle: String) {
        val matching = tasks.filter { it.documentTitle.equals(documentTitle, ignoreCase = true) }
        if (matching.isNotEmpty()) {
            val removedIds = matching.map { it.id }
            tasks.removeAll { it.documentTitle.equals(documentTitle, ignoreCase = true) }
            removedIds.forEach { taskId ->
                markTaskDeleted(context, taskId)
                ReminderManager.removeReminder(taskId, context)
            }
            saveToPrefs(context)

            CoroutineScope(Dispatchers.IO).launch {
                removedIds.forEach { taskId ->
                    try {
                        val body = JSONObject().apply { put("task_id", taskId) }
                        ApiClient.postJson("tasks/delete_task.php", body)
                    } catch (_: Exception) {}
                }
            }
        }
        ReminderManager.removeRemindersForDocument(documentTitle, context)
    }

    fun getPendingTasks(): List<ActionTask> = tasks.filter { !it.isCompleted }

    fun getChecklistStates(context: Context, taskId: String, size: Int): List<Boolean> {
        if (size <= 0) return emptyList()
        val userId = resolveUserId(context)
        if (userId <= 0) return List(size) { false }
        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString("checklist_states_${userId}_$taskId", null)
        if (raw.isNullOrBlank()) return List(size) { false }
        return try {
            val arr = JSONArray(raw)
            List(size) { idx -> idx < arr.length() && arr.optBoolean(idx, false) }
        } catch (_: Exception) {
            List(size) { false }
        }
    }

    fun saveChecklistStates(context: Context, taskId: String, states: List<Boolean>) {
        val userId = resolveUserId(context)
        if (userId <= 0) return
        val arr = JSONArray().apply { states.forEach { put(it) } }
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString("checklist_states_${userId}_$taskId", arr.toString())
            .commit()
    }

    fun getCompletedTasks(): List<ActionTask> = tasks.filter { it.isCompleted }

    fun getProgressForDocument(docTitle: String): Pair<Int, Int> {
        val docTasks = tasks.filter { it.documentTitle.equals(docTitle, ignoreCase = true) }
        val total = docTasks.size
        val completed = docTasks.count { it.isCompleted }
        return Pair(completed, total)
    }

    private fun saveToPrefs(context: Context) {
        val userId = resolveUserId(context)
        if (userId <= 0) return
        try {
            val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            val array = JSONArray()
            tasks.forEach { t ->
                val obj = JSONObject().apply {
                    put("id", t.id)
                    put("title", t.title)
                    put("description", t.description)
                    put("dateTime", t.dateTime)
                    put("dateNum", t.dateNum)
                    put("dateMonth", t.dateMonth)
                    put("daysLeft", t.daysLeft)
                    put("priorityText", t.priorityText)
                    put("statusText", t.statusText)
                    put("quote", t.quote)
                    put("category", t.category)
                    put("isConfirmed", t.isConfirmed)
                    put("isCompleted", t.isCompleted)
                    put("reminderTime", t.reminderTime)
                    put("documentTitle", t.documentTitle)
                    val clArr = JSONArray()
                    t.checklistItems.forEach { clArr.put(it) }
                    put("checklistItems", clArr)
                }
                array.put(obj)
            }
            prefs.edit().putString(prefsKeyForUser(userId), array.toString()).commit()
        } catch (_: Exception) {}
    }

    private fun parseTaskFromJson(obj: JSONObject): ActionTask {
        val clList = mutableListOf<String>()
        val clArr = obj.optJSONArray("checklistItems") ?: obj.optJSONArray("checklist")
        if (clArr != null) {
            for (k in 0 until clArr.length()) {
                clList.add(clArr.getString(k))
            }
        }

        val statusRaw = obj.optString("status", "")
        val isComp = obj.optBoolean("isCompleted", statusRaw.equals("completed", ignoreCase = true))
        return ActionTask(
            id = obj.optString("id", UUID.randomUUID().toString()),
            title = obj.optString("title", ""),
            description = obj.optString("description", ""),
            dateTime = obj.optString("dateTime", ""),
            dateNum = obj.optString("dateNum", ""),
            dateMonth = obj.optString("dateMonth", ""),
            daysLeft = obj.optString("daysLeft", ""),
            priorityText = obj.optString("priorityText", obj.optString("priority", "High")),
            statusText = obj.optString("statusText", if (isComp) "Completed" else "Pending"),
            quote = obj.optString("quote", ""),
            category = obj.optString("category", "Academic"),
            isConfirmed = obj.optBoolean("isConfirmed", true),
            isCompleted = isComp,
            reminderTime = obj.optString("reminderTime", "9:00 AM"),
            checklistItems = clList,
            documentTitle = obj.optString("documentTitle", "Notice Document")
        )
    }

    fun syncWithBackend(context: Context) {
        val userId = resolveUserId(context)
        if (userId <= 0) return
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val (_, json) = ApiClient.get("tasks/fetch_tasks.php?user_id=$userId")
                if (json.optBoolean("success", false)) {
                    val arr = json.optJSONArray("tasks")
                    val fetched = mutableListOf<ActionTask>()
                    if (arr != null && arr.length() > 0) {
                        for (i in 0 until arr.length()) {
                            fetched.add(parseTaskFromJson(arr.getJSONObject(i)))
                        }
                    }
                    withContext(Dispatchers.Main) {
                        if (resolveUserId(context) != userId) return@withContext
                        val deletedTaskIds = getDeletedTaskIds(context, userId)
                        var addedAny = false
                        for (parsed in fetched) {
                            if (parsed.id !in deletedTaskIds &&
                                !DocumentManager.isDocumentDeleted(context, parsed.documentTitle) &&
                                tasks.none { it.id == parsed.id }
                            ) {
                                tasks.add(parsed)
                                addedAny = true
                            }
                        }
                        if (addedAny) {
                            saveToPrefs(context)
                        }
                    }
                }
            } catch (_: Exception) {}
        }
    }
}
