# 兩岸知識刷題系統（純前端 / GitHub Pages 版）

給高中生的客製化刷題系統：可自選**主題、題型、難度、題數**，含五種題型、
**選錯時的個別對症回饋**、錯題本（本機保留）。無後端、不記名、不上傳。

## 檔案說明

| 檔案 | 用途 |
|---|---|
| `index.html` | 刷題程式本體（這頁會被 iframe 嵌入文章） |
| `quiz.css` | 樣式（要改主題色，改檔案最上面的 `:root` 變數） |
| `quiz.js` | 程式邏輯：客製化、抽題、各題型、個別回饋、錯題本 |
| `questions.js` | **題庫**。加題、改題只動這個檔 |
| `check.html` | 品管工具：檢查題庫結構、各類題數、「選最長就對」偏誤 |

## 一、先在自己電腦看效果
直接用瀏覽器打開 `index.html` 即可（題庫用 JS 載入，不需架伺服器）。
打開 `check.html` 可看題庫健康報告。

## 二、發布到 GitHub Pages（一次性設定）
帳號：`civiclabnsysu-lab`；建議 repo 名：`civiclab-quiz`。
1. 在 GitHub 新建一個 **Public** repo，命名 `civiclab-quiz`（免費帳號的 Pages 需 Public）。
2. 把本資料夾「裡面的檔案」上傳到 repo 根目錄（不要再包一層資料夾）：
   index.html / quiz.css / quiz.js / questions.js / check.html / README.md。
   不熟 git 的話，用網頁拖放上傳即可（repo 頁 → Add file → Upload files → 拖檔 → Commit）。
3. repo →「Settings」→「Pages」→ Source 選「Deploy from a branch」→ 選 `main` 分支、`/ (root)`，存檔。
4. 等一兩分鐘，網址會是：`https://civiclabnsysu-lab.github.io/civiclab-quiz/`
   先在瀏覽器打開這個網址，確認能跑，再做第三步。

## 三、嵌入後台文章
在後台「文章內容」的【原始碼】模式，貼上這一行：

```html
<iframe src="https://civiclabnsysu-lab.github.io/civiclab-quiz/"
        width="100%" height="820" style="border:0;border-radius:12px"
        loading="lazy" title="兩岸知識刷題"></iframe>
```

> 之後要加題、改題，只要更新 `questions.js` 並 push，**文章完全不用再動**，學生重新整理就是新題庫。

## 四、怎麼加題（到 500 題）
打開 `questions.js`，往 `window.QUIZ_QUESTIONS` 陣列裡加物件。`id` 不可重複。

共同欄位：`id` / `cat`(A~E) / `topic` / `code`(課綱代碼) / `level`("基礎"或"素養") / `type` / `q` / `exp`；素養題可加 `stim`(閱讀材料)。

**單選 single** / **是非 tf**（tf 就是兩個選項）：
```js
{id:"x01", cat:"A", topic:"主題", code:"公Bd-Ⅴ-1", level:"基礎", type:"single",
 q:"題幹？",
 options:[
   {text:"正確選項", correct:true,  fb:"為什麼對"},
   {text:"誘答一",   correct:false, fb:"選這個通常是把 X 誤以為 Y…"},
   {text:"誘答二",   correct:false, fb:"這個方向錯在…"},
   {text:"誘答三",   correct:false, fb:"常見混淆，因為…"}
 ],
 exp:"整體解析"}
```

**多選 multi**（可多個 `correct:true`）：同上，`type:"multi"`。

**排序 order**（`items` 請按「正確順序」填，系統會打散）：
```js
{id:"x02", cat:"A", topic:"主題", code:"歷Db-Ⅴ-2", level:"基礎", type:"order",
 q:"請由早到晚排序。", items:["最早","次之","再次","最晚"], exp:"解析"}
```

**配對 match**（`pairs` 為正確配對，系統會打散右側；右側不可重複）：
```js
{id:"x03", cat:"A", topic:"主題", code:"公Dd-Ⅴ-2", level:"基礎", type:"match",
 q:"把名詞和說明配對。",
 pairs:[{left:"名詞A", right:"說明A"},{left:"名詞B", right:"說明B"}], exp:"解析"}
```

## 五、出題品管（重要）
- **避免「選最長就對」**：正解與誘答的長度、句式要相當；誘答要是「言之成理的常見迷思」，不要又短又敷衍。
- **誘答配對症回饋**：每個誘答的 `fb` 說明「為什麼有人會選它、錯在哪」。
- 每次加完題，開 `check.html` 看一眼：結構有沒有錯、「選最長」偏誤是否仍接近隨機（≤約 34%）。

## 六、內容優先序（出題依據）
1. **108 課綱社會領域**（最高指引）— 每題都掛 `code` 課綱條目代碼。
2. **學測社會考題與解答** — 素養題（含材料、題組）的最佳範本。
3. **中山大學／東海大學整理內容** — 補充與延伸。

## 七、改主題色
編輯 `quiz.css` 最上面的 `:root` 變數（`--q-primary` 等），整體配色就會跟著變，
可改成貼近 civiclab 網站的顏色。
