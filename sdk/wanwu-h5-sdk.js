/**
 * 公司服务能力 H5 SDK (MVP 轻量版 v1.0.0)
 * 作用：
 *  1. 外部宿主 3 行代码完成挂载
 *  2. iframe 强隔离，不污染宿主样式与脚本
 *  3. 支持主题白标、渠道归因、宿主免登透传
 *  4. 基于 postMessage 的双向事件协议（JSBridge）
 *  5. 骨架屏、超时兜底、基础埋点回调
 */
(function (global) {
  'use strict';

  var SDK_VERSION = '1.0.0';
  var MSG_SOURCE = 'WANWU_H5_SDK';
  var PROTOCOL_VERSION = '1.0';

  // 自动推断当前脚本所在目录，方便零配置部署到任意子域名或蝶发服务器
  function detectBaseUrl() {
    var scripts = document.getElementsByTagName('script');
    for (var i = scripts.length - 1; i >= 0; i--) {
      var src = scripts[i].src || '';
      if (src.indexOf('wanwu-h5-sdk') !== -1) {
        try {
          var u = new URL(src, window.location.href);
          return u.origin + u.pathname.replace(/\/sdk\/[^/]+$/, '').replace(/\/$/, '');
        } catch (e) {}
      }
    }
    return window.location.origin;
  }

  var DEFAULT_BASE = detectBaseUrl();

  function safeOrigin(url) {
    try {
      return new URL(url, window.location.href).origin;
    } catch (e) {
      return '*';
    }
  }

  function resolveContainer(target) {
    if (!target) return null;
    if (typeof target === 'string') return document.querySelector(target);
    if (target && target.nodeType === 1) return target;
    return null;
  }

  function createId() {
    return 'ww_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
  }

  function createEmitter() {
    var listeners = {};
    return {
      on: function (event, fn) {
        if (typeof fn !== 'function') return;
        (listeners[event] = listeners[event] || []).push(fn);
      },
      off: function (event, fn) {
        if (!listeners[event]) return;
        if (!fn) {
          delete listeners[event];
          return;
        }
        listeners[event] = listeners[event].filter(function (f) { return f !== fn; });
      },
      emit: function (event, payload) {
        var list = (listeners[event] || []).slice();
        for (var i = 0; i < list.length; i++) {
          try { list[i](payload); } catch (err) { console.error('[WanwuSDK] listener error:', err); }
        }
        var wildcard = (listeners['*'] || []).slice();
        for (var j = 0; j < wildcard.length; j++) {
          try { wildcard[j]({ event: event, payload: payload }); } catch (err) { console.error('[WanwuSDK] wildcard error:', err); }
        }
      },
      clear: function () {
        listeners = {};
      }
    };
  }

  function createInstance(container, options) {
    var emitter = createEmitter();
    var opts = Object.assign({
      activityId: '',
      channelCode: 'default',
      communityId: '',
      theme: {},
      hostUser: null,
      h5Url: DEFAULT_BASE + '/h5/index.html',
      timeoutMs: 12000,
      height: '720px',
      debug: false,
      onReady: null,
      onLogin: null,
      onIdentity: null,
      onReward: null,
      onCoupon: null,
      onShare: null,
      onLead: null,
      onError: null,
      onClose: null
    }, options || {});

    var instanceId = createId();
    var targetOrigin = safeOrigin(opts.h5Url);
    var state = {
      status: 'init',
      loggedIn: false,
      identity: null,
      activityId: opts.activityId,
      channelCode: opts.channelCode,
      sdkVersion: SDK_VERSION
    };

    // 绑定简写回调
    var callbackMap = {
      ready: opts.onReady,
      login: opts.onLogin,
      identity: opts.onIdentity,
      reward: opts.onReward,
      coupon: opts.onCoupon,
      share: opts.onShare,
      lead: opts.onLead,
      error: opts.onError,
      close: opts.onClose
    };
    Object.keys(callbackMap).forEach(function (ev) {
      if (typeof callbackMap[ev] === 'function') emitter.on(ev, callbackMap[ev]);
    });

    function emitTrack(name, data) {
      emitter.emit('track', Object.assign({
        event: name,
        activityId: opts.activityId,
        channelCode: opts.channelCode,
        sdkVersion: SDK_VERSION,
        ts: Date.now()
      }, data || {}));
    }

    function log() {
      if (opts.debug && window.console) {
        var args = Array.prototype.slice.call(arguments);
        args.unshift('[WanwuSDK]');
        console.log.apply(console, args);
      }
    }

    // 校验必填参数
    if (!opts.activityId || !opts.channelCode) {
      var errPayload = {
        code: 'INVALID_PARAMS',
        stage: 'init',
        message: 'activityId 和 channelCode 为必填参数'
      };
      renderError(container, errPayload.message);
      emitTrack('sdk_error', errPayload);
      setTimeout(function () { emitter.emit('error', errPayload); }, 0);
      return buildHandle(null);
    }

    // 构建容器 DOM（带简单隔离 class）
    container.innerHTML = '';
    var wrapper = document.createElement('div');
    wrapper.className = 'ww-sdk-container';
    wrapper.style.cssText = 'position:relative;width:100%;height:' + opts.height + ';min-height:560px;overflow:hidden;border-radius:16px;background:#f4f7fb;border:1px solid #e2e8f0;';

    // 骨架屏 / 加载中
    var loader = document.createElement('div');
    loader.className = 'ww-sdk-loader';
    loader.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#f8fafc;color:#475569;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;font-size:14px;z-index:2;transition:opacity 0.25s ease;';
    loader.innerHTML = '<div style="width:34px;height:34px;border:3px solid #cbd5e1;border-top-color:' + ((opts.theme && opts.theme.primary) || '#0B57D0') + ';border-radius:50%;animation:wwSpin 0.8s linear infinite;"></div><span>正在加载活动页...</span>';

    if (!document.getElementById('ww-sdk-style')) {
      var style = document.createElement('style');
      style.id = 'ww-sdk-style';
      style.textContent = '@keyframes wwSpin{to{transform:rotate(360deg)}}';
      document.head.appendChild(style);
    }

    // 创建 iframe（强隔离）
    var iframe = document.createElement('iframe');
    iframe.setAttribute('title', '万物云 H5 活动页');
    iframe.setAttribute('frameborder', '0');
    iframe.setAttribute('allow', 'clipboard-write');
    iframe.style.cssText = 'width:100%;height:100%;border:0;display:block;background:transparent;';

    var url = new URL(opts.h5Url, window.location.href);
    url.searchParams.set('instanceId', instanceId);
    url.searchParams.set('activityId', opts.activityId);
    url.searchParams.set('channelCode', opts.channelCode);
    url.searchParams.set('sdkVersion', SDK_VERSION);
    if (opts.communityId) url.searchParams.set('communityId', opts.communityId);
    if (opts.theme && opts.theme.primary) url.searchParams.set('primary', opts.theme.primary);
    if (opts.theme && opts.theme.brandName) url.searchParams.set('brandName', opts.theme.brandName);
    if (opts.hostUser && opts.hostUser.openId) {
      url.searchParams.set('hostOpenId', opts.hostUser.openId);
      if (opts.hostUser.nickname) url.searchParams.set('hostNick', opts.hostUser.nickname);
      if (opts.hostUser.mockIsOwner !== undefined) url.searchParams.set('mockIsOwner', opts.hostUser.mockIsOwner ? '1' : '0');
    }

    iframe.src = url.toString();
    wrapper.appendChild(loader);
    wrapper.appendChild(iframe);
    container.appendChild(wrapper);

    emitTrack('sdk_load', { h5Url: iframe.src });
    log('mounting iframe:', iframe.src);

    var readyDone = false;
    var timeoutTimer = setTimeout(function () {
      if (readyDone) return;
      state.status = 'timeout';
      loader.innerHTML = '<div style="text-align:center;padding:0 24px;"><div style="font-size:15px;font-weight:700;color:#0f172a;margin-bottom:6px;">活动页加载超时</div><div style="font-size:13px;color:#64748b;margin-bottom:14px;">请检查网络或稍后重试，不影响当前页面使用。</div><button type="button" id="ww-retry-' + instanceId + '" style="padding:8px 18px;border:0;border-radius:999px;background:#0B57D0;color:#fff;font-size:13px;font-weight:600;cursor:pointer;">重新加载</button></div>';
      var btn = document.getElementById('ww-retry-' + instanceId);
      if (btn) {
        btn.onclick = function () {
          loader.innerHTML = '<span>正在重试...</span>';
          iframe.src = url.toString() + '&_r=' + Date.now();
        };
      }
      var err = { code: 'LOAD_TIMEOUT', stage: 'load', message: '活动页加载超时' };
      emitTrack('sdk_error', err);
      emitter.emit('error', err);
    }, opts.timeoutMs);

    function postToChild(type, payload) {
      if (!iframe || !iframe.contentWindow) return;
      iframe.contentWindow.postMessage({
        source: MSG_SOURCE,
        protocol: PROTOCOL_VERSION,
        instanceId: instanceId,
        type: type,
        payload: payload || {}
      }, targetOrigin);
    }

    function onMessage(ev) {
      var data = ev.data;
      if (!data || data.source !== MSG_SOURCE) return;
      if (data.instanceId && data.instanceId !== instanceId) return;

      log('recv:', data.type, data.payload);

      if (data.type === 'ready') {
        readyDone = true;
        state.status = 'ready';
        clearTimeout(timeoutTimer);
        loader.style.opacity = '0';
        setTimeout(function () { if (loader.parentNode) loader.parentNode.removeChild(loader); }, 260);
        // 同步完整初始化配置给子页
        postToChild('init', {
          activityId: opts.activityId,
          channelCode: opts.channelCode,
          communityId: opts.communityId,
          theme: opts.theme,
          hostUser: opts.hostUser
        });
        emitTrack('sdk_ready', { renderMode: 'iframe' });
        emitter.emit('ready', data.payload);
        return;
      }

      if (data.type === 'login') {
        state.loggedIn = true;
        emitTrack('login_success', data.payload);
        emitter.emit('login', data.payload);
        return;
      }

      if (data.type === 'identity') {
        state.identity = data.payload;
        emitTrack('identity_match', data.payload);
        emitter.emit('identity', data.payload);
        return;
      }

      if (data.type === 'close') {
        emitter.emit('close', data.payload);
        destroy();
        return;
      }

      if (data.type === 'track') {
        emitter.emit('track', data.payload);
        return;
      }

      // 其余事件透传给宿主
      emitter.emit(data.type, data.payload);
    }

    window.addEventListener('message', onMessage);

    function destroy() {
      clearTimeout(timeoutTimer);
      window.removeEventListener('message', onMessage);
      emitter.clear();
      if (wrapper && wrapper.parentNode) wrapper.parentNode.removeChild(wrapper);
      state.status = 'destroyed';
    }

    function buildHandle(active) {
      return {
        instanceId: instanceId,
        update: function (nextOptions) {
          if (!active) return;
          opts = Object.assign(opts, nextOptions || {});
          if (nextOptions && nextOptions.activityId) state.activityId = nextOptions.activityId;
          if (nextOptions && nextOptions.channelCode) state.channelCode = nextOptions.channelCode;
          postToChild('update', nextOptions || {});
        },
        setToken: function (token) {
          if (!active) return;
          postToChild('setToken', { token: token });
        },
        openLogin: function () {
          if (!active) return;
          postToChild('openLogin', {});
        },
        on: function (event, fn) { emitter.on(event, fn); },
        off: function (event, fn) { emitter.off(event, fn); },
        getState: function () { return Object.assign({}, state); },
        unmount: destroy,
        destroy: destroy
      };
    }

    return buildHandle(true);
  }

  function renderError(container, msg) {
    if (!container) return;
    container.innerHTML = '<div style="padding:28px;border:1px dashed #fca5a5;border-radius:12px;background:#fef2f2;color:#991b1b;font-family:-apple-system,BlinkMacSystemFont,\'PingFang SC\',sans-serif;font-size:14px;text-align:center;"><strong>SDK 配置错误：</strong>' + msg + '</div>';
  }

  var instances = new WeakMap();

  var WanwuSDK = {
    version: SDK_VERSION,
    mount: function (target, options) {
      var el = resolveContainer(target);
      if (!el) {
        console.error('[WanwuSDK] 找不到挂载容器:', target);
        return null;
      }
      var existing = instances.get(el);
      if (existing) existing.destroy();
      var handle = createInstance(el, options);
      instances.set(el, handle);
      return handle;
    },
    unmount: function (target) {
      var el = resolveContainer(target);
      if (!el) return;
      var existing = instances.get(el);
      if (existing) {
        existing.destroy();
        instances.delete(el);
      }
    }
  };

  // 支持 data-* 自动挂载
  function autoMount() {
    var nodes = document.querySelectorAll('[data-wanwu-activity]');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      WanwuSDK.mount(node, {
        activityId: node.getAttribute('data-wanwu-activity'),
        channelCode: node.getAttribute('data-wanwu-channel') || 'auto',
        communityId: node.getAttribute('data-wanwu-community') || ''
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMount);
  } else {
    autoMount();
  }

  global.WanwuSDK = WanwuSDK;
})(window);
