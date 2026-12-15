package com.carepluse.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.telephony.SmsManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import java.util.ArrayList;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends AppCompatActivity {
    private static final String APP_URL =
        "https://adlaboinasatya-jpg.github.io/medicare-companion/";
    private static final int SMS_PERMISSION_REQUEST_CODE = 1001;

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private TextToSpeech textToSpeech;
    private volatile boolean ttsReady = false;

    private final ActivityResultLauncher<Intent> fileChooserLauncher =
        registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                if (filePathCallback == null) return;
                Uri[] uris = null;
                if (result.getResultCode() == RESULT_OK && result.getData() != null) {
                    Uri single = result.getData().getData();
                    if (single != null) {
                        uris = new Uri[] { single };
                    }
                }
                filePathCallback.onReceiveValue(uris);
                filePathCallback = null;
            }
        );

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        initNativeTextToSpeech();

        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.addJavascriptInterface(new CarePluseBridge(), "AndroidMediCare");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme();
                if ("tel".equals(scheme) || "sms".equals(scheme)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {
                    }
                    return true;
                }
                String host = uri.getHost();
                if (host != null && host.equals("adlaboinasatya-jpg.github.io")) {
                    return false;
                }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(
                WebView view,
                ValueCallback<Uri[]> callback,
                FileChooserParams params
            ) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    Intent intent = params.createIntent();
                    fileChooserLauncher.launch(intent);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }
        });

        requestSmsPermissionIfNeeded();
        webView.loadUrl(APP_URL);
    }

    private void initNativeTextToSpeech() {
        textToSpeech = new TextToSpeech(getApplicationContext(), status -> {
            if (status == TextToSpeech.SUCCESS) {
                ttsReady = true;
                try {
                    AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build();
                    textToSpeech.setAudioAttributes(attrs);
                } catch (Exception ignored) {
                }

                textToSpeech.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override
                    public void onStart(String utteranceId) {
                    }

                    @Override
                    public void onDone(String utteranceId) {
                        notifyWebSpeechDone();
                    }

                    @Override
                    public void onError(String utteranceId) {
                        notifyWebSpeechDone();
                    }
                });
            }
        });
    }

    private void notifyWebSpeechDone() {
        if (webView == null) return;
        webView.post(() ->
            webView.evaluateJavascript(
                "if (window.__onNativeSpeechDone) { window.__onNativeSpeechDone(); }",
                null
            )
        );
    }

    private boolean hasSmsPermission() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.SEND_SMS)
            == PackageManager.PERMISSION_GRANTED;
    }

    private void requestSmsPermissionIfNeeded() {
        if (!hasSmsPermission()) {
            ActivityCompat.requestPermissions(
                this,
                new String[] { Manifest.permission.SEND_SMS },
                SMS_PERMISSION_REQUEST_CODE
            );
        }
    }

    private Locale getLocaleForCode(String langCode) {
        if ("te".equalsIgnoreCase(langCode)) {
            return new Locale("te", "IN");
        }
        if ("hi".equalsIgnoreCase(langCode)) {
            return new Locale("hi", "IN");
        }
        return new Locale("en", "IN");
    }

    private Voice findMatchingNativeVoice(String langCode, String preferredVoiceName) {
        if (textToSpeech == null) return null;
        try {
            Set<Voice> voices = textToSpeech.getVoices();
            if (voices == null || voices.isEmpty()) return null;

            String prefix = langCode == null ? "en" : langCode.toLowerCase(Locale.US);
            ArrayList<Voice> matching = new ArrayList<>();
            for (Voice v : voices) {
                if (v == null || v.getLocale() == null) continue;
                String vLang = v.getLocale().getLanguage().toLowerCase(Locale.US);
                if (vLang.equals(prefix)) {
                    matching.add(v);
                }
            }
            if (matching.isEmpty()) return null;

            // Exact native voice name selected by user
            if (preferredVoiceName != null && !preferredVoiceName.isEmpty()
                    && !preferredVoiceName.startsWith("preset:")) {
                for (Voice v : matching) {
                    if (preferredVoiceName.equals(v.getName())) {
                        return v;
                    }
                }
            }

            // Preset matching (e.g. Indian Telugu Female vs Male)
            boolean wantMale = preferredVoiceName != null && preferredVoiceName.contains("-male");
            boolean wantFemale = preferredVoiceName != null
                && (preferredVoiceName.contains("-female") || preferredVoiceName.contains("-elder"));

            Voice best = null;
            int bestScore = -1;
            for (Voice v : matching) {
                int score = 0;
                String name = v.getName().toLowerCase(Locale.US);
                String country = v.getLocale().getCountry().toUpperCase(Locale.US);
                if ("IN".equals(country)) score += 60;
                if (v.getQuality() >= Voice.QUALITY_HIGH) score += 25;
                if (!v.isNetworkConnectionRequired()) score += 10;

                if (wantMale && (name.contains("tem") || name.contains("male") || name.contains("mohan") || name.contains("madhur"))) {
                    score += 50;
                }
                if (wantFemale && (name.contains("tef") || name.contains("female") || name.contains("shruti") || name.contains("swara"))) {
                    score += 50;
                }

                if (score > bestScore) {
                    bestScore = score;
                    best = v;
                }
            }
            return best;
        } catch (Exception ignored) {
            return null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (textToSpeech != null) {
            try {
                textToSpeech.stop();
                textToSpeech.shutdown();
            } catch (Exception ignored) {
            }
        }
        super.onDestroy();
    }

    private class CarePluseBridge {
        @JavascriptInterface
        public boolean isAutoSmsReady() {
            return hasSmsPermission();
        }

        @JavascriptInterface
        public void requestSmsPermission() {
            runOnUiThread(MainActivity.this::requestSmsPermissionIfNeeded);
        }

        @JavascriptInterface
        public String getNativeVoices(String langCode) {
            JSONArray arr = new JSONArray();
            if (!ttsReady || textToSpeech == null) {
                return arr.toString();
            }
            try {
                Set<Voice> voices = textToSpeech.getVoices();
                if (voices == null) return arr.toString();
                String prefix = langCode == null ? "en" : langCode.toLowerCase(Locale.US);
                int idx = 1;
                for (Voice v : voices) {
                    if (v == null || v.getLocale() == null) continue;
                    if (!v.getLocale().getLanguage().toLowerCase(Locale.US).equals(prefix)) {
                        continue;
                    }
                    String nameLower = v.getName().toLowerCase(Locale.US);
                    String tag = v.getLocale().toLanguageTag();
                    String genderHint =
                        (nameLower.contains("tem") || nameLower.contains("male"))
                            ? "Male"
                            : (nameLower.contains("tef") || nameLower.contains("female"))
                            ? "Female"
                            : ("Voice " + idx);
                    String langLabel =
                        "te".equals(prefix)
                            ? "Indian Telugu"
                            : "hi".equals(prefix)
                            ? "Indian Hindi"
                            : "Indian English";
                    JSONObject obj = new JSONObject();
                    obj.put("id", v.getName());
                    obj.put("label", "Android " + langLabel + " • " + genderHint + " (" + tag + ")");
                    obj.put("lang", tag);
                    arr.put(obj);
                    idx++;
                }
            } catch (Exception ignored) {
            }
            return arr.toString();
        }

        @JavascriptInterface
        public boolean speakNative(
            String text,
            String langCode,
            float pitch,
            float rate,
            String preferredVoiceName
        ) {
            if (!ttsReady || textToSpeech == null || text == null || text.trim().isEmpty()) {
                return false;
            }
            try {
                Locale locale = getLocaleForCode(langCode);
                int langResult = textToSpeech.setLanguage(locale);
                if (langResult == TextToSpeech.LANG_MISSING_DATA
                        || langResult == TextToSpeech.LANG_NOT_SUPPORTED) {
                    if ("en".equalsIgnoreCase(langCode)) {
                        textToSpeech.setLanguage(Locale.US);
                    }
                }

                Voice chosenVoice = findMatchingNativeVoice(langCode, preferredVoiceName);
                if (chosenVoice != null) {
                    textToSpeech.setVoice(chosenVoice);
                }

                float safePitch = Math.max(0.8f, Math.min(1.25f, pitch));
                float safeRate = Math.max(0.75f, Math.min(1.2f, rate));
                textToSpeech.setPitch(safePitch);
                textToSpeech.setSpeechRate(safeRate);

                String uttId = "carepluse_" + System.currentTimeMillis();
                Bundle params = new Bundle();
                params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);
                int speakCode = textToSpeech.speak(
                    text.trim(),
                    TextToSpeech.QUEUE_FLUSH,
                    params,
                    uttId
                );
                return speakCode == TextToSpeech.SUCCESS;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void stopNativeSpeech() {
            if (textToSpeech != null) {
                try {
                    textToSpeech.stop();
                } catch (Exception ignored) {
                }
            }
        }

        @JavascriptInterface
        public String sendAutoSms(String rawPhone, String rawMessage) {
            if (!hasSmsPermission()) {
                return "ERR:NO_PERMISSION";
            }
            if (rawPhone == null || rawMessage == null) {
                return "ERR:INVALID_INPUT";
            }

            String trimmed = rawPhone.trim();
            boolean hasPlus = trimmed.startsWith("+");
            String digits = trimmed.replaceAll("[^0-9]", "");
            if (digits.length() < 7 || digits.length() > 15) {
                return "ERR:INVALID_PHONE";
            }
            String cleanPhone = hasPlus ? ("+" + digits) : digits;
            String cleanMessage = rawMessage.trim();
            if (cleanMessage.isEmpty()) {
                return "ERR:EMPTY_MESSAGE";
            }

            try {
                SmsManager smsManager = null;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    smsManager = getSystemService(SmsManager.class);
                }
                if (smsManager == null) {
                    smsManager = SmsManager.getDefault();
                }
                ArrayList<String> parts = smsManager.divideMessage(cleanMessage);
                if (parts.size() > 1) {
                    smsManager.sendMultipartTextMessage(cleanPhone, null, parts, null, null);
                } else {
                    smsManager.sendTextMessage(cleanPhone, null, cleanMessage, null, null);
                }
                return "OK";
            } catch (Exception e) {
                return "ERR:SEND_FAILED";
            }
        }
    }
}
