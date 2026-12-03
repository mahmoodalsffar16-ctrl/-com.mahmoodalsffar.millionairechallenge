# Millionaire Challenge — Android / Google Play

Original bilingual quiz-show inspired game. It uses an original provisional identity and does not copy licensed franchise branding, music, sound effects, question text or screenshots.

## Implemented
- Arabic / English language toggle.
- Home screen and mode selection.
- Classic 15-question and endless modes.
- Prize ladder and safe milestones, including the top prize after all 15 correct answers.
- Four answers with correct / incorrect feedback and explanations.
- 50:50, randomized audience poll, and question-swap lifelines.
- Local persistent best score and completed-game count (AsyncStorage).
- Original app icon, adaptive icon and splash artwork.
- Game-engine unit tests covering prize milestones, question distribution, bilingual content integrity, lifelines and audience-poll totals.
- A privacy-policy draft describing the current local-only gameplay statistics; publisher contact details and legal review are still required.

## Install and validate
Requires Node.js 22+.
```bash
npm install
npx expo install --fix
npx expo-doctor
npm run typecheck
npm run test:engine
npx expo start
```

## Android builds
```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform android --profile production
```
Preview produces an installable APK; production produces an Android App Bundle (AAB).

## Remaining release gates
- Expand the reviewed bilingual question bank substantially (the included 50 bilingual questions are seed content, not a commercial-scale bank).
- Run install, Arabic RTL, offline, and screen-size tests on physical Android devices.
- Review, complete and host `PRIVACY_POLICY_DRAFT.md` with the publisher's real support contact details.
- Complete the Play Store listing / content rating and Data safety form based on the final release build.
- Confirm final app title and package identity.
- Build signed APK/AAB through the owner's authenticated Expo/EAS account.

This source project is not yet a signed Android build. Physical-device QA and EAS cloud builds require authenticated Expo access.
