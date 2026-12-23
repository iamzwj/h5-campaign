(function () {
  'use strict';

  var MSG_SOURCE = 'WANWU_H5_SDK';
  var params = new URLSearchParams(window.location.search);
  var instanceId = params.get('instanceId') || 'standalone';
  var activityId = params.get('activityId') || 'S01-2026-12-bianmin';
  var channelCode = params.get('channelCode') || 'standalone';
  var communityParam = params.get('communityId') || '成都 · 万科城臻园';
  var primaryParam = params.get('primary') || '';
  var brandNameParam = params.get('brandName') || '';
  var hostOpenId = params.get('hostOpenId') || '';
  var hostNick = params.get('hostNick') || '';
  var mockIsOwnerParam = params.get('mockIsOwner');

  var activity = (window.WW_ACTIVITIES && window.WW_ACTIVITIES[activityId]) || window.WW_ACTIVITIES['S01-2026-12-bianmin'];
  var STORAGE_KEY = 'ww_merged_demo_v2';

  var IP_DATA = {
    bianmin: {
      cls: '',
      badge: '每月第 2 周周六 · 固定 IP',
      title: '幸福社区 · 便民服务日',
      desc: '免费磨刀 / 贴膜 / 洗地垫破冰，现场体验住这儿·家服透明拆洗与研选家免费入户检测',
      date: '2026年12月12日（周六）14:00–17:00',
      locSuffix: '联合门店广场',
      cta: '去三步动线',
      gotoTab: 'flow'
    },
    senior: {
      cls: 'ip-senior',
      badge: '每月 19 日 · 适老关爱专场',
      title: '银龄暖心日 · 贴心守护',
      desc: '大字适老签到、健康讲座报名、助餐助浴与适老检测预约（子女也可代操作）',
      date: '2026年12月19日（周六）09:30–11:30',
      locSuffix: '社区党群服务中心',
      cta: '去口碑分享',
      gotoTab: 'share'
    },
    cloud: {
      cls: 'ip-cloud',
      badge: '每月 28 日 · 权益峰值日',
      title: '云朵福利日 · 福利加倍拿',
      desc: '模拟口径 10 云朵 = 1 元 · 7 日递增签到 · 大转盘抽奖与限时秒杀',
      date: '2026年12月28日（周一）20:00 开抢',
      locSuffix: '云朵商城主会场',
      cta: '抽大转盘',
      gotoTab: 'home'
    }
  };

  function notifyHost(type, payload) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({
        source: MSG_SOURCE,
        protocol: '1.0',
        instanceId: instanceId,
        type: type,
        payload: payload || {}
      }, '*');
    }
  }

  function defaultState() {
    return {
      loggedIn: false,
      nickname: '',
      isOwner: false,
      community: communityParam || '成都 · 万科城臻园',
      activeIp: activityId.indexOf('S02') === 0 ? 'cloud' : 'bianmin',
      cloudBalance: 120,
      checkinDays: 0,
      checkedToday: false,
      selectedFree: '免费磨刀',
      selectedBiz: '住这儿·家服清洗',
      step1Done: false,
      step2Done: false,
      step3Done: false,
      proofDone: false,
      wheelRecords: [],
      coupons: [],
      orders: []
    };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return Object.assign(defaultState(), JSON.parse(raw));
    } catch (e) {
      return defaultState();
    }
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  var state = loadState();
  var pendingAction = null;
  var spinning = false;
  var currentAngle = 0;

  var $ = function (id) { return document.getElementById(id); };
  var toastTimer = null;
  function showToast(text) {
    var el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function nowTime() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function hexToSoft(hex) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return 'rgba(11, 87, 208, 0.1)';
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',0.11)';
  }

  function applyTheme(theme) {
    var primary = (theme && theme.primary) || primaryParam || activity.primaryColor || '#0B57D0';
    document.documentElement.style.setProperty('--primary', primary);
    document.documentElement.style.setProperty('--primary-soft', hexToSoft(primary));
    $('brandTitle').textContent = (theme && theme.brandName) || brandNameParam || '幸福社区';
  }

  function switchTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === tab);
    });
    document.querySelectorAll('.tab-panel').forEach(function (p) {
      p.classList.toggle('active', p.id === 'panel-' + tab);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderIp() {
    var ip = IP_DATA[state.activeIp] || IP_DATA.bianmin;
    var hero = $('heroIpCard');
    hero.className = 'hero-ip ' + ip.cls;
    $('heroIpBadge').textContent = ip.badge;
    $('heroIpTitle').textContent = ip.title;
    $('heroIpDesc').textContent = ip.desc;
    $('heroIpDate').textContent = ip.date;
    $('heroIpLoc').textContent = state.community + ' · ' + ip.locSuffix + ' · 渠道: ' + channelCode;
    $('heroCtaBtn').textContent = ip.cta;
    $('heroCtaBtn').onclick = function () { switchTab(ip.gotoTab); };
    document.querySelectorAll('.ip-card').forEach(function (c) {
      var active = c.getAttribute('data-ip') === state.activeIp;
      c.classList.toggle('is-active', active);
      var st = c.querySelector('.ip-status');
      if (st) st.textContent = active ? '当前' : '切换';
    });
  }

  function renderHeaderAndMine() {
    $('communitySelect').value = state.community;
    $('mineCommunity').textContent = state.community;
    $('topCloudBalance').textContent = state.loggedIn ? state.cloudBalance : '--';
    $('mineCloudBalance').textContent = state.loggedIn ? state.cloudBalance : '--';
    $('userChip').textContent = state.loggedIn
      ? (state.nickname + (state.isOwner ? ' · 业主' : ' · 访客'))
      : '未登录 · 去授权';
    $('mineIdentityChip').textContent = state.loggedIn
      ? (state.isOwner ? '已绑房业主' : '外部访客')
      : '未授权';

    $('aiCopyBox').textContent =
      '今天在「' + state.community + '」参加了幸福社区·便民服务日！体验了【' +
      state.selectedFree + '】，还领到了半价洗油烟机券和云朵积分，邻居们快冲～ #幸福社区 #便民服务日';
  }

  function renderCheckin() {
    var grid = $('checkinGrid');
    grid.innerHTML = '';
    activity.checkinRewards.forEach(function (val, idx) {
      var cell = document.createElement('div');
      cell.className = 'day-cell' + (idx < state.checkinDays ? ' done' : '');
      cell.innerHTML = '<strong>+' + val + '</strong><span>D' + (idx + 1) + '</span>';
      grid.appendChild(cell);
    });
    $('checkinBtn').textContent = state.checkedToday ? '今日已签到' : '立即签到';
    $('checkinBtn').disabled = state.checkedToday;
  }

  function renderFlow() {
    var doneCount = (state.step1Done ? 1 : 0) + (state.step2Done ? 1 : 0) + (state.step3Done ? 1 : 0);
    $('flowProgressText').textContent = '已完成 ' + doneCount + ' / 3 步';
    $('flowProgressBar').style.width = Math.round((doneCount / 3) * 100) + '%';

    // Step 1
    var c1 = $('stepCard1'), b1 = $('stepBadge1'), btn1 = $('btnStep1');
    c1.className = 'step-card ' + (state.step1Done ? 'is-done' : 'is-current');
    b1.textContent = state.step1Done ? '已签到领卡' : '待完成';
    btn1.textContent = state.step1Done ? '已领取：' + state.selectedFree + '体验卡' : '签到并领取便民体验卡';
    btn1.disabled = state.step1Done;

    // Step 2
    var c2 = $('stepCard2'), b2 = $('stepBadge2'), btn2 = $('btnStep2');
    if (state.step2Done) {
      c2.className = 'step-card is-done'; b2.textContent = '已领券+50云朵'; btn2.textContent = '已完成发帖核准'; btn2.disabled = true; btn2.className = 'step-btn';
    } else if (state.step1Done) {
      c2.className = 'step-card is-current'; b2.textContent = '待发布'; btn2.textContent = '模拟发帖并核准领券'; btn2.disabled = false; btn2.className = 'step-btn';
    } else {
      c2.className = 'step-card is-locked'; b2.textContent = '完成第 1 步开启'; btn2.textContent = '模拟发帖并核准领券'; btn2.disabled = true; btn2.className = 'step-btn locked';
    }

    // Step 3
    var c3 = $('stepCard3'), b3 = $('stepBadge3'), btn3 = $('btnStep3');
    if (state.step3Done) {
      c3.className = 'step-card is-done'; b3.textContent = '已打卡+6云朵'; btn3.textContent = '已完成展位打卡'; btn3.disabled = true; btn3.className = 'step-btn';
    } else if (state.step2Done) {
      c3.className = 'step-card is-current'; b3.textContent = '可打卡'; btn3.textContent = '展位打卡（送 6 云朵）'; btn3.disabled = false; btn3.className = 'step-btn';
    } else {
      c3.className = 'step-card is-locked'; b3.textContent = '完成第 2 步开启'; btn3.textContent = '展位打卡（送 6 云朵）'; btn3.disabled = true; btn3.className = 'step-btn locked';
    }

    document.querySelectorAll('#freeOptGrid .photo-opt').forEach(function (x) {
      x.classList.toggle('active', x.getAttribute('data-free') === state.selectedFree);
      x.classList.toggle('is-locked', state.step1Done && x.getAttribute('data-free') !== state.selectedFree);
    });
    document.querySelectorAll('#bizOptGrid .photo-opt').forEach(function (x) {
      var active = x.getAttribute('data-biz') === state.selectedBiz;
      x.classList.toggle('active', active);
      x.classList.toggle('teal', active);
      x.classList.toggle('is-locked', state.step3Done && !active);
    });

    $('proofStatus').textContent = state.proofDone ? '状态：已核准通过（+50 云朵已入账）' : '状态：待提交';
    $('submitProofBtn').disabled = state.proofDone;
    $('submitProofBtn').textContent = state.proofDone ? '已完成核准领奖' : '上传截图并核准（+50云朵）';
  }

  function renderRecords(elId, countId, list, suffix) {
    $(countId).textContent = list.length + ' ' + suffix;
    var box = $(elId);
    if (!list.length) {
      box.innerHTML = '<div class="empty">暂无记录（仅当前浏览器模拟）</div>';
      return;
    }
    box.innerHTML = list.slice().reverse().map(function (r) {
      return '<div class="record-item"><div><strong>' + r.title + '</strong><span>' + r.desc + ' · ' + r.time + '</span></div><span class="pill-soft">' + r.status + '</span></div>';
    }).join('');
  }

  function renderAllRecords() {
    renderRecords('wheelList', 'wheelCountBadge', state.wheelRecords, '条记录');
    renderRecords('couponList', 'couponCountBadge', state.coupons, '张可用');
    renderRecords('orderList', 'orderCountBadge', state.orders, '条记录');
  }

  function drawSliceIcon(ctx, type, dist) {
    ctx.save();
    ctx.translate(dist, 0);
    ctx.rotate(Math.PI / 2);
    if (type === 'cloud') {
      // 云朵金币图标
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FEF3C7';
      ctx.stroke();
      ctx.fillStyle = '#FFFBEB';
      ctx.font = '800 13px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('云', 0, 0.5);
    } else if (type === 'coupon') {
      // 精致优惠券票据
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.roundRect(-14, -10, 28, 20, 4);
      ctx.fill();
      ctx.fillStyle = '#FFF1F2';
      ctx.font = '800 11px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('券', 0, 0.5);
    } else if (type === 'service') {
      // 礼盒图标
      ctx.fillStyle = '#7C3AED';
      ctx.beginPath();
      ctx.roundRect(-12, -10, 24, 20, 4);
      ctx.fill();
      ctx.fillStyle = '#FDE68A';
      ctx.fillRect(-2.5, -10, 5, 20);
      ctx.fillRect(-12, -2.5, 24, 5);
    } else {
      // 笑脸/谢谢参与
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fillStyle = '#CBD5E1';
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(-4, -3, 1.8, 0, Math.PI * 2);
      ctx.arc(4, -3, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 1.5, 4.5, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWheel(angleRad, pulse) {
    var canvas = $('wheelCanvas');
    var ctx = canvas.getContext('2d');
    var cx = canvas.width / 2, cy = canvas.height / 2;
    var outerR = cx - 4;
    var bezelInnerR = outerR - 30;
    var sliceR = bezelInnerR - 6;
    var prizes = activity.prizes;
    var slice = (Math.PI * 2) / prizes.length;
    var phase = pulse ? 1 : 0;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. 外层嫩黄绿金属环（万科物业 #8DC21F / #C8DC88）
    var goldGrad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    goldGrad.addColorStop(0, '#C8DC88');
    goldGrad.addColorStop(0.28, '#8DC21F');
    goldGrad.addColorStop(0.55, '#E8F2C2');
    goldGrad.addColorStop(0.82, '#6A9A12');
    goldGrad.addColorStop(1, '#C8DC88');
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fillStyle = goldGrad;
    ctx.fill();

    // 2. 深橄榄绿内圈跑马灯槽
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - 6, 0, Math.PI * 2);
    ctx.fillStyle = '#344D07';
    ctx.fill();

    // 3. 盘面底托嫩黄绿环
    ctx.beginPath();
    ctx.arc(cx, cy, bezelInnerR + 1, 0, Math.PI * 2);
    ctx.fillStyle = '#C8DC88';
    ctx.fill();

    // 4. 高对比度万科物业黄绿交替扇区
    prizes.forEach(function (p, i) {
      var start = angleRad + i * slice;
      var end = start + slice;
      var mid = start + slice / 2;

      var sGrad = ctx.createRadialGradient(cx, cy, 36, cx, cy, sliceR);
      if (p.type === 'service') {
        sGrad.addColorStop(0, '#F6FBE5');
        sGrad.addColorStop(1, '#C8DC88');
      } else if (i % 2 === 0) {
        sGrad.addColorStop(0, '#FFFFFF');
        sGrad.addColorStop(1, '#EDF5D4');
      } else {
        sGrad.addColorStop(0, '#FFFFFF');
        sGrad.addColorStop(1, '#E2F3DF');
      }

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, sliceR, start, end);
      ctx.closePath();
      ctx.fillStyle = sGrad;
      ctx.fill();

      ctx.strokeStyle = '#8DC21F';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // 扇区内图标 + 清晰文字
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(mid);

      drawSliceIcon(ctx, p.type, sliceR - 46);

      ctx.rotate(Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = p.type === 'none' ? '#6E7667' : '#2D4405';
      ctx.font = '800 21px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      var text = p.label.length > 5 ? p.label.slice(0, 5) : p.label;
      ctx.fillText(text, 0, -(sliceR - 86));
      if (p.label.length > 5) {
        ctx.font = '700 17px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(p.label.slice(5), 0, -(sliceR - 110));
      }
      ctx.restore();
    });

    // 5. 外环 24 颗跑马灯珠
    for (var d = 0; d < 24; d++) {
      var a = (Math.PI * 2 * d) / 24;
      var lx = cx + Math.cos(a) * (outerR - 18);
      var ly = cy + Math.sin(a) * (outerR - 18);
      var lit = (d + phase) % 2 === 0;
      ctx.beginPath();
      ctx.arc(lx, ly, lit ? 5.5 : 4, 0, Math.PI * 2);
      if (lit) {
        ctx.shadowColor = '#FDE68A';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#FEF08A';
      } else {
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
      }
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    // 6. 中心内盘高光圈
    ctx.beginPath();
    ctx.arc(cx, cy, 86, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fill();
  }

  function requireAuth(action) {
    if (state.loggedIn) { action(); return; }
    pendingAction = action;
    $('authModal').hidden = false;
  }

  function completeLogin(info) {
    state.loggedIn = true;
    state.nickname = info.nickname || '业主用户';
    state.isOwner = Boolean(info.isOwner);
    saveState();
    renderHeaderAndMine();
    notifyHost('login', { isNewUser: false, community: state.community, authType: info.authType || 'mock_phone' });
    notifyHost('identity', { isOwner: state.isOwner, identityType: state.isOwner ? 'owner' : 'guest', level: state.isOwner ? 'L2' : 'L0' });
    notifyHost('track', { event: 'login_success', authType: info.authType || 'mock_phone', isOwner: state.isOwner });
  }

  // 事件绑定
  document.querySelectorAll('.tab-btn').forEach(function (b) {
    b.onclick = function () { switchTab(b.getAttribute('data-tab')); };
  });
  $('topCloudBtn').onclick = function () { switchTab('mine'); };
  $('communitySelect').onchange = function (e) {
    state.community = e.target.value;
    saveState();
    renderIp();
    renderHeaderAndMine();
    notifyHost('track', { event: 'community_switch', communityId: state.community });
  };
  document.querySelectorAll('.ip-card').forEach(function (c) {
    c.onclick = function () {
      state.activeIp = c.getAttribute('data-ip');
      saveState();
      renderIp();
      notifyHost('track', { event: 'ip_switch', ip: state.activeIp });
    };
  });

  // 7日签到
  $('checkinBtn').onclick = function () {
    requireAuth(function () {
      if (state.checkedToday) return;
      var reward = activity.checkinRewards[state.checkinDays % activity.checkinRewards.length];
      state.checkinDays = Math.min(state.checkinDays + 1, activity.checkinRewards.length);
      state.checkedToday = true;
      state.cloudBalance += reward;
      state.wheelRecords.push({ title: '签到奖励 +' + reward + ' 云朵', desc: '第 ' + state.checkinDays + ' 天递增签到', status: '已入账', time: nowTime() });
      saveState(); renderHeaderAndMine(); renderCheckin(); renderAllRecords();
      showToast('签到成功！+' + reward + ' 云朵');
      notifyHost('reward', { rewardType: 'cloud', rewardName: reward + ' 云朵', source: 'checkin', status: 'success' });
    });
  };

  // 大转盘
  $('spinBtn').onclick = function () {
    requireAuth(function () {
      if (spinning) return;
      if (state.cloudBalance < activity.wheelCost) { showToast('云朵不足，先去签到或完成任务吧'); return; }
      spinning = true; $('spinBtn').disabled = true; $('spinStatus').textContent = '抽奖中...';
      state.cloudBalance -= activity.wheelCost; saveState(); renderHeaderAndMine();

      var prizes = activity.prizes;
      var total = prizes.reduce(function (a, p) { return a + (p.weight || 1); }, 0);
      var r = Math.random() * total, sum = 0, idx = 0;
      for (var i = 0; i < prizes.length; i++) { sum += prizes[i].weight || 1; if (r <= sum) { idx = i; break; } }
      var prize = prizes[idx];
      var slice = (Math.PI * 2) / prizes.length;
      var targetStop = -Math.PI / 2 - (idx * slice + slice / 2);
      var startAngle = currentAngle;
      var delta = (Math.PI * 2 * 6) + ((targetStop - startAngle) % (Math.PI * 2));
      if (delta < Math.PI * 2 * 5) delta += Math.PI * 2;
      var t0 = performance.now();

      function frame(now) {
        var t = Math.min((now - t0) / 3000, 1);
        currentAngle = startAngle + delta * (1 - Math.pow(1 - t, 3));
        drawWheel(currentAngle);
        if (t < 1) { requestAnimationFrame(frame); return; }
        spinning = false; $('spinBtn').disabled = false; $('spinStatus').textContent = '可参与';

        if (prize.type === 'cloud') {
          state.cloudBalance += prize.amount;
          state.wheelRecords.push({ title: prize.label, desc: '大转盘抽中', status: '已入账', time: nowTime() });
          showToast('恭喜抽中 ' + prize.label + '！');
        } else if (prize.type === 'coupon' || prize.type === 'service') {
          state.wheelRecords.push({ title: prize.label, desc: '大转盘抽中', status: '已发券', time: nowTime() });
          state.coupons.push({ title: prize.label, desc: prize.desc || '服务权益', status: '待核销', time: nowTime() });
          showToast('恭喜抽中：' + prize.label);
          notifyHost('coupon', { couponId: prize.id, action: 'claim', status: 'success' });
        } else {
          showToast('差一点就中啦，再试一次～');
        }
        saveState(); renderHeaderAndMine(); renderAllRecords();
        notifyHost('reward', { rewardType: prize.type, rewardName: prize.label, source: 'wheel', status: 'success' });
      }
      requestAnimationFrame(frame);
    });
  };

  // 三步动线选项（已完成后锁定，防止高亮与已领卡不一致）
  document.querySelectorAll('#freeOptGrid .photo-opt').forEach(function (b) {
    b.onclick = function () {
      if (state.step1Done) { showToast('已领取体验卡，如需重新选择请到「我的」重置演示数据'); return; }
      state.selectedFree = b.getAttribute('data-free');
      document.querySelectorAll('#freeOptGrid .photo-opt').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      saveState(); renderHeaderAndMine();
    };
  });
  document.querySelectorAll('#bizOptGrid .photo-opt').forEach(function (b) {
    b.onclick = function () {
      if (state.step3Done) { showToast('已完成打卡'); return; }
      state.selectedBiz = b.getAttribute('data-biz');
      document.querySelectorAll('#bizOptGrid .photo-opt').forEach(function (x) { x.classList.remove('active', 'teal'); });
      b.classList.add('active', 'teal');
      saveState();
    };
  });

  // Step 1
  $('btnStep1').onclick = function () {
    requireAuth(function () {
      if (state.step1Done) return;
      state.step1Done = true;
      state.coupons.push({ title: state.selectedFree + '体验卡', desc: state.community + ' · 现场凭证', status: '待核销', time: nowTime() });
      saveState(); renderFlow(); renderAllRecords();
      showToast('签到成功！体验卡已入账「我的」');
      notifyHost('coupon', { couponId: 'exp_card', name: state.selectedFree + '体验卡', action: 'claim', status: 'success' });
    });
  };

  // Step 2
  $('btnStep2').onclick = function () {
    requireAuth(function () {
      if (!state.step1Done || state.step2Done) return;
      state.step2Done = true;
      state.cloudBalance += 50;
      state.coupons.push({ title: '半价清洗油烟机券', desc: '小红书/抖音发帖核准奖励', status: '待核销', time: nowTime() });
      saveState(); renderHeaderAndMine(); renderFlow(); renderAllRecords();
      showToast('核准通过！半价券 + 50 云朵已入账');
      notifyHost('reward', { rewardType: 'coupon+cloud', rewardName: '半价洗油烟机券+50云朵', source: 'step2_post', status: 'success' });
    });
  };

  // Step 3
  $('btnStep3').onclick = function () {
    requireAuth(function () {
      if (!state.step2Done || state.step3Done) return;
      var house = ($('leadHouseInput').value || '演示房号').trim();
      state.step3Done = true;
      state.cloudBalance += 6;
      state.orders.push({ title: state.selectedBiz + '打卡线索', desc: state.community + ' · ' + house, status: '已回流', time: nowTime() });
      saveState(); renderHeaderAndMine(); renderFlow(); renderAllRecords();
      showToast('打卡成功！+6 云朵，线索已模拟回流');
      notifyHost('lead', { leadType: 'booth_checkin', business: state.selectedBiz, community: state.community, status: 'submitted' });
      notifyHost('reward', { rewardType: 'cloud', rewardName: '6 云朵', source: 'step3_checkin', status: 'success' });
    });
  };

  // 口碑发帖
  $('copyAiBtn').onclick = function () {
    var text = $('aiCopyBox').textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(function () {});
    }
    showToast('已复制 AI 推荐文案');
    notifyHost('share', { scene: 'ai_copy', activityId: activity.id });
  };
  $('submitProofBtn').onclick = function () {
    requireAuth(function () {
      if (state.proofDone) return;
      $('proofStatus').textContent = '状态：AI 模拟核准中（约 1 秒）...';
      setTimeout(function () {
        state.proofDone = true;
        state.cloudBalance += 50;
        state.wheelRecords.push({ title: '口碑发帖奖励 +50 云朵', desc: '小红书/抖音截图核准', status: '已入账', time: nowTime() });
        saveState(); renderHeaderAndMine(); renderFlow(); renderAllRecords();
        showToast('核准通过！+50 云朵已入账');
        notifyHost('reward', { rewardType: 'cloud', rewardName: '50 云朵', source: 'ugc_post', status: 'success' });
      }, 1000);
    });
  };

  // 授权弹窗
  $('userChip').onclick = function () {
    if (state.loggedIn) { showToast('已登录：' + state.nickname); return; }
    $('authModal').hidden = false;
  };
  $('authCancelBtn').onclick = function () { pendingAction = null; $('authModal').hidden = true; };
  $('authConfirmBtn').onclick = function () {
    if (!$('privacyCheck').checked) { showToast('请先勾选演示隐私授权说明'); return; }
    var phone = ($('phoneInput').value || '13800138000').trim();
    var masked = phone.length >= 7 ? phone.slice(0, 3) + '****' + phone.slice(-4) : '演示用户';
    completeLogin({ nickname: masked, isOwner: $('mockOwnerCheck').checked, authType: 'mock_phone' });
    $('authModal').hidden = true;
    showToast('授权成功，欢迎参与！');
    if (pendingAction) { var fn = pendingAction; pendingAction = null; fn(); }
  };

  // 重置
  $('resetDemoBtn').onclick = function () {
    localStorage.removeItem(STORAGE_KEY);
    state = defaultState();
    renderIp(); renderHeaderAndMine(); renderCheckin(); renderFlow(); renderAllRecords();
    showToast('已重置全部模拟数据');
  };

  // 接收宿主消息
  window.addEventListener('message', function (ev) {
    var data = ev.data;
    if (!data || data.source !== MSG_SOURCE) return;
    if (data.type === 'init' || data.type === 'update') {
      var p = data.payload || {};
      if (p.theme) { applyTheme(p.theme); drawWheel(currentAngle); }
      if (p.communityId) { state.community = p.communityId; renderIp(); renderHeaderAndMine(); }
      if (p.hostUser && p.hostUser.openId && !state.loggedIn) {
        completeLogin({ nickname: p.hostUser.nickname || '宿主免登用户', isOwner: Boolean(p.hostUser.mockIsOwner), authType: 'host_sso' });
        showToast('已通过宿主免登自动识别');
      }
    } else if (data.type === 'openLogin') {
      $('authModal').hidden = false;
    }
  });

  // 初始化
  applyTheme({});
  renderIp();
  renderHeaderAndMine();
  renderCheckin();
  renderFlow();
  renderAllRecords();
  drawWheel(currentAngle);

  if (hostOpenId && !state.loggedIn) {
    completeLogin({ nickname: hostNick || '宿主免登用户', isOwner: mockIsOwnerParam !== '0', authType: 'host_sso' });
  }

  notifyHost('ready', { activityId: activity.id, channelCode: channelCode, version: '2.0.0' });
  notifyHost('track', { event: 'activity_view', activityId: activity.id, channelCode: channelCode });
})();
