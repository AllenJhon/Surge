/**
 * IP 双源检测 · Surge 面板
 * 双源：XBuding (ip.xbuding.com/api/ip) + IPPure (my.ippure.com/v1/info)
 * 两源都经指定策略组请求，测该组当前出口。欺诈值需 Scamalytics 免费 Key（选填），
 * 未填时如实显示未填，不估算冒充。
 * 参数：Proxy=组名（填「跟随规则」按规则走）&SCAMUSER=选填&SCAMKEY=选填
 */
const TITLE = 'IP 双源检测';
const TIMEOUT = 10;

function parseArgs(input) {
  const keys = ['Proxy', 'SCAMUSER', 'SCAMKEY'];
  const out = {};
  let rest = String(input || '');
  for (let i = keys.length - 1; i >= 1; i--) {
    const marker = '&' + keys[i] + '=';
    const at = rest.lastIndexOf(marker);
    if (at < 0) continue;
    out[keys[i]] = rest.slice(at + marker.length).trim();
    rest = rest.slice(0, at);
  }
  out.Proxy = (rest.startsWith('Proxy=') ? rest.slice(6) : rest).trim();
  for (const k of keys) if (/^\{\{\{.*\}\}\}$/.test(out[k] || '') || out[k] === '选填') out[k] = '';
  return out;
}

function get(url, policy) {
  return new Promise(resolve => {
    const options = { url, timeout: TIMEOUT, headers: { Accept: 'application/json' }, 'auto-cookie': false };
    if (policy) options.policy = policy;
    $httpClient.get(options, (error, response, body) => {
      if (error) return resolve(null);
      const status = Number(response && (response.status || response.statusCode)) || 0;
      if (status >= 400) return resolve(null);
      try { resolve(JSON.parse(String(body || ''))); } catch { resolve(null); }
    });
  });
}

function flag(code) {
  code = String(code || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return '🌐';
  return String.fromCodePoint(...[...code].map(c => 127397 + c.charCodeAt(0)));
}
function num(v) { const n = Number(v); return v !== null && v !== undefined && v !== '' && Number.isFinite(n) ? Math.round(n) : null; }
function pct(v) { const n = num(v); return n === null ? '--' : n + '%'; }

function xbType(r) {
  if (!r) return '--';
  const t = { residential: 'isp', datacenter: '机房', mobile: '移动', business: '企业', hosting: '机房' }[r.ipType] || r.ipType || '未知';
  return t + ' · ' + (r.isNative ? '原生' : '广播');
}
function ipType(d) {
  if (!d || d.isResidential === undefined) return '--';
  const t = d.isResidential ? '家庭宽带' : '机房';
  const src = d.isBroadcast === undefined ? '' : (d.isBroadcast ? ' · 广播 IP' : ' · 原生 IP');
  return t + src;
}
function xbPlace(r) {
  if (!r) return '--';
  return [flag(r.countryCode), r.countryName, r.region, r.city].filter(Boolean).join(' ');
}
function ipPlace(d) {
  if (!d) return '--';
  const parts = [flag(d.countryCode), d.country, d.region, d.city].filter(Boolean);
  return [...new Set(parts)].join(' ');
}

(async () => {
  const args = parseArgs(typeof $argument === 'string' ? $argument : '');
  const policy = (!args.Proxy || args.Proxy === '跟随规则') ? '' : args.Proxy;
  const [xbRaw, ip] = await Promise.all([
    get('https://ip.xbuding.com/api/ip', policy),
    get('https://my.ippure.com/v1/info', policy),
  ]);
  const xb = xbRaw && xbRaw.report ? xbRaw.report : null;
  if (!xb && !ip) {
    return $done({ title: TITLE, content: '双源都连不上\n检查策略「' + (policy || '跟随规则') + '」是否可用，稍后点刷新重试', icon: 'exclamationmark.triangle.fill', 'icon-color': '#FF3B30', style: 'error' });
  }
  const exitIP = (xb && xb.ip) || (ip && ip.ip) || '未知';
  const isV6 = String(exitIP).includes(':');

  let fraud = '--（未填 Scamalytics Key）';
  if (args.SCAMUSER && args.SCAMKEY && !isV6) {
    const s = await get('https://api11.scamalytics.com/v3/' + encodeURIComponent(args.SCAMUSER) + '/?key=' + encodeURIComponent(args.SCAMKEY) + '&ip=' + encodeURIComponent(exitIP), '');
    const sc = s && s.scamalytics;
    if (sc && sc.status === 'ok') fraud = pct(sc.scamalytics_score) + ' (IP / Scamalytics)';
    else fraud = '--（Scamalytics 查询失败）';
  }

  const xbScore = xb ? num(xb.riskScore) : null;
  const ipScore = ip ? num(ip.fraudScore) : null;
  const lines = [
    (isV6 ? 'IPv6　　' : 'IPv4　　') + exitIP,
    '纯净度　' + pct(xbScore) + ' pure (xb) ' + pct(ipScore) + ' (IP综合)',
    '欺诈值　' + fraud,
    '属性　　' + xbType(xb) + ' (xb) ' + ipType(ip) + ' (IP)',
    'ASN　　 ' + ((xb && xb.asn) || '--') + ' (xb) ' + (ip && ip.asn ? 'AS' + ip.asn : '--') + ' (IP)',
    '位置　　' + xbPlace(xb) + ' (xb)\n　　　　' + ipPlace(ip) + ' (IP)',
    '运营商　' + ((xb && (xb.isp || xb.org)) || '--') + ' (xb)\n　　　　' + ((ip && ip.asOrganization) || '--') + ' (IP)',
    '测试源　XBuding / IPPure' + (policy ? ' · ' + policy : ' · 跟随规则'),
  ];
  const worst = Math.max(xbScore ?? 0, ipScore ?? 0);
  $done({
    title: TITLE,
    content: lines.join('\n'),
    icon: 'shield.lefthalf.filled',
    'icon-color': worst <= 25 ? '#22C55E' : worst <= 50 ? '#EAB308' : '#DC2626',
    style: worst <= 25 ? 'good' : worst <= 50 ? 'info' : 'alert',
  });
})();
