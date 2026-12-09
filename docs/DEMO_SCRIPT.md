# WalletGuard PK: 3-minute live demo

A timed script for presenting the app. Each step lists what to click and **one sentence to say**.
The numbers quoted are the ones the app shows at the research settings on a freshly reset chain;
say them as you see them on screen.

## Before you present (5 minutes earlier)

1. Start `WalletGuardPK.exe` and wait until the Overview appears (the first start can take
   10–20 seconds).
2. Maximise the window. Use the dark theme (sun/moon button, top right).
3. **Blockchain Explorer → Danger zone → Reset demo chain → Reset chain.** The Overview should
   show **429 blocks** and **8,154** flagged accounts, and the top bar **Chain valid**.
4. Go to **Overview** and leave it there.

You will use one receiver ID throughout: **`C1910355487`** (it is in the *Large night-time
transfer* preset).

## The script

| Time | Step |
| --- | --- |
| 0:00–0:25 | 1. Overview |
| 0:25–0:40 | 2. Genuine payment → RELEASE |
| 0:40–1:00 | 3. Night-time transfer → HOLD |
| 1:00–1:15 | 4. Flag the receiver → new block |
| 1:15–1:45 | 5. Flagged account with low risk: approved vs refined rule |
| 1:45–2:20 | 6. Tamper test and audit trail |
| 2:20–2:45 | 7. Smart-Contract Lab trade-off |
| 2:45–3:00 | 8. Close: reset the chain |

### 1. Overview — the problem and the headline result (0:00–0:25)

**Show:** the hero and the four result cards (point at *Fraud value stopped* 82.5% and *Random
Forest precision* 0.5154 against the baseline's 0.0930).

**Say:** "Wallet transfers in Pakistan settle instantly, so a scammer cashes out before anyone can
react; on 818,501 test transfers, our Random Forest stops 82.5% of the fraud money with a
precision of 0.5154, against 0.0930 for the Logistic Regression baseline."

### 2. Simulator — typical genuine payment → RELEASE (0:25–0:40)

**Click:** sidebar **Transfer Simulator** → preset **Typical genuine payment**.

**Show:** both gauges low (Random Forest 0.0000), both rules **RELEASE · Passed checks**.

**Say:** "A normal daytime cash-out to a receiver who has been paid 40 times before scores almost
zero risk, so the smart contract releases it straight away."

### 3. Simulator — large night-time transfer → HOLD with the reason (0:40–1:00)

**Click:** preset **Large night-time transfer**.

**Show:** Random Forest gauge at **0.9931**, both rules **HOLD · High model risk**, then the
**Why** box.

**Say:** "A 1.5 million transfer at 3 a.m. to a brand-new receiver scores 0.9931, above the 0.8
threshold, so the contract holds it and records the reason: high model risk."

### 4. Flag that receiver as confirmed fraud → new block (1:00–1:15)

**Click:** **Flag receiver as confirmed fraud** (under *Write to the shared registry*).

**Show:** the notification "Block #429 written by Wallet_B" and the badge changing to **In
registry**.

**Say:** "Once an analyst confirms the fraud, the receiver's salted hash is written to the shared
registry as a new block, so every bank and wallet in the consortium can see it, not just us."

### 5. Payment to a flagged account with low risk → approved HOLD vs refined RELEASE (1:15–1:45)

**Click:** preset **Payment to a flagged account**.

**Show:** Random Forest risk **0.0000**, **In registry**; **Approved rule: HOLD · Receiver in
registry**; **Refined rule: RELEASE · Passed checks** (highlighted).

**Say:** "This is the article's main recommendation: the approved rule holds every payment to a
flagged account, but the refined rule also asks the model for some risk above 0.5, so a harmless
payment to a once-flagged account is not frozen just because of the listing."

### 6. Blockchain Explorer — tamper test and the audit trail after delisting (1:45–2:20)

**Click:**

1. Still in the Simulator: **Delist receiver (review cleared)** (notification: block #430).
2. Sidebar **Blockchain Explorer** → scroll to **Tamper test** → **Run tamper test on a copy**
   (block 1, *Delete a record*).
3. Show **Before: Valid → After: Invalid · hash mismatch**, and the stored and recomputed hashes.
4. Scroll up to **Account lookup** → type `C1910355487` → **Look up**.
5. Show the trail: **Flagged as confirmed fraud (block #429) → Delisted (block #430)**, and the
   badge **Not in registry**.

**Say:** "If anyone deletes even one record, the block's hash no longer matches and validation
catches it at once, and corrections are never deletions: the delisting is a new block, so the
account's full history, flagged and then cleared, stays auditable."

### 7. Smart-Contract Lab — the trade-off (2:20–2:45)

**Click:** sidebar **Smart-Contract Lab** (it opens at the research settings 0.80 / 0.50).

**Show:** the **Matches the research article** badge, then the callout: compared with the model
alone, the approved rule catches **17 more fraud transfers** and holds **6,929 more genuine
transfers**; the refined rule catches **3 more** and holds **10 more**.

**Say:** "Over the whole test period, holding every registry match catches only 17 more fraud
transfers than the model alone but holds 6,929 more genuine transfers, which is why we recommend
the refined rule."

### 8. Close — reset the demo chain (2:45–3:00)

**Click:** sidebar **Blockchain Explorer** → **Danger zone → Reset demo chain → Reset chain**.

**Show:** the notification "Restored the notebook's end-of-simulation chain: 429 blocks, 8,154
flagged accounts".

**Say:** "Resetting restores the registry exactly as the research simulation left it, 429 blocks
and 8,154 hashed accounts, and every number you saw today came from the trained model and its
exported results."

## If something goes wrong

| Problem | What to do |
| --- | --- |
| **The app is slow to start** (loading screen for more than a few seconds) | The models load on first start; wait up to 20 seconds. Start the app before you present, not during the talk. If it times out, an error box shows the reason and the log path (`%APPDATA%\WalletGuardPK\logs\app.log`). |
| **"Windows protected your PC"** | Click **More info → Run anyway**. Do this once before the presentation. |
| **"WalletGuard PK needs the Microsoft Edge WebView2 Runtime"** | The app opens the download page. Install the *Evergreen* runtime and start the app again. Check this on the presentation PC in advance. |
| **Starting the app again does nothing** | Only one copy runs at a time; the open window is brought to the front. Look for it in the taskbar. |
| **The top bar shows "Chain invalid"** or writes fail with "reset it before adding blocks" | **Blockchain Explorer → Danger zone → Reset demo chain → Reset chain.** |
| **Step 4 shows "Delist receiver" instead of "Flag receiver"** | The receiver is still flagged from a rehearsal. Reset the chain (above) and restart from step 2. |
| **The flagged-account preset says no receiver is in the registry** | Step 4 was skipped or the chain was reset. Run step 3, press **Flag receiver as confirmed fraud**, then the preset again. |
| **The block numbers differ from #429 / #430** | Blocks were added after the last reset. The demo still works; reset before the next run. |
| **"API offline"** or **"API degraded"** in the top bar | Close the app and start it again. If it stays degraded, reset the chain. |
| **Numbers in the Lab differ from 17 and 6,929** | A slider was moved: press **Reset to research settings**. |
