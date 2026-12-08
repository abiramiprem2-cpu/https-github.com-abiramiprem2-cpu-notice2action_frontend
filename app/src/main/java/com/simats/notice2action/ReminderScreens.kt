package com.simats.notice2action

import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import com.simats.notice2action.data.NotificationHelper
import com.simats.notice2action.data.AppStrings

import androidx.compose.ui.platform.LocalContext
import androidx.compose.runtime.*
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

import androidx.compose.material.icons.filled.Add
import android.widget.Toast
import java.util.Calendar
import java.util.Date
import java.text.SimpleDateFormat
import java.util.Locale
import com.simats.notice2action.data.ReminderManager
import com.simats.notice2action.data.ReminderItemModel
import com.simats.notice2action.ui.theme.AppThemeManager

@Composable
fun RemindersScreen(
    onHomeClicked: () -> Unit,
    onProfileClicked: () -> Unit,
    onSettingsClicked: () -> Unit = {},
    onTasksClicked: () -> Unit = {},
    onUploadClicked: () -> Unit = {}
) {
    val context = LocalContext.current
    LaunchedEffect(Unit) {
        ReminderManager.init(context)
    }
    var selectedTab by remember { mutableStateOf("Upcoming") }
    var reminderToDelete by remember { mutableStateOf<ReminderItemModel?>(null) }
    var reminderToEdit by remember { mutableStateOf<ReminderItemModel?>(null) }
    var showAddDialog by remember { mutableStateOf(false) }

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
                    Text(
                        text = AppStrings.get("rem_title"),
                        fontSize = 24.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppThemeManager.textColor
                    )
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Surface(
                            color = Color(0xFF2563EB),
                            shape = RoundedCornerShape(8.dp),
                            modifier = Modifier.clickable { showAddDialog = true }
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(Icons.Default.Add, contentDescription = "Add", tint = Color.White, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(text = AppStrings.get("rem_add"), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White)
                            }
                        }
                        Spacer(modifier = Modifier.width(10.dp))
                        Icon(
                            imageVector = Icons.Default.Settings,
                            contentDescription = "Settings",
                            tint = Color(0xFF2563EB),
                            modifier = Modifier
                                .size(22.dp)
                                .clickable { onSettingsClicked() }
                        )
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                val areNotificationsEnabled = remember(context) {
                    NotificationManagerCompat.from(context).areNotificationsEnabled()
                }
                if (!areNotificationsEnabled) {
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                    Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                                        putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                                    }
                                } else {
                                    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                                        data = Uri.fromParts("package", context.packageName, null)
                                    }
                                }
                                context.startActivity(intent)
                            },
                        color = Color(0xFFFEF2F2),
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, Color(0xFFFCA5A5))
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = Icons.Default.Warning,
                                contentDescription = null,
                                tint = Color(0xFFDC2626),
                                modifier = Modifier.size(22.dp)
                            )
                            Spacer(modifier = Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Notifications are Disabled",
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color(0xFFDC2626)
                                )
                                Text(
                                    text = "Tap here to enable notifications in settings so your scheduled alerts pop up.",
                                    fontSize = 11.sp,
                                    color = Color(0xFF7F1D1D),
                                    lineHeight = 15.sp
                                )
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(14.dp))
                }

                val upcomingReminders = ReminderManager.getUpcomingReminders()
                val pastReminders = ReminderManager.getPastReminders()

                if (upcomingReminders.isEmpty() && pastReminders.isEmpty()) {
                    // Empty Reminders View when no document has been uploaded yet
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 32.dp, horizontal = 16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Box(
                            modifier = Modifier
                                .size(72.dp)
                                .background(Color(0xFFEEF2FF), CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.Default.Notifications, contentDescription = null, tint = Color(0xFF2563EB), modifier = Modifier.size(36.dp))
                        }

                        Spacer(modifier = Modifier.height(16.dp))

                        Text(
                            text = AppStrings.get("rem_empty_title"),
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                            color = AppThemeManager.textColor,
                            textAlign = TextAlign.Center
                        )

                        Spacer(modifier = Modifier.height(6.dp))

                        Text(
                            text = AppStrings.get("rem_empty_desc"),
                            fontSize = 13.sp,
                            color = AppThemeManager.subTextColor,
                            textAlign = TextAlign.Center,
                            lineHeight = 18.sp
                        )

                        Spacer(modifier = Modifier.height(24.dp))

                        Button(
                            onClick = { onUploadClicked() },
                            modifier = Modifier
                                .fillMaxWidth(0.9f)
                                .height(48.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2563EB)),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Text(
                                text = "📄 Upload or Scan Document",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                        }

                        Spacer(modifier = Modifier.height(12.dp))

                        OutlinedButton(
                            onClick = { showAddDialog = true },
                            modifier = Modifier
                                .fillMaxWidth(0.9f)
                                .height(48.dp),
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, Color(0xFFCBD5E1))
                        ) {
                            Text(
                                text = "+ Add Custom Reminder",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFF2563EB)
                            )
                        }
                    }
                } else {
                    // Tabs: Upcoming / Past
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(AppThemeManager.accentSurfaceColor, RoundedCornerShape(12.dp))
                            .padding(4.dp),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .background(
                                    if (selectedTab == "Upcoming") AppThemeManager.cardColor else Color.Transparent,
                                    RoundedCornerShape(8.dp)
                                )
                                .shadow(
                                    if (selectedTab == "Upcoming") 1.dp else 0.dp,
                                    RoundedCornerShape(8.dp)
                                )
                                .clickable { selectedTab = "Upcoming" }
                                .padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = AppStrings.get("rem_tab_upcoming"),
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (selectedTab == "Upcoming") AppThemeManager.primaryColor else AppThemeManager.subTextColor
                            )
                        }

                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .background(
                                    if (selectedTab == "Past") AppThemeManager.cardColor else Color.Transparent,
                                    RoundedCornerShape(8.dp)
                                )
                                .shadow(
                                    if (selectedTab == "Past") 1.dp else 0.dp,
                                    RoundedCornerShape(8.dp)
                                )
                                .clickable { selectedTab = "Past" }
                                .padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = AppStrings.get("rem_tab_past"),
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Medium,
                                color = if (selectedTab == "Past") AppThemeManager.primaryColor else AppThemeManager.subTextColor
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(16.dp))

                    // Subheader
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "${ReminderManager.getScheduledCount()} scheduled • ${ReminderManager.getActiveCount()} active",
                            fontSize = 12.sp,
                            color = Color(0xFF64748B)
                        )

                        Box(
                            modifier = Modifier
                                .background(Color(0xFFEEF2FF), RoundedCornerShape(8.dp))
                                .padding(horizontal = 10.dp, vertical = 4.dp)
                        ) {
                            Text(
                                text = SimpleDateFormat("MMMM yyyy", Locale.getDefault()).format(Date()),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFF2563EB)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    // Cards list from ReminderManager
                    val displayedReminders = if (selectedTab == "Upcoming") {
                        upcomingReminders
                    } else {
                        pastReminders
                    }

                    if (displayedReminders.isEmpty()) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(24.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = if (selectedTab == "Upcoming") "No upcoming reminders from uploaded notices." else "No past reminders found.",
                                fontSize = 13.sp,
                                color = Color(0xFF64748B)
                            )
                        }
                    } else {
                        displayedReminders.forEach { item ->
                            ReminderCard(
                                item = item,
                                onToggle = { ReminderManager.toggleReminder(item.id, context) },
                                onEdit = { reminderToEdit = item },
                                onDelete = { reminderToDelete = item }
                            )
                            Spacer(modifier = Modifier.height(12.dp))
                        }
                    }
                }

                Spacer(modifier = Modifier.height(20.dp))

                // Settings Button
                Button(
                    onClick = { onSettingsClicked() },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEEF2FF)),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Default.Settings, contentDescription = "Settings", tint = Color(0xFF2563EB), modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = AppStrings.get("rem_settings"),
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFF2563EB)
                        )
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                Text(
                    text = "Smart reminders are automatically linked with your scanned notices and deadlines.",
                    fontSize = 11.sp,
                    color = Color(0xFF94A3B8),
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth(),
                    lineHeight = 15.sp
                )

                Spacer(modifier = Modifier.height(16.dp))
            }

            // Bottom navigation
            AppBottomBar(
                currentTab = BottomNavTab.REMINDERS,
                onHomeClicked = onHomeClicked,
                onTasksClicked = onTasksClicked,
                onRemindersClicked = { },
                onProfileClicked = onProfileClicked
            )
        }
    }

    if (reminderToDelete != null) {
        AlertDialog(
            onDismissRequest = { reminderToDelete = null },
            title = {
                Text(
                    text = "Delete Reminder",
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color(0xFF0F172A)
                )
            },
            text = {
                Text(
                    text = "Are you sure you want to delete the reminder for '${reminderToDelete?.title}'?",
                    fontSize = 13.sp,
                    color = Color(0xFF475569)
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        reminderToDelete?.let { ReminderManager.removeReminder(it.id, context) }
                        reminderToDelete = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDC2626)),
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Text(text = "Delete", color = Color.White, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { reminderToDelete = null }) {
                    Text(text = "Cancel", color = Color(0xFF64748B))
                }
            },
            containerColor = Color.White,
            shape = RoundedCornerShape(16.dp)
        )
    }

    if (showAddDialog) {
        val defaultCal = remember {
            Calendar.getInstance().apply { add(Calendar.MINUTE, 2) }
        }
        var pickedDate by remember {
            mutableStateOf(SimpleDateFormat("dd MMM yyyy", Locale.US).format(defaultCal.time))
        }
        var pickedTime by remember {
            mutableStateOf(SimpleDateFormat("h:mm a", Locale.US).format(defaultCal.time))
        }
        var newTitle by remember { mutableStateOf("") }
        var newDeadline by remember { mutableStateOf("$pickedDate • $pickedTime") }
        var selectedPreset by remember { mutableStateOf("Exact reminder time") }

        val addDatePicker = DatePickerDialog(
            context,
            { _, year, month, dayOfMonth ->
                val cal = Calendar.getInstance().apply { set(year, month, dayOfMonth) }
                pickedDate = SimpleDateFormat("dd MMM yyyy", Locale.US).format(cal.time)
                newDeadline = "$pickedDate • $pickedTime"
            },
            defaultCal.get(Calendar.YEAR),
            defaultCal.get(Calendar.MONTH),
            defaultCal.get(Calendar.DAY_OF_MONTH)
        )

        val addTimePicker = TimePickerDialog(
            context,
            { _, hourOfDay, minute ->
                val cal = Calendar.getInstance().apply {
                    set(Calendar.HOUR_OF_DAY, hourOfDay)
                    set(Calendar.MINUTE, minute)
                }
                pickedTime = SimpleDateFormat("h:mm a", Locale.US).format(cal.time)
                newDeadline = "$pickedDate • $pickedTime"
            },
            defaultCal.get(Calendar.HOUR_OF_DAY),
            defaultCal.get(Calendar.MINUTE),
            false
        )

        AlertDialog(
            onDismissRequest = { showAddDialog = false },
            title = {
                Text(
                    text = "Add Smart Deadline Reminder",
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppThemeManager.textColor
                )
            },
            text = {
                Column {
                    OutlinedTextField(
                        value = newTitle,
                        onValueChange = { newTitle = it },
                        label = { Text("Task / Notice Title") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            onClick = { addDatePicker.show() },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Icon(Icons.Default.Event, contentDescription = null, modifier = Modifier.size(15.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(text = pickedDate, fontSize = 11.sp, maxLines = 1)
                        }
                        OutlinedButton(
                            onClick = { addTimePicker.show() },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Icon(Icons.Default.Schedule, contentDescription = null, modifier = Modifier.size(15.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(text = pickedTime, fontSize = 11.sp, maxLines = 1)
                        }
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedTextField(
                        value = newDeadline,
                        onValueChange = { newDeadline = it },
                        label = { Text("Reminder Date & Time") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    Text(
                        text = "Alert Preset",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppThemeManager.subTextColor
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("Exact reminder time", "1 day before (9:00 AM)", "2 hours before").forEach { preset ->
                            val isSelected = selectedPreset == preset
                            Surface(
                                color = if (isSelected) Color(0xFF2563EB) else AppThemeManager.subtleSurfaceColor,
                                shape = RoundedCornerShape(8.dp),
                                modifier = Modifier.clickable { selectedPreset = preset }
                            ) {
                                Text(
                                    text = when {
                                        preset.startsWith("Exact") -> "Exact time"
                                        preset.startsWith("1 day") -> "1 day before"
                                        else -> "2 hrs before"
                                    },
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (isSelected) Color.White else AppThemeManager.subTextColor,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                            }
                        }
                    }
                }
            },
            confirmButton = {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(
                        onClick = {
                            NotificationHelper.scheduleQuickTestReminder(context, 5)
                            showAddDialog = false
                        },
                        shape = RoundedCornerShape(8.dp)
                    ) {
                        Text(text = "⏱️ Test (5s)", fontSize = 12.sp, color = Color(0xFF2563EB), fontWeight = FontWeight.Bold)
                    }
                    Button(
                        onClick = {
                            val title = newTitle.ifBlank { "Smart Deadline Reminder" }
                            val fullDeadline = newDeadline.ifBlank { "$pickedDate • $pickedTime" }
                            ReminderManager.addCustomReminder(
                                title = title.trim(),
                                deadline = fullDeadline.trim(),
                                scheduled = fullDeadline.trim(),
                                source = "Custom Reminder",
                                preset = selectedPreset,
                                context = context
                            )
                            showAddDialog = false
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2563EB)),
                        shape = RoundedCornerShape(8.dp)
                    ) {
                        Text(text = "Save", color = Color.White, fontWeight = FontWeight.Bold)
                    }
                }
            },
            dismissButton = {
                TextButton(onClick = { showAddDialog = false }) {
                    Text(text = "Cancel", color = AppThemeManager.subTextColor)
                }
            },
            containerColor = AppThemeManager.cardColor,
            shape = RoundedCornerShape(16.dp)
        )
    }

    if (reminderToEdit != null) {
        val editing = reminderToEdit!!
        val editCal = remember(editing.id) { Calendar.getInstance() }
        var editPickedDate by remember(editing.id) {
            mutableStateOf(
                if (editing.deadline.contains("•")) editing.deadline.substringBefore("•").trim()
                else SimpleDateFormat("dd MMM yyyy", Locale.US).format(editCal.time)
            )
        }
        var editPickedTime by remember(editing.id) {
            mutableStateOf(
                if (editing.deadline.contains("•")) editing.deadline.substringAfter("•").trim()
                else SimpleDateFormat("h:mm a", Locale.US).format(editCal.time)
            )
        }
        var editTitle by remember(editing.id) { mutableStateOf(editing.title) }
        var editDeadline by remember(editing.id) { mutableStateOf(editing.deadline) }
        var editPreset by remember(editing.id) { mutableStateOf(editing.timingPreset) }

        val editDatePicker = DatePickerDialog(
            context,
            { _, year, month, dayOfMonth ->
                val cal = Calendar.getInstance().apply { set(year, month, dayOfMonth) }
                editPickedDate = SimpleDateFormat("dd MMM yyyy", Locale.US).format(cal.time)
                editDeadline = "$editPickedDate • $editPickedTime"
            },
            editCal.get(Calendar.YEAR),
            editCal.get(Calendar.MONTH),
            editCal.get(Calendar.DAY_OF_MONTH)
        )

        val editTimePicker = TimePickerDialog(
            context,
            { _, hourOfDay, minute ->
                val cal = Calendar.getInstance().apply {
                    set(Calendar.HOUR_OF_DAY, hourOfDay)
                    set(Calendar.MINUTE, minute)
                }
                editPickedTime = SimpleDateFormat("h:mm a", Locale.US).format(cal.time)
                editDeadline = "$editPickedDate • $editPickedTime"
            },
            editCal.get(Calendar.HOUR_OF_DAY),
            editCal.get(Calendar.MINUTE),
            false
        )

        AlertDialog(
            onDismissRequest = { reminderToEdit = null },
            title = {
                Text(
                    text = "Edit Reminder",
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppThemeManager.textColor
                )
            },
            text = {
                Column {
                    OutlinedTextField(
                        value = editTitle,
                        onValueChange = { editTitle = it },
                        label = { Text("Reminder Title") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            onClick = { editDatePicker.show() },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Icon(Icons.Default.Event, contentDescription = null, modifier = Modifier.size(15.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(text = editPickedDate, fontSize = 11.sp, maxLines = 1)
                        }
                        OutlinedButton(
                            onClick = { editTimePicker.show() },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Icon(Icons.Default.Schedule, contentDescription = null, modifier = Modifier.size(15.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(text = editPickedTime, fontSize = 11.sp, maxLines = 1)
                        }
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedTextField(
                        value = editDeadline,
                        onValueChange = { editDeadline = it },
                        label = { Text("Deadline Date & Time") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    Text(
                        text = "Alert Preset",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppThemeManager.subTextColor
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("Exact reminder time", "1 day before (9:00 AM)", "2 hours before").forEach { preset ->
                            val isSelected = editPreset == preset
                            Surface(
                                color = if (isSelected) Color(0xFF2563EB) else AppThemeManager.subtleSurfaceColor,
                                shape = RoundedCornerShape(8.dp),
                                modifier = Modifier.clickable { editPreset = preset }
                            ) {
                                Text(
                                    text = when {
                                        preset.startsWith("Exact") -> "Exact time"
                                        preset.startsWith("1 day") -> "1 day before"
                                        else -> "2 hrs before"
                                    },
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (isSelected) Color.White else AppThemeManager.subTextColor,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                            }
                        }
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (editTitle.isNotBlank()) {
                            ReminderManager.editReminder(
                                id = editing.id,
                                newTitle = editTitle.trim(),
                                newDeadline = editDeadline.trim().ifBlank { editing.deadline },
                                newScheduled = "",
                                preset = editPreset,
                                context = context
                            )
                        }
                        reminderToEdit = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2563EB)),
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Text(text = "Update", color = Color.White, fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { reminderToEdit = null }) {
                    Text(text = "Cancel", color = AppThemeManager.subTextColor)
                }
            },
            containerColor = AppThemeManager.cardColor,
            shape = RoundedCornerShape(16.dp)
        )
    }
}

@Composable
fun ReminderCard(
    item: ReminderItemModel,
    onToggle: (Boolean) -> Unit,
    onEdit: () -> Unit = {},
    onDelete: () -> Unit = {}
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = AppThemeManager.cardColor,
        shape = RoundedCornerShape(16.dp),
        shadowElevation = 2.dp,
        border = BorderStroke(1.dp, AppThemeManager.borderColor)
    ) {
        Column(
            modifier = Modifier.padding(16.dp)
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
                    Box(
                        modifier = Modifier
                            .size(32.dp)
                            .background(if (item.initialEnabled) Color(0xFFEEF2FF) else Color(0xFFF1F5F9), CircleShape),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Default.Notifications, contentDescription = null, tint = if (item.initialEnabled) Color(0xFF2563EB) else Color(0xFF94A3B8), modifier = Modifier.size(18.dp))
                    }
                    Spacer(modifier = Modifier.width(10.dp))
                    Text(
                        text = item.title,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppThemeManager.textColor
                    )
                }

                Switch(
                    checked = item.initialEnabled,
                    onCheckedChange = { onToggle(it) },
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = Color.White,
                        checkedTrackColor = Color(0xFF2563EB),
                        uncheckedThumbColor = Color.White,
                        uncheckedTrackColor = Color(0xFFE2E8F0)
                    ),
                    modifier = Modifier.scale(0.8f)
                )
            }

            Spacer(modifier = Modifier.height(8.dp))

            // Timing preset badge & source document badge
            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    color = Color(0xFFEEF2FF),
                    shape = RoundedCornerShape(6.dp)
                ) {
                    Text(
                        text = item.sourceDocument,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF2563EB),
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                }

                Surface(
                    color = Color(0xFFFEF3C7),
                    shape = RoundedCornerShape(6.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                    ) {
                        Icon(Icons.Default.Schedule, contentDescription = null, tint = Color(0xFFB45309), modifier = Modifier.size(11.dp))
                        Spacer(modifier = Modifier.width(3.dp))
                        Text(
                            text = item.timingPreset,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFFB45309)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            Text(
                text = "Alert scheduled: ${item.scheduledTime}",
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
                color = AppThemeManager.textColor
            )

            Spacer(modifier = Modifier.height(2.dp))

            Text(
                text = if (item.deadline.isNotBlank() && !item.deadline.equals("No deadline in file", ignoreCase = true)) {
                    "Notice deadline: ${item.deadline}"
                } else {
                    "Follow-up alert for uploaded notice (no deadline in file)"
                },
                fontSize = 11.sp,
                color = AppThemeManager.subTextColor
            )

            Spacer(modifier = Modifier.height(10.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    val statusLabel = when {
                        item.status.equals("completed", ignoreCase = true) -> "Completed"
                        item.initialEnabled -> "Active"
                        else -> "Paused"
                    }
                    val statusBg = when {
                        item.status.equals("completed", ignoreCase = true) -> Color(0xFFE0F2FE)
                        item.initialEnabled -> Color(0xFFDCFCE7)
                        else -> Color(0xFFF1F5F9)
                    }
                    val statusFg = when {
                        item.status.equals("completed", ignoreCase = true) -> Color(0xFF0369A1)
                        item.initialEnabled -> Color(0xFF16A34A)
                        else -> Color(0xFF64748B)
                    }
                    Box(
                        modifier = Modifier
                            .background(
                                color = statusBg,
                                shape = RoundedCornerShape(6.dp)
                            )
                            .padding(horizontal = 8.dp, vertical = 3.dp)
                    ) {
                        Text(
                            text = statusLabel,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = statusFg
                        )
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (item.sourceDocument != "Custom Reminder") "Synced from Notice" else "Custom reminder",
                        fontSize = 11.sp,
                        color = Color(0xFF94A3B8)
                    )
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Edit, contentDescription = "Edit", tint = Color(0xFF2563EB), modifier = Modifier.size(18.dp).clickable { onEdit() })
                    Spacer(modifier = Modifier.width(12.dp))
                    Icon(Icons.Default.Delete, contentDescription = "Delete", tint = Color(0xFFEF4444), modifier = Modifier.size(18.dp).clickable { onDelete() })
                }
            }
        }
    }
}
@Composable
fun ReminderSettingsScreen(
    onBackClicked: () -> Unit
) {
    val context = LocalContext.current
    LaunchedEffect(Unit) {
        NotificationHelper.loadPreferences(context)
    }
    var allowNotifications by remember { mutableStateOf(NotificationHelper.isNotificationsAllowed) }
    var soundEnabled by remember { mutableStateOf(NotificationHelper.isSoundEnabled) }
    var vibrationEnabled by remember { mutableStateOf(NotificationHelper.isVibrationEnabled) }
    val presetOptions = listOf("On the due day", "1 day before (9:00 AM)", "3 days before (9:00 AM)", "7 days before (9:00 AM)")
    var selectedPresetIndex by remember {
        val idx = presetOptions.indexOfFirst { it.equals(NotificationHelper.defaultPreset, ignoreCase = true) }
        mutableIntStateOf(if (idx >= 0) idx else 1)
    }

    val areNotificationsEnabled = remember(context) {
        NotificationManagerCompat.from(context).areNotificationsEnabled()
    }

    val todayCalendar = Calendar.getInstance()
    val initialDate = remember {
        SimpleDateFormat("dd MMM yyyy", Locale.US).format(todayCalendar.time)
    }
    val initialTime = remember {
        val cal = Calendar.getInstance().apply { add(Calendar.MINUTE, 2) }
        SimpleDateFormat("h:mm a", Locale.US).format(cal.time)
    }

    var customDate by remember { mutableStateOf(initialDate) }
    var customTime by remember { mutableStateOf(initialTime) }

    val calendar = Calendar.getInstance()
    val datePickerDialog = DatePickerDialog(
        context,
        { _, year, month, dayOfMonth ->
            val cal = Calendar.getInstance().apply { set(year, month, dayOfMonth) }
            val sdf = SimpleDateFormat("dd MMM yyyy", Locale.US)
            customDate = sdf.format(cal.time)
        },
        calendar.get(Calendar.YEAR),
        calendar.get(Calendar.MONTH),
        calendar.get(Calendar.DAY_OF_MONTH)
    )

    val timePickerDialog = TimePickerDialog(
        context,
        { _, hourOfDay, minute ->
            val cal = Calendar.getInstance().apply {
                set(Calendar.HOUR_OF_DAY, hourOfDay)
                set(Calendar.MINUTE, minute)
            }
            val sdf = SimpleDateFormat("h:mm a", Locale.US)
            customTime = sdf.format(cal.time)
        },
        calendar.get(Calendar.HOUR_OF_DAY),
        calendar.get(Calendar.MINUTE),
        false
    )

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = AppThemeManager.backgroundColor
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(20.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .verticalScroll(rememberScrollState())
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .background(Color(0xFFEEF2FF), CircleShape)
                                .clickable { onBackClicked() },
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = Color(0xFF4F46E5), modifier = Modifier.size(20.dp))
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Text(
                            text = AppStrings.get("rem_settings"),
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Bold,
                            color = AppThemeManager.textColor
                        )
                    }
                    Icon(Icons.Default.MoreVert, contentDescription = "More", tint = Color(0xFF2563EB), modifier = Modifier.size(20.dp))
                }

                Spacer(modifier = Modifier.height(16.dp))

                if (!areNotificationsEnabled) {
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                    Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                                        putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                                    }
                                } else {
                                    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                                        data = Uri.fromParts("package", context.packageName, null)
                                    }
                                }
                                context.startActivity(intent)
                            },
                        color = Color(0xFFFEF2F2),
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, Color(0xFFFCA5A5))
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = Icons.Default.Warning,
                                contentDescription = null,
                                tint = Color(0xFFDC2626),
                                modifier = Modifier.size(22.dp)
                            )
                            Spacer(modifier = Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Notifications are Disabled",
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color(0xFFDC2626)
                                )
                                Text(
                                    text = "Tap here to allow notifications in system settings so reminder alerts can pop up.",
                                    fontSize = 11.sp,
                                    color = Color(0xFF7F1D1D),
                                    lineHeight = 15.sp
                                )
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(14.dp))
                }

                // Card 1: Allow Notifications
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    color = AppThemeManager.cardColor,
                    shape = RoundedCornerShape(16.dp),
                    shadowElevation = 2.dp
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.Notifications, contentDescription = null, tint = AppThemeManager.primaryColor, modifier = Modifier.size(20.dp))
                            Spacer(modifier = Modifier.width(12.dp))
                            Column {
                                Text(
                                    text = AppStrings.get("rem_allow_notif"),
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = AppThemeManager.textColor
                                )
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = if (allowNotifications) "Reminder alerts enabled" else "Reminder alerts muted",
                                    fontSize = 11.sp,
                                    color = AppThemeManager.subTextColor
                                )
                            }
                        }
                        Switch(
                            checked = allowNotifications,
                            onCheckedChange = {
                                allowNotifications = it
                                NotificationHelper.savePreferences(context, it, soundEnabled, vibrationEnabled, presetOptions[selectedPresetIndex])
                            },
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = Color.White,
                                checkedTrackColor = Color(0xFF2563EB)
                            ),
                            modifier = Modifier.scale(0.8f)
                        )
                    }
                }

                Spacer(modifier = Modifier.height(20.dp))

                // Default reminder presets
                Text(
                    text = "Default reminder presets",
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppThemeManager.textColor
                )

                Spacer(modifier = Modifier.height(10.dp))

                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    color = AppThemeManager.cardColor,
                    shape = RoundedCornerShape(16.dp),
                    shadowElevation = 2.dp
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        presetOptions.forEachIndexed { index, text ->
                            val isChecked = selectedPresetIndex == index
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { selectedPresetIndex = index }
                                    .padding(vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(20.dp)
                                        .background(
                                            color = if (isChecked) Color(0xFF2563EB) else AppThemeManager.cardColor,
                                            shape = RoundedCornerShape(4.dp)
                                        )
                                        .border(
                                            width = 1.5.dp,
                                            color = if (isChecked) Color.Transparent else AppThemeManager.borderColor,
                                            shape = RoundedCornerShape(4.dp)
                                        ),
                                    contentAlignment = Alignment.Center
                                ) {
                                    if (isChecked) {
                                        Icon(Icons.Default.Check, contentDescription = null, tint = Color.White, modifier = Modifier.size(12.dp))
                                    }
                                }
                                Spacer(modifier = Modifier.width(12.dp))
                                Text(
                                    text = text,
                                    fontSize = 13.sp,
                                    fontWeight = if (isChecked) FontWeight.SemiBold else FontWeight.Medium,
                                    color = AppThemeManager.textColor
                                )
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(20.dp))

                // Custom Schedule
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Custom schedule",
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF0F172A)
                    )
                    Text(
                        text = "Custom alert",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF2563EB)
                    )
                }

                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Date",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFF334155)
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { datePickerDialog.show() },
                            color = Color.White,
                            shape = RoundedCornerShape(12.dp),
                            shadowElevation = 1.dp,
                            border = BorderStroke(1.dp, Color(0xFF2563EB))
                        ) {
                            Row(
                                modifier = Modifier.padding(12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(text = customDate, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Color(0xFF0F172A))
                                Icon(Icons.Default.Event, contentDescription = "Pick Date", tint = Color(0xFF2563EB), modifier = Modifier.size(18.dp))
                            }
                        }
                    }

                    Spacer(modifier = Modifier.width(12.dp))

                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Time",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color(0xFF334155)
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { timePickerDialog.show() },
                            color = Color.White,
                            shape = RoundedCornerShape(12.dp),
                            shadowElevation = 1.dp,
                            border = BorderStroke(1.dp, Color(0xFF2563EB))
                        ) {
                            Row(
                                modifier = Modifier.padding(12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(text = customTime, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Color(0xFF0F172A))
                                Icon(Icons.Default.Schedule, contentDescription = "Pick Time", tint = Color(0xFF2563EB), modifier = Modifier.size(18.dp))
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))

                Button(
                    onClick = {
                        val fullSchedule = "$customDate • $customTime"
                        ReminderManager.addCustomReminder(
                            title = "Custom Scheduled Task",
                            deadline = fullSchedule,
                            scheduled = fullSchedule,
                            source = "Custom Schedule",
                            preset = "Custom Local Time",
                            context = context
                        )
                    },
                    modifier = Modifier.fillMaxWidth().height(42.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2563EB)),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Text(text = AppStrings.get("rem_custom_reminder"), fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Color.White)
                }

                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Button(
                        onClick = {
                            NotificationHelper.showImmediateTestNotification(context)
                        },
                        modifier = Modifier.weight(1f).height(40.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF10B981)),
                        shape = RoundedCornerShape(10.dp),
                        contentPadding = PaddingValues(horizontal = 4.dp)
                    ) {
                        Text(text = AppStrings.get("rem_test_now"), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    }

                    Button(
                        onClick = {
                            NotificationHelper.scheduleQuickTestReminder(context, 5)
                        },
                        modifier = Modifier.weight(1f).height(40.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFF59E0B)),
                        shape = RoundedCornerShape(10.dp),
                        contentPadding = PaddingValues(horizontal = 4.dp)
                    ) {
                        Text(text = AppStrings.get("rem_test_5s"), fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White)
                    }
                }

                Spacer(modifier = Modifier.height(8.dp))

                Box(
                    modifier = Modifier
                        .background(Color(0xFFEEF2FF), RoundedCornerShape(6.dp))
                        .padding(horizontal = 8.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = "EXACT LOCAL TIME • INSTANT ALARM & SYSTEM NOTIFICATION",
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF2563EB)
                    )
                }

                Spacer(modifier = Modifier.height(16.dp))

                // Sound and Vibration Card
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    color = AppThemeManager.cardColor,
                    shape = RoundedCornerShape(16.dp),
                    shadowElevation = 2.dp
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.VolumeUp,
                                    contentDescription = "Sound",
                                    tint = AppThemeManager.primaryColor,
                                    modifier = Modifier.size(20.dp)
                                )
                                Spacer(modifier = Modifier.width(12.dp))
                                Column {
                                    Text(
                                        text = "Notification sound",
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = AppThemeManager.textColor
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        text = if (soundEnabled) "Sound enabled" else "Muted",
                                        fontSize = 11.sp,
                                        color = AppThemeManager.subTextColor
                                    )
                                }
                            }
                            Switch(
                                checked = soundEnabled,
                                onCheckedChange = {
                                    soundEnabled = it
                                    NotificationHelper.isSoundEnabled = it
                                },
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = Color.White,
                                    checkedTrackColor = Color(0xFF2563EB)
                                ),
                                modifier = Modifier.scale(0.8f)
                            )
                        }

                        Spacer(modifier = Modifier.height(12.dp))
                        HorizontalDivider(color = AppThemeManager.borderColor)
                        Spacer(modifier = Modifier.height(12.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = Icons.Default.Vibration,
                                    contentDescription = "Vibration",
                                    tint = AppThemeManager.primaryColor,
                                    modifier = Modifier.size(20.dp)
                                )
                                Spacer(modifier = Modifier.width(12.dp))
                                Text(
                                    text = AppStrings.get("rem_vibration"),
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = AppThemeManager.textColor
                                )
                            }
                            Switch(
                                checked = vibrationEnabled,
                                onCheckedChange = {
                                    vibrationEnabled = it
                                    NotificationHelper.isVibrationEnabled = it
                                },
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = Color.White,
                                    checkedTrackColor = Color(0xFF2563EB),
                                    uncheckedThumbColor = Color.White,
                                    uncheckedTrackColor = Color(0xFFE2E8F0)
                                ),
                                modifier = Modifier.scale(0.8f)
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                // Info Banner Card
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    color = Color(0xFFEEF2FF),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.Info, contentDescription = null, tint = Color(0xFF2563EB), modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = "Reminder: 19 Oct, 9:00 AM. Extracted deadline: 20 Oct, 5:00 PM. These are separate.",
                            fontSize = 12.sp,
                            color = Color(0xFF2563EB),
                            lineHeight = 16.sp
                        )
                    }
                }

                Spacer(modifier = Modifier.height(20.dp))
            }

            // Save Settings Button
            Button(
                onClick = {
                    NotificationHelper.savePreferences(
                        context = context,
                        allowNotifications = allowNotifications,
                        soundEnabled = soundEnabled,
                        vibrationEnabled = vibrationEnabled,
                        preset = presetOptions[selectedPresetIndex]
                    )
                    if (allowNotifications) {
                        ReminderManager.reschedulePendingReminders(context)
                    } else {
                        ReminderManager.reminders.forEach {
                            NotificationHelper.cancelTaskReminder(context, it.id, it.title)
                        }
                    }
                    Toast.makeText(context, "Notification settings updated!", Toast.LENGTH_SHORT).show()
                    onBackClicked()
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2563EB)),
                shape = RoundedCornerShape(12.dp)
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Check, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = AppStrings.get("rem_save_settings"),
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                }
            }
        }
    }
}
