# AI SCALPING BOT — Qajeelfama Ijaarsaafi Feʼumsa (Afaan Oromo)

**AI SCALPING BOT** appilikeeshinii daldalaa (Android Flutter + Backend Server + Web Preview) bifa gurraachaafi warqiitiin (Black & Gold) kan hojjetame yoo taʼu, gabaa **XAUUSD (Gold)** fi **BTCUSD (Bitcoin)** qofa irratti gabaa kallattii (live market price), chaartii shaamaa (Candlestick Chart), qorannoo teeknikaa (EMA 9/21/50, RSI, MACD, ATR, Support & Resistance), shaakala **Demo Mode**, fi sirna tooʼannoo balaa (**Risk Management**) qaba.

> **Hubachiisa Barbaachisaa:**
> - Mallattoon AI qabxii madaallii teeknikaa qofa agarsiisa; buʼaa mirkanaaʼe ykn sirrummaa %100 hin waadaa hin galu.
> - Daldalli dhugaa (**Real Account Mode**) hanga API daldalaa seera-qabeessi (OANDA v20, MetaApi, ykn Coinbase Advanced) server backend irratti icciitiidhaan qindaaʼee mirkanaaʼutti **cufamee** jira.
> - Icciitiin API (API Keys/Secrets) yoomiyyuu Android APK keessa hin kaaʼamu; backend server qofa irra taaʼa.

---

## 1. Wantoota Barbaachisan (Requirements)

1. **Java JDK 17**
2. **Flutter SDK (Stable 3.24+)** fi **Android SDK (API 34, minSdk 23 — Samsung Galaxy S9 fi bilbila Android 6.0+ hunda ni deeggara)**
3. **Node.js 20+ / 22+** (Backend API fi Web Preview hojjechiisuuf)
4. **Herrega GitHub** (APK ofumaan ijaaruuf)

---

## 2. Backend API Hojjechiisuu (Server Setup)

Backend kun gatii gabaa sirrii (Kraken Spot & COMEX Gold) fiduudhaan daldala demo, herrega fayyadamaa (scrypt password hashing), fi Risk Management tooʼata.

```bash
# 1. Paakeejota Node.js feʼi
npm install

# 2. Faayila .env uumi (.env.example irraa)
cp .env.example .env

# 3. Server hojjechiisi (Port 3000)
npm run dev
```

Build production hojjechuuf:
```bash
npm run build
npm start
```

---

## 3. Release APK Harkaan Ijaaruu (Local Build)

Kompiitara kee irratti APK ijaaruuf gara folder `flutter_app` seeni:

```bash
cd flutter_app

# Paakeejota Flutter feʼi
flutter pub get

# Android wrapper yoo hin jiraanne uumi (fakkeenyaaf yeroo jalqabaa)
# flutter create --platforms=android --org com.aiscalpingbot --project-name ai_scalping_bot .

# Koodii qoradhu
flutter analyze

# Release APK ijaari (URL backend keetii galchuu dandeessa)
flutter build apk --release --dart-define=API_BASE_URL=https://YOUR-BACKEND-DOMAIN.com
```

Faayilli APK qophaaʼe asitti argama:
`flutter_app/build/app/outputs/flutter-apk/app-release.apk`

---

## 4. GitHub Actions Fayyadamuun Ofumaan APK Ijaaruu & Gara Email Erguu

Faayilli workflow `.github/workflows/build-apk.yml` qophaaʼee jira. Yeroo koodii gara branch `main` ykn `master` ergitu ofumaan:
1. Java 17 ni feʼa.
2. Flutter stable ni feʼa.
3. Dependencies (`flutter pub get`) ni feʼa.
4. Faayiloota Android wrapper ni qopheessa.
5. `flutter build apk --release` ni ijaara.
6. APK qophaaʼe **GitHub Actions Artifacts** (`ai-scalping-bot-release-apk`) keessatti olkaaʼa.

### APK Gara Email `anwarjira0@gmail.com` Erguuf (Filannoo)

GitHub Actions APK ijaarame kallattiin gara **`anwarjira0@gmail.com`** akka ergu yoo barbaadde, GitHub Repository kee keessatti **Settings → Secrets and variables → Actions → New repository secret** jalatti icciitii lama kana dabali:
- `SMTP_USERNAME`: Imeelii Gmail kee (fkn. `anwarjira0@gmail.com`)
- `SMTP_PASSWORD`: **Gmail App Password** (Google Account → Security → 2-Step Verification → App passwords irraa argamu)

Erga Secrets kana dabalee booda, GitHub → **Actions** → **Build Android Release APK** → **Run workflow** tuquun APK ijaaramee email kee irratti siif ergama. Yoo Secrets hin daballes workflow sun hin kufu; APK kee tab **Actions → Artifacts** irraa buufachuu dandeessa.

---

## 5. Samsung Galaxy S9 fi Bilbila Android Irratti Feʼuu

1. Faayila `app-release.apk` bilbila kee irratti buusi.
2. Bilbila Samsung S9 irratti **Settings → Biometrics and security → Install unknown apps** banaa gochuun hayyama kenni.
3. Faayila `app-release.apk` tuqiitii **Install** jedhi.
4. Appii bani, **Create Account** tuquun herrega Demo uumi, akkasumas yoo barbaadde URL Backend kee galchi.

---

## 6. Amalaalee Ijoo (Features)

- **Gabaawwan Qofa:** `XAUUSD (Gold)` fi `BTCUSD (Bitcoin)`
- **Yeroo (Timeframes):** `M1, M5, M15, M30, H1, H4, D1`
- **AI Scalping Engine:** BUY/SELL, Trend, Support & Resistance, Boca Shaamaa (Candlestick Patterns), RSI(14), MACD(12,26,9), EMA 9/21/50, ATR Volatility Filter, Entry/SL/TP, R:R, Confidence Score.
- **Toʼannoo Balaa (Risk Management):** Stop Loss dirqama ajaja hundarratti, Max Daily Loss, Max Drawdown %, Risk %, Max Open Trades, Daily Profit Target, Session Filter, fi Emergency STOP.
- **Lot Sizes:** `0.01, 0.02, 0.05, 0.10, 0.20, 0.50, 1.00, 2.00, 5.00` fi **Custom Lot**.
