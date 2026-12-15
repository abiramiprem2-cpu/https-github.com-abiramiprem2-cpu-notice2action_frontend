package com.simats.notice2action

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material.icons.automirrored.filled.Assignment
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.automirrored.filled.Help
import com.simats.notice2action.data.AppStrings
import com.simats.notice2action.data.DocumentAnalysisSession
import com.simats.notice2action.data.ActionTask
import com.simats.notice2action.data.NoticeAnalysisResult
import com.simats.notice2action.data.ReminderManager
import com.simats.notice2action.data.AuthRepository
import com.simats.notice2action.data.SessionManager
import com.simats.notice2action.data.DocumentManager
import com.simats.notice2action.data.TaskManager
import com.simats.notice2action.data.IntentUtils
import androidx.compose.ui.platform.LocalContext
import com.simats.notice2action.data.UserSession
import com.simats.notice2action.ui.theme.AppThemeManager

import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun DashboardScreen(
    user: com.simats.notice2action.data.User? = null,
    onScanDocumentClicked: () -> Unit,
    onUploadDocumentClicked: () -> Unit,
    onProfileClicked: () -> Unit,
    onMenuClicked: () -> Unit,
    onRemindersClicked: () -> Unit = {},
    onMyDocumentsClicked: () -> Unit = {},
    onTasksClicked: () -> Unit = {},
    onCalendarClicked: () -> Unit = {},
    onVoiceAssistantClicked: () -> Unit = {},
    onMultiDocHubClicked: () -> Unit = {},
    onDocumentChartsClicked: () -> Unit = {}
) {
    val context = LocalContext.current
    val savedUser = remember { SessionManager.getSavedUser(context) }
    var currentUser by remember { mutableStateOf(user ?: UserSession.currentUser ?: savedUser) }
    var recentDocToDelete by remember { mutableStateOf<NoticeAnalysisResult?>(null) }

    LaunchedEffect(user, UserSession.currentUser) {
        val resolved = user ?: UserSession.currentUser ?: SessionManager.getSavedUser(context)
        if (resolved != null) {
            currentUser = resolved
            if (UserSession.currentUser == null) {
                UserSession.currentUser = resolved
            }
        }
    }

    // Automatically load & refresh user profile from SessionManager / Backend
    LaunchedEffect(Unit) {
        val targetId = currentUser?.id ?: SessionManager.getSavedUser(context)?.id
        targetId?.let { id ->
            try {
                val res = AuthRepository.fetchProfile(id)
                res.onSuccess { freshUser ->
                    currentUser = freshUser
                    UserSession.currentUser = freshUser
                    val pass = SessionManager.getSavedPassword(context)
                    SessionManager.saveSession(context, freshUser, pass)
                }
            } catch (_: Exception) {}
            // Sync all offline notices, tasks, reminders in background
            try {
                com.simats.notice2action.data.SyncManager.syncAll(context, id)
            } catch (_: Exception) {}
        }
    }

    val activeUser = currentUser ?: UserSession.currentUser ?: savedUser
    val displayName = remember(activeUser, UserSession.currentUser) {
        val u = activeUser ?: UserSession.currentUser ?: SessionManager.getSavedUser(context)
        u?.name?.trim()?.ifBlank { null }
            ?: u?.email?.substringBefore("@")?.replaceFirstChar { it.uppercase() }
            ?: SessionManager.getSavedEmail(context).substringBefore("@").replaceFirstChar { it.uppercase() }.ifBlank { "User" }
    }
    val displayEmail = remember(activeUser, UserSession.currentUser) {
        val u = activeUser ?: UserSession.currentUser ?: SessionManager.getSavedUser(context)
        u?.email?.trim()?.ifBlank { null }
            ?: SessionManager.getSavedEmail(context).ifBlank { "Logged in" }
    }
    val displayImagePath = remember(activeUser, UserSession.currentUser) {
        val u = activeUser ?: UserSession.currentUser ?: SessionManager.getSavedUser(context)
        u?.imagePath
    }

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = AppThemeManager.backgroundColor
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
        ) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .verticalScroll(rememberScrollState())
                    .padding(20.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.weight(1f)
                    ) {
                        Notice2ActionLogo(
                            size = 38.dp,
                            isRound = false,
                            showGlow = false
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Column {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    text = "Notice",
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = AppThemeManager.textColor
                                )
                                Text(
                                    text = "2",
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.Black,
                                    color = Color(0xFF2563EB)
                                )
                                Text(
                                    text = "Action",
                                    fontSize = 16.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = AppThemeManager.textColor
                                )
                            }
                            Text(
                                text = "${AppStrings.get("dash_good_morning")}, $displayName",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                color = AppThemeManager.subTextColor,
                                maxLines = 1
                            )
                        }
                    }

                    IconButton(
                        onClick = onMenuClicked,
                        modifier = Modifier.size(36.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Menu,
                            contentDescription = "Menu",
                            tint = Color(0xFF2563EB),
                            modifier = Modifier.size(24.dp)
                        )
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onProfileClicked() },
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = displayName,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold,
                            color = AppThemeManager.textColor
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = displayEmail,
                            fontSize = 12.sp,
                            color = AppThemeManager.subTextColor
                        )
                    }

                    UserAvatar(
                        name = displayName,
                        imagePath = displayImagePath,
                        size = 42.dp,
                        fontSize = 18.sp
                    )
                }

                Spacer(modifier = Modifier.height(16.dp))

                // Daily AI Briefing, Action Priorities & Streak System
                DailyAiBriefingCard(
                    onViewTasksClicked = onTasksClicked,
                    onScanNoticeClicked = onScanDocumentClicked
                )

                Spacer(modifier = Modifier.height(16.dp))

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(AppThemeManager.accentSurfaceColor, RoundedCornerShape(20.dp))
                        .padding(20.dp)
                ) {
                    Column {
                        Text(
                            text = AppStrings.get("dash_banner_title"),
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Bold,
                            color = AppThemeManager.textColor,
                            lineHeight = 24.sp
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = AppStrings.get("dash_banner_sub"),
                            fontSize = 13.sp,
                            color = AppThemeManager.subTextColor
                        )
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                // AI Voice Assistant Card
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .shadow(2.dp, RoundedCornerShape(16.dp))
                        .background(
                            Brush.horizontalGradient(
                                colors = listOf(Color(0xFF2563EB), Color(0xFF4F46E5))
                            ),
                            RoundedCornerShape(16.dp)
                        )
                        .clickable { onVoiceAssistantClicked() }
                        .padding(16.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .background(Color.White.copy(alpha = 0.2f), CircleShape),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Default.Mic, contentDescription = "Voice", tint = Color.White, modifier = Modifier.size(20.dp))
                            }
                            Spacer(modifier = Modifier.width(12.dp))
                            Column {
                                Text(
                                    text = "AI Voice Assistant",
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White
                                )
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = "Tap to speak or control Notice2Action",
                                    fontSize = 11.sp,
                                    color = Color.White.copy(alpha = 0.85f)
                                )
                            }
                        }

                        Box(
                            modifier = Modifier
                                .background(Color.White.copy(alpha = 0.25f), RoundedCornerShape(12.dp))
                                .padding(horizontal = 10.dp, vertical = 6.dp)
                        ) {
                            Text(
                                text = "Speak",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(90.dp)
                            .background(Color(0xFF2563EB), RoundedCornerShape(16.dp))
                            .clickable { onScanDocumentClicked() }
                            .padding(16.dp),
                        contentAlignment = Alignment.BottomStart
                    ) {
                        Column {
                            Icon(
                                imageVector = Icons.Default.PhotoCamera,
                                contentDescription = AppStrings.get("dash_scan_document"),
                                tint = Color.White,
                                modifier = Modifier.size(22.dp)
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(
                                text = AppStrings.get("dash_scan_document"),
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                        }
                    }

                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(90.dp)
                            .shadow(2.dp, RoundedCornerShape(16.dp))
                            .background(AppThemeManager.cardColor, RoundedCornerShape(16.dp))
                            .clickable { onUploadDocumentClicked() }
                            .padding(16.dp),
                        contentAlignment = Alignment.BottomStart
                    ) {
                        Column {
                            Icon(
                                imageVector = Icons.Default.UploadFile,
                                contentDescription = AppStrings.get("dash_upload_document"),
                                tint = AppThemeManager.primaryColor,
                                modifier = Modifier.size(22.dp)
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(
                                text = AppStrings.get("dash_upload_document"),
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                color = AppThemeManager.textColor
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                // Additive Multi-Document AI Hub & Charts Quick Access
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .weight(1.4f)
                            .shadow(2.dp, RoundedCornerShape(14.dp))
                            .background(Color(0xFF0F766E), RoundedCornerShape(14.dp))
                            .clickable { onMultiDocHubClicked() }
                            .padding(horizontal = 14.dp, vertical = 12.dp)
                    ) {
                        Column {
                            Text(
                                text = "Smart Multi-Doc AI",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                            Text(
                                text = "Medical • Bank • Insurance • Legal",
                                fontSize = 10.sp,
                                color = Color.White.copy(alpha = 0.85f)
                            )
                        }
                    }
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .shadow(2.dp, RoundedCornerShape(14.dp))
                            .background(AppThemeManager.cardColor, RoundedCornerShape(14.dp))
                            .clickable { onDocumentChartsClicked() }
                            .padding(horizontal = 14.dp, vertical = 12.dp)
                    ) {
                        Column {
                            Text(
                                text = "Charts & Compare",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                color = AppThemeManager.textColor
                            )
                            Text(
                                text = "Insights & History",
                                fontSize = 10.sp,
                                color = AppThemeManager.subTextColor
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    val allDocs = DocumentManager.documents
                    val pendingTasks = TaskManager.getPendingTasks()
                    val docsProcessedCount = allDocs.size
                    val upcomingActionsCount = pendingTasks.size
                    Column(modifier = Modifier.weight(1f).clickable { onMyDocumentsClicked() }) {
                        Text(
                            text = docsProcessedCount.toString(),
                            fontSize = 24.sp,
                            fontWeight = FontWeight.Bold,
                            color = AppThemeManager.textColor
                        )
                        Text(
                            text = AppStrings.get("dash_docs_processed"),
                            fontSize = 11.sp,
                            color = AppThemeManager.subTextColor
                        )
                    }
                    Column(modifier = Modifier.weight(1f).clickable { onTasksClicked() }) {
                        Text(
                            text = upcomingActionsCount.toString(),
                            fontSize = 24.sp,
                            fontWeight = FontWeight.Bold,
                            color = AppThemeManager.textColor
                        )
                        Text(
                            text = AppStrings.get("dash_upcoming_actions"),
                            fontSize = 11.sp,
                            color = AppThemeManager.subTextColor
                        )
                    }
                }

                Spacer(modifier = Modifier.height(20.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = AppStrings.get("dash_recent_docs"),
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppThemeManager.textColor
                    )
                    Text(
                        text = AppStrings.get("dash_view_all"),
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = AppThemeManager.primaryColor,
                        modifier = Modifier.clickable { onMyDocumentsClicked() }
                    )
                }

                Spacer(modifier = Modifier.height(10.dp))

                val allDocs = DocumentManager.documents
                if (allDocs.isEmpty()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .shadow(1.dp, RoundedCornerShape(16.dp))
                            .background(AppThemeManager.cardColor, RoundedCornerShape(16.dp))
                            .clickable { onUploadDocumentClicked() }
                            .padding(14.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .background(AppThemeManager.accentSurfaceColor, RoundedCornerShape(10.dp)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Description,
                                    contentDescription = null,
                                    tint = AppThemeManager.primaryColor,
                                    modifier = Modifier.size(22.dp)
                                )
                            }
                            Spacer(modifier = Modifier.width(12.dp))
                            Column {
                                Text(
                                    text = "No Recent Documents",
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = AppThemeManager.textColor
                                )
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = "Upload or scan a notice document to get started.",
                                    fontSize = 11.sp,
                                    color = AppThemeManager.subTextColor
                                )
                            }
                        }
                    }
                } else {
                    allDocs.take(2).forEach { doc ->
                        val (completed, total) = TaskManager.getProgressForDocument(doc.documentTitle)
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .shadow(2.dp, RoundedCornerShape(16.dp))
                                .background(AppThemeManager.cardColor, RoundedCornerShape(16.dp))
                                .clickable {
                                    DocumentAnalysisSession.activeResult = doc
                                    onMyDocumentsClicked()
                                }
                                .padding(14.dp)
                        ) {
                            Column {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                                        Box(
                                            modifier = Modifier
                                                .size(40.dp)
                                                .background(AppThemeManager.accentSurfaceColor, RoundedCornerShape(10.dp)),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(
                                                imageVector = Icons.Default.Description,
                                                contentDescription = null,
                                                tint = AppThemeManager.primaryColor,
                                                modifier = Modifier.size(22.dp)
                                            )
                                        }
                                        Spacer(modifier = Modifier.width(12.dp))
                                        Column {
                                            Text(
                                                text = doc.documentTitle,
                                                fontSize = 14.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = AppThemeManager.textColor,
                                                maxLines = 1
                                            )
                                            Spacer(modifier = Modifier.height(2.dp))
                                            Text(
                                                text = "🏛 ${doc.issuingAuthority} • ${doc.category}",
                                                fontSize = 11.sp,
                                                color = AppThemeManager.subTextColor,
                                                maxLines = 1
                                            )
                                        }
                                    }

                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        IconButton(
                                            onClick = { recentDocToDelete = doc },
                                            modifier = Modifier.size(32.dp)
                                        ) {
                                            Icon(
                                                imageVector = Icons.Default.Delete,
                                                contentDescription = "Delete document",
                                                tint = Color(0xFFEF4444),
                                                modifier = Modifier.size(18.dp)
                                            )
                                        }
                                        Icon(
                                            imageVector = Icons.Default.ChevronRight,
                                            contentDescription = null,
                                            tint = Color(0xFF94A3B8),
                                            modifier = Modifier.size(20.dp)
                                        )
                                    }
                                }

                                Spacer(modifier = Modifier.height(10.dp))

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    if (doc.primaryDeadline.isNotBlank()) {
                                        Box(
                                            modifier = Modifier
                                                .background(Color(0xFFFEF3C7), RoundedCornerShape(8.dp))
                                                .padding(horizontal = 8.dp, vertical = 4.dp)
                                        ) {
                                            Text(
                                                text = "Due: ${doc.primaryDeadline}",
                                                fontSize = 10.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = Color(0xFFD97706)
                                            )
                                        }
                                    } else {
                                        Text(
                                            text = "No deadline in file",
                                            fontSize = 10.sp,
                                            color = Color(0xFF94A3B8)
                                        )
                                    }
                                    Text(
                                        text = "$completed/$total actions done",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = if (completed >= total) Color(0xFF16A34A) else Color(0xFF2563EB)
                                    )
                                }
                            }
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                    }

                    if (recentDocToDelete != null) {
                        val docTitle = recentDocToDelete!!.documentTitle
                        AlertDialog(
                            onDismissRequest = { recentDocToDelete = null },
                            title = { Text("Delete Notice", fontWeight = FontWeight.Bold) },
                            text = { Text("Delete \"$docTitle\"? It will be permanently removed from Recent Documents, My Documents, and associated tasks.") },
                            confirmButton = {
                                TextButton(
                                    onClick = {
                                        DocumentManager.deleteDocument(context, docTitle)
                                        recentDocToDelete = null
                                    }
                                ) {
                                    Text("Delete", color = Color(0xFFEF4444), fontWeight = FontWeight.Bold)
                                }
                            },
                            dismissButton = {
                                TextButton(onClick = { recentDocToDelete = null }) {
                                    Text("Cancel")
                                }
                            }
                        )
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                Text(
                    text = AppStrings.get("dash_upcoming_deadlines"),
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppThemeManager.textColor
                )

                Spacer(modifier = Modifier.height(10.dp))

                val upcomingTasks = TaskManager.getPendingTasks()
                if (upcomingTasks.isEmpty()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .shadow(1.dp, RoundedCornerShape(16.dp))
                            .background(AppThemeManager.cardColor, RoundedCornerShape(16.dp))
                            .clickable { onTasksClicked() }
                            .padding(14.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(36.dp)
                                    .background(AppThemeManager.accentSurfaceColor, CircleShape),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Default.CalendarToday, contentDescription = null, tint = AppThemeManager.primaryColor, modifier = Modifier.size(18.dp))
                            }
                            Spacer(modifier = Modifier.width(12.dp))
                            Column {
                                val hasAnyActivity = allDocs.isNotEmpty() || TaskManager.tasks.isNotEmpty()
                                Text(
                                    text = if (hasAnyActivity) "All Tasks Completed! 🎉" else "No Upcoming Deadlines",
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = AppThemeManager.textColor
                                )
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = if (hasAnyActivity) "No pending actions. You are completely up to date." else "Upload or scan a document to extract deadlines and tasks.",
                                    fontSize = 11.sp,
                                    color = AppThemeManager.subTextColor
                                )
                            }
                        }
                    }
                } else {
                    upcomingTasks.take(2).forEach { task ->
                        val (priorityBg, priorityTextColor) = when {
                            task.priorityText.equals("High", ignoreCase = true) -> Pair(Color(0xFFFEE2E2), Color(0xFFDC2626))
                            task.priorityText.equals("Low", ignoreCase = true) -> Pair(Color(0xFFDCFCE7), Color(0xFF16A34A))
                            else -> Pair(Color(0xFFFEF3C7), Color(0xFFD97706))
                        }

                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .shadow(2.dp, RoundedCornerShape(16.dp))
                                .background(AppThemeManager.cardColor, RoundedCornerShape(16.dp))
                                .clickable {
                                    DocumentAnalysisSession.selectedTask = task
                                    onTasksClicked()
                                }
                                .padding(14.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                                    Box(
                                        modifier = Modifier
                                            .size(36.dp)
                                            .background(AppThemeManager.accentSurfaceColor, CircleShape),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(Icons.Default.CalendarToday, contentDescription = null, tint = AppThemeManager.primaryColor, modifier = Modifier.size(18.dp))
                                    }
                                    Spacer(modifier = Modifier.width(12.dp))
                                    Column {
                                        Text(
                                            text = task.title,
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = AppThemeManager.textColor,
                                            maxLines = 1
                                        )
                                        Spacer(modifier = Modifier.height(2.dp))
                                        Text(
                                            text = task.documentTitle,
                                            fontSize = 11.sp,
                                            color = AppThemeManager.subTextColor,
                                            maxLines = 1
                                        )
                                        if (task.dateTime.isNotBlank()) {
                                            Spacer(modifier = Modifier.height(4.dp))
                                            Row(verticalAlignment = Alignment.CenterVertically) {
                                                Icon(
                                                    imageVector = Icons.Default.Event,
                                                    contentDescription = null,
                                                    tint = AppThemeManager.subTextColor,
                                                    modifier = Modifier.size(12.dp)
                                                )
                                                Spacer(modifier = Modifier.width(4.dp))
                                                Text(
                                                    text = task.dateTime,
                                                    fontSize = 10.sp,
                                                    color = AppThemeManager.subTextColor
                                                )
                                            }
                                        }
                                    }
                                }

                                Column(horizontalAlignment = Alignment.End) {
                                    Box(
                                        modifier = Modifier
                                            .background(priorityBg, RoundedCornerShape(8.dp))
                                            .padding(horizontal = 8.dp, vertical = 2.dp)
                                    ) {
                                        Text(
                                            text = task.priorityText,
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = priorityTextColor
                                        )
                                    }
                                    Spacer(modifier = Modifier.height(8.dp))
                                    Icon(
                                        imageVector = Icons.Default.ChevronRight,
                                        contentDescription = null,
                                        tint = Color(0xFF94A3B8),
                                        modifier = Modifier.size(16.dp)
                                    )
                                }
                            }
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                    }
                }
            }

            AppBottomBar(
                currentTab = BottomNavTab.HOME,
                onHomeClicked = { },
                onTasksClicked = onTasksClicked,
                onRemindersClicked = onRemindersClicked,
                onProfileClicked = onProfileClicked
            )
        }
    }
}

@Composable
fun NavigationDrawerScreen(
    user: com.simats.notice2action.data.User? = null,
    onClose: () -> Unit,
    onHome: () -> Unit,
    onLogout: () -> Unit,
    onRemindersClicked: () -> Unit = {},
    onCalendarClicked: () -> Unit = {},
    onMyDocumentsClicked: () -> Unit = {},
    onGroupsClicked: () -> Unit = {},
    onSettingsClicked: () -> Unit = {},
    onHelpClicked: () -> Unit = {},
    onTasksClicked: () -> Unit = {}
) {
    val context = LocalContext.current
    var showLogoutDialog by remember { mutableStateOf(false) }
    val savedUser = remember { SessionManager.getSavedUser(context) }
    val resolvedUser = user ?: UserSession.currentUser ?: savedUser

    val drawerName = remember(resolvedUser, UserSession.currentUser) {
        val u = resolvedUser ?: UserSession.currentUser ?: SessionManager.getSavedUser(context)
        u?.name?.trim()?.ifBlank { null }
            ?: u?.email?.substringBefore("@")?.replaceFirstChar { it.uppercase() }
            ?: SessionManager.getSavedEmail(context).substringBefore("@").replaceFirstChar { it.uppercase() }.ifBlank { "User" }
    }
    val drawerEmail = remember(resolvedUser, UserSession.currentUser) {
        val u = resolvedUser ?: UserSession.currentUser ?: SessionManager.getSavedUser(context)
        u?.email?.trim()?.ifBlank { null }
            ?: SessionManager.getSavedEmail(context).ifBlank { "" }
    }
    val drawerImagePath = remember(resolvedUser, UserSession.currentUser) {
        val u = resolvedUser ?: UserSession.currentUser ?: SessionManager.getSavedUser(context)
        u?.imagePath
    }

    Surface(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = 0.5f))
            .clickable { onClose() },
        color = Color.Transparent
    ) {
        Box(modifier = Modifier.fillMaxSize()) {
            Surface(
                modifier = Modifier
                    .fillMaxHeight()
                    .fillMaxWidth(0.82f)
                    .clickable(enabled = false) {},
                color = AppThemeManager.cardColor,
                shape = RoundedCornerShape(topEnd = 24.dp, bottomEnd = 24.dp),
                tonalElevation = 8.dp
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .statusBarsPadding()
                        .navigationBarsPadding()
                        .padding(24.dp),
                    verticalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Notice2ActionBrandingHeader(
                                logoSize = 34.dp,
                                titleSize = 15,
                                subtitle = "Document Workspace",
                                isLightMode = !AppThemeManager.isDark
                            )
                            IconButton(
                                onClick = onClose,
                                modifier = Modifier.size(28.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Close,
                                    contentDescription = "Close",
                                    tint = AppThemeManager.subTextColor,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(16.dp))

                        UserAvatar(
                            name = drawerName,
                            imagePath = drawerImagePath,
                            size = 54.dp,
                            fontSize = 22.sp
                        )

                        Spacer(modifier = Modifier.height(12.dp))

                        Text(
                            text = drawerName,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                            color = AppThemeManager.textColor
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = drawerEmail,
                            fontSize = 12.sp,
                            color = AppThemeManager.subTextColor
                        )

                        Spacer(modifier = Modifier.height(24.dp))
                        HorizontalDivider(color = AppThemeManager.borderColor)
                        Spacer(modifier = Modifier.height(16.dp))

                        val menuItems = listOf(
                            Triple(Icons.Default.Home, "menu_home", onHome),
                            Triple(Icons.Default.Description, "menu_documents", onMyDocumentsClicked),
                            Triple(Icons.AutoMirrored.Filled.Assignment, "menu_tasks", onTasksClicked),
                            Triple(Icons.Default.Notifications, "menu_reminders", onRemindersClicked),
                            Triple(Icons.Default.Settings, "menu_settings", onSettingsClicked),
                            Triple(Icons.AutoMirrored.Filled.Help, "menu_help", onHelpClicked)
                        )

                        menuItems.forEach { (iconVector, stringKey, clickAction) ->
                            val title = AppStrings.get(stringKey)
                            val isSelected = stringKey == "menu_home"
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(if (isSelected) AppThemeManager.accentSurfaceColor else Color.Transparent)
                                    .clickable {
                                        clickAction()
                                    }
                                    .padding(horizontal = 12.dp, vertical = 12.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    imageVector = iconVector,
                                    contentDescription = title,
                                    tint = if (isSelected) AppThemeManager.primaryColor else AppThemeManager.subTextColor,
                                    modifier = Modifier.size(20.dp)
                                )
                                Spacer(modifier = Modifier.width(14.dp))
                                Text(
                                    text = title,
                                    fontSize = 14.sp,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                    color = if (isSelected) AppThemeManager.primaryColor else AppThemeManager.textColor
                                )
                            }
                            Spacer(modifier = Modifier.height(4.dp))
                        }

                        Spacer(modifier = Modifier.height(8.dp))
                        HorizontalDivider(color = AppThemeManager.borderColor)
                        Spacer(modifier = Modifier.height(12.dp))

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .clickable { showLogoutDialog = true }
                                .padding(horizontal = 12.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ExitToApp,
                                contentDescription = AppStrings.get("menu_logout"),
                                tint = Color(0xFFDC2626),
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(14.dp))
                            Text(
                                text = AppStrings.get("menu_logout"),
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFFDC2626)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(16.dp))

                    Column {
                        Text(
                            text = "Notice2Action",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = AppThemeManager.textColor
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = AppStrings.get("dash_banner_sub"),
                            fontSize = 11.sp,
                            color = AppThemeManager.subTextColor
                        )
                        Text(
                            text = "Personal workspace • v1.0.0",
                            fontSize = 10.sp,
                            color = AppThemeManager.subTextColor.copy(alpha = 0.75f)
                        )
                    }
                }
            }
        }
    }

    if (showLogoutDialog) {
        AlertDialog(
            onDismissRequest = { showLogoutDialog = false },
            title = {
                Text(
                    text = "Logout of Notice2Action?",
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppThemeManager.textColor
                )
            },
            text = {
                Text(
                    text = "Are you sure you want to log out of your workspace account?",
                    fontSize = 13.sp,
                    color = AppThemeManager.subTextColor
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showLogoutDialog = false
                        UserSession.clear()
                        SessionManager.logout(context)
                        onLogout()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDC2626)),
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Text(text = "Logout", color = Color.White, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showLogoutDialog = false }) {
                    Text(text = "Cancel", color = AppThemeManager.subTextColor)
                }
            },
            containerColor = AppThemeManager.cardColor,
            shape = RoundedCornerShape(16.dp)
        )
    }
}
