---
description: "工作流编排（reqsop-flow 别名）：依次自动执行多个 reqsop 命令，命令名后 [方括号] 内为该命令的参数"
argument-hint: "<命令[参数]> <命令[参数]> ...，如 design apply review commit merge[test push]"
---

请立即调用 reqsop-flow skill，把下列命令按顺序依次执行（$ARGUMENTS 为空时只展示用法与常用组合，不执行任何命令）：

$ARGUMENTS
