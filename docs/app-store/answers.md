# App Store Connect answers (ZR-158)

Proposals for the owner to check. Nothing has been filled in or submitted. Based on 0.82.3; check again when features change.

## Age rating

Expected result: **13+** ([values and definitions](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/)).

| Question | Answer | Why |
|---|---|---|
| Parental controls | No | There are none |
| Age assurance | No | The game asks the year of birth, but does not verify it |
| Unrestricted web access | No | |
| User-generated content | Yes | Usernames show on the leaderboards; they are filtered, can be reported and then disappear for the reporter |
| Social media, messaging and chat, shared location | No | |
| Advertising | Yes | AdMob, off for players under 13 |
| Profanity or crude humor | Infrequent | Cheeky shouts of the buddies |
| Horror or fear themes | None | |
| Alcohol, tobacco, drugs | None | The pill is a cartoon contraceptive pill |
| Dating and relationships | None | |
| Medical information, health topics | None | |
| Mature or suggestive themes | Infrequent | Cartoon sperm cells race to an egg, nothing sexual is shown |
| Sexual content or nudity | None | |
| Cartoon or fantasy violence | Frequent | |
| Realistic violence | None | |
| Guns or other weapons | Frequent | Toy-like cartoon weapons |
| Gambling, simulated gambling | None | |
| Contests | Infrequent | Leaderboards, no prizes |
| Loot boxes | No | Mystery boxes appear during play and cannot be bought |

## App Privacy

Data used to track you: **No**. The iPhone app asks for non-personalised ads only and never asks for the advertising identifier (`AD_PERSONAL`, ZR-153).
Based on what the server stores and on [Google's list for its ads SDK](https://developers.google.com/admob/ios/privacy/data-disclosure).

| Data type | Purpose | Linked to the user |
|---|---|---|
| Identifiers: User ID (anonymous account, username, friend code; the account number goes to Google to confirm a watched video) | App functionality, third-party advertising | Yes |
| Identifiers: Device ID (ads SDK) | Third-party advertising, analytics | Yes |
| User content: gameplay content (scores, runs, credits) | App functionality | Yes |
| User content: other (reports of a name or an ad) | App functionality | Yes |
| Usage data: product interaction | App functionality, third-party advertising, analytics | Yes |
| Usage data: advertising data | Third-party advertising, analytics | Yes |
| Location: coarse location (from the IP address, ads SDK) | Third-party advertising | Yes |
| Diagnostics: performance data (ads SDK) | Third-party advertising, analytics | Yes |
| Diagnostics: crash data (ads SDK) | Analytics | No |

Not collected: name, e-mail address, phone number, contacts, photos, precise location, health, payment data.

## App Review notes (English)

> No sign-in is needed: the game makes an anonymous account on the device. On first launch it asks for the year of birth; choose 1990 to see everything, because players under 13 get no ads and no online features.
> The characters are cartoon cells in a comic race; nothing sexual is shown.
> Report a username: home screen, trophy button, flag next to a name. Report an ad: gear button, "Report an ad". Delete the account: gear button, "Delete account".
> Ads are non-personalised and the app does not track. There are no in-app purchases; credits are earned by playing or by watching an optional video.

## Still to decide or do by the owner

- A phone number for App Review, and one that may be public: Apple shows the trader's address, phone number and e-mail address in the EU.
- Content rights: the game contains its own drawings plus fonts and sounds with a free licence.
- After publication: link the app in AdMob, so Google can approve the live ads.
