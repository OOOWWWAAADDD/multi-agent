# 実行済み結果の保管先

通常の `main` ブランチは、実験を実行できるソースコードと手順に絞っています。卒論で使用した結果ログと集計表は、固定版 [`thesis-submission-v1`](https://github.com/OOOWWWAAADDD/multi-agent/tree/thesis-submission-v1) に保管しています。

各セットは10ケース×2条件の20会話です。3セットは別バッチで、結果の再確認に使います。実験環境を構築するだけなら、ログJSONは必要ありません。

| 結果セット | ログ | 集計 | 採用経緯・指標 |
|---|---|---|---|
| 正規実験20件 | [JSON](https://github.com/OOOWWWAAADDD/multi-agent/blob/thesis-submission-v1/exports/canonical-20-logs.json) | [CSV](https://github.com/OOOWWWAAADDD/multi-agent/blob/thesis-submission-v1/exports/canonical-20-summary.csv) | [説明](https://github.com/OOOWWWAAADDD/multi-agent/blob/thesis-submission-v1/exports/canonical-20-handoff-ja.md) |
| 追加実験20件 | [JSON](https://github.com/OOOWWWAAADDD/multi-agent/blob/thesis-submission-v1/exports/additional-20-logs.json) | [CSV](https://github.com/OOOWWWAAADDD/multi-agent/blob/thesis-submission-v1/exports/additional-20-summary.csv) | [説明](https://github.com/OOOWWWAAADDD/multi-agent/blob/thesis-submission-v1/exports/additional-20-handoff-ja.md) |
| 最新実験20件 | [JSON](https://github.com/OOOWWWAAADDD/multi-agent/blob/thesis-submission-v1/exports/latest-20-logs.json) | [CSV](https://github.com/OOOWWWAAADDD/multi-agent/blob/thesis-submission-v1/exports/latest-20-summary.csv) | [説明](https://github.com/OOOWWWAAADDD/multi-agent/blob/thesis-submission-v1/exports/latest-20-handoff-ja.md) |

3セットは各20件で、セット間のログID重複はありません。1つの標本60件として合算せず、卒論本文で採用したセットと集計方法を明記してください。
