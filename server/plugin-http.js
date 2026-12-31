// The browser never supplies an arbitrary proxy target. Web links open in the
// browser. Server adapters use named internal origins or public HTTPS only.
import http from 'node:http';
import https from 'node:https';
import {BlockList} from 'node:net';
import {lookup} from 'node:dns/promises';

export const pluginError = (message, statusCode = 422) => Object.assign(new Error(message), {statusCode});

export function pluginURL(value, kind) {
  const raw = typeof value === 'string' ? value.trim() : '';
  const url = URL.parse(raw);
  if (!url || raw.length > 1024 || !['http:', 'https:'].includes(url.protocol) ||
      url.username || url.password || /[\x00-\x1f\\]/.test(raw)) throw pluginError('请填写完整的 HTTP 或 HTTPS 地址，地址中不能包含账号或密码。');
  if (url.search || (kind !== 'web' && url.hash)) throw pluginError('地址中请勿附加查询参数，接口令牌需单独填写。');
  if (kind === 'bot-list' && url.pathname !== '/') throw pluginError('BOT_list 只需填写根地址，不要附加 /api/data。');
  return kind === 'bot-list' ? url.origin : url.href;
}

const reserved = new BlockList();
for (const [network, width] of [
  ['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],
  ['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.88.99.0',24],['192.168.0.0',16],
  ['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',3],
]) reserved.addSubnet(network,width);

export function trustedOrigins(env) {
  return [env.ERP_BOTLIST_URL, ...(env.ERP_PLUGIN_ORIGINS || '').split(',')]
    .map(raw => URL.parse(raw || '')?.origin).filter(origin => origin && origin !== 'null');
}

// Pin the validated IPv4 address for the connection. Keep the original Host
// and TLS server name, avoid proxies and never follow redirects with secrets.
export async function pluginJSON(address, {trusted, token, method='GET', data, dashboard=false}) {
  const url = new URL(address);
  const label = dashboard ? '看板服务' : 'BOT_list';
  const limit = dashboard ? 64*1024 : 16*1024*1024;
  const signal = AbortSignal.timeout(8000);
  const headers = {accept:'application/json','user-agent':'Jiadice-Plugins/1.0'};
  if (token) {
    if (dashboard) headers.authorization = 'Bearer ' + token;
    else headers['X-BOTList-Token'] = token;
  }
  const payload = data ? JSON.stringify(data) : undefined;
  if (payload) {
    headers['content-type'] = 'application/json';
    headers['content-length'] = Buffer.byteLength(payload);
  }
  const options = {method, headers, signal, agent:false};
  if (!trusted.includes(url.origin)) {
    const denied = '仅支持公网 HTTPS 或服务器已授权的内部地址。内网服务请将根地址加入 ERP_PLUGIN_ORIGINS。';
    if (url.protocol !== 'https:' || url.port || url.hostname.startsWith('[')) throw pluginError(denied,403);
    const host = await Promise.race([
      lookup(url.hostname,{family:4}).catch(()=>null),
      new Promise(resolve => signal.addEventListener('abort',()=>resolve(null),{once:true})),
    ]);
    if (!host) throw pluginError('无法解析服务地址，请核对域名。',502);
    if (reserved.check(host.address)) throw pluginError(denied,403);
    options.family = 4;
    options.lookup = (_name, _options, callback) => callback(null,host.address,4);
  }
  const failure = () => pluginError(payload ? '无法确认保存结果，请刷新库存再核对。' : '无法连接'+label+'，请检查服务地址和网络。',502);
  return new Promise((resolve,reject) => {
    const transport = url.protocol === 'https:' ? https : http;
    const req = transport.request(url, options, res => {
      const status = res.statusCode;
      if (status !== 200) {
        res.destroy();
        if (status === 409) return reject(pluginError('库存已在其他设备更新，请刷新后再核对。',409));
        if (status === 401 || status === 403) return reject(pluginError(label+'拒绝访问，请检查插件令牌。',502));
        return reject(pluginError(label+'返回 HTTP '+status+'，请核对地址。',502));
      }
      const chunks = [];
      let bytes = 0;
      res.on('data', chunk => {
        bytes += chunk.length;
        if (bytes > limit) {
          reject(pluginError(label+'返回的数据过大。',502));
          res.destroy();
        } else chunks.push(chunk);
      });
      res.on('error', () => reject(failure()));
      res.on('end', () => {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
        catch { reject(pluginError(label+'没有返回有效的 JSON 数据。',502)); }
      });
    });
    req.on('error', () => reject(failure()));
    req.end(payload);
  });
}
