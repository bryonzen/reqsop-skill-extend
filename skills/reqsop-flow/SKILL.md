---
name: reqsop-flow
description: "reqsop 扩展套件 skill（支持缩写 rpx:flow 调用）。工作流编排——把多个 reqsop 命令（rpx:explore / rpx:design / rpx:apply / rpx:review / rpx:commit / rpx:merge 等，含扩展命令）组合成一条命令依次自动执行，命令名后的方括号内是该命令的参数，如 rpx:flow design apply review commit merge[test push]；阶段之间的「等用户确认」自动放行，仅在阻塞时停止。当用户说「依次执行这些命令」「一条命令从设计跑到合并」「自动走完流程」或「rpx:flow」时使用此 skill。"
version: 1.0.0
allowed-tools: Skill,AskUserQuestion
---

# reqsop-flow（reqsop 工作流编排）

把多个 reqsop 命令编排为一条工作流，依次自动执行，免去逐个手动触发。本 skill 只做**解析、调度、汇报**：业务动作全部由被调用的 skill 完成。

## 调用方式

```text
rpx:flow design apply commit merge[test push]      # 依次执行 design、apply、commit、merge（merge 的参数为 test push）
rpx:flow design apply review commit                 # 无参数的命令不写方括号
rpx:flow apply 只做 1.2.1 commit                     # ✗ 错误：参数必须写在方括号内
rpx:flow apply[只做 1.2.1] commit                     # ✓
rpx:flow explore design[会员积分商城] apply commit    # explore 常用于流程开头澄清需求
rpx:flow design apply commit reqsop:merge[dev 推送]  # reqsop:xxx / rpx:xxx 显式写法与裸命令名等价
```

常用组合：

| 场景 | 命令 |
|------|------|
| 小型需求，从设计到合并一次跑完 | `rpx:flow design apply commit merge[test push]` |
| 带复查的完整流程 | `rpx:flow design apply review commit merge[test push]` |
| 文档已就绪，只做编码到提交 | `rpx:flow apply commit` |
| 续跑未完成的步骤 | `rpx:flow <未执行的步骤>`（见「阻塞与续跑」） |

`$ARGUMENTS` 为空时不执行任何命令：向用户展示上表中的常用组合与语法后结束。

## Step 1: 解析命令（全部解析完成后才开始执行）

1. 把 `$ARGUMENTS` 解析为**有序步骤**，每步为 `命令名` 或 `命令名[参数]`：方括号内的内容（原样，含空格）作为该 skill 的参数，方括号外只允许出现命令名。
2. **命令名解析**：命令名对应的 skill 为 `reqsop-<命令名>`（主套件与扩展套件同一命名规则；`reqsop:xxx`、`rpx:xxx` 写法去掉前缀后等价）。在当前可用 skill 清单中查找，找不到即视为未知命令。
3. **以下情况不执行任何步骤**，说明问题、列出当前可用的 `reqsop-*` 命令名并给出正确写法，等用户重新输入：
   - 未知命令名；
   - 只有 `[` 没有 `]`，或方括号外出现了不是命令名的词（参数没有写进方括号）；
   - 步骤中出现 `flow`（不允许嵌套编排）。
4. 解析通过后，先向用户列出执行计划再立即开始执行，**无需等待确认**：

   ```text
   工作流共 4 步：design → apply → commit → merge[test push]
   ```

## Step 2: 依次执行

- 按顺序逐步调用：每一步用 Skill 工具加载对应 skill（`reqsop-<命令名>`），有参数时把方括号内的内容原样传入；**上一步结束后才开始下一步**，不得并行、不得调换顺序。
- 各 skill 自行读取环境配置与需求文档，本 skill 不代读 `design.md` / `tasks.md` 等业务文档，也不替它们做任何业务操作。
- **阶段确认自动放行**：被调用的 skill 若要求「等用户确认 / review 后再进入下一阶段」（如设计完成后等待 review、编码完成后询问是否继续），在工作流中视为已确认——完成当前步骤后直接进入下一步。
- **仅阻塞时停止**：以下情况属于阻塞，按「阻塞与续跑」处理——
  1. 必须由用户提供的信息或决策（缺少需求信息、环境配置未填写、需要用户选择的方案）；
  2. 复查（review）出现阻断项，需要用户逐条定夺采纳与忽略；
  3. 合并出现冲突挂起、编译失败、后置检查未过；
  4. 子 skill 执行失败或明确报告无法继续；
  5. 用户在执行过程中主动叫停。
- 每一步结束时输出一行进度，格式 `[flow 已完成数/总步数] <命令名> <成功 | 已阻塞>`，让用户随时知道流程走到哪一步。

## 阻塞与续跑

流程中途停止时：

1. 立即停止，**不再执行后续步骤**；
2. 向用户汇报三部分：已完成的步骤、卡住的步骤及原因（保留子 skill 给出的明细与处理建议）、未执行的步骤；
3. 提示续跑方式：用户处理完阻塞原因后，输入 `rpx:flow <未执行的步骤>` 从卡住的那一步继续，例如

   ```text
   rpx:flow design apply review commit merge[test push]   # 在 review 阻塞
   rpx:flow review commit merge[test push]                # 处理后续跑
   ```

   各 skill 自带断点续做能力，续跑时不需要重复已完成的步骤。

## Step 3: 汇总

全部步骤结束（执行完毕或中途阻塞）后输出汇总表，一步一行：

| 步骤 | 命令 | 结果 | 需用户关注 |
|------|------|------|-----------|
| 1 | design | 成功 | — |
| 2 | apply | 成功 | — |
| 3 | merge | 已阻塞 | 项目 A 合并冲突已挂起，处理后执行 `rpx:flow merge[test push]` |

「需用户关注」列写明后续要处理的事项与对应命令；没有需要处理的事项时写 `—`。

## 规则

1. **只按给定顺序执行**，不自行增加、删除或重复步骤——用户没写 `review` 就不补 `review`。
2. **不绕过子 skill 的安全规则**：阶段确认可以自动放行，但子 skill 的阻塞条件、禁止项（如禁止 force push）原样生效。
3. **保持精简**：本 skill 不展开各步骤的业务细节，步骤内的具体工作以被调用 skill 的指令为准；上下文不足时以「进度行 + 汇总表」为准，不重复叙述各步骤的过程。
