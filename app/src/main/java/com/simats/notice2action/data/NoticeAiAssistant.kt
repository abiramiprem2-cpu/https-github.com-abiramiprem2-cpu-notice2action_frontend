package com.simats.notice2action.data

object NoticeAiAssistant {
    private val STOP_WORDS = setOf(
        "what", "when", "where", "which", "who", "whom", "whose", "why", "how",
        "this", "that", "these", "those", "there", "here", "about", "with", "from",
        "have", "has", "had", "does", "did", "will", "would", "should", "could",
        "please", "tell", "document", "notice", "file", "they", "their", "them",
        "your", "you", "can", "are", "for", "the", "and", "any", "into", "need",
        "is", "am", "was", "were", "be", "been", "being", "do", "in", "on", "at",
        "to", "of", "it", "its", "or", "as", "by", "if", "an", "my", "me", "we",
        "us", "so", "not", "but", "all", "get", "got", "let", "per", "via", "also"
    )
    private val SHORT_DOMAIN_TERMS = setOf("id", "cv", "ug", "pg", "rs")

    fun answerQuestion(question: String, document: NoticeAnalysisResult): String {
        val q = question.lowercase().trim()
        if (q.isBlank()) return "Please type a question about this notice."

        val lines = document.rawOcrText.lines().map { it.trim() }.filter { it.isNotBlank() }

        return when {
            q.contains("deadline") || q.contains("due date") || q.contains("by when") || q.contains("last date") || q.contains("when") -> {
                if (document.primaryDeadline.isNotBlank()) {
                    val rem = if (document.daysRemaining.isNotBlank()) " (${document.daysRemaining})" else ""
                    "The primary deadline for '${document.documentTitle}' is ${document.primaryDeadline}$rem. Please make sure to complete all required submissions or steps beforehand."
                } else {
                    "Not mentioned in the notice."
                }
            }
            q.contains("document") || q.contains("bring") || q.contains("attach") || q.contains("enclosure") || q.contains("certificate") || q.contains("id proof") -> {
                val matchedLines = lines.filter { line ->
                    val low = line.lowercase()
                    low.contains("bring") || low.contains("attach") || low.contains("enclose") ||
                        low.contains("certificate") || low.contains("id proof") || low.contains("aadhaar") ||
                        low.contains("aadhar") || low.contains("photo") || low.contains("receipt") ||
                        low.contains("form") || low.contains("copy") || low.contains("hall ticket")
                }
                when {
                    document.requiredDocuments.isNotEmpty() -> {
                        "Required documents identified:\n" + document.requiredDocuments.joinToString("\n") { "• $it" }
                    }
                    matchedLines.isNotEmpty() -> {
                        "Document requirements from the notice:\n" + matchedLines.take(3).joinToString("\n") { "• $it" }
                    }
                    else -> "Not mentioned in the notice."
                }
            }
            q.contains("action") || q.contains("what should i do") || q.contains("to do") || q.contains("steps") || q.contains("task") || q.contains("how to") || q.contains("apply") || q.contains("process") -> {
                if (document.actions.isNotEmpty()) {
                    val list = document.actions.joinToString("\n") {
                        if (it.dateTime.isNotBlank()) "• ${it.title} (Due: ${it.dateTime})" else "• ${it.title}"
                    }
                    "Here are the actions identified from this notice:\n$list"
                } else {
                    "Not mentioned in the notice."
                }
            }
            q.contains("who") || q.contains("authority") || q.contains("issued") || q.contains("department") || q.contains("office") -> {
                val refStr = if (document.referenceNumber.isNotBlank()) " with reference number ${document.referenceNumber}" else ""
                "This document was issued by ${document.issuingAuthority}$refStr."
            }
            q.contains("contact") || q.contains("email") || q.contains("phone") || q.contains("call") || q.contains("helpline") -> {
                val contactLines = lines.filter { line ->
                    val low = line.lowercase()
                    low.contains("@") || low.contains("phone") || low.contains("tel") ||
                        low.contains("contact") || low.contains("helpline") ||
                        Regex("""\b\d{10}\b""").containsMatchIn(line)
                }
                if (contactLines.isNotEmpty()) {
                    "Contact details in the notice:\n" + contactLines.take(3).joinToString("\n") { "• $it" }
                } else {
                    "Not mentioned in the notice."
                }
            }
            q.contains("eligib") || q.contains("criteria") || q.contains("who can") || q.contains("qualif") -> {
                val eligLines = lines.filter { line ->
                    val low = line.lowercase()
                    low.contains("eligib") || low.contains("only for") || low.contains("students of") ||
                        low.contains("final year") || low.contains("semester") || low.contains("cgpa") ||
                        low.contains("percentage") || low.contains("must have")
                }
                if (eligLines.isNotEmpty()) {
                    "Eligibility / conditions from the notice:\n" + eligLines.take(3).joinToString("\n") { "• $it" }
                } else {
                    "Not mentioned in the notice."
                }
            }
            q.contains("fee") || q.contains("cost") || q.contains("amount") || q.contains("pay") || q.contains("fine") || q.contains("penalty") || q.contains("price") -> {
                val feeLines = lines.filter { line ->
                    val lower = line.lowercase()
                    lower.contains("fee") || lower.contains("rs") || lower.contains("inr") ||
                        lower.contains("₹") || lower.contains("amount") || lower.contains("pay") ||
                        lower.contains("fine") || lower.contains("penalty")
                }
                if (feeLines.isNotEmpty()) {
                    "Payment & fee details extracted from the notice:\n" + feeLines.take(3).joinToString("\n") { "• $it" }
                } else {
                    "Not mentioned in the notice."
                }
            }
            q.contains("venue") || q.contains("where") || q.contains("location") || q.contains("room") || q.contains("hall") || q.contains("lab") -> {
                val venueLines = lines.filter { line ->
                    val lower = line.lowercase()
                    lower.contains("venue") || lower.contains("hall") || lower.contains("room") ||
                        lower.contains("lab") || lower.contains("auditorium") || lower.contains("campus") ||
                        lower.contains("block")
                }
                if (venueLines.isNotEmpty()) {
                    "Venue/Location details from the notice:\n" + venueLines.take(3).joinToString("\n") { "• $it" }
                } else {
                    "Not mentioned in the notice."
                }
            }
            q.contains("summary") || q.contains("what is this") || q.contains("about") || q.contains("explain") || q.contains("purpose") -> {
                if (LanguageManager.currentLanguage == "ta" && document.tamilExplanation.isNotBlank()) {
                    document.tamilExplanation
                } else {
                    val exp = if (document.simpleExplanation.isNotBlank()) document.simpleExplanation else document.keySummary
                    "Summary of this notice:\n$exp"
                }
            }
            q.contains("tamil") || q.contains("தமிழ்") -> {
                if (document.tamilExplanation.isNotBlank()) {
                    document.tamilExplanation
                } else {
                    "எளிய குறிப்பு: இந்த அறிவிப்பு '${document.documentTitle}' பற்றியது." +
                        if (document.primaryDeadline.isNotBlank()) " கடைசி தேதி: ${document.primaryDeadline}." else ""
                }
            }
            else -> {
                val keywords = q.replace(Regex("""[^a-z0-9\s]"""), " ")
                    .split(Regex("""\s+"""))
                    .map { it.trim() }
                    .filter { (it.length >= 3 || it in SHORT_DOMAIN_TERMS) && it !in STOP_WORDS }

                val searchable = (
                    lines +
                        document.actions.map { "${it.title}: ${it.description}" } +
                        document.requiredDocuments.map { "Required document: $it" }
                    ).distinct()

                val scored = searchable.mapNotNull { candidate ->
                    val cLow = candidate.lowercase()
                    val score = keywords.sumOf { kw ->
                        when {
                            Regex("""\b${Regex.escape(kw)}\b""").containsMatchIn(cLow) -> 3
                            cLow.contains(kw) -> 1
                            else -> 0
                        }
                    }
                    if (score > 0) candidate to score else null
                }.sortedByDescending { it.second }

                if (scored.isNotEmpty()) {
                    "From the notice:\n" + scored.take(3).joinToString("\n") { "• ${it.first}" }
                } else {
                    "Not mentioned in the notice."
                }
            }
        }
    }

    suspend fun askNoticeAi(question: String, document: NoticeAnalysisResult, userId: Int = 1): String {
        return try {
            val body = org.json.JSONObject().apply {
                put("question", question)
                put("document_title", document.documentTitle)
                put("document_text", document.rawOcrText)
                put("user_id", userId)
            }
            val (_, json) = ApiClient.postJson("ai/ask_notice.php", body)
            if (json.optBoolean("success", false) && json.has("answer")) {
                json.getString("answer")
            } else {
                answerQuestion(question, document)
            }
        } catch (_: Exception) {
            answerQuestion(question, document)
        }
    }
}
