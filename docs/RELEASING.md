# 发布与同步流程（DVI 仓库处置顾问）

> 这份文档说明本脚本发布到 Greasy Fork / OpenUserJS 的自动同步机制、每次发版的操作清单，以及坏了怎么排查。
> 结论先说：**以后发版只需要改代码 + 改 README + 递增版本号 + `git push`，Greasy Fork 和 OpenUserJS 的脚本代码都会自动更新，不用手动点。**

## 一、发布渠道一览

| 渠道 | 地址 | 账号 | 代码怎么更新 |
|---|---|---|---|
| GitHub（源仓库） | <https://github.com/solojoekr/dvi-warehouse-advisor> | `solojoekr` | 本地 `git push` |
| Greasy Fork | <https://greasyfork.org/zh-CN/scripts/611578> | `solojoekr` | GitHub webhook 自动同步 |
| OpenUserJS | <https://openuserjs.org/scripts/solojoker/DVI_%E4%BB%93%E5%BA%93%E5%A4%84%E7%BD%AE%E9%A1%BE%E9%97%AE> | `solojoker`（注意拼写与 GitHub 不同） | GitHub webhook 自动同步 |

## 二、一次推送，各平台分别自动更新什么

| 内容 | Greasy Fork | OpenUserJS |
|---|---|---|
| 脚本代码 / `@version` / `@description` | ✅ push 后自动 | ✅ push 后自动 |
| 中文介绍 / About（长说明） | ✅ 自动（「默认附加信息」已绑定仓库 README.md） | ⚠️ 不自动（见下文「OpenUserJS 的 About」） |
| 安装链接更新 | 自动 | 自动 |

## 三、每次发版的操作清单

1. **只改成品文件** `dvi-warehouse-advisor.user.js`（不要跑 `work/build.js`，那是废弃浮窗版的构建链，会覆盖面板版）。
2. **同步改两处版本号**：
   - 第 4 行 `// @version      x.y.z`
   - 文件中 `const VERSION = 'x.y.z';`
3. **更新 README.md**：
   - 顶部/「版本更新」里的「当前版本：Ver x.y.z」；
   - 在「版本更新」小节**最上面**加一条本次更新内容（GF 的中文介绍就是这个 README，会跟着同步）。
4. **提交并推送**：
   ```bash
   cd G:/workspace/2026-12-17-02-29-22
   git add dvi-warehouse-advisor.user.js README.md
   git commit -m "vx.y.z：简述"
   git push
   ```
   > 代理软件需开着（github.com 走 `127.0.0.1:7890`）。
5. **验证**（约 10~60 秒内生效）：
   - GitHub 仓库 Settings → Webhooks → Recent Deliveries：两个 hook 都是 200 / 202；
   - Greasy Fork 脚本页 Version 已是 `x.y.z`；
   - OpenUserJS 脚本页 Version 已是 `x.y.z+<hash>`；
   - 自己的篡改猴里更新脚本，炼金界面底部汇总行 `· vx.y.z` 可见。

## 四、一次性配置记录（已经配好，出问题时对照）

### 1) Greasy Fork（脚本 ID 611578，账号 solojoekr）

在 Greasy Fork 脚本管理页（`/zh-CN/scripts/611578-dvi-仓库处置顾问/admin`）→「源代码同步」里：

- **同步 Identifier**：`https://raw.githubusercontent.com/solojoekr/dvi-warehouse-advisor/main/dvi-warehouse-advisor.user.js`
- **同步方式**：Webhook（GitHub 仓库里由 GF 自动创建的 hook：`https://api.greasyfork.org/zh-CN/users/1667248-solojoekr/webhook`）
- **默认附加信息**：`https://raw.githubusercontent.com/solojoekr/dvi-warehouse-advisor/main/README.md`，格式 **Markdown**
  → 所以 push README 后，GF 页面的中文介绍会自动刷新。

### 2) OpenUserJS（账号 solojoker，绑定 GitHub solojoekr）

OpenUserJS 的自动更新是**GitHub 仓库 Webhook 推送模式**（读其源码 `OpenUserJs/OpenUserJS.org` 的 `controllers/scriptStorage.js`、`libs/repoManager.js` 确认），需要同时满足：

- **OpenUserJS 偏好设置**（`https://openuserjs.org/user/preferences`）里 GitHub Integration 的默认分支必须是 `main`（默认是 `master`，会导致 push 被拒 403）。已点过「Migrate to main」。
- **GitHub 仓库 Webhook**（id `731495494`）：
  - Payload URL：`https://openuserjs.org/github/hook`
  - Content type：`application/x-www-form-urlencoded`（选 JSON 会被返回 415）
  - 事件：仅 `push`
  - Secret：留空（OpenUserJS 靠 GitHub hook 来源 IP 校验）
- **匹配规则**：OpenUserJS 按 `installName = <OUSJ用户名>/<脚本 @name>.user.js` 找已有脚本 → 拉取 `raw.githubusercontent.com/solojoekr/dvi-warehouse-advisor/main/dvi-warehouse-advisor.user.js` 并覆盖。
  - ⚠️ **不要改 `@name`**（改了会找不到脚本，同步报 404 "Updating but no script found"）。
  - ⚠️ 脚本改成新文件名也不行（webhook 只处理本次提交里 `modified` 的 `.js`）。

### 3) 关于 OpenUserJS 的 About（长说明）

- OpenUserJS 没有「从 README 同步 About」或可写 API，所以 **About 是静态快照**，push 不会自动刷新；
- 脚本页顶部的 Summary（`@description`）、版本号、安装文件都是自动同步的；
- 需要更新 About 时：登录 OpenUserJS → 脚本页 → 右上「Edit / Script Info」→ 把 README.md 全文粘进 About → Save。
  （发版后需要的话可以让助手帮你同步一次，或用浏览器登录态操作。）

### 4) 本地凭据

- `git push` 用的是本机 Windows 凭据管理器里的 GitHub 凭据（Git Credential Manager），不需要额外配置；
- 重新创建 GitHub webhook 也可以用同一份凭据调 GitHub API（`POST /repos/solojoekr/dvi-warehouse-advisor/hooks`）。

## 五、排查清单

| 现象 | 原因 / 处理 |
|---|---|
| OpenUserJS 版本没变 | 看 GitHub Settings → Webhooks → Recent Deliveries：<br>- `415`：Content type 不是 x-www-form-urlencoded；<br>- `403 Default branch is not main`：OpenUserJS 偏好里默认分支没迁到 main；<br>- `404 Updating but no script found`：`@name` 被改了；<br>- 本次提交没改 `.js`：webhook 只处理 modified 的 `.js` 文件；<br>- 数据库锁/维护：在 Recent Deliveries 里点 Redeliver。 |
| Greasy Fork 版本没变 | 检查管理页「源代码同步」是否还是 Webhook、Identifier 是否正确；旧文件名安装地址的 CDN 缓存会滞后，以脚本页给出的新链接为准。 |
| Greasy Fork 中文介绍没变 | 管理页「默认附加信息」URL 是否仍指向 README.md（Markdown）；push README 才会触发刷新。 |
| push 本身失败 | 代理 `127.0.0.1:7890` 需开着；`git pull --rebase` 处理远端新提交后再 push。 |

## 六、快捷键（给助手/自己）

发版命令模板（版本号记得两处都改）：

```bash
cd G:/workspace/2026-12-17-02-29-22
# 1) 改 dvi-warehouse-advisor.user.js（@version 与 const VERSION）和 README.md
node --check dvi-warehouse-advisor.user.js
git add dvi-warehouse-advisor.user.js README.md
git commit -m "vx.y.z：本次改动"
git push
```
