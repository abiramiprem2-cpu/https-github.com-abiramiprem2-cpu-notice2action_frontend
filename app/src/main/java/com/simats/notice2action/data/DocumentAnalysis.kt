package com.simats.notice2action.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import java.io.InputStream
import java.util.Locale
import java.util.zip.ZipInputStream
import kotlin.coroutines.resume

data class ActionTask(
    val id: String = java.util.UUID.randomUUID().toString(),
    val title: String,
    val description: String,
    val dateTime: String,
    val dateNum: String = "",
    val dateMonth: String = "",
    val daysLeft: String = "",
    val priorityText: String = "High",
    val statusText: String = "Extracted from notice",
    val quote: String = "",
    val category: String = "Academic",
    var isConfirmed: Boolean = true,
    var isCompleted: Boolean = false,
    var reminderTime: String = "",
    var checklistItems: List<String> = emptyList(),
    var documentTitle: String = "Notice Document"
)

data class NoticeAnalysisResult(
    val documentTitle: String,
    val category: String,
    val categoryColorHex: Long = 0xFF2563EB,
    val simpleExplanation: String,
    val keySummary: String,
    val primaryDeadline: String,
    val daysRemaining: String,
    val issuingAuthority: String,
    val referenceNumber: String,
    val rawOcrText: String,
    val actions: List<ActionTask>,
    val whatIsItAbout: String = simpleExplanation,
    val whatDoINeedToDo: List<String> = actions.map { it.title },
    val byWhenShouldIDoIt: String = primaryDeadline,
    val tamilExplanation: String = "",
    val tamilActions: List<String> = emptyList(),
    val sourceSnippets: List<String> = emptyList(),
    val requiredDocuments: List<String> = emptyList(),
    val expiryDate: String = "",
    val aiEngine: String = "On-Device AI"
)

object DocumentAnalysisSession {
    var isAnalyzing by mutableStateOf(false)
    var analysisProgress by mutableStateOf(0f)
    var analysisStatus by mutableStateOf("Ready")

    var activeResult by mutableStateOf<NoticeAnalysisResult?>(null)
    var selectedTask by mutableStateOf<ActionTask?>(null)
    val confirmedTasks = mutableStateListOf<ActionTask>()

    // Document Lock & Privacy State
    var isDocumentLocked by mutableStateOf(false)
    var isImportantDocument by mutableStateOf(false)
    var documentPin by mutableStateOf("1234")
    var isUnlockedForSession by mutableStateOf(false)
    var askLockPromptAfterUpload by mutableStateOf(false)

    init {
        activeResult = null
    }

    fun reset() {
        isAnalyzing = false
        analysisProgress = 0f
        analysisStatus = "Ready"
        activeResult = null
        confirmedTasks.clear()
    }

    suspend fun analyzeDocument(
        context: Context,
        bitmap: Bitmap?,
        uri: Uri?,
        fallbackTitle: String
    ): NoticeAnalysisResult {
        isAnalyzing = true
        analysisProgress = 0.20f
        analysisStatus = "Reading document using on-device ML Kit OCR..."

        val extractedText = extractTextFromUriOrBitmap(context, bitmap, uri)

        analysisProgress = 0.65f
        analysisStatus = "AI analyzing document meaning & actionable tasks..."

        val localResult = synthesizeAnalysis(extractedText, fallbackTitle)

        analysisProgress = 0.85f
        analysisStatus = "Enhancing explanation with Python AI via PHP..."
        val result = if (extractedText.isNotBlank()) {
            enrichWithPythonBackend(localResult, extractedText)
        } else {
            localResult
        }

        analysisProgress = 1.0f
        analysisStatus = "Analysis complete!"
        activeResult = result
        isAnalyzing = false

        confirmedTasks.clear()
        confirmedTasks.addAll(result.actions)

        DocumentManager.addDocument(context, result)

        result.actions.forEach { action ->
            TaskManager.addTask(context, action, result.documentTitle)
        }
        ReminderManager.ensureDocumentReminder(context, result)

        try {
            StreakAndAchievementManager.recordNoticeScanned(context)
        } catch (_: Exception) {}

        return result
    }

    private suspend fun enrichWithPythonBackend(
        local: NoticeAnalysisResult,
        rawText: String
    ): NoticeAnalysisResult {
        return try {
            val body = org.json.JSONObject().apply {
                put("document_title", local.documentTitle)
                put("document_text", rawText.take(25000))
            }
            val (_, json) = ApiClient.postJson("ai/analyze_notice.php", body)
            if (!json.optBoolean("success", false)) return local

            val pyAbout = json.optString("what_is_it_about", "").trim()
            val pyTamil = json.optString("tamil_explanation", "").trim()
            val pyDeadline = json.optString("primary_deadline", "").trim()

            val pyReqDocs = mutableListOf<String>()
            val reqArr = json.optJSONArray("required_documents")
            if (reqArr != null) {
                for (i in 0 until reqArr.length()) {
                    val item = reqArr.optString(i, "").trim()
                    if (item.isNotBlank()) pyReqDocs.add(item)
                }
            }
            val mergedDocs = (local.requiredDocuments + pyReqDocs).distinct().take(6)

            val pyTamilActions = mutableListOf<String>()
            val taArr = json.optJSONArray("tamil_actions")
            if (taArr != null) {
                for (i in 0 until taArr.length()) {
                    val item = taArr.optString(i, "").trim()
                    if (item.isNotBlank()) pyTamilActions.add(item)
                }
            }

            local.copy(
                simpleExplanation = pyAbout.ifBlank { local.simpleExplanation },
                whatIsItAbout = pyAbout.ifBlank { local.whatIsItAbout },
                tamilExplanation = pyTamil.ifBlank { local.tamilExplanation },
                primaryDeadline = local.primaryDeadline.ifBlank { pyDeadline },
                requiredDocuments = mergedDocs,
                tamilActions = pyTamilActions.ifEmpty { local.tamilActions },
                aiEngine = "Python AI via PHP"
            )
        } catch (_: Exception) {
            local
        }
    }

    suspend fun extractTextFromUriOrBitmap(
        context: Context,
        bitmap: Bitmap?,
        uri: Uri?
    ): String = withContext(Dispatchers.IO) {
        if (uri != null) {
            val mime = try { context.contentResolver.getType(uri) ?: "" } catch (_: Exception) { "" }
            val uriStr = uri.toString()

            // 1. Plain text files (.txt, text/*)
            if (mime.startsWith("text/") || uriStr.endsWith(".txt", true)) {
                try {
                    val txt = context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
                    if (!txt.isNullOrBlank()) return@withContext txt
                } catch (_: Throwable) {}
            }

            // 1b. DOCX files (extract text from word/document.xml)
            val isDocx = mime == "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
                uriStr.endsWith(".docx", true)
            if (isDocx) {
                try {
                    val docText = extractDocxText(context, uri)
                    if (docText.isNotBlank()) return@withContext docText
                } catch (_: Throwable) {}
            }

            // 2. PDF files: OCR all pages (up to 50) with opaque white background and bitmap recycling
            val isPdf = mime == "application/pdf" || uriStr.endsWith(".pdf", true)
            if (isPdf) {
                try {
                    val pfd = context.contentResolver.openFileDescriptor(uri, "r")
                    if (pfd != null) {
                        val renderer = PdfRenderer(pfd)
                        val pageTexts = mutableListOf<String>()
                        val maxPages = renderer.pageCount.coerceAtMost(50)
                        for (pageIdx in 0 until maxPages) {
                            withContext(Dispatchers.Main) {
                                analysisStatus = if (maxPages > 1) {
                                    "Reading PDF page ${pageIdx + 1} of $maxPages..."
                                } else {
                                    "Reading PDF document using on-device OCR..."
                                }
                                analysisProgress = 0.20f + (0.40f * (pageIdx + 1).toFloat() / maxPages.coerceAtLeast(1))
                            }
                            val page = renderer.openPage(pageIdx)
                            val scale = if (maxPages > 10) 1.5f else 2f
                            val bmp = Bitmap.createBitmap(
                                (page.width * scale).toInt().coerceAtLeast(1),
                                (page.height * scale).toInt().coerceAtLeast(1),
                                Bitmap.Config.ARGB_8888
                            )
                            try {
                                bmp.eraseColor(android.graphics.Color.WHITE)
                                page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                                page.close()
                                val text = runMlKitOcr(InputImage.fromBitmap(bmp, 0))
                                if (text.isNotBlank()) pageTexts.add(text)
                            } finally {
                                bmp.recycle()
                            }
                        }
                        renderer.close()
                        pfd.close()
                        if (pageTexts.isNotEmpty()) {
                            return@withContext pageTexts.joinToString("\n")
                        }
                    }
                } catch (_: Throwable) {}
            }

            // 3. Image via EXIF-aware InputImage.fromFilePath
            try {
                val imgText = runMlKitOcr(InputImage.fromFilePath(context, uri))
                if (imgText.isNotBlank()) return@withContext imgText
            } catch (_: Throwable) {}

            // 4. Stream decode fallback
            try {
                var decodedBmp: Bitmap? = null
                context.contentResolver.openInputStream(uri)?.use { stream ->
                    val opts = BitmapFactory.Options().apply { inSampleSize = 2 }
                    decodedBmp = BitmapFactory.decodeStream(stream, null, opts)
                }
                if (decodedBmp != null) {
                    val text = runMlKitOcr(InputImage.fromBitmap(decodedBmp!!, 0))
                    if (text.isNotBlank()) return@withContext text
                }
            } catch (_: Throwable) {}
        }

        // 5. Fallback to in-memory bitmap (camera capture)
        if (bitmap != null) {
            return@withContext runMlKitOcr(InputImage.fromBitmap(bitmap, 0))
        }
        return@withContext ""
    }

    private fun extractDocxText(context: Context, uri: Uri): String {
        context.contentResolver.openInputStream(uri)?.use { rawStream ->
            ZipInputStream(rawStream).use { zip ->
                var entry = zip.nextEntry
                while (entry != null) {
                    if (entry.name == "word/document.xml") {
                        val xml = zip.bufferedReader().readText()
                        val withBreaks = xml
                            .replace(Regex("</w:p>"), "\n")
                            .replace(Regex("<w:br[^>]*/>"), "\n")
                            .replace(Regex("<w:tab[^>]*/>"), " ")
                        val plain = withBreaks
                            .replace(Regex("<[^>]+>"), "")
                            .replace("&amp;", "&")
                            .replace("&lt;", "<")
                            .replace("&gt;", ">")
                            .replace("&quot;", "\"")
                            .replace("&apos;", "'")
                        return plain.lines()
                            .map { it.trim() }
                            .filter { it.isNotEmpty() }
                            .joinToString("\n")
                    }
                    entry = zip.nextEntry
                }
            }
        }
        return ""
    }

    private suspend fun runMlKitOcr(inputImage: InputImage): String = suspendCancellableCoroutine { continuation ->
        try {
            val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
            recognizer.process(inputImage)
                .addOnSuccessListener { visionText ->
                    if (continuation.isActive) continuation.resume(visionText.text)
                }
                .addOnFailureListener {
                    if (continuation.isActive) continuation.resume("")
                }
        } catch (_: Throwable) {
            if (continuation.isActive) continuation.resume("")
        }
    }

    private fun cleanTitle(name: String): String {
        if (name.isBlank()) return "Official Notice Document"
        val base = name.substringBeforeLast('.')
            .replace('_', ' ')
            .replace('-', ' ')
            .trim()
        val low = base.lowercase()
        if (base.isBlank() || low.startsWith("notice_") || low.startsWith("scanned_notice") ||
            low.matches(Regex("""^(img|pxl|doc|file|scan)[\s_0-9]+"""))
        ) {
            return "Official Notice Document"
        }
        return base.split(" ").filter { it.isNotBlank() }.joinToString(" ") { word ->
            word.lowercase().replaceFirstChar { if (it.isLowerCase()) it.titlecase(Locale.ROOT) else it.toString() }
        }
    }

    fun synthesizeAnalysis(ocrText: String, titleHint: String): NoticeAnalysisResult {
        val hasText = ocrText.isNotBlank()
        val rawLines = ocrText.lines()
            .map { it.trim() }
            .filter { line ->
                line.isNotBlank() &&
                line.length > 2 &&
                !line.startsWith("---") &&
                !line.startsWith("===") &&
                !line.lowercase().startsWith("page ")
            }

        val cleanedFileTitle = cleanTitle(titleHint)

        // =========================================================================
        // 1. EXTRACT TITLE FROM ACTUAL DOCUMENT TEXT
        // =========================================================================
        val subjectRegex = Regex("""^(?:Sub|Subject|Regarding|Circular|Notice|Notification|Order)[\s.:-]+(.*)""", RegexOption.IGNORE_CASE)
        val subjectLine = rawLines.firstNotNullOfOrNull { line ->
            val m = subjectRegex.find(line)
            m?.groupValues?.getOrNull(1)?.trim()?.takeIf { it.length in 5..80 }
        }

        val docTitle = when {
            subjectLine != null -> subjectLine
            rawLines.isNotEmpty() -> {
                // Find first informative heading in top 10 lines
                val candidate = rawLines.take(10).firstOrNull { l ->
                    val low = l.lowercase()
                    l.length in 6..75 &&
                    !low.startsWith("tel") && !low.startsWith("phone") &&
                    !low.startsWith("email") && !low.startsWith("date") &&
                    !low.startsWith("www.") && !low.startsWith("http") &&
                    !low.startsWith("ref") && !low.contains("@") &&
                    !low.matches(Regex("""^\d+.*"""))
                }
                candidate ?: cleanedFileTitle
            }
            cleanedFileTitle != "Official Notice Document" -> cleanedFileTitle
            else -> "Official Notice Document"
        }

        // =========================================================================
        // 2. EXTRACT ISSUING AUTHORITY
        // =========================================================================
        val authorityLine = rawLines.take(12).firstOrNull { line ->
            val l = line.lowercase()
            l.contains("office of") || l.contains("department of") ||
            l.contains("government of") || l.contains("ministry of") ||
            l.contains("controller of") || l.contains("dean") ||
            l.contains("principal") || l.contains("registrar") ||
            l.contains("university") || l.contains("college") ||
            l.contains("board") || l.contains("council") ||
            l.contains("corporation") || l.contains("directorate") ||
            l.contains("hospital") || l.contains("bank") ||
            l.contains("institute") || l.contains("authority")
        } ?: rawLines.take(3).firstOrNull { it.length in 5..50 && !it.any { c -> c.isDigit() } }
          ?: "Administrative Office"
        val authority = authorityLine.take(55)

        // =========================================================================
        // 3. EXTRACT REFERENCE CODE
        // =========================================================================
        val refRegex = Regex("""(?:Ref|Circular|Notice|Memo|Order|Rc|File|Bill\s*No|Invoice\s*No|Receipt\s*No)[\s.:#-]+([A-Za-z0-9/_-]{3,35})""", RegexOption.IGNORE_CASE)
        val detectedRef = refRegex.find(ocrText)?.groupValues?.getOrNull(1) ?: ""

        // =========================================================================
        // 4. DETECT CATEGORY FROM ACTUAL DOCUMENT TEXT
        // =========================================================================
        val lowerText = (ocrText + " " + titleHint).lowercase()
        val docCategory = when {
            lowerText.contains("patient") || lowerText.contains("diagnosis") || lowerText.contains("hemoglobin") ||
            lowerText.contains("cholesterol") || lowerText.contains("glucose") || lowerText.contains("blood test") ||
            lowerText.contains("lab report") || lowerText.contains("pathology") || lowerText.contains("radiology") ||
            lowerText.contains("ecg") || lowerText.contains("mri") || lowerText.contains("x-ray") ||
            lowerText.contains("prescription") || lowerText.contains("physician") -> "Medical & Lab Report"

            lowerText.contains("fee") || lowerText.contains("tuition") || lowerText.contains("dues") ||
            lowerText.contains("bill") || lowerText.contains("invoice") || lowerText.contains("receipt") ||
            lowerText.contains("fine") || lowerText.contains("arrears") || lowerText.contains("challan") ||
            lowerText.contains("payment") -> "Official Fee Bill & Dues"

            lowerText.contains("exam") || lowerText.contains("test") || lowerText.contains("semester") ||
            lowerText.contains("timetable") || lowerText.contains("hall ticket") || lowerText.contains("admit card") ||
            lowerText.contains("schedule") -> "Examination & Schedule"

            lowerText.contains("admission") || lowerText.contains("enrollment") || lowerText.contains("counseling") ||
            lowerText.contains("allotment") || lowerText.contains("seat") -> "Admission & Enrollment"

            lowerText.contains("holiday") || lowerText.contains("leave") || lowerText.contains("closed") ||
            lowerText.contains("closure") || lowerText.contains("vacation") || lowerText.contains("festival") -> "Institutional Holiday & Circular"

            lowerText.contains("project") || lowerText.contains("proposal") || lowerText.contains("hackathon") ||
            lowerText.contains("workshop") || lowerText.contains("seminar") || lowerText.contains("conference") ||
            lowerText.contains("prototype") -> "Academic Project & Event"

            lowerText.contains("placement") || lowerText.contains("interview") || lowerText.contains("recruitment") ||
            lowerText.contains("internship") || lowerText.contains("job") -> "Placement & Career Notice"

            else -> "Official Notice & Directive"
        }

        // =========================================================================
        // 5. EXTRACT DATES & DEADLINES ONLY WHEN PRESENT IN DOCUMENT TEXT
        // =========================================================================
        val dateRegex = Regex(
            """\b(\d{1,2}(?:st|nd|rd|th)?\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*,?\s+\d{2,4})\b""",
            RegexOption.IGNORE_CASE
        )
        val altDateRegex = Regex(
            """\b((?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{2,4})\b""",
            RegexOption.IGNORE_CASE
        )
        val shortMonthDayRegex = Regex(
            """\b(\d{1,2}(?:st|nd|rd|th)?\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*)\b""",
            RegexOption.IGNORE_CASE
        )
        val shortMonthFirstRegex = Regex(
            """\b((?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?)\b""",
            RegexOption.IGNORE_CASE
        )
        val numericDateRegex = Regex("""\b(\d{1,2}[./-]\d{1,2}[./-]\d{2,4})\b""")
        val isoDateRegex = Regex("""\b(\d{4}-\d{1,2}-\d{1,2})\b""")
        val timeRegex = Regex("""\b(\d{1,2}(?::\d{2})?\s*(?:AM|PM|am|pm))\b""")

        val extractedDates = (
            dateRegex.findAll(ocrText).map { it.value.trim() }.toList() +
            altDateRegex.findAll(ocrText).map { it.value.trim() }.toList() +
            isoDateRegex.findAll(ocrText).map { it.value.trim() }.toList() +
            numericDateRegex.findAll(ocrText).map { it.value.trim() }.toList() +
            shortMonthDayRegex.findAll(ocrText).map { it.value.trim() }.toList() +
            shortMonthFirstRegex.findAll(ocrText).map { it.value.trim() }.toList()
        ).distinct()

        val hasDeadline = extractedDates.isNotEmpty()
        val detectedDate = extractedDates.firstOrNull() ?: ""
        val detectedTime = if (hasDeadline) timeRegex.find(ocrText)?.value?.trim() else null
        val primaryDeadline = when {
            hasDeadline && !detectedTime.isNullOrBlank() -> "$detectedDate • $detectedTime"
            hasDeadline -> detectedDate
            else -> ""
        }
        val primaryDateMeta = if (hasDeadline) parseDateMeta(detectedDate) else DateMeta("", "", "")

        // =========================================================================
        // 6. SIMPLIFY REPORT INTO UNDERSTANDABLE LANGUAGE & SIMPLE NOTES
        // =========================================================================
        val sentenceCandidates = rawLines
            .flatMap { it.split(Regex("""(?<=[.!?])\s+""")) }
            .map { it.trim() }
            .filter { it.length >= 10 }
            .ifEmpty { rawLines }

        val informativeLines = sentenceCandidates.filter { l ->
            val low = l.lowercase()
            l.length in 10..280 &&
            !low.startsWith("tel") && !low.startsWith("phone") &&
            !low.startsWith("email") && !low.startsWith("www.") &&
            !low.startsWith("http") && !low.startsWith("ref")
        }

        val highSignalKeywords = listOf(
            "hereby", "inform", "notif", "request", "direct", "conduct",
            "attend", "submit", "pay", "schedul", "regard", "held on",
            "closed", "holiday", "deadline", "fee", "exam", "summary",
            "conclusion", "impression", "finding", "result", "recommend",
            "advis", "elevated", "abnormal", "normal", "follow-up", "follow up",
            "test", "report", "eligib", "requir", "must", "should"
        )

        val scoredSummaryCandidates = informativeLines.mapIndexed { idx, line ->
            val low = line.lowercase()
            var score = highSignalKeywords.count { low.contains(it) } * 2
            if (idx < 5) score += 1
            if (line.length in 25..180) score += 1
            Triple(idx, line, score)
        }

        val chosenPoints = mutableListOf<String>()
        val seenNorm = mutableSetOf<String>()
        // Pick top-scoring points across early/middle/late sections of >10-page reports (1 per bucket, then overall top)
        val bucketCount = if (informativeLines.size > 15) 4 else 1
        val bucketSize = (informativeLines.size + bucketCount - 1) / bucketCount.coerceAtLeast(1)
        val bucketTop = (0 until bucketCount).mapNotNull { b ->
            val start = b * bucketSize
            val end = ((b + 1) * bucketSize).coerceAtMost(scoredSummaryCandidates.size)
            scoredSummaryCandidates.subList(start, end)
                .filter { it.third > 0 }
                .maxByOrNull { it.third }
        }
        val prioritizedPool = (bucketTop + scoredSummaryCandidates.filter { it.third > 0 }.sortedByDescending { it.third })
        for ((_, rawSentence, _) in prioritizedPool) {
            if (chosenPoints.size >= 5) break
            val simple = simplifyToPlainLanguage(rawSentence)
            val norm = simple.lowercase().take(45)
            if (simple.length >= 10 && seenNorm.add(norm)) {
                chosenPoints.add(simple)
            }
        }

        if (chosenPoints.isEmpty()) {
            informativeLines.take(3).forEach { line ->
                val simple = simplifyToPlainLanguage(line)
                val norm = simple.lowercase().take(45)
                if (simple.isNotBlank() && seenNorm.add(norm)) chosenPoints.add(simple)
            }
        }
        if (chosenPoints.isEmpty() && rawLines.isNotEmpty()) {
            rawLines.take(2).forEach { line ->
                val simple = simplifyToPlainLanguage(line)
                if (simple.isNotBlank()) chosenPoints.add(simple)
            }
        }

        val distinctPoints = chosenPoints.take(5)
        val joinedSimpleNotes = distinctPoints.joinToString("\n") { "• $it" }
        val shortBody = distinctPoints.take(2).joinToString(". ").replace("..", ".").trim()

        val whatIsItAbout = if (hasText && joinedSimpleNotes.isNotBlank()) {
            val header = if (authority != "Administrative Office") {
                "Simple Note ($authority — $docTitle):"
            } else {
                "Simple Note ($docTitle):"
            }
            val fullNote = "$header\n$joinedSimpleNotes"
            if (fullNote.length > 760) fullNote.take(757).trimEnd() + "..." else fullNote
        } else if (hasText) {
            "Simple Note for '$docTitle' ($docCategory): ${simplifyToPlainLanguage(ocrText.trim().take(220))}"
        } else {
            "Not mentioned in the notice (unreadable or empty file; no text could be extracted)."
        }

        val detectedChecklist = extractRequiredDocumentChecklist(rawLines)

        val tamilExplanation = buildTamilSimpleNote(
            hasText = hasText,
            docTitle = docTitle,
            docCategory = docCategory,
            authority = authority,
            points = distinctPoints,
            primaryDeadline = primaryDeadline,
            daysRemaining = primaryDateMeta.daysLeft,
            requiredDocs = detectedChecklist
        )

        // =========================================================================
        // 7. EXTRACT ACTIONABLE TASKS & REPORT RECOMMENDATIONS (DEADLINE + NON-DEADLINE)
        // =========================================================================
        val actionVerbs = listOf(
            "submit", "pay", "upload", "register", "attend", "verify", "download",
            "fill", "apply", "check", "report", "send", "collect", "bring",
            "complete", "confirm", "review", "meet", "contact", "inform", "note",
            "visit", "ensure", "clear", "forward", "present", "remit", "deposit",
            "undergo", "consult", "monitor", "repeat", "retest", "schedule",
            "book", "renew", "update", "fix", "repair", "replace", "rectify",
            "avoid", "follow", "maintain", "carry"
        )
        val actionPhrases = listOf(
            "get a ", "get the ", "get your ", "get tested", "get checked",
            "blood test", "lab test", "diagnostic test", "take the test",
            "follow-up", "follow up", "checkup", "check-up",
            "recommended", "advised to", "suggested to", "need to", "required to",
            "must ", "should ", "take medication", "take medicine"
        )

        val actionLines = sentenceCandidates.filter { line ->
            val low = line.lowercase()
            line.length in 8..280 && (
                actionVerbs.any { verb -> Regex("""\b${Regex.escape(verb)}\b""").containsMatchIn(low) } ||
                    actionPhrases.any { phrase -> low.contains(phrase) }
                )
        }.distinctBy { it.lowercase().take(50) }

        val actions = mutableListOf<ActionTask>()
        val tamilActions = mutableListOf<String>()
        val sourceSnippets = mutableListOf<String>()

        if (actionLines.isNotEmpty()) {
            actionLines.take(6).forEachIndexed { idx, line ->
                val cleanLine = simplifyToPlainLanguage(line)
                val taskTitle = cleanLine.take(55).let { if (it.length == 55) "$it..." else it }
                val lineDate = extractedDates.firstOrNull { line.contains(it, ignoreCase = true) }
                val isDeadlineAction = line.lowercase().let {
                    it.contains("before") || it.contains("deadline") || it.contains("submit") ||
                        it.contains("pay") || it.contains("last date") || it.contains("due")
                }
                val taskDate = lineDate ?: if (isDeadlineAction) detectedDate else ""
                val taskDateMeta = if (taskDate.isNotBlank()) parseDateMeta(taskDate) else DateMeta("", "", "")
                val taskDateTime = when {
                    taskDate.isNotBlank() && !detectedTime.isNullOrBlank() && lineDate != null -> "$taskDate • $detectedTime"
                    taskDate.isNotBlank() && isDeadlineAction && !detectedTime.isNullOrBlank() -> "$taskDate • $detectedTime"
                    taskDate.isNotBlank() -> taskDate
                    else -> ""
                }
                val smartPriority = detectSmartPriority(line, ocrText, idx)

                actions.add(
                    ActionTask(
                        title = taskTitle,
                        description = cleanLine,
                        dateTime = taskDateTime,
                        dateNum = taskDateMeta.dateNum,
                        dateMonth = taskDateMeta.dateMonth,
                        daysLeft = taskDateMeta.daysLeft,
                        priorityText = smartPriority,
                        statusText = if (taskDateTime.isNotBlank()) "Extracted from notice" else "Action / Recommendation from report",
                        quote = "\"$line\"",
                        category = docCategory,
                        checklistItems = detectedChecklist,
                        documentTitle = docTitle
                    )
                )
                tamilActions.add(buildTamilActionText(cleanLine, taskDateTime))
                sourceSnippets.add("\"$line\"")
            }
        } else if (hasText) {
            val deadlineNote = if (hasDeadline) " before $primaryDeadline" else ""
            when {
                docCategory.contains("Fee") -> {
                    actions.add(
                        ActionTask(
                            title = "Complete fee payment for $docTitle",
                            description = "Settle fee balance through portal or office$deadlineNote.",
                            dateTime = primaryDeadline,
                            dateNum = primaryDateMeta.dateNum,
                            dateMonth = primaryDateMeta.dateMonth,
                            daysLeft = primaryDateMeta.daysLeft,
                            priorityText = "High",
                            statusText = if (hasDeadline) "Deadline in file" else "No deadline in file",
                            quote = "\"Complete fee payment as instructed\"",
                            category = "Finance",
                            documentTitle = docTitle
                        )
                    )
                    tamilActions.add("கட்டணத்தை உரிய முறையில் செலுத்துங்கள்")
                }
                docCategory.contains("Exam") -> {
                    actions.add(
                        ActionTask(
                            title = "Verify exam schedule for $docTitle",
                            description = "Confirm registered paper codes and schedule$deadlineNote.",
                            dateTime = primaryDeadline,
                            dateNum = primaryDateMeta.dateNum,
                            dateMonth = primaryDateMeta.dateMonth,
                            daysLeft = primaryDateMeta.daysLeft,
                            priorityText = "High",
                            statusText = if (hasDeadline) "Deadline in file" else "No deadline in file",
                            quote = "\"Verify course codes and schedule\"",
                            category = "Academic",
                            documentTitle = docTitle
                        )
                    )
                    tamilActions.add("தேர்வு அட்டவணை மற்றும் பாடங்களை சரிபார்க்கவும்")
                }
                docCategory.contains("Holiday") -> {
                    actions.add(
                        ActionTask(
                            title = "Note holiday closure details",
                            description = "$authority circular regarding schedule and reopening dates.",
                            dateTime = primaryDeadline,
                            dateNum = primaryDateMeta.dateNum,
                            dateMonth = primaryDateMeta.dateMonth,
                            daysLeft = primaryDateMeta.daysLeft,
                            priorityText = "Medium",
                            statusText = if (hasDeadline) "Deadline in file" else "No deadline in file",
                            quote = "\"Note closure and resumption dates\"",
                            category = "General",
                            documentTitle = docTitle
                        )
                    )
                    tamilActions.add("விடுமுறை மற்றும் மறுதிறப்பு தேதிகளை குறித்துக்கொள்ளவும்")
                }
                else -> {
                    actions.add(
                        ActionTask(
                            title = "Review key points in $docTitle",
                            description = "Review directives issued by $authority$deadlineNote.",
                            dateTime = primaryDeadline,
                            dateNum = primaryDateMeta.dateNum,
                            dateMonth = primaryDateMeta.dateMonth,
                            daysLeft = primaryDateMeta.daysLeft,
                            priorityText = "Medium",
                            statusText = if (hasDeadline) "Deadline in file" else "No deadline in file",
                            quote = "\"Review document instructions\"",
                            category = docCategory,
                            documentTitle = docTitle
                        )
                    )
                    tamilActions.add("ஆவணத்தில் உள்ள முக்கிய விவரங்களை மதிப்பாய்வு செய்யவும்")
                }
            }
        }

        val whatDoINeedToDoList = actions.map { it.title }
        val byWhenShouldIDoItText = if (hasDeadline) {
            if (primaryDateMeta.daysLeft.isNotBlank()) "By $primaryDeadline (${primaryDateMeta.daysLeft})" else "By $primaryDeadline"
        } else {
            ""
        }

        val displayRawText = if (hasText) ocrText else """
$authority
DOCUMENT: $docTitle
Reference Code: $detectedRef

SUMMARY
$whatIsItAbout

ACTIONS
${actions.mapIndexed { i, a -> "${i + 1}. ${a.title}: ${a.description}" }.joinToString("\n")}
        """.trimIndent()

        val keySummaryText = if (hasDeadline) {
            "$whatIsItAbout (Deadline: $primaryDeadline)"
        } else {
            whatIsItAbout
        }

        return NoticeAnalysisResult(
            documentTitle = docTitle,
            category = docCategory,
            simpleExplanation = whatIsItAbout,
            keySummary = keySummaryText,
            primaryDeadline = primaryDeadline,
            daysRemaining = primaryDateMeta.daysLeft,
            issuingAuthority = authority,
            referenceNumber = detectedRef,
            rawOcrText = displayRawText,
            actions = actions,
            whatIsItAbout = whatIsItAbout,
            whatDoINeedToDo = whatDoINeedToDoList,
            byWhenShouldIDoIt = byWhenShouldIDoItText,
            tamilExplanation = tamilExplanation,
            tamilActions = tamilActions,
            sourceSnippets = sourceSnippets,
            requiredDocuments = detectedChecklist,
            expiryDate = detectedDate
        )
    }

    private fun translateCategoryToTamil(category: String): String = when {
        category.contains("Medical") -> "மருத்துவ / ஆய்வக அறிக்கை"
        category.contains("Fee") -> "கட்டண விவரம் & நிலுவை"
        category.contains("Exam") -> "தேர்வு & அட்டவணை"
        category.contains("Admission") -> "சேர்க்கை & பதிவு"
        category.contains("Holiday") -> "விடுமுறை & சுற்றறிக்கை"
        category.contains("Project") -> "கல்வித் திட்டம் & நிகழ்வு"
        category.contains("Placement") -> "வேலைவாய்ப்பு & நேர்காணல்"
        else -> "அதிகாரப்பூர்வ அறிவிப்பு"
    }

    private fun translateDaysLeftToTamil(daysLeft: String): String = when {
        daysLeft.equals("Past deadline", true) -> "காலாவதியானது"
        daysLeft.equals("Due today", true) -> "இன்றே கடைசி நாள்"
        daysLeft.equals("1 day left", true) -> "1 நாள் மீதம்"
        daysLeft.contains("days left", true) -> daysLeft.replace("days left", "நாட்கள் மீதம்", ignoreCase = true)
        else -> daysLeft
    }

    private fun translateTextToTamil(text: String): String {
        val phraseMap = listOf(
            Regex("""\bfinal-year students\b|\bfinal year students\b""", RegexOption.IGNORE_CASE) to "இறுதி ஆண்டு மாணவர்கள்",
            Regex("""\ball students\b""", RegexOption.IGNORE_CASE) to "அனைத்து மாணவர்களும்",
            Regex("""\bstudents\b""", RegexOption.IGNORE_CASE) to "மாணவர்கள்",
            Regex("""\bpatients\b|\bpatient\b""", RegexOption.IGNORE_CASE) to "நோயாளி",
            Regex("""\bexamination fee\b|\bexam fee\b""", RegexOption.IGNORE_CASE) to "தேர்வுக் கட்டணம்",
            Regex("""\btuition fee\b""", RegexOption.IGNORE_CASE) to "கல்விக் கட்டணம்",
            Regex("""\bfee receipt\b""", RegexOption.IGNORE_CASE) to "கட்டண ரசீது",
            Regex("""\bfee\b""", RegexOption.IGNORE_CASE) to "கட்டணம்",
            Regex("""\bblood glucose\b|\bglucose\b""", RegexOption.IGNORE_CASE) to "இரத்த சர்க்கரை அளவு",
            Regex("""\bblood test\b""", RegexOption.IGNORE_CASE) to "இரத்தப் பரிசோதனை",
            Regex("""\blab test\b""", RegexOption.IGNORE_CASE) to "ஆய்வகப் பரிசோதனை",
            Regex("""\belevated above normal range\b|\belevated\b""", RegexOption.IGNORE_CASE) to "இயல்பை விட அதிகமாக உள்ளது",
            Regex("""\bnormal range\b""", RegexOption.IGNORE_CASE) to "இயல்பான அளவு",
            Regex("""\bfollow-up review\b|\bfollow-up\b|\bfollow up\b""", RegexOption.IGNORE_CASE) to "தொடர் பரிசோதனை",
            Regex("""\bconsult your physician\b|\bconsult your doctor\b|\bconsult\b""", RegexOption.IGNORE_CASE) to "மருத்துவரை அணுகவும்",
            Regex("""\bapplication form\b""", RegexOption.IGNORE_CASE) to "விண்ணப்பப் படிவம்",
            Regex("""\bhall ticket\b|\badmit card\b""", RegexOption.IGNORE_CASE) to "ஹால் டிக்கெட்",
            Regex("""\baadhaar\b|\baadhar\b""", RegexOption.IGNORE_CASE) to "ஆதார் அட்டை",
            Regex("""\bid proof\b|\bidentity card\b""", RegexOption.IGNORE_CASE) to "அடையாள அட்டை",
            Regex("""\bpassport size photograph\b|\bphotograph\b|\bphoto\b""", RegexOption.IGNORE_CASE) to "புகைப்படம்",
            Regex("""\breceipt\b""", RegexOption.IGNORE_CASE) to "ரசீது",
            Regex("""\bon or before\b|\bbefore\b""", RegexOption.IGNORE_CASE) to "முன்பாக",
            Regex("""\blast date\b|\bdeadline\b""", RegexOption.IGNORE_CASE) to "கடைசி தேதி",
            Regex("""\bsubmit\b""", RegexOption.IGNORE_CASE) to "சமர்ப்பிக்கவும்",
            Regex("""\bpay\b""", RegexOption.IGNORE_CASE) to "செலுத்தவும்",
            Regex("""\bupload\b""", RegexOption.IGNORE_CASE) to "பதிவேற்றவும்",
            Regex("""\bregister\b""", RegexOption.IGNORE_CASE) to "பதிவு செய்யவும்",
            Regex("""\battend\b""", RegexOption.IGNORE_CASE) to "கலந்து கொள்ளவும்",
            Regex("""\bverify\b""", RegexOption.IGNORE_CASE) to "சரிபார்க்கவும்",
            Regex("""\bdownload\b""", RegexOption.IGNORE_CASE) to "பதிவிறக்கவும்",
            Regex("""\bbring\b|\bcarry\b""", RegexOption.IGNORE_CASE) to "எடுத்துச் செல்லவும்",
            Regex("""\brecommended\b|\badvised\b""", RegexOption.IGNORE_CASE) to "பரிந்துரைக்கப்படுகிறது",
            Regex("""\bfor verification\b""", RegexOption.IGNORE_CASE) to "சரிபார்ப்பிற்காக",
            Regex("""\bfor confirmation\b""", RegexOption.IGNORE_CASE) to "உறுதிப்படுத்தலுக்காக"
        )
        var out = text
        for ((regex, ta) in phraseMap) {
            out = regex.replace(out, ta)
        }
        return out.replace(Regex("""\s{2,}"""), " ").trim()
    }

    private fun buildTamilSimpleNote(
        hasText: Boolean,
        docTitle: String,
        docCategory: String,
        authority: String,
        points: List<String>,
        primaryDeadline: String,
        daysRemaining: String,
        requiredDocs: List<String>
    ): String {
        if (!hasText) {
            return "அறிவிப்பில் குறிப்பிடப்படவில்லை (கோப்பு தெளிவாக இல்லை அல்லது உரை பிரித்தெடுக்க முடியவில்லை)."
        }
        val taCategory = translateCategoryToTamil(docCategory)
        val sb = StringBuilder()
        sb.append("எளிய குறிப்பு ($taCategory): '$docTitle'\n")
        if (authority.isNotBlank() && authority != "Administrative Office") {
            sb.append("வெளியிட்டவர்: $authority\n")
        }
        if (points.isNotEmpty()) {
            points.take(4).forEach { pt ->
                sb.append("• ${translateTextToTamil(pt)}\n")
            }
        }
        if (primaryDeadline.isNotBlank()) {
            val taDays = translateDaysLeftToTamil(daysRemaining)
            val suffix = if (taDays.isNotBlank()) " ($taDays)" else ""
            sb.append("கடைசி தேதி: $primaryDeadline$suffix\n")
        }
        if (requiredDocs.isNotEmpty()) {
            val taDocs = requiredDocs.joinToString(", ") { translateTextToTamil(it) }
            sb.append("தேவையான ஆவணங்கள்: $taDocs")
        }
        return sb.toString().trim()
    }

    private fun buildTamilActionText(actionLine: String, dateTime: String): String {
        val translated = translateTextToTamil(actionLine)
        return if (dateTime.isNotBlank()) {
            "$translated (கடைசி தேதி: $dateTime)"
        } else {
            translated
        }
    }

    private fun simplifyToPlainLanguage(text: String): String {
        val replacements = listOf(
            Regex("""\bare hereby informed(?: that)?\b""", RegexOption.IGNORE_CASE) to "should note:",
            Regex("""\bis hereby notified(?: that)?\b""", RegexOption.IGNORE_CASE) to "notes:",
            Regex("""\bhereby\b""", RegexOption.IGNORE_CASE) to "",
            Regex("""\bin accordance with\b""", RegexOption.IGNORE_CASE) to "following",
            Regex("""\bprior to\b""", RegexOption.IGNORE_CASE) to "before",
            Regex("""\bsubsequent to\b""", RegexOption.IGNORE_CASE) to "after",
            Regex("""\baforementioned\b""", RegexOption.IGNORE_CASE) to "above",
            Regex("""\bcommence\b""", RegexOption.IGNORE_CASE) to "start",
            Regex("""\bremit\b""", RegexOption.IGNORE_CASE) to "pay",
            Regex("""\bmandatory\b""", RegexOption.IGNORE_CASE) to "required",
            Regex("""\bexpedite\b""", RegexOption.IGNORE_CASE) to "complete quickly",
            Regex("""\bundergo\b""", RegexOption.IGNORE_CASE) to "get",
            Regex("""\bconsult with\b""", RegexOption.IGNORE_CASE) to "consult"
        )
        var out = text.trim()
        for ((pattern, repl) in replacements) {
            out = pattern.replace(out, repl)
        }
        return out.replace(Regex("""\s{2,}"""), " ").trim().trimStart(':', '-', '•').trim()
    }

    private data class DateMeta(val dateNum: String, val dateMonth: String, val daysLeft: String)

    private fun parseDateMeta(rawDate: String): DateMeta {
        val cleaned = rawDate.replace(Regex("""(\d+)(st|nd|rd|th)\b""", RegexOption.IGNORE_CASE), "$1")
            .replace(",", " ")
            .replace("\\s+".toRegex(), " ")
            .trim()
        if (cleaned.isBlank()) return DateMeta("", "", "")

        val patterns = listOf(
            "dd MMM yyyy", "dd MMMM yyyy", "MMM dd yyyy", "MMMM dd yyyy",
            "yyyy-MM-dd", "dd/MM/yyyy", "dd-MM-yyyy", "dd.MM.yyyy"
        )
        var parsedDate: java.util.Date? = null
        for (p in patterns) {
            try {
                val sdf = java.text.SimpleDateFormat(p, Locale.US)
                sdf.isLenient = false
                parsedDate = sdf.parse(cleaned)
                if (parsedDate != null) break
            } catch (_: Exception) {}
        }

        if (parsedDate != null) {
            val nowCal = java.util.Calendar.getInstance().apply {
                set(java.util.Calendar.HOUR_OF_DAY, 0)
                set(java.util.Calendar.MINUTE, 0)
                set(java.util.Calendar.SECOND, 0)
                set(java.util.Calendar.MILLISECOND, 0)
            }
            val targetCal = java.util.Calendar.getInstance().apply {
                time = parsedDate
                set(java.util.Calendar.HOUR_OF_DAY, 0)
                set(java.util.Calendar.MINUTE, 0)
                set(java.util.Calendar.SECOND, 0)
                set(java.util.Calendar.MILLISECOND, 0)
            }
            val diffDays = ((targetCal.timeInMillis - nowCal.timeInMillis) / (1000L * 60 * 60 * 24)).toInt()
            val daysLeft = when {
                diffDays < 0 -> "Past deadline"
                diffDays == 0 -> "Due today"
                diffDays == 1 -> "1 day left"
                else -> "$diffDays days left"
            }
            val dayNum = String.format(Locale.US, "%02d", targetCal.get(java.util.Calendar.DAY_OF_MONTH))
            val monthStr = java.text.SimpleDateFormat("MMM", Locale.US).format(parsedDate).uppercase(Locale.US)
            return DateMeta(dayNum, monthStr, daysLeft)
        }

        val dayMatch = Regex("""\b(\d{1,2})\b""").find(cleaned)?.groupValues?.getOrNull(1)?.padStart(2, '0') ?: ""
        val monthMatch = Regex("""\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b""", RegexOption.IGNORE_CASE)
            .find(cleaned)?.value?.take(3)?.uppercase(Locale.US) ?: ""
        return DateMeta(dayMatch, monthMatch, if (dayMatch.isNotBlank()) "Scheduled" else "")
    }

    private fun detectSmartPriority(line: String, ocrFullText: String, index: Int = 0): String {
        val low = (line + " " + ocrFullText).lowercase()
        return when {
            low.contains("court") || low.contains("arrest") || low.contains("disconnect") ||
            low.contains("penalty") || low.contains("fine") || low.contains("summons") ||
            low.contains("urgent") || low.contains("immediate") || low.contains("final notice") || index == 0 -> "High"

            low.contains("mandatory") || low.contains("compulsory") || low.contains("strict") ||
            low.contains("deadline") || low.contains("submit") || low.contains("pay") || index == 1 -> "Medium"

            else -> "Normal"
        }
    }

    private fun extractRequiredDocumentChecklist(rawLines: List<String>): List<String> {
        val checklist = mutableListOf<String>()
        val docKeywords = listOf(
            "ID Proof / Identity Card" to listOf("id proof", "id card", "student id", "identity", "voter id", "aadhaar", "aadhar", "pan card", "passport"),
            "Original Notice / Bill Copy" to listOf("original", "copy of notice", "bill", "invoice", "receipt", "challan"),
            "Payment / Fee Receipt" to listOf("fee receipt", "payment proof", "counterfoil", "bank statement", "transaction receipt"),
            "Passport Size Photograph" to listOf("photo", "photograph", "passport size"),
            "Educational Certificates / Marksheet" to listOf("marksheet", "mark sheet", "degree", "diploma", "certificate", "transcript", "transfer certificate", "bonafide"),
            "Completed Application / Consent Form" to listOf("application form", "filled form", "annexure", "declaration", "consent form", "undertaking"),
            "Hall Ticket / Admit Card" to listOf("hall ticket", "admit card"),
            "No Objection Certificate (NOC)" to listOf("no objection", "noc"),
            "Resume / CV" to listOf("resume", "curriculum vitae", "cv")
        )

        for (line in rawLines) {
            val low = line.lowercase()
            for ((label, triggers) in docKeywords) {
                if (triggers.any { low.contains(it) } && !checklist.contains(label)) {
                    checklist.add(label)
                }
            }
        }

        return checklist.take(6)
    }
}
