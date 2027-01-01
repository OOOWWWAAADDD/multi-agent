# Reproducing the paired experiment

## Study snapshot

- Protocol: `emotion-satisfaction-paired-v2`
- Design: 10 fixed cases, each run once with `baseline` and once with `emotion_priority` (10 pairs, 20 conversations).
- Pairing: both conditions in a pair share the same two opening turns. The included export reports `openingMatched: true` for all 10 pairs.
- Cases and participant profiles: [`experiment-cases.js`](experiment-cases.js).
- Protocol and scoring rules: [`docs/redesigned-study-protocol.md`](docs/redesigned-study-protocol.md).
- Three thesis result sets (canonical, additional, and latest), each with 10 pairs and 20 conversations: see [`exports/README.md`](exports/README.md) and the linked JSON, CSV, and handoff documents.

## Run the application

1. Install a supported Node.js runtime. The app has no external npm dependencies.
2. Run `npm start` from the repository root and open `http://127.0.0.1:8081`.
3. Configure the participant, mediator, and evaluator API connections in the app. Keep the same role settings across both conditions.
4. Follow the paired study procedure in the protocol document. The app stores local settings and newly generated logs in `.data/`, which is intentionally excluded from Git.

Each exported record contains the run's condition, pair and case identifiers, opening fingerprint where available, model and generation settings, transcript, post-run responses, and automated evaluation. Use the saved run data to verify what was actually executed; each descriptive CSV is a convenience summary. The three datasets are separate batches, not a single 60-conversation sample; the exports index documents retries and selection history.

## Limits on exact replay

The archived JSON is the record of the reported run. Re-running the app can produce different conversation text and scores because generation uses stochastic model calls and provider model implementations can change. The exported records preserve the settings and outputs needed to audit that run, but they do not freeze the remote model implementation. The manual primary outcome described in the protocol is separate from the automated `DIRECT_CONCERN_RESPONSE` metric in the saved records.

Check the included file digests from the repository root with:

```sh
shasum -a 256 -c SHA256SUMS.txt
```
