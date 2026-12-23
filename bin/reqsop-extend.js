#!/usr/bin/env node
/**
 * reqsop-skill-extend 安装器（reqsop-skill 的扩展命令套件，零依赖，跨平台）
 *
 * 用法：
 *   reqsop-extend init                 安装 / 更新扩展 skills 与命令别名（默认命令）
 *   reqsop-extend uninstall            卸载本套件安装的 skills 与命令别名
 *
 * 可选环境变量：
 *   REQSOP_TARGET   安装目标：codebuddy / claude / workbuddy / codex / dsh（或 deepseek）/ 自定义 skills 目录绝对路径（缺省时交互选择）
 *
 * 前置：先安装主套件 reqsop-skill（reqsop init）。扩展命令依赖主套件的 skill 与公共配置 ~/.reqsop/reqsop-config.yaml，
 * 本安装器不生成配置。
 */

'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const readline = require('readline');
const PKG_ROOT = path.resolve(__dirname, '..');
const SKILLS_SRC = path.join(PKG_ROOT, 'skills');
const COMMANDS_SRC = path.join(PKG_ROOT, 'commands');

const C = { g: (s) => `\x1b[32m${s}\x1b[0m`, y: (s) => `\x1b[33m${s}\x1b[0m`, r: (s) => `\x1b[31m${s}\x1b[0m` };
const log = (s) => console.log(`[reqsop-skill-extend] ${s}`);

async function ask(question, defaultValue) {
  const label = defaultValue ? `${question}：[${defaultValue}]` : `${question}：`;
  if (!process.stdin.isTTY) {
    // 非交互场景预读一行 stdin 作为应答（空则用默认值）
    const buf = fs.readFileSync(0);
    return (buf.toString('utf8').split(/\r?\n/)[0] || '').trim() || defaultValue || '';
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await new Promise((res) => rl.question(`${label} `, (a) => res(a || '')));
  rl.close();
  return answer.trim() || defaultValue || '';
}

// ---------- 目标解析（与主套件 reqsop-skill 一致） ----------
function resolveTarget(explicit) {
  if (!explicit) return null;
  const t = explicit.toLowerCase();
  const home = os.homedir();
  const known = {
    codebuddy: '.codebuddy', claude: '.claude', workbuddy: '.workbuddy', codex: '.codex', dsh: '.dsh', deepseek: '.dsh',
  };
  if (known[t]) return path.join(home, known[t], 'skills');
  return path.resolve(explicit);
}

async function chooseTarget() {
  log('请选择安装目标产品（需与主套件 reqsop-skill 安装在同一产品下）：');
  log('  1) CodeBuddy Code (~/.codebuddy/skills)');
  log('  2) Claude Code (~/.claude/skills)');
  log('  3) WorkBuddy (~/.workbuddy/skills)');
  log('  4) Codex (~/.codex/skills)');
  log('  5) DeepSeek Harness (~/.dsh/skills)');
  log('  6) 自定义目录');
  const choice = (await ask('输入序号', '1')) || '1';
  const targets = {
    2: path.join(os.homedir(), '.claude', 'skills'),
    3: path.join(os.homedir(), '.workbuddy', 'skills'),
    4: path.join(os.homedir(), '.codex', 'skills'),
    5: path.join(os.homedir(), '.dsh', 'skills'),
  };
  if (targets[choice]) return targets[choice];
  if (choice === '6') {
    const dir = await ask('输入 skills 安装目录（绝对路径）');
    if (!dir) { log(C.r('错误：目录不能为空')); process.exit(1); }
    return path.resolve(dir);
  }
  return path.join(os.homedir(), '.codebuddy', 'skills');
}

function listDirs(dir) {
  return fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isDirectory());
}

// ---------- init ----------
async function cmdInit() {
  if (!fs.existsSync(SKILLS_SRC) || !fs.existsSync(COMMANDS_SRC)) {
    log(C.r('错误：未找到 skills/ 或 commands/，请在完整仓库/包内运行'));
    process.exit(1);
  }

  let target = resolveTarget(process.env.REQSOP_TARGET);
  if (!target) target = await chooseTarget();

  // 安装 skills（同名覆盖）
  log(`安装 skills 到 ${target}`);
  fs.mkdirSync(target, { recursive: true });
  const skillNames = listDirs(SKILLS_SRC);
  for (const name of skillNames) {
    const dest = path.join(target, name);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.cpSync(path.join(SKILLS_SRC, name), dest, { recursive: true });
    log(`  已安装：${name}`);
  }

  // 安装命令别名：逐文件覆盖，不删除目录内的其他文件（命令目录与主套件共用）
  for (const namespace of listDirs(COMMANDS_SRC)) {
    const src = path.join(COMMANDS_SRC, namespace);
    const dest = path.join(path.dirname(target), 'commands', namespace);
    log(`安装命令别名到 ${dest}`);
    fs.mkdirSync(dest, { recursive: true });
    for (const f of fs.readdirSync(src)) {
      fs.copyFileSync(path.join(src, f), path.join(dest, f));
      log(`  已安装：/${namespace}:${path.basename(f, '.md')}`);
    }
  }

  // 主套件依赖检查
  const mainInstalled = fs.readdirSync(target).some((n) => n.startsWith('reqsop-') && !skillNames.includes(n));
  if (!mainInstalled) {
    log(C.y('警告：未检测到主套件 reqsop-skill，请先执行 reqsop init 安装，否则扩展命令无法调用主套件的 skill'));
  }

  log(C.g('安装完成。'));
}

// ---------- uninstall ----------
async function cmdUninstall() {
  let target = resolveTarget(process.env.REQSOP_TARGET);
  if (!target) target = await chooseTarget();

  if (fs.existsSync(SKILLS_SRC)) {
    for (const name of listDirs(SKILLS_SRC)) {
      fs.rmSync(path.join(target, name), { recursive: true, force: true });
      log(`  已卸载：${name}`);
    }
  }
  // 只删本套件自带的命令文件；目录内主套件等其他来源的命令保留，目录清空后才移除
  if (fs.existsSync(COMMANDS_SRC)) {
    for (const namespace of listDirs(COMMANDS_SRC)) {
      const dest = path.join(path.dirname(target), 'commands', namespace);
      if (!fs.existsSync(dest)) continue;
      for (const f of fs.readdirSync(path.join(COMMANDS_SRC, namespace))) {
        fs.rmSync(path.join(dest, f), { force: true });
      }
      if (fs.readdirSync(dest).length === 0) fs.rmSync(dest, { recursive: true, force: true });
      log(`  已卸载：/${namespace} 扩展命令别名`);
    }
  }
  log('卸载完成。');
}

// ---------- 入口 ----------
async function main() {
  const cmd = (process.argv[2] || 'init').toLowerCase();
  if (cmd === 'uninstall') { await cmdUninstall(); return; }
  if (cmd === 'init' || cmd === 'update') { await cmdInit(); return; }
  if (cmd === '--help' || cmd === '-h' || cmd === 'help') {
    console.log('用法：reqsop-extend [init|uninstall]');
    console.log('  init                 安装 / 更新扩展 skills 与命令别名（默认）');
    console.log('  uninstall            卸载本套件安装的 skills 与命令别名');
    console.log('环境变量：REQSOP_TARGET=codebuddy|claude|workbuddy|codex|dsh|<skills 目录绝对路径> 跳过交互选择');
    return;
  }
  log(C.r(`未知命令：${cmd}（可用：init / uninstall / --help）`));
  process.exit(1);
}

main().catch((e) => { log(C.r(`执行失败：${e.message}`)); process.exit(1); });
