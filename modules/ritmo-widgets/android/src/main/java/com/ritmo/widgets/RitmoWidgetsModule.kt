package com.ritmo.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import androidx.core.net.toUri
import androidx.core.content.edit
import android.os.Bundle
import android.widget.RemoteViews
import android.widget.Toast
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private const val CACHE = "ritmo_widget_days"
private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
private fun today() = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
private fun snapshot(context: Context): JSONObject {
    val data = context.getSharedPreferences(CACHE, Context.MODE_PRIVATE).getString("data", null)
    return runCatching { JSONObject(data ?: "{}") }.getOrDefault(JSONObject())
}

class RitmoWidgetsModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("RitmoWidgets")
        AsyncFunction("publish") { json: String ->
            val context = requireNotNull(appContext.reactContext)
            context.getSharedPreferences(CACHE, Context.MODE_PRIVATE).edit { putString("data", json) }
            TasksWidget().render(context)
            HabitsWidget().render(context)
        }
        AsyncFunction("failure") {
            val context = requireNotNull(appContext.reactContext)
            android.os.Handler(context.mainLooper).post {
                Toast.makeText(context, "Обновите данные в Ritmo", Toast.LENGTH_SHORT).show()
            }
        }
    }
}

class WidgetActionService : HeadlessJsTaskService() {
    override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
        val command = intent?.getStringExtra("command") ?: return null
        val day = snapshot(this).optJSONObject("days")?.optJSONObject(today())
        val valid = listOf("tasks", "habits").any { kind ->
            val rows = day?.optJSONObject(kind)?.optJSONArray("rows") ?: return@any false
            (0 until rows.length()).any { rows.getJSONObject(it).optString("command") == command }
        }
        if (!valid) {
            TasksWidget().render(this)
            HabitsWidget().render(this)
            stopSelf()
            return null
        }
        val data = Arguments.createMap()
        data.putString("command", command)
        return HeadlessJsTaskConfig("RitmoWidget", data, 30000L, true)
    }
}

class TasksWidget : DailyWidget("tasks")
class HabitsWidget : DailyWidget("habits")

abstract class DailyWidget(private val kind: String) : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = render(context)

    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) =
        render(context)

    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_DATE_CHANGED, Intent.ACTION_TIMEZONE_CHANGED -> render(context)
            else -> super.onReceive(context, intent)
        }
    }

    private fun open(context: Context, target: String): PendingIntent {
        val intent = Intent(Intent.ACTION_VIEW, "ritmo://widget/$target".toUri())
            .setClassName(context.packageName, context.packageName + ".MainActivity")
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        return PendingIntent.getActivity(context, 0, intent, FLAGS)
    }

    private fun action(context: Context, item: JSONObject): PendingIntent {
        val uri = "ritmo://mark/$kind/${item.getLong("id")}".toUri()
        val intent = Intent(context, WidgetActionService::class.java)
            .setData(uri).putExtra("command", item.getString("command"))
        return PendingIntent.getService(context, 0, intent, FLAGS)
    }

    fun render(context: Context) {
        val manager = AppWidgetManager.getInstance(context)
        val ids = manager.getAppWidgetIds(ComponentName(context, javaClass))
        if (ids.isEmpty()) return
        val data = snapshot(context)
        val date = today()
        val plan = data.optJSONObject("days")?.optJSONObject(date)?.optJSONObject(kind)
        val isTask = kind == "tasks"
        val config = context.resources.configuration
        val night = when (data.optString("theme")) {
            "dark" -> true
            "light" -> false
            else -> config.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
        }
        val text = if (night) 0xFFEDF2FA.toInt() else 0xFF18253D.toInt()
        val accent = if (night) 0xFFA8C3FF.toInt() else 0xFF315EB4.toInt()
        val openList = open(context, kind)
        val total = plan?.optInt("total") ?: 0
        val done = plan?.optInt("done") ?: 0
        val items = plan?.optJSONArray("rows")
        for (id in ids) {
            val views = RemoteViews(context.packageName, R.layout.ritmo_widget)
            views.setInt(R.id.ritmo_card, "setBackgroundResource",
                if (night) R.drawable.ritmo_widget_dark else R.drawable.ritmo_widget_light)
            views.setTextViewText(R.id.ritmo_heading, if (isTask) "Сегодня" else "Привычки")
            views.setTextColor(R.id.ritmo_heading, text)
            views.setTextColor(R.id.ritmo_add, accent)
            views.setContentDescription(R.id.ritmo_add, if (isTask) "Добавить задачу" else "Добавить привычку")
            views.setOnClickPendingIntent(R.id.ritmo_card, openList)
            views.setOnClickPendingIntent(R.id.ritmo_add, open(context, "$kind/add"))
            views.setTextColor(R.id.ritmo_balance, if (night) 0xFFEFD084.toInt() else 0xFF92640A.toInt())
            views.setTextViewText(R.id.ritmo_balance, if (plan != null) "◈ " + data.optLong("balance") else "")
            views.setContentDescription(R.id.ritmo_balance, "Монет: " + data.optLong("balance"))
            val caption = when {
                plan == null -> "Нажми, чтобы обновить"
                total == 0 -> if (isTask) "На сегодня задач нет" else "На сегодня привычек нет"
                else -> "Выполнено $done из $total"
            }
            views.setTextViewText(R.id.ritmo_count, caption)
            views.setTextColor(R.id.ritmo_count, accent)
            views.setProgressBar(R.id.ritmo_progress, maxOf(1, total), done, false)
            views.removeAllViews(R.id.ritmo_rows)
            val options = manager.getAppWidgetOptions(id)
            val height = options.getInt(if (config.orientation == Configuration.ORIENTATION_LANDSCAPE)
                AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT else AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 200)
            val capacity = ((height - 94) / 48).coerceIn(1, 6)
            if (items != null) for (i in 0 until minOf(capacity, items.length())) {
                val item = items.getJSONObject(i)
                val row = RemoteViews(context.packageName, R.layout.ritmo_widget_row)
                val title = item.getString("title")
                val count = item.getInt("count")
                val repeat = item.optBoolean("repeat")
                row.setTextViewText(R.id.ritmo_title, if (repeat) "$title · $count" else title)
                row.setTextColor(R.id.ritmo_title, text)
                row.setTextViewText(R.id.ritmo_mark, if (repeat) "+" else if (count > 0) "✓" else "○")
                row.setTextColor(R.id.ritmo_mark, accent)
                row.setContentDescription(R.id.ritmo_mark, when {
                    repeat -> "Добавить выполнение: $title"
                    count > 0 -> "Выполнено: $title"
                    else -> "Отметить: $title"
                })
                val click = if (count == 0 || repeat) action(context, item) else openList
                row.setOnClickPendingIntent(R.id.ritmo_mark, click)
                row.setOnClickPendingIntent(R.id.ritmo_title, openList)
                views.addView(R.id.ritmo_rows, row)
            }
            manager.updateAppWidget(id, views)
        }
    }
}
