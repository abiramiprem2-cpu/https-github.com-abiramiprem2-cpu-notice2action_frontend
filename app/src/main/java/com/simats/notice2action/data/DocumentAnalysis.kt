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
import kotlinx.coroutines.suspendCancellableCoroutine
import java.io.InputStream
import java.util.Locale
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
    val expiryDate: String = ""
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

        val result = synthesizeAnalysis(extractedText, fallbackTitle)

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

    private suspend fun extractTextFromUriOrBitmap(
        context: Context,
        bitmap: Bitmap?,
        uri: Uri?
    ): String {
        if (uri != null) {
            val mime = try { context.contentResolver.getType(uri) ?: "" } catch (_: Exception) { "" }
            val uriStr = uri.toString()

            // 1. Plain text files (.txt, text/*)
            if (mime.startsWith("text/") || uriStr.endsWith(".txt", true)) {
                try {
                    val txt = context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
                    if (!txt.isNullOrBlank()) return txt
                } catch (_: Throwable) {}
            }

            // 2. PDF files: OCR up to first 3 pages
            val isPdf = mime == "application/pdf" || uriStr.endsWith(".pdf", true)
            if (isPdf) {
                try {
                    val pfd = context.contentResolver.openFileDescriptor(uri, "r")
                    if (pfd != null) {
                        val renderer = PdfRenderer(pfd)
                        val pageTexts = mutableListOf<String>()
                        val maxPages = renderer.pageCount.coerceAtMost(3)
                        for (pageIdx in 0 until maxPages) {
                            val page = renderer.openPage(pageIdx)
                            val scale = 2f
                            val bmp = Bitmap.createBitmap(
                                (page.width * scale).toInt(),
                                (page.height * scale).toInt(),
                                Bitmap.Config.ARGB_8888
                            )
                            page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                            page.close()
                            val text = runMlKitOcr(InputImage.fromBitmap(bmp, 0))
                            if (text.isNotBlank()) pageTexts.add(text)
                        }
                        renderer.close()
                        pfd.close()
                        if (pageTexts.isNotEmpty()) {
                            return pageTexts.joinToString("\n")
                        }
                    }
                } catch (_: Throwable) {}
            }

            // 3. Image via EXIF-aware InputImage.fromFilePath
            try {
                val imgText = runMlKitOcr(InputImage.fromFilePath(context, uri))
                if (imgText.isNotBlank()) return imgText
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
                    if (text.isNotBlank()) return text
                }
            } catch (_: Throwable) {}
        }

        // 5. Fallback to in-memory bitmap (camera capture)
        if (bitmap != null) {
            return runMlKitOcr(InputImage.fromBitmap(bitmap, 0))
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
        val numericDateRegex = Regex("""\b(\d{1,2}[./-]\d{1,2}[./-]\d{2,4})\b""")
        val isoDateRegex = Regex("""\b(\d{4}-\d{1,2}-\d{1,2})\b""")
        val timeRegex = Regex("""\b(\d{1,2}(?::\d{2})?\s*(?:AM|PM|am|pm))\b""")

        val extractedDates = (
            dateRegex.findAll(ocrText).map { it.value.trim() }.toList() +
            altDateRegex.findAll(ocrText).map { it.value.trim() }.toList() +
            isoDateRegex.findAll(ocrText).map { it.value.trim() }.toList() +
            numericDateRegex.findAll(ocrText).map { it.value.trim() }.toList() +
            shortMonthDayRegex.findAll(ocrText).map { it.value.trim() }.toList()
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
        // 6. SYNTHESIZE SHORT SUMMARY FROM ACTUAL DOCUMENT SENTENCES
        // =========================================================================
        val informativeLines = rawLines.filter { l ->
            val low = l.lowercase()
            l.length in 18..180 &&
            !low.startsWith("tel") && !low.startsWith("phone") &&
            !low.startsWith("email") && !low.startsWith("www.") &&
            !low.startsWith("http") && !low.startsWith("ref")
        }

        val coreContentSentences = informativeLines.filter { l ->
            val low = l.lowercase()
            low.contains("hereby") || low.contains("inform") || low.contains("notif") ||
                low.contains("request") || low.contains("direct") || low.contains("conduct") ||
                low.contains("attend") || low.contains("submit") || low.contains("pay") ||
                low.contains("schedul") || low.contains("regard") || low.contains("held on") ||
                low.contains("closed") || low.contains("holiday") || low.contains("deadline") ||
                low.contains("fee") || low.contains("exam")
        }.take(2)

        val chosenSnippet = when {
            coreContentSentences.isNotEmpty() -> coreContentSentences.joinToString(". ")
            informativeLines.isNotEmpty() -> informativeLines.take(2).joinToString(". ")
            rawLines.isNotEmpty() -> rawLines.take(2).joinToString(". ")
            else -> ""
        }.replace("..", ".").trim()

        val shortBody = if (chosenSnippet.length > 200) {
            chosenSnippet.take(197).trimEnd() + "..."
        } else {
            chosenSnippet
        }

        val whatIsItAbout = if (hasText && shortBody.isNotBlank()) {
            val prefix = if (authority != "Administrative Office") "$authority — " else ""
            val rawSummary = "$prefix$shortBody"
            if (rawSummary.length > 240) rawSummary.take(237).trimEnd() + "..." else rawSummary
        } else if (hasText) {
            "Summary for '$docTitle' ($docCategory): ${ocrText.trim().take(180)}"
        } else {
            "Not mentioned in the notice (unreadable or empty file; no text could be extracted)."
        }

        val tamilExplanation = if (hasText && shortBody.isNotBlank()) {
            "சுருக்கம் ($authority): '$docTitle' - $shortBody"
        } else {
            "சுருக்கம்: $authority வெளியிட்ட '$docTitle' ($docCategory) ஆவணம்."
        }

        // =========================================================================
        // 7. EXTRACT ACTIONABLE TASKS FROM ACTUAL DOCUMENT TEXT
        // =========================================================================
        val actionVerbs = listOf(
            "submit", "pay", "upload", "register", "attend", "verify", "download",
            "fill", "apply", "check", "report", "send", "collect", "bring",
            "complete", "confirm", "review", "meet", "contact", "inform", "note",
            "visit", "ensure", "clear", "forward", "present", "remit", "deposit"
        )

        val actionLines = rawLines.filter { line ->
            val low = line.lowercase()
            actionVerbs.any { verb -> low.contains(verb) } &&
            line.length in 15..150
        }

        val actions = mutableListOf<ActionTask>()
        val tamilActions = mutableListOf<String>()
        val sourceSnippets = mutableListOf<String>()
        val detectedChecklist = extractRequiredDocumentChecklist(rawLines)

        if (actionLines.isNotEmpty()) {
            actionLines.take(4).forEachIndexed { idx, line ->
                val taskTitle = line.take(45).let { if (it.length == 45) "$it..." else it }
                val taskDate = extractedDates.getOrNull(idx) ?: detectedDate
                val taskDateMeta = if (taskDate.isNotBlank()) parseDateMeta(taskDate) else DateMeta("", "", "")
                val taskDateTime = when {
                    taskDate.isNotBlank() && !detectedTime.isNullOrBlank() -> "$taskDate • $detectedTime"
                    taskDate.isNotBlank() -> taskDate
                    else -> ""
                }
                val smartPriority = detectSmartPriority(line, ocrText, idx)

                actions.add(
                    ActionTask(
                        title = taskTitle,
                        description = line,
                        dateTime = taskDateTime,
                        dateNum = taskDateMeta.dateNum,
                        dateMonth = taskDateMeta.dateMonth,
                        daysLeft = taskDateMeta.daysLeft,
                        priorityText = smartPriority,
                        statusText = if (taskDateTime.isNotBlank()) "Extracted from notice" else "No deadline in file",
                        quote = "\"$line\"",
                        category = docCategory,
                        checklistItems = detectedChecklist,
                        documentTitle = docTitle
                    )
                )
                tamilActions.add("ஆவணத்தில் குறிப்பிடப்பட்டுள்ள பணி: $taskTitle")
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
            "ID Proof / Identity Proof" to listOf("id proof", "identity", "voter id", "aadhaar", "pan card", "passport"),
            "Original Notice / Bill Copy" to listOf("original", "copy of notice", "bill", "invoice", "receipt", "challan"),
            "Payment / Fee Receipt" to listOf("fee receipt", "payment proof", "counterfoil", "bank statement"),
            "Passport Size Photograph" to listOf("photo", "photograph", "passport size"),
            "Educational Certificates" to listOf("marksheet", "degree", "diploma", "certificate"),
            "Completed Application Form" to listOf("application form", "filled form", "annexure", "declaration")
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
