# reqsop-skill-extend

[`reqsop-skill`](https://github.com/bryonzen/reqsop-skill) 的扩展命令套件：存放通用、可选的 reqsop 扩展 skill，不改变主套件的安装与流程。需要先安装主套件（`reqsop init`）。

## 扩展命令一览

| 命令 | Skill | 作用 |
|------|-------|------|
| `rpx:flow` | `reqsop-flow` | 工作流编排：把多个 reqsop 命令组合成一条命令依次自动执行，阶段间的确认自动放行，仅在阻塞时停止 |

## 安装

**方式一：npm 安装（推荐，跨平台）**

```bash
# GitHub 主地址
npm install -g git+ttps://github.com/bryonzen/reqsop-skill-extend.git
reqsop-extend init
```
备用地址：

```bash
npm install -g git+https://git.flycat.tech/bryonz/reqsop-skill-extend.git
reqsop-extend init
```

**方式二：clone 后本地安装**

```bash
git clone https://github.com/bryonzen/reqsop-skill-extend.git
cd reqsop-skill-extend
npm install -g .          # 注册 reqsop-extend 命令（也可 npm link）
reqsop-extend init        # 安装扩展 skills 与命令别名（重复执行即为更新）
```

安装器会交互选择目标产品（与主套件一致：CodeBuddy Code / Claude Code / WorkBuddy / Codex / DeepSeek Harness / 自定义目录），也可用环境变量 `REQSOP_TARGET` 跳过交互：

注意：主套件的 `reqsop uninstall` 会卸载所有 `reqsop-*` skill（含本套件安装的扩展 skill）。

```bash
REQSOP_TARGET=codebuddy reqsop-extend init
```

命令别名以**逐文件覆盖**方式安装到目标产品的 `commands/rpx/` 目录，与主套件的 `/rpx:xxx` 命令共存；主套件安装器同样不会删除扩展命令文件。

| 命令 | 作用 |
|------|------|
| `reqsop-extend init` | 安装 / 更新扩展 skills 与命令别名（默认命令） |
| `reqsop-extend uninstall` | 卸载本套件安装的 skills 与命令别名（不影响主套件） |

## 核心功能

### rpx:flow 工作流编排

```text
rpx:flow design apply commit merge[test push]      # 依次执行 design、apply、commit、merge（merge 的参数为 test push）
rpx:flow design apply review commit merge[test push]
rpx:flow apply commit                              # 无参数的命令不写方括号
rpx:flow apply[只做 1.2.1] commit                   # 参数写在命令名后的方括号内
```

- **语法**：`rpx:flow <命令[参数]> <命令[参数]> ...`。参数必须写在方括号内，命令名可用裸名称（`merge`）或显式写法（`rpx:merge`、`reqsop:merge`）。
- **可用命令**：主套件全部命令（`explore` / `design` / `apply` / `review` / `commit` / `merge` / `diagnose` / `recover`）及其他扩展命令；`flow` 本身不能嵌套。
- **确认自动放行**：各阶段原本需要“等用户确认再进入下一步”的环节，在流程中自动放行。
- **阻塞即停**：遇到必须由人决定的情况（复查阻断项、合并冲突挂起、缺少需求信息等）立即停止，并汇报已完成、卡住与未执行的步骤；处理完后用 `rpx:flow <未执行的步骤>` 从卡住的一步续跑。
