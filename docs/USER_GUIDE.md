# WalletGuard PK user guide

WalletGuard PK is the interactive demo of the MSc research article *Random Forest Fraud Detection
with a Shared Blockchain Fraud Registry and Smart-Contract Payment Holds for Mobile-Wallet Transfers
in Pakistan* (MGT16503, University of Lahore). It shows three safeguards working together on
mobile-wallet transfers:

1. a **Random Forest** model gives each transfer a fraud **risk score**;
2. banks and wallets share a **fraud registry** on a permissioned, hash-chained ledger, in which
   receivers are stored only as **salted hashes**;
3. a **smart contract** uses the risk score and the registry to **release** the payment or **hold**
   it for review, and records why.

Every number in the app is computed by the trained models or read from the files the research
pipeline exported. Nothing is typed in by hand. The data is PaySim, a public synthetic
mobile-money dataset, so amounts are PaySim units, not Pakistani rupees.

All screenshots in this guide use the dark theme at 1920 × 1080.

## Contents

- [Getting started](#getting-started)
- [The window](#the-window)
- [Overview](#overview)
- [Transfer Simulator](#transfer-simulator)
- [Smart-Contract Lab](#smart-contract-lab)
- [Blockchain Explorer](#blockchain-explorer)
- [Test-Period Replay](#test-period-replay)
- [Model Performance](#model-performance)
- [About](#about)
- [Your data and resetting the demo](#your-data-and-resetting-the-demo)
- [Glossary](#glossary)

## Getting started

Download `WalletGuardPK-windows-<version>.zip` from the
[Releases page](https://github.com/AsadUllah-AI-Eng/walletguard-pk/releases), unzip it and run
`WalletGuardPK\WalletGuardPK.exe`. No installer or admin rights are needed. The first start takes a
few seconds while the models load. You can also run it from source: see the
[README](../README.md#quick-start).

If Windows shows "Windows protected your PC", click **More info**, then **Run anyway**. The app is
not code-signed. If the app says the Microsoft Edge WebView2 Runtime is missing, install the
*Evergreen* runtime from the page it opens and start the app again.

## The window

- **Sidebar (left):** the seven pages. **Collapse** at the bottom shrinks the sidebar to icons.
- **Top bar:** the page title, then two live indicators. **API online** means the app's local
  server is answering. **Chain valid** means the live registry passed its hash check; it turns red
  if the chain is ever broken. The sun/moon button switches between dark and light themes, and the
  app remembers your choice.
- **Notifications** appear at the bottom right when you write to the chain (for example
  "Block #429 written by Wallet_B"). Close one with its **×** button, or press **F8** to move focus
  to the notifications.

## Overview

![Overview page](screenshots/01-overview.png)

The start page sums up the project.

- **Hero:** the problem in one sentence, two shortcuts (**Score a transfer**, **Explore the
  registry**), and a live view of the shared registry: block count, flagged accounts and the
  newest block with its hash, the previous block's hash and its validator.
- **Headline results** on the test period (818,501 transfers, 4,557 of them fraud):
  - **Fraud value stopped (model only):** the share of fraud *money* held when the Random Forest
    risk is above 0.8 (82.5%).
  - **Random Forest precision** and **recall** at 0.8, each with the Logistic Regression baseline
    for comparison.
  - **Genuine transfers held:** genuine customers whose payment would be paused, with the model
    alone and with the approved rule.
- **Architecture:** the five steps from transfer to decision.
- **How it works:** the three checks, each with a link to the page that shows it.
- The footer confirms which scikit-learn version produced the results.

The count-up animations on the result cards take about a second. The final value is always the
exact number.

## Transfer Simulator

Score one transfer and see what both contract rules decide.

![Transfer Simulator with a genuine payment released](screenshots/02-simulator-release.png)

### Scoring a transfer

1. Pick a **preset**, or fill in the form:
   - **Transfer type:** `TRANSFER` or `CASH_OUT`, the two PaySim types the model was trained on.
   - **Amount (PaySim units).**
   - **Hour of day:** 0–23.
   - **Receiver account ID**, for example `C1910355487`. It is hashed with the consortium salt
     before the registry lookup and never stored.
   - **Receiver history count:** how many transfers the receiver had received before this one.
     0 means a new receiver.
2. Press **Score transfer**. A preset scores straight away.

### Reading the result

- **Two gauges:** the **Random Forest** risk, which drives the contract, and the **Logistic
  Regression** baseline, shown for comparison only. The marks at 0.5 and 0.8 are the contract's
  thresholds. Low risk is up to 0.5, the review zone is above 0.5 up to 0.8, and high risk is above
  0.8.
- **Receiver hash:** the salted SHA-256 hash that is looked up, with an **In registry** or **Not in
  registry** badge.
- **Approved rule** and **Refined rule:** each shows HOLD or RELEASE and the reason
  (`High model risk`, `Receiver in registry` or `Passed checks`).
- **Why:** a plain-language explanation built from the actual scores and thresholds.

### The three presets

| Preset | What it shows |
| --- | --- |
| **Typical genuine payment** | A daytime cash-out of 25,000 to a receiver with 40 earlier transfers. Risk 0.0000; both rules RELEASE. |
| **Large night-time transfer** | A 1,500,000 transfer at 03:00 to a brand-new receiver. Risk 0.9931; both rules HOLD with reason *High model risk*. |
| **Payment to a flagged account** | An ordinary transfer to a receiver *you* have flagged. Shows the difference between the two rules (below). |

![A large night-time transfer held for high model risk](screenshots/08-simulator-hold.png)

### Writing to the shared registry

Under each result, **Write to the shared registry** adds one block to the live chain:

- **Record hold alert on chain:** a `HOLD_ALERT` record with the hour, risk, reason and amount. It
  appears only when a rule holds the transfer.
- **Flag receiver as confirmed fraud:** a `FLAGGED_ACCOUNT` record. Use it after a review confirms
  fraud. The transfer is re-scored at once, so the badge changes to **In registry**.
- **Delist receiver (review cleared):** a `DELISTED` record, shown when the receiver is flagged.
  Nothing is deleted; the correction is a new block.

![Receiver flagged as confirmed fraud: a new block is written](screenshots/09-simulator-flagged.png)

### The approved rule against the refined rule

This is the article's main recommendation. After you flag a receiver, press **Payment to a flagged
account**. It sends an ordinary daytime transfer to that receiver.

- The **approved rule** holds it: the receiver is in the registry.
- The **refined rule** releases it: a registry match holds a payment only if the model also sees
  some risk (above 0.5), and here the risk is 0.0000.

![Registry match with low risk: approved rule HOLD, refined rule RELEASE](screenshots/10-refined-rule.png)

The registry stores only hashes, so the app cannot pick a flagged receiver for you. The preset uses
a receiver you flagged in this window, after checking that the live chain still lists it.

## Smart-Contract Lab

![Smart-Contract Lab at the research settings](screenshots/03-contract-lab.png)

Change the contract's thresholds and see what every rule would have done over the whole test
period.

- **Risk threshold** (0.50–0.95): HOLD when the Random Forest risk is above this.
- **Registry minimum risk** (0.00–0.80): under the refined rule, a registry match holds only above
  this risk.
- **Reset to research settings** returns to 0.80 and 0.50. At those values a green **Matches the
  research article** badge confirms that the table equals the published results.

The table compares four set-ups: **Model only**, **Registry only**, the **Approved rule** and the
**Refined rule** (marked *Proposed*). For each it shows transfers held, fraud caught, the share of
fraud money stopped, genuine transfers held, the false-hold rate and the share of holds that were
really fraud. The bar chart shows fraud caught against genuine transfers held, and the callout
puts the trade-off in words. At the research settings, the approved rule catches **17 more fraud
transfers** than the model alone but holds **6,929 more genuine transfers**.

Each transfer keeps the registry status it had in the research simulation. Moving the sliders
re-applies the hold rule; it does not re-run the registry's growth.

## Blockchain Explorer

![Blockchain Explorer](screenshots/04-explorer.png)

Browse and check the shared fraud registry.

- **Summary cards:** block count (including the genesis block), flagged accounts, the last block's
  hash and the chain's validity.
- **Latest blocks:** the newest blocks side by side, oldest on the left. Each block shows its
  validator, its record counts, its previous hash and its own hash. A green arrow means the right
  block's *previous hash* really equals the left block's hash. Scroll sideways or use the arrows
  for older blocks.
- **All blocks:** every block, newest first, 15 per page. Select a row to open the block with all
  its fields and records.
- **Validate chain:** re-hashes every block on the server, checks every link, and confirms that
  the flagged set can be rebuilt from the records alone.
- **Account lookup:** enter a receiver ID (or a 64-character hash) to see whether it is flagged now
  and its full audit trail: every record about it, oldest first, with block, validator and time.
- **Tamper test:** see below.
- **Danger zone, Reset demo chain:** see [Your data and resetting the demo](#your-data-and-resetting-the-demo).

### Tamper test

Pick a block (default: block 1, the first block of flagged accounts) and an edit (**Delete a
record** or **Change a record**), then press **Run tamper test on a copy**. The server edits a copy
of the chain and validates it again:

- **Before** is valid; **After** is invalid with *contents were changed (hash mismatch)*.
- **Why validation fails** compares the block's stored hash with the hash recomputed from the
  edited contents, and shows that the next block still points at the old hash.
- A note confirms that the real chain is unchanged.

![Tamper test: a deleted record breaks block 1](screenshots/11-tamper-test.png)

### Audit trail after delisting

Look up a receiver you flagged and then delisted. The trail shows both blocks: **Flagged as
confirmed fraud** and **Delisted**, with the reason and who approved it. The badge now reads **Not
in registry**. The flag is never erased, so the correction is as auditable as the flag.

![Audit trail: FLAGGED_ACCOUNT then DELISTED](screenshots/12-audit-trail.png)

## Test-Period Replay

![Test-Period Replay at the end of the test period](screenshots/05-replay.png)

Replays the research simulation hour by hour over the 420 test hours (PaySim steps 324–743).

- **Play** (**Replay** once the end is reached), **Pause** and **Restart**, a speed switch (**1x**, **4x**, **16x**) and a slider
  to jump to any hour.
- **Approved rule** and **Refined rule** columns count transfers held, fraud caught and genuine
  transfers held so far.
- **Blocks added so far** and **Receivers added to the registry** show the shared chain growing
  from 9 blocks and 3,619 seeded accounts.
- **Cumulative totals by hour:** three line charts, one per count.
- At the end, **Test period complete** compares the final totals with the exported simulation (a
  green badge means they match) and states the trade-off between the two rules.

Each hour, receivers are looked up in the registry as it stood at the start of that hour; that
hour's confirmed fraud receivers are added afterwards. That is how the registry grows to 429 blocks
and 8,154 hashed accounts.

## Model Performance

![Model Performance](screenshots/06-performance.png)

The Random Forest against the Logistic Regression baseline on the full test period, in six tabs:

| Tab | Shows |
| --- | --- |
| **Metrics** | Accuracy, precision, recall, F1, ROC-AUC, PR-AUC and genuine transfers held for both models at thresholds 0.5 and 0.8. The reported row (Random Forest at 0.8) is marked. A callout explains why accuracy is misleading when only 0.557% of transfers are fraud. |
| **Confusion matrices** | For each model: fraud caught, fraud missed, genuine transfers held and genuine transfers correctly released. |
| **Curves** | Precision–recall and ROC curves for both models. |
| **Feature importance** | How much each of the four features contributes to the forest, and what each feature means. |
| **Feature tiers** | The models with fewer features, to show what the receiver-history feature adds. |
| **Fit check** | The models on the training period against the test period, and the Random Forest on each half of the test period, with a note on why precision differs between the halves. |

A transfer counts as *flagged* on this page when its risk is **at or above** the threshold, as in
the research evaluation. The smart contract holds only **above** the threshold.

## About

![About and responsible use](screenshots/07-about.png)

The research behind the demo: the article's details, the problem, the theory (Routine Activity
Theory), the stakeholders, responsible use, limitations, and a **Reproducibility** card that lists
the library versions and random seeds read from the exported artifacts and the loaded models.

## Your data and resetting the demo

- The **live chain** is a file on your computer: `%APPDATA%\WalletGuardPK\chain.json`. Blocks you
  add stay there after you close the app.
- It starts as the chain from the end of the research simulation: **429 blocks, 8,154 hashed
  accounts**.
- **Blockchain Explorer → Danger zone → Reset demo chain** discards every block added in the app
  and restores that starting chain. It asks for confirmation first.
- If the chain ever shows **Chain invalid** (for example after the file was edited by hand), the
  app refuses new blocks until you reset it.
- Logs are in `%APPDATA%\WalletGuardPK\logs\app.log`.

## Glossary

| Term | Meaning |
| --- | --- |
| **Risk score** | The Random Forest's estimate, from 0 to 1, that a transfer is fraud. It is the model's probability for the "fraud" class, based on four features: transfer type, amount, hour of day and how many transfers the receiver had before. |
| **Threshold** | The cut-off applied to the risk score. The contract holds a payment when the risk is *above* 0.8 (the risk threshold). Under the refined rule a registry match holds only when the risk is *above* 0.5 (the registry minimum risk). |
| **Precision** | Of the transfers flagged, the share that really were fraud. The Random Forest's precision at 0.8 is 0.5154: about half of its flags are real fraud. Low precision means many genuine customers held. |
| **Recall** | Of all fraud transfers, the share that were flagged. The Random Forest's recall at 0.8 is 0.4567. Low recall means fraud slipping through. |
| **PR-AUC** | Area under the precision–recall curve (average precision). It summarises precision and recall over every possible threshold in one number; 1 is perfect. With very rare fraud it is a fairer summary than accuracy or ROC-AUC. Random Forest 0.4529, Logistic Regression 0.1609. |
| **Hash** | A fixed-length fingerprint of some data, here SHA-256 (64 hexadecimal characters). Changing even one character of the data gives a completely different hash, and the data cannot be recovered from the hash. |
| **Block** | One entry in the registry chain. It holds a list of records (flags, hold alerts, delistings), a timestamp, the validator that wrote it, the hash of the previous block and its own hash. Because each block stores the previous block's hash, editing an old block breaks every link after it. |
| **Salted hash** | A hash of a secret prefix (the consortium *salt*) plus the account ID. Members who know the salt can check whether an account is flagged, but someone who only sees the registry cannot simply hash candidate IDs to find out who is in it. The hash is pseudonymous, not anonymous: anyone with the salt can test an ID, so the salt must be protected like a key. |
| **Smart contract** | The fixed rule that decides automatically whether a payment is released or held, and records the reason. **Approved rule:** HOLD if risk > 0.8 OR the receiver is in the registry. **Refined rule:** HOLD if risk > 0.8 OR (receiver in the registry AND risk > 0.5). A hold only pauses the payment; a person reviews it. |
| **Delisting** | Clearing an account from the registry after a review, by adding a new `DELISTED` block with the reason and who approved it. The earlier flag is never deleted, so the full history stays auditable, and the latest record for an account decides whether it is flagged. |
| **Validator** | The consortium member that writes a block. The simulated members (Bank_A, Wallet_B, Wallet_C, Bank_D) take turns; the regulator observes. |
| **Genesis block** | Block 0, which starts the chain. It is the agreed anchor and is not re-hashed during validation. |
| **Test period** | Every transfer after PaySim step 323 (steps 324–743): roughly the last 30% of transfers in time order. It is never used for training, and all results are measured on it in full. |
