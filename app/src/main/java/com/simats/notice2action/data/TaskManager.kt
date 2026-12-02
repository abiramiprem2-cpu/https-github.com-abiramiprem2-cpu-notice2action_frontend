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

    val tasks = mutableStateListOf<ActionTask>()
    private var initializedForUserId: Int = -1

    private fun resolveUserId(context: Context): Int {
        return UserSession.currentUser?.id ?: SessionManager.getSavedUser(context)?.id ?: 0
    }

    private fun prefsKeyForUser(userId: Int): String = "$KEY_TASKS_PREFIX$userId"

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
            try {
                val array = JSONArray(jsonStr)
                for (i in 0 until array.length()) {
                    val obj = array.getJSONObject(i)
                    val parsed = parseTaskFromJson(obj)
                    if (parsed.id != "task_init_1" && parsed.id != "task_init_2") {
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

        if (existingIndex != -1) {
            tasks[existingIndex] = enrichedTask
        } else {
            tasks.add(0, enrichedTask)
        }

        saveToPrefs(context)

        // Automatically create reminder
        ReminderManager.addFromActionTask(enrichedTask, documentTitle, context = context)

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
        val task = tasks.find { it.id == taskId }
        if (task != null) {
            tasks.remove(task)
            saveToPrefs(context)
            ReminderManager.removeReminder(task.id, context)

            CoroutineScope(Dispatchers.IO).launch {
                try {
                    val body = JSONObject().apply { put("task_id", taskId) }
                    ApiClient.postJson("tasks/delete_task.php", body)
                } catch (_: Exception) {}
            }
        }
    }

    fun getPendingTasks(): List<ActionTask> = tasks.filter { !it.isCompleted }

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
            prefs.edit().putString(prefsKeyForUser(userId), array.toString()).apply()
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
            dateNum = obj.optString("dateNum", "20"),
            dateMonth = obj.optString("dateMonth", "NOV"),
            daysLeft = obj.optString("daysLeft", "Due Soon"),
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
                        var addedAny = false
                        for (parsed in fetched) {
                            if (tasks.none { it.id == parsed.id }) {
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
