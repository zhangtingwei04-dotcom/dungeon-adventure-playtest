# 燈火原創音效研究 V1

日期：2026-11-29。專案：迷宮盡頭的燈火。
狀態：V1 音效未通過使用者聽感驗收；不可當成正式品質標準。此紀錄只研究公開資料，不匯入外部音訊、取樣或原始程式碼。

## 來源
- AES, A comparative perceptual evaluation of thunder synthesis techniques (2021): https://aes.org/publications/elibrary/elibrary-page/?id=21101 — 摘要指出測試合成模型的真實感未接近實錄，須人工聽感對照。
- Liu, Cheng, Tong, Physically-based statistical simulation of rain sound (2019): https://www.academia.edu/70347044/Physically_based_statistical_simulation_of_rain_sound — 雨滴撞擊及氣泡振盪、統計與空間模型。
- Andy Farnell, Designing Sound: https://mitpressbookstore.mit.edu/book/9780262014410 — 原理導向的程序化合成。
- Tsugi, Procedural Audio LODs: https://tsugi-studio.com/blog/2018/01/10/procedural-audio-lods/ — 遠近雨聲分層。
- Freesound, iscence, Thunder & rain: https://freesound.org/people/iscence/sounds/817640/ — 頁面標示 CC0，自然雷雨錄音；僅列作試聽參考，未下載或分析錄音。
- Freesound, nwkstudios, City Night Rain and Thunder: https://freesound.org/people/nwkstudios/sounds/564464/ — 頁面標示 CC0；城鎮雷雨參考，未下載或分析錄音。

## 下一版自行實作提案
1. 雨：不規則雨滴事件、材質共振、遠處連續雨幕、室內外聲學差異，避免等間隔脈衝與短週期重複。
2. 雷：近距短促爆響、數個不規則延遲轟鳴、距離相關頻譜與衰減、手機中頻可聽性；雷光與雷聲共用事件。
3. 自行合成，保留種子、參數、版本及來源。外部錄音僅供比較，不進正式遊戲。
4. 先做雨、雷少量原型，在既有獨立試聽頁進行 A/B 驗收。數值測試（非空、有限值、峰值、重現性）不能取代聽感。確認後才替換正式遊戲；既有其他音效暫不擴充。
