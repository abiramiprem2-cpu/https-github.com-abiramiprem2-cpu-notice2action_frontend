package com.simats.notice2action

import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.simats.notice2action.data.*
import com.simats.notice2action.ui.theme.AppThemeManager
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SmartDocumentHubScreen(
    onBackClicked: () -> Unit,
    onOpenChartsClicked: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val user = UserSession.currentUser ?: SessionManager.getSavedUser(context)
    val userId = user?.id ?: 0

    var docTitle by remember { mutableStateOf("") }
    var extractedText by remember { mutableStateOf("") }
    var uploadedDocId by remember { mutableIntStateOf(0) }
    var isWorking by remember { mutableStateOf(false) }
    var statusMsg by remember { mutableStateOf("") }

    var classification by remember { mutableStateOf<ClassificationResult?>(null) }
    var selectedDocType by remember { mutableStateOf("") }
    var analysis by remember { mutableStateOf<MultiDocAnalysis?>(null) }

    var question by remember { mutableStateOf("") }
    var askResponse by remember { mutableStateOf<AskDocResponse?>(null) }
    var isAsking by remember { mutableStateOf(false) }

    val filePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri != null) {
            scope.launch {
                isWorking = true
                statusMsg = "Uploading file & extracting OCR text..."
                askResponse = null
                analysis = null
                val uploadRes = MultiDocumentRepository.uploadFileAndExtractOcr(context, uri, userId)
                uploadedDocId = uploadRes.optInt("document_id", 0)
                docTitle = uploadRes.optString("document_title", "Uploaded Document")
                extractedText = uploadRes.optString("extracted_text", "")

                if (extractedText.isNotBlank()) {
                    statusMsg = "Classifying document type..."
                    val cls = MultiDocumentRepository.classifyDocument(docTitle, extractedText)
                    classification = cls
                    selectedDocType = cls.docType
                    if (!cls.needsConfirmation) {
                        statusMsg = "Running ${cls.docType} analyzer..."
                        analysis = MultiDocumentRepository.analyzeDocument(
                            userId = userId,
                            documentId = uploadedDocId,
                            title = docTitle,
                            text = extractedText,
                            docType = cls.docType
                        )
                    }
                } else {
                    statusMsg = "No text extracted. You can paste/edit text below and tap Analyze."
                }
                isWorking = false
            }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Smart Multi-Doc Hub", fontWeight = FontWeight.Bold) },
                navigationIcon = {
                    IconButton(onClick = onBackClicked) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = {
                    IconButton(onClick = onOpenChartsClicked) {
                        Icon(Icons.Default.BarChart, contentDescription = "Charts & Compare")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(AppThemeManager.backgroundColor)
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Step 1: Upload PDF / Image or Paste Text
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = AppThemeManager.cardColor)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("1. Upload Any Document (PDF / Image)", fontWeight = FontWeight.Bold, fontSize = 16.sp, color = AppThemeManager.textColor)
                    Text(
                        "Supports Medical, Bank, Insurance, Education, Legal & Notices.",
                        fontSize = 13.sp,
                        color = AppThemeManager.subTextColor
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = { filePicker.launch("*/*") },
                            enabled = !isWorking,
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.UploadFile, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Pick PDF / Image")
                        }
                        OutlinedButton(
                            onClick = onOpenChartsClicked,
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.CompareArrows, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Charts & Compare")
                        }
                    }

                    if (isWorking) {
                        LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                    }
                    if (statusMsg.isNotBlank()) {
                        Text(statusMsg, fontSize = 12.sp, color = AppThemeManager.primaryColor)
                    }

                    OutlinedTextField(
                        value = docTitle,
                        onValueChange = { docTitle = it },
                        label = { Text("Document Title") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = extractedText,
                        onValueChange = { extractedText = it },
                        label = { Text("Extracted OCR Text (Editable)") },
                        minLines = 4,
                        maxLines = 8,
                        modifier = Modifier.fillMaxWidth()
                    )

                    Button(
                        onClick = {
                            if (extractedText.isBlank()) {
                                Toast.makeText(context, "Upload a file or enter text first", Toast.LENGTH_SHORT).show()
                                return@Button
                            }
                            scope.launch {
                                isWorking = true
                                statusMsg = "Classifying & analyzing..."
                                val cls = MultiDocumentRepository.classifyDocument(docTitle.ifBlank { "Document" }, extractedText)
                                classification = cls
                                if (selectedDocType.isBlank()) selectedDocType = cls.docType
                                analysis = MultiDocumentRepository.analyzeDocument(
                                    userId = userId,
                                    documentId = uploadedDocId,
                                    title = docTitle.ifBlank { "Document" },
                                    text = extractedText,
                                    docType = selectedDocType
                                )
                                statusMsg = "Analysis complete (${selectedDocType})"
                                isWorking = false
                            }
                        },
                        enabled = !isWorking,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.Default.AutoAwesome, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Classify & Analyze Document")
                    }
                }
            }

            // Step 2: AI Classification + Confirmation
            classification?.let { cls ->
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(
                        containerColor = if (cls.needsConfirmation) Color(0xFFFFFBEB) else AppThemeManager.cardColor
                    )
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                            Text("2. Document Category", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = AppThemeManager.textColor)
                            Text(
                                "${(cls.confidence * 100).toInt()}% confidence",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (cls.needsConfirmation) Color(0xFFD97706) else Color(0xFF16A34A)
                            )
                        }
                        if (cls.needsConfirmation) {
                            Text(
                                "Classification confidence is uncertain. Please confirm or tap the correct category:",
                                fontSize = 13.sp,
                                color = Color(0xFF92400E)
                            )
                        }
                        Row(
                            modifier = Modifier.horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            MultiDocumentRepository.SUPPORTED_TYPES.forEach { cat ->
                                val selected = selectedDocType == cat
                                FilterChip(
                                    selected = selected,
                                    onClick = {
                                        selectedDocType = cat
                                        scope.launch {
                                            isWorking = true
                                            analysis = MultiDocumentRepository.analyzeDocument(
                                                userId = userId,
                                                documentId = uploadedDocId,
                                                title = docTitle.ifBlank { "Document" },
                                                text = extractedText,
                                                docType = cat
                                            )
                                            isWorking = false
                                        }
                                    },
                                    label = { Text(cat) }
                                )
                            }
                        }
                    }
                }
            }

            // Step 3: Domain-Specific Insights & Actions
            analysis?.let { res ->
                if (res.ocrWarning.isNotBlank()) {
                    Card(
                        shape = RoundedCornerShape(12.dp),
                        colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF2F2))
                    ) {
                        Row(modifier = Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Warning, contentDescription = null, tint = Color(0xFFDC2626))
                            Spacer(Modifier.width(8.dp))
                            Text(res.ocrWarning, fontSize = 12.sp, color = Color(0xFF991B1B))
                        }
                    }
                }

                if (res.isSensitive) {
                    Card(
                        shape = RoundedCornerShape(12.dp),
                        colors = CardDefaults.cardColors(containerColor = Color(0xFFEFF6FF))
                    ) {
                        Row(modifier = Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Lock, contentDescription = null, tint = Color(0xFF1D4ED8))
                            Spacer(Modifier.width(8.dp))
                            Text(
                                "Sensitive ${res.docType} document: protected with privacy flag. Enable Document PIN in Profile > Settings & Privacy.",
                                fontSize = 12.sp,
                                color = Color(0xFF1E3A8A)
                            )
                        }
                    }
                }

                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = AppThemeManager.cardColor)
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("3. ${res.docType} Analysis & Insights", fontWeight = FontWeight.Bold, fontSize = 16.sp, color = AppThemeManager.textColor)
                        Text(res.summary, fontSize = 13.sp, color = AppThemeManager.textColor)

                        if (res.primaryDeadline.isNotBlank()) {
                            Text("Primary Date / Deadline: ${res.primaryDeadline}", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = Color(0xFFDC2626))
                        }

                        StructuredInsightsBlock(res.structuredInsights)

                        if (res.actions.isNotEmpty()) {
                            HorizontalDivider()
                            Text("Recommended Next Steps", fontWeight = FontWeight.Bold, fontSize = 14.sp, color = AppThemeManager.textColor)
                            res.actions.forEach { act ->
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .background(AppThemeManager.backgroundColor, RoundedCornerShape(10.dp))
                                        .padding(10.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(Icons.Default.CheckCircleOutline, contentDescription = null, tint = AppThemeManager.primaryColor, modifier = Modifier.size(18.dp))
                                    Spacer(Modifier.width(8.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(act.title, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, color = AppThemeManager.textColor)
                                        if (act.dateTime.isNotBlank()) {
                                            Text("Due: ${act.dateTime}", fontSize = 11.sp, color = AppThemeManager.subTextColor)
                                        }
                                    }
                                }
                            }
                            Button(
                                onClick = {
                                    res.actions.forEach { act ->
                                        TaskManager.addTask(context, act, res.documentTitle)
                                    }
                                    Toast.makeText(context, "Saved ${res.actions.size} action(s) to My Tasks", Toast.LENGTH_SHORT).show()
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(Icons.Default.AddTask, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("Save Next Steps to My Tasks")
                            }
                        }
                    }
                }
            }

            // Step 4: Ask Your Document (Evidence-Backed)
            if (extractedText.isNotBlank()) {
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = AppThemeManager.cardColor)
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("4. Ask Your Document (With Evidence)", fontWeight = FontWeight.Bold, fontSize = 16.sp, color = AppThemeManager.textColor)
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(
                                value = question,
                                onValueChange = { question = it },
                                placeholder = { Text("Ask about values, dates, clauses, amounts...") },
                                singleLine = true,
                                modifier = Modifier.weight(1f)
                            )
                            IconButton(
                                onClick = {
                                    if (question.isBlank()) return@IconButton
                                    scope.launch {
                                        isAsking = true
                                        askResponse = MultiDocumentRepository.askDocument(
                                            docTitle.ifBlank { "Document" },
                                            extractedText,
                                            question
                                        )
                                        isAsking = false
                                    }
                                },
                                enabled = !isAsking
                            ) {
                                Icon(Icons.AutoMirrored.Filled.Send, contentDescription = "Ask", tint = AppThemeManager.primaryColor)
                            }
                        }
                        if (isAsking) {
                            LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                        }
                        askResponse?.let { ans ->
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = if (ans.isMissingOrUncertain) Color(0xFFFFFBEB) else AppThemeManager.backgroundColor
                            ) {
                                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Text(
                                        "Confidence: ${ans.confidence.uppercase()}",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (ans.isMissingOrUncertain) Color(0xFFD97706) else Color(0xFF16A34A)
                                    )
                                    Text(ans.answer, fontSize = 13.sp, color = AppThemeManager.textColor)
                                    if (ans.evidence.isNotEmpty()) {
                                        Text("Evidence from document:", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = AppThemeManager.subTextColor)
                                        ans.evidence.forEach { ev ->
                                            Text(
                                                "Line ${ev.lineNumber}: \"${ev.quote}\"",
                                                fontSize = 11.sp,
                                                color = AppThemeManager.subTextColor
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StructuredInsightsBlock(insights: JSONObject) {
    val keys = insights.keys().asSequence().toList().filter { it != "module" }
    keys.forEach { key ->
        val valObj = insights.opt(key)
        val label = key.replace('_', ' ').replaceFirstChar { it.uppercase() }
        when (valObj) {
            is JSONArray -> {
                if (valObj.length() > 0) {
                    Text(label, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, color = AppThemeManager.primaryColor)
                    for (i in 0 until valObj.length()) {
                        val item = valObj.opt(i)
                        val lineText = if (item is JSONObject) {
                            "${item.optString("metric")}: ${item.optString("value")} (${item.optString("status")})"
                        } else {
                            item.toString()
                        }
                        Text("• $lineText", fontSize = 12.sp, color = AppThemeManager.textColor)
                    }
                }
            }
            is String -> {
                if (valObj.isNotBlank()) {
                    Text("$label: $valObj", fontSize = 12.sp, color = AppThemeManager.subTextColor)
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DocumentInsightsChartsScreen(
    onBackClicked: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val user = UserSession.currentUser ?: SessionManager.getSavedUser(context)
    val userId = user?.id ?: 0

    var analytics by remember { mutableStateOf<AnalyticsData?>(null) }
    var isLoading by remember { mutableStateOf(true) }

    val savedDocs = DocumentManager.documents
    var selectedIdxA by remember { mutableIntStateOf(0) }
    var selectedIdxB by remember { mutableIntStateOf(if (savedDocs.size > 1) 1 else 0) }
    var compareResult by remember { mutableStateOf<JSONObject?>(null) }
    var isComparing by remember { mutableStateOf(false) }

    LaunchedEffect(userId) {
        isLoading = true
        analytics = MultiDocumentRepository.fetchAnalytics(userId)
        isLoading = false
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Document Charts & Compare", fontWeight = FontWeight.Bold) },
                navigationIcon = {
                    IconButton(onClick = onBackClicked) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(AppThemeManager.backgroundColor)
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            if (isLoading) {
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
            }

            analytics?.let { data ->
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StatMiniCard("Documents", data.totalDocuments.toString(), Modifier.weight(1f))
                    StatMiniCard("Sensitive", data.sensitiveDocuments.toString(), Modifier.weight(1f))
                    StatMiniCard("Tasks Done", "${data.completionRate}%", Modifier.weight(1f))
                }

                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = AppThemeManager.cardColor)
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Documents by Category", fontWeight = FontWeight.Bold, fontSize = 16.sp, color = AppThemeManager.textColor)
                        val maxCount = (data.categoryCounts.maxOfOrNull { it.second } ?: 1).coerceAtLeast(1)
                        if (data.categoryCounts.isEmpty()) {
                            Text("No documents recorded yet.", fontSize = 13.sp, color = AppThemeManager.subTextColor)
                        } else {
                            data.categoryCounts.forEach { (cat, cnt) ->
                                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                        Text(cat, fontSize = 13.sp, fontWeight = FontWeight.Medium, color = AppThemeManager.textColor)
                                        Text("$cnt", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = AppThemeManager.primaryColor)
                                    }
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height(10.dp)
                                            .clip(RoundedCornerShape(5.dp))
                                            .background(Color(0xFFE5E7EB))
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .fillMaxWidth(cnt.toFloat() / maxCount.toFloat())
                                                .fillMaxHeight()
                                                .clip(RoundedCornerShape(5.dp))
                                                .background(AppThemeManager.primaryColor)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Document Comparison Section
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = AppThemeManager.cardColor)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Compare Previous Documents", fontWeight = FontWeight.Bold, fontSize = 16.sp, color = AppThemeManager.textColor)
                    if (savedDocs.size < 2) {
                        Text("Upload at least 2 documents to compare differences, amounts, and dates.", fontSize = 13.sp, color = AppThemeManager.subTextColor)
                    } else {
                        Text("Select Document A:", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = AppThemeManager.subTextColor)
                        Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            savedDocs.forEachIndexed { idx, d ->
                                FilterChip(
                                    selected = selectedIdxA == idx,
                                    onClick = { selectedIdxA = idx },
                                    label = { Text(d.documentTitle.take(20)) }
                                )
                            }
                        }
                        Text("Select Document B:", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = AppThemeManager.subTextColor)
                        Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            savedDocs.forEachIndexed { idx, d ->
                                FilterChip(
                                    selected = selectedIdxB == idx,
                                    onClick = { selectedIdxB = idx },
                                    label = { Text(d.documentTitle.take(20)) }
                                )
                            }
                        }
                        Button(
                            onClick = {
                                val a = savedDocs.getOrNull(selectedIdxA) ?: return@Button
                                val b = savedDocs.getOrNull(selectedIdxB) ?: return@Button
                                scope.launch {
                                    isComparing = true
                                    compareResult = MultiDocumentRepository.compareDocuments(
                                        a.documentTitle, a.rawOcrText,
                                        b.documentTitle, b.rawOcrText
                                    )
                                    isComparing = false
                                }
                            },
                            enabled = !isComparing,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(if (isComparing) "Comparing..." else "Compare Selected Documents")
                        }

                        compareResult?.let { cmp ->
                            if (cmp.optBoolean("success", false)) {
                                Text(cmp.optString("summary", ""), fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = AppThemeManager.textColor)
                                val added = cmp.optJSONArray("added_or_changed_in_b") ?: JSONArray()
                                if (added.length() > 0) {
                                    Text("New / Changed in ${cmp.optString("doc_b_title")}:", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color(0xFF16A34A))
                                    for (i in 0 until added.length()) {
                                        Text("• ${added.optString(i)}", fontSize = 12.sp, color = AppThemeManager.textColor)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StatMiniCard(title: String, value: String, modifier: Modifier = Modifier) {
    Card(
        modifier = modifier,
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = AppThemeManager.cardColor)
    ) {
        Column(modifier = Modifier.padding(12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(value, fontSize = 20.sp, fontWeight = FontWeight.Bold, color = AppThemeManager.primaryColor)
            Text(title, fontSize = 12.sp, color = AppThemeManager.subTextColor)
        }
    }
}
