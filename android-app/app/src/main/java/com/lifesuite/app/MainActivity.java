package com.lifesuite.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.util.Calendar;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private WebView myWebView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        myWebView = findViewById(R.id.webview);
        WebSettings webSettings = myWebView.getSettings();
        
        // Enable Javascript and local storage capabilities
        webSettings.setJavaScriptEnabled(true);
        webSettings.setDomStorageEnabled(true);
        webSettings.setDatabaseEnabled(true);
        webSettings.setAllowFileAccess(true);
        webSettings.setAllowContentAccess(true);

        // Respect the HTML device-width viewport instead of rendering a desktop
        // canvas and shrinking it. CSS handles layout at the real phone width.
        webSettings.setUseWideViewPort(true);
        webSettings.setLoadWithOverviewMode(true);
        webSettings.setTextZoom(100);
        webSettings.setSupportZoom(false);
        webSettings.setBuiltInZoomControls(false);
        webSettings.setDisplayZoomControls(false);
        webSettings.setCacheMode(WebSettings.LOAD_DEFAULT);

        // LifeSuite has one intentional inner vertical scroller. Disable the
        // WebView's outer glow/bars so touch scrolling is not split between two.
        myWebView.setHorizontalScrollBarEnabled(false);
        myWebView.setVerticalScrollBarEnabled(false);
        myWebView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        myWebView.addJavascriptInterface(new ThemeBridge(), "AndroidThemeBridge");
        myWebView.addJavascriptInterface(new NotificationBridge(), "AndroidNotificationBridge");

        // Keep page navigation inside the webview instead of system browser
        myWebView.setWebViewClient(new WebViewClient());

        // Load the local HTML file packaged inside the assets
        myWebView.loadUrl("file:///android_asset/index.html");
    }

    public class ThemeBridge {
        @JavascriptInterface
        public void setLauncherTheme(String theme) {
            runOnUiThread(() -> {
                String selected = "DefaultLauncher";
                if ("nature".equals(theme)) selected = "NatureLauncher";
                if ("beach".equals(theme)) selected = "BeachLauncher";
                PackageManager pm = getPackageManager();
                String[] aliases = {"DefaultLauncher", "SukunaLauncher", "NatureLauncher", "BeachLauncher"};
                for (String alias : aliases) {
                    ComponentName component = new ComponentName(MainActivity.this, getPackageName() + "." + alias);
                    int state = alias.equals(selected)
                        ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                        : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
                    pm.setComponentEnabledSetting(component, state, PackageManager.DONT_KILL_APP);
                }
            });
        }
    }

    public class NotificationBridge {
        @JavascriptInterface
        public void requestNotificationPermission() {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                    && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 41));
            }
        }

        @JavascriptInterface
        public boolean hasOverlayPermission() {
            return Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(MainActivity.this);
        }

        @JavascriptInterface
        public void requestOverlayPermission() {
            if (hasOverlayPermission()) return;
            Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + getPackageName()));
            runOnUiThread(() -> startActivity(intent));
        }

        @JavascriptInterface
        public void showTestAlert() {
            Intent alert = new Intent(MainActivity.this, OverlayAlertReceiver.class);
            alert.putExtra("title", "LifeSuite alert");
            alert.putExtra("message", "Your custom routine alerts are ready.");
            sendBroadcast(alert);
        }

        @JavascriptInterface
        public void syncRoutineAlarms(String json) {
            try {
                AlarmManager alarms = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                SharedPreferences prefs = getSharedPreferences("lifesuite_alarms", MODE_PRIVATE);
                Set<String> oldCodes = prefs.getStringSet("request_codes", new HashSet<>());
                for (String code : oldCodes) {
                    Intent cancelIntent = new Intent(MainActivity.this, OverlayAlertReceiver.class);
                    PendingIntent pending = PendingIntent.getBroadcast(MainActivity.this, Integer.parseInt(code), cancelIntent,
                            PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
                    if (pending != null) alarms.cancel(pending);
                }

                JSONArray items = new JSONArray(json);
                Set<String> newCodes = new HashSet<>();
                for (int i = 0; i < items.length(); i++) {
                    JSONObject item = items.getJSONObject(i);
                    String[] time = item.getString("time").split(":");
                    if (time.length != 2) continue;
                    Calendar when = Calendar.getInstance();
                    when.set(Calendar.HOUR_OF_DAY, Integer.parseInt(time[0]));
                    when.set(Calendar.MINUTE, Integer.parseInt(time[1]));
                    when.set(Calendar.SECOND, 0);
                    when.set(Calendar.MILLISECOND, 0);
                    if (when.getTimeInMillis() <= System.currentTimeMillis()) when.add(Calendar.DAY_OF_YEAR, 1);

                    int requestCode = item.getString("id").hashCode() & 0x7fffffff;
                    Intent alert = new Intent(MainActivity.this, OverlayAlertReceiver.class);
                    alert.putExtra("title", item.optString("title", "Daily Program"));
                    alert.putExtra("message", item.optString("message", "Scheduled routine"));
                    alert.putExtra("hour", Integer.parseInt(time[0]));
                    alert.putExtra("minute", Integer.parseInt(time[1]));
                    alert.putExtra("request_code", requestCode);
                    PendingIntent pending = PendingIntent.getBroadcast(MainActivity.this, requestCode, alert,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                    alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when.getTimeInMillis(), pending);
                    newCodes.add(String.valueOf(requestCode));
                }
                prefs.edit().putStringSet("request_codes", newCodes).apply();
            } catch (Exception ignored) {
                // Invalid routine rows are ignored; the web app remains usable.
            }
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (myWebView != null) {
            boolean enabled = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(this);
            myWebView.post(() -> myWebView.evaluateJavascript(
                    "if(window.updateAndroidAlertStatus) window.updateAndroidAlertStatus(" + enabled + ");", null));
        }
    }

    @Override
    public void onBackPressed() {
        if (myWebView.canGoBack()) {
            myWebView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
