# 卒論で使用した3つの結果セット

3セットはいずれも `emotion-satisfaction-paired-v2` による固定10ケースの比較です。各セットに通常仲裁（`baseline`）10会話、感情納得優先（`emotion_priority`）10会話、計20会話を収録しています。条件別集計と選定経緯は各 handoff 資料に記載しています。

| 結果セット | 内容 | ファイル |
|---|---|---|
| 正規実験20件 | 最初の正規バッチ。APIエラーで冒頭発言だけ保存された試行は分析データに含めず、採用した実行を資料に明記 | [`canonical-20-logs.json`](canonical-20-logs.json), [`canonical-20-summary.csv`](canonical-20-summary.csv), [説明](canonical-20-handoff-ja.md) |
| 追加実験20件 | 正規実験とは別の追加バッチ。初回完了分、API接続エラー後の再実行、終了後回答形式エラー後の再実行を含む | [`additional-20-logs.json`](additional-20-logs.json), [`additional-20-summary.csv`](additional-20-summary.csv), [説明](additional-20-handoff-ja.md) |
| 最新実験20件 | 後続の選定バッチ。採用・置換の対応はJSONの `replacementHistory` に記録 | [`latest-20-logs.json`](latest-20-logs.json), [`latest-20-summary.csv`](latest-20-summary.csv), [説明](latest-20-handoff-ja.md) |

3ファイルセットのログIDは互いに重複しません。ただし同じ10ケースとプロトコルを使った別バッチなので、各セットは独立した人間参加者実験を意味しません。卒論の主結果としてどのセットを使ったかを明記し、3セットを単純に合算して標本数60と扱わないでください。個別の再試行と実行順は各説明資料およびJSONの記録を確認してください。

全ログにはシミュレーション会話、実行設定、終了後回答、自動評価が含まれます。正確な実行時指示は各ログと対応するソースコードで照合してください。
