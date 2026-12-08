package com.simats.notice2action

import com.simats.notice2action.data.DocumentAnalysisSession
import com.simats.notice2action.data.AppStrings
import com.simats.notice2action.data.TaskManager
import com.simats.notice2action.data.ReminderManager
import com.simats.notice2action.ui.theme.AppThemeManager
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Notifications

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun CalendarScreen(
    onBackClicked: () -> Unit,
    onAddTaskClicked: () -> Unit = {}
) {
    val todayCal = remember { java.util.Calendar.getInstance() }
    var selectedMonthIndex by remember { mutableStateOf(todayCal.get(java.util.Calendar.MONTH)) }
    val months = listOf("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December")
    var selectedDay by remember { mutableStateOf(todayCal.get(java.util.Calendar.DAY_OF_MONTH)) }
    val calTasks = TaskManager.tasks
    val calReminders = ReminderManager.getUpcomingReminders()
    val upcomingCount = calTasks.count { !it.isCompleted && it.dateTime.isNotBlank() }
    Surface(
        modifier = Modifier.fillMaxSize(),
        color = AppThemeManager.backgroundColor
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(20.dp)
        ) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .background(AppThemeManager.accentSurfaceColor, RoundedCornerShape(12.dp))
                        .clickable { onBackClicked() },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = AppThemeManager.primaryColor, modifier = Modifier.size(20.dp))
                }
                Text(
                    text = AppStrings.get("dash_calendar"),
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppThemeManager.textColor
                )
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .background(AppThemeManager.cardColor, CircleShape)
                        .shadow(1.dp, CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Default.Notifications, contentDescription = "Reminders", tint = AppThemeManager.subTextColor, modifier = Modifier.size(20.dp))
                }
            }

            Spacer(modifier = Modifier.height(20.dp))

            // Calendar Card
            Surface(
                modifier = Modifier.fillMaxWidth(),
                color = AppThemeManager.cardColor,
                shape = RoundedCornerShape(24.dp),
                shadowElevation = 4.dp
            ) {
                Column(
                    modifier = Modifier.padding(20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(32.dp)
                                .background(AppThemeManager.subtleSurfaceColor, CircleShape)
                                .clickable { selectedMonthIndex = if (selectedMonthIndex > 0) selectedMonthIndex - 1 else 11 },
                            contentAlignment = Alignment.Center
                        ) {
                            Text(text = "‹", fontSize = 24.sp, color = AppThemeManager.subTextColor)
                        }
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(
                                text = "${months[selectedMonthIndex]} ${todayCal.get(java.util.Calendar.YEAR)}",
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Bold,
                                color = AppThemeManager.textColor
                            )
                            Text(
                                text = "$upcomingCount upcoming deadline${if (upcomingCount == 1) "" else "s"}",
                                fontSize = 12.sp,
                                color = AppThemeManager.subTextColor
                            )
                        }
                        Box(
                            modifier = Modifier
                                .size(32.dp)
                                .background(AppThemeManager.subtleSurfaceColor, CircleShape)
                                .clickable { selectedMonthIndex = if (selectedMonthIndex < 11) selectedMonthIndex + 1 else 0 },
                            contentAlignment = Alignment.Center
                        ) {
                            Text(text = "›", fontSize = 24.sp, color = AppThemeManager.subTextColor)
                        }
                    }

                    Spacer(modifier = Modifier.height(20.dp))

                    // Days of week
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        listOf("SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT").forEach { day ->
                            Text(
                                text = day,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFF94A3B8),
                                modifier = Modifier.weight(1f),
                                textAlign = TextAlign.Center
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    // Calendar Grid
                    val days = (1..31).toList()
                    var dayIndex = 0
                    repeat(5) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 4.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            repeat(7) {
                                if (dayIndex < days.size) {
                                    val day = days[dayIndex]
                                    val isSelected = day == selectedDay
                                    val monthShort = months[selectedMonthIndex].take(3)
                                    val hasEvent = calTasks.any { t ->
                                        t.dateTime.contains(monthShort, ignoreCase = true) &&
                                            Regex("""\b0?$day\b""").containsMatchIn(t.dateTime)
                                    } || calReminders.any { r ->
                                        r.scheduledTime.contains(monthShort, ignoreCase = true) &&
                                            Regex("""\b0?$day\b""").containsMatchIn(r.scheduledTime)
                                    }

                                    Column(
                                        modifier = Modifier.weight(1f).clickable { selectedDay = day },
                                        horizontalAlignment = Alignment.CenterHorizontally
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(36.dp)
                                                .background(
                                                    if (isSelected) Color(0xFF2563EB) else Color.Transparent,
                                                    RoundedCornerShape(12.dp)
                                                ),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Text(
                                                text = day.toString(),
                                                fontSize = 14.sp,
                                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                                color = if (isSelected) Color.White else AppThemeManager.textColor
                                            )
                                        }
                                        if (hasEvent || isSelected) {
                                            Spacer(modifier = Modifier.height(2.dp))
                                            Box(
                                                modifier = Modifier
                                                    .size(4.dp)
                                                    .background(
                                                        if (isSelected) Color.White else Color(0xFFF97316),
                                                        CircleShape
                                                    )
                                            )
                                        } else {
                                            Spacer(modifier = Modifier.height(6.dp))
                                        }
                                    }
                                    dayIndex++
                                } else {
                                    Spacer(modifier = Modifier.weight(1f))
                                }
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(20.dp))

            // Selected Date Section
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = "SELECTED DATE",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF94A3B8),
                        letterSpacing = 1.sp
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "Day $selectedDay • ${months[selectedMonthIndex]} ${todayCal.get(java.util.Calendar.YEAR)}",
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold,
                        color = AppThemeManager.textColor
                    )
                }
                Box(
                    modifier = Modifier
                        .background(AppThemeManager.accentSurfaceColor, RoundedCornerShape(8.dp))
                        .clickable { onAddTaskClicked() }
                        .padding(horizontal = 12.dp, vertical = 6.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(text = "+", fontSize = 16.sp, color = AppThemeManager.primaryColor, fontWeight = FontWeight.Bold)
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(text = "Add Task", fontSize = 13.sp, color = AppThemeManager.primaryColor, fontWeight = FontWeight.Bold)
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Events List
            Column(modifier = Modifier.weight(1f).verticalScroll(rememberScrollState())) {
                if (calTasks.isEmpty() && calReminders.isEmpty()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(24.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "No events scheduled for this day.",
                            fontSize = 13.sp,
                            color = Color(0xFF64748B)
                        )
                    }
                } else {
                    calTasks.forEach { task ->
                        val timeStr = if (task.dateTime.contains("•")) task.dateTime.substringAfter("•").trim() else if (task.dateTime.isNotBlank()) task.dateTime else "Task"
                        val barCol = when (task.priorityText.lowercase()) {
                            "high" -> Color(0xFFDC2626)
                            "medium" -> Color(0xFFD97706)
                            else -> Color(0xFF16A34A)
                        }
                        EventCard(
                            time = timeStr.replace(" ", "\n"),
                            title = task.title,
                            subtitle = "${task.documentTitle} • ${task.priorityText} Priority",
                            barColor = barCol
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                    }

                    calReminders.take(2).forEach { rem ->
                        val remTime = rem.scheduledTime.substringAfter("•", "9:00 AM").trim().replace(" ", "\n")
                        EventCard(
                            time = remTime,
                            title = rem.title,
                            subtitle = "${rem.sourceDocument} • ${rem.timingPreset}",
                            barColor = AppThemeManager.primaryColor
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                    }
                }
            }
        }
    }
}

@Composable
fun EventCard(time: String, title: String, subtitle: String, barColor: Color) {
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
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = time,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
                color = AppThemeManager.subTextColor,
                textAlign = TextAlign.Center,
                modifier = Modifier.width(40.dp)
            )
            
            Spacer(modifier = Modifier.width(12.dp))
            
            Box(
                modifier = Modifier
                    .width(3.dp)
                    .height(40.dp)
                    .background(barColor, RoundedCornerShape(1.5.dp))
            )
            
            Spacer(modifier = Modifier.width(12.dp))
            
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    color = AppThemeManager.textColor
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = subtitle,
                    fontSize = 12.sp,
                    color = AppThemeManager.subTextColor
                )
            }
            
            Text(text = "›", fontSize = 20.sp, color = AppThemeManager.subTextColor)
        }
    }
}
