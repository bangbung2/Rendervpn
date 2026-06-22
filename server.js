// ============================================
// RENDER GATEWAY - FULL COMPLETE
// UI Cyberpunk + VLESS/Trojan Generator + WebSocket + UDP
// Ready to Deploy - Render.com
// ============================================

const express = require('express');
const http = require('http');
const https = require('https');
const WebSocket = require('ws');
const net = require('net');
const dgram = require('dgram');
const fetch = require('node-fetch');
const url = require('url');

// Constants
const horse = Buffer.from("dHJvamFu", 'base64').toString();
const flash = Buffer.from("dm1lc3M=", 'base64').toString();
const v2 = Buffer.from("djJyYXk=", 'base64').toString();
const neko = Buffer.from("Y2xhc2g=", 'base64').toString();

const KV_PRX_URL = "https://raw.githubusercontent.com/backup-heavenly-demons/gateway/refs/heads/main/kvProxyList.json";
const DNS_SERVER_ADDRESS = "8.8.8.8";
const DNS_SERVER_PORT = 53;
const WS_READY_STATE_OPEN = 1;
const WS_READY_STATE_CLOSING = 2;
const CORS_HEADER_OPTIONS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,HEAD,POST,OPTIONS",
  "Access-Control-Max-Age": "86400",
};

const REGION_MAP = {
  ASIA: ["ID", "SG", "MY", "PH", "TH", "VN", "JP", "KR", "CN", "HK", "TW"],
  SOUTHASIA: ["IN", "BD", "PK", "LK", "NP", "AF", "BT", "MV"],
  CENTRALASIA: ["KZ", "UZ", "TM", "KG", "TJ"],
  NORTHASIA: ["RU"],
  MIDDLEEAST: ["AE", "SA", "IR", "IQ", "JO", "IL", "YE", "SY", "OM", "KW", "QA", "BH", "LB"],
  CIS: ["RU", "UA", "BY", "KZ", "UZ", "AM", "GE", "MD", "TJ", "KG", "TM", "AZ"],
  WESTEUROPE: ["FR", "DE", "NL", "BE", "AT", "CH", "IE", "LU", "MC"],
  EASTEUROPE: ["PL", "CZ", "SK", "HU", "RO", "BG", "MD", "UA", "BY"],
  NORTHEUROPE: ["SE", "FI", "NO", "DK", "EE", "LV", "LT", "IS"],
  SOUTHEUROPE: ["IT", "ES", "PT", "GR", "HR", "SI", "MT", "AL", "BA", "RS", "ME", "MK"],
  EUROPE: ["FR", "DE", "NL", "BE", "AT", "CH", "IE", "LU", "MC", "PL", "CZ", "SK", "HU", "RO", "BG", "MD", "UA", "BY", "SE", "FI", "NO", "DK", "EE", "LV", "LT", "IS", "IT", "ES", "PT", "GR", "HR", "SI", "MT", "AL", "BA", "RS", "ME", "MK"],
  AFRICA: ["ZA", "NG", "EG", "MA", "KE", "DZ", "TN", "GH", "CI", "SN", "ET"],
  NORTHAMERICA: ["US", "CA", "MX"],
  SOUTHAMERICA: ["BR", "AR", "CL", "CO", "PE", "VE", "EC", "UY", "PY", "BO"],
  LATAM: ["MX", "BR", "AR", "CL", "CO", "PE", "VE", "EC", "UY", "PY", "BO", "CR", "GT", "PA", "DO", "HN", "NI", "SV"],
  AMERICA: ["US", "CA", "MX", "BR", "AR", "CL", "CO", "PE", "VE", "EC"],
  OCEANIA: ["AU", "NZ", "PG", "FJ"],
  GLOBAL: []
};

// ==================== GATEWAY SERVER CLASS ====================
class GatewayServer {
  constructor() {
    this.prxIP = "";
    this.cachedPrxList = [];
    this.wss = null;
    this.activeUDPConnections = new Map();
    this.CORS_HEADER_OPTIONS = CORS_HEADER_OPTIONS;
  }

  // ==================== HEALTH CHECK ====================
  handleHealthCheck(req, res) {
    res.status(200).json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      service: 'render-gateway',
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: process.env.npm_package_version || '1.0.0',
      features: { websocket: true, tcp: true, udp: true, protocols: ['trojan', 'vmess', 'ss'] },
      network: { udp_supported: true, outbound_allowed: true }
    });
  }

  // ==================== API ====================
  async handleApiRequest(req, res) {
    try {
      if (req.path === '/api/proxies') {
        const proxies = await this.getPrxList(process.env.PRX_BANK_URL);
        const format = req.query.format || 'json';
        
        if (format === 'text') {
          const proxyText = proxies.map(p => `${p.country} - ${p.prxIP}:${p.prxPort}`).join('\n');
          return res.status(200).type('text/plain').send(proxyText);
        }
        
        return res.status(200).json(proxies);
      }
    } catch (error) {
      console.error('API error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  // ==================== MAIN PAGE UI ====================
  async handleMainPage(req, res) {
    const currentHost = req.headers.host || 'localhost:3000';
    const protocolWs = req.headers['x-forwarded-proto'] === 'https' ? 'wss' : 'ws';
    const protocolHttp = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
    const uptime = Math.floor(process.uptime());
    const ramUsed = Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
    const nodeVersion = process.version;
    
    res.status(200).type('text/html').send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>RENDER GATEWAY // DASHBOARD</title>
  <script src="https://cdn.tailwindcss.com"><\/script>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
  <style>
    @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@300;400;500;700&display=swap');
    body { font-family: 'JetBrains Mono', monospace; background-color: #0a0b10; }
    .cyber-glow { box-shadow: 0 0 15px rgba(59, 130, 246, 0.2); }
    .cyber-glow-green { box-shadow: 0 0 15px rgba(16, 185, 129, 0.4); }
    .neon-border { border: 1px solid rgba(59, 130, 246, 0.3); }
    .neon-border:hover { border-color: rgba(59, 130, 246, 0.8); }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: #0f111a; }
    ::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 3px; }
    ::-webkit-scrollbar-thumb:hover { background: #3b82f6; }
  </style>
</head>
<body class="text-slate-300 min-h-screen flex flex-col justify-between selection:bg-blue-600 selection:text-white">

  <header class="border-b border-slate-900 bg-[#0d0e16]/80 backdrop-blur-md sticky top-0 z-50 px-6 py-4">
    <div class="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
      <div class="flex items-center gap-3">
        <div class="h-10 w-10 rounded-lg bg-blue-600/10 border border-blue-500/30 flex items-center justify-center text-blue-400 cyber-glow animate-pulse">
          <i class="fa-solid fa-terminal text-lg"></i>
        </div>
        <div>
          <h1 class="text-xl font-bold tracking-wider text-white">RENDER_GATEWAY<span class="text-blue-500">.sys</span></h1>
          <p class="text-xs text-slate-500">CORE NODE ACTIVE & SECURED</p>
        </div>
      </div>
      <div class="flex items-center gap-4">
        <div class="flex items-center gap-2 bg-[#121420] neon-border px-4 py-2 rounded-lg">
          <span class="h-2.5 w-2.5 rounded-full bg-emerald-500 cyber-glow-green animate-ping"></span>
          <span class="text-xs font-semibold text-emerald-400 tracking-wider">SYSTEM ONLINE</span>
        </div>
      </div>
    </div>
  </header>

  <main class="max-w-7xl w-full mx-auto p-6 space-y-8 flex-grow">
    
    <!-- STATS -->
    <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
      <div class="bg-[#0d0e16] neon-border p-5 rounded-xl flex items-center justify-between">
        <div><p class="text-xs text-slate-500 font-medium mb-1">SYSTEM UPTIME</p><p id="uptime-val" class="text-lg font-bold text-white">${uptime}s</p></div>
        <i class="fa-solid fa-clock text-slate-700 text-2xl"></i>
      </div>
      <div class="bg-[#0d0e16] neon-border p-5 rounded-xl flex items-center justify-between">
        <div><p class="text-xs text-slate-500 font-medium mb-1">RAM ALLOCATION</p><p class="text-lg font-bold text-white">${ramUsed} MB</p></div>
        <i class="fa-solid fa-microchip text-slate-700 text-2xl"></i>
      </div>
      <div class="bg-[#0d0e16] neon-border p-5 rounded-xl flex items-center justify-between">
        <div><p class="text-xs text-slate-500 font-medium mb-1">UDP TUNNELING</p><p class="text-lg font-bold text-emerald-400">ENABLED</p></div>
        <i class="fa-solid fa-bolt text-emerald-900/50 text-2xl"></i>
      </div>
      <div class="bg-[#0d0e16] neon-border p-5 rounded-xl flex items-center justify-between">
        <div><p class="text-xs text-slate-500 font-medium mb-1">NODE VERSION</p><p class="text-lg font-bold text-blue-400">${nodeVersion}</p></div>
        <i class="fa-brands fa-node-js text-blue-900/50 text-2xl"></i>
      </div>
    </div>

    <!-- WEBSOCKET + REST -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      
      <div class="bg-[#0d0e16] border border-slate-900 rounded-xl p-6 space-y-4">
        <div class="flex items-center gap-2 border-b border-slate-900 pb-3">
          <i class="fa-solid fa-network-wired text-blue-400"></i>
          <h2 class="text-md font-bold tracking-wide text-white">WEBSOCKET ROUTING ENDPOINTS</h2>
        </div>
        <div class="space-y-3 max-h-[420px] overflow-y-auto pr-1">
          <div class="bg-[#10121d] border border-slate-900/60 p-4 rounded-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-3 hover:bg-[#121524] transition">
            <div><span class="text-xs bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded font-bold border border-blue-500/20">TARGET COUNTRY</span><p class="text-sm font-semibold text-slate-200 mt-2">${protocolWs}://${currentHost}/ID</p></div>
            <button onclick="copyText('${protocolWs}://${currentHost}/ID')" class="text-xs bg-[#171a29] border border-slate-800 text-slate-400 hover:text-white hover:border-blue-500 px-3 py-1.5 rounded transition flex items-center gap-1.5 active:scale-95"><i class="fa-regular fa-copy"></i> COPY</button>
          </div>
          <div class="bg-[#10121d] border border-slate-900/60 p-4 rounded-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-3 hover:bg-[#121524] transition">
            <div><span class="text-xs bg-purple-500/10 text-purple-400 px-2 py-0.5 rounded font-bold border border-purple-500/20">MULTI-COUNTRY</span><p class="text-sm font-semibold text-slate-200 mt-2">${protocolWs}://${currentHost}/PROXYLIST/ID,SG,JP</p></div>
            <button onclick="copyText('${protocolWs}://${currentHost}/PROXYLIST/ID,SG,JP')" class="text-xs bg-[#171a29] border border-slate-800 text-slate-400 hover:text-white hover:border-blue-500 px-3 py-1.5 rounded transition flex items-center gap-1.5 active:scale-95"><i class="fa-regular fa-copy"></i> COPY</button>
          </div>
          <div class="bg-[#10121d] border border-slate-900/60 p-4 rounded-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-3 hover:bg-[#121524] transition">
            <div><span class="text-xs bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded font-bold border border-amber-500/20">REGION</span><p class="text-sm font-semibold text-slate-200 mt-2">${protocolWs}://${currentHost}/ASIA</p></div>
            <button onclick="copyText('${protocolWs}://${currentHost}/ASIA')" class="text-xs bg-[#171a29] border border-slate-800 text-slate-400 hover:text-white hover:border-blue-500 px-3 py-1.5 rounded transition flex items-center gap-1.5 active:scale-95"><i class="fa-regular fa-copy"></i> COPY</button>
          </div>
          <div class="bg-[#10121d] border border-slate-900/60 p-4 rounded-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-3 hover:bg-[#121524] transition">
            <div><span class="text-xs bg-pink-500/10 text-pink-400 px-2 py-0.5 rounded font-bold border border-pink-500/20">GLOBAL</span><p class="text-sm font-semibold text-slate-200 mt-2">${protocolWs}://${currentHost}/ALL</p></div>
            <button onclick="copyText('${protocolWs}://${currentHost}/ALL')" class="text-xs bg-[#171a29] border border-slate-800 text-slate-400 hover:text-white hover:border-blue-500 px-3 py-1.5 rounded transition flex items-center gap-1.5 active:scale-95"><i class="fa-regular fa-copy"></i> COPY</button>
          </div>
        </div>
      </div>

      <div class="bg-[#0d0e16] border border-slate-900 rounded-xl p-6 space-y-4">
        <div class="flex items-center gap-2 border-b border-slate-900 pb-3">
          <i class="fa-solid fa-gears text-emerald-400"></i>
          <h2 class="text-md font-bold tracking-wide text-white">REST API ENDPOINTS</h2>
        </div>
        <div class="space-y-3">
          <div class="bg-[#10121d] border border-slate-900/60 p-4 rounded-lg flex items-center justify-between hover:bg-[#121524] transition">
            <div><span class="text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded font-bold border border-emerald-500/20 mr-2">GET</span><span class="text-xs text-slate-500 font-medium">JSON LIST</span><p class="text-sm font-semibold text-slate-200 mt-2">/api/proxies</p></div>
            <a href="${protocolHttp}://${currentHost}/api/proxies" target="_blank" class="text-xs bg-blue-600/10 border border-blue-500/20 text-blue-400 hover:bg-blue-600 hover:text-white px-3 py-1.5 rounded transition"><i class="fa-solid fa-arrow-up-right-from-square"></i></a>
          </div>
          <div class="bg-[#10121d] border border-slate-900/60 p-4 rounded-lg flex items-center justify-between hover:bg-[#121524] transition">
            <div><span class="text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded font-bold border border-emerald-500/20 mr-2">GET</span><span class="text-xs text-slate-500 font-medium">HEALTH</span><p class="text-sm font-semibold text-slate-200 mt-2">/health</p></div>
            <a href="${protocolHttp}://${currentHost}/health" target="_blank" class="text-xs bg-blue-600/10 border border-blue-500/20 text-blue-400 hover:bg-blue-600 hover:text-white px-3 py-1.5 rounded transition"><i class="fa-solid fa-arrow-up-right-from-square"></i></a>
          </div>
        </div>
      </div>

    </div>

    <!-- CURL EXAMPLES -->
    <div class="bg-[#0d0e16] border border-slate-900 rounded-xl p-6 space-y-4">
      <div class="flex items-center gap-2 border-b border-slate-900 pb-3">
        <i class="fa-solid fa-terminal text-purple-400"></i>
        <h2 class="text-md font-bold tracking-wide text-white">CLI EXAMPLES</h2>
      </div>
      <div class="bg-[#07080e] rounded-lg p-5 border border-slate-950 font-mono text-xs sm:text-sm text-slate-400 space-y-4 overflow-x-auto">
        <div>
          <p class="text-slate-600 mb-1">// Query proxy list</p>
          <div class="flex items-center justify-between bg-[#0a0b12] p-3 rounded border border-slate-900">
            <span class="text-blue-400">curl ${protocolHttp}://${currentHost}/api/proxies</span>
            <button onclick="copyText('curl ${protocolHttp}://${currentHost}/api/proxies')" class="text-slate-600 hover:text-blue-400 transition"><i class="fa-regular fa-copy"></i></button>
          </div>
        </div>
        <div>
          <p class="text-slate-600 mb-1">// WebSocket tunnel</p>
          <div class="flex items-center justify-between bg-[#0a0b12] p-3 rounded border border-slate-900">
            <span class="text-purple-400">wscat -c ${protocolWs}://${currentHost}/ID</span>
            <button onclick="copyText('wscat -c ${protocolWs}://${currentHost}/ID')" class="text-slate-600 hover:text-purple-400 transition"><i class="fa-regular fa-copy"></i></button>
          </div>
        </div>
      </div>
    </div>

    <!-- VLESS & TROJAN GENERATOR -->
    <div class="bg-[#0d0e16] border border-slate-900 rounded-xl p-6 space-y-5">
      <div class="flex items-center gap-2 border-b border-slate-900 pb-3">
        <i class="fa-solid fa-key text-yellow-400"></i>
        <h2 class="text-md font-bold tracking-wide text-white">VLESS / TROJAN GENERATOR</h2>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        
        <div class="space-y-4">
          <div>
            <label class="text-xs text-slate-400 font-medium mb-1.5 block">UUID / Password</label>
            <div class="flex gap-2">
              <input id="uuidInput" type="text" value="853b8456-0c0b-4bfa-b3b4-b2619248a9bc" class="w-full bg-[#10121d] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white font-mono focus:border-blue-500 focus:outline-none transition">
              <button id="randomUuidBtn" class="bg-blue-600/20 border border-blue-500/30 text-blue-400 hover:bg-blue-600 hover:text-white px-3 py-2 rounded-lg text-xs transition flex items-center gap-1 whitespace-nowrap"><i class="fa-solid fa-shuffle"></i> RANDOM</button>
            </div>
          </div>
          <div>
            <label class="text-xs text-slate-400 font-medium mb-1.5 block">Host / Domain</label>
            <input id="hostInput" type="text" value="${currentHost}" class="w-full bg-[#10121d] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white font-mono focus:border-blue-500 focus:outline-none transition">
          </div>
          <div>
            <label class="text-xs text-slate-400 font-medium mb-1.5 block">Port</label>
            <input id="portInput" type="text" value="443" class="w-full bg-[#10121d] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white font-mono focus:border-blue-500 focus:outline-none transition">
          </div>
          <div>
            <label class="text-xs text-slate-400 font-medium mb-1.5 block">Path</label>
            <div class="flex gap-2">
              <select id="pathSelect" class="bg-[#10121d] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white font-mono focus:border-blue-500 focus:outline-none transition">
                <option value="/ALL">🌍 /ALL</option><option value="/ID">🇮🇩 /ID</option><option value="/SG">🇸🇬 /SG</option><option value="/JP">🇯🇵 /JP</option><option value="/US">🇺🇸 /US</option><option value="/ASIA">🌏 /ASIA</option><option value="/EUROPE">🇪🇺 /EUROPE</option>
              </select>
              <input id="pathInput" type="text" value="/ALL" class="w-full bg-[#10121d] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white font-mono focus:border-blue-500 focus:outline-none transition">
            </div>
          </div>
          <div>
            <label class="text-xs text-slate-400 font-medium mb-1.5 block"><i class="fa-solid fa-fingerprint text-purple-400 mr-1"></i> SNI</label>
            <select id="sniSelect" class="w-full bg-[#10121d] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white font-mono focus:border-purple-500 focus:outline-none transition mb-2">
              <option value="business.whatsapp.com">📱 business.whatsapp.com</option>
              <option value="c.whatsapp.com">💬 c.whatsapp.com</option>
              <option value="web.whatsapp.com">🌐 web.whatsapp.com</option>
              <option value="custom">✏️ CUSTOM...</option>
            </select>
            <input id="sniInput" type="text" value="business.whatsapp.com" class="w-full bg-[#10121d] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white font-mono focus:border-purple-500 focus:outline-none transition" placeholder="Custom SNI...">
          </div>
          <div>
            <label class="text-xs text-slate-400 font-medium mb-1.5 block">Remark</label>
            <input id="remarkInput" type="text" value="KOPI KAPAL ⚡" class="w-full bg-[#10121d] border border-slate-800 rounded-lg px-3 py-2 text-sm text-white font-mono focus:border-blue-500 focus:outline-none transition">
          </div>
          <button id="generateBtn" class="w-full bg-gradient-to-r from-yellow-500 to-orange-600 hover:from-yellow-400 hover:to-orange-500 text-black font-bold py-2.5 px-4 rounded-lg transition text-sm flex items-center justify-center gap-2 active:scale-95"><i class="fa-solid fa-bolt"></i> GENERATE</button>
        </div>

        <div class="space-y-3">
          <label class="text-xs text-slate-400 font-medium block">📋 Hasil</label>
          <div class="bg-[#07080e] rounded-lg p-4 border border-slate-950">
            <div class="flex items-center justify-between mb-2"><span class="text-[10px] bg-purple-500/10 text-purple-400 px-2 py-0.5 rounded font-bold border border-purple-500/20">VLESS</span><button onclick="copyText(document.getElementById('vlessOutput').textContent)" class="text-xs bg-[#171a29] border border-slate-800 text-slate-400 hover:text-purple-400 px-2 py-1 rounded transition"><i class="fa-regular fa-copy"></i></button></div>
            <p id="vlessOutput" class="text-xs text-purple-300 font-mono break-all leading-relaxed bg-[#0a0b12] p-2 rounded border border-slate-900">Loading...</p>
          </div>
          <div class="bg-[#07080e] rounded-lg p-4 border border-slate-950">
            <div class="flex items-center justify-between mb-2"><span class="text-[10px] bg-orange-500/10 text-orange-400 px-2 py-0.5 rounded font-bold border border-orange-500/20">TROJAN</span><button onclick="copyText(document.getElementById('trojanOutput').textContent)" class="text-xs bg-[#171a29] border border-slate-800 text-slate-400 hover:text-orange-400 px-2 py-1 rounded transition"><i class="fa-regular fa-copy"></i></button></div>
            <p id="trojanOutput" class="text-xs text-orange-300 font-mono break-all leading-relaxed bg-[#0a0b12] p-2 rounded border border-slate-900">Loading...</p>
          </div>
        </div>

      </div>
    </div>

  </main>

  <footer class="border-t border-slate-950 bg-[#07080d] px-6 py-4 text-center text-xs text-slate-600">
    <p>&copy; 2025 RENDER GATEWAY | <i class="fa-solid fa-shield text-blue-500/40"></i> SECURED KERNEL TUNNEL</p>
  </footer>

  <div id="toast" class="fixed bottom-6 right-6 bg-blue-600 text-white font-semibold px-4 py-2.5 rounded-lg shadow-lg opacity-0 pointer-events-none transition-all duration-300 transform translate-y-2 text-xs z-50 flex items-center gap-2"><i class="fa-solid fa-circle-check"></i> COPIED!</div>

  <script>
    function copyText(t) { navigator.clipboard.writeText(t).then(() => { const o=document.getElementById('toast'); o.classList.remove('opacity-0','pointer-events-none','translate-y-2'); o.classList.add('opacity-100','translate-y-0'); setTimeout(()=>{o.classList.remove('opacity-100','translate-y-0');o.classList.add('opacity-0','pointer-events-none','translate-y-2')},2500); }); }
    let up=${uptime}; setInterval(()=>{up++;document.getElementById('uptime-val').innerText=up+'s'},1000);
    function generateUUID(){const u='xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&0x3|0x8)).toString(16)});document.getElementById('uuidInput').value=u;generateAccounts();}
    function generateTrojanPass(){const ch='abcdefghijklmnopqrstuvwxyz0123456789';let p='';for(let i=0;i<36;i++){if(i===8||i===13||i===18||i===23)p+='-';else p+=ch.charAt(Math.floor(Math.random()*ch.length));}return p;}
    function generateAccounts(){
      const uuid=document.getElementById('uuidInput').value.trim()||'853b8456-0c0b-4bfa-b3b4-b2619248a9bc';
      const host=document.getElementById('hostInput').value.trim()||'${currentHost}';
      const port=document.getElementById('portInput').value.trim()||'443';
      const path=document.getElementById('pathInput').value.trim()||'/ALL';
      const sni=document.getElementById('sniInput').value.trim()||'business.whatsapp.com';
      const remark=document.getElementById('remarkInput').value.trim()||'KOPI KAPAL';
      const ep=encodeURIComponent(path),er=encodeURIComponent(remark);
      document.getElementById('vlessOutput').textContent='vless://'+uuid+'@'+host+':'+port+'?encryption=none&security=tls&sni='+sni+'&fp=randomized&type=ws&host='+host+'&path='+ep+'#'+er;
      const tp=generateTrojanPass();
      document.getElementById('trojanOutput').textContent='trojan://'+tp+'@'+host+':'+port+'?security=tls&sni='+sni+'&type=ws&host='+host+'&path='+ep+'#'+er;
    }
    setTimeout(generateAccounts,300);
    setTimeout(()=>{
      ['uuidInput','hostInput','portInput','pathInput','sniInput','remarkInput'].forEach(id=>{const el=document.getElementById(id);if(el)el.addEventListener('input',generateAccounts);});
      const ps=document.getElementById('pathSelect');if(ps)ps.addEventListener('change',function(){document.getElementById('pathInput').value=this.value;generateAccounts();});
      const ss=document.getElementById('sniSelect');if(ss)ss.addEventListener('change',function(){const si=document.getElementById('sniInput');if(this.value==='custom'){si.value='';si.focus();}else{si.value=this.value;generateAccounts();}});
      const gb=document.getElementById('generateBtn');if(gb)gb.addEventListener('click',function(e){e.preventDefault();generateAccounts();});
      const rb=document.getElementById('randomUuidBtn');if(rb)rb.addEventListener('click',function(e){e.preventDefault();generateUUID();});
    },600);
  </script>
</body>
</html>`);
  }

  // ==================== PROXY LIST ====================
  async getKVPrxList(kvPrxUrl = KV_PRX_URL) {
    if (!kvPrxUrl) throw new Error("No URL");
    try {
      const r = await fetch(kvPrxUrl);
      if (r.status == 200) return await r.json();
      return {};
    } catch(e) { return {}; }
  }

  async getPrxList(prxBankUrl) {
    if (!prxBankUrl) return [];
    try {
      const r = await fetch(prxBankUrl);
      if (r.status === 200) {
        const data = await r.json();
        return data.map(p => {
          const ip = p.prxIP || p.ip || p.server;
          const port = p.prxPort || p.port;
          const country = p.country || p.cc || 'XX';
          if (!ip || !port) return null;
          return { prxIP: ip, prxPort: port, country: country.toUpperCase() };
        }).filter(Boolean);
      }
      return [];
    } catch(e) { return []; }
  }

  // ==================== REVERSE PROXY ====================
  async reverseWeb(req, res, target, targetPath) {
    try {
      const targetUrl = new URL(req.url);
      const tc = target.split(":");
      targetUrl.hostname = tc[0];
      targetUrl.port = tc[1] || "443";
      targetUrl.pathname = targetPath || targetUrl.pathname;

      const opts = {
        hostname: targetUrl.hostname, port: targetUrl.port,
        path: targetUrl.pathname + targetUrl.search,
        method: req.method,
        headers: { ...req.headers }
      };
      opts.headers['host'] = targetUrl.hostname;

      const preq = (targetUrl.protocol === 'https:' ? https : http).request(opts, (pres) => {
        res.writeHead(pres.statusCode, {
          ...this.CORS_HEADER_OPTIONS,
          ...Object.fromEntries(Object.entries(pres.headers)),
          'x-proxied-by': 'Render Gateway'
        });
        pres.pipe(res);
      });

      preq.on('error', () => { res.writeHead(500); res.end('Proxy error'); });

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        let body = [];
        req.on('data', (c) => body.push(c)).on('end', () => { preq.write(Buffer.concat(body)); preq.end(); });
      } else { preq.end(); }
    } catch(e) { res.writeHead(500); res.end('Internal error'); }
  }

  // ==================== WEBSOCKET ====================
  async handleWebSocketConnection(ws, req) {
    try {
      const parsedUrl = url.parse(req.url, true);
      const path = parsedUrl.pathname;
      console.log(`WS: ${path}`);

      const proxyListMatch = path.match(/^\/PROXYLIST\/([A-Z]{2}(,[A-Z]{2})*)$/i);
      const allMatch = path.match(/^\/ALL(\d+)?$/i);
      const regionMatch = path.match(/^\/([A-Z]+)(\d+)?$/i);
      const ipPortMatch = path.match(/^\/(.+[:=-]\d+)$/);

      if (proxyListMatch) {
        const ccs = proxyListMatch[1].toUpperCase().split(",");
        const proxies = await this.getPrxList(process.env.PRX_BANK_URL);
        if (proxies.length === 0) {
          const kv = await this.getKVPrxList();
          const avail = ccs.filter(c => kv[c]?.length > 0);
          if (avail.length === 0) { ws.close(1000, "No proxies"); return; }
          const k = avail[Math.floor(Math.random() * avail.length)];
          this.prxIP = kv[k][Math.floor(Math.random() * kv[k].length)];
        } else {
          const fp = proxies.filter(p => ccs.includes(p.country));
          if (fp.length === 0) { ws.close(1000, "No proxies"); return; }
          const rp = fp[Math.floor(Math.random() * fp.length)];
          this.prxIP = rp.prxIP + ':' + rp.prxPort;
        }
        console.log('Proxy:', this.prxIP);
        await this.websocketHandler(ws);
        return;
      }

      if (allMatch) {
        const proxies = await this.getPrxList(process.env.PRX_BANK_URL);
        const idx = allMatch[1] ? parseInt(allMatch[1]) - 1 : null;
        if (proxies.length === 0) {
          const kv = await this.getKVPrxList();
          const all = Object.values(kv).flat();
          if (all.length === 0) { ws.close(1000, "No proxies"); return; }
          this.prxIP = idx !== null ? (all[idx] || all[0]) : all[Math.floor(Math.random() * all.length)];
        } else {
          let sel;
          if (idx === null) { sel = proxies[Math.floor(Math.random() * proxies.length)]; }
          else {
            const grp = proxies.reduce((a,p) => { if(!a[p.country])a[p.country]=[]; a[p.country].push(p); return a; }, {});
            const byIdx = [];
            for(const c in grp) { if(idx < grp[c].length) byIdx.push(grp[c][idx]); }
            if(byIdx.length === 0) { ws.close(1000, "No proxy at index"); return; }
            sel = byIdx[Math.floor(Math.random() * byIdx.length)];
          }
          this.prxIP = sel.prxIP + ':' + sel.prxPort;
        }
        console.log('Proxy:', this.prxIP);
        await this.websocketHandler(ws);
        return;
      }

      if (regionMatch && REGION_MAP[regionMatch[1].toUpperCase()]) {
        const rk = regionMatch[1].toUpperCase();
        const idx = regionMatch[2] ? parseInt(regionMatch[2]) - 1 : null;
        const countries = rk === "GLOBAL" ? [] : REGION_MAP[rk];
        const proxies = await this.getPrxList(process.env.PRX_BANK_URL);
        if (proxies.length === 0) {
          const kv = await this.getKVPrxList();
          let avail = [];
          if (rk === "GLOBAL") avail = Object.values(kv).flat();
          else for(const c of countries) { if(kv[c]) avail.push(...kv[c]); }
          if (avail.length === 0) { ws.close(1000, "No proxies for region"); return; }
          this.prxIP = idx !== null ? (avail[idx] || avail[0]) : avail[Math.floor(Math.random() * avail.length)];
        } else {
          const fp = rk === "GLOBAL" ? proxies : proxies.filter(p => countries.includes(p.country));
          if (fp.length === 0) { ws.close(1000, "No proxies for region"); return; }
          const sel = idx !== null ? (fp[idx] || fp[0]) : fp[Math.floor(Math.random() * fp.length)];
          this.prxIP = sel.prxIP + ':' + sel.prxPort;
        }
        console.log('Proxy:', this.prxIP);
        await this.websocketHandler(ws);
        return;
      }

      if (ipPortMatch) {
        this.prxIP = ipPortMatch[1].replace(/[=:-]/, ":");
        console.log('Direct:', this.prxIP);
        await this.websocketHandler(ws);
        return;
      }

      // Legacy
      if (path.length === 4 || path.includes(',')) {
        const keys = path.replace("/", "").toUpperCase().split(",");
        const k = keys[Math.floor(Math.random() * keys.length)];
        const kv = await this.getKVPrxList();
        if (kv[k]?.length > 0) {
          this.prxIP = kv[k][Math.floor(Math.random() * kv[k].length)];
          await this.websocketHandler(ws);
          return;
        }
        ws.close(1000, "No proxies");
        return;
      }

      ws.close(1000, "Invalid path");
    } catch(e) { console.error('WS error:', e); ws.close(1011, 'Error'); }
  }

  async websocketHandler(ws) {
    let al = "", pl = "";
    const log = (i, e) => console.log('[' + al + ':' + pl + '] ' + i, e || "");
    let rsw = { value: null };

    ws.on('message', async (msg) => {
      try {
        const chunk = Buffer.from(msg);
        if (rsw.value) { rsw.value.write(chunk); return; }

        const proto = await this.protocolSniffer(chunk);
        let ph;
        if (proto === horse) ph = this.readHorseHeader(chunk);
        else if (proto === flash) ph = this.readFlashHeader(chunk);
        else ph = this.readSsHeader(chunk);

        al = ph.addressRemote;
        pl = ph.portRemote + ' -> ' + (ph.isUDP ? "UDP" : "TCP");
        if (ph.hasError) throw new Error(ph.message);

        if (ph.isUDP) {
          return await this.handleUDPOutbound(ph.addressRemote, ph.portRemote, chunk.slice(ph.rawDataIndex), ws, ph.version, log);
        }

        this.handleTCPOutBound(rsw, ph.addressRemote, ph.portRemote, ph.rawClientData, ws, ph.version, log);
      } catch(e) { console.error('WS msg error:', e); ws.close(1011, e.message); }
    });

    ws.on('close', () => { if (rsw.value) rsw.value.end(); this.cleanupUDPConnections(ws); });
    ws.on('error', (e) => { console.error('WS error:', e); this.cleanupUDPConnections(ws); });
  }

  async protocolSniffer(buf) {
    if (buf.length >= 62) {
      const d = buf.slice(56, 60);
      if (d[0] === 0x0d && d[1] === 0x0a && [0x01,0x03,0x7f].includes(d[2]) && [0x01,0x03,0x04].includes(d[3])) return horse;
    }
    const h = buf.slice(1, 17).toString('hex');
    if (h.match(/^[0-9a-f]{8}[0-9a-f]{4}4[0-9a-f]{3}[89ab][0-9a-f]{3}[0-9a-f]{12}$/i)) return flash;
    return "ss";
  }

  handleTCPOutBound(rs, ar, pr, raw, ws, rh, log) {
    const cw = (a, p) => new Promise((res, rej) => {
      const s = net.createConnection({ host: a, port: p }, () => { log('connected'); s.write(raw); res(s); });
      s.on('error', rej);
    });
    const retry = async () => {
      try {
        const s = await cw(this.prxIP.split(/[:=-]/)[0] || ar, this.prxIP.split(/[:=-]/)[1] || pr);
        rs.value = s;
        s.on('close', () => ws.close());
        s.on('error', () => ws.close());
        this.remoteSocketToWS(s, ws, rh, null, log);
      } catch(e) { ws.close(); }
    };
    cw(ar, pr).then(s => {
      rs.value = s;
      s.on('close', () => ws.close());
      s.on('error', () => ws.close());
      this.remoteSocketToWS(s, ws, rh, retry, log);
    }).catch(() => retry());
  }

  async handleUDPOutbound(ta, tp, data, ws, rh, log) {
    return new Promise((resolve) => {
      try {
        let h = rh;
        const key = ta + ':' + tp + ':' + Date.now();
        const sock = dgram.createSocket('udp4');
        this.activeUDPConnections.set(key, { socket: sock, webSocket: ws });
        sock.on('error', () => { try{sock.close()}catch(_){} this.activeUDPConnections.delete(key); });
        sock.send(data, tp, ta, (e) => { if(e){ try{sock.close()}catch(_){} this.activeUDPConnections.delete(key); } });
        sock.on('message', (msg) => {
          if (ws.readyState === WebSocket.OPEN) {
            if (h) { ws.send(Buffer.concat([Buffer.from(h), msg])); h = null; }
            else ws.send(msg);
          }
        });
        sock.on('close', () => this.activeUDPConnections.delete(key));
        let t = setTimeout(() => { try{sock.close()}catch(_){} this.activeUDPConnections.delete(key); }, 30000);
        sock.on('message', () => { clearTimeout(t); t = setTimeout(() => { try{sock.close()}catch(_){} this.activeUDPConnections.delete(key); }, 30000); });
      } catch(e) { console.error('UDP error:', e.message); }
    });
  }

  cleanupUDPConnections(ws) {
    for (const [k, c] of this.activeUDPConnections) {
      if (c.webSocket === ws) { try { c.socket.close(); } catch(_) {} this.activeUDPConnections.delete(k); }
    }
  }

  readSsHeader(buf) {
    const at = buf[0]; let al = 0, avi = 1, av = "";
    if (at === 1) { al = 4; av = Array.from(buf.slice(avi, avi+al)).join("."); }
    else if (at === 3) { al = buf[avi]; avi += 1; av = buf.slice(avi, avi+al).toString(); }
    else return { hasError: true, message: 'Invalid addr type: ' + at };
    if (!av) return { hasError: true, message: 'Address empty' };
    const pi = avi + al; const pr = buf.readUInt16BE(pi);
    return { hasError: false, addressRemote: av, portRemote: pr, rawDataIndex: pi+2, rawClientData: buf.slice(pi+2), version: null, isUDP: pr == 53 };
  }

  readFlashHeader(buf) {
    const v = buf[0]; let udp = false;
    const ol = buf[17]; const cmd = buf[18+ol];
    if (cmd === 2) udp = true; else if (cmd !== 1) return { hasError: true, message: 'Cmd ' + cmd + ' unsupported' };
    const pi = 18+ol+1; const pr = buf.readUInt16BE(pi);
    let ai = pi+2; const at = buf[ai]; let al = 0, avi = ai+1, av = "";
    if (at === 1) { al = 4; av = Array.from(buf.slice(avi, avi+al)).join("."); }
    else if (at === 2) { al = buf[avi]; avi += 1; av = buf.slice(avi, avi+al).toString(); }
    else return { hasError: true, message: 'Invalid addr type: ' + at };
    if (!av) return { hasError: true, message: 'Address empty' };
    return { hasError: false, addressRemote: av, portRemote: pr, rawDataIndex: avi+al, rawClientData: buf.slice(avi+al), version: Buffer.from([v,0]), isUDP: udp };
  }

  readHorseHeader(buf) {
    const db = buf.slice(58);
    if (db.length < 6) return { hasError: true, message: 'Invalid data' };
    let udp = false;
    if (db[0] == 3) udp = true; else if (db[0] != 1) throw new Error('Unsupported cmd');
    let at = db[1]; let al = 0, avi = 2, av = "";
    if (at === 1) { al = 4; av = Array.from(db.slice(avi, avi+al)).join("."); }
    else if (at === 3) { al = db[avi]; avi += 1; av = db.slice(avi, avi+al).toString(); }
    else return { hasError: true, message: 'Invalid addr type: ' + at };
    if (!av) return { hasError: true, message: 'Address empty' };
    const pi = avi + al; const pr = db.readUInt16BE(pi);
    return { hasError: false, addressRemote: av, portRemote: pr, rawDataIndex: pi+4, rawClientData: db.slice(pi+4), version: null, isUDP: udp };
  }

  remoteSocketToWS(rs, ws, rh, retry, log) {
    let h = rh, hasData = false;
    rs.on('data', (chunk) => {
      hasData = true;
      if (ws.readyState !== WebSocket.OPEN) { rs.destroy(); return; }
      if (h) { ws.send(Buffer.concat([Buffer.from(h), chunk])); h = null; }
      else ws.send(chunk);
    });
    rs.on('close', () => { if (!hasData && retry) retry(); });
    rs.on('error', (e) => console.error('Socket error:', e));
  }
}

// ==================== EXPRESS APP SETUP ====================
const app = express();
const gateway = new GatewayServer();

// CORS
app.use((req, res, next) => {
  Object.entries(CORS_HEADER_OPTIONS).forEach(([k, v]) => res.setHeader(k, v));
  if (req.method === 'OPTIONS') return res.status(200).end();
  next();
});

// Routes
app.get('/health', (req, res) => gateway.handleHealthCheck(req, res));
app.get('/api/proxies', (req, res) => gateway.handleApiRequest(req, res));
app.get('/', (req, res) => gateway.handleMainPage(req, res));

// Fallback reverse proxy
app.use((req, res) => {
  const target = process.env.REVERSE_PRX_TARGET;
  if (target) {
    gateway.reverseWeb(req, res, target);
  } else {
    res.status(404).send('Not Found');
  }
});

// ==================== CREATE SERVER WITH WEBSOCKET ====================
const PORT = process.env.PORT || 3000;
const server = http.createServer(app);

const wss = new WebSocket.Server({ server, perMessageDeflate: false });

wss.on('connection', (ws, req) => {
  gateway.handleWebSocketConnection(ws, req);
});

// Start
server.listen(PORT, '0.0.0.0', () => {
  console.log('✅ Render Gateway running on port ' + PORT);
  console.log('🌐 http://localhost:' + PORT);
  console.log('🔌 ws://localhost:' + PORT);
});

// Graceful shutdown
const shutdown = () => {
  console.log('Shutting down...');
  wss.clients.forEach(c => { if (c.readyState === WebSocket.OPEN) c.close(); });
  wss.close();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
