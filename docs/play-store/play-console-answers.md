# Play Console answers (ZR-47)

Answers to copy into the Google Play Console for **Seed & Destroy** (`be.proqltc.seedanddestroy`).
Based on the app as built (v0.31.x). Re-check when features change.

## Main store listing
- App name: Seed & Destroy
- Short and full description: see `listing.md` (Dutch, French and English since ZR-115; English is the default language, so other phone languages see English as in the game)
- App icon: `icon-512.png` (512×512)
- Feature graphic: `feature-graphic.png` (1024×500)
- Phone screenshots (1080×1920): one set on the default listing for every language, order in `listing.md`; since ZR-104 the three `screenshot-en-weapon-*.png` come first
- Promo video: YouTube link in `listing.md` (ZR-104)

## Store settings
- App or game: **Game**; category: **Arcade**
- Tags: Arcade, Casual, Single player
- Contact e-mail: contact@proqual-it.be; website: https://proqltc-prog.github.io/seed-and-destroy/

## App content (Policy → App content)

### Privacy policy
https://proqltc-prog.github.io/seed-and-destroy/privacy.html

### App access
**All functionality is available without special access.** The account is created anonymously on the device; no login or password.

### Ads
**Yes, my app contains ads** (AdMob rewarded videos and a short interstitial after a run).

### Advertising ID
**Yes**, the app uses the advertising ID (through the Google Mobile Ads SDK) for **Advertising or marketing** and **Analytics**.

### Content rating (IARC questionnaire)
- Category: **Game**
- Violence: **Yes, cartoon / fantasy violence**: cartoon characters with a sword, guns and missiles destroy cartoon obstacles and cells; no blood, no realistic violence, no violence against humans.
- Fear / horror: No
- Sexuality: **No sexual content or nudity.** The theme is a cartoon race of sperm cells to an egg (biology), with no sexual acts, nudity or innuendo in images or texts.
  *Owner decision:* if a question asks specifically about "sexual references or innuendo" in general, answering **"mild"** is the cautious choice (a slightly higher rating is better than a rejection).
- Language (swearing): No; usernames are filtered for offensive words
- Controlled substances (drugs, alcohol, tobacco): No (the "pill" obstacle is a cartoon contraceptive pill, not a drug reference)
- Gambling / simulated gambling: **No** (mystery boxes are free, cannot be bought with money, no casino mechanics)
- Users can interact or exchange content: **Yes, limited**: usernames are visible on leaderboards and to friends; no chat, no messages, no user-generated content besides the username
- Shares the user's location with others: No
- Digital purchases: **No** (credits are earned in the game, never sold for money)
- Expected result: around PEGI 7 / Everyone 10+ (cartoon violence).

### Target audience and content
- Target age groups: **13–15, 16–17, 18 and over** (not under 13; the game asks the year of birth, keeps only the age group, disables online features and ads under 13, and asks Google for no personalised ads from 13 to 15, ZR-149)
- Could the app unintentionally appeal to children? **No**, it targets teenagers and adults (store texts written for that audience)
- Not part of the Families programme.

### Data safety
**Draft for 0.83.0 (ZR-165), not submitted.** Change it in the Play Console only together with the release of that version. Answers checked by Legal on 28 December 2026.

- Data is **encrypted in transit** (HTTPS): yes.
- Users can **request deletion**: yes, in the app (Settings → Delete account, immediate and irreversible) and through the web link https://proqltc-prog.github.io/seed-and-destroy/delete-account.html (by e-mail; username and recovery code if you have it, otherwise we check ownership another way).
- No data is sold.

| Data type (Play category) | Collected | Shared | Purpose | Optional? |
|---|---|---|---|---|
| Personal info → **User IDs** (anonymous account number, username, friend code) | Yes | Yes (only the account number, with Google, to verify watched videos) | App functionality, Account management, Fraud prevention | Required |
| App activity → **App interactions** and **Other user-generated content** (scores, runs, reports; app launches, taps and video views by the ads SDK) | Yes | Yes (Google, only what the ads SDK collects) | App functionality, Advertising, Analytics, Fraud prevention | Required |
| Device or other IDs → **Advertising ID** (ads SDK) | Yes | Yes (Google) | Advertising, Analytics, Fraud prevention | Required |
| Location → **Approximate location** (IP address, ads SDK) | Yes | Yes (Google) | Advertising, Analytics, Fraud prevention | Required |
| App info and performance → **Diagnostics** (ads SDK) | Yes | Yes (Google) | Advertising, Analytics, Fraud prevention | Required |
| App info and performance → **Crash logs** (ads SDK) | Yes | Yes (Google) | Advertising, Analytics, Fraud prevention | Required |

Not collected: name, phone number, precise location, contacts, photos, files, health, financial info, messages. An e-mail address only reaches us when someone sends us a mail.
Check Google's own guidance for the Mobile Ads SDK before submitting: https://developers.google.com/admob/android/privacy/play-data-disclosure

### Other declarations
- News app: No
- COVID-19 contact tracing / status app: No
- Government app: No
- Financial features: None
- Health features: None
- Data deletion: in the app (Settings → Delete account, ZR-89) or by e-mail; deletion web link: https://proqltc-prog.github.io/seed-and-destroy/delete-account.html
