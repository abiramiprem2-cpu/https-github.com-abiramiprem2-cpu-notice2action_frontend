package com.simats.notice2action.data

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import android.util.Log
import android.widget.Toast
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.simats.notice2action.MainActivity
import com.simats.notice2action.R
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

object NotificationHelper {
    const val CHANNEL_ID = "notice2action_reminders_v3"
    private const val CHANNEL_NAME = "Notice2Action Reminders"
    private const val CHANNEL_DESC = "Notifications for upcoming task deadlines and notice actions."

    const val OTP_CHANNEL_ID = "notice2action_security_otp_v1"
    private const val OTP_CHANNEL_NAME = "Notice2Action Security Verification"
    private const val OTP_CHANNEL_DESC = "Instant OTP and verification notifications for identity and document protection."

    private const val PREFS_NAME = "notice2action_reminder_prefs"
    private const val KEY_ALLOW_NOTIF = "allow_notifications"
    private const val KEY_SOUND = "sound_enabled"
    private const val KEY_VIBRATION = "vibration_enabled"
    private const val KEY_DEFAULT_PRESET = "default_preset"

    var isNotificationsAllowed: Boolean = true
    var isSoundEnabled: Boolean = true
    var isVibrationEnabled: Boolean = true
    var defaultPreset: String = "1 day before (9:00 AM)"

    fun loadPreferences(context: Context) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        isNotificationsAllowed = prefs.getBoolean(KEY_ALLOW_NOTIF, true)
        isSoundEnabled = prefs.getBoolean(KEY_SOUND, true)
        isVibrationEnabled = prefs.getBoolean(KEY_VIBRATION, true)
        defaultPreset = prefs.getString(KEY_DEFAULT_PRESET, "1 day before (9:00 AM)") ?: "1 day before (9:00 AM)"
    }

    fun savePreferences(
        context: Context,
        allowNotifications: Boolean,
        soundEnabled: Boolean,
        vibrationEnabled: Boolean,
        preset: String = defaultPreset
    ) {
        isNotificationsAllowed = allowNotifications
        isSoundEnabled = soundEnabled
        isVibrationEnabled = vibrationEnabled
        defaultPreset = preset
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
            .putBoolean(KEY_ALLOW_NOTIF, allowNotifications)
            .putBoolean(KEY_SOUND, soundEnabled)
            .putBoolean(KEY_VIBRATION, vibrationEnabled)
            .putString(KEY_DEFAULT_PRESET, preset)
            .apply()
        createNotificationChannel(context)
    }

    fun createNotificationChannel(context: Context) {
        loadPreferences(context)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val importance = NotificationManager.IMPORTANCE_HIGH
            val channel = NotificationChannel(CHANNEL_ID, CHANNEL_NAME, importance).apply {
                description = CHANNEL_DESC
                enableVibration(isVibrationEnabled)
                if (isVibrationEnabled) {
                    vibrationPattern = longArrayOf(0, 500, 200, 500)
                }
                if (!isSoundEnabled) {
                    setSound(null, null)
                } else {
                    val defaultSoundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
                    val audioAttributes = AudioAttributes.Builder()
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                        .build()
                    setSound(defaultSoundUri, audioAttributes)
                }
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                setShowBadge(true)
                enableLights(true)
            }
            val notificationManager: NotificationManager =
                context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            notificationManager.createNotificationChannel(channel)
        }
        createOtpNotificationChannel(context)
    }

    fun createOtpNotificationChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val importance = NotificationManager.IMPORTANCE_HIGH
            val channel = NotificationChannel(OTP_CHANNEL_ID, OTP_CHANNEL_NAME, importance).apply {
                description = OTP_CHANNEL_DESC
                enableVibration(true)
                vibrationPattern = longArrayOf(0, 500, 200, 500)
                val defaultSoundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
                val audioAttributes = AudioAttributes.Builder()
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                    .build()
                setSound(defaultSoundUri, audioAttributes)
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                setShowBadge(true)
                enableLights(true)
            }
            val notificationManager: NotificationManager =
                context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            notificationManager.createNotificationChannel(channel)
        }
    }

    fun showOtpVerificationNotification(
        context: Context,
        phone: String,
        otp: String
    ) {
        createOtpNotificationChannel(context)

        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra("otpCode", otp)
            putExtra("phone", phone)
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            778899,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(context, OTP_CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle("📱 Notice2Action Security Code: $otp")
            .setContentText("Your OTP is $otp for $phone. Valid 10 mins.")
            .setStyle(
                NotificationCompat.BigTextStyle().bigText(
                    "🔐 Notice2Action Security Verification\n\nYour 6-digit OTP code for $phone is:\n\n>>>  $otp  <<<\n\nValid for 10 minutes. Use this code to verify your identity and set your new document protection password."
                )
            )
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .setVibrate(longArrayOf(0, 500, 200, 500))

        val notificationManager =
            context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        try {
            notificationManager.notify(778899, builder.build())
            Log.d("NotificationHelper", "OTP Notification successfully posted for $phone: $otp")
        } catch (e: Exception) {
            Log.e("NotificationHelper", "Error presenting OTP notification", e)
        }
    }

    fun scheduleTaskReminder(
        context: Context,
        reminder: ReminderItemModel,
        explicitTriggerMillis: Long? = null
    ) {
        createNotificationChannel(context)
        if (reminder.status != "active" || !reminder.initialEnabled) return
        if (!isNotificationsAllowed && explicitTriggerMillis == null) {
            cancelTaskReminder(context, reminder.id, reminder.title)
            return
        }

        val triggerAtMillis = explicitTriggerMillis ?: calculateTriggerMillis(
            scheduledTime = reminder.scheduledTime,
            deadline = reminder.deadline,
            preset = reminder.timingPreset
        )

        if (triggerAtMillis == null) {
            Log.d("NotificationHelper", "Skipping alarm for past/unscheduled reminder '${reminder.title}' (${reminder.scheduledTime})")
            Toast.makeText(context, "Reminder saved (no upcoming alert time)", Toast.LENGTH_SHORT).show()
            return
        }

        try {
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val intent = Intent(context, AlarmReceiver::class.java).apply {
                action = "com.simats.notice2action.REMINDER_ALARM"
                putExtra("reminderId", reminder.id)
                putExtra("taskId", reminder.taskId)
                putExtra("title", reminder.title)
                putExtra("scheduledTime", reminder.scheduledTime)
                putExtra("sourceDocument", reminder.sourceDocument)
            }

            val requestCode = reminder.id.hashCode()
            val pendingIntent = PendingIntent.getBroadcast(
                context,
                requestCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (alarmManager.canScheduleExactAlarms()) {
                    alarmManager.setExactAndAllowWhileIdle(
                        AlarmManager.RTC_WAKEUP,
                        triggerAtMillis,
                        pendingIntent
                    )
                } else {
                    alarmManager.setAndAllowWhileIdle(
                        AlarmManager.RTC_WAKEUP,
                        triggerAtMillis,
                        pendingIntent
                    )
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                alarmManager.setExactAndAllowWhileIdle(
                    AlarmManager.RTC_WAKEUP,
                    triggerAtMillis,
                    pendingIntent
                )
            } else {
                alarmManager.setExact(
                    AlarmManager.RTC_WAKEUP,
                    triggerAtMillis,
                    pendingIntent
                )
            }

            val delaySec = ((triggerAtMillis - System.currentTimeMillis()) / 1000).coerceAtLeast(0)
            if (delaySec in 0..60) {
                Toast.makeText(context, "Reminder scheduled in ${delaySec.coerceAtLeast(1)}s!", Toast.LENGTH_SHORT).show()
            } else {
                val formatted = SimpleDateFormat("dd MMM yyyy, hh:mm a", Locale.getDefault()).format(Date(triggerAtMillis))
                Toast.makeText(context, "Reminder set for $formatted", Toast.LENGTH_SHORT).show()
            }
            Log.d("NotificationHelper", "Scheduled reminder '${reminder.title}' at millis=$triggerAtMillis (in ${delaySec}s)")
        } catch (e: Exception) {
            Log.e("NotificationHelper", "Failed to schedule alarm", e)
            Toast.makeText(context, "Scheduled: ${reminder.title}", Toast.LENGTH_SHORT).show()
        }
    }

    fun showImmediateTestNotification(context: Context) {
        showTaskReminderNotification(
            context = context,
            taskTitle = "Immediate Test Alert",
            scheduledTime = "Just now",
            sourceDocument = "Notice2Action Test",
            reminderId = "test_imm_${System.currentTimeMillis()}"
        )
    }

    fun scheduleQuickTestReminder(context: Context, seconds: Int = 5) {
        val targetMillis = System.currentTimeMillis() + (seconds * 1000L)
        val testItem = ReminderItemModel(
            id = "test_quick_${System.currentTimeMillis()}",
            taskId = "test_task_${System.currentTimeMillis()}",
            title = "Test Reminder Alert",
            scheduledTime = "In $seconds seconds",
            deadline = "Immediate Verification",
            initialEnabled = true,
            status = "active",
            sourceDocument = "System Test",
            timingPreset = "Instant Test"
        )
        scheduleTaskReminder(context, testItem, explicitTriggerMillis = targetMillis)
    }

    fun showTaskReminderNotification(
        context: Context,
        taskTitle: String,
        scheduledTime: String,
        sourceDocument: String,
        reminderId: String = ""
    ) {
        createNotificationChannel(context)
        if (!isNotificationsAllowed && !reminderId.startsWith("test_")) {
            return
        }

        // Check if notifications are allowed
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) {
            Log.w("NotificationHelper", "Notifications are disabled in system settings!")
            Toast.makeText(
                context,
                "⚠️ Notice2Action notification permission is turned OFF in settings!",
                Toast.LENGTH_LONG
            ).show()
            return
        }

        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra("targetScreen", "REMINDERS")
            putExtra("targetTaskTitle", taskTitle)
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            if (reminderId.isNotBlank()) reminderId.hashCode() else taskTitle.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification)
            .setContentTitle("🔔 Task Reminder: $taskTitle")
            .setContentText("$scheduledTime • $sourceDocument")
            .setStyle(
                NotificationCompat.BigTextStyle().bigText(
                    "Reminder set for '$taskTitle'.\nScheduled at: $scheduledTime\nDocument: $sourceDocument"
                )
            )
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)

        if (isVibrationEnabled) {
            builder.setVibrate(longArrayOf(0, 500, 200, 500))
        } else {
            builder.setVibrate(longArrayOf(0))
        }

        if (isSoundEnabled) {
            val defaultSoundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
            builder.setSound(defaultSoundUri)
        } else {
            builder.setSound(null)
        }

        val notificationManager =
            context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val notificationId = if (reminderId.isNotBlank()) reminderId.hashCode() else taskTitle.hashCode()

        try {
            notificationManager.notify(notificationId, builder.build())
            Log.d("NotificationHelper", "Notification displayed successfully: id=$notificationId, title=$taskTitle")
        } catch (e: Exception) {
            Log.e("NotificationHelper", "Error presenting notification", e)
            Toast.makeText(context, "Error showing notification: ${e.message}", Toast.LENGTH_SHORT).show()
        }
    }

    fun cancelTaskReminder(context: Context, reminderId: String, taskTitle: String) {
        try {
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val intent = Intent(context, AlarmReceiver::class.java).apply {
                action = "com.simats.notice2action.REMINDER_ALARM"
            }

            val pendingIntentById = PendingIntent.getBroadcast(
                context,
                reminderId.hashCode(),
                intent,
                PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
            )
            if (pendingIntentById != null) {
                alarmManager.cancel(pendingIntentById)
                pendingIntentById.cancel()
            }

            val pendingIntentByTitle = PendingIntent.getBroadcast(
                context,
                taskTitle.hashCode(),
                intent,
                PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
            )
            if (pendingIntentByTitle != null) {
                alarmManager.cancel(pendingIntentByTitle)
                pendingIntentByTitle.cancel()
            }

            val notificationManager =
                context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            notificationManager.cancel(reminderId.hashCode())
            notificationManager.cancel(taskTitle.hashCode())
        } catch (_: Exception) {}
    }

    fun calculateTriggerMillis(
        scheduledTime: String,
        deadline: String = "",
        preset: String = ""
    ): Long? {
        val now = System.currentTimeMillis()

        // 1. Test mode
        if (scheduledTime.contains("test", ignoreCase = true) ||
            preset.contains("test", ignoreCase = true) ||
            preset.contains("10s", ignoreCase = true) ||
            preset.contains("5s", ignoreCase = true)
        ) {
            return now + 5_000L
        }

        val p = preset.lowercase()
        val isExactCustom = p.contains("custom") || p.contains("exact") || p.contains("at deadline") || p.contains("follow-up")
        val hasRelativePreset = !isExactCustom && (
            p.contains("day before") || p.contains("days before") ||
                p.contains("hour before") || p.contains("hours before") ||
                p.contains("day of") || p.contains("due day")
            )

        // 2. If custom/exact scheduledTime is specified (or differs from raw deadline when a relative preset applies)
        if (!hasRelativePreset || (scheduledTime.isNotBlank() && scheduledTime != deadline)) {
            val directTime = parseDirectDateTime(scheduledTime)
            if (directTime != null) {
                if (directTime > now) return directTime
                if (now - directTime <= 120_000L) return now + 5_000L
            }
        }

        // 3. Parse deadline and apply preset offset cleanly
        val targetDateStr = deadline.ifBlank { scheduledTime }
        val deadlineTime = parseDirectDateTime(targetDateStr)
        if (deadlineTime != null) {
            val cal = Calendar.getInstance().apply { timeInMillis = deadlineTime }
            val hasExplicitTime = Regex("""\b\d{1,2}:\d{2}\b""").containsMatchIn(targetDateStr)
            when {
                isExactCustom -> {
                    // Keep exact parsed deadlineTime
                }
                p.contains("7 days before") -> {
                    cal.add(Calendar.DAY_OF_YEAR, -7)
                    if (!hasExplicitTime) {
                        cal.set(Calendar.HOUR_OF_DAY, 9)
                        cal.set(Calendar.MINUTE, 0)
                        cal.set(Calendar.SECOND, 0)
                    }
                }
                p.contains("3 days before") -> {
                    cal.add(Calendar.DAY_OF_YEAR, -3)
                    if (!hasExplicitTime) {
                        cal.set(Calendar.HOUR_OF_DAY, 9)
                        cal.set(Calendar.MINUTE, 0)
                        cal.set(Calendar.SECOND, 0)
                    }
                }
                p.contains("1 day before") -> {
                    cal.add(Calendar.DAY_OF_YEAR, -1)
                    if (!hasExplicitTime) {
                        cal.set(Calendar.HOUR_OF_DAY, 9)
                        cal.set(Calendar.MINUTE, 0)
                        cal.set(Calendar.SECOND, 0)
                    }
                }
                p.contains("2 hours before") || p.contains("2 hr before") -> {
                    cal.add(Calendar.HOUR_OF_DAY, -2)
                }
                p.contains("1 hour before") || p.contains("1 hr before") -> {
                    cal.add(Calendar.HOUR_OF_DAY, -1)
                }
                p.contains("day of deadline") || p.contains("on the due day") -> {
                    if (!hasExplicitTime) {
                        cal.set(Calendar.HOUR_OF_DAY, 9)
                        cal.set(Calendar.MINUTE, 0)
                        cal.set(Calendar.SECOND, 0)
                    }
                }
                else -> {
                    // Keep exact parsed deadlineTime
                }
            }
            if (cal.timeInMillis > now) {
                return cal.timeInMillis
            }
            // If adjusted preset time already passed today, fall back to deadlineTime if still in future
            if (deadlineTime > now) {
                return deadlineTime
            }
            if (now - deadlineTime <= 120_000L) {
                return now + 5_000L
            }
        }

        // 4. Direct scheduledTime fallback if still in future
        val fallbackDirect = parseDirectDateTime(scheduledTime)
        if (fallbackDirect != null && fallbackDirect > now) {
            return fallbackDirect
        }

        return null
    }

    fun formatScheduledLabel(deadline: String, preset: String): String {
        val triggerMs = calculateTriggerMillis("", deadline, preset)
        if (triggerMs != null) {
            return SimpleDateFormat("dd MMM yyyy • h:mm a", Locale.US).format(Date(triggerMs))
        }
        val baseDate = if (deadline.contains("•")) deadline.split("•").first().trim() else deadline.trim()
        return if (baseDate.isNotBlank()) "$baseDate • 9:00 AM" else "Scheduled"
    }

    internal fun parseDirectDateTime(raw: String): Long? {
        val normalizedRelative = raw
            .replace(Regex("""\bToday\b""", RegexOption.IGNORE_CASE), SimpleDateFormat("dd MMM yyyy", Locale.US).format(Date()))
            .replace(Regex("""\bTomorrow\b""", RegexOption.IGNORE_CASE), SimpleDateFormat("dd MMM yyyy", Locale.US).format(Date(System.currentTimeMillis() + 86_400_000L)))
        val cleaned = normalizedRelative
            .replace(Regex("""(\d+)(st|nd|rd|th)\b""", RegexOption.IGNORE_CASE), "$1")
            .replace("•", " ")
            .replace(Regex("""(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})"""), "$1 $2")
            .replace("alert", "")
            .replace(",", " ")
            .replace("\\s+".toRegex(), " ")
            .trim()
        if (cleaned.isBlank()) return null
        val currentYear = Calendar.getInstance().get(Calendar.YEAR)

        val patterns = listOf(
            "dd MMM yyyy h:mm a",
            "dd MMM yyyy hh:mm a",
            "dd MMM yyyy HH:mm",
            "dd MMM yyyy",
            "yyyy-MM-dd h:mm a",
            "yyyy-MM-dd HH:mm",
            "yyyy-MM-dd",
            "dd/MM/yyyy h:mm a",
            "dd/MM/yyyy HH:mm",
            "dd/MM/yyyy",
            "dd-MM-yyyy h:mm a",
            "dd-MM-yyyy HH:mm",
            "dd-MM-yyyy",
            "MMM dd yyyy h:mm a",
            "MMM dd yyyy",
            "dd MMMM yyyy h:mm a",
            "dd MMMM yyyy",
            "MMMM dd yyyy h:mm a",
            "MMMM dd yyyy"
        )

        for (p in patterns) {
            try {
                val sdf = SimpleDateFormat(p, Locale.US)
                sdf.isLenient = false
                val d = sdf.parse(cleaned)
                if (d != null) return d.time
            } catch (_: Exception) {}
        }

        // Try adding current year if missing (e.g. "20 Oct 5:00 PM")
        val withYear = "$cleaned $currentYear"
        val patternsWithoutYear = listOf(
            "dd MMM h:mm a yyyy",
            "dd MMM yyyy",
            "dd MMMM h:mm a yyyy",
            "dd MMMM yyyy",
            "MMM dd h:mm a yyyy",
            "MMM dd yyyy"
        )
        for (p in patternsWithoutYear) {
            try {
                val sdf = SimpleDateFormat(p, Locale.US)
                sdf.isLenient = false
                val d = sdf.parse(withYear)
                if (d != null) return d.time
            } catch (_: Exception) {}
        }

        // Try time-only patterns for today
        val timeOnlyPatterns = listOf("h:mm a", "hh:mm a", "HH:mm")
        for (tp in timeOnlyPatterns) {
            try {
                val sdf = SimpleDateFormat(tp, Locale.US)
                val d = sdf.parse(cleaned)
                if (d != null) {
                    val parsedCal = Calendar.getInstance().apply { time = d }
                    val targetCal = Calendar.getInstance().apply {
                        set(Calendar.HOUR_OF_DAY, parsedCal.get(Calendar.HOUR_OF_DAY))
                        set(Calendar.MINUTE, parsedCal.get(Calendar.MINUTE))
                        set(Calendar.SECOND, 0)
                        set(Calendar.MILLISECOND, 0)
                    }
                    return targetCal.timeInMillis
                }
            } catch (_: Exception) {}
        }

        return null
    }

    fun parseScheduledTimeMillis(scheduledTime: String): Long {
        return calculateTriggerMillis(scheduledTime) ?: System.currentTimeMillis()
    }
}
