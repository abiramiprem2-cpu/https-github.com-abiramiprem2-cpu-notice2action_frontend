package com.simats.notice2action

import com.simats.notice2action.data.DocumentAnalysisSession
import com.simats.notice2action.data.NoticeAiAssistant
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DocumentAnalysisEndToEndTest {

    @Test
    fun richNotice_extractsTitleSummaryDeadlinesDocumentsAndTasks() {
        val sampleNotice = """
            Office of the Controller of Examinations
            Northbridge University
            Ref: NU/EXAM/2026-41
            Subject: Semester VI Examination Registration & Fee Payment
            All final-year students are hereby informed to submit the filled application form on or before 25 Dec 2026 at 5:00 PM.
            Students must pay the examination fee of Rs. 1500/- before 20 Dec 2026.
            Bring your Aadhaar ID Proof, Passport Size Photograph, and Fee Receipt for verification.
        """.trimIndent()

        val result = DocumentAnalysisSession.synthesizeAnalysis(sampleNotice, "scan_001.jpg")

        assertTrue(result.documentTitle.contains("Semester VI Examination", ignoreCase = true))
        assertTrue(result.issuingAuthority.contains("Controller of Examinations", ignoreCase = true))
        assertEquals("NU/EXAM/2026-41", result.referenceNumber)
        assertTrue(result.primaryDeadline.contains("25 Dec 2026"))
        assertTrue(result.simpleExplanation.isNotBlank())
        assertTrue(result.actions.isNotEmpty())
        assertTrue(result.requiredDocuments.any { it.contains("ID Proof", ignoreCase = true) })
        assertTrue(result.requiredDocuments.any { it.contains("Photograph", ignoreCase = true) })
        assertTrue(result.requiredDocuments.any { it.contains("Receipt", ignoreCase = true) })

        val feeAnswer = NoticeAiAssistant.answerQuestion("What is the fee?", result)
        assertTrue(feeAnswer.contains("1500"))

        val docsAnswer = NoticeAiAssistant.answerQuestion("What documents should I bring?", result)
        assertTrue(docsAnswer.contains("ID Proof", ignoreCase = true))

        val freeFormAnswer = NoticeAiAssistant.answerQuestion("Is this for final year students?", result)
        assertTrue(freeFormAnswer.contains("final-year", ignoreCase = true))

        val missingAnswer = NoticeAiAssistant.answerQuestion("Is parking free?", result)
        assertEquals("Not mentioned in the notice.", missingAnswer)
    }

    @Test
    fun noticeWithoutDatesOrDocuments_doesNotInventInformation() {
        val minimalNotice = """
            Department of Computer Science
            Subject: General Conduct Guidelines
            Students are advised to maintain silence and keep equipment clean at all times.
        """.trimIndent()

        val result = DocumentAnalysisSession.synthesizeAnalysis(minimalNotice, "lab.jpg")

        assertEquals("", result.primaryDeadline)
        assertEquals("", result.daysRemaining)
        assertEquals("", result.referenceNumber)
        assertTrue(result.requiredDocuments.isEmpty())
        assertEquals("Not mentioned in the notice.", NoticeAiAssistant.answerQuestion("What is the deadline?", result))
        assertEquals("Not mentioned in the notice.", NoticeAiAssistant.answerQuestion("What is the fee?", result))
        assertEquals("Not mentioned in the notice.", NoticeAiAssistant.answerQuestion("Where is the venue?", result))
    }

    @Test
    fun pastDeadline_isIdentifiedAsExpired() {
        val expiredNotice = """
            Registrar Office
            Subject: Old Library Clearance Notice
            Submit clearance form on or before 10 Jan 2020.
        """.trimIndent()

        val result = DocumentAnalysisSession.synthesizeAnalysis(expiredNotice, "old.pdf")
        assertEquals("Past deadline", result.daysRemaining)
    }

    @Test
    fun emptyOcrText_doesNotInventSummaryOrTasks() {
        val result = DocumentAnalysisSession.synthesizeAnalysis("", "blurry_photo.jpg")
        assertTrue(result.simpleExplanation.contains("Not mentioned in the notice"))
        assertTrue(result.actions.isEmpty())
        assertFalse(result.primaryDeadline.isNotBlank())
    }

    @Test
    fun longReport_simplifiesIntoSimpleNoteAndExtractsNonDeadlineActions() {
        val fillerPages = (1..12).joinToString("\n") { p ->
            "Page $p\nSection $p observations: Routine laboratory parameters remained within standard reference ranges during observation."
        }
        val longReport = """
            City Diagnostic Hospital
            Subject: Annual Health & Metabolic Screening Report
            $fillerPages
            Impression: Blood glucose levels are elevated above normal range.
            Patients are hereby informed that fasting blood glucose test is recommended for confirmation.
            Get a repeat HbA1c blood test and consult your physician for dietary guidance.
            Follow-up review is advised after 2 weeks.
        """.trimIndent()

        val result = DocumentAnalysisSession.synthesizeAnalysis(longReport, "health_report_12pages.pdf")

        assertEquals("Medical & Lab Report", result.category)
        assertTrue(result.simpleExplanation.startsWith("Simple Note"))
        assertTrue(result.simpleExplanation.contains("•"))
        assertTrue(result.simpleExplanation.contains("glucose", ignoreCase = true))
        assertFalse(result.simpleExplanation.contains("hereby informed", ignoreCase = true))
        assertTrue(result.actions.any { it.description.contains("blood test", ignoreCase = true) })
        assertTrue(result.actions.any { it.description.contains("Follow-up", ignoreCase = true) || it.description.contains("consult", ignoreCase = true) })
        assertTrue(result.tamilExplanation.contains("எளிய குறிப்பு"))
        assertTrue(result.tamilExplanation.contains("இரத்த"))
        assertTrue(result.tamilActions.any { it.contains("இரத்தப் பரிசோதனை") || it.contains("மருத்துவரை அணுகவும்") })
    }
}
