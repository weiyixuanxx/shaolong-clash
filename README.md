<p align="center"><img src="public/logo.webp" width="400" alt="赌博：少龙工程队传奇"></p>

# 赌博：少龙工程队传奇

改编自「波波攒 / 拍手波 / 攒气」的 2–6 人同步手势卡牌游戏。全桌先选牌，再公开指向。单枪刀可以把枪和刀分给两个人，倒计时结束前还能改目标。两个人合力击杀同一个目标，要猜拳决定谁拿额外的 1 唐。

[在线试玩 V21](https://shaolong-clash.weiyixuan.chatgpt.site/v21) · [本地启动](#本地启动) · [动手改一条规则](#动手改一条规则) · [提交修改](#提交修改)

**第一次参与，建议先改一张牌。** 这个仓库包含 V21 的游戏界面、素材、规则引擎、电脑策略和多人房间逻辑。自托管版用 Node.js 和 SQLite 运行，不需要原站的云账号。每台服务器有自己的房间，好友需要打开同一个地址。唐只用于对局，不能充值或兑换。

## 本地启动

安装 [Node.js 24](https://nodejs.org/) 和 [Git](https://git-scm.com/)。只想跑起来，可以直接复制下面的命令。已经解压源码的话，在含 `package.json` 的目录从 `npm ci` 开始。

```bash
git clone https://github.com/weiyixuanxx/shaolong-clash.git
cd shaolong-clash
npm ci
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)。点「单人游戏」试打，或进「新手教程」体验不计时的引导局。游戏内按 **E** 打开表情栏，按 **T** 聊天。

想调试多人局时，普通窗口创建房间，隐私窗口输入同一口令加入。两段时间都拖到「不限时」，可以逐步查看出牌、指向和战报。用两个独立窗口能避免复制标签页带来的座位复用。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 构建后启动。修改代码后按 Ctrl+C 停服，再运行一次并刷新网页 |
| `npm run build` | 生成 `dist/server.mjs` 和 `dist/www/` 的标准版、轻量版 |
| `npm start` | 直接启动上次构建的版本 |
| `npm run check` | 类型检查、重新构建、运行规则及联机测试 |
| `node --test tests/engine.test.mjs` | 只跑核心规则测试，无须启动服务器 |

## 动手改一条规则

以「夹子」为例。先到 [lib/engine.ts](lib/engine.ts) 搜索 `case 'clip'`。在 V21 中，普通上膛和还债上膛走同一分支。铁甲上膛只给夹子方收益，不消耗铁甲，也不会让夹子方参与其他武器造成的击杀。夹中借债会触发借债当回合的即死结算。

| 被夹者的牌 | 被夹者的结果 | 出夹子的人获得 |
| --- | --- | --- |
| 上膛、还债上膛 | 受到 0.5 普通伤害 | 0.5 唐 |
| 铁甲上膛 | 不掉血 | 0.5 唐 |
| 借债 | 直接出局 | 1 唐，另算击杀奖励 |

假设想把**夹中铁甲上膛的收益改成 0.25 唐**，让普通上膛保持原样。

1. 在 [tests/engine.test.mjs](tests/engine.test.mjs) 找到 `clip on armored charge`。三人初始各 1 唐，左右两人同时夹中间一人。把 `both.players.map` 对应的生命值与唐数改成 `[[1,1.25],[1,1.5],[1,1.25]]`。同一用例还有长刀同时命中的情形，将 `blade.players[0].energy` 的预期值也改成 `1.25`。
2. 在 [tests/room.test.mjs](tests/room.test.mjs) 把 `['armor',1,.5]` 改成 `['armor',1,.25]`。执行 `node --test tests/engine.test.mjs tests/room.test.mjs`，确认这两项测试在旧规则下失败。
3. 回到 `case 'clip'`，只改 `foe?.card.id === 'armor'` 分支里的 `a.income`，把值设为 `0.25`。将对应的战报结尾改成 `'，夹子收益 +' + a.income + ' 点'`，保留上膛和借债的原逻辑。
4. 同步修改同文件中 `id:'clip'` 的卡牌说明、[结算细则](components/Details.tsx) 和这张表。运行 `npm run check`，再启动一局。第 3 回合起才可以出铁甲上膛，检查血量、唐数和战报是否一致。

这里的 0.25 是示例改动，当前版本仍为 0.5。新增击杀效果尽量通过 `strike` 记录有效命中，由 `settleClaims`、`creditKill` 处理击杀和猜拳归属，避免重复发奖。普通收入走 `a.income`，欠债时会优先还债。

## 按功能找文件

| 想修改的内容 | 从这里开始 |
| --- | --- |
| 改牌价、开放回合、伤害和克制 | [lib/engine.ts](lib/engine.ts) 的 `cards`、`fullCards`、`invalid`、`weaponDamage`、`simulateRound` |
| 新增一张可拆分的牌 | 先定义唯一 ID、费用和 `aim`，再改 `slots`、`attackParts`、[lib/aiming.ts](lib/aiming.ts) 和 [卡面](components/CardArt.tsx)，补集中与分开瞄准测试 |
| 改英雄、换人和模式 | [技能与生命](lib/engine.ts)、[英雄选择器](components/Heroes.tsx)、[图鉴](components/Details.tsx)、[房间换人](lib/room.ts) |
| 让电脑更聪明 | [lib/engine.ts](lib/engine.ts) 中 `botMove` 选牌，`recommendTargets` 用明牌信息选目标 |
| 计时、房间口令、猜拳、积分与 MVP | [lib/room.ts](lib/room.ts) 控制阶段和计分，[components/Series.tsx](components/Series.tsx) 提供设置和结算界面 |
| 改牌桌、拖拽武器、指向线 | [牌桌](components/Table.tsx)、[武器](components/EntityRack.tsx)、[指向线](components/AimLines.tsx)、[样式](app/) |
| 改新手引导 | [教学脚本](lib/lesson.ts)、[引导提示](components/LessonCoach.tsx)、[教程](components/Tutorial.tsx) |
| 改表情、聊天、鸡蛋、音效 | [交互](components/Social.tsx)、[鸡蛋动画](components/Eggs.tsx)、[表情词表](lib/social.ts)、[音乐](lib/music.ts)、[音效](lib/audio.ts) |
| 服务器、数据库和房间恢复 | [server.mjs](server.mjs)、[建表 SQL](drizzle/)、[联机集成测试](tests/live.test.mjs) |

前端入口为 [app/page.tsx](app/page.tsx)。单机通过 [lib/practice.ts](lib/practice.ts) 保存本地对局，联机通过 `POST /api/room` 发送动作。两条路径都调用 `handleRoom`。房间收齐手势和目标后，由 `reveal` 调用 `resolve` 结算，再把每位玩家可以看到的内容返回客户端。只改按钮文字不会改变实际伤害。

新增样式文件时，把文件名加入 [scripts/make-shell.mjs](scripts/make-shell.mjs) 的样式列表。新增静态资源放在 [public/](public/) 下，构建脚本会复制允许的文件格式。不要直接修改 `dist/`，下次构建会重新生成。

## 提交修改

先在 GitHub 上 [Fork 这个项目](https://github.com/weiyixuanxx/shaolong-clash/fork)。如果按上面的命令克隆了原仓库，在项目目录运行下面两条命令。将 `YOUR-USERNAME` 换成自己的 GitHub 用户名。已经从自己的 Fork 克隆的读者可以跳过这一步。

```bash
git remote rename origin upstream
git remote add origin https://github.com/YOUR-USERNAME/shaolong-clash.git
```

每次修改都单独开一个分支。以调整夹子为例，提交前先检查暂存区的差异。

```bash
git switch -c fix/clip-armor
# 修改代码，补上复现用例
npm run check
git add lib/engine.ts components/Details.tsx tests/engine.test.mjs tests/room.test.mjs README.md
git diff --cached
git commit -m "调整夹中铁甲上膛的收益并同步测试"
git push -u origin fix/clip-armor
```

回到自己的 Fork，点 **Compare & pull request**，确认目标仓库是 [weiyixuanxx/shaolong-clash](https://github.com/weiyixuanxx/shaolong-clash)，目标分支为 `main`。说明改动前后的结果，写清双方出牌、指向、生命值和唐数。涉及画面时附手机或桌面截图。不要提交本地房间数据库、口令、聊天记录、访问令牌和个人配置。

### 维护者如何启用自动审批

[自动审批工作流](.github/workflows/auto-approve.yml) 对所有贡献者使用同一规则，包括外部 Fork。新建、重新打开、推送新提交、草稿转为待审时，机器人对当前提交发出 **Approve**。草稿等待转为待审，已关闭的 PR 和过期事件会跳过。

仓库管理员在 **Settings → Actions → General → Workflow permissions** 下勾选 **Allow GitHub Actions to create and approve pull requests** 并保存。保留默认只读权限，审批任务单独申请 `pull-requests: write`。如果组织策略禁用此选项，需要组织管理员处理。参见 [GitHub Actions 仓库设置](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository)。

**自动批准不表示测试通过或已经有人审查代码。** 它可能计入分支要求的批准数。合并前请查看差异，尤其留意工作流和依赖变化。审批任务只读取 PR 编号、状态与提交哈希，不检出或执行贡献者代码。[测试工作流](.github/workflows/checks.yml) 单独使用只读权限。项目没有自动合并或自动部署步骤，合并到 GitHub 不会改动上面的试玩站点。

## 自己开服

默认仅监听本机 `127.0.0.1:3000`，SQLite 文件保存在 `data/game.sqlite`。启动时会自动应用 [drizzle](drizzle/) 中按文件名排序的 SQL。修改表结构时追加迁移，保留已发布迁移的顺序。可通过环境变量 `HOST`、`PORT`、`DATA_DIR` 指定监听地址、端口和数据目录。

也可以在仓库根目录使用 Docker。

```bash
docker build -t shaolong-clash .
docker run --rm -p 127.0.0.1:3000:3000 -v shaolong-data:/app/data shaolong-clash
```

对外开放时，建议在独立域名的根路径使用 HTTPS 反向代理，转发网页和 `/api/room`，保留原始 Host。检查 `/healthz`，再用两个浏览器验证房间口令。轻量版路径为 `/play`。仅把静态文件放上 GitHub Pages 不能运行多人房间。

## 素材说明

两段内置录音的来源及其他音效出处见 [lib/meme.ts](lib/meme.ts)。仓库公开不代表第三方音频获得了额外授权。添加素材请注明来源与许可，发布衍生版前确认所用素材的权利。
