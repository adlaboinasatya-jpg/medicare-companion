# MediCare Companion — Smart Medicine Alarm & Family Care App

An installable Progressive Web App (PWA) designed for **mobiles, tablets, and laptops** to help patients take tablets and syrups on time and keep family members informed.

Live App: **https://adlaboinasatya-jpg.github.io/medicare-companion/**

## Core Features
1. **Patient Details & Family Member Contact Setup**
   - Two-column setup for Patient Name & Phone and Family Member Name, Relation & Phone (editable anytime with direct Phone Call, SMS, and WhatsApp links).
2. **Family Medicine Registration (Tablets & Syrups)**
   - Register **Tablets/Capsules** (tablet name, pills per dose, total tablets in a sheet, alarm time(s), and medicine photo via camera/gallery or built-in photos).
   - Register **Syrups** (syrup name, ml/spoon dosage, total bottle volume in ml, alarm time(s), and syrup bottle photo).
   - **Automatic Refill Reminder** triggers before the **last 5 tablets** (or last 5 syrup doses) finish, with 1-tap Refill + SMS/WhatsApp refill alerts.
3. **Real-Time Medicine Alarm Popup & Clear 3-Language Voice**
   - Automatically pops up at the scheduled time showing the **medicine image**, medicine name, and exact quantity to take.
   - Clear voice announcements with natural calibrated pitch in **English**, **Telugu (తెలుగు)**, and **Hindi (हिन्दी)** — plus an in-app pitch/speed clarity tuner.
4. **Green `TAKEN` Button**
   - High-contrast green **TAKEN** button logs the dose and updates the sheet/bottle count.
5. **5-Minute Missed-Medicine Family Alert (SMS & WhatsApp)**
   - If the patient does not press **TAKEN** within 5 minutes, an alert message naming the exact missed medicine is generated for the family member contact for **both SMS and WhatsApp**.

## Run Locally
```bash
npm install
npm run dev
```

## Build Production
```bash
npm run build
```
