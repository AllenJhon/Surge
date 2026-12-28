/**
 * 内存流量监控 · Surge 面板
 * 经本机 HTTP API 显示 Surge 内存、运行时间、上下行流量、模式与出口组选择。
 * 参数：Key=http-api 密钥（@ 前面部分）&Port=端口（默认 5208）&Groups=策略组，逗号分隔
 */
const TITLE = '内存流量监控';

function parseArgs(input) {
  const out = { Key: '', Port: '5208', Groups: '', Tail: 'surge-iphone.tail863185.ts.net' };
  String(input || '').split('&').forEach(part => {
    const at = part.indexOf('=');
    if (at < 0) return;
    const k = part.slice(0, at).trim();
    const v = part.slice(at + 1).trim();
    if (k in out && !/^\{\{\{.*\}\}\}$/.test(v)) out[k] = v;
  });
  return out;
}

function get(url, key, asText) {
  return new Promise(resolve => {
    $httpClient.get(
      { url, timeout: 5, headers: { 'X-Key': key, Accept: 'application/json' }, 'auto-cookie': false },
      (error, response, body) => {
        const status = Number(response && (response.status || response.statusCode)) || 0;
        if (error || status >= 400) return resolve({ ok: false, status });
        if (asText) return resolve({ ok: true, status, text: String(body || '') });
        try { resolve({ ok: true, status, json: JSON.parse(String(body || '')) }); }
        catch { resolve({ ok: false, status }); }
      }
    );
  });
}

function metric(text, name) {
  const m = String(text || '').match(new RegExp('^' + name + '(?:\\{[^}]*\\})?\\s+([0-9.eE+-]+)', 'm'));
  return m ? Number(m[1]) : null;
}

function fmtBytes(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '--';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return n.toFixed(i === 0 ? 0 : 2) + ' ' + units[i];
}

function fmtUptime(sec) {
  if (sec === null || !Number.isFinite(sec)) return '--';
  sec = Math.floor(sec);
  const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60);
  if (d > 0) return d + '天' + h + '小时';
  if (h > 0) return h + '小时' + m + '分钟';
  return m + '分钟';
}

function bar(ratio) {
  const total = 10;
  const filled = Math.max(0, Math.min(total, Math.round(ratio * total)));
  return '▰'.repeat(filled) + '▱'.repeat(total - filled);
}

(async () => {
  const args = parseArgs(typeof $argument !== 'undefined' ? $argument : '');
  if (!args.Key) {
    return $done({
      title: TITLE + ' · 没填密钥',
      content: '模块参数 Key 填配置 [General] 里 http-api 那行 @ 前面的部分，Port 填端口（默认 5208）',
      icon: 'gauge.with.dots.needle.67percent', 'icon-color': '#0A84FF'
    });
  }
  const base = 'http://127.0.0.1:' + (args.Port || '5208');
  const [traffic, metrics, outbound] = await Promise.all([
    get(base + '/v1/traffic', args.Key),
    get(base + '/v1/metrics', args.Key, true),
    get(base + '/v1/outbound', args.Key)
  ]);
  const anyOk = traffic.ok || metrics.ok || outbound.ok;
  if (!anyOk) {
    const auth = [traffic, metrics, outbound].some(r => r.status === 401 || r.status === 403);
    return $done({
      title: TITLE + (auth ? ' · 密钥不对' : ' · 连不上'),
      content: auth
        ? 'Key 只填 http-api 那行 @ 前面的部分'
        : '连不上本机 API（127.0.0.1:' + args.Port + '），确认 Surge 在运行且 http-api 已配置、http-api-tls=false',
      icon: 'gauge.with.dots.needle.67percent', 'icon-color': '#FF3B30'
    });
  }

  const mem = metrics.ok ? metric(metrics.text, 'surge_memory_bytes') : null;
  const uptime = metrics.ok ? metric(metrics.text, 'surge_uptime_seconds') : null;
  const active = metrics.ok ? metric(metrics.text, 'surge_active_requests') : null;

  let down = null, up = null;
  if (traffic.ok && traffic.json && traffic.json.connector) {
    down = 0; up = 0;
    Object.keys(traffic.json.connector).forEach(name => {
      down += Number(traffic.json.connector[name]?.in || 0);
      up += Number(traffic.json.connector[name]?.out || 0);
    });
  }

  const modeMap = { rule: '规则模式', proxy: '全局代理', direct: '全局直连' };
  const mode = outbound.ok && outbound.json ? (modeMap[outbound.json.mode] || outbound.json.mode || '--') : '--';

  const lines = [
    '内存：' + fmtBytes(mem) + (mem !== null ? '  ' + bar(mem / (50 * 1024 * 1024)) : ''),
    '运行：' + fmtUptime(uptime) + ' · ' + mode + (active !== null ? ' · 活跃请求 ' + active : ''),
    '流量：↓ ' + fmtBytes(down) + '  ↑ ' + fmtBytes(up)
  ];

  const groups = args.Groups.split(/[|｜,，]/).map(s => s.trim()).filter(Boolean).slice(0, 4);
  for (const g of groups) {
    const r = await get(base + '/v1/policy_groups/select?group_name=' + encodeURIComponent(g), args.Key);
    lines.push(g + ' → ' + (r.ok && r.json && r.json.policy ? r.json.policy : '查不到'));
  }

  if (args.Tail) {
    const t = await get('http://' + args.Tail + ':' + (args.Port || '5208') + '/v1/outbound', args.Key);
    lines.push('Tailscale：' + (t.ok ? '已连接（' + args.Tail + '）' : '未连接'));
  }

  $done({
    title: TITLE,
    content: lines.join('\n'),
    icon: 'gauge.with.dots.needle.67percent',
    'icon-color': '#0A84FF'
  });
})();
