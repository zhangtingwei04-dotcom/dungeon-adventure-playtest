# 家具開關聲｜錄音分析與 V3 生成紀錄

2026-11-29（台灣）。六個 V3 候選全部待使用者驗收。V1／V2 保留在試聽頁；遊戲入口、場景與正式音效設定未修改。

## 來源與實際量測

Freesound 使用來源頁提供的公開高音質 MP3 預覽，未取得需登入的 WAV 原檔。Commons 使用公開 Ogg 原檔。以下皆已下載與解碼，檔案留在研究工作區。沒有將參考錄音、片段、取樣點或脈衝響應納入專案。

| 原始來源及錄音者 | 授權 | 解碼長度 | 較強動作、頻譜與本版取向 |
|---|---|---:|---|
| [Wooden door, opening and closing, from interior](https://freesound.org/people/felix.blume/sounds/779881/) · felix.blume | CC0 1.0 | 39.837 秒 | 多次聲響群，例如 7.31–8.48、14.35–16.02 秒。150–500 Hz 約 56.5%，500–1500 Hz 約 30.9%。參考分段運動與低中頻木板共振。 |
| [Puerta de madera abriendo y cerrando](https://freesound.org/people/Mariayolanda511/sounds/850566/) · Mariayolanda511 | CC0 1.0 | 5.103 秒 | 0.61–1.25 及 4.25–4.94 秒有密集強音窗；150 Hz 以下約 29.5%，150–500 Hz 約 40.8%。木門 V3 加重低頻，關閉時把碰框與扣件排在同一動作尾端。 |
| [Wooden wardrobe opening](https://freesound.org/people/FOSSarts/sounds/740190/) · FOSSarts | CC0 1.0 | 2.628 秒 | 強音包括 0.34／0.41、0.62／0.69 秒；150 Hz 以下約 64.3%。開啟版先做輕碰與間歇摩擦，用較低的木板共振表現櫃體。整段比例含背景及手部動作。 |
| [Wardrobe door.wav](https://freesound.org/people/expandcollapse/sounds/388195/) · expandcollapse | CC BY-NC 4.0 | 16.579 秒 | 反覆開關出現相鄰強音群，150–500 Hz 約 58.4%。僅供研究比較，未取樣或收錄。 |
| [Cupboarddoorclose.ogg](https://commons.wikimedia.org/wiki/File:Cupboarddoorclose.ogg) · Secretlondon | CC BY-SA 3.0（來源另列授權） | 0.243 秒 | 約 0.05、0.12 秒雙瞬態；1.5–4 kHz 約 37.3%。為木櫃型態參考，衣櫃 V3 的輕碰和扣聲相隔約 70 毫秒。 |
| [Wooden Chest Open.wav](https://freesound.org/people/The_Frisbee_of_Peace/sounds/573654/) · The_Frisbee_of_Peace | CC0 1.0 | 2.330 秒 | 0.20、0.48、0.70 秒與 0.95–1.29 秒陸續有強音。4 kHz 以上約 27.1%。合成選用幾次分開的亮扣聲和較長的掀蓋摩擦。 |
| [Wooden Chest Lid Close.wav](https://freesound.org/people/The_Frisbee_of_Peace/sounds/573648/) · The_Frisbee_of_Peace | CC0 1.0 | 1.260 秒 | 0.25、0.65 秒為兩個強音窗。150–500 Hz 約 69.2%，400 Hz 附近為最強頻譜峰。合成加入占主導的低中頻蓋板碰撞與較輕的尾段震動。 |

量測方法：FFmpeg 解碼成 24 kHz 單聲道浮點 PCM。用 10 ms 不重疊 RMS 窗找相對強音，局部峰門檻為最大 RMS 的 12%，峰距至少 60 ms。頻帶占比採全段 STFT 功率加總（Hann 窗 40 ms、步進 10 ms）。強音時間為窗起點，整段統計受場地、麥克風與 MP3 編碼影響。木門長錄音的峰值群無法單憑量測可靠地逐一標成開或關。V3 的事件配置屬設計選擇，未按原錄音逐波重建。

## 生成

- 程式 `assets/furniture_sounds_v3.js`，版本 3.0.0，預設種子 20261129，試聽以 24 kHz 單聲道即時合成。
- 使用種子控制的噪聲、阻尼正弦共振、非等距摩擦脈衝和三組短反射。每個動作各自設定碰撞材質與時間。木門、櫃板、箱體分別採不同共振頻率及衰減。
- 在 [原創聲音庫](../../sound-library-playtest.html) 比較既有版本和 V3，或在 [家具研究頁](../../furniture-audio-reference.html) 對照原始來源、分析本機錄音與比較 V2／V3 的波形。
- 自動檢查涵蓋長度、取樣率、峰值、種子重現、版本載入與配對。iPhone 聽感及相對音量待驗收。

## 木箱關閉 V4

V3 經使用者試聽退回。重測第 573648 段公開預覽：0.23–0.32 秒的第一聲峰值 0.069，0.63–0.73 秒的落蓋峰值 0.784，第一聲約低 21 dB。主撞擊 0.73–0.87 秒的尾段峰值只剩 0.063。V3 把重撞擊排在較早位置，後面另放一聲小碰撞，和實錄的強弱順序相反。

V4 改成約 0.085 秒輕碰、0.475 秒落蓋，移除尾段獨立碰撞與規律鉸鏈聲。使用獨立生成的噪聲驅動阻尼共振，模擬重疊接觸與自然衰減。未使用錄音取樣。實作在 `assets/chest_close_v4.js`，預設種子 20261129，維持待驗收。

## 木箱開啟 V4

木箱關閉 V4 已通過使用者試聽，正式遊戲仍維持原本音效。木箱開啟 V4 待驗收。

重測第 573654 段公開 MP3 預覽。0.08–0.33 秒的早段峰值 0.081，Welch 頻譜功率約 77% 在 500 Hz 以下。0.42–0.58 秒的主峰為 0.280，約 32% 的功率在 4 kHz 以上。0.63–0.79 秒的弱段峰值 0.021，0.90–1.15 秒再次出現亮聲，峰值 0.171，4 kHz 以上約占 46%。這些數值描述聲音變化，實錄中各聲響的確切機械來源屬推測。

開啟 V4 與關閉 V4 共用噪聲激發的共振合成。以輕木響、較強而短的亮聲、短暫低音段、幾次較輕的高頻接觸和尾段低響重建動作。1.32 秒，預設 24 kHz，種子 20261129。參考錄音未取樣或加入輸出。
