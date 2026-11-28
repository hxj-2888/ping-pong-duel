/* ============================================================
 * app/main.js — 启动引导与菜单按钮（拆分自 main.js）
 * 通过共享对象 PPD（app/state.js）访问公共状态与接口。
 * ============================================================ */
(function () {
  'use strict';

  // ---------- 菜单事件 ----------
  // P1 场景化主页：模式选择与开局全部由 app/home.js 承担——
  //   右三通道（本地对战 / 联机对战 / 无尽挑战）选中模式，哨子按所选模式开局。
  // 原 btnLocal / btnEndless / btnNetEntry 独立按钮已随旧主页退役，此处不再绑定。
  // ---------- 联机框（主页「联机对战」通道门，等同新开页面） ----------
  if (PPD.ui.btnNetEntry) {
    PPD.ui.btnNetEntry.addEventListener('click', () => {
      PPD.GameAudio.ensure();
      PPD.GameAudio.ui();
      PPD.show(PPD.ui.netPanel, true);
      refreshNetModeBtn(); // 打开时同步 本地/公网 按钮、⚠ 与 IP 输入行状态
      // v2.5:打开联机框时同步线路选择（线路一 Cloudflare / 线路二 ECS）
      if (PPD.ui.serverLine) PPD.ui.serverLine.value = PPD.app.serverLine || 'auto';
    });
  }
  function closeNetPanel() {
    PPD.show(PPD.ui.netWait, false);
    PPD.show(PPD.ui.netPanel, false);
    PPD.show(PPD.ui.netOperate, true); // 恢复操作区（下次建房/加入可再操作）
    // 〔2026-10-25〕重置创建/加入标签与双哨子准备视图、加入错误提示
    if (PPD.ui.netReady) PPD.show(PPD.ui.netReady, false);
    if (PPD.ui.netJoinErr) PPD.ui.netJoinErr.hidden = true;
    if (PPD.ui.netTabCreate && PPD.ui.netTabCreate.classList) {
      PPD.ui.netTabCreate.classList.add('on');
      PPD.ui.netTabCreate.setAttribute('aria-selected', 'true');
    }
    if (PPD.ui.netTabJoin && PPD.ui.netTabJoin.classList) {
      PPD.ui.netTabJoin.classList.remove('on');
      PPD.ui.netTabJoin.setAttribute('aria-selected', 'false');
    }
    if (PPD.ui.netCreateView) PPD.ui.netCreateView.hidden = false;
    if (PPD.ui.netJoinView) PPD.ui.netJoinView.hidden = true;
    PPD.show(PPD.ui.menu, true); // 联机框等同新开页面：关闭后恢复主菜单
    // 审计 #4/#5:退出联机 → 递增会话 token(本连接在途消息回调全部作废)+ 清理会话定时器。
    // 不递增 token 的话,陈旧 joinTimer 会在 12s/6s 后触发 net.connect() 复活已关闭连接
    // (后台建幽灵房间),看门狗/心跳定时器也空转不清理。
    PPD.app.netSessionToken = (PPD.app.netSessionToken || 0) + 1;
    if (PPD.app.net) PPD.app.net.close(); // 未入对局就离开联机框：断开连接
    PPD.app.roomCode = '';
    PPD.app.reconnecting = false;
    PPD.app.reconnectAttempt = 0;
    PPD.app.reconnectStartedAt = 0;
    if (PPD.app.joinTimer) { clearTimeout(PPD.app.joinTimer); PPD.app.joinTimer = null; }
    if (PPD.app.watchdogTimer) { clearInterval(PPD.app.watchdogTimer); PPD.app.watchdogTimer = null; }
    if (PPD.app.heartbeatTimer) { clearInterval(PPD.app.heartbeatTimer); PPD.app.heartbeatTimer = null; }
  }
  // ---------- 模拟推演：原地展开的内嵌配置（甲/乙 难度 + 配色），不跳页、不弹全屏 Modal ----------
  // 折叠态只显示标题 + 说明；展开态在原位显示甲/乙 的难度分段与配色行，开局按钮在配置区末尾。
  // 高度过渡由 CSS .sim-panel（grid-template-rows 0fr→1fr）完成，无需测量高度。
  function setSimOpen(open) {
    const panel = PPD.ui.simPanel;
    const btn = PPD.ui.btnAIVsAI;
    if (!panel || !panel.classList) return;
    panel.classList.toggle('open', !!open);
    if (btn && btn.setAttribute) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  PPD.setSimOpen = setSimOpen;
  if (PPD.ui.btnAIVsAI) {
    PPD.ui.btnAIVsAI.addEventListener('click', () => {
      PPD.GameAudio.ensure();
      PPD.GameAudio.ui();
      // P3：优先弹「观看视角」选择（看台边线机位 / 球员视角跟随甲/乙），选完经转场开局；
      // 桩环境无弹层元素时回退为直接开局（甲乙=主页当前难度）。
      if (PPD.openAIWatchPicker && PPD.openAIWatchPicker()) return;
      if (!(PPD.ui.simPanel && PPD.ui.simPanel.classList)) {
        if (PPD.ui.aiLevelA && PPD.ui.aiLevel) PPD.ui.aiLevelA.value = PPD.ui.aiLevel.value;
        if (PPD.ui.aiLevelB && PPD.ui.aiLevel) PPD.ui.aiLevelB.value = PPD.ui.aiLevel.value;
        PPD.startAIVsAI();
        return;
      }
      setSimOpen(!(PPD.ui.simPanel && PPD.ui.simPanel.classList &&
        PPD.ui.simPanel.classList.contains('open')));
    });
  }
  if (PPD.ui.btnAIVsAIStart) {
    PPD.ui.btnAIVsAIStart.addEventListener('click', () => {
      PPD.GameAudio.ensure();
      PPD.GameAudio.ui();
      PPD.startAIVsAI();
    });
  }

  PPD.closeNetPanel = closeNetPanel;
  PPD.refreshNetModeBtn = refreshNetModeBtn; // home.js 通道门打开时同步 本地/公网 按钮态

  // ---------- 旧主页残留已清（2026-10-25 审查） ----------
  // P1 场景化主页替换掉的那批入口在这里彻底移除，不再留「查不到宿主元素所以静默不生效」
  // 的半死代码：快速开始卡片（btnPrimaryAction / quickSummary / setupConfigSummary /
  // refreshPrimaryAction）、首屏宫格末位标记（MENU_GRID_CELLS / syncMenuGridLast，
  // 对应 CSS .menu-card > .btn-group > .btn[data-grid-last] 一并删除）、
  // 无尽人机关卡页（endlessPanel / endlessList / btnEndlessBack，关卡改在对方球员弹层里选）。
  // 开局入口现在是：右三通道选模式 + 哨子（app/home.js）。

  // ---------- E3 统一控件 ----------
  // ② 滑条：把当前值写进 --val，驱动轨道“左侧主色填充 / 右侧 20% 白”
  function syncRangeFill(el) {
    if (!el || el.type !== 'range') return;
    const min = Number(el.min) || 0;
    const max = Number(el.max) || 100;
    const v = Number(el.value) || 0;
    const pct = max > min ? ((v - min) / (max - min)) * 100 : 0;
    el.style.setProperty('--val', String(pct));
  }
  PPD.syncRangeFill = syncRangeFill;
  // 全站滑条：交互时同步填充与右侧数值（一次委托，覆盖设置页与暂停面板）
  // 事件委托依赖 document.addEventListener；无该能力的宿主（如测试沙箱）自动跳过。
  if (document && typeof document.addEventListener === 'function') {
    document.addEventListener('input', (ev) => {
      const el = ev.target;
      if (!el || el.type !== 'range') return;
      syncRangeFill(el);
      const row = el.closest ? el.closest('.tune-row') : null;
      const out = row ? row.querySelector('b') : null;
      if (out) {
        const isMultiplier = (out.textContent || '').indexOf('×') === 0;
        out.textContent = isMultiplier ? '×' + (Number(el.value) / 100).toFixed(2) : el.value + '%';
      }
    }, true);
  }
  function initRangeFills(root) {
    (root || document).querySelectorAll('input[type="range"]').forEach(syncRangeFill);
  }
  PPD.initRangeFills = initRangeFills;

  // ③ 分段选择器：由既有 <select> 的选项生成，双向同步；原 select 保留供既有逻辑读写。
  // data-locked="1"（难度类控件）：锁定档位（如未解锁的地狱）也渲染为置灰按钮，
  // 保证「简单/中等/困难/地狱」四档始终可见、层级不跳；解锁后由 syncHellOptions → refreshSegmented 重绘。
  function buildSegmented() {
    document.querySelectorAll('.segmented-host').forEach((host) => {
      const id = host.getAttribute('data-segmented-for');
      const sel = document.getElementById(id);
      if (!sel || host.dataset.built) return;
      host.dataset.built = '1';
      const keepLocked = host.getAttribute('data-locked') === '1';
      const seg = document.createElement('span');
      seg.className = 'segmented';
      seg.setAttribute('role', 'radiogroup');
      if (id) seg.setAttribute('aria-label', host.getAttribute('data-label') || id);
      const render = () => {
        seg.innerHTML = '';
        const btns = [];
        Array.from(sel.options).forEach((opt) => {
          const locked = !!opt.disabled;
          // 未解锁档位：不生成按钮（画质/帧率无锁）；难度类（data-locked）渲染为置灰档
          if (locked && !keepLocked) return;
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'seg-btn' + (opt.value === sel.value ? ' active' : '') + (locked ? ' locked' : '');
          // 段标签取选项文字首段（去掉括号补充与锁标记）；锁定档的 🔒 由 CSS ::after 补画，
          // 避免 emoji 占位宽把「地狱」挤成省略号
          b.textContent = String(opt.textContent || '').replace(/（[^）]*）/g, '').replace(/🔒/g, '').trim() || opt.value;
          b.setAttribute('role', 'radio');
          b.setAttribute('aria-checked', opt.value === sel.value ? 'true' : 'false');
          if (locked) {
            b.disabled = true;
            b.title = String(opt.textContent || '').replace('🔒', '').trim() || '未解锁';
          } else {
            b.addEventListener('click', () => {
              if (sel.value === opt.value) return;
              sel.value = opt.value;
              // 走既有 change 监听：难度/画质/帧率的应用逻辑完全复用，未新增系统
              sel.dispatchEvent(new Event('change', { bubbles: true }));
              render();
            });
          }
          seg.appendChild(b);
          btns.push(b);
        });
        // 键盘 ←/→ 在档位间移动并即时选中（roving focus，分段控件的标准键盘操作）
        seg.addEventListener('keydown', (ev) => {
          if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
          const i = btns.indexOf(document.activeElement);
          if (i < 0) return;
          ev.preventDefault();
          let n = i + (ev.key === 'ArrowRight' ? 1 : -1);
          // 跳过锁定档，环绕查找可选项
          for (let k = 0; k < btns.length; k++) {
            n = (n + btns.length) % btns.length;
            if (!btns[n].disabled) break;
            n += ev.key === 'ArrowRight' ? 1 : -1;
          }
          const t = btns[n];
          if (!t || t.disabled) return;
          t.focus();
          t.click();
        });
      };
      render();
      host.appendChild(seg);
      sel.addEventListener('change', render); // 外部回填 value 时同步选中态
      host._segRender = render;
    });
  }
  // 全量重绘分段控件：难度选项集合会在游戏进程中变化（解锁地狱、追加无尽-N）
  function refreshSegmented() {
    document.querySelectorAll('.segmented-host').forEach((host) => {
      if (host && typeof host._segRender === 'function') host._segRender();
    });
  }
  PPD.refreshSegmented = refreshSegmented;
  buildSegmented();
  PPD.buildSegmented = buildSegmented;

  // ---------- 无尽人机：入口解锁态 / AI 观战动态选项 ----------
  function refreshAIEntries() {
    // 无尽通道的解锁态由 app/home.js 的 refreshLocks 管（置灰 + 🔒，点击提示解锁条件）；
    // 关卡选择在「对方球员」弹层里（app/home.js renderEndlessList），此页已无独立关卡页。
    if (PPD.Home && PPD.Home.refreshLocks) PPD.Home.refreshLocks();
  }
  refreshAIEntries();

  function syncEndlessAIOptions() {
    const hell = PPD.isHellCleared();
    const unlocked = PPD.getEndlessUnlocked ? PPD.getEndlessUnlocked() : 0;
    const selects = [PPD.ui.aiLevelA, PPD.ui.aiLevelB, PPD.ui.pauseAiLevelA, PPD.ui.pauseAiLevelB];
    for (const sel of selects) {
      if (!sel || !sel.options) continue;
      for (let i = sel.options.length - 1; i >= 0; i--) {
        if (sel.options[i].getAttribute && sel.options[i].getAttribute('data-endless')) sel.remove(i);
      }
      if (!hell) continue;
      const maxN = Math.max(1, unlocked);
      for (let n = 1; n <= maxN; n++) {
        const opt = document.createElement('option');
        opt.value = 'inf-' + n;
        opt.textContent = '无尽-' + n;
        opt.setAttribute('data-endless', '1');
        sel.appendChild(opt);
      }
      if (sel.value && sel.value.indexOf('inf-') === 0) {
        const n = parseInt(sel.value.slice(4), 10) || 1;
        if (n > unlocked && n !== 1) sel.value = 'inf-1';
      }
    }
    // 选项集合变了（新增/移除无尽-N）：重绘分段控件，避免控件与 select 不一致
    refreshSegmented();
  }

  PPD.refreshAIEntries = refreshAIEntries;
  PPD.syncEndlessAIOptions = syncEndlessAIOptions;



  if (PPD.ui.btnNetBack) {
    PPD.ui.btnNetBack.addEventListener('click', () => {
      PPD.GameAudio.ensure();
      PPD.GameAudio.ui();
      closeNetPanel();
    });
  }
  PPD.ui.btnHost.addEventListener('click', () => {
    PPD.GameAudio.ensure();
    PPD.GameAudio.ui();
    PPD.app.names[0] = PPD.getPlayerName() || '房主';
    PPD.app.lanTarget = ''; // 房主始终连本机服务器（自己的 server.js），忽略对方地址输入
    // 立即反馈：DO 冷启动/网络抖动时连接可能需 1~8s，避免用户以为点了没反应
    PPD.setStatus('正在连接服务器…');
    PPD.setupNet(true);
  });
  PPD.ui.btnJoin.addEventListener('click', () => {
    PPD.GameAudio.ensure();
    PPD.GameAudio.ui();
    if (!PPD.ui.joinInput.value.trim()) {
      PPD.setStatus('请输入房间码');
      return;
    }
    PPD.app.names[0] = PPD.getPlayerName() || '挑战者';
    // 本地模式：读取"对方设备地址"（IP 或 IP:端口，可留空=自动用当前页面地址）
    PPD.app.lanTarget = (PPD.ui.lanTargetInput && PPD.ui.lanTargetInput.value.trim()) || '';
    PPD.setStatus('正在连接服务器…');
    PPD.setupNet(false);
  });
  // 昵称持久化：取名生效——输入即保存，下次打开仍是该名字
  if (PPD.ui.nameInput) {
    PPD.ui.nameInput.addEventListener('input', () => {
      try { localStorage.setItem('ppd_name', PPD.ui.nameInput.value.trim()); } catch (e) { /* ignore */ }
    });
  }
  // 联机服务器切换：所有入口（桌面应用 / 局域网页面 / 网页版）都显示"本地/公网"选项。
  // 网页版(https)的本地联机正在探索中、暂不对网页版开放（浏览器安全策略禁止 https 页面
  // 直连局域网 ws://，实测构造即被拦截）——网页版按钮显示"联机:本地 · 探索中"，点击仅提示不切换。
  function refreshLanTargetRow() {
    const row = PPD.ui.lanTargetRow;
    const inp = PPD.ui.lanTargetInput;
    if (!row || !inp) return;
    if (PPD.isWebVersion) { PPD.show(row, false); return; } // 网页版本地联机探索中：不需要填对方地址
    // 本地模式下显示"对方设备地址"输入行（需求 9：切本地模式后面板下方自动弹出，支持 IP+房间码加入）
    const show = !PPD.app.publicServer;
    PPD.show(row, show);
    // 局域网页面（http://本机IP:端口）：默认预填当前服务器地址（对方=房主这台电脑），可改
    if (show && !inp.value.trim() && location.protocol === 'http:' && /^\d{1,3}(\.\d{1,3}){3}/.test(location.hostname)) {
      inp.value = location.host;
    }
  }
  function refreshNetModeBtn() {
    if (!PPD.ui.btnNetMode) return;
    if (PPD.isWebVersion) {
      PPD.ui.btnNetMode.textContent = '联机:本地 · 探索中';
      PPD.ui.btnNetMode.title = '本地联机正在探索中，暂不对网页版开放；网页版默认公网联机';
      PPD.ui.btnNetMode.classList.add('exploring');
      PPD.show(PPD.ui.btnNetMode, true);
      PPD.show(PPD.ui.btnNetWarn, false); // 网页版固定公网：无切换，不显示 ⚠ 说明按钮
      refreshLanTargetRow();
      return;
    }
    PPD.ui.btnNetMode.classList.remove('exploring');
    PPD.ui.btnNetMode.title = '';
    PPD.show(PPD.ui.btnNetMode, true);
    PPD.ui.btnNetMode.textContent = PPD.app.publicServer ? '联机:公网' : '联机:本地';
    // 公网感叹号提示（需求 19）：公网模式显示，点击展开说明、再点收回
    PPD.show(PPD.ui.btnNetWarn, PPD.app.publicServer);
    if (!PPD.app.publicServer) PPD.show(PPD.ui.netWarnNote, false);
    refreshLanTargetRow();
  }
  PPD.ui.btnNetMode.addEventListener('click', () => {
    PPD.GameAudio.ensure();
    PPD.GameAudio.ui();
    if (PPD.isWebVersion) {
      PPD.setStatus('本地联机正在探索中，暂不对网页版开放；网页版默认公网联机。本地联机请用桌面版/安装包');
      return;
    }
    PPD.app.publicServer = !PPD.app.publicServer;
    refreshNetModeBtn();
    if (PPD.app.publicServer) {
      PPD.setStatus('联机服务器：公网（Cloudflare）');
    } else if (PPD.isLocalHost) {
      PPD.setStatus('联机服务器：本地（局域网）');
    } else {
      PPD.setStatus('联机服务器：本地（可填对方设备地址，或让对方直接打开 http://房主IP:8765）');
    }
  });
  // 公网 ⚠ 感叹号：点击展开「玩家量过大将导致服务器负载卡顿」说明，再次点击收回
  if (PPD.ui.btnNetWarn) {
    PPD.ui.btnNetWarn.addEventListener('click', () => {
      PPD.GameAudio.ui();
      PPD.show(PPD.ui.netWarnNote, PPD.ui.netWarnNote.style.display === 'none');
    });
  }
  // 网页版（https）默认公网：浏览器安全策略禁止 https 页面直连局域网 ws://（混合内容，实测构造即被拦截），
  // 网页版的"本地"仅作为输入/引导入口；本地联机请用桌面版或直接打开 http://房主IP:8765
  if (PPD.isWebVersion) {
    PPD.app.publicServer = true;
    PPD.setStatus('网页版联机：公网（本地联机正在探索中，暂不对网页版开放）');
  } else if (location.protocol === 'file:') {
    // 内置安卓版（APK 打包，file:// 页面无本机服务器）：默认公网联机（Cloudflare）
    PPD.app.publicServer = true;
    PPD.setStatus('安卓版联机：公网（Cloudflare）');
  }
  refreshNetModeBtn();
  // 页面加载即测两条线路，避免用户首次点「建房/加入」时测速还没完成而选错线路。
  if (PPD.netMeasureLines) PPD.netMeasureLines();

  // ---------- 设置面板（主页与比赛页右上角 ⚙）：判定虚线 / 背景音乐 / 游戏音效 ----------
  // 音量滑杆的百分比标签（滑杆 value 0~100 → 显示 N%）
  function syncVolSlider(el, vol) {
    if (!el) return;
    el.value = String(Math.round(vol * 100));
    const lb = el.parentElement && el.parentElement.querySelector ? el.parentElement.querySelector('b') : null;
    if (lb) lb.textContent = Math.round(vol * 100) + '%';
  }
  // 需求 10：点击设置全局视为游戏暂停（手机/电脑通用）。对局中打开设置 → paused=true
  // 冻结本地引擎推进与渲染（联机模式服务端继续推进，恢复时快照自动锚定）；关闭设置恢复。
  function openSettings() {
    PPD.GameAudio.ensure();
    PPD.GameAudio.ui();
    if (PPD.ui.setShowHitRanges) PPD.ui.setShowHitRanges.checked = PPD.app.showHitRanges;
    // v2.4：判定范围虚线需通关困难解锁——打开设置时同步勾选框禁用态
    if (PPD.syncHitRangeToggle) PPD.syncHitRangeToggle();
    // v3.6.0：特效开关勾选态回填（此前只写不读，重载后勾选框与记忆值不符）
    if (PPD.ui.setTrailFx) PPD.ui.setTrailFx.checked = !(PPD.app.fxShow && PPD.app.fxShow.trail === false);
    if (PPD.ui.setSplashFx) PPD.ui.setSplashFx.checked = !(PPD.app.fxShow && PPD.app.fxShow.splash === false);
    if (PPD.ui.setShakeFx) PPD.ui.setShakeFx.checked = !(PPD.app.fxShow && PPD.app.fxShow.shake === false);
    if (PPD.ui.setKeyHints) PPD.ui.setKeyHints.checked = PPD.app.showKeyHints !== false;
    if (PPD.ui.setMusic) PPD.ui.setMusic.checked = PPD.GameAudio.isMusicOn();
    if (PPD.ui.setSound) PPD.ui.setSound.checked = !PPD.GameAudio.isMuted();
    syncVolSlider(PPD.ui.setMusicVol, PPD.GameAudio.getMusicVol());
    syncVolSlider(PPD.ui.setSfxVol, PPD.GameAudio.getSfxVol());
    // v2.5:打开设置时同步联机线路选择（与联机对战面板共用）
    if (PPD.ui.serverLine) PPD.ui.serverLine.value = PPD.app.serverLine || 'auto';
    // 第一人称：视角分段控件回填（程序化改值不会触发分段控件重绘，这里显式刷新）
    if (PPD.ui.cameraView) {
      PPD.ui.cameraView.value = PPD.app.cameraView;
      if (PPD.refreshSegmented) PPD.refreshSegmented();
    }
    // 对局中（mode 非空）：设置面板即暂停界面，不叠加暂停面板
    if (PPD.app.mode) {
      PPD.app.settingsPause = true;
      PPD.app.paused = true;
      PPD.show(PPD.ui.pausePanel, false);
      PPD.updateGameTools();
    }
    PPD.show(PPD.ui.settingsPanel, true);
  }
  // v2.5:联机服务器线路切换（联机对战面板/设置面板内选择，localStorage 记忆；下次建房/加入生效）
  if (PPD.ui.serverLine) {
    PPD.ui.serverLine.addEventListener('change', () => {
      PPD.GameAudio.ui();
      PPD.app.serverLine = PPD.ui.serverLine.value;
      try { localStorage.setItem('ppd_server_line', PPD.app.serverLine); } catch (e) { /* ignore */ }
      const lineName = PPD.app.serverLine === 'ecs' ? '线路二 · ECS' :
        PPD.app.serverLine === 'cloudflare' ? '线路一 · Cloudflare' : '自动';
      PPD.setStatus('联机线路：' + lineName + '（下次创建/加入房间生效）');
    });
  }
  function closeSettings() {
    PPD.show(PPD.ui.settingsPanel, false);
    if (PPD.app.settingsPause) {
      PPD.app.settingsPause = false;
      PPD.app.paused = false;
      PPD.GameAudio.ensure();
      PPD.updateGameTools();
    }
  }
  PPD.openSettings = openSettings;
  PPD.closeSettings = closeSettings;
  PPD.ui.btnSettings.addEventListener('click', openSettings);
  PPD.ui.btnSettingsGame.addEventListener('click', openSettings);
  PPD.ui.btnSettingsClose.addEventListener('click', () => { PPD.GameAudio.ui(); closeSettings(); });

  // 判定范围虚线：局内随时可关（设置面板开关，立即生效 + 本地记忆）
  PPD.ui.setShowHitRanges.addEventListener('change', () => {
    PPD.app.showHitRanges = PPD.ui.setShowHitRanges.checked;
    try { localStorage.setItem('ppd_show_hit_ranges', PPD.app.showHitRanges ? '1' : '0'); } catch (e) { /* ignore */ }
  });
  // 背景音乐 / 游戏音效：写回 GameAudio（内部持久化）
  PPD.ui.setMusic.addEventListener('change', () => { PPD.GameAudio.setMusicOn(PPD.ui.setMusic.checked); });
  PPD.ui.setSound.addEventListener('change', () => { PPD.GameAudio.setMuted(!PPD.ui.setSound.checked); });
  // 音乐 / 音效音量滑杆：拖动即生效 + 更新百分比标签
  const wireVol = (el, setter) => {
    if (!el) return;
    const apply = () => {
      const v = (parseInt(el.value, 10) || 0) / 100;
      setter(v);
      syncVolSlider(el, v);
    };
    el.addEventListener('input', apply);
    el.addEventListener('change', apply);
  };
  wireVol(PPD.ui.setMusicVol, (v) => PPD.GameAudio.setMusicVol(v));
  wireVol(PPD.ui.setSfxVol, (v) => PPD.GameAudio.setSfxVol(v));

  PPD.ui.btnAgain.addEventListener('click', () => { PPD.GameAudio.ensure(); PPD.GameAudio.ui(); PPD.restartMatch(); });
  PPD.ui.btnMenu.addEventListener('click', () => { PPD.GameAudio.ensure(); PPD.GameAudio.ui(); PPD.backToMenu(); });
  PPD.ui.btnQuit.addEventListener('click', () => { PPD.GameAudio.ensure(); PPD.GameAudio.ui(); PPD.quitGame(); });

  // 画质切换（高/低）：写回记忆 + 立即生效（DPR、观众席缓存、低画质渲染开关）
  if (PPD.ui.quality) {
    PPD.ui.quality.addEventListener('change', () => {
      PPD.GameAudio.ui && PPD.GameAudio.ui();
      PPD.setQuality(PPD.ui.quality.value);
      const qn = PPD.app.quality.mode === 'low' ? '低（省电流畅）' : PPD.app.quality.mode === 'medium' ? '中（平衡）' : '高';
      PPD.setStatus('画质：' + qn);
    });
  }
  // 关闭环境观众（勾选框，默认关闭）：写回记忆 + 立即生效（清观众席缓存）
  if (PPD.ui.setNoCrowd) {
    PPD.ui.setNoCrowd.addEventListener('change', () => {
      PPD.GameAudio.ui && PPD.GameAudio.ui();
      PPD.setNoCrowd(PPD.ui.setNoCrowd.checked);
      PPD.setStatus(PPD.app.noCrowd ? '环境观众：关闭' : '环境观众：开启（高画质下生效）');
    });
  }
  // 帧率上限切换（30/45/60/无上限）：渲染门控即时生效（物理仍 120Hz）
  if (PPD.ui.frameRate) {
    PPD.ui.frameRate.addEventListener('change', () => {
      PPD.GameAudio.ui && PPD.GameAudio.ui();
      const v = PPD.ui.frameRate.value;
      PPD.setFrameRate(v === 'unlimited' ? 'unlimited' : parseInt(v, 10));
      PPD.setStatus('帧率上限：' + (PPD.app.quality.frameRate === 'unlimited' ? '无上限' : PPD.app.quality.frameRate));
    });
  }
  // 比赛视角切换（第一人称）：只切渲染机位；人机/本地分屏/联机/AI 观战/回放生效
  if (PPD.ui.cameraView) {
    PPD.ui.cameraView.addEventListener('change', () => {
      PPD.GameAudio.ui && PPD.GameAudio.ui();
      PPD.setCameraView(PPD.ui.cameraView.value);
      PPD.setStatus(PPD.app.cameraView === 'first'
        ? '比赛视角：第一人称（全部对战模式）'
        : '比赛视角：第三人称');
    });
  }

  // 主页通用说明已全部移除（v1.6 需求 16）：国际赛事标准与全部操作规则统一收纳进独立说明书页；
  // 比赛页仅在比分栏下方保留一行简易操作说明（见 modes.js 各 start* 的 hintBar 文案）

  // 手机端：显示"下载安卓版"入口（APK 内置版 file:// 页面不显示，避免自下载）
  if (PPD.ui.btnDownloadApk && PPD.isTouch && location.protocol !== 'file:') {
    PPD.show(PPD.ui.btnDownloadApk, true);
    if (PPD.ui.apkHelpLink) PPD.show(PPD.ui.apkHelpLink, true); // 百度/微信等浏览器下载被拦时，引导到下载帮助页
  }

  // 手机端不提供本地双人（分屏）——v1.6 起取消手机分屏作战（需求 11）。
  // 主页的「本地对战」通道在触屏设备上同样按此规则隐藏，入口见 app/home.js / CSS 断点。

  // ---------- 说明书（独立全屏页面，等同新开页面；主页通用说明已全部移除） ----------
  // 平台分流：打开时按设备过滤胶囊（data-platform=pc/mobile/both）
  function filterManualCapsules() {
    if (!PPD.ui.manualPanel || typeof PPD.ui.manualPanel.querySelectorAll !== 'function') return;
    const isMobile = PPD.isTouch;
    const caps = PPD.ui.manualPanel.querySelectorAll('.manual-capsule');
    for (let i = 0; i < caps.length; i++) {
      const el = caps[i];
      const p = el.getAttribute ? (el.getAttribute('data-platform') || 'both') : 'both';
      el.style.display = (p === 'both' || (p === 'mobile') === isMobile) ? '' : 'none';
    }
  }
  function openManual() {
    PPD.GameAudio.ensure();
    PPD.GameAudio.ui();
    filterManualCapsules();
    // 对局中打开说明书：视为暂停（与设置一致），关闭恢复
    if (PPD.app.mode) {
      PPD.app.manualPause = true;
      PPD.app.paused = true;
      PPD.show(PPD.ui.pausePanel, false);
      PPD.updateGameTools();
    }
    // v1.6.1：真正页面切换——从主菜单打开时隐藏主菜单（不叠加游戏界面）；滑钮按内容溢出自动显示
    PPD.app._manualFromMenu = !!(PPD.ui.menu && PPD.ui.menu.style.display !== 'none');
    if (PPD.app._manualFromMenu) PPD.show(PPD.ui.menu, false);
    PPD.show(PPD.ui.manualPanel, true);
    if (PPD.updateManualScrollbar) requestAnimationFrame(PPD.updateManualScrollbar);
  }
  function closeManual() {
    PPD.show(PPD.ui.manualPanel, false);
    if (PPD.ui.manualScrollbar) PPD.show(PPD.ui.manualScrollbar, false);
    if (PPD.app._manualFromMenu) { PPD.app._manualFromMenu = false; PPD.show(PPD.ui.menu, true); }
    if (PPD.app.manualPause) {
      PPD.app.manualPause = false;
      PPD.app.paused = false;
      PPD.GameAudio.ensure();
      PPD.updateGameTools();
    }
  }
  PPD.openManual = openManual;
  PPD.closeManual = closeManual;
  // 说明书按钮：设置在设置按钮正下方、同尺寸（电脑端 + 手机端主页统一；v1.6.2 手机端入口移入主页设置下方）
  if (PPD.ui.btnManualMenu) {
    PPD.show(PPD.ui.btnManualMenu, true);
    PPD.ui.btnManualMenu.addEventListener('click', openManual);
  }
  if (PPD.ui.btnManualBack) {
    PPD.ui.btnManualBack.addEventListener('click', () => { PPD.GameAudio.ui(); closeManual(); });
  }

  // 说明书滑钮（v1.6.2，双端通用）：内容溢出整页时自动弹出，拖动↔整页滚动双向同步
  function updateManualScrollbar() {
    const bar = PPD.ui.manualScrollbar, thumb = PPD.ui.manualScrollThumb, sc = PPD.ui.manualPanel;
    if (!bar || !thumb || !sc) return;
    const overflow = sc.scrollHeight > sc.clientHeight + 2;
    PPD.show(bar, overflow); // 内容溢出才显示滑钮（不再仅限手机端）
    if (!overflow) { thumb.style.height = '0px'; thumb.style.top = '0px'; return; }
    const max = Math.max(1, sc.scrollHeight - sc.clientHeight);
    const ratio = sc.clientHeight / Math.max(1, sc.scrollHeight);
    thumb.style.height = Math.max(24, Math.round(bar.clientHeight * ratio)) + 'px';
    thumb.style.top = (sc.scrollTop / max) * Math.max(0, bar.clientHeight - thumb.offsetHeight) + 'px';
  }
  function wireManualScrollbar() {
    const bar = PPD.ui.manualScrollbar, thumb = PPD.ui.manualScrollThumb, sc = PPD.ui.manualPanel;
    if (!bar || !thumb || !sc) return;
    const setFromY = (y) => {
      const max = Math.max(1, sc.scrollHeight - sc.clientHeight);
      sc.scrollTop = (y / bar.clientHeight) * max;
      updateManualScrollbar();
    };
    bar.addEventListener('pointerdown', (e) => {
      if (e.target === thumb) return; // 滑钮拖动单独处理
      e.preventDefault();
      setFromY(e.clientY - bar.getBoundingClientRect().top);
      const move = (ev) => setFromY(ev.clientY - bar.getBoundingClientRect().top);
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    });
    thumb.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const startY = e.clientY;
      const startTop = sc.scrollTop;
      const move = (ev) => {
        const max = Math.max(1, sc.scrollHeight - sc.clientHeight);
        sc.scrollTop = startTop + ((ev.clientY - startY) / bar.clientHeight) * max;
        updateManualScrollbar();
      };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    });
    sc.addEventListener('scroll', updateManualScrollbar);
    // 胶囊展开/收起（toggle 事件不冒泡 → 用捕获阶段）→ 实时刷新滑钮：溢出自动弹出、收起自动隐藏
    sc.addEventListener('toggle', updateManualScrollbar, true);
    window.addEventListener('resize', updateManualScrollbar);
  }
  PPD.updateManualScrollbar = updateManualScrollbar;
  wireManualScrollbar();

  // 主页滚动已改用浏览器原生滚动条（自定义右端滑动条已移除，见修改记录四十五）

  // ---------- 启动 ----------
  // 滑条填充初值（E3②）：轨道左侧主色填充需 --val，页面打开时先同步一次
  initRangeFills();
  // 各难度下拉的地狱选项：按解锁状态全量同步（人机 + AI 观战主页/暂停面板）
  PPD.syncHellOptions();
  if (PPD.syncHitRangeToggle) PPD.syncHitRangeToggle(); // v2.4：判定范围虚线解锁态同步（设置面板勾选框禁用）
  PPD.syncEndlessAIOptions();
  PPD.refreshAIEntries();
  // 背景音乐：页面打开即播（浏览器自动播放策略拦截时，首次交互立即恢复出声）
  PPD.GameAudio.autoplayMusic();
  // 解锁判定兜底：从持久化记录推导地狱解锁/通关（localStorage 被清也不会上锁）
  // 注：主页仪表块退役后，战绩不再需要「进主页就拉一次」——它只在打开
  // 战功系统 · 生涯战绩 标签时按需拉取（app/records.js openCareer），这里只做解锁推导。
  if (PPD.syncUnlocksFromRecords) PPD.syncUnlocksFromRecords();
  // 养成系统：进入主菜单时刷新积分余额（网页版自动隐藏，v1.8.0）
  if (PPD.refreshPoints) PPD.refreshPoints();
  // 设置面板版本号（与 package.json / AndroidManifest 一致，单一来源 PPD.app.version）
  if (PPD.ui.appVersion) PPD.ui.appVersion.textContent = 'v' + (PPD.app.version || '');
  // 调试：?auto=ai 自动进入人机对战（便于截图/自动化验证）
  if (/[?&]auto=ai/.test(location.search)) PPD.startAI();
  // 调试：?net=public 强制联机走公网（桌面端自动化验证用，网页版本就同域 /ws）
  if (/[?&]net=public/.test(location.search)) PPD.app.publicServer = true;
  // 调试：?auto=host 自动创建联机房间；?auto=join&code=XXXX 自动加入（便于自动化验证联机）
  if (/[?&]auto=host/.test(location.search)) {
    PPD.app.names[0] = '房主';
    PPD.setupNet(true);
  }
  if (/[?&]auto=join/.test(location.search)) {
    const cm = /[?&]code=([A-Z0-9]{4})/.exec(location.search);
    if (cm) {
      PPD.ui.joinInput.value = cm[1];
      PPD.app.names[0] = '挑战者';
      PPD.setupNet(false);
    }
  }
  // 手机横屏直接通过动态 viewport 按电脑基准（高 720px / 宽 ≥1280px）等比缩放整页，
  // 保持与电脑版 1:1 一致的 UI 比例与画布坐标；旋转回竖屏自动恢复 device-width 竖屏适配。
  const vpMeta = document.querySelector('meta[name="viewport"]');
  let appliedLandVp = false;
  function syncViewport() {
    if (!vpMeta) return;
    const isPhone = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
                    Math.min(screen.width || 9999, screen.height || 9999) <= 640;
    const isLand = window.matchMedia ? window.matchMedia('(orientation: landscape)').matches : (window.innerWidth > window.innerHeight);
    if (isPhone && isLand) {
      if (appliedLandVp) return;
      const availW = window.innerWidth || Math.max(screen.width, screen.height);
      const availH = window.innerHeight || Math.min(screen.width, screen.height);
      if (availH < 680) {
        const aspect = availW / Math.max(availH, 240);
        const targetW = Math.max(1280, Math.round(720 * aspect));
        const scale = +(availW / targetW).toFixed(4);
        vpMeta.setAttribute('content', 'width=' + targetW + ', initial-scale=' + scale + ', maximum-scale=' + scale + ', user-scalable=no, viewport-fit=cover');
        appliedLandVp = true;
      }
    } else if (appliedLandVp) {
      vpMeta.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover');
      appliedLandVp = false;
    }
  }
  syncViewport();
  window.addEventListener('resize', () => { PPD.resize(); });
  window.addEventListener('orientationchange', () => {
    if (vpMeta) vpMeta.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover');
    appliedLandVp = false;
    setTimeout(() => { syncViewport(); PPD.resize(); }, 180);
  });
  // 非强制横屏建议浮条关闭交互（本会话记住）
  const orientHint = document.getElementById('rotateMask');
  const orientClose = document.getElementById('rotateHintClose');
  try {
    if (orientHint && sessionStorage.getItem('ppd_orient_hint_off') === '1') {
      orientHint.classList.add('dismissed');
    }
  } catch (_) {}
  if (orientClose && orientHint) {
    orientClose.addEventListener('click', () => {
      orientHint.classList.add('dismissed');
      try { sessionStorage.setItem('ppd_orient_hint_off', '1'); } catch (_) {}
    });
  }
  PPD.resize();
  PPD.startLoop();
  PPD.ui.hudP1.textContent = '玩家1';
  PPD.ui.hudP2.textContent = '玩家2';

  // 调试/测试句柄（只读暴露内部状态）

  window.__PPD = {
    get app() { return PPD.app; },
    get ui() { return PPD.ui; },
    GameAudio: PPD.GameAudio,
    Home: function () { return PPD.Home || null; }, // 场景化主页状态机（home.js；P1）
    openCareer: (typeof PPD.openCareer === 'function') ? PPD.openCareer : null,
    closeDressup: (typeof PPD.closeDressup === 'function') ? PPD.closeDressup : null,
    showNetReady: (typeof PPD.showNetReady === 'function') ? PPD.showNetReady : null,
    unlockHell: PPD.unlockHell,
    isHellUnlocked: PPD.isHellUnlocked,
    syncHellOptions: PPD.syncHellOptions,
    viewModelFromEngine: PPD.viewModelFromEngine,
    viewModelFromSnap: PPD.viewModelFromSnap,
    renderLocal: PPD.renderLocal,
    servePathFromSnap: PPD.servePathFromSnap,
    serveAimFromPointer: PPD.serveAimFromPointer,
    myServeSide: PPD.myServeSide,
    updateServeAim: PPD.updateServeAim,
    setServeAim: PPD.TT.setServeAim,
    solveServeTo: PPD.TT.solveServeTo,
    saveRecord: PPD.saveRecord,
    fetchRecords: PPD.fetchRecords,
    Replay: PPD.Replay,
    // 地狱解锁（冒烟测试用）
    isHellUnlocked: PPD.isHellUnlocked,
    unlockHell: PPD.unlockHell,
    syncHellOptions: PPD.syncHellOptions,
    // 地狱通关（冒烟测试用）：人机击败地狱 → 解锁人机暂停的电脑 AI 数值调控
    isHellCleared: PPD.isHellCleared,
    markHellCleared: PPD.markHellCleared,
    getEndlessHighest: PPD.getEndlessHighest,
    getEndlessUnlocked: PPD.getEndlessUnlocked,
    advanceEndless: PPD.advanceEndless,
    resetEndless: PPD.resetEndless,
    syncEndlessAIOptions: PPD.syncEndlessAIOptions,
  };
})();
