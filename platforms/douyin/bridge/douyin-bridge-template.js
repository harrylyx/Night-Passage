// Night Passage formal Douyin bridge (no developer mode, no eval / new Function).
// tools/douyin/build.mjs prepends the formal rules (fleet.js + journal.js + session.js)
// before this template and writes the single module to night-douyin-bridge.js.
(function () {
  var root = typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : {});
  function expose(obj) {
    try { if (typeof globalThis !== 'undefined' && globalThis) globalThis.__nightDouyin = obj; } catch (_e) {}
    try { if (typeof window !== 'undefined' && window) window.__nightDouyin = obj; } catch (_e) {}
    try { if (typeof GameGlobal !== 'undefined' && GameGlobal) GameGlobal.__nightDouyin = obj; } catch (_e) {}
    try { root.__nightDouyin = obj; } catch (_e) {}
  }
  var existing = (typeof globalThis !== 'undefined' && globalThis && globalThis.__nightDouyin)
    || (typeof window !== 'undefined' && window && window.__nightDouyin)
    || (typeof GameGlobal !== 'undefined' && GameGlobal && GameGlobal.__nightDouyin)
    || root.__nightDouyin;
  if (existing) {
    expose(existing);
    return;
  }

  function getDy() {
    if (typeof dy !== 'undefined' && dy) return dy;
    if (typeof GameGlobal !== 'undefined' && GameGlobal && GameGlobal.dy) return GameGlobal.dy;
    if (root.dy) return root.dy;
    return null;
  }

  var safeHandles = {};
  var lifecycleHandles = {};
  var touchCancelHandles = {};
  var nextHandleId = 1;
  var enteringDetail = false;

  function toPlain(value, depth) {
    if (depth > 6 || value == null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(function (item) { return toPlain(item, depth + 1); });
    var out = {};
    var keys = Object.keys(value);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k === 'toJSON') continue;
      out[k] = toPlain(value[k], depth + 1);
    }
    return out;
  }

  function safeStringify(value) {
    try {
      return JSON.stringify(value == null ? null : toPlain(value, 0));
    } catch (_err) {
      return 'null';
    }
  }

  var bridge = {
    getEnv: function () {
      var sdk = getDy();
      return safeStringify({
        hasDy: !!sdk,
        isDouyin: true,
        hasSafeArea: !!(sdk && typeof sdk.watchSafeArea === 'function'),
        hasLifecycle: !!(sdk && typeof sdk.onLifecycleChange === 'function'),
        hasEnterDetail: !!(sdk && typeof sdk.enterDetail === 'function'),
        hasArchive: !!(sdk && typeof sdk.loadArchive === 'function' && typeof sdk.saveArchive === 'function')
      });
    },

    available: function () {
      return !!getDy();
    },

    callRules: function (line) {
      if (typeof respond !== 'function') {
        return safeStringify({ error: '正式版规则未就绪' });
      }
      try {
        return String(respond(String(line || '{}')));
      } catch (err) {
        return safeStringify({ error: '规则执行失败：' + (err && err.message ? err.message : String(err)) });
      }
    },

    watchSafeArea: function (cb) {
      var sdk = getDy();
      if (!sdk || typeof sdk.watchSafeArea !== 'function') {
        try { if (cb) cb('null'); } catch (_err) {}
        return 0;
      }
      var id = nextHandleId++;
      var sub = null;
      try {
        sub = sdk.watchSafeArea(function (snap) {
          try { if (cb) cb(safeStringify(snap)); } catch (_err) {}
        });
      } catch (_err) {
        try { if (cb) cb('null'); } catch (_e) {}
        return 0;
      }
      safeHandles[id] = sub;
      return id;
    },

    unwatchSafeArea: function (id) {
      var sub = safeHandles[id];
      delete safeHandles[id];
      if (sub && typeof sub.unsubscribe === 'function') {
        try { sub.unsubscribe(); } catch (_err) {}
      }
    },

    onLifecycleChange: function (cb) {
      var sdk = getDy();
      if (!sdk || typeof sdk.onLifecycleChange !== 'function') {
        try { if (cb) cb(safeStringify({ type: 'init', visible: true, scene: 'feed' })); } catch (_err) {}
        return 0;
      }
      var id = nextHandleId++;
      var listener = function (state) {
        if (state && state.type === 'scene') enteringDetail = false;
        try { if (cb) cb(safeStringify(state || {})); } catch (_err) {}
      };
      lifecycleHandles[id] = listener;
      try {
        sdk.onLifecycleChange(listener);
      } catch (_err) {
        delete lifecycleHandles[id];
        try { if (cb) cb(safeStringify({ type: 'init', visible: true, scene: 'feed' })); } catch (_e) {}
        return 0;
      }
      return id;
    },

    offLifecycleChange: function (id) {
      var listener = lifecycleHandles[id];
      delete lifecycleHandles[id];
      var sdk = getDy();
      if (listener && sdk && typeof sdk.offLifecycleChange === 'function') {
        try { sdk.offLifecycleChange(listener); } catch (_err) {}
      }
    },

    enterDetail: function () {
      var sdk = getDy();
      if (!sdk || typeof sdk.enterDetail !== 'function') return false;
      if (enteringDetail) return true;
      enteringDetail = true;
      try {
        var result = sdk.enterDetail();
        if (result && typeof result.then === 'function') {
          result.then(
            function () { setTimeout(function () { enteringDetail = false; }, 300); },
            function () { enteringDetail = false; }
          );
        } else {
          setTimeout(function () { enteringDetail = false; }, 450);
        }
        return true;
      } catch (_err) {
        enteringDetail = false;
        return false;
      }
    },

    vibrateShort: function () {
      var sdk = getDy();
      if (!sdk || typeof sdk.vibrateShort !== 'function') return;
      try { sdk.vibrateShort({}); } catch (_err) {}
    },

    onTouchCancel: function (cb) {
      var sdk = getDy();
      if (!sdk || typeof sdk.onTouchCancel !== 'function') return 0;
      var id = nextHandleId++;
      var listener = function () {
        try { if (cb) cb(); } catch (_err) {}
      };
      touchCancelHandles[id] = listener;
      try {
        sdk.onTouchCancel(listener);
      } catch (_err) {
        delete touchCancelHandles[id];
        return 0;
      }
      return id;
    },

    offTouchCancel: function (id) {
      var listener = touchCancelHandles[id];
      delete touchCancelHandles[id];
      var sdk = getDy();
      if (listener && sdk && typeof sdk.offTouchCancel === 'function') {
        try { sdk.offTouchCancel(listener); } catch (_err) {}
      }
    },

    loadArchive: function (cb) {
      var sdk = getDy();
      if (!sdk || typeof sdk.loadArchive !== 'function') {
        try { if (cb) cb(safeStringify({ ok: false, exist: false, errMsg: 'unavailable' })); } catch (_err) {}
        return;
      }
      Promise.resolve()
        .then(function () { return sdk.loadArchive(); })
        .then(
          function (res) {
            try { if (cb) cb(safeStringify(res || { ok: false, exist: false })); } catch (_err) {}
          },
          function (err) {
            try {
              if (cb) cb(safeStringify({ ok: false, exist: false, errMsg: err && err.message ? err.message : String(err) }));
            } catch (_err) {}
          }
        );
    },

    saveArchive: function (text, cb) {
      var sdk = getDy();
      if (!sdk || typeof sdk.saveArchive !== 'function') {
        try { if (cb) cb(safeStringify({ ok: false, errMsg: 'unavailable' })); } catch (_err) {}
        return;
      }
      Promise.resolve()
        .then(function () { return sdk.saveArchive(String(text || '')); })
        .then(
          function (res) {
            try { if (cb) cb(safeStringify(res || { ok: false })); } catch (_err) {}
          },
          function (err) {
            try {
              if (cb) cb(safeStringify({ ok: false, errMsg: err && err.message ? err.message : String(err) }));
            } catch (_err) {}
          }
        );
    }
  };

  expose(bridge);
})();
