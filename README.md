# AI仲裁実験システム

固定ケースを二つの仲裁条件で比較するNode.jsアプリです。実験コードと手順を使って再実行できます。実行済みの3セットのログと集計は `exports/run-1`〜`run-3` にあります。

## 実験設計

- プロトコル: `emotion-satisfaction-paired-v2`
- 固定10ケースを通常仲裁（`baseline`）と感情納得優先（`emotion_priority`）で各1回実行
- 各ペアで同じケース、参加者設定、公開冒頭2発言を使用
- 参加者・介入判定・評価は `gpt-6-luna`、仲裁発言は `gpt-6-sol` を使用した記録

### 評価指標

手順策定時には、冒頭に表れた懸念への仲裁者の直接応答率と、参加者AIの「理解された実感」を主評価に予定しました。3セットとも専用の直接応答率は採点されていません。

卒論本文ではMRQ（仲裁応答の質）とPSI（参加者AIの総合満足度）を中心に結果を整理しています。「理解された実感」も終了後回答として記録しました。自動評価の `DIRECT_CONCERN_RESPONSE` は会話全体の懸念と当事者・仲裁者双方の応答を対象とする補助指標で、未採点の専用直接応答率とは異なります。指標の定義と位置づけは[実験手順](docs/experiment-protocol.md)と[評価方式](docs/evaluation-method.md)を参照してください。

| フォルダー | 結果セット |
|---|---|
| [`exports/run-1`](exports/run-1/results.md) | 正規実験20件 |
| [`exports/run-2`](exports/run-2/results.md) | 追加実験20件 |
| [`exports/run-3`](exports/run-3/results.md) | 最新実験20件 |

## 起動と再実行

Node.jsが必要です。外部npmパッケージはありません。

```sh
npm start
```

`http://127.0.0.1:8081` を開き、参加者A・B、仲裁者、評価者のAPI接続を設定します。APIキーと新しい実行ログは `.data/` に保存され、Git管理対象外です。条件の実行と採点は[実験手順](docs/experiment-protocol.md)に従います。確率的生成と提供モデルの更新により、再実行結果が保存済みの結果と完全一致する保証はありません。

## ファイル

- ルートの `agent.*`, `debate.*`, `server.js`, `shared.js`, `styles.css`: 実験アプリ
- `experiment-cases.js`: 固定ケース、参加者プロフィール、合意項目
- `docs/experiment-protocol.md`: 実験条件、実行単位、評価手順
- `docs/evaluation-method.md`: アプリ内評価指標の尺度と計算方法
- `exports/run-1`〜`run-3`: 各20会話のログ、集計、結果説明
- `SHA256SUMS.txt`: 実験コード・資料・結果ファイルのチェックサム

この構成の固定版はGitHubタグ [`experiment-environment-v2`](https://github.com/OOOWWWAAADDD/multi-agent/tree/experiment-environment-v2) です。

実行時の仲裁指示はコード内で条件に応じて構成されます。過去の参考プロンプトは実行時の追加指示と完全一致しないため、ファイルとしては同梱していません。条件文を引用するときは、対象runのログと対応する実行コードを照合してください。
