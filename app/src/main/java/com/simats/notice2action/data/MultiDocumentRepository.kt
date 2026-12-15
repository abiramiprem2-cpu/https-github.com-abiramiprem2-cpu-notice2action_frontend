package com.simats.notice2action.data

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.DataOutputStream
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

data class ClassificationResult(
    val docType: String,
    val confidence: Double,
    val needsConfirmation: Boolean,
    val isSensitive: Boolean,
    val candidates: List<Pair<String, Double>>
)

data class EvidenceItem(
    val lineNumber: Int,
    val quote: String
)

data class MultiDocAnalysis(
    val documentTitle: String,
    val docType: String,
    val confidence: Double,
    val needsConfirmation: Boolean,
    val isSensitive: Boolean,
    val primaryDeadline: String,
    val summary: String,
    val structuredInsights: JSONObject,
    val actions: List<ActionTask>,
    val evidenceSnippets: List<EvidenceItem>,
    val ocrWarning: String
)

data class AskDocResponse(
    val answer: String,
    val evidence: List<EvidenceItem>,
    val confidence: String,
    val isMissingOrUncertain: Boolean
)

data class AnalyticsData(
    val totalDocuments: Int,
    val sensitiveDocuments: Int,
    val totalTasks: Int,
    val completedTasks: Int,
    val completionRate: Double,
    val categoryCounts: List<Pair<String, Int>>
)

object MultiDocumentRepository {

    val SUPPORTED_TYPES = listOf("Medical", "Bank", "Insurance", "Education", "Legal", "Notices")

    private fun getFileName(context: Context, uri: Uri): String {
        var name = "document_${System.currentTimeMillis()}"
        context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
            val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (idx >= 0 && cursor.moveToFirst()) {
                name = cursor.getString(idx) ?: name
            }
        }
        return name
    }

    suspend fun uploadFileAndExtractOcr(
        context: Context,
        uri: Uri,
        userId: Int
    ): JSONObject = withContext(Dispatchers.IO) {
        val localOcr = try {
            DocumentAnalysisSession.extractTextFromUriOrBitmap(context, null, uri)
        } catch (_: Exception) {
            ""
        }

        val fileName = getFileName(context, uri)
        val mimeType = context.contentResolver.getType(uri) ?: "application/octet-stream"
        val fileBytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: ByteArray(0)

        if (userId <= 0 || fileBytes.isEmpty()) {
            return@withContext JSONObject().apply {
                put("success", localOcr.isNotBlank())
                put("document_id", 0)
                put("document_title", fileName)
                put("extracted_text", localOcr)
                put("ocr_engine", "on-device-mlkit")
            }
        }

        val boundary = "----Notice2ActionBoundary${System.currentTimeMillis()}"
        val candidates = mutableListOf(ApiConfig.BASE_URL).apply {
            ApiConfig.FALLBACK_URLS.forEach { if (!contains(it)) add(it) }
        }

        for (baseUrl in candidates) {
            var conn: HttpURLConnection? = null
            try {
                val url = URL("$baseUrl/documents/upload_document.php")
                conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    doOutput = true
                    doInput = true
                    connectTimeout = 4000
                    readTimeout = 15000
                    setRequestProperty("Content-Type", "multipart/form-data; boundary=$boundary")
                    setRequestProperty("Accept", "application/json")
                    setRequestProperty("X-Tunnel-Skip-AntiPhishing-Page", "true")
                }

                DataOutputStream(conn.outputStream).use { out ->
                    fun writeField(name: String, value: String) {
                        out.writeBytes("--$boundary\r\n")
                        out.writeBytes("Content-Disposition: form-data; name=\"$name\"\r\n\r\n")
                        out.write(value.toByteArray(Charsets.UTF_8))
                        out.writeBytes("\r\n")
                    }

                    writeField("user_id", userId.toString())
                    writeField("document_title", fileName.substringBeforeLast('.'))
                    writeField("raw_ocr_text", localOcr)

                    out.writeBytes("--$boundary\r\n")
                    out.writeBytes("Content-Disposition: form-data; name=\"file\"; filename=\"$fileName\"\r\n")
                    out.writeBytes("Content-Type: $mimeType\r\n\r\n")
                    out.write(fileBytes)
                    out.writeBytes("\r\n--$boundary--\r\n")
                    out.flush()
                }

                val code = conn.responseCode
                val stream = if (code in 200..299) conn.inputStream else (conn.errorStream ?: conn.inputStream)
                val body = stream?.let { BufferedReader(InputStreamReader(it, "UTF-8")).use { r -> r.readText() } } ?: ""
                val json = JSONObject(body.trim())
                if (json.optString("extracted_text", "").isBlank() && localOcr.isNotBlank()) {
                    json.put("extracted_text", localOcr)
                }
                ApiConfig.BASE_URL = baseUrl
                return@withContext json
            } catch (_: Exception) {
            } finally {
                conn?.disconnect()
            }
        }

        JSONObject().apply {
            put("success", localOcr.isNotBlank())
            put("document_id", 0)
            put("document_title", fileName.substringBeforeLast('.'))
            put("extracted_text", localOcr)
            put("ocr_engine", "on-device-mlkit-offline")
        }
    }

    suspend fun classifyDocument(title: String, text: String): ClassificationResult {
        val body = JSONObject().apply {
            put("document_title", title)
            put("document_text", text.take(25000))
        }
        val (_, json) = ApiClient.postJson("ai/classify_document.php", body)
        if (!json.optBoolean("success", false)) {
            return ClassificationResult("Notices", 0.5, true, false, listOf("Notices" to 0.5))
        }
        val candidates = mutableListOf<Pair<String, Double>>()
        val arr = json.optJSONArray("candidates") ?: JSONArray()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            candidates.add(obj.optString("doc_type", "Notices") to obj.optDouble("confidence", 0.0))
        }
        return ClassificationResult(
            docType = json.optString("doc_type", "Notices"),
            confidence = json.optDouble("confidence", 0.5),
            needsConfirmation = json.optBoolean("needs_confirmation", false),
            isSensitive = json.optBoolean("is_sensitive", false),
            candidates = candidates
        )
    }

    suspend fun analyzeDocument(
        userId: Int,
        documentId: Int,
        title: String,
        text: String,
        docType: String
    ): MultiDocAnalysis? {
        val body = JSONObject().apply {
            put("user_id", userId)
            put("document_id", documentId)
            put("document_title", title)
            put("document_text", text.take(25000))
            if (docType.isNotBlank()) put("doc_type", docType)
        }
        val (_, json) = ApiClient.postJson("ai/analyze_document.php", body)
        if (!json.optBoolean("success", false)) return null

        val actions = mutableListOf<ActionTask>()
        val actArr = json.optJSONArray("actions") ?: JSONArray()
        for (i in 0 until actArr.length()) {
            val obj = actArr.optJSONObject(i) ?: continue
            actions.add(
                ActionTask(
                    title = obj.optString("title", "Action Item"),
                    description = obj.optString("description", ""),
                    dateTime = obj.optString("date_time", ""),
                    priorityText = obj.optString("priority", "Medium"),
                    category = obj.optString("category", json.optString("doc_type", "Notices")),
                    quote = obj.optString("quote", ""),
                    documentTitle = json.optString("document_title", title)
                )
            )
        }

        val evidence = mutableListOf<EvidenceItem>()
        val evArr = json.optJSONArray("evidence_snippets") ?: JSONArray()
        for (i in 0 until evArr.length()) {
            val obj = evArr.optJSONObject(i) ?: continue
            evidence.add(EvidenceItem(obj.optInt("line_number", i + 1), obj.optString("quote", "")))
        }

        val ocrQuality = json.optJSONObject("ocr_quality")
        val ocrWarning = if (ocrQuality?.optBoolean("is_low_quality", false) == true) {
            ocrQuality.optString("warning", "")
        } else ""

        return MultiDocAnalysis(
            documentTitle = json.optString("document_title", title),
            docType = json.optString("doc_type", docType.ifBlank { "Notices" }),
            confidence = json.optDouble("confidence", 0.5),
            needsConfirmation = json.optBoolean("needs_confirmation", false),
            isSensitive = json.optBoolean("is_sensitive", false),
            primaryDeadline = json.optString("primary_deadline", ""),
            summary = json.optString("summary", ""),
            structuredInsights = json.optJSONObject("structured_insights") ?: JSONObject(),
            actions = actions,
            evidenceSnippets = evidence,
            ocrWarning = ocrWarning
        )
    }

    suspend fun askDocument(title: String, text: String, question: String): AskDocResponse {
        val body = JSONObject().apply {
            put("document_title", title)
            put("document_text", text.take(25000))
            put("question", question)
        }
        val (_, json) = ApiClient.postJson("ai/ask_document.php", body)
        if (!json.optBoolean("success", false)) {
            return AskDocResponse(
                answer = json.optString("message", "Unable to reach document Q&A service."),
                evidence = emptyList(),
                confidence = "low",
                isMissingOrUncertain = true
            )
        }
        val evidence = mutableListOf<EvidenceItem>()
        val arr = json.optJSONArray("evidence") ?: JSONArray()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            evidence.add(EvidenceItem(obj.optInt("line_number", 0), obj.optString("quote", "")))
        }
        return AskDocResponse(
            answer = json.optString("answer", ""),
            evidence = evidence,
            confidence = json.optString("confidence", "medium"),
            isMissingOrUncertain = json.optBoolean("is_missing_or_uncertain", false)
        )
    }

    suspend fun compareDocuments(
        titleA: String,
        textA: String,
        titleB: String,
        textB: String
    ): JSONObject {
        val body = JSONObject().apply {
            put("doc_a", JSONObject().apply {
                put("title", titleA)
                put("text", textA.take(15000))
            })
            put("doc_b", JSONObject().apply {
                put("title", titleB)
                put("text", textB.take(15000))
            })
        }
        val (_, json) = ApiClient.postJson("documents/compare_documents.php", body)
        return json
    }

    suspend fun fetchAnalytics(userId: Int): AnalyticsData? {
        if (userId <= 0) return null
        val (_, json) = ApiClient.get("documents/analytics.php?user_id=$userId")
        if (!json.optBoolean("success", false)) return null
        val cats = mutableListOf<Pair<String, Int>>()
        val arr = json.optJSONArray("documents_by_category") ?: JSONArray()
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            cats.add(obj.optString("category", "General") to obj.optInt("count", 0))
        }
        return AnalyticsData(
            totalDocuments = json.optInt("total_documents", 0),
            sensitiveDocuments = json.optInt("sensitive_or_locked_documents", 0),
            totalTasks = json.optInt("total_tasks", 0),
            completedTasks = json.optInt("completed_tasks", 0),
            completionRate = json.optDouble("completion_rate", 0.0),
            categoryCounts = cats
        )
    }
}
