# Cut

An Android app for losing fat on a budget. Log food, enter the prices you pay, get a meal plan that fits your calories and your money, and ask an AI coach that runs on the phone. It works fully offline: the app has no internet permission.

![Cut: today's food, the meal plan, the coach and the weight chart](docs/cover.png)

## Status

Version 0.2.0 has the food half of the app and a weight chart. Running and strength training are planned and not built yet. This version has been tested on an Android emulator, and the one before it also on a phone.

## Features

- Food log with 5,638 foods, including 896 from West Africa
- Week at a glance: seven days of calories against your target
- Your own prices, so every meal shows its cost
- Calorie and protein targets worked out from your profile, with safe lower limits
- Meal plans for a day or a week that fit your calories, allergies, kitchen and budget
- Planned meals show on the day, ready to log with one tap
- Shopping list and cheaper swaps
- Weight log with a chart towards your goal
- Undo after you add or remove food
- Your own recipes, with raw-to-cooked weight handled
- Coach that answers from your own log, on the phone
- Backup and restore to a file
- Light and dark mode

There is no account, server or API key.

## Install

There is no ready-made download yet, so [build it](#build) first. Then open `Cut-full.apk` on an Android phone. It is about 860 MB because the AI model is inside. Keep about 3 GB free. In the app, open **Coach** and tap **Turn it on** once.

`Cut-update.apk` is the same app without the model. Install it over an older version to update.

## Built with

- **React Native** with **Expo**, in **TypeScript**
- **SQLite** for storage
- **llama.rn** running **LFM2.5 1.2B** on the phone

## How it works

| Folder | Purpose |
| --- | --- |
| `src/core/` | All calculations: targets, costs, planner, coach facts. No React or Android code |
| `src/data/` | SQLite, queries and the bundled foods |
| `src/ai/` | Loads and runs the language model |
| `src/screens/`, `src/ui/` | Screens and shared parts |
| `scripts/` | Build, packing and emulator helpers |

**Targets** use the Mifflin-St Jeor formula with an activity factor, then take off 20%. The app never sets less than 1,500 kcal for men or 1,200 for women, and limits the planned loss to 1% of body weight a week.

**The coach** does not do its own sums. The app works out the facts first and the model only words them. A reply with a number that is not in those facts is thrown away, and the plain answer is shown instead. Warning signs such as chest pain get a fixed safety reply, never a generated one.

Cut gives general information, not medical advice.

## Build

```bash
npm install
npx jest              # tests
npm run typecheck
bash scripts/build.sh # out/Cut-full.apk and out/Cut-update.apk
```

`build.sh` is written for Git Bash on Windows and lists the tools, model file and signing key it expects.

## Licences

The code is under the [MIT License](LICENSE). These parts have their own terms:

- **Food data** (`src/data/foods.json`): adapted from Vincent A. et al., *FAO/INFOODS Food Composition Table for Western Africa (2019)*, Rome, FAO, and from USDA FoodData Central, SR Legacy (public domain). Names were shortened, and USDA carbohydrate has fibre taken off. The file is shared under [CC BY-NC-SA 3.0 IGO](https://creativecommons.org/licenses/by-nc-sa/3.0/igo/), so it cannot be used in a paid app. FAO does not endorse this app.
- **AI model**: LFM2.5 1.2B Instruct by Liquid AI, converted to a smaller Q4_0 file, under the [LFM Open License v1.0](licenses/LFM-1.0.txt). It is packed into `Cut-full.apk` and is not in this repository.
