/**
 * 智能任务管理系统 —— 后端服务
 * Node.js + Express 提供 API，Supabase 存数据
 *
 * 两种运行模式：
 * 1) 云端模式：配置了环境变量 SUPABASE_URL / SUPABASE_ANON_KEY → 数据存进 Supabase 表 tasks
 * 2) 本地演示模式：没配置密钥 → 数据暂存在 data/tasks.json，方便先跑通页面
 *    填好密钥后无需改一行代码，重启即切换到云端数据库
 */

const express = require('express');
const path = require('path');
const fs = require('fs');

// 本地开发时读取 .env 文件里的密钥（Vercel 上由平台环境变量提供，无需 .env）
try {
  require('dotenv').config();
} catch (e) {
  /* 未安装 dotenv 时忽略，直接读系统环境变量 */
}

const { createClient } = require('@supabase/supabase-js');

const app = express();
app.use(express.json());

// 首页：返回同目录下的 index.html
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

/* ---------------- 数据库连接 ---------------- */
// 课堂项目：下面是本项目自己 Supabase 项目的地址与 publishable(anon) 密钥，
// 作为默认值写死，保证部署到 Vercel 后即使没配环境变量也能连上云端；
// 换自己的项目时，用环境变量 SUPABASE_URL / SUPABASE_ANON_KEY 覆盖即可。
const DEFAULT_SUPABASE_URL = 'https://lmjkwzejmkfrzvddupxx.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_J4hmstjQUyvvNmQV07HUtA_11e1xQ2l';

const SUPABASE_URL = (process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL).trim();
const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_KEY || DEFAULT_SUPABASE_ANON_KEY).trim();
const TABLE = 'tasks';

const useSupabase = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
const supabase = useSupabase ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

/* ---------------- 本地兜底存储 ---------------- */
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'tasks.json');

function readLocal() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch (e) {
    return [];
  }
}

function writeLocal(tasks) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(tasks, null, 2), 'utf8');
}

/* ---------------- 工具函数 ---------------- */
const PRIORITIES = ['high', 'medium', 'low'];

function normalizePriority(p) {
  const v = String(p || '').toLowerCase();
  return PRIORITIES.includes(v) ? v : 'medium';
}

function newId() {
  return (globalThis.crypto && globalThis.crypto.randomUUID)
    ? globalThis.crypto.randomUUID()
    : 't_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ---------------- 接口：健康检查 ---------------- */
app.get('/api/health', (req, res) => {
  res.json({ ok: true, mode: useSupabase ? 'supabase' : 'local' });
});

/* ---------------- 接口：任务列表（支持按优先级 / 完成状态筛选） ---------------- */
app.get('/api/tasks', async (req, res) => {
  try {
    const priority = String(req.query.priority || 'all');
    const status = String(req.query.status || 'all');

    let tasks;
    if (useSupabase) {
      const { data, error } = await supabase
        .from(TABLE)
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      tasks = data || [];
    } else {
      tasks = readLocal().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    if (PRIORITIES.includes(priority)) tasks = tasks.filter(t => t.priority === priority);
    if (status === 'active') tasks = tasks.filter(t => !t.completed);
    if (status === 'done') tasks = tasks.filter(t => t.completed);

    res.json({ ok: true, tasks });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

/* ---------------- 接口：新增任务 ---------------- */
app.post('/api/tasks', async (req, res) => {
  try {
    const title = String(req.body.title || '').trim();
    const priority = normalizePriority(req.body.priority);
    if (!title) return res.status(400).json({ ok: false, error: '任务内容不能为空' });
    if (title.length > 200) return res.status(400).json({ ok: false, error: '任务内容不能超过 200 个字' });

    if (useSupabase) {
      const { data, error } = await supabase
        .from(TABLE)
        .insert([{ title, priority, completed: false }])
        .select()
        .single();
      if (error) throw error;
      return res.status(201).json({ ok: true, task: data });
    }

    const task = {
      id: newId(),
      title,
      priority,
      completed: false,
      created_at: new Date().toISOString()
    };
    const tasks = readLocal();
    tasks.push(task);
    writeLocal(tasks);
    res.status(201).json({ ok: true, task });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

/* ---------------- 接口：切换完成状态 ---------------- */
app.patch('/api/tasks/:id/toggle', async (req, res) => {
  try {
    const { id } = req.params;

    if (useSupabase) {
      const { data: current, error: readErr } = await supabase
        .from(TABLE).select('completed').eq('id', id).single();
      if (readErr) throw readErr;

      const { data, error } = await supabase
        .from(TABLE)
        .update({ completed: !current.completed })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return res.json({ ok: true, task: data });
    }

    const tasks = readLocal();
    const task = tasks.find(t => t.id === id);
    if (!task) return res.status(404).json({ ok: false, error: '任务不存在' });
    task.completed = !task.completed;
    writeLocal(tasks);
    res.json({ ok: true, task });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

/* ---------------- 接口：删除任务 ---------------- */
app.delete('/api/tasks/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (useSupabase) {
      const { error } = await supabase.from(TABLE).delete().eq('id', id);
      if (error) throw error;
      return res.json({ ok: true });
    }

    const tasks = readLocal();
    const left = tasks.filter(t => t.id !== id);
    writeLocal(left);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

/* ---------------- 启动 ---------------- */
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`✅ 任务管理系统已启动：http://localhost:${PORT}`);
    console.log(`📦 数据存储：${useSupabase ? 'Supabase 云端数据库' : '本地文件 data/tasks.json（未配置 Supabase 密钥）'}`);
  });
}

module.exports = app;
