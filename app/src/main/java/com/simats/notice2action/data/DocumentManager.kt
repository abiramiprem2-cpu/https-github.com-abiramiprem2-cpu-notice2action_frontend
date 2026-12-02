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

object DocumentManager {
    private const val PREF_NAME = "notice2action_docs_pref"
    private const val KEY_DOCS_PREFIX = "saved_documents_json_"

    val documents = mutableStateListOf<NoticeAnalysisResult>()
    private var initializedForUserId: Int = -1

    private fun resolveUserId(context: Context): Int {
        return UserSession.currentUser?.id ?: SessionManager.getSavedUser(context)?.id ?: 0
    }

    private fun prefsKeyForUser(userId: Int): String = "$KEY_DOCS_PREFIX$userId"

    fun init(context: Context, forceReload: Boolean = false) {
        val userId = resolveUserId(context)
        if (userId <= 0) {
            documents.clear()
            initializedForUserId = -1
            return
        }
        if (!forceReload && initializedForUserId == userId) return
        initializedForUserId = userId

        val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val jsonStr = prefs.getString(prefsKeyForUser(userId), null)

        documents.clear()

        if (!jsonStr.isNullOrBlank()) {
            try {
                val array = JSONArray(jsonStr)
                for (i in 0 until array.length()) {
                    val obj = array.getJSONObject(i)
                    val parsed = parseDocFromJson(obj)
                    // Exclude legacy auto-seeded starter notice if previously persisted
                    if (!(parsed.documentTitle == "Innovation Week 2026" && parsed.referenceNumber == "REF-2026-IW04")) {
                        documents.add(parsed)
                    }
                }
            } catch (_: Exception) {}
        }

        // Do NOT seed any sample/starter documents; Recent Documents stays empty until user inserts one
        syncWithBackend(context)
    }

    fun clearSessionData() {
        documents.clear()
        initializedForUserId = -1
    }

    fun addDocument(context: Context, result: NoticeAnalysisResult) {
        val userId = resolveUserId(context)
        if (userId > 0) {
            initializedForUserId = userId
        }
        val existingIndex = documents.indexOfFirst { it.documentTitle.equals(result.documentTitle, ignoreCase = true) }
        if (existingIndex != -1) {
            documents[existingIndex] = result
        } else {
            documents.add(0, result)
        }

        saveToPrefs(context)

        // Asynchronously save to backend database
        if (userId > 0) {
            CoroutineScope(Dispatchers.IO).launch {
                try {
                    val body = JSONObject().apply {
                        put("user_id", userId)
                        put("document_title", result.documentTitle)
                        put("category", result.category)
                        put("simple_explanation", result.simpleExplanation)
                        put("key_summary", result.keySummary)
                        put("primary_deadline", result.primaryDeadline)
                        put("days_remaining", result.daysRemaining)
                        put("issuing_authority", result.issuingAuthority)
                        put("raw_ocr_text", result.rawOcrText)
                        put("expiry_date", result.expiryDate)
                        val actionsArr = JSONArray()
                        result.actions.forEach { a ->
                            actionsArr.put(JSONObject().apply {
                                put("id", a.id)
                                put("title", a.title)
                                put("description", a.description)
                                put("dateTime", a.dateTime)
                                put("priorityText", a.priorityText)
                            })
                        }
                        put("actions", actionsArr)
                        put("is_locked", DocumentAnalysisSession.isDocumentLocked)
                    }
                    ApiClient.postJson("documents/save_document.php", body)
                } catch (_: Exception) {}
            }
        }
    }

    fun deleteDocument(context: Context, title: String) {
        val doc = documents.find { it.documentTitle.equals(title, ignoreCase = true) }
        if (doc != null) {
            documents.remove(doc)
            saveToPrefs(context)
            val userId = resolveUserId(context)
            if (userId > 0) {
                CoroutineScope(Dispatchers.IO).launch {
                    try {
                        val body = JSONObject().apply {
                            put("user_id", userId)
                            put("document_title", title)
                        }
                        ApiClient.postJson("documents/delete_document.php", body)
                    } catch (_: Exception) {}
                }
            }
        }
    }

    private fun saveToPrefs(context: Context) {
        val userId = resolveUserId(context)
        if (userId <= 0) return
        try {
            val prefs = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            val array = JSONArray()
            documents.forEach { doc ->
                val obj = JSONObject().apply {
                    put("documentTitle", doc.documentTitle)
                    put("category", doc.category)
                    put("categoryColorHex", doc.categoryColorHex)
                    put("simpleExplanation", doc.simpleExplanation)
                    put("key_summary", doc.keySummary)
                    put("primaryDeadline", doc.primaryDeadline)
                    put("daysRemaining", doc.daysRemaining)
                    put("issuingAuthority", doc.issuingAuthority)
                    put("referenceNumber", doc.referenceNumber)
                    put("rawOcrText", doc.rawOcrText)
                    put("tamilExplanation", doc.tamilExplanation)
                    put("expiryDate", doc.expiryDate)

                    val actionsArr = JSONArray()
                    doc.actions.forEach { act ->
                        actionsArr.put(JSONObject().apply {
                            put("id", act.id)
                            put("title", act.title)
                            put("description", act.description)
                            put("dateTime", act.dateTime)
                            put("dateNum", act.dateNum)
                            put("dateMonth", act.dateMonth)
                            put("daysLeft", act.daysLeft)
                            put("priorityText", act.priorityText)
                            put("statusText", act.statusText)
                            put("quote", act.quote)
                            put("category", act.category)
                            put("isConfirmed", act.isConfirmed)
                            put("isCompleted", act.isCompleted)
                        })
                    }
                    put("actions", actionsArr)
                }
                array.put(obj)
            }
            prefs.edit().putString(prefsKeyForUser(userId), array.toString()).apply()
        } catch (_: Exception) {}
    }

    private fun parseDocFromJson(obj: JSONObject): NoticeAnalysisResult {
        val actionsList = mutableListOf<ActionTask>()
        val actionsArr = obj.optJSONArray("actions")
        if (actionsArr != null) {
            for (j in 0 until actionsArr.length()) {
                val a = actionsArr.getJSONObject(j)
                actionsList.add(
                    ActionTask(
                        id = a.optString("id", UUID.randomUUID().toString()),
                        title = a.optString("title", ""),
                        description = a.optString("description", ""),
                        dateTime = a.optString("dateTime", ""),
                        dateNum = a.optString("dateNum", "20"),
                        dateMonth = a.optString("dateMonth", "NOV"),
                        daysLeft = a.optString("daysLeft", "Due Soon"),
                        priorityText = a.optString("priorityText", "Medium"),
                        statusText = a.optString("statusText", "Verified"),
                        quote = a.optString("quote", ""),
                        category = a.optString("category", "Academic"),
                        isConfirmed = a.optBoolean("isConfirmed", true),
                        isCompleted = a.optBoolean("isCompleted", false)
                    )
                )
            }
        }

        return NoticeAnalysisResult(
            documentTitle = obj.optString("documentTitle", "Notice Document"),
            category = obj.optString("category", "Academic"),
            categoryColorHex = obj.optLong("categoryColorHex", 0xFF2563EB),
            simpleExplanation = obj.optString("simpleExplanation", ""),
            keySummary = obj.optString("key_summary", ""),
            primaryDeadline = obj.optString("primaryDeadline", "Upcoming"),
            daysRemaining = obj.optString("daysRemaining", "Due Soon"),
            issuingAuthority = obj.optString("issuingAuthority", "Institution Authority"),
            referenceNumber = obj.optString("referenceNumber", "REF-2026"),
            rawOcrText = obj.optString("rawOcrText", ""),
            actions = actionsList,
            tamilExplanation = obj.optString("tamilExplanation", ""),
            expiryDate = obj.optString("expiryDate", "")
        )
    }

    fun syncWithBackend(context: Context) {
        val userId = resolveUserId(context)
        if (userId <= 0) return
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val (_, json) = ApiClient.get("documents/fetch_documents.php?user_id=$userId")
                if (json.optBoolean("success", false)) {
                    val docsArr = json.optJSONArray("documents")
                    val fetched = mutableListOf<NoticeAnalysisResult>()
                    if (docsArr != null && docsArr.length() > 0) {
                        for (i in 0 until docsArr.length()) {
                            val d = docsArr.getJSONObject(i)
                            val title = d.optString("document_title", "")
                            if (title.isBlank()) continue
                            val actions = mutableListOf<ActionTask>()
                            val actJson = d.optJSONArray("actions")
                            if (actJson != null) {
                                for (k in 0 until actJson.length()) {
                                    val item = actJson.getJSONObject(k)
                                    actions.add(
                                        ActionTask(
                                            id = item.optString("id", UUID.randomUUID().toString()),
                                            title = item.optString("title", "Action Item"),
                                            description = item.optString("description", ""),
                                            dateTime = item.optString("dateTime", "Upcoming"),
                                            priorityText = item.optString("priorityText", "High")
                                        )
                                    )
                                }
                            }
                            fetched.add(
                                NoticeAnalysisResult(
                                    documentTitle = title,
                                    category = d.optString("category", "Academic"),
                                    simpleExplanation = d.optString("simple_explanation", ""),
                                    keySummary = d.optString("key_summary", ""),
                                    primaryDeadline = d.optString("primary_deadline", "Upcoming"),
                                    daysRemaining = d.optString("days_remaining", "Due Soon"),
                                    issuingAuthority = d.optString("issuing_authority", "Institution Authority"),
                                    referenceNumber = "REF-2026",
                                    rawOcrText = d.optString("raw_ocr_text", ""),
                                    actions = actions
                                )
                            )
                        }
                    }
                    withContext(Dispatchers.Main) {
                        if (resolveUserId(context) != userId) return@withContext
                        var addedAny = false
                        for (res in fetched) {
                            if (documents.none { it.documentTitle.equals(res.documentTitle, ignoreCase = true) }) {
                                documents.add(res)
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
