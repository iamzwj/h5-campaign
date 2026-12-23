(function () {
  'use strict';

  var MSG_SOURCE = 'WANWU_H5_SDK';
  var params = new URLSearchParams(window.location.search);
  var instanceId = params.get('instanceId') || 'standalone';
  var activityId = params.get('activityId') || 'S01-2026-12-bianmin';
  var channelCode = params.get('channelCode') || 'standalone';
  var communityParam = params.get('communityId') || '';
  var primaryParam = params.get('primary') || '';
  var brandNameParam = params.get('brandName') || '';
  var hostOpenId = params.get('hostOpenId') || '';
  var hostNick = params.get('hostNick') || '';
  var mockIsOwnerParam = params.get('mockIsOwner');

  var activity = (window.WW_ACTIVITIES && window.WW_ACTIVITIES[activityId]) || window.WW_ACTIVITIES['S01-2026-12-bianmin'];
  var STORAGE_KEY = 'ww_demo_state_' + activity.id;

  // 通信桥：向宿主 SDK 发事件
  function notifyHost(type, payload) {
    var msg = {
      source: MSG_SOURCE,
      protocol: '1.0',
      instanceId: instanceId,
      type: type,
      payload: payload || {}
    };
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(msg, '*');
    }
  }

  function defaultState() {
    return {
      loggedIn: false,
      nickname: '',
      isOwner: false,
      cloudBalance: 30, // 模拟初始云朵
      checkinDays: 0,
      checkedToday: false,
      rewards: []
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
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  var state = loadState();
  var pendingAction = null;
  var spinning = false;
  var currentAngle = 0;
  var selectedService = null;
  var selectedSlot = '';

  // DOM 快捷
  var $ = function (id) { return document.getElementById(id); };
  var toastTimer = null;
  function showToast(text) {
    var el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function applyTheme(theme) {
    var primary = (theme && theme.primary) || primaryParam || activity.primaryColor || '#0B57D0';
    document.documentElement.style.setProperty('--primary', primary);
    document.documentElement.style.setProperty('--primary-soft', hexToSoft(primary));
    var brand = (theme && theme.brandName) || brandNameParam || '万物云 · 社区服务';
    $('brandBadge').textContent = brand;
  }

  function hexToSoft(hex) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return 'rgba(11, 87, 208, 0.1)';
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',0.11)';
  }

  function renderHeader() {
    $('activityBadge').textContent = activity.badge;
    $('activityTitle').textContent = activity.title;
    $('activitySubtitle').textContent = activity.subtitle;
    $('communityLabel').textContent = '📍 ' + (communityParam || activity.communityDefault);
    $('channelLabel').textContent = '渠道: ' + channelCode;
    $('wheelCostLabel').textContent = activity.wheelCost;
    $('spinBtn').innerHTML = '抽奖<br/><small>-' + activity.wheelCost + '云朵</small>';
  }

  function renderStats() {
    $('userChip').textContent = state.loggedIn
      ? (state.nickname || '已登录用户') + (state.isOwner ? ' · 业主' : ' · 访客')
      : '未登录 · 去授权';
    $('cloudBalance').textContent = state.loggedIn ? state.cloudBalance : '--';
    $('identityLabel').textContent = state.loggedIn ? (state.isOwner ? '已绑房业主' : '外部访客') : '未识别';
    $('rewardCount').textContent = state.rewards.length;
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
    var btn = $('checkinBtn');
    if (state.checkedToday) {
      btn.textContent = '今日已签到';
      btn.disabled = true;
    } else {
      btn.textContent = '立即签到';
      btn.disabled = false;
    }
  }

  function renderServices() {
    var wrap = $('serviceList');
    wrap.innerHTML = '';
    activity.services.forEach(function (svc) {
      var row = document.createElement('div');
      row.className = 'service-item';
      row.innerHTML =
        '<div><h3>' + svc.name + '<span class="service-tag">' + svc.tag + '</span></h3>' +
        '<p class="muted">' + svc.desc + '</p></div>' +
        '<button type="button" class="btn btn-primary btn-sm">去预约</button>';
      row.querySelector('button').onclick = function () {
        requireAuth(function () { openBooking(svc); });
      };
      wrap.appendChild(row);
    });
  }

  function renderRewards() {
    var wrap = $('rewardsList');
    if (!state.rewards.length) {
      wrap.innerHTML = '<div class="empty">暂无记录，快去签到或抽奖试试吧</div>';
      return;
    }
    wrap.innerHTML = '';
    state.rewards.slice().reverse().forEach(function (r) {
      var item = document.createElement('div');
      item.className = 'record-item';
      item.innerHTML =
        '<div><strong>' + r.title + '</strong><span>' + r.desc + ' · ' + r.time + '</span></div>' +
        '<span class="pill-soft">' + r.status + '</span>';
      wrap.appendChild(item);
    });
  }

  function nowTimeStr() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0');
  }

  function addReward(title, desc, status) {
    state.rewards.push({
      id: 'rw_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      title: title,
      desc: desc,
      status: status || '已入账(模拟)',
      time: nowTimeStr()
    });
    saveState();
    renderStats();
    renderRewards();
  }

  // 绘制大转盘
  function drawWheel(angleRad) {
    var canvas = $('wheelCanvas');
    var ctx = canvas.getContext('2d');
    var cx = canvas.width / 2;
    var cy = canvas.height / 2;
    var radius = cx - 8;
    var prizes = activity.prizes;
    var slice = (Math.PI * 2) / prizes.length;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 外圈
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#0B57D0';
    ctx.fill();

    prizes.forEach(function (p, i) {
      var start = angleRad + i * slice;
      var end = start + slice;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius - 2, start, end);
      ctx.closePath();
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + slice / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = p.text;
      ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText(p.label, radius - 16, 4);
      ctx.restore();
    });
  }

  // 渐进式授权
  function requireAuth(action) {
    if (state.loggedIn) {
      action();
      return;
    }
    pendingAction = action;
    $('authModal').hidden = false;
  }

  function completeLogin(info) {
    state.loggedIn = true;
    state.nickname = info.nickname || '业主用户';
    state.isOwner = Boolean(info.isOwner);
    saveState();
    renderStats();
    notifyHost('login', { isNewUser: false, community: communityParam || activity.communityDefault, authType: info.authType || 'mock_phone' });
    notifyHost('identity', { isOwner: state.isOwner, identityType: state.isOwner ? 'owner' : 'guest', level: state.isOwner ? 'L2' : 'L0' });
    notifyHost('track', { event: 'login_success', authType: info.authType || 'mock_phone', isOwner: state.isOwner });
  }

  // 签到
  $('checkinBtn').onclick = function () {
    requireAuth(function () {
      if (state.checkedToday) return;
      var idx = state.checkinDays % activity.checkinRewards.length;
      var reward = activity.checkinRewards[idx];
      state.checkinDays = Math.min(state.checkinDays + 1, activity.checkinRewards.length);
      state.checkedToday = true;
      state.cloudBalance += reward;
      addReward('签到奖励 +' + reward + ' 云朵', '第 ' + state.checkinDays + ' 天递增签到', '已入账(模拟)');
      renderCheckin();
      showToast('签到成功！+' + reward + ' 云朵（模拟）');
      notifyHost('reward', { rewardType: 'cloud', rewardName: reward + ' 云朵', source: 'checkin', status: 'success' });
      notifyHost('track', { event: 'tool_complete', toolType: 'checkin', amount: reward });
    });
  };

  // 大转盘抽奖
  function pickPrizeIndex() {
    var prizes = activity.prizes;
    var total = prizes.reduce(function (acc, p) { return acc + (p.weight || 1); }, 0);
    var r = Math.random() * total;
    var sum = 0;
    for (var i = 0; i < prizes.length; i++) {
      sum += prizes[i].weight || 1;
      if (r <= sum) return i;
    }
    return 0;
  }

  $('spinBtn').onclick = function () {
    requireAuth(function () {
      if (spinning) return;
      if (state.cloudBalance < activity.wheelCost) {
        showToast('云朵不足，先签到领云朵吧');
        return;
      }
      spinning = true;
      $('spinBtn').disabled = true;
      $('spinStatus').textContent = '抽奖中...';
      state.cloudBalance -= activity.wheelCost;
      saveState();
      renderStats();

      var prizeIdx = pickPrizeIndex();
      var prize = activity.prizes[prizeIdx];
      var slice = (Math.PI * 2) / activity.prizes.length;
      // 指针在顶部 (-PI/2)
      var targetStop = -Math.PI / 2 - (prizeIdx * slice + slice / 2);
      var startAngle = currentAngle;
      var delta = (Math.PI * 2 * 6) + ((targetStop - startAngle) % (Math.PI * 2));
      if (delta < Math.PI * 2 * 5) delta += Math.PI * 2;
      var duration = 3200;
      var startTime = performance.now();

      notifyHost('track', { event: 'tool_start', toolType: 'wheel' });

      function animate(now) {
        var t = Math.min((now - startTime) / duration, 1);
        var ease = 1 - Math.pow(1 - t, 3);
        currentAngle = startAngle + delta * ease;
        drawWheel(currentAngle);
        if (t < 1) {
          requestAnimationFrame(animate);
          return;
        }
        spinning = false;
        $('spinBtn').disabled = false;
        $('spinStatus').textContent = '可参与';

        if (prize.type === 'cloud') {
          state.cloudBalance += prize.amount;
          addReward(prize.label, '大转盘抽中', '已入账(模拟)');
          showToast('恭喜抽中 ' + prize.label + '！');
        } else if (prize.type === 'coupon' || prize.type === 'service') {
          addReward(prize.label, prize.desc || '权益已模拟发放', '待核销(模拟)');
          showToast('恭喜抽中：' + prize.label);
          notifyHost('coupon', { couponId: prize.id, action: 'claim', status: 'success' });
        } else {
          showToast('差一点就中啦，下次再试试');
        }
        saveState();
        renderStats();
        notifyHost('reward', { rewardType: prize.type, rewardName: prize.label, source: 'wheel', status: 'success' });
      }
      requestAnimationFrame(animate);
    });
  };

  // 预约弹窗
  function openBooking(svc) {
    selectedService = svc;
    selectedSlot = svc.slots[0] || '';
    $('bookTitle').textContent = '预约：' + svc.name;
    $('bookDesc').textContent = svc.desc;
    var sg = $('slotGroup');
    sg.innerHTML = '';
    svc.slots.forEach(function (slot, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot-btn' + (i === 0 ? ' active' : '');
      b.textContent = slot;
      b.onclick = function () {
        selectedSlot = slot;
        sg.querySelectorAll('.slot-btn').forEach(function (el) { el.classList.remove('active'); });
        b.classList.add('active');
      };
      sg.appendChild(b);
    });
    $('bookModal').hidden = false;
  }

  $('bookCancelBtn').onclick = function () { $('bookModal').hidden = true; };
  $('bookConfirmBtn').onclick = function () {
    if (!selectedService) return;
    $('bookModal').hidden = true;
    addReward('预约：' + selectedService.name, '时段：' + selectedSlot + '（模拟工单）', '已预约(模拟)');
    showToast('预约成功！已模拟写入排期');
    notifyHost('lead', { leadType: 'booking', serviceName: selectedService.name, slot: selectedSlot, status: 'submitted' });
    notifyHost('track', { event: 'booking_submit', skuId: selectedService.id });
  };

  // 分享按钮
  $('shareBtn').onclick = function () {
    showToast('已触发分享事件（已通知宿主）');
    notifyHost('share', { scene: 'neighbor', activityId: activity.id });
    notifyHost('track', { event: 'share_click', scene: 'neighbor' });
  };

  // 授权弹窗事件
  $('userChip').onclick = function () {
    if (state.loggedIn) {
      showToast('当前已登录：' + state.nickname);
      return;
    }
    $('authModal').hidden = false;
  };
  $('authCancelBtn').onclick = function () {
    pendingAction = null;
    $('authModal').hidden = true;
  };
  $('authConfirmBtn').onclick = function () {
    if (!$('privacyCheck').checked) {
      showToast('请先勾选同意演示隐私说明');
      return;
    }
    var phone = ($('phoneInput').value || '13800138000').trim();
    var masked = phone.length >= 7 ? phone.slice(0, 3) + '****' + phone.slice(-4) : '演示用户';
    completeLogin({
      nickname: masked,
      isOwner: $('mockOwnerCheck').checked,
      authType: 'mock_phone'
    });
    $('authModal').hidden = true;
    showToast('授权成功，欢迎参与！');
    if (pendingAction) {
      var fn = pendingAction;
      pendingAction = null;
      fn();
    }
  };

  // 重置演示数据
  $('resetDemoBtn').onclick = function () {
    localStorage.removeItem(STORAGE_KEY);
    state = defaultState();
    renderStats();
    renderCheckin();
    renderRewards();
    showToast('已重置模拟数据');
  };

  // 底部 Tab
  document.querySelectorAll('.tab-btn').forEach(function (btn) {
    btn.onclick = function () {
      var tab = btn.getAttribute('data-tab');
      document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.remove('active'); });
      document.querySelectorAll('.tab-panel').forEach(function (p) { p.classList.remove('active'); });
      btn.classList.add('active');
      $('panel-' + tab).classList.add('active');
    };
  });

  // 监听来自宿主 SDK 的消息（init / update / openLogin）
  window.addEventListener('message', function (ev) {
    var data = ev.data;
    if (!data || data.source !== MSG_SOURCE) return;
    if (data.type === 'init' || data.type === 'update') {
      var p = data.payload || {};
      if (p.theme) {
        applyTheme(p.theme);
        drawWheel(currentAngle);
      }
      if (p.communityId) {
        communityParam = p.communityId;
        renderHeader();
      }
      if (p.hostUser && p.hostUser.openId && !state.loggedIn) {
        completeLogin({
          nickname: p.hostUser.nickname || '宿主免登用户',
          isOwner: Boolean(p.hostUser.mockIsOwner),
          authType: 'host_sso'
        });
        showToast('已通过宿主免登自动识别身份');
      }
    } else if (data.type === 'openLogin') {
      $('authModal').hidden = false;
    }
  });

  // 初始化渲染
  applyTheme({});
  renderHeader();
  renderStats();
  renderCheckin();
  renderServices();
  renderRewards();
  drawWheel(currentAngle);

  // 如果 URL 已带宿主免登参数，直接免登
  if (hostOpenId && !state.loggedIn) {
    completeLogin({
      nickname: hostNick || '宿主免登用户',
      isOwner: mockIsOwnerParam !== '0',
      authType: 'host_sso'
    });
  }

  // 通知宿主 SDK：页面已就绪
  notifyHost('ready', { activityId: activity.id, channelCode: channelCode, version: '1.0.0' });
  notifyHost('track', { event: 'activity_view', activityId: activity.id, channelCode: channelCode });
})();
