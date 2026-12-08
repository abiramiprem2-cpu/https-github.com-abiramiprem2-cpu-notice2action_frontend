package com.simats.notice2action

import com.simats.notice2action.data.NotificationHelper
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

class NotificationHelperReminderTimeTest {

    @Test
    fun exactReminderTime_preservesUserHourAndMinute() {
        val target = Calendar.getInstance().apply {
            add(Calendar.DAY_OF_YEAR, 1)
            set(Calendar.HOUR_OF_DAY, 14)
            set(Calendar.MINUTE, 35)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val formatted = SimpleDateFormat("dd MMM yyyy • h:mm a", Locale.US).format(target.time)

        val triggerMillis = NotificationHelper.calculateTriggerMillis(
            scheduledTime = formatted,
            deadline = formatted,
            preset = "Exact reminder time"
        )

        assertNotNull(triggerMillis)
        val resultCal = Calendar.getInstance().apply { timeInMillis = triggerMillis!! }
        assertEquals(14, resultCal.get(Calendar.HOUR_OF_DAY))
        assertEquals(35, resultCal.get(Calendar.MINUTE))
    }

    @Test
    fun dayOfDeadline_withExplicitTime_preservesExplicitTime() {
        val target = Calendar.getInstance().apply {
            add(Calendar.DAY_OF_YEAR, 2)
            set(Calendar.HOUR_OF_DAY, 16)
            set(Calendar.MINUTE, 20)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val formatted = SimpleDateFormat("dd MMM yyyy • h:mm a", Locale.US).format(target.time)

        val triggerMillis = NotificationHelper.calculateTriggerMillis(
            scheduledTime = formatted,
            deadline = formatted,
            preset = "Day of deadline"
        )

        assertNotNull(triggerMillis)
        val resultCal = Calendar.getInstance().apply { timeInMillis = triggerMillis!! }
        assertEquals(16, resultCal.get(Calendar.HOUR_OF_DAY))
        assertEquals(20, resultCal.get(Calendar.MINUTE))
    }

    @Test
    fun oneDayBefore_whenOffsetAlreadyPassed_fallsBackToFutureDeadline() {
        val target = Calendar.getInstance().apply {
            add(Calendar.MINUTE, 15)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val formatted = SimpleDateFormat("dd MMM yyyy • h:mm a", Locale.US).format(target.time)

        val triggerMillis = NotificationHelper.calculateTriggerMillis(
            scheduledTime = "",
            deadline = formatted,
            preset = "1 day before (9:00 AM)"
        )

        assertNotNull(triggerMillis)
        assertTrue(triggerMillis!! > System.currentTimeMillis())
        val resultCal = Calendar.getInstance().apply { timeInMillis = triggerMillis }
        assertEquals(target.get(Calendar.HOUR_OF_DAY), resultCal.get(Calendar.HOUR_OF_DAY))
        assertEquals(target.get(Calendar.MINUTE), resultCal.get(Calendar.MINUTE))
    }

    @Test
    fun formatScheduledLabel_producesParseableFutureTimestamp() {
        val target = Calendar.getInstance().apply {
            add(Calendar.DAY_OF_YEAR, 3)
            set(Calendar.HOUR_OF_DAY, 11)
            set(Calendar.MINUTE, 15)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val input = SimpleDateFormat("dd MMM yyyy • h:mm a", Locale.US).format(target.time)
        val label = NotificationHelper.formatScheduledLabel(input, "Exact reminder time")

        val parsed = NotificationHelper.parseDirectDateTime(label)
        assertNotNull(parsed)
    }
}
