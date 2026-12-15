package com.carepluse.app;

import android.Manifest;
import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioAttributes;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CountDownTimer;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.telephony.SmsManager;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.Locale;
import java.util.Set;

/**
 * Full-Screen Lock-Screen Medicine Alarm Activity.
 *
 * Wakes the locked phone even when CAREPLUSE is closed:
 *  1. Speaks the exact medicine name & quantity clearly FIRST (English / Telugu / Hindi).
 *  2. Starts the loud alarm ringtone + vibration ONLY AFTER the voice finishes.
 *  3. Shows a giant green TAKEN button + live 5-minute countdown.
 *  4. If not marked TAKEN within 5 minutes, automatically sends a real SMS via SIM card
 *     to the registered family contact naming the missed medicine.
 */
public class AlarmActivity extends AppCompatActivity {
    private static final long FIVE_MINUTES_MS = 5 * 60 * 1000L;

    private String medicineId;
    private String medicineName;
    private String doseLabel;
    private String mealLabel;
    private String spokenText;
    private String timeHHMM;
    private String time12h;
    private String patientName;
    private String familyName;
    private String familyPhone;
    private String language;
    private String voiceName;
    private float pitch;
    private float rate;

    private TextToSpeech textToSpeech;
    private Ringtone alarmRingtone;
    private Vibrator vibrator;
    private CountDownTimer fiveMinTimer;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable fallbackStartAlarmRunnable;

    private TextView countdownView;
    private TextView statusBanner;
    private boolean alarmStarted = false;
    private boolean resolvedTaken = false;
    private boolean missedSmsSent = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Allow popping up directly over the lock screen and turning the screen on!
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }
        getWindow().addFlags(
            WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
        );
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
            if (km != null) {
                try {
                    km.requestDismissKeyguard(this, null);
                } catch (Exception ignored) {
                }
            }
        }

        // Read alarm details
        medicineId = safeExtra(AlarmScheduler.EXTRA_MEDICINE_ID, "");
        medicineName = safeExtra(AlarmScheduler.EXTRA_MEDICINE_NAME, "Medicine");
        doseLabel = safeExtra(AlarmScheduler.EXTRA_DOSE_LABEL, "1 Tablet");
        mealLabel = safeExtra(AlarmScheduler.EXTRA_MEAL_LABEL, "");
        spokenText = safeExtra(
            AlarmScheduler.EXTRA_SPOKEN_TEXT,
            "It is time for your medicine. Please take " + medicineName + ", " + doseLabel + "."
        );
        timeHHMM = safeExtra(AlarmScheduler.EXTRA_TIME_HHMM, "08:00");
        time12h = safeExtra(AlarmScheduler.EXTRA_TIME_12H, timeHHMM);
        patientName = safeExtra(AlarmScheduler.EXTRA_PATIENT_NAME, "Patient");
        familyName = safeExtra(AlarmScheduler.EXTRA_FAMILY_NAME, "Family");
        familyPhone = safeExtra(AlarmScheduler.EXTRA_FAMILY_PHONE, "");
        language = safeExtra(AlarmScheduler.EXTRA_LANGUAGE, "en");
        voiceName = safeExtra(AlarmScheduler.EXTRA_VOICE_NAME, "");
        pitch = getIntent().getFloatExtra(AlarmScheduler.EXTRA_PITCH, 1.0f);
        rate = getIntent().getFloatExtra(AlarmScheduler.EXTRA_RATE, 0.95f);

        buildLockScreenUI();
        startFiveMinuteCountdown();
        speakFirstThenRingAlarm();
    }

    private String safeExtra(String key, String fallback) {
        String v = getIntent().getStringExtra(key);
        return (v != null && !v.trim().isEmpty()) ? v.trim() : fallback;
    }

    private int dp(int value) {
        return Math.round(
            TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                value,
                getResources().getDisplayMetrics()
            )
        );
    }

    private GradientDrawable roundedBox(int fillColor, int radiusDp) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(fillColor);
        gd.setCornerRadius(dp(radiusDp));
        return gd;
    }

    private void buildLockScreenUI() {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(Color.parseColor("#0B1B3A"));

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setPadding(dp(20), dp(32), dp(20), dp(32));
        scroll.addView(root);

        // White elevated card
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(roundedBox(Color.WHITE, 26));
        card.setPadding(dp(24), dp(24), dp(24), dp(24));
        LinearLayout.LayoutParams cardLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        root.addView(card, cardLp);

        // Top Banner
        statusBanner = new TextView(this);
        statusBanner.setText("CAREPLUSE • TIME FOR YOUR MEDICINE");
        statusBanner.setTextColor(Color.WHITE);
        statusBanner.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        statusBanner.setTypeface(null, Typeface.BOLD);
        statusBanner.setGravity(Gravity.CENTER);
        statusBanner.setBackground(roundedBox(Color.parseColor("#D97706"), 14));
        statusBanner.setPadding(dp(14), dp(10), dp(14), dp(10));
        card.addView(statusBanner);

        // Scheduled Time
        TextView timeView = new TextView(this);
        timeView.setText(time12h + "  •  " + patientName);
        timeView.setTextColor(Color.parseColor("#0B5D60"));
        timeView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        timeView.setTypeface(null, Typeface.BOLD);
        timeView.setGravity(Gravity.CENTER);
        timeView.setPadding(0, dp(16), 0, dp(4));
        card.addView(timeView);

        // Huge Medicine Name
        TextView medTitle = new TextView(this);
        medTitle.setText(medicineName);
        medTitle.setTextColor(Color.parseColor("#102427"));
        medTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 30);
        medTitle.setTypeface(null, Typeface.BOLD);
        medTitle.setGravity(Gravity.CENTER);
        medTitle.setPadding(0, dp(6), 0, dp(10));
        card.addView(medTitle);

        // Dose Quantity Pill Badge
        TextView qtyBadge = new TextView(this);
        qtyBadge.setText(doseLabel + (mealLabel.isEmpty() ? "" : "  •  " + mealLabel));
        qtyBadge.setTextColor(Color.parseColor("#084C52"));
        qtyBadge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 19);
        qtyBadge.setTypeface(null, Typeface.BOLD);
        qtyBadge.setGravity(Gravity.CENTER);
        qtyBadge.setBackground(roundedBox(Color.parseColor("#E6F6F5"), 16));
        qtyBadge.setPadding(dp(16), dp(14), dp(16), dp(14));
        card.addView(qtyBadge);

        // 5-Minute Countdown Info
        countdownView = new TextView(this);
        countdownView.setText("If not taken in 05:00, automatic SMS goes to " + familyName);
        countdownView.setTextColor(Color.parseColor("#92400E"));
        countdownView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        countdownView.setTypeface(null, Typeface.BOLD);
        countdownView.setGravity(Gravity.CENTER);
        countdownView.setBackground(roundedBox(Color.parseColor("#FFFBEB"), 14));
        countdownView.setPadding(dp(14), dp(12), dp(14), dp(12));
        LinearLayout.LayoutParams cdLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        );
        cdLp.topMargin = dp(18);
        card.addView(countdownView, cdLp);

        // Replay Voice Button
        Button replayBtn = new Button(this);
        replayBtn.setText("HEAR VOICE AGAIN");
        replayBtn.setTextColor(Color.WHITE);
        replayBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        replayBtn.setTypeface(null, Typeface.BOLD);
        replayBtn.setBackground(roundedBox(Color.parseColor("#0B5D60"), 14));
        replayBtn.setAllCaps(false);
        replayBtn.setOnClickListener(v -> {
            stopAlarmRingtoneAndVibration();
            speakMessage(spokenText, true);
        });
        LinearLayout.LayoutParams repLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(48)
        );
        repLp.topMargin = dp(14);
        card.addView(replayBtn, repLp);

        // GIANT GREEN TAKEN BUTTON
        Button takenBtn = new Button(this);
        takenBtn.setText("TAKEN  —  I TOOK THIS MEDICINE");
        takenBtn.setTextColor(Color.WHITE);
        takenBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        takenBtn.setTypeface(null, Typeface.BOLD);
        takenBtn.setBackground(roundedBox(Color.parseColor("#16A34A"), 18));
        takenBtn.setAllCaps(false);
        takenBtn.setOnClickListener(v -> handlePressedTaken());
        LinearLayout.LayoutParams takenLp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            dp(70)
        );
        takenLp.topMargin = dp(18);
        card.addView(takenBtn, takenLp);

        setContentView(scroll);
    }

    private void speakFirstThenRingAlarm() {
        // Safety fallback: if TTS doesn't finish/start within 14s, still start alarm
        fallbackStartAlarmRunnable = () -> {
            if (!resolvedTaken && !alarmStarted) {
                startAlarmRingtoneAndVibration();
            }
        };
        handler.postDelayed(fallbackStartAlarmRunnable, 14_000L);

        textToSpeech = new TextToSpeech(getApplicationContext(), status -> {
            if (status == TextToSpeech.SUCCESS && !resolvedTaken) {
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
                    public void onStart(String utteranceId) {}

                    @Override
                    public void onDone(String utteranceId) {
                        handler.post(() -> {
                            if (!resolvedTaken) {
                                startAlarmRingtoneAndVibration();
                            }
                        });
                    }

                    @Override
                    public void onError(String utteranceId) {
                        handler.post(() -> {
                            if (!resolvedTaken) {
                                startAlarmRingtoneAndVibration();
                            }
                        });
                    }
                });

                speakMessage(spokenText, true);
            } else if (!resolvedTaken) {
                handler.post(this::startAlarmRingtoneAndVibration);
            }
        });
    }

    private void speakMessage(String message, boolean triggerAlarmAfter) {
        if (textToSpeech == null || message == null || message.trim().isEmpty()) {
            if (triggerAlarmAfter) startAlarmRingtoneAndVibration();
            return;
        }
        try {
            Locale locale =
                "te".equalsIgnoreCase(language)
                    ? new Locale("te", "IN")
                    : "hi".equalsIgnoreCase(language)
                    ? new Locale("hi", "IN")
                    : new Locale("en", "IN");
            int res = textToSpeech.setLanguage(locale);
            if ((res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED)
                    && "en".equalsIgnoreCase(language)) {
                textToSpeech.setLanguage(Locale.US);
            }

            if ("en".equalsIgnoreCase(language) && voiceName != null && !voiceName.isEmpty()) {
                selectEnglishVoice(voiceName);
            }

            textToSpeech.setPitch(Math.max(0.8f, Math.min(1.25f, pitch)));
            textToSpeech.setSpeechRate(Math.max(0.75f, Math.min(1.2f, rate)));

            Bundle params = new Bundle();
            params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);
            textToSpeech.speak(
                message.trim(),
                TextToSpeech.QUEUE_FLUSH,
                params,
                "lock_alarm_" + System.currentTimeMillis()
            );
        } catch (Exception e) {
            if (triggerAlarmAfter) startAlarmRingtoneAndVibration();
        }
    }

    private void selectEnglishVoice(String preferred) {
        try {
            Set<Voice> voices = textToSpeech.getVoices();
            if (voices == null) return;
            for (Voice v : voices) {
                if (v != null && preferred.equals(v.getName())) {
                    textToSpeech.setVoice(v);
                    return;
                }
            }
        } catch (Exception ignored) {
        }
    }

    private void startAlarmRingtoneAndVibration() {
        if (resolvedTaken || alarmStarted) return;
        alarmStarted = true;
        if (fallbackStartAlarmRunnable != null) {
            handler.removeCallbacks(fallbackStartAlarmRunnable);
        }

        try {
            Uri alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
            if (alarmUri == null) {
                alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            }
            if (alarmUri != null) {
                alarmRingtone = RingtoneManager.getRingtone(getApplicationContext(), alarmUri);
                if (alarmRingtone != null) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                        alarmRingtone.setLooping(true);
                    }
                    AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                    alarmRingtone.setAudioAttributes(attrs);
                    alarmRingtone.play();
                }
            }
        } catch (Exception ignored) {
        }

        try {
            vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator != null && vibrator.hasVibrator()) {
                long[] pattern = new long[] { 0, 700, 900 };
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0));
                } else {
                    vibrator.vibrate(pattern, 0);
                }
            }
        } catch (Exception ignored) {
        }
    }

    private void stopAlarmRingtoneAndVibration() {
        alarmStarted = false;
        if (alarmRingtone != null) {
            try {
                if (alarmRingtone.isPlaying()) alarmRingtone.stop();
            } catch (Exception ignored) {
            }
            alarmRingtone = null;
        }
        if (vibrator != null) {
            try {
                vibrator.cancel();
            } catch (Exception ignored) {
            }
        }
    }

    private void startFiveMinuteCountdown() {
        fiveMinTimer = new CountDownTimer(FIVE_MINUTES_MS, 1000L) {
            @Override
            public void onTick(long millisUntilFinished) {
                long totalSecs = millisUntilFinished / 1000L;
                long m = totalSecs / 60L;
                long s = totalSecs % 60L;
                String formatted = String.format(Locale.US, "%02d:%02d", m, s);
                countdownView.setText(
                    "If not taken in " + formatted + ", automatic SMS goes to " + familyName
                );
            }

            @Override
            public void onFinish() {
                if (!resolvedTaken && !missedSmsSent) {
                    missedSmsSent = true;
                    sendAutomaticMissedSms();
                }
            }
        };
        fiveMinTimer.start();
    }

    private void sendAutomaticMissedSms() {
        String alertMsg =
            "CAREPLUSE Alert: "
                + patientName
                + " did NOT take \""
                + medicineName
                + "\" ("
                + doseLabel
                + ") scheduled for "
                + time12h
                + " within 5 minutes. Please check on "
                + patientName
                + " immediately.";

        boolean sent = false;
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.SEND_SMS)
                == PackageManager.PERMISSION_GRANTED
                && familyPhone != null
                && !familyPhone.isEmpty()) {
            String trimmed = familyPhone.trim();
            boolean hasPlus = trimmed.startsWith("+");
            String digits = trimmed.replaceAll("[^0-9]", "");
            if (digits.length() >= 7 && digits.length() <= 15) {
                String cleanPhone = hasPlus
                    ? ("+" + digits)
                    : (digits.length() == 10 ? ("+91" + digits) : digits);
                try {
                    SmsManager smsManager = null;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                        smsManager = getSystemService(SmsManager.class);
                    }
                    if (smsManager == null) {
                        smsManager = SmsManager.getDefault();
                    }
                    ArrayList<String> parts = smsManager.divideMessage(alertMsg);
                    if (parts.size() > 1) {
                        smsManager.sendMultipartTextMessage(cleanPhone, null, parts, null, null);
                    } else {
                        smsManager.sendTextMessage(cleanPhone, null, alertMsg, null, null);
                    }
                    sent = true;
                } catch (Exception ignored) {
                }
            }
        }

        String nowShort = new SimpleDateFormat("hh:mm a", Locale.US).format(new Date());
        AlarmStore.appendPendingEvent(
            this,
            medicineId,
            timeHHMM,
            "missed_alert_sent",
            nowShort,
            alertMsg,
            sent
        );

        statusBanner.setText("5 MINUTES PASSED — MEDICINE NOT TAKEN!");
        statusBanner.setBackground(roundedBox(Color.parseColor("#DC2626"), 14));
        countdownView.setText(
            sent
                ? "Automatic SMS sent to " + familyName + " (" + familyPhone + ")"
                : "5 minutes passed — please notify " + familyName
        );
        countdownView.setTextColor(Color.parseColor("#991B1B"));
        countdownView.setBackground(roundedBox(Color.parseColor("#FEF2F2"), 14));
    }

    private void handlePressedTaken() {
        resolvedTaken = true;
        cleanupMediaAndTimers();
        dismissAlarmNotification();

        String nowShort = new SimpleDateFormat("hh:mm a", Locale.US).format(new Date());
        AlarmStore.appendPendingEvent(
            this,
            medicineId,
            timeHHMM,
            "taken",
            nowShort,
            "",
            false
        );

        finish();
    }

    private void dismissAlarmNotification() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.cancel(AlarmReceiver.ALARM_NOTIF_ID);
        }
    }

    private void cleanupMediaAndTimers() {
        if (fiveMinTimer != null) {
            fiveMinTimer.cancel();
            fiveMinTimer = null;
        }
        if (fallbackStartAlarmRunnable != null) {
            handler.removeCallbacks(fallbackStartAlarmRunnable);
        }
        stopAlarmRingtoneAndVibration();
        if (textToSpeech != null) {
            try {
                textToSpeech.stop();
                textToSpeech.shutdown();
            } catch (Exception ignored) {
            }
            textToSpeech = null;
        }
    }

    @Override
    protected void onDestroy() {
        cleanupMediaAndTimers();
        dismissAlarmNotification();
        super.onDestroy();
    }
}
