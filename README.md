# 思维发散器

在网页输入一个待开发功能，生成可复制的验收清单。每项列出验收标准、量化指标、测法和证据。比如「菜单及时展开」对应「从点击到画面可见的 P95 ≤ 100 ms」，并附建议样本和测量条件。

数字是候选门槛；不清楚的预算标为待定。确认门槛和适用条件后，再由实施方测试并回填实测值。本工具不测试目标功能。

有固定样本总数的比例用滑条；总数待定的比例填分子和分母；耗时、体积和次数等直接填数字。有效录入会标为手动记录并随清单复制，刷新或重新生成时不保留。候选门槛不会被录入值覆盖。

## Android App

从 GitHub 的 **Releases** 下载 `idea-diverger-android-1.0.0.apk`，在装有新版 Android System WebView 的 Android 7.0（API 24）或更高版本设备上安装。打开「思维发散器」，选一个示例或输入自己的功能，即可生成、录入和复制清单。App 不需要 Node.js、账号或联网；退出后不保留录入。

Android 工程位于 `android/`，需要 JDK 17 或 21、Android SDK Platform 35 和 Build Tools 35.0.0。首次构建需要下载 Gradle 和 Android Gradle Plugin。

```sh
cd android
./gradlew :app:assembleDebug :app:lintRelease
```

调试包位于 `android/app/build/outputs/apk/debug/app-debug.apk`（相对于项目根目录）。发布包用独立密钥签名，密钥不在仓库里。如果自行构建发布版，运行 `./gradlew :app:assembleRelease` 后用自己的密钥签名。

## 网页版

需要 Node.js 18 或更新版本和 npm。在本目录运行：

```sh
npm ci
npm start
```

浏览器打开 `http://127.0.0.1:3000`。默认只监听本机；端口被占用时可用 `PORT=3001 npm start`。

## 工作方式

- Node.js / Express 提供网页和 `POST /api/diverge`；前端使用原生 HTML、CSS 和 JavaScript。
- Android App 把同一份网页界面和规则打进 APK，在本地 WebView 运行，复制使用系统剪贴板；不声明互联网权限。
- 发散由 `src/diverge.js` 中的本地规则完成，覆盖菜单、预约、支付、提醒、分享、离线同步等场景。未匹配时会标注通用验收项。输入中的平台名称只是线索，不自动确定支持范围。
- `POST /api/diverge` 返回 `topics`（匹配主题）、`assumptions`（待确认前提）和 `points`（验收项）。每项的 `result` 是验收标准，`metrics` 是指标数组，`method` 和 `evidence` 是测法和证据，`conditions` 是适用范围。指标的 `target: null` 表示门槛待定；`control` 按比例或数值指定录入方式，不依赖功能名。保留文本摘要 `standard`；`status` 为“待确认 · 未测量”。
- 无数据库、历史记录、外部模型或 API Key。运行时不需要联网；首次下载 npm 依赖需要访问配置的 npm 源或命中本地缓存。
- 关键词规则不能理解所有语义，例如句子提到但排除某项功能时，也可能触发对应建议。建议是讨论起点，不是已确定的需求。

## 验证

```sh
npm test
```

可在页面点击“模拟菜单”，然后点击“生成验收清单”。预期看到交互正确性、响应速度、平台覆盖、存储占用、布局与无障碍、失败与恢复、任务完成率。默认暂按界面菜单理解；若输入“餐厅菜单”，会转为核对菜品信息。

也可以直接调用后端：

```sh
curl -sS http://127.0.0.1:3000/api/diverge \
  -H 'Content-Type: application/json' \
  -d '{"idea":"我要做模拟菜单"}'
```
