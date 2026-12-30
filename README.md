# 智能任务管理系统（练习二完整成品）

Node.js + Express 提供 API，Supabase 存数据，浏览器页面操作，可部署到 Vercel 实现多人共享的云端全栈应用。

> 作者：**宋怡博** ｜ 学号 **260829110109** ｜ 2601 班 ｜ 低代码实践 · 练习二

## 零、已经做到哪一步了（2026-12-27）

- **Supabase 已建好**：项目 `task-manager`（ap-southeast-1 / Singapore），表 `public.tasks` 已创建（`id uuid` / `title` / `priority` 高=high、中=medium、低=low / `completed` / `created_at`），并已开启 RLS 策略 `classroom_all_access`，publishable key 可匿名读写。
- **本地已连通云端**：`.env` 里已填好 `SUPABASE_URL` 与 `SUPABASE_ANON_KEY`，`npm start` 后 `/api/health` 返回 `{"mode":"supabase"}`，增删改查直接落库（已实测）。
- **已经上线（2026-12-27）**：代码已推送到 GitHub 仓库 `song2024-dfp/task-manager`，并已关联 Vercel 项目 `task-manager`，线上地址 https://task-manager-nu-taupe-86.vercel.app 。打开后右上角应显示「☁ 云端数据库已连接」，在网页里加一条任务，再刷新或换设备打开，任务还在 —— 说明数据真的存在 Supabase 里。
- **自有域名已提交申请（2026-12-30）**：在 Vercel 项目里添加了域名 `songyibo02.rangzijigenghao.online`，Vercel 给出的绑定记录已在课程「DNS 数据控制台 → 项目2 · 2601班」中以「260829110109 宋怡博」提交；待域名记录生效后，该子域即为国内可直接访问的访问地址。
  - CNAME：`songyibo02` → `2d3ce12d3f993d20.vercel-dns-017.com.`
  - TXT：`_vercel` → `vc-domain-verify=songyibo02.rangzijigenghao.online,94a32b0bfb506b817300`


## 一、已实现的功能（对照练习二要求）

| 要求 | 实现情况 |
| --- | --- |
| 输入框 + 优先级下拉（高/中/低）添加任务 | ✅ 回车或点"添加任务"都可 |
| 任务列表显示标题、优先级、完成状态 | ✅ 优先级用彩色标签区分 |
| 每条任务有"完成/未完成"切换按钮 | ✅ 按钮文字随状态在「✓ 完成 / ↩ 撤销」间切换 |
| 每条任务有"删除"按钮 | ✅ 带二次提示 toast |
| 按优先级筛选（全部/高/中/低） | ✅ 顶部胶囊筛选 |
| 中文界面、简洁美观 | ✅ 响应式，手机/电脑都能用 |
| 任务按创建时间倒序 | ✅ 后端 `order('created_at', desc)` |
| 已完成任务加删除线 | ✅ |

额外加的（可选，答辩时可提）：任务统计（总数 / 完成数 / 完成率）、存储模式徽标、接口错误提示、参数校验。

## 二、目录结构

```
task-manager/
├── server.js            # Express 服务器：提供 API + 托管前端页面
├── package.json         # 依赖清单
├── vercel.json          # Vercel 部署配置
├── .env.example         # 环境变量模板（复制成 .env 填密钥）
├── .gitignore           # 忽略 node_modules、.env、data
├── index.html           # 前端页面（浏览器里看到的）
└── supabase/
    └── schema.sql       # 建表 + RLS 策略 SQL（复制到 SQL Editor 执行）
```

存储逻辑说明：`server.js` 先看有没有配置 `SUPABASE_URL` / `SUPABASE_ANON_KEY`。
配了就写进 Supabase 的 `tasks` 表；没配就把数据暂存到 `data/tasks.json`（本地演示模式，方便先跑通页面）。
**填上密钥重启即可切换到云端，代码一行都不用改。**

## 三、本地跑通（3 条命令）

```bash
npm install     # 安装依赖（首次）
npm start       # 启动服务，默认 http://localhost:3000
```

浏览器打开 <http://localhost:3000>，右上角显示"本地演示模式"也能正常增删改查，说明前后端已跑通。

要连真数据库（也就是练习二的关键环节）：

1. 把 `.env.example` 复制一份改名 `.env`；
2. 填进你的 `SUPABASE_URL` 和 `SUPABASE_ANON_KEY`；
3. 重启 `npm start`，右上角徽标变成"☁ 云端数据库已连接"。
   （不想用 .env，也可以直接在终端里 `set SUPABASE_URL=...` / `export SUPABASE_URL=...` 后再启动。）

## 四、Supabase 建表

1. <https://supabase.com> → Sign Up（可直接用 GitHub 账号登录）→ New Project；
2. 项目名 `task-manager-你的名字`，Database Password 点 Generate 生成并保存，Region 选 **Singapore**，等约 2 分钟；
3. 左侧 **SQL Editor** → New query → 粘贴 `supabase/schema.sql` 全部内容 → **Run**；
4. 出现 `Success. No rows returned` 即成功；左侧 **Table Editor** 里能看到 `tasks` 表。

建出来的表结构：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid | 主键，默认 gen_random_uuid() |
| title | text | 任务内容，非空 |
| priority | text | high / medium / low，带 check 约束 |
| completed | boolean | 默认 false |
| created_at | timestamptz | 默认 now() |

`schema.sql` 里已附带 RLS 策略（允许 anon 匿名读写），所以页面不会报 `row-level security` 错误。
课堂项目这样最省事；真实项目里应改成"只允许本人读写自己的行"。

取密钥：项目页左侧 **Project Settings（齿轮）** → **API** → 复制 `Project URL` 和 `anon public key`。

## 五、推送 GitHub + Vercel 上线

```bash
git init
git add .
git commit -m "feat: 智能任务管理系统（Node.js + Supabase）"
git branch -M main
git remote add origin https://github.com/你的用户名/task-manager-你的名字.git
git push -u origin main
```

> 先在 GitHub 网页 New repository，名字 `task-manager-你的名字`，选 Public，**不要**勾 "Add a README file"。
> 首次 push 会弹浏览器授权，登录 GitHub 即可；认证失败就把报错贴给 AI。

Vercel：<https://vercel.com> 用 GitHub 登录 → Add New → Project → Import 该仓库 → Framework 选 **Other** →
在 **Environment Variables** 里加两条（这一步很关键，云端没有 .env 文件）：

```
SUPABASE_URL       = https://xxxx.supabase.co
SUPABASE_ANON_KEY  = eyJ...
```

→ Deploy，约 1~2 分钟得到 `task-manager-xxx.vercel.app`。

验收：把网址发到手机或给同桌打开，两边各自添加任务，刷新后能看到对方的任务 —— 说明数据真的存在云端。

## 六、常见问题

| 现象 | 原因与解决 |
| --- | --- |
| 页面能打开但添加报错 `row-level security policy` | 没执行 `schema.sql` 里的 RLS 策略段，回 SQL Editor 再跑一次 |
| 部署成功但打开 404 / 500 | 看 Vercel 的 Functions 日志；多半是 `vercel.json` 没生效或环境变量漏填，把日志贴给 AI 修 |
| 部署后能加任务，但换设备看不到 | 云端没连上 Supabase（回退成本地文件模式了），Vercel 上本地文件是临时的，必须配环境变量 |
| `relation "tasks" does not exist` | 表没建成功，重跑 `schema.sql` |
| 本地端口被占用 | `PORT=3001 npm start` 换端口 |

## 七、提交时的一句话心得（可改成自己的话）

> 这次最大的体会是"提示词就是需求文档"：把功能一条条写清楚（优先级、倒序、删除线），AI 一次就能给对结构；真正卡住我的不是写代码，而是 Supabase 的建表和密钥配置——把报错原样贴回给 AI，比自己猜快得多。

## 八、拓展挑战（附录 A，学有余力再做）

1. **密钥不进代码库**：已支持环境变量，只需把 Vercel 的 Environment Variables 配好即可（本项目就是这样做的）；
2. **深色模式 + 统计**：统计已完成；深色模式可在 `index.html` 里加一组 `[data-theme="dark"]` 变量和一个切换按钮；
3. **账号系统**：接 Supabase Auth，把 RLS 策略改成 `auth.uid() = user_id`，任务表加 `user_id` 字段。
