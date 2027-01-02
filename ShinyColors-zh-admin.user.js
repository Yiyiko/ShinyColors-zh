// ==UserScript==
// @name         [维护者] 偶像大师闪耀色彩 (ShinyColors) 直采与雷达
// @namespace    https://github.com/Yiyiko/ShinyColors-zh/admin
// @version      0.3.40.1-admin
// @author       Yiyiko
// @description  维护者专用脚本：新剧情雷达、卡图/剧情/语音JSON/耳语/专辑语音/游戏内公告直采到自有 R2 网关，并支持公告归档站跨页同步。普通玩家无需安装；可与正式汉化脚本共存。
// @license      MIT
// @icon         https://shinycolors.enza.fun/icon_192x192.png
// @source       https://github.com/Yiyiko/ShinyColors-zh.git
// @supportURL   https://github.com/Yiyiko/ShinyColors-zh/issues
// @downloadURL  https://Yiyiko.github.io/ShinyColors-zh/ShinyColors-zh-admin.user.js
// @updateURL    https://Yiyiko.github.io/ShinyColors-zh/ShinyColors-zh-admin.user.js
// @match        https://shinycolors.enza.fun/*
// @match        https://Yiyiko.github.io/ShinyColors-zh/notices*
// @match        https://*.283-studio.org/*
// @match        http://localhost:*/*
// @match        http://127.0.0.1:*/*
// @connect      assets.283-studio.org
// @connect      api.shinycolors.moe
// @connect      Yiyiko.github.io
// @connect      cdn.jsdelivr.net
// @connect      shinycolors.enza.fun
// @connect      *
// @grant        GM_addValueChangeListener
// @grant        GM_getValue
// @grant        GM_registerMenuCommand
// @grant        GM_removeValueChangeListener
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @inject-into  page
// @run-at       document-start
// ==/UserScript==

(function() {
	"use strict";
	var __create = Object.create;
	var __defProp = Object.defineProperty;
	var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
	var __getOwnPropNames = Object.getOwnPropertyNames;
	var __getProtoOf = Object.getPrototypeOf;
	var __hasOwnProp = Object.prototype.hasOwnProperty;
	var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
	var __copyProps = (to, from, except, desc) => {
		if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
			key = keys[i];
			if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
				get: ((k) => from[k]).bind(null, key),
				enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
			});
		}
		return to;
	};
	var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
		value: mod,
		enumerable: true
	}) : target, mod));
	function getPageWindow() {
		try {
			if (typeof unsafeWindow !== "undefined" && unsafeWindow) return unsafeWindow;
		} catch {}
		if (typeof window !== "undefined") return window;
		return globalThis;
	}
	var WEBPACK_REQUIRE_REGEX = /^function\s+\w+\((\w+)\)\{var\s+(\w+)=(\w+)\[\1\];if\(void\s+0!==\2\)return\s+\2\.exports;var\s+(\w+)=\3\[\1\]=\{id:\1,loaded:!1,exports:\{\}\};return\s+\w+\[\1\]\.call\(\4\.exports,\4,\4\.exports,\w+\),\4\.loaded=!0,\4\.exports\}$/;
	function detectAppBundle(doc) {
		const targetDoc = doc ?? (typeof document !== "undefined" ? document : void 0);
		if (!targetDoc) return null;
		const scripts = targetDoc.querySelectorAll("script[src]");
		for (const el of Array.from(scripts)) {
			const match = (el.getAttribute("src") ?? "").match(/\/?(app-[a-f0-9]+\.js)(?:\?|$)/i);
			if (match) return match[1];
		}
		return null;
	}
	function isWebpackChunkArray(value, nativeArrayPush = Array.prototype.push) {
		if (!Array.isArray(value)) return false;
		if (!Object.prototype.hasOwnProperty.call(value, "push")) return false;
		const ownPush = value.push;
		return typeof ownPush === "function" && ownPush !== Array.prototype.push && ownPush !== nativeArrayPush;
	}
	function isWebpackRequireFn(fn) {
		if (typeof fn !== "function") return false;
		try {
			const src = Function.prototype.toString.call(fn);
			return WEBPACK_REQUIRE_REGEX.test(src);
		} catch {
			return false;
		}
	}
	function scanWebpackChunkVars(globalObj) {
		const nativeArrayPush = globalObj.Array?.prototype?.push ?? Array.prototype.push;
		const found = [];
		for (const key of Object.keys(globalObj)) {
			if (key.startsWith("on") || key === "frames" || key === "window" || key === "self") continue;
			let val;
			try {
				val = globalObj[key];
			} catch {
				continue;
			}
			if (isWebpackChunkArray(val, nativeArrayPush)) found.push(key);
		}
		return found;
	}
	function installRequireCapture(options = {}) {
		const globalObj = options.globalObj ?? getPageWindow();
		const timeoutMs = options.timeoutMs ?? 3e4;
		const pollIntervalMs = options.pollIntervalMs ?? 50;
		const enableCallProxy = options.enableCallProxy ?? true;
		const callProxyDelayMs = options.callProxyDelayMs ?? 0;
		const validateRequire = options.validateRequire;
		const startedAt = Date.now();
		const nativeArrayPush = globalObj.Array?.prototype?.push ?? Array.prototype.push;
		const fnProto = globalObj.Function?.prototype ?? Function.prototype;
		let captured = null;
		let settled = false;
		let pollTimer = null;
		let callProxyTimer = null;
		let timeoutTimer = null;
		const triedChunkVars = new Set();
		const rejectedFns = new WeakSet();
		const originCall = fnProto.call;
		let callProxyActive = false;
		const restoreCallProxy = () => {
			if (callProxyTimer !== null) {
				clearTimeout(callProxyTimer);
				callProxyTimer = null;
			}
			if (callProxyActive) {
				callProxyActive = false;
				try {
					fnProto.call = originCall;
				} catch {}
			}
		};
		const cleanup = () => {
			restoreCallProxy();
			if (pollTimer !== null) {
				clearInterval(pollTimer);
				pollTimer = null;
			}
			if (timeoutTimer !== null) {
				clearTimeout(timeoutTimer);
				timeoutTimer = null;
			}
		};
		let resolveFn;
		const promise = new Promise((resolve) => {
			resolveFn = resolve;
		});
		const acceptCandidate = (req, method, chunkVar) => {
			if (settled) return false;
			if (rejectedFns.has(req)) return false;
			if (validateRequire) {
				let ok = false;
				try {
					ok = validateRequire(req);
				} catch {
					ok = false;
				}
				if (!ok) {
					if (req.m && typeof req.m === "object") rejectedFns.add(req);
					return false;
				}
			}
			finish(req, method, chunkVar);
			return true;
		};
		const finish = (req, method, chunkVar) => {
			if (settled) return;
			settled = true;
			captured = req;
			cleanup();
			resolveFn({
				require: req,
				method,
				chunkVar,
				appBundle: detectAppBundle(options.documentObj),
				elapsedMs: Date.now() - startedAt
			});
		};
		const tryInjectChunks = (method) => {
			const vars = scanWebpackChunkVars(globalObj);
			for (const key of vars) {
				if (triedChunkVars.has(key)) continue;
				triedChunkVars.add(key);
				const arr = globalObj[key];
				if (!isWebpackChunkArray(arr, nativeArrayPush)) continue;
				try {
					const chunkId = `sczh_cap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
					arr.push([
						[chunkId],
						{},
						(req) => {
							if (typeof req === "function" && !settled) acceptCandidate(req, method, key);
						}
					]);
					if (settled) return true;
				} catch {}
			}
			return settled;
		};
		const activateCallProxy = () => {
			if (settled || callProxyActive) return;
			const reflectApply = Reflect.apply;
			try {
				callProxyActive = true;
				fnProto.call = function(_thisArg, _a1, _a2, a3) {
					if (!settled && typeof a3 === "function" && !rejectedFns.has(a3)) {
						if (isWebpackRequireFn(a3)) acceptCandidate(a3, "call-proxy", null);
						else rejectedFns.add(a3);
					}
					return reflectApply(originCall, this, arguments);
				};
			} catch {
				callProxyActive = false;
			}
		};
		if (tryInjectChunks("chunk-existing")) return {
			promise,
			getCurrent: () => captured,
			cleanup
		};
		pollTimer = setInterval(() => {
			if (settled) {
				cleanup();
				return;
			}
			tryInjectChunks("chunk-poll");
		}, pollIntervalMs);
		if (enableCallProxy) {
			if (callProxyDelayMs <= 0) activateCallProxy();
			else callProxyTimer = setTimeout(() => {
				callProxyTimer = null;
				activateCallProxy();
			}, callProxyDelayMs);
		}
		timeoutTimer = setTimeout(() => {
			if (!settled) finish(null, "timeout", null);
		}, timeoutMs);
		return {
			promise,
			getCurrent: () => captured,
			cleanup
		};
	}
	var DB_NAME = "sczh-cache-v1";
	var STORE_NAME = "entries";
	var MemoryCache = class {
		store = new Map();
		async get(key) {
			return this.store.get(key) ?? null;
		}
		async set(key, hash, value) {
			this.store.set(key, {
				key,
				hash,
				value,
				updatedAt: Date.now()
			});
		}
		async delete(key) {
			this.store.delete(key);
		}
		async clear() {
			this.store.clear();
		}
	};
	var IndexedDbCache = class {
		dbName;
		dbPromise = null;
		fallback = new MemoryCache();
		constructor(dbName = DB_NAME) {
			this.dbName = dbName;
		}
		open() {
			if (typeof indexedDB === "undefined") return null;
			if (!this.dbPromise) this.dbPromise = new Promise((resolve, reject) => {
				const req = indexedDB.open(this.dbName, 1);
				req.onupgradeneeded = () => {
					const db = req.result;
					if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: "key" });
				};
				req.onsuccess = () => resolve(req.result);
				req.onerror = () => reject(req.error);
			});
			return this.dbPromise;
		}
		async get(key) {
			const dbP = this.open();
			if (!dbP) return this.fallback.get(key);
			try {
				const db = await dbP;
				return await new Promise((resolve, reject) => {
					const req = db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(key);
					req.onsuccess = () => resolve(req.result ?? null);
					req.onerror = () => reject(req.error);
				});
			} catch {
				return this.fallback.get(key);
			}
		}
		async set(key, hash, value) {
			const entry = {
				key,
				hash,
				value,
				updatedAt: Date.now()
			};
			const dbP = this.open();
			if (!dbP) return this.fallback.set(key, hash, value);
			try {
				const db = await dbP;
				await new Promise((resolve, reject) => {
					const tx = db.transaction(STORE_NAME, "readwrite");
					tx.objectStore(STORE_NAME).put(entry);
					tx.oncomplete = () => resolve();
					tx.onerror = () => reject(tx.error);
				});
			} catch {
				await this.fallback.set(key, hash, value);
			}
		}
		async delete(key) {
			const dbP = this.open();
			if (!dbP) return this.fallback.delete(key);
			try {
				const db = await dbP;
				await new Promise((resolve, reject) => {
					const tx = db.transaction(STORE_NAME, "readwrite");
					tx.objectStore(STORE_NAME).delete(key);
					tx.oncomplete = () => resolve();
					tx.onerror = () => reject(tx.error);
				});
			} catch {
				await this.fallback.delete(key);
			}
		}
		async clear() {
			await this.fallback.clear();
			const dbP = this.open();
			if (!dbP) return;
			try {
				const db = await dbP;
				await new Promise((resolve, reject) => {
					const tx = db.transaction(STORE_NAME, "readwrite");
					tx.objectStore(STORE_NAME).clear();
					tx.oncomplete = () => resolve();
					tx.onerror = () => reject(tx.error);
				});
			} catch {}
		}
	};
	var import_papaparse_min = __toESM(__commonJSMin(((exports, module, this$1) => {
		var define;
		((e, t) => {
			"function" == typeof define && define.amd ? define([], t) : "object" == typeof module && "undefined" != typeof exports ? module.exports = t() : e.Papa = t();
		})(this$1, function r() {
			var n = "undefined" != typeof self ? self : "undefined" != typeof window ? window : void 0 !== n ? n : {};
			var s = !n.document && !!n.postMessage, a = n.IS_PAPA_WORKER || !1, o = {}, h = 0, w = {};
			function q(e) {
				return 65279 === e.charCodeAt(0) ? e.slice(1) : e;
			}
			function u(e) {
				this._handle = null, this._finished = !1, this._completed = !1, this._halted = !1, this._input = null, this._baseIndex = 0, this._partialLine = "", this._rowCount = 0, this._start = 0, this._nextChunk = null, this.isFirstChunk = !0, this._completeResults = {
					data: [],
					errors: [],
					meta: {}
				}, function(e) {
					var t = E(e);
					t.chunkSize = parseInt(t.chunkSize), e.step || e.chunk || (t.chunkSize = null);
					this._handle = new i(t), (this._handle.streamer = this)._config = t;
				}.call(this, e), this.parseChunk = function(t, e) {
					var i = parseInt(this._config.skipFirstNLines) || 0;
					if (this.isFirstChunk && 0 < i) {
						let e = this._config.newline;
						e || (r = this._config.quoteChar || "\"", e = this._handle.guessLineEndings(t, r)), t = [...t.split(e).slice(i)].join(e);
					}
					this.isFirstChunk && U(this._config.beforeFirstChunk) && void 0 !== (r = this._config.beforeFirstChunk(t)) && (t = r), this.isFirstChunk = !1, this._halted = !1;
					var i = this._partialLine + t, r = (this._partialLine = "", this._handle.parse(i, this._baseIndex, !this._finished));
					if (!this._handle.paused() && !this._handle.aborted()) {
						t = r.meta.cursor, i = (this._finished || (this._partialLine = i.substring(t - this._baseIndex), this._baseIndex = t), r && r.data && (this._rowCount += r.data.length), this._finished || this._config.preview && this._rowCount >= this._config.preview);
						if (a) n.postMessage({
							results: r,
							workerId: w.WORKER_ID,
							finished: i
						});
						else if (U(this._config.chunk) && !e) {
							if (this._config.chunk(r, this._handle), this._handle.paused() || this._handle.aborted()) return void (this._halted = !0);
							this._completeResults = r = void 0;
						}
						return this._config.step || this._config.chunk || (this._completeResults.data = this._completeResults.data.concat(r.data), this._completeResults.errors = this._completeResults.errors.concat(r.errors), this._completeResults.meta = r.meta), this._completed || !i || !U(this._config.complete) || r && r.meta.aborted || (this._config.complete(this._completeResults, this._input), this._completed = !0), i || r && r.meta.paused || this._nextChunk(), r;
					}
					this._halted = !0;
				}, this._sendError = function(e) {
					U(this._config.error) ? this._config.error(e) : a && this._config.error && n.postMessage({
						workerId: w.WORKER_ID,
						error: e,
						finished: !1
					});
				};
			}
			function d(e) {
				var r;
				(e = e || {}).chunkSize || (e.chunkSize = w.RemoteChunkSize), u.call(this, e), this._nextChunk = s ? function() {
					this._readChunk(), this._chunkLoaded();
				} : function() {
					this._readChunk();
				}, this.stream = function(e) {
					this._input = e, this._nextChunk();
				}, this._readChunk = function() {
					if (this._finished) this._chunkLoaded();
					else {
						if (r = new XMLHttpRequest(), this._config.withCredentials && (r.withCredentials = this._config.withCredentials), s || (r.onload = m(this._chunkLoaded, this), r.onerror = m(this._chunkError, this)), r.ontimeout = m(this._chunkTimeout, this), r.open(this._config.downloadRequestBody ? "POST" : "GET", this._input, !s), this._config.downloadTimeout && !s && (r.timeout = this._config.downloadTimeout), this._config.downloadRequestHeaders) {
							var e, t = this._config.downloadRequestHeaders;
							for (e in t) r.setRequestHeader(e, t[e]);
						}
						var i;
						this._config.chunkSize && (i = this._start + this._config.chunkSize - 1, r.setRequestHeader("Range", "bytes=" + this._start + "-" + i));
						try {
							r.send(this._config.downloadRequestBody);
						} catch (e) {
							this._chunkError(e.message);
						}
						s && 0 === r.status && this._chunkError();
					}
				}, this._chunkLoaded = function() {
					4 === r.readyState && (r.status < 200 || 400 <= r.status ? this._chunkError() : (this._start += this._config.chunkSize || r.responseText.length, this._finished = !this._config.chunkSize || this._start >= ((e) => null !== (e = e.getResponseHeader("Content-Range")) ? parseInt(e.substring(e.lastIndexOf("/") + 1)) : -1)(r), this.parseChunk(r.responseText)));
				}, this._chunkError = function(e) {
					e = r.statusText || e;
					this._sendError(new Error(e));
				}, this._chunkTimeout = function() {
					this._chunkError("Request timed out after " + this._config.downloadTimeout + "ms");
				};
			}
			function l(e) {
				(e = e || {}).chunkSize || (e.chunkSize = w.LocalChunkSize), u.call(this, e);
				var i, r, n = "undefined" != typeof FileReader;
				this.stream = function(e) {
					this._input = e, r = e.slice || e.webkitSlice || e.mozSlice, n ? ((i = new FileReader()).onload = m(this._chunkLoaded, this), i.onerror = m(this._chunkError, this)) : i = new FileReaderSync(), this._nextChunk();
				}, this._nextChunk = function() {
					this._finished || this._config.preview && !(this._rowCount < this._config.preview) || this._readChunk();
				}, this._readChunk = function() {
					var e = this._input, t = (this._config.chunkSize && (t = Math.min(this._start + this._config.chunkSize, this._input.size), e = r.call(e, this._start, t)), i.readAsText(e, this._config.encoding));
					n || this._chunkLoaded({ target: { result: t } });
				}, this._chunkLoaded = function(e) {
					this._start += this._config.chunkSize, this._finished = !this._config.chunkSize || this._start >= this._input.size, this.parseChunk(e.target.result);
				}, this._chunkError = function() {
					this._sendError(i.error);
				};
			}
			function f(e) {
				var i;
				u.call(this, e = e || {}), this.stream = function(e) {
					return i = e, this._nextChunk();
				}, this._nextChunk = function() {
					var e, t;
					if (!this._finished) return e = this._config.chunkSize, i = e ? (t = i.substring(0, e), i.substring(e)) : (t = i, ""), this._finished = !i, this.parseChunk(t);
				};
			}
			function c(e) {
				u.call(this, e = e || {});
				var t = [], i = !0, r = !1;
				this.pause = function() {
					u.prototype.pause.apply(this, arguments), this._input.pause();
				}, this.resume = function() {
					u.prototype.resume.apply(this, arguments), this._input.resume();
				}, this.stream = function(e) {
					this._input = e, this._input.on("data", this._streamData), this._input.on("end", this._streamEnd), this._input.on("error", this._streamError);
				}, this._checkIsFinished = function() {
					r && 1 === t.length && (this._finished = !0);
				}, this._nextChunk = function() {
					this._checkIsFinished(), t.length ? this.parseChunk(t.shift()) : i = !0;
				}, this._streamData = m(function(e) {
					try {
						t.push("string" == typeof e ? e : e.toString(this._config.encoding)), i && (i = !1, this._checkIsFinished(), this.parseChunk(t.shift()));
					} catch (e) {
						this._streamError(e);
					}
				}, this), this._streamError = m(function(e) {
					this._streamCleanUp(), this._sendError(e);
				}, this), this._streamEnd = m(function() {
					this._streamCleanUp(), r = !0, this._streamData("");
				}, this), this._streamCleanUp = m(function() {
					this._input.removeListener("data", this._streamData), this._input.removeListener("end", this._streamEnd), this._input.removeListener("error", this._streamError);
				}, this);
			}
			function i(m) {
				var n, s, a, t, o = Math.pow(2, 53), h = -o, u = /^\s*-?(\d+\.?|\.\d+|\d+\.\d+)([eE][-+]?\d+)?\s*$/, d = /^((\d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d\.\d+([+-][0-2]\d:[0-5]\d|Z))|(\d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d([+-][0-2]\d:[0-5]\d|Z))|(\d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d([+-][0-2]\d:[0-5]\d|Z)))$/, i = this, r = 0, l = 0, f = !1, e = !1, c = [], p = {
					data: [],
					errors: [],
					meta: {}
				};
				function y(e) {
					return "greedy" === m.skipEmptyLines ? "" === e.join("").trim() : 1 === e.length && 0 === e[0].length;
				}
				function _() {
					if (p && a && (k("Delimiter", "UndetectableDelimiter", "Unable to auto-detect delimiting character; defaulted to '" + w.DefaultDelimiter + "'"), a = !1), m.skipEmptyLines && (p.data = p.data.filter(function(e) {
						return !y(e);
					})), g()) {
						if (p) if (Array.isArray(p.data[0])) {
							for (var e = 0; g() && e < p.data.length; e++) p.data[e].forEach(t);
							p.data.splice(0, 1);
						} else p.data.forEach(t);
						function t(e) {
							c.push(e);
						}
					}
					function i(e, t) {
						for (var i = m.header ? {} : [], r = 0; r < e.length; r++) {
							var n = r, s = e[r], s = ((e, t) => ((e) => (m.dynamicTypingFunction && void 0 === m.dynamicTyping[e] && (m.dynamicTyping[e] = m.dynamicTypingFunction(e)), !0 === (m.dynamicTyping[e] || m.dynamicTyping)))(e) ? "true" === t || "TRUE" === t || "false" !== t && "FALSE" !== t && (((e) => {
								if (u.test(e)) {
									e = parseFloat(e);
									if (h < e && e < o) return 1;
								}
							})(t) ? parseFloat(t) : d.test(t) ? new Date(t) : "" === t ? null : t) : t)(n = m.header ? r >= c.length ? "__parsed_extra" : c[r] : n, s = m.transform ? m.transform(s, n) : s);
							"__parsed_extra" === n ? (i[n] = i[n] || [], i[n].push(s)) : i[n] = s;
						}
						return m.header && (r > c.length ? k("FieldMismatch", "TooManyFields", "Too many fields: expected " + c.length + " fields but parsed " + r, l + t) : r < c.length && k("FieldMismatch", "TooFewFields", "Too few fields: expected " + c.length + " fields but parsed " + r, l + t)), i;
					}
					var r;
					p && (m.header || m.dynamicTyping || m.transform) && (r = 1, !p.data.length || Array.isArray(p.data[0]) ? (p.data = p.data.map(i), r = p.data.length) : p.data = i(p.data, 0), m.header && p.meta && (p.meta.fields = c), l += r);
				}
				function g() {
					return m.header && 0 === c.length;
				}
				function k(e, t, i, r) {
					e = {
						type: e,
						code: t,
						message: i
					};
					void 0 !== r && (e.row = r), p.errors.push(e);
				}
				U(m.step) && (t = m.step, m.step = function(e) {
					p = e, g() ? _() : (_(), 0 !== p.data.length && (r += e.data.length, m.preview && r > m.preview ? s.abort() : (p.data = p.data[0], t(p, i))));
				}), this.parse = function(e, t, i) {
					var r = m.quoteChar || "\"", r = (m.newline || (m.newline = this.guessLineEndings(e, r)), a = !1, m.delimiter ? U(m.delimiter) && (m.delimiter = m.delimiter(e), p.meta.delimiter = m.delimiter) : ((r = ((e, t, i, r, n) => {
						var s, a, o, h;
						n = n || [
							",",
							"	",
							"|",
							";",
							w.RECORD_SEP,
							w.UNIT_SEP
						];
						for (var u = 0; u < n.length; u++) {
							for (var d, l = n[u], f = 0, c = 0, p = 0, _ = (o = void 0, new b({
								comments: r,
								delimiter: l,
								newline: t,
								preview: 10
							}).parse(e)), g = 0; g < _.data.length; g++) i && y(_.data[g]) ? p++ : (d = _.data[g].length, c += d, void 0 === o ? o = d : 0 < d && (f += Math.abs(d - o), o = d));
							0 < _.data.length && (c /= _.data.length - p), 1.99 < c && (void 0 === a || f < a || f === a && h < c) && (a = f, s = l, h = c);
						}
						return {
							successful: !!(m.delimiter = s),
							bestDelimiter: s
						};
					})(e, m.newline, m.skipEmptyLines, m.comments, m.delimitersToGuess)).successful ? m.delimiter = r.bestDelimiter : (a = !0, m.delimiter = w.DefaultDelimiter), p.meta.delimiter = m.delimiter), E(m));
					return r.header = g(), m.preview && m.header && r.preview++, n = e, s = new b(r), p = s.parse(n, t, i), _(), f ? { meta: { paused: !0 } } : p || { meta: { paused: !1 } };
				}, this.paused = function() {
					return f;
				}, this.pause = function() {
					f = !0, s.abort(), n = U(m.chunk) ? "" : n.substring(s.getCharIndex());
				}, this.resume = function() {
					i.streamer._halted ? (f = !1, i.streamer.parseChunk(n, !0)) : setTimeout(i.resume, 3);
				}, this.aborted = function() {
					return e;
				}, this.abort = function() {
					e = !0, s.abort(), p.meta.aborted = !0, U(m.complete) && m.complete(p), n = "";
				}, this.guessLineEndings = function(e, t) {
					e = e.substring(0, 1048576);
					var t = new RegExp(P(t) + "([^]*?)" + P(t), "gm"), i = (e = e.replace(t, "")).split("\r"), t = e.split("\n"), e = 1 < t.length && t[0].length < i[0].length;
					if (1 === i.length || e) return "\n";
					for (var r = 0, n = 0; n < i.length; n++) "\n" === i[n][0] && r++;
					return r >= i.length / 2 ? "\r\n" : "\r";
				};
			}
			function P(e) {
				return e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
			}
			function b(C) {
				var S = (C = C || {}).delimiter, O = C.newline, x = C.comments, T = C.step, I = C.preview, A = C.fastMode, D = null, L = !1, F = null == C.quoteChar ? "\"" : C.quoteChar, z = F;
				if (void 0 !== C.escapeChar && (z = C.escapeChar), ("string" != typeof S || -1 < w.BAD_DELIMITERS.indexOf(S)) && (S = ","), x === S) throw new Error("Comment character same as delimiter");
				!0 === x ? x = "#" : ("string" != typeof x || -1 < w.BAD_DELIMITERS.indexOf(x)) && (x = !1), "\n" !== O && "\r" !== O && "\r\n" !== O && (O = "\n");
				var M = 0, j = !1;
				this.parse = function(i, t, r) {
					if ("string" != typeof i) throw new Error("Input must be a string");
					var n = i.length, e = S.length, s = O.length, a = x.length, o = U(T), h = [], u = [], d = [], l = M = 0;
					if (!i) return v();
					if (A || !1 !== A && -1 === i.indexOf(F)) {
						for (var f = i.split(O), c = 0; c < f.length; c++) {
							if (d = f[c], M += d.length, c !== f.length - 1) M += O.length;
							else if (r) return v();
							if (!x || d.substring(0, a) !== x) {
								if (o) {
									if (h = [], k(d.split(S)), R(), j) return v();
								} else k(d.split(S));
								if (I && I <= c) return h = h.slice(0, I), v(!0);
							}
						}
						return v();
					}
					for (var p = i.indexOf(S, M), _ = i.indexOf(O, M), g = new RegExp(P(z) + P(F), "g"), m = i.indexOf(F, M);;) if (i[M] === F) for (m = M, M++;;) {
						if (-1 === (m = i.indexOf(F, m + 1))) return r || u.push({
							type: "Quotes",
							code: "MissingQuotes",
							message: "Quoted field unterminated",
							row: h.length,
							index: M
						}), b();
						if (m === n - 1) return b(i.substring(M, m).replace(g, F));
						if (F === z && i[m + 1] === z) m++;
						else if (F === z || 0 === m || i[m - 1] !== z) {
							-1 !== p && p < m + 1 && (p = i.indexOf(S, m + 1));
							var y = w(-1 === (_ = -1 !== _ && _ < m + 1 ? i.indexOf(O, m + 1) : _) ? p : Math.min(p, _));
							if (i.substr(m + 1 + y, e) === S) {
								d.push(i.substring(M, m).replace(g, F)), i[M = m + 1 + y + e] !== F && (m = i.indexOf(F, M)), -1 !== p && p < M && (p = i.indexOf(S, M)), -1 !== _ && _ < M && (_ = i.indexOf(O, M));
								break;
							}
							y = w(_);
							if (i.substring(m + 1 + y, m + 1 + y + s) === O) {
								if (d.push(i.substring(M, m).replace(g, F)), E(m + 1 + y + s), -1 !== p && p < M && (p = i.indexOf(S, M)), m = i.indexOf(F, M), o && (R(), j)) return v();
								if (I && h.length >= I) return v(!0);
								break;
							}
							u.push({
								type: "Quotes",
								code: "InvalidQuotes",
								message: "Trailing quote on quoted field is malformed",
								row: h.length,
								index: M
							}), m++;
						}
					}
					else if (x && 0 === d.length && i.substring(M, M + a) === x) {
						if (-1 === _) return v();
						M = _ + s, _ = i.indexOf(O, M), -1 !== p && p < M && (p = i.indexOf(S, M));
					} else if (-1 !== p && (p < _ || -1 === _)) d.push(i.substring(M, p)), M = p + e, p = i.indexOf(S, M);
					else {
						if (-1 === _) break;
						if (d.push(i.substring(M, _)), E(_ + s), o && (R(), j)) return v();
						if (I && h.length >= I) return v(!0);
					}
					return b();
					function k(e) {
						h.push(e), l = M;
					}
					function w(e) {
						var t = 0;
						return t = -1 !== e && (e = i.substring(m + 1, e)) && "" === e.trim() ? e.length : t;
					}
					function b(e) {
						return r || (void 0 === e && (e = i.substring(M)), d.push(e), M = n, k(d), o && R()), v();
					}
					function E(e) {
						M = e, k(d), d = [], _ = i.indexOf(O, M);
					}
					function v(e) {
						if (C.header && !t && h.length && !L) {
							var s = h[0], a = Object.create(null), o = new Set(s);
							let n = !1;
							for (let r = 0; r < s.length; r++) {
								let i = q(s[r]);
								if (a[i = U(C.transformHeader) ? C.transformHeader(i, r) : i]) {
									let e, t = a[i];
									for (; e = i + "_" + t, t++, o.has(e););
									o.add(e), s[r] = e, a[i]++, n = !0, (D = null === D ? {} : D)[e] = i;
								} else a[i] = 1, s[r] = i;
								o.add(i);
							}
							n && console.warn("Duplicate headers found and renamed."), L = !0;
						}
						return {
							data: h,
							errors: u,
							meta: {
								delimiter: S,
								linebreak: O,
								aborted: j,
								truncated: !!e,
								cursor: l + (t || 0),
								renamedHeaders: D
							}
						};
					}
					function R() {
						T(v()), h = [], u = [];
					}
				}, this.abort = function() {
					j = !0;
				}, this.getCharIndex = function() {
					return M;
				};
			}
			function p(e) {
				var t = e.data, i = o[t.workerId], r = !1;
				if (t.error) i.userError(t.error, t.file);
				else if (t.results && t.results.data) {
					var n = {
						abort: function() {
							r = !0, _(t.workerId, {
								data: [],
								errors: [],
								meta: { aborted: !0 }
							});
						},
						pause: g,
						resume: g
					};
					if (U(i.userStep)) {
						for (var s = 0; s < t.results.data.length && (i.userStep({
							data: t.results.data[s],
							errors: t.results.errors,
							meta: t.results.meta
						}, n), !r); s++);
						delete t.results;
					} else U(i.userChunk) && (i.userChunk(t.results, n, t.file), delete t.results);
				}
				t.finished && !r && _(t.workerId, t.results);
			}
			function _(e, t) {
				var i = o[e];
				U(i.userComplete) && i.userComplete(t), i.terminate(), delete o[e];
			}
			function g() {
				throw new Error("Not implemented.");
			}
			function E(e) {
				if ("object" != typeof e || null === e) return e;
				var t, i = Array.isArray(e) ? [] : {};
				for (t in e) i[t] = E(e[t]);
				return i;
			}
			function m(e, t) {
				return function() {
					e.apply(t, arguments);
				};
			}
			function U(e) {
				return "function" == typeof e;
			}
			return w.parse = function(e, t) {
				var i = (t = t || {}).dynamicTyping || !1;
				U(i) && (t.dynamicTypingFunction = i, i = {});
				if (t.dynamicTyping = i, t.transform = !!U(t.transform) && t.transform, void 0 !== t.downloadTimeout) {
					var i = parseInt(t.downloadTimeout);
					if (isNaN(i)) throw new Error("Config downloadTimeout value (" + t.downloadTimeout + ") not parsable by parseInt(val).");
					t.downloadTimeout = i;
				}
				if (!t.worker || !w.WORKERS_SUPPORTED) return i = null, w.NODE_STREAM_INPUT, "string" == typeof e ? (e = q(e), i = new (t.download ? d : f)(t)) : !0 === e.readable && U(e.read) && U(e.on) ? i = new c(t) : (n.File && e instanceof File || e instanceof Object) && (i = new l(t)), i.stream(e);
				(i = (() => {
					var e;
					return !!w.WORKERS_SUPPORTED && (e = (() => {
						var e = n.URL || n.webkitURL || null, t = r.toString();
						return w.BLOB_URL || (w.BLOB_URL = e.createObjectURL(new Blob([
							"var global = (function() { if (typeof self !== 'undefined') { return self; } if (typeof window !== 'undefined') { return window; } if (typeof global !== 'undefined') { return global; } return {}; })(); global.IS_PAPA_WORKER=true; ",
							"(",
							t,
							")();"
						], { type: "text/javascript" })));
					})(), (e = new n.Worker(e)).onmessage = p, e.id = h++, o[e.id] = e);
				})()).userStep = t.step, i.userChunk = t.chunk, i.userComplete = t.complete, i.userError = t.error, t.step = U(t.step), t.chunk = U(t.chunk), t.complete = U(t.complete), t.error = U(t.error), delete t.worker, i.postMessage({
					input: e,
					config: t,
					workerId: i.id
				});
			}, w.unparse = function(e, t) {
				var s = !1, g = !0, m = ",", y = "\r\n", a = "\"", o = a + a, i = !1, r = null, h = !1, u = ((() => {
					if ("object" == typeof t) {
						if ("string" != typeof t.delimiter || w.BAD_DELIMITERS.filter(function(e) {
							return -1 !== t.delimiter.indexOf(e);
						}).length || (m = t.delimiter), "boolean" != typeof t.quotes && "function" != typeof t.quotes && !Array.isArray(t.quotes) || (s = t.quotes), "boolean" != typeof t.skipEmptyLines && "string" != typeof t.skipEmptyLines || (i = t.skipEmptyLines), "string" == typeof t.newline && (y = t.newline), "string" == typeof t.quoteChar && (a = t.quoteChar, o = a + a), "boolean" == typeof t.header && (g = t.header), Array.isArray(t.columns)) {
							if (0 === t.columns.length) throw new Error("Option columns is empty");
							r = t.columns;
						}
						void 0 !== t.escapeChar && (o = t.escapeChar + a), t.escapeFormulae instanceof RegExp ? h = t.escapeFormulae : "boolean" == typeof t.escapeFormulae && t.escapeFormulae && (h = /^[=+\-@\t\r].*$/);
					}
				})(), new RegExp(P(a), "g"));
				"string" == typeof e && (e = JSON.parse(e));
				if (Array.isArray(e)) {
					if (!e.length) return n(r, e, i);
					if (Array.isArray(e[0])) return n(null, e, i);
					if ("object" == typeof e[0]) return n(r || Object.keys(e[0]), e, i);
				} else if ("object" == typeof e) return "string" == typeof e.data && (e.data = JSON.parse(e.data)), Array.isArray(e.data) && (e.fields || (e.fields = e.meta && e.meta.fields || r), e.fields || (e.fields = Array.isArray(e.data[0]) ? e.fields : "object" == typeof e.data[0] ? Object.keys(e.data[0]) : []), Array.isArray(e.data[0]) || "object" == typeof e.data[0] || (e.data = [e.data])), n(e.fields || [], e.data || [], i);
				throw new Error("Unable to serialize unrecognized input");
				function n(e, t, i) {
					var r = "", n = ("string" == typeof e && (e = JSON.parse(e)), "string" == typeof t && (t = JSON.parse(t)), Array.isArray(e) && 0 < e.length), s = !Array.isArray(t[0]);
					if (n && g) {
						for (var a = 0; a < e.length; a++) 0 < a && (r += m), r += k(e[a], a);
						0 < t.length && (r += y);
					}
					for (var o = 0; o < t.length; o++) {
						var h = (n ? e : t[o]).length, u = !1, d = n ? 0 === Object.keys(t[o]).length : 0 === t[o].length;
						if (i && !n && (u = "greedy" === i ? "" === t[o].join("").trim() : 1 === t[o].length && (null == t[o][0] || 0 === t[o][0].length)), "greedy" === i && n) {
							for (var l = [], f = 0; f < h; f++) {
								var c = s ? e[f] : f;
								l.push(t[o][c]);
							}
							u = "" === l.join("").trim();
						}
						if (!u) {
							for (var p = 0; p < h; p++) {
								0 < p && !d && (r += m);
								var _ = n && s ? e[p] : p;
								r += k(t[o][_], p);
							}
							o < t.length - 1 && (!i || 0 < h && !d) && (r += y);
						}
					}
					return r;
				}
				function k(e, t) {
					var i, r, n;
					return null == e ? "" : e.constructor === Date ? isNaN(e.getTime()) ? "" : e.toISOString() : (n = !1, i = e.toString(), h && "number" != typeof e && "bigint" != typeof e && "boolean" != typeof e && h.test(i) && (e = i = "'" + i, n = !0), r = i.replace(u, o), (n = n || !0 === s || "function" == typeof s && s(e, t) || Array.isArray(s) && s[t] || ((e, t) => {
						for (var i = 0; i < t.length; i++) if (-1 < e.indexOf(t[i])) return !0;
						return !1;
					})(r, w.BAD_DELIMITERS) || -1 < r.indexOf(m) || -1 < i.indexOf(a) || " " === r.charAt(0) || " " === r.charAt(r.length - 1)) ? a + r + a : r);
				}
			}, w.RECORD_SEP = String.fromCharCode(30), w.UNIT_SEP = String.fromCharCode(31), w.BYTE_ORDER_MARK = "﻿", w.BAD_DELIMITERS = [
				"\r",
				"\n",
				"\"",
				w.BYTE_ORDER_MARK
			], w.WORKERS_SUPPORTED = !s && !!n.Worker, w.NODE_STREAM_INPUT = 1, w.LocalChunkSize = 0xa00000, w.RemoteChunkSize = 5242880, w.DefaultDelimiter = ",", w.Parser = b, w.ParserHandle = i, w.NetworkStreamer = d, w.FileStreamer = l, w.StringStreamer = f, w.ReadableStreamStreamer = c, a && (n.onmessage = function(e) {
				e = e.data;
				void 0 === w.WORKER_ID && e && (w.WORKER_ID = e.workerId);
				"string" == typeof e.input ? n.postMessage({
					workerId: w.WORKER_ID,
					results: w.parse(e.input, e.config),
					finished: !0
				}) : (n.File && e.input instanceof File || e.input instanceof Object) && (e = w.parse(e.input, e.config)) && n.postMessage({
					workerId: w.WORKER_ID,
					results: e,
					finished: !0
				});
			}), (d.prototype = Object.create(u.prototype)).constructor = d, (l.prototype = Object.create(u.prototype)).constructor = l, (f.prototype = Object.create(f.prototype)).constructor = f, (c.prototype = Object.create(u.prototype)).constructor = c, w;
		});
	}))(), 1);
	function trimSpaces(str) {
		if (!str) return "";
		return str.replace(/^[ ]+|[ ]+$/g, "");
	}
	function decodeCsvNewlines(str, preserveDouble = false) {
		const decoded = trimSpaces(str).replace(/(\\r)?\\n/g, "\n").replace(/\\r/g, "\n");
		return preserveDouble ? decoded : decoded.replace(/\n{2,}/g, "\n");
	}
	function encodeCsvNewlines(str) {
		if (!str) return "";
		return str.replace(/\r?\n/g, "\\n").replace(/\r/g, "\\n");
	}
	function normalizeLookupText(str) {
		return trimSpaces(str).normalize("NFC").replace(/\r\n?/g, "\n").replace(/\n{2,}/g, "\n");
	}
	function normalizeStoryPunctKey(str) {
		return normalizeLookupText(str).replace(/[\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 65248)).replace(/[─—―]{2,}/g, "──").replace(/…{2,}/g, "……");
	}
	function stripBom(text) {
		return text.charCodeAt(0) === 65279 ? text.slice(1) : text;
	}
	function normalizeStoryPath(rawPath) {
		return rawPath.trim().replace(/^\/+/, "").replace(/^assets\/json\//, "");
	}
	function isZeroPlaceholderId(id) {
		return !id || /^0+$/.test(id.trim());
	}
	function createUniqueStoryIdGenerator() {
		const counts = new Map();
		return (rawId) => {
			const id = rawId ? String(rawId).trim() : "";
			if (id && !isZeroPlaceholderId(id) && id !== "select") {
				if (counts.has(id)) {
					const count = counts.get(id);
					counts.set(id, count + 1);
					return `${id}-${count}`;
				}
				counts.set(id, 0);
			}
			return id;
		};
	}
	function parseStoryCsv(csvText) {
		const clean = stripBom(csvText);
		const parsed = import_papaparse_min.default.parse(clean, {
			header: true,
			skipEmptyLines: true
		});
		const byId = new Map();
		const byText = new Map();
		const byCanonText = new Map();
		const bySelect = new Map();
		const textCounts = new Map();
		const canonCounts = new Map();
		const nextId = createUniqueStoryIdGenerator();
		let infoPath = null;
		let translator = "";
		let rowCount = 0;
		for (const row of parsed.data) {
			const rawId = trimSpaces(row.id);
			const rawName = trimSpaces(row.name);
			const rawText = row.text ?? "";
			const rawTrans = row.trans ?? "";
			if (rawId === "info") {
				if (rawName) infoPath = normalizeStoryPath(rawName);
				continue;
			}
			if (rawId === "译者" || rawId === "translator") {
				if (rawName) translator = rawName;
				continue;
			}
			const normText = normalizeLookupText(decodeCsvNewlines(rawText, false));
			const trans = decodeCsvNewlines(rawTrans, true);
			if (rawId === "select") {
				rowCount += 1;
				if (normText && trans) bySelect.set(normText, trans);
				continue;
			}
			if (!normText && !rawId) continue;
			rowCount += 1;
			if (!trans) continue;
			if (!isZeroPlaceholderId(rawId)) {
				const uniqueId = nextId(rawId);
				byId.set(uniqueId, trans);
			}
			if (normText) {
				const occ = textCounts.get(normText) ?? 0;
				textCounts.set(normText, occ + 1);
				if (occ === 0) byText.set(normText, trans);
				byText.set(`${normText}#${occ}`, trans);
				const canonText = normalizeStoryPunctKey(normText);
				const canonOcc = canonCounts.get(canonText) ?? 0;
				canonCounts.set(canonText, canonOcc + 1);
				if (canonOcc === 0) byCanonText.set(canonText, trans);
				byCanonText.set(`${canonText}#${canonOcc}`, trans);
			}
		}
		const isAI = /^AI(?:\(|$|\s)/i.test(translator);
		return {
			infoPath,
			translator,
			isAI,
			byId,
			byText,
			byCanonText,
			bySelect,
			rowCount
		};
	}
	function parseKeyValueCsv(csvText, keyField = "text", valueField = "trans", options = {}) {
		const clean = stripBom(csvText);
		const decode = options.decodeNewlines ?? true;
		const parsed = import_papaparse_min.default.parse(clean, {
			header: true,
			skipEmptyLines: true
		});
		const map = new Map();
		for (const row of parsed.data) {
			const rawKey = row[keyField];
			const rawVal = row[valueField];
			if (!rawKey || !rawVal) continue;
			const key = decode ? normalizeLookupText(decodeCsvNewlines(rawKey, false)) : trimSpaces(rawKey);
			const val = decode ? decodeCsvNewlines(rawVal, true) : trimSpaces(rawVal);
			if (key && val) map.set(key, val);
		}
		return map;
	}
	var APP_NAME = "ShinyColors-zh";
	var ADMIN_VERSION = "0.3.40.1-admin";
	var REPO_OWNER = "Yiyiko";
	var REPO_NAME = "ShinyColors-zh";
	var DATA_SOURCES = [`https://yiyiko.github.io/${REPO_NAME}/`, `https://cdn.jsdelivr.net/gh/${REPO_OWNER}/${REPO_NAME}@gh-pages/`];
	function joinUrl(base, relPath) {
		return `${base.endsWith("/") ? base : `${base}/`}${relPath.replace(/^\/+/, "")}`;
	}
	async function defaultTextFetcher(url, timeoutMs) {
		if (typeof GM_xmlhttpRequest === "function") return new Promise((resolve, reject) => {
			GM_xmlhttpRequest({
				method: "GET",
				url,
				timeout: timeoutMs,
				onload: (res) => {
					if (res.status >= 200 && res.status < 300) resolve(res.responseText);
					else reject(new Error(`HTTP ${res.status} for ${url}`));
				},
				onerror: () => reject(new Error(`Network error for ${url}`)),
				ontimeout: () => reject(new Error(`Timeout (${timeoutMs}ms) for ${url}`))
			});
		});
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), timeoutMs);
		try {
			const res = await fetch(url, { signal: controller.signal });
			if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
			return await res.text();
		} finally {
			clearTimeout(timer);
		}
	}
	function buildSourceList(customSource) {
		const list = [];
		if (customSource && /^https?:\/\//i.test(customSource.trim())) list.push(customSource.trim());
		for (const src of DATA_SOURCES) if (!list.includes(src)) list.push(src);
		return list;
	}
	var PREFERRED_SOURCE_STORAGE_KEY = "sczh:preferredSource:v1";
	var PREFERRED_SOURCE_TTL_MS = 216e5;
	function readPreferredSource(allowedSources) {
		try {
			if (typeof localStorage === "undefined") return null;
			const raw = localStorage.getItem(PREFERRED_SOURCE_STORAGE_KEY);
			if (!raw) return null;
			const parsed = JSON.parse(raw);
			if (typeof parsed.url === "string" && typeof parsed.savedAt === "number" && Date.now() - parsed.savedAt <= PREFERRED_SOURCE_TTL_MS && allowedSources.includes(parsed.url)) return parsed.url;
		} catch {}
		return null;
	}
	function writePreferredSource(url) {
		try {
			if (typeof localStorage === "undefined") return;
			if (!url) localStorage.removeItem(PREFERRED_SOURCE_STORAGE_KEY);
			else localStorage.setItem(PREFERRED_SOURCE_STORAGE_KEY, JSON.stringify({
				url,
				savedAt: Date.now()
			}));
		} catch {}
	}
	function firstFulfilled(promises) {
		return new Promise((resolve, reject) => {
			if (promises.length === 0) {
				reject(new Error("No data sources configured"));
				return;
			}
			const errors = new Array(promises.length);
			let settled = false;
			let remaining = promises.length;
			promises.forEach((p, idx) => {
				p.then((val) => {
					if (!settled) {
						settled = true;
						resolve(val);
					}
				}, (err) => {
					errors[idx] = err instanceof Error ? err.message : String(err);
					remaining -= 1;
					if (remaining === 0 && !settled) reject(new Error(errors.join("; ")));
				});
			});
		});
	}
	function hedgedFetch(relPath, sources, suffix, timeoutMs, hedgeDelayMs, fetcher) {
		return new Promise((resolve, reject) => {
			const errors = new Array(sources.length);
			let settled = false;
			let remaining = sources.length;
			let nextIdx = 0;
			let hedgeTimer = null;
			const clearTimer = () => {
				if (hedgeTimer !== null) {
					clearTimeout(hedgeTimer);
					hedgeTimer = null;
				}
			};
			const scheduleNext = () => {
				clearTimer();
				if (settled || nextIdx >= sources.length) return;
				hedgeTimer = setTimeout(() => {
					hedgeTimer = null;
					launchNext();
				}, hedgeDelayMs);
			};
			const launchNext = () => {
				if (settled || nextIdx >= sources.length) return;
				const idx = nextIdx++;
				const source = sources[idx];
				const url = joinUrl(source, relPath) + suffix;
				if (nextIdx < sources.length) scheduleNext();
				fetcher(url, timeoutMs).then((text) => {
					if (!settled) {
						settled = true;
						clearTimer();
						resolve({
							source,
							url,
							text
						});
					}
				}, (err) => {
					errors[idx] = `${source}: ${err instanceof Error ? err.message : String(err)}`;
					remaining -= 1;
					if (settled) return;
					if (remaining === 0) {
						clearTimer();
						reject(new Error(`All data sources failed for "${relPath}": ${errors.join("; ")}`));
						return;
					}
					if (nextIdx < sources.length) {
						clearTimer();
						launchNext();
					}
				});
			};
			launchNext();
		});
	}
	async function fetchWithFallback(relPath, options = {}) {
		const sources = options.sources ?? DATA_SOURCES;
		const timeoutMs = options.timeoutMs ?? 1e4;
		const fetcher = options.fetcher ?? defaultTextFetcher;
		const suffix = options.queryHash ? `?v=${encodeURIComponent(options.queryHash)}` : "";
		if (options.race && sources.length > 1) try {
			return await firstFulfilled(sources.map(async (source) => {
				const url = joinUrl(source, relPath) + suffix;
				try {
					return {
						source,
						url,
						text: await fetcher(url, timeoutMs)
					};
				} catch (err) {
					throw new Error(`${source}: ${err instanceof Error ? err.message : String(err)}`);
				}
			}));
		} catch (err) {
			throw new Error(`All data sources failed for "${relPath}": ${err instanceof Error ? err.message : String(err)}`);
		}
		if (options.hedgeDelayMs && options.hedgeDelayMs > 0 && sources.length > 1) return hedgedFetch(relPath, sources, suffix, timeoutMs, options.hedgeDelayMs, fetcher);
		const errors = [];
		for (const source of sources) {
			const url = joinUrl(source, relPath) + suffix;
			try {
				return {
					source,
					url,
					text: await fetcher(url, timeoutMs)
				};
			} catch (err) {
				errors.push(`${source}: ${err instanceof Error ? err.message : String(err)}`);
			}
		}
		throw new Error(`All data sources failed for "${relPath}": ${errors.join("; ")}`);
	}
	var MANIFEST_CACHE_KEY = "manifest.json";
	async function loadManifest(options) {
		const fetchRemote = async () => {
			const res = await fetchWithFallback("manifest.json", {
				sources: options.sources,
				queryHash: String(Math.floor(Date.now() / 6e4)),
				timeoutMs: options.timeoutMs,
				fetcher: options.fetcher,
				race: options.race
			});
			const manifest = JSON.parse(res.text);
			await options.cache.set(MANIFEST_CACHE_KEY, manifest.version, manifest);
			return {
				manifest,
				source: res.source,
				fromCache: false
			};
		};
		const cached = await options.cache.get(MANIFEST_CACHE_KEY).catch(() => null);
		if (cached?.value) {
			const interval = options.revalidateIntervalMs ?? 0;
			const age = Date.now() - cached.updatedAt;
			if (!(interval > 0 && age >= 0 && age < interval)) fetchRemote().then((fresh) => {
				options.onBackgroundUpdate?.(fresh);
			}).catch(() => void 0);
			return {
				manifest: cached.value,
				source: "IndexedDB (SWR cache)",
				fromCache: true
			};
		}
		return fetchRemote();
	}
	async function loadCachedTextFile(relPath, expectedHash, options) {
		const cached = await options.cache.get(relPath).catch(() => null);
		if (cached && cached.hash === expectedHash) return {
			text: cached.value,
			fromCache: true,
			source: "cache"
		};
		try {
			const res = await fetchWithFallback(relPath, {
				sources: options.sources,
				queryHash: expectedHash,
				timeoutMs: options.timeoutMs,
				fetcher: options.fetcher,
				hedgeDelayMs: options.hedgeDelayMs
			});
			await options.cache.set(relPath, expectedHash, res.text);
			return {
				text: res.text,
				fromCache: false,
				source: res.source
			};
		} catch (err) {
			if (cached && typeof cached.value === "string" && cached.value.length > 0) return {
				text: cached.value,
				fromCache: true,
				source: "cache (stale fallback)"
			};
			throw err;
		}
	}
	var NUM_RE = "([+-＋－]?[0-9０-９]{1,10}\\.?[0-9０-９]{0,4}[万億]?)";
	var PERCENT_RE = "([+-＋－]?[0-9０-９]{1,10}\\.?[0-9０-９]{0,4}?[%％])";
	var UNKNOWN_RE = "([\\s\\S]*)";
	var SEP_RE = "[\\s\\S]?";
	function escapeRegexChars(str) {
		return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	}
	function escapeTemplateLiteral(str) {
		return str.replace(/\./g, "\\.").replace(/\[/g, "\\[").replace(/\]/g, "\\]");
	}
	function restoreSpace(str) {
		return str.replace(/\u200b/g, " ");
	}
	function compileTemplateCsv(csvText, extraWordMaps = {}) {
		const clean = stripBom(csvText);
		const rows = import_papaparse_min.default.parse(clean, {
			header: true,
			skipEmptyLines: true
		}).data.filter((r) => Boolean(r?.text && r?.trans)).sort((a, b) => (b.text?.length ?? 0) - (a.text?.length ?? 0));
		const hasExplicitExpType = rows.some((r) => trimSpaces(r.type) === "exp");
		const textMap = new Map();
		const wordMap = new Map();
		const reMap = new Map();
		const typeBuckets = new Map();
		const nameMap = extraWordMaps.nameMap ?? new Map();
		if (nameMap.size > 0) {
			const sortedNames = Array.from(nameMap.keys()).filter(Boolean).sort((a, b) => b.length - a.length).map(escapeRegexChars);
			typeBuckets.set("name", sortedNames);
		}
		for (const row of rows) {
			const text = normalizeLookupText(decodeCsvNewlines(row.text, false));
			const trans = restoreSpace(decodeCsvNewlines(row.trans, true));
			const rawType = row.type;
			const type = rawType === void 0 ? void 0 : trimSpaces(rawType);
			if (!text || !trans) continue;
			if (type === void 0 || type === "text" || hasExplicitExpType && type === "" && !text.includes("$")) {
				if (!textMap.has(text)) textMap.set(text, trans);
			} else if (type === "" || type === "exp") {
				const escaped = escapeTemplateLiteral(text);
				if (!reMap.has(escaped)) reMap.set(escaped, trans);
			} else {
				if (!typeBuckets.has(type)) typeBuckets.set(type, []);
				typeBuckets.get(type).push(escapeRegexChars(text));
				if (!wordMap.has(text)) wordMap.set(text, trans);
			}
		}
		const placeholderRules = [];
		for (const [type, list] of typeBuckets) {
			if (list.length === 0) continue;
			placeholderRules.push({
				re: new RegExp(`\\$${escapeRegexChars(type)}`, "g"),
				exp: `(${list.join("|")})`
			});
		}
		const expMap = new Map();
		for (const [pattern, trans] of reMap) {
			let expr = pattern.replace(/\$num/g, NUM_RE).replace(/\$percent/g, PERCENT_RE).replace(/\$unknown/g, UNKNOWN_RE).replace(/\$uk/g, UNKNOWN_RE).replace(/\$sep/g, SEP_RE);
			for (const rule of placeholderRules) {
				expr = expr.replace(rule.re, rule.exp);
				rule.re.lastIndex = 0;
			}
			try {
				expMap.set(new RegExp(expr, "gi"), trans);
			} catch {}
		}
		return {
			textMap: new Map([
				...textMap,
				...wordMap,
				...nameMap
			]),
			wordMaps: nameMap.size > 0 ? [wordMap, nameMap] : [wordMap],
			expMap
		};
	}
	var TemplateTextMatcher = class {
		dict;
		cache = new Map();
		constructor(dict) {
			this.dict = dict;
		}
		translate(input) {
			if (typeof input !== "string" || !input.trim()) return input;
			const norm = normalizeLookupText(input);
			if (!norm) return input;
			const exact = this.dict.textMap.get(norm);
			if (exact !== void 0) return exact;
			if (this.dict.expMap.size === 0) return input;
			const cached = this.cache.get(norm);
			if (cached !== void 0) return cached === null ? input : cached;
			let result = norm;
			for (const [re, trans] of this.dict.expMap) {
				result = result.replace(re, (...args) => {
					let replacedText = trans;
					const captureCount = args.length - 2;
					for (let i = 1; i < captureCount; i++) {
						const cap = String(args[i] ?? "");
						let mapped;
						for (const wm of this.dict.wordMaps) if (wm.has(cap)) {
							mapped = wm.get(cap);
							break;
						}
						const finalCap = mapped ?? cap.replace(/億$/, "亿");
						replacedText = replacedText.replace(`$${i}`, finalCap);
					}
					return replacedText;
				});
				re.lastIndex = 0;
			}
			if (this.cache.size >= 4e3) this.cache.clear();
			if (result !== norm) {
				this.cache.set(norm, result);
				return result;
			}
			this.cache.set(norm, null);
			return input;
		}
		translateField(obj, key) {
			if (!obj || typeof obj[key] !== "string") return false;
			const before = obj[key];
			const after = this.translate(before);
			if (after !== before) {
				obj[key] = after;
				return true;
			}
			return false;
		}
		translateLinesField(obj, key) {
			if (!obj || typeof obj[key] !== "string") return false;
			const before = obj[key];
			const after = before.split("\n").map((line) => this.translate(line)).join("\n");
			if (after !== before) {
				obj[key] = after;
				return true;
			}
			return false;
		}
	};
	var CUSTOM_SOURCE_STORAGE_KEY = "sczh:customSource";
	var SOURCE_FAILURE_COOLDOWN_MS = 3e5;
	function readCustomSource() {
		try {
			return localStorage.getItem(CUSTOM_SOURCE_STORAGE_KEY);
		} catch {
			return null;
		}
	}
	var DataRepository = class {
		cache;
		sources;
		hasCustomSource;
		fetcher;
		timeoutMs;
		hedgeDelayMs;
		manifestPromise = null;
		activeSource = null;
		failedSources = new Map();
		storyIndexPromise = null;
		pictureMapPromise = null;
		imageMapPromise = null;
		kvPromises = new Map();
		idolNameMapPromise = null;
		compactVoiceMapPromise = null;
		profileMapPromise = null;
		templatePromises = new Map();
		storyPromises = new Map();
		constructor(options = {}) {
			this.cache = options.cache ?? new IndexedDbCache();
			const effectiveCustom = options.customSource !== void 0 ? options.customSource : readCustomSource();
			this.hasCustomSource = Boolean(effectiveCustom && /^https?:\/\//i.test(effectiveCustom.trim()));
			this.sources = buildSourceList(effectiveCustom);
			this.activeSource = !this.hasCustomSource ? readPreferredSource(this.sources) : null;
			this.fetcher = options.fetcher;
			this.timeoutMs = options.timeoutMs ?? 1e4;
			this.hedgeDelayMs = options.hedgeDelayMs ?? 2500;
		}
		getSources() {
			return this.sources;
		}
		normalizeSourceBase(url) {
			if (!/^https?:\/\//i.test(url)) return null;
			for (const src of this.sources) {
				const cleanSrc = src.replace(/\/+$/, "");
				if (url === src || url === cleanSrc || url.startsWith(`${cleanSrc}/`)) return src;
			}
			return null;
		}
		reportSourceSuccess(sourceOrUrl) {
			const matched = this.normalizeSourceBase(sourceOrUrl) ?? (/^https?:\/\//i.test(sourceOrUrl) ? sourceOrUrl : null);
			if (!matched) return;
			this.failedSources.delete(matched);
			this.activeSource = matched;
			if (!this.hasCustomSource && this.sources.includes(matched)) writePreferredSource(matched);
		}
		reportSourceFailure(sourceOrUrl) {
			const matched = this.normalizeSourceBase(sourceOrUrl);
			if (!matched) return;
			this.failedSources.set(matched, Date.now() + SOURCE_FAILURE_COOLDOWN_MS);
			if (this.activeSource === matched) this.activeSource = null;
		}
		isSourceCoolingDown(source, now) {
			const until = this.failedSources.get(source);
			if (until === void 0) return false;
			if (until <= now) {
				this.failedSources.delete(source);
				return false;
			}
			return true;
		}
		getActiveBaseUrl() {
			return this.getOrderedSources()[0] ?? this.sources[0];
		}
		async getManifest() {
			if (!this.manifestPromise) this.manifestPromise = loadManifest({
				cache: this.cache,
				sources: this.getOrderedSources(),
				fetcher: this.fetcher,
				timeoutMs: this.timeoutMs,
				race: !this.hasCustomSource,
				revalidateIntervalMs: 6e4,
				onBackgroundUpdate: (fresh) => {
					this.reportSourceSuccess(fresh.source);
				}
			}).then((loaded) => {
				if (!loaded.fromCache) this.reportSourceSuccess(loaded.source);
				return loaded;
			}).catch((err) => {
				this.manifestPromise = null;
				throw err;
			});
			return this.manifestPromise;
		}
		async loadTextByManifest(relPath) {
			const { manifest } = await this.getManifest();
			const hash = manifest.files[relPath];
			if (!hash) return null;
			const sources = this.getOrderedSources();
			const res = await loadCachedTextFile(relPath, hash, {
				cache: this.cache,
				sources,
				fetcher: this.fetcher,
				timeoutMs: this.timeoutMs,
				hedgeDelayMs: !this.hasCustomSource && sources.length > 1 ? this.hedgeDelayMs : void 0
			});
			if (!res.fromCache) this.reportSourceSuccess(res.source);
			return res.text;
		}
		getOrderedSources() {
			const now = Date.now();
			const healthy = [];
			const cooling = [];
			const ordered = this.activeSource ? [this.activeSource, ...this.sources.filter((s) => s !== this.activeSource)] : [...this.sources];
			for (const src of ordered) if (this.isSourceCoolingDown(src, now)) cooling.push(src);
			else healthy.push(src);
			return [...healthy, ...cooling];
		}
		async getStoryIndex() {
			if (!this.storyIndexPromise) this.storyIndexPromise = (async () => {
				const text = await this.loadTextByManifest("story-index.json");
				const map = new Map();
				if (!text) return map;
				const list = JSON.parse(text);
				for (const item of list) if (item[0] && item[1]) map.set(normalizeStoryPath(item[0]), {
					hash: item[1],
					isAI: Boolean(item[2])
				});
				return map;
			})().catch((err) => {
				this.storyIndexPromise = null;
				throw err;
			});
			return this.storyIndexPromise;
		}
		async getStory(logicalPath) {
			const norm = normalizeStoryPath(logicalPath);
			if (!this.storyPromises.has(norm)) this.storyPromises.set(norm, (async () => {
				const entry = (await this.getStoryIndex()).get(norm);
				if (!entry) return null;
				const relPath = `data/story/${entry.hash}.csv`;
				const sources = this.getOrderedSources();
				const res = await loadCachedTextFile(relPath, entry.hash, {
					cache: this.cache,
					sources,
					fetcher: this.fetcher,
					timeoutMs: this.timeoutMs,
					hedgeDelayMs: !this.hasCustomSource && sources.length > 1 ? this.hedgeDelayMs : void 0
				});
				if (!res.fromCache) this.reportSourceSuccess(res.source);
				const parsed = parseStoryCsv(res.text);
				if (entry.isAI && !parsed.isAI) parsed.isAI = true;
				return parsed;
			})().catch(() => {
				this.storyPromises.delete(norm);
				return null;
			}));
			return this.storyPromises.get(norm);
		}
		async getKeyValueMap(relPath, keyField = "text", valueField = "trans") {
			const cacheKey = `${relPath}|${keyField}|${valueField}`;
			if (!this.kvPromises.has(cacheKey)) this.kvPromises.set(cacheKey, (async () => {
				const text = await this.loadTextByManifest(relPath);
				if (!text) return new Map();
				return parseKeyValueCsv(text, keyField, valueField);
			})().catch(() => {
				this.kvPromises.delete(cacheKey);
				return new Map();
			}));
			return this.kvPromises.get(cacheKey);
		}
		getPhraseMap() {
			return this.getKeyValueMap("data/phrase.csv", "id", "trans");
		}
		getCommonTextMap() {
			return this.getKeyValueMap("data/common.csv", "text", "trans");
		}
		getTypeTextMap() {
			return this.getKeyValueMap("data/type-text.csv", "text", "trans");
		}
		getCommStoryMap() {
			return this.getKeyValueMap("data/comm-story.csv", "text", "trans");
		}
		async getCompactVoiceMap() {
			if (!this.compactVoiceMapPromise) this.compactVoiceMapPromise = (async () => {
				const [typeTextMap, commStoryMap] = await Promise.all([this.getTypeTextMap(), this.getCommStoryMap()]);
				const compact = new Map();
				for (const [k, v] of typeTextMap) {
					const c = k.replace(/[\s\u3000]+/g, "");
					if (c && !compact.has(c)) compact.set(c, v);
				}
				for (const [k, v] of commStoryMap) {
					const c = k.replace(/[\s\u3000]+/g, "");
					if (c && !compact.has(c)) compact.set(c, v);
				}
				if (compact.size === 0) this.compactVoiceMapPromise = null;
				return compact;
			})().catch(() => {
				this.compactVoiceMapPromise = null;
				return new Map();
			});
			return this.compactVoiceMapPromise;
		}
		getNameMap() {
			return this.getKeyValueMap("data/name.csv", "name", "trans");
		}
		getIdolNameMap() {
			if (!this.idolNameMapPromise) this.idolNameMapPromise = this.getKeyValueMap("data/etc/idol-name.csv", "name", "trans").then((base) => {
				const expanded = new Map(base);
				for (const [k, v] of base) {
					const compactK = k.replace(/[\s\u3000]+/g, "");
					const compactV = v.replace(/[\s\u3000]+/g, "");
					if (compactK && compactK !== k && !expanded.has(compactK)) expanded.set(compactK, compactV);
				}
				if (expanded.size === 0) this.idolNameMapPromise = null;
				return expanded;
			}).catch(() => {
				this.idolNameMapPromise = null;
				return new Map();
			});
			return this.idolNameMapPromise;
		}
		async getProfileMap() {
			if (!this.profileMapPromise) this.profileMapPromise = (async () => {
				const text = await this.loadTextByManifest("data/profile.csv");
				const map = new Map();
				if (!text) return map;
				const parsed = import_papaparse_min.default.parse(stripBom(text), {
					header: true,
					skipEmptyLines: true
				});
				for (const row of parsed.data) {
					const id = trimSpaces(row.id);
					if (id) map.set(id, row);
				}
				return map;
			})().catch(() => {
				this.profileMapPromise = null;
				return new Map();
			});
			return this.profileMapPromise;
		}
		async getTemplateMatcher(relPath) {
			if (!this.templatePromises.has(relPath)) this.templatePromises.set(relPath, (async () => {
				const [csv, idolNameMap] = await Promise.all([this.loadTextByManifest(relPath), this.getIdolNameMap()]);
				if (!csv) return new TemplateTextMatcher({
					textMap: new Map(),
					wordMaps: [],
					expMap: new Map()
				});
				return new TemplateTextMatcher(compileTemplateCsv(csv, { nameMap: idolNameMap }));
			})().catch(() => {
				this.templatePromises.delete(relPath);
				return new TemplateTextMatcher({
					textMap: new Map(),
					wordMaps: [],
					expMap: new Map()
				});
			}));
			return this.templatePromises.get(relPath);
		}
		async getImageMap() {
			if (!this.imageMapPromise) this.imageMapPromise = (async () => {
				const text = await this.loadTextByManifest("data/etc/image.csv");
				const map = new Map();
				if (!text) return map;
				const parsed = import_papaparse_min.default.parse(stripBom(text), {
					header: true,
					skipEmptyLines: true
				});
				for (const row of parsed.data) {
					const name = trimSpaces(row.name);
					const url = trimSpaces(row.url);
					const version = trimSpaces(row.version) || "1";
					if (name && url) map.set(name, {
						url,
						version
					});
				}
				return map;
			})().catch(() => {
				this.imageMapPromise = null;
				return new Map();
			});
			return this.imageMapPromise;
		}
		async getPictureMap() {
			if (!this.pictureMapPromise) this.pictureMapPromise = (async () => {
				const text = await this.loadTextByManifest("picture.json");
				const map = new Map();
				if (!text) return map;
				const list = JSON.parse(text);
				for (const [key, hash] of list) if (key && hash) map.set(key, hash);
				return map;
			})().catch(() => {
				this.pictureMapPromise = null;
				return new Map();
			});
			return this.pictureMapPromise;
		}
		buildAssetUrl(relPath, manifest) {
			const hash = manifest.files[relPath];
			if (!hash) return null;
			return `${this.getActiveBaseUrl().replace(/\/+$/, "")}/${relPath.replace(/^\/+/, "")}?v=${encodeURIComponent(hash)}`;
		}
		buildAssetUrls(relPath, manifest) {
			const hash = manifest.files[relPath];
			if (!hash) return [];
			const cleanRel = relPath.replace(/^\/+/, "");
			const qs = `?v=${encodeURIComponent(hash)}`;
			const bases = this.getOrderedSources();
			const urls = [];
			for (const rawBase of bases) {
				const url = `${rawBase.replace(/\/+$/, "")}/${cleanRel}${qs}`;
				if (!urls.includes(url)) urls.push(url);
			}
			return urls;
		}
		async clearCache() {
			await this.cache.clear();
			writePreferredSource(null);
			this.activeSource = null;
			this.failedSources.clear();
			this.manifestPromise = null;
			this.storyIndexPromise = null;
			this.pictureMapPromise = null;
			this.imageMapPromise = null;
			this.kvPromises.clear();
			this.idolNameMapPromise = null;
			this.compactVoiceMapPromise = null;
			this.profileMapPromise = null;
			this.templatePromises.clear();
			this.storyPromises.clear();
		}
	};
	function notifyObservers(page, method, path, body) {
		try {
			const observers = page.__sczhApiObservers;
			if (!Array.isArray(observers)) return;
			for (const observer of observers) try {
				observer(method, path, body);
			} catch {}
		} catch {}
	}
	function isApiQueueItem(item) {
		if (!item || typeof item !== "object") return false;
		const rec = item;
		return typeof rec.resolve === "function" && typeof rec.path === "string" && typeof rec.method === "string" && "options" in rec;
	}
	function installApiQueueInterceptor(page, options = {}) {
		const shared = !options.targetArrayProto;
		const current = shared ? page.__sczhApiQueueHook : void 0;
		if (current) {
			const alreadyInstalled = Boolean(current.translator);
			if (options.translator && !current.translator) {
				current.translator = options.translator;
				current.onAttached = options.onAttached;
				page.__sczhApiHookInstalled = true;
			}
			return {
				alreadyInstalled,
				attached: current.attached
			};
		}
		const proto = options.targetArrayProto ?? page.Array?.prototype ?? Array.prototype;
		const originPush = proto.push;
		const state = {
			translator: options.translator,
			onAttached: options.onAttached,
			attached: false
		};
		const wrapped = new WeakSet();
		const wrapItem = (rec) => {
			if (wrapped.has(rec)) return;
			const resolve = rec.resolve;
			const method = rec.method;
			const path = rec.path;
			rec.resolve = function(res) {
				try {
					const body = res?.body;
					if (body) {
						notifyObservers(page, method, path, body);
						if (state.translator) return state.translator(method, path, body).then(() => resolve.call(this, res), () => resolve.call(this, res));
					}
				} catch {}
				return resolve.call(this, res);
			};
			wrapped.add(rec);
		};
		const wrapIfQueueItem = (item) => {
			try {
				if (!isApiQueueItem(item)) return false;
				wrapItem(item);
				return true;
			} catch {
				return false;
			}
		};
		const instancePush = function(item) {
			if (arguments.length === 1) {
				wrapIfQueueItem(item);
				return originPush.call(this, item);
			}
			for (const candidate of arguments) wrapIfQueueItem(candidate);
			return originPush.apply(this, arguments);
		};
		proto.push = function(item) {
			let found = false;
			if (arguments.length === 1) found = wrapIfQueueItem(item);
			else for (const candidate of arguments) if (wrapIfQueueItem(candidate)) found = true;
			if (found && (options.detachGlobalOnFirstQueue ?? true) && Array.isArray(this)) try {
				Object.defineProperty(this, "push", {
					configurable: true,
					writable: true,
					value: instancePush
				});
				proto.push = originPush;
				state.attached = true;
				state.onAttached?.();
			} catch {}
			if (arguments.length === 1) return originPush.call(this, item);
			return originPush.apply(this, arguments);
		};
		if (shared) {
			page.__sczhApiQueueHook = state;
			if (options.translator) page.__sczhApiHookInstalled = true;
		}
		return {
			alreadyInstalled: false,
			attached: false
		};
	}
	function registerApiResponseObserver(page, observer) {
		const observers = page.__sczhApiObservers;
		if (Array.isArray(observers)) observers.push(observer);
		else page.__sczhApiObservers = [observer];
	}
	function getDefaultExport(mod) {
		if (!mod || typeof mod !== "object" && typeof mod !== "function") return null;
		const rec = mod;
		if (rec.A && typeof rec.A === "object") return rec.A;
		if (rec.default && typeof rec.default === "object") return rec.default;
		const keys = Object.keys(rec);
		if (keys.length === 1) {
			const single = rec[keys[0]];
			if (single && typeof single === "object") return single;
		}
		return rec;
	}
	function matchesFactoryHints(factory, hints) {
		if (typeof factory !== "function") return false;
		let src;
		try {
			src = Function.prototype.toString.call(factory);
		} catch {
			return false;
		}
		return hints.every((hint) => typeof hint === "string" ? src.includes(hint) : hint.test(src));
	}
	var MODULE_SIGNATURES = [
		{
			name: "AOBA",
			hintIds: [77528],
			factoryHints: ["window.ezg", "ezg=null"],
			matchExports: (mod) => {
				const m = mod;
				return Boolean(m && typeof m === "object" && m.loaders && m.Text && m.BLEND_MODES);
			},
			extract: (mod) => mod
		},
		{
			name: "SCENARIO",
			hintIds: [11254],
			factoryHints: [
				"_errorEvent",
				"_handleError",
				"decryptResource"
			],
			matchExports: (mod) => {
				const exp = getDefaultExport(mod);
				return Boolean(exp && typeof exp.load === "function" && typeof exp._handleError === "function" && "_errorEvent" in exp);
			},
			extract: (mod) => getDefaultExport(mod)
		},
		{
			name: "SCENARIO_WRAPPER",
			hintIds: [1935],
			factoryHints: ["SCENARIO_PATH", "ASSET_ROOT"],
			matchExports: (mod) => {
				const exp = getDefaultExport(mod);
				return Boolean(exp && typeof exp.load === "function" && !("_errorEvent" in exp));
			},
			extract: (mod) => getDefaultExport(mod)
		},
		{
			name: "PHRASE",
			hintIds: [40257],
			factoryHints: ["_polyglot", "transformPhrase"],
			matchExports: (mod) => {
				const exp = getDefaultExport(mod);
				return Boolean(exp && typeof exp.init === "function" && typeof exp.t === "function" && "_polyglot" in exp);
			},
			extract: (mod) => getDefaultExport(mod)
		},
		{
			name: "WEBP",
			hintIds: [1025],
			factoryHints: [
				"isSupportedWebP",
				"isWebPResource",
				"toWebPUrl",
				"data:image/webp"
			],
			matchExports: (mod) => {
				const exp = getDefaultExport(mod);
				return Boolean(exp && typeof exp.isSupportedWebP === "function" && typeof exp.toWebPUrl === "function");
			},
			extract: (mod) => getDefaultExport(mod)
		},
		{
			name: "TRACK_MANAGER",
			hintIds: [16375],
			factoryHints: ["TrackManager", "ScenarioPlayer"],
			matchExports: (mod) => {
				const exp = getDefaultExport(mod);
				const rec = mod;
				return Boolean(exp?.TrackManager || rec?.TrackManager);
			},
			extract: (mod) => {
				const exp = getDefaultExport(mod);
				const rec = mod;
				return exp?.TrackManager ?? rec?.TrackManager ?? null;
			}
		},
		{
			name: "ASSET_MAP",
			hintIds: [5431],
			factoryHints: [
				"asset-map.json",
				"getQueryString",
				"_hashMap"
			],
			matchExports: (mod) => {
				const exp = getDefaultExport(mod);
				return Boolean(exp && typeof exp.getQueryString === "function" && typeof exp.getUrls === "function" && "_hashMap" in exp);
			},
			extract: (mod) => getDefaultExport(mod)
		},
		{
			name: "API_CLIENT",
			hintIds: [96525],
			factoryHints: [
				"_encryptRequest",
				"_addQueue",
				"x-maintenance"
			],
			matchExports: (mod) => {
				const exp = getDefaultExport(mod);
				return Boolean(exp && typeof exp.get === "function" && typeof exp.post === "function" && typeof exp.request === "function" && typeof exp._addQueue === "function");
			},
			extract: (mod) => getDefaultExport(mod)
		}
	];
	var SIGNATURE_MAP = new Map(MODULE_SIGNATURES.map((sig) => [sig.name, sig]));
	var GAME_PROBE_NAMES = [
		"AOBA",
		"SCENARIO",
		"PHRASE",
		"API_CLIENT"
	];
	function isShinyColorsGameRequire(req) {
		if (!req || typeof req !== "function") return false;
		const modules = req.m;
		if (!modules || typeof modules !== "object") return false;
		const sigs = GAME_PROBE_NAMES.map((name) => SIGNATURE_MAP.get(name)).filter((s) => Boolean(s));
		for (const sig of sigs) for (const id of sig.hintIds) {
			const factory = modules[id] ?? modules[String(id)];
			if (factory && matchesFactoryHints(factory, sig.factoryHints)) return true;
		}
		for (const id of Object.keys(modules)) {
			const factory = modules[id];
			if (typeof factory !== "function") continue;
			let src;
			try {
				src = Function.prototype.toString.call(factory);
			} catch {
				continue;
			}
			for (const sig of sigs) if (matchesFactorySourceHints(src, sig.factoryHints)) return true;
		}
		return false;
	}
	function getDefaultStorage() {
		try {
			if (typeof localStorage !== "undefined") return localStorage;
		} catch {}
		try {
			if (typeof sessionStorage !== "undefined") return sessionStorage;
		} catch {}
		return null;
	}
	function matchesFactorySourceHints(src, hints) {
		return hints.every((hint) => typeof hint === "string" ? src.includes(hint) : hint.test(src));
	}
	function getCacheKey(appBundle) {
		return `sczh:mod-ids:${appBundle || "unknown"}`;
	}
	function readCache(storage, appBundle) {
		if (!storage) return {};
		try {
			const raw = storage.getItem(getCacheKey(appBundle));
			if (!raw) return {};
			const parsed = JSON.parse(raw);
			return parsed && typeof parsed === "object" ? parsed : {};
		} catch {
			return {};
		}
	}
	function writeCache(storage, appBundle, map) {
		if (!storage) return;
		try {
			storage.setItem(getCacheKey(appBundle), JSON.stringify(map));
		} catch {}
	}
	function safeRequire(req, id) {
		try {
			return req(id);
		} catch {
			return null;
		}
	}
	function tryIdWithFactoryGuard(req, id, sig) {
		const key = String(id);
		const cached = req.c?.[key] ?? req.c?.[id];
		if (cached && sig.matchExports(cached.exports)) return cached.exports;
		const factory = req.m?.[key] ?? req.m?.[id];
		if (!factory) return null;
		if (!matchesFactoryHints(factory, sig.factoryHints)) return null;
		const loaded = safeRequire(req, id);
		return sig.matchExports(loaded) ? loaded : null;
	}
	function locateFastStages(req, sig, options, cache, storage) {
		const name = sig.name;
		if (name === "AOBA" && options.ezgFallback && sig.matchExports(options.ezgFallback)) return {
			name,
			id: "window.ezg",
			value: sig.extract(options.ezgFallback),
			source: "ezg-boot"
		};
		if (!req) return {
			name,
			id: null,
			value: null,
			source: "not-found"
		};
		const cachedId = cache[name];
		if (cachedId) {
			const mod = tryIdWithFactoryGuard(req, cachedId, sig);
			if (mod) return {
				name,
				id: cachedId,
				value: sig.extract(mod),
				source: "session-cache"
			};
		}
		const hintIds = [...options.extraHints?.[name] ?? [], ...sig.hintIds];
		for (const id of hintIds) {
			const mod = tryIdWithFactoryGuard(req, id, sig);
			if (mod) {
				const strId = String(id);
				cache[name] = strId;
				writeCache(storage, options.appBundle, cache);
				return {
					name,
					id: strId,
					value: sig.extract(mod),
					source: "hint"
				};
			}
		}
		if (req.c) for (const id of Object.keys(req.c)) {
			const entry = req.c[id];
			if (entry && sig.matchExports(entry.exports)) {
				cache[name] = id;
				writeCache(storage, options.appBundle, cache);
				return {
					name,
					id,
					value: sig.extract(entry.exports),
					source: "loaded-cache"
				};
			}
		}
		return null;
	}
	function locateAllModules(req, options = {}) {
		const results = {};
		const targetSet = options.names ? new Set(options.names) : null;
		const storage = options.storage !== void 0 ? options.storage : getDefaultStorage();
		const cache = readCache(storage, options.appBundle);
		const unresolved = [];
		for (const sig of MODULE_SIGNATURES) {
			if (targetSet && !targetSet.has(sig.name)) {
				results[sig.name] = {
					name: sig.name,
					id: null,
					value: null,
					source: "not-found"
				};
				continue;
			}
			const fast = locateFastStages(req, sig, options, cache, storage);
			if (fast) results[sig.name] = fast;
			else unresolved.push(sig);
		}
		if (req?.m && unresolved.length > 0) {
			const pending = new Set(unresolved);
			let cacheDirty = false;
			for (const id of Object.keys(req.m)) {
				if (pending.size === 0) break;
				const factory = req.m[id];
				if (typeof factory !== "function") continue;
				let src;
				try {
					src = Function.prototype.toString.call(factory);
				} catch {
					continue;
				}
				for (const sig of Array.from(pending)) {
					if (!matchesFactorySourceHints(src, sig.factoryHints)) continue;
					const loaded = safeRequire(req, id);
					if (sig.matchExports(loaded)) {
						cache[sig.name] = id;
						cacheDirty = true;
						results[sig.name] = {
							name: sig.name,
							id,
							value: sig.extract(loaded),
							source: "factory-scan"
						};
						pending.delete(sig);
					}
				}
			}
			if (cacheDirty) writeCache(storage, options.appBundle, cache);
			for (const sig of pending) results[sig.name] = {
				name: sig.name,
				id: null,
				value: null,
				source: "not-found"
			};
		} else for (const sig of unresolved) results[sig.name] = {
			name: sig.name,
			id: null,
			value: null,
			source: "not-found"
		};
		return results;
	}
	function attachPanelDrag({ host, handle, positionRef, onPositionChange }) {
		if (positionRef) {
			host.style.left = `${positionRef.left}px`;
			host.style.top = `${positionRef.top}px`;
			host.style.right = "auto";
			host.style.bottom = "auto";
			host.style.transform = "none";
		}
		let dragging = false;
		let pointerId = null;
		let startX = 0;
		let startY = 0;
		let originLeft = 0;
		let originTop = 0;
		const clampPos = (left, top) => {
			const rect = host.getBoundingClientRect();
			const w = rect.width || 360;
			const h = rect.height || 200;
			const vw = window.innerWidth || 1280;
			const vh = window.innerHeight || 720;
			const minLeft = Math.min(8, vw - 80);
			const maxLeft = Math.max(minLeft, vw - Math.min(w, vw - 16) - 8);
			const maxTop = Math.max(8, vh - Math.min(h, 80) - 8);
			return {
				left: Math.round(Math.max(8, Math.min(maxLeft, left))),
				top: Math.round(Math.max(8, Math.min(maxTop, top)))
			};
		};
		const onPointerDown = (ev) => {
			if (ev.target?.closest("button, input, select, textarea, a")) return;
			if (ev.button !== 0 && ev.pointerType === "mouse") return;
			const rect = host.getBoundingClientRect();
			originLeft = rect.left;
			originTop = rect.top;
			startX = ev.clientX;
			startY = ev.clientY;
			dragging = true;
			pointerId = ev.pointerId;
			host.style.left = `${originLeft}px`;
			host.style.top = `${originTop}px`;
			host.style.right = "auto";
			host.style.bottom = "auto";
			host.style.transform = "none";
			handle.style.cursor = "grabbing";
			try {
				handle.setPointerCapture(ev.pointerId);
			} catch {}
			ev.preventDefault();
		};
		const onPointerMove = (ev) => {
			if (!dragging || pointerId !== null && ev.pointerId !== pointerId) return;
			const next = clampPos(originLeft + (ev.clientX - startX), originTop + (ev.clientY - startY));
			host.style.left = `${next.left}px`;
			host.style.top = `${next.top}px`;
			onPositionChange?.(next);
		};
		const finishDrag = (ev) => {
			if (!dragging || pointerId !== null && ev.pointerId !== pointerId) return;
			dragging = false;
			pointerId = null;
			handle.style.cursor = "grab";
			try {
				handle.releasePointerCapture(ev.pointerId);
			} catch {}
		};
		handle.style.cursor = "grab";
		handle.style.touchAction = "none";
		handle.style.userSelect = "none";
		handle.addEventListener("pointerdown", onPointerDown);
		window.addEventListener("pointermove", onPointerMove);
		window.addEventListener("pointerup", finishDrag);
		window.addEventListener("pointercancel", finishDrag);
		return () => {
			handle.removeEventListener("pointerdown", onPointerDown);
			window.removeEventListener("pointermove", onPointerMove);
			window.removeEventListener("pointerup", finishDrag);
			window.removeEventListener("pointercancel", finishDrag);
		};
	}
	function showToast(message, options = {}) {
		if (typeof document === "undefined") return;
		const hostParent = document.body ?? document.documentElement;
		if (!hostParent) return;
		const variant = options.variant ?? "info";
		const durationMs = options.durationMs ?? 4500;
		const accent = variant === "ai" ? "#a855f7" : variant === "warn" ? "#f59e0b" : "#38bdf8";
		let container = document.getElementById("sczh-toast-host");
		let shadow;
		if (!container) {
			container = document.createElement("div");
			container.id = "sczh-toast-host";
			container.style.cssText = "position:fixed;bottom:max(18px, calc(12px + env(safe-area-inset-bottom, 0px)));left:50%;transform:translateX(-50%);z-index:2147483647;pointer-events:none;max-width:calc(100vw - 24px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));";
			shadow = container.attachShadow({ mode: "open" });
			hostParent.appendChild(container);
		} else shadow = container.shadowRoot ?? container.attachShadow({ mode: "open" });
		shadow.innerHTML = "";
		const el = document.createElement("div");
		el.style.cssText = [
			"pointer-events:auto",
			"display:flex",
			"align-items:center",
			"gap:10px",
			"background:rgba(15,23,42,0.92)",
			"color:#f1f5f9",
			`border:1px solid ${accent}`,
			"border-radius:8px",
			"padding:7px 14px",
			"font:12px/1.4 system-ui,-apple-system,sans-serif",
			"box-shadow:0 8px 24px rgba(0,0,0,0.4)"
		].join(";");
		const textSpan = document.createElement("span");
		textSpan.textContent = message;
		const closeBtn = document.createElement("button");
		closeBtn.textContent = "×";
		closeBtn.style.cssText = "background:none;border:none;color:#94a3b8;cursor:pointer;font-size:15px;padding:0 2px;";
		closeBtn.addEventListener("click", () => {
			el.remove();
		});
		el.append(textSpan, closeBtn);
		shadow.appendChild(el);
		if (durationMs > 0) setTimeout(() => {
			el.remove();
		}, durationMs);
	}
	function nowTimeStr() {
		const d = new Date();
		const p = (n) => String(n).padStart(2, "0");
		return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
	}
	function escapeHtml(text) {
		return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
	}
	var DirectCollectPanel = class {
		host = null;
		shadow = null;
		detachDrag = null;
		pos = null;
		logs = [];
		running = false;
		onAbortCb = null;
		onCollectAllWhispersCb = null;
		onCollectAlbumVoicesCb = null;
		onCollectNoticesCb = null;
		onExportUntranslatedMypageCb = null;
		onExportMypageJsonCb = null;
		onClearMypageCacheCb = null;
		mypageCount = 0;
		mypageChars = 0;
		show(callbacks) {
			if (typeof document === "undefined") return;
			if (callbacks?.onAbort) this.onAbortCb = callbacks.onAbort;
			if (callbacks?.onCollectAllWhispers) this.onCollectAllWhispersCb = callbacks.onCollectAllWhispers;
			if (callbacks?.onCollectAlbumVoices) this.onCollectAlbumVoicesCb = callbacks.onCollectAlbumVoices;
			if (callbacks?.onCollectNotices) this.onCollectNoticesCb = callbacks.onCollectNotices;
			if (callbacks?.onExportUntranslatedMypage) this.onExportUntranslatedMypageCb = callbacks.onExportUntranslatedMypage;
			if (callbacks?.onExportMypageJson) this.onExportMypageJsonCb = callbacks.onExportMypageJson;
			if (callbacks?.onClearMypageCache) this.onClearMypageCacheCb = callbacks.onClearMypageCache;
			if (!this.host) this.mount();
			this.syncMypageButtons();
			if (this.host) this.host.style.display = "block";
		}
		setMypageStats(count, characters) {
			this.mypageCount = Math.max(0, Math.floor(count));
			this.mypageChars = Math.max(0, Math.floor(characters));
			this.syncMypageButtons();
		}
		syncMypageButtons() {
			if (!this.shadow) return;
			const csvBtn = this.shadow.getElementById("dc-mypage-csv");
			const jsonBtn = this.shadow.getElementById("dc-mypage-json");
			const stats = this.shadow.getElementById("dc-mypage-stats");
			const title = `已被动捕获 ${this.mypageCount} 条主页气泡（${this.mypageChars} 名角色）`;
			if (stats) stats.textContent = title;
			if (csvBtn) {
				csvBtn.textContent = "比对未翻气泡 CSV";
				csvBtn.title = `${title}；点此比对当前汉化库并仅导出未翻条目的 CSV`;
			}
			if (jsonBtn) jsonBtn.title = `${title}；点此导出完整 mypage_comments JSON（含动作字段）`;
		}
		hide() {
			if (this.host) this.host.style.display = "none";
		}
		reset(initialLabel = "准备开始一键直采...") {
			this.logs = [];
			this.running = true;
			this.show();
			this.setProgress(0, initialLabel);
			this.setStats({
				uploadedImages: 0,
				uploadedStories: 0,
				uploadedWhispers: 0,
				upsertedCatalog: 0,
				skipped: 0,
				failed: 0
			});
			this.setRunningState(true);
			const logEl = this.shadow?.getElementById("dc-log");
			if (logEl) logEl.innerHTML = "";
		}
		setProgress(pct, label) {
			if (!this.shadow) return;
			const clamped = Math.max(0, Math.min(100, Math.round(pct)));
			const bar = this.shadow.getElementById("dc-bar");
			const pctEl = this.shadow.getElementById("dc-pct");
			const lblEl = this.shadow.getElementById("dc-label");
			if (bar) bar.style.width = `${clamped}%`;
			if (pctEl) pctEl.textContent = `${clamped}%`;
			if (lblEl) lblEl.textContent = label;
		}
		setStats(stats) {
			if (!this.shadow) return;
			const set = (id, val) => {
				const el = this.shadow?.getElementById(id);
				if (el) el.textContent = val;
			};
			set("dc-img", `+${stats.uploadedImages}`);
			set("dc-story", `+${stats.uploadedStories}`);
			set("dc-whisper", `+${stats.uploadedWhispers}`);
			set("dc-vjson", `+${stats.uploadedVoiceJson ?? 0}`);
			set("dc-cat", `+${stats.upsertedCatalog}`);
			set("dc-skip", `${stats.skipped} / ${stats.failed}`);
		}
		setRunningState(isRunning, finalStatus) {
			this.running = isRunning;
			if (!this.shadow) return;
			const stopBtn = this.shadow.getElementById("dc-stop");
			const whisperAllBtn = this.shadow.getElementById("dc-whisper-all");
			const albumAllBtn = this.shadow.getElementById("dc-album-all");
			const noticesBtn = this.shadow.getElementById("dc-notices");
			const badge = this.shadow.getElementById("dc-state");
			if (stopBtn) {
				stopBtn.disabled = !isRunning;
				stopBtn.textContent = isRunning ? "停止采集" : "已结束";
			}
			if (whisperAllBtn) whisperAllBtn.disabled = isRunning;
			if (albumAllBtn) albumAllBtn.disabled = isRunning;
			if (noticesBtn) noticesBtn.disabled = isRunning;
			if (badge) {
				badge.textContent = finalStatus ?? (isRunning ? "采集中" : "已完成");
				badge.style.background = isRunning ? "rgba(56, 189, 248, 0.2)" : "rgba(16, 185, 129, 0.22)";
				badge.style.color = isRunning ? "#7dd3fc" : "#6ee7b7";
			}
		}
		appendLog(level, text) {
			const entry = {
				time: nowTimeStr(),
				level,
				text
			};
			this.logs.push(entry);
			if (this.logs.length > 300) this.logs.shift();
			this.renderLog(entry);
		}
		renderLog(entry) {
			const logEl = this.shadow?.getElementById("dc-log");
			if (!logEl) return;
			const { level, text } = entry;
			const row = document.createElement("div");
			row.className = `log-row lv-${level}`;
			const tag = level === "ok" ? "OK" : level === "skip" ? "SKIP" : level === "warn" ? "WARN" : level === "err" ? "ERR" : "INFO";
			row.innerHTML = `<span class="t">${entry.time}</span><span class="lv">${tag}</span><span class="msg">${escapeHtml(text)}</span>`;
			logEl.appendChild(row);
			while (logEl.childElementCount > 300) logEl.firstElementChild?.remove();
			logEl.scrollTop = logEl.scrollHeight;
		}
		getPlainLogs() {
			return this.logs.map((l) => `[${l.time}] [${l.level.toUpperCase()}] ${l.text}`).join("\n");
		}
		destroy() {
			this.detachDrag?.();
			this.detachDrag = null;
			this.host?.remove();
			this.host = null;
			this.shadow = null;
		}
		mount() {
			const host = document.createElement("div");
			host.id = "sczh-direct-collect-host";
			host.style.position = "fixed";
			host.style.top = "56px";
			host.style.left = "50%";
			host.style.transform = "translateX(-50%)";
			host.style.zIndex = "2147483647";
			host.style.display = "none";
			const shadow = host.attachShadow({ mode: "open" });
			(document.body ?? document.documentElement).appendChild(host);
			this.host = host;
			this.shadow = shadow;
			shadow.innerHTML = `
      <style>
        .card {
          box-sizing: border-box;
          width: 470px;
          max-width: calc(100vw - 16px);
          background: rgba(10, 17, 32, 0.97);
          color: #e2e8f0;
          border: 1px solid rgba(56, 189, 248, 0.5);
          border-radius: 13px;
          padding: 12px 14px;
          font: 12px/1.45 system-ui, -apple-system, sans-serif;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65);
          text-align: left;
        }
        .hdr {
          display: flex; align-items: center; justify-content: space-between;
          gap: 8px; padding-bottom: 8px; margin-bottom: 9px;
          border-bottom: 1px solid rgba(71, 85, 105, 0.45);
        }
        .hdr-left { display: flex; align-items: center; gap: 7px; min-width: 0; }
        .grip { color: #64748b; font-size: 13px; letter-spacing: -1px; }
        .title { font-weight: 700; font-size: 13.5px; color: #38bdf8; }
        .state {
          font-size: 10px; font-weight: 600; padding: 1px 7px; border-radius: 99px;
          background: rgba(56, 189, 248, 0.2); color: #7dd3fc;
        }
        .prog-head {
          display: flex; justify-content: space-between; align-items: center;
          gap: 8px; font-size: 11.5px; margin-bottom: 5px;
        }
        #dc-label { color: #cbd5e1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        #dc-pct { font-family: ui-monospace, monospace; font-weight: 700; color: #38bdf8; flex: 0 0 auto; }
        .track {
          height: 7px; border-radius: 99px; background: rgba(51, 65, 85, 0.85);
          overflow: hidden; margin-bottom: 10px;
        }
        #dc-bar {
          height: 100%; width: 0%; border-radius: 99px;
          background: linear-gradient(90deg, #0ea5e9, #38bdf8, #34d399);
          transition: width 0.2s ease;
        }
        .stats {
          display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; margin-bottom: 9px;
        }
        .stat {
          background: rgba(30, 41, 59, 0.72); border: 1px solid rgba(71, 85, 105, 0.45);
          border-radius: 8px; padding: 5px 6px; text-align: center;
        }
        .stat-k { font-size: 9.5px; color: #94a3b8; }
        .stat-v { font-family: ui-monospace, monospace; font-size: 12.5px; font-weight: 700; color: #f8fafc; margin-top: 1px; }
        .btn-whisper {
          border-color: rgba(192, 132, 252, 0.5); background: rgba(147, 51, 234, 0.22); color: #e9d5ff;
        }
        .btn-whisper:hover:not(:disabled) { background: rgba(147, 51, 234, 0.36); }
        .btn-album {
          border-color: rgba(56, 189, 248, 0.5); background: rgba(14, 165, 233, 0.2); color: #bae6fd;
        }
        .btn-album:hover:not(:disabled) { background: rgba(14, 165, 233, 0.34); }
        .btn-notice {
          border-color: rgba(251, 191, 36, 0.55); background: rgba(217, 119, 6, 0.22); color: #fde68a;
        }
        .btn-notice:hover:not(:disabled) { background: rgba(217, 119, 6, 0.36); }
        .btn-mypage {
          border-color: rgba(52, 211, 153, 0.5); background: rgba(16, 185, 129, 0.18); color: #a7f3d0;
        }
        .btn-mypage:hover:not(:disabled) { background: rgba(16, 185, 129, 0.32); }
        #dc-mypage-stats { color: #a7f3d0; margin-top: 9px; }
        #dc-log {
          height: 220px; overflow-y: auto; overscroll-behavior: contain;
          background: rgba(2, 6, 23, 0.86); border: 1px solid rgba(51, 65, 85, 0.65);
          border-radius: 8px; padding: 7px 9px;
          font: 11px/1.5 ui-monospace, SFMono-Regular, Consolas, monospace;
        }
        .log-row { display: flex; gap: 6px; align-items: baseline; margin-bottom: 2px; word-break: break-all; }
        .log-row .t { color: #64748b; flex: 0 0 auto; }
        .log-row .lv {
          flex: 0 0 36px; text-align: center; font-size: 9.5px; font-weight: 700;
          border-radius: 4px; padding: 0 3px;
        }
        .lv-info .lv { background: rgba(56, 189, 248, 0.16); color: #7dd3fc; }
        .lv-ok .lv { background: rgba(16, 185, 129, 0.2); color: #6ee7b7; }
        .lv-skip .lv { background: rgba(148, 163, 184, 0.18); color: #cbd5e1; }
        .lv-warn .lv { background: rgba(245, 158, 11, 0.2); color: #fcd34d; }
        .lv-err .lv { background: rgba(239, 68, 68, 0.22); color: #fca5a5; }
        .lv-ok .msg { color: #d1fae5; }
        .lv-warn .msg { color: #fde68a; }
        .lv-err .msg { color: #fecaca; }
        .lv-skip .msg { color: #94a3b8; }
        .btns { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 7px; margin-top: 10px; }
        .btn {
          background: #1e293b; color: #e2e8f0; border: 1px solid #475569;
          border-radius: 7px; padding: 5px 11px; cursor: pointer; font-size: 11.5px; font-weight: 600;
        }
        .btn:hover:not(:disabled) { background: #334155; }
        .btn:disabled { opacity: 0.45; cursor: not-allowed; }
        .btn-stop { border-color: rgba(244, 63, 94, 0.55); background: rgba(225, 29, 72, 0.2); color: #fda4af; }
        .btn-stop:hover:not(:disabled) { background: rgba(225, 29, 72, 0.34); }
      </style>
      <div class="card">
        <div class="hdr" id="dc-drag-hdr" title="按住此处可拖动窗口">
          <div class="hdr-left">
            <span class="grip">⋮⋮</span>
            <span class="title">一键直采 · 实时进度</span>
            <span class="state" id="dc-state">待命</span>
          </div>
          <button type="button" class="btn" id="dc-close">隐藏</button>
        </div>

        <div class="prog-head">
          <span id="dc-label">等待手动采集</span>
          <span id="dc-pct">0%</span>
        </div>
        <div class="track"><div id="dc-bar"></div></div>

        <div class="stats">
          <div class="stat"><div class="stat-k">新传卡图</div><div class="stat-v" id="dc-img">+0</div></div>
          <div class="stat"><div class="stat-k">新传剧情</div><div class="stat-v" id="dc-story">+0</div></div>
          <div class="stat"><div class="stat-k">新传耳语</div><div class="stat-v" id="dc-whisper">+0</div></div>
          <div class="stat"><div class="stat-k">语音JSON</div><div class="stat-v" id="dc-vjson">+0</div></div>
          <div class="stat"><div class="stat-k">新增目录</div><div class="stat-v" id="dc-cat">+0</div></div>
          <div class="stat"><div class="stat-k">跳过 / 失败</div><div class="stat-v" id="dc-skip">0 / 0</div></div>
        </div>

        <div id="dc-log"></div>

        <div id="dc-mypage-stats" aria-live="polite">已被动捕获 0 条主页气泡（0 名角色）</div>
        <div class="btns">
          <button type="button" class="btn btn-mypage" id="dc-mypage-csv">比对未翻气泡 CSV</button>
          <button type="button" class="btn btn-mypage" id="dc-mypage-json">气泡JSON</button>
          <button type="button" class="btn" id="dc-mypage-clear">清空气泡缓存</button>
          <button type="button" class="btn btn-notice" id="dc-notices">采游戏公告</button>
          <button type="button" class="btn btn-album" id="dc-album-all">采专辑语音</button>
          <button type="button" class="btn btn-whisper" id="dc-whisper-all">全量采耳语</button>
          <button type="button" class="btn" id="dc-copy">复制日志</button>
          <button type="button" class="btn btn-stop" id="dc-stop">停止采集</button>
        </div>
      </div>
    `;
			const hdr = shadow.getElementById("dc-drag-hdr");
			if (hdr) this.detachDrag = attachPanelDrag({
				host,
				handle: hdr,
				positionRef: this.pos,
				onPositionChange: (p) => {
					this.pos = p;
				}
			});
			shadow.getElementById("dc-close")?.addEventListener("click", () => this.hide());
			shadow.getElementById("dc-copy")?.addEventListener("click", () => {
				const txt = this.getPlainLogs();
				if (!txt) {
					showToast("暂无采集日志可复制", { variant: "info" });
					return;
				}
				navigator.clipboard?.writeText(txt);
				showToast("已复制一键直采日志到剪贴板", { variant: "info" });
			});
			shadow.getElementById("dc-stop")?.addEventListener("click", () => {
				if (!this.running) return;
				this.appendLog("warn", "收到停止请求，正在中止当前采集...");
				this.onAbortCb?.();
			});
			shadow.getElementById("dc-whisper-all")?.addEventListener("click", () => {
				if (this.running) return;
				this.onCollectAllWhispersCb?.();
			});
			shadow.getElementById("dc-album-all")?.addEventListener("click", () => {
				if (this.running) return;
				this.onCollectAlbumVoicesCb?.();
			});
			shadow.getElementById("dc-notices")?.addEventListener("click", () => {
				if (this.running) return;
				this.onCollectNoticesCb?.();
			});
			shadow.getElementById("dc-mypage-csv")?.addEventListener("click", () => {
				this.onExportUntranslatedMypageCb?.();
			});
			shadow.getElementById("dc-mypage-json")?.addEventListener("click", () => {
				this.onExportMypageJsonCb?.();
			});
			shadow.getElementById("dc-mypage-clear")?.addEventListener("click", () => {
				this.onClearMypageCacheCb?.();
			});
			for (const entry of this.logs) this.renderLog(entry);
			if (!this.running) this.setRunningState(false, "待命");
			this.syncMypageButtons();
		}
	};
	var STORY_RADAR_ENABLED_KEY = "sczh:storyRadar";
	var STORY_RADAR_BASELINE_KEY = "sczh:storyRadarBaseline";
	var STORY_RADAR_CATEGORIES = new Set([
		"produce_events",
		"support_events",
		"game_event_communications",
		"special_communications",
		"produce_communications",
		"produce_communication_auditions",
		"produce_communication_cheers",
		"produce_communication_judges",
		"produce_communication_promise_results",
		"produce_communication_televisions",
		"produce_communications_promises",
		"support_skills",
		"mypage_communications",
		"business_unit_communication"
	]);
	var RADAR_CHARACTER_NAMES = {
		"001": "樱木真乃",
		"002": "风野灯织",
		"003": "八宫巡",
		"004": "月冈恋钟",
		"005": "田中摩美美",
		"006": "白濑咲耶",
		"007": "三峰结华",
		"008": "幽谷雾子",
		"009": "小宫果穗",
		"010": "园田智代子",
		"011": "西城树里",
		"012": "杜野凛世",
		"013": "有栖川夏叶",
		"014": "大崎甘奈",
		"015": "大崎甜花",
		"016": "桑山千雪",
		"017": "芹泽朝日",
		"018": "黛冬优子",
		"019": "和泉爱依",
		"020": "浅仓透",
		"021": "樋口圆香",
		"022": "福丸小糸",
		"023": "市川雏菜",
		"024": "七草日花",
		"025": "绯田美琴",
		"026": "斑鸠路加",
		"027": "铃木羽那",
		"028": "郁田阳希",
		"091": "七草叶月"
	};
	function readStoryRadarFlag() {
		try {
			return localStorage.getItem(STORY_RADAR_ENABLED_KEY) === "on";
		} catch {
			return false;
		}
	}
	function toggleStoryRadarFlag() {
		const next = !readStoryRadarFlag();
		try {
			localStorage.setItem(STORY_RADAR_ENABLED_KEY, next ? "on" : "off");
		} catch {}
		return next;
	}
	function readStoryRadarBaseline() {
		try {
			const raw = localStorage.getItem(STORY_RADAR_BASELINE_KEY);
			if (!raw) return null;
			const parsed = JSON.parse(raw);
			if (!Array.isArray(parsed.paths)) return null;
			return {
				savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : "",
				paths: parsed.paths.filter((p) => typeof p === "string" && p.length > 0)
			};
		} catch {
			return null;
		}
	}
	function writeStoryRadarBaseline(paths, savedAt = new Date().toISOString()) {
		const baseline = {
			savedAt,
			paths: Array.from(new Set(paths)).sort()
		};
		try {
			localStorage.setItem(STORY_RADAR_BASELINE_KEY, JSON.stringify(baseline));
		} catch {}
		return baseline;
	}
	function parseRadarStoryUrl(rawUrl) {
		if (typeof rawUrl !== "string" || !rawUrl) return null;
		const match = rawUrl.replace(/\\/g, "/").replace(/[?#].*$/, "").replace(/^\/+/, "").match(/(?:^|\/)json\/([a-z0-9_-]+)\/([a-z0-9_-]+)\.json$/i);
		if (!match) return null;
		const category = match[1].toLowerCase();
		if (!STORY_RADAR_CATEGORIES.has(category)) return null;
		const storyId = match[2];
		const entry = {
			path: normalizeStoryPath(`${category}/${storyId}.json`),
			category,
			storyId
		};
		if (category === "produce_events" && /^[23]\d{8}$/.test(storyId)) {
			const characterId = storyId.slice(1, 4);
			entry.characterId = characterId;
			entry.characterName = RADAR_CHARACTER_NAMES[characterId] ?? "";
			entry.cardType = storyId[0] === "2" ? "Produce" : "Support";
			entry.cardSequence = storyId.slice(4, 7);
			entry.storySequence = storyId.slice(7, 9);
		}
		return entry;
	}
	function extractRadarStoriesFromUrls(urls) {
		const map = new Map();
		for (const raw of urls) {
			const entry = parseRadarStoryUrl(raw);
			if (entry && !map.has(entry.path)) map.set(entry.path, entry);
		}
		return Array.from(map.values()).sort((a, b) => a.path.localeCompare(b.path));
	}
	function countByCategory(entries) {
		const counts = {};
		for (const e of entries) counts[e.category] = (counts[e.category] ?? 0) + 1;
		return counts;
	}
	function scanRadarDiff(params) {
		const scannedAt = params.scannedAt ?? new Date().toISOString();
		const entries = extractRadarStoriesFromUrls(params.urls);
		const allPaths = entries.map((e) => e.path);
		const uncoveredStories = entries.filter((e) => !params.storyIndexKeys.has(e.path));
		const baselineSet = params.baseline ? new Set(params.baseline.paths) : null;
		const newSinceBaseline = baselineSet ? entries.filter((e) => !baselineSet.has(e.path)) : [];
		return {
			scannedAt,
			totalGameStories: entries.length,
			hasBaseline: Boolean(params.baseline),
			baselineSavedAt: params.baseline?.savedAt ?? null,
			newSinceBaseline,
			uncoveredStories,
			byCategory: countByCategory(uncoveredStories),
			newByCategory: countByCategory(newSinceBaseline),
			allPaths
		};
	}
	function formatRadarSummaryText(result) {
		const lines = [
			`ShinyColors-zh 新剧情雷达扫描报告 (${result.scannedAt})`,
			`游戏清单剧情总数: ${result.totalGameStories}`,
			`汉化包未覆盖总计: ${result.uncoveredStories.length}`,
			result.hasBaseline ? `相对上次基线新增: ${result.newSinceBaseline.length} (基线时间: ${result.baselineSavedAt})` : "相对上次基线新增: 首次扫描（已自动建立基线）"
		];
		if (result.newSinceBaseline.length > 0) {
			lines.push("", "=== 本次新上线剧情 ===");
			for (const item of result.newSinceBaseline.slice(0, 60)) {
				const tag = item.characterName ? ` [${item.cardType === "Produce" ? "P卡" : "S卡"}·${item.characterName}]` : "";
				lines.push(`- ${item.path}${tag}`);
			}
			if (result.newSinceBaseline.length > 60) lines.push(`... 其余 ${result.newSinceBaseline.length - 60} 话详见导出 JSON`);
		}
		return lines.join("\n");
	}
	var ASSET_GATEWAY_URL_KEY = "sczh:assetGatewayUrl";
	var ASSET_GATEWAY_TOKEN_KEY = "sczh:assetGatewayToken";
	var DEFAULT_ASSET_GATEWAY_URL = "https://assets.283-studio.org";
	var DATASITE_API_ROOT = "https://api.shinycolors.moe";
	function readAssetGatewayConfig() {
		try {
			const url = (localStorage.getItem("sczh:assetGatewayUrl") || "https://assets.283-studio.org").trim().replace(/\/+$/, "");
			const token = (localStorage.getItem("sczh:assetGatewayToken") || "").trim();
			return {
				url: url || "https://assets.283-studio.org",
				token
			};
		} catch {
			return {
				url: DEFAULT_ASSET_GATEWAY_URL,
				token: ""
			};
		}
	}
	function writeAssetGatewayConfig(cfg) {
		const current = readAssetGatewayConfig();
		const nextUrl = (cfg.url !== void 0 ? cfg.url : current.url).trim().replace(/\/+$/, "") || "https://assets.283-studio.org";
		const nextToken = (cfg.token !== void 0 ? cfg.token : current.token).trim();
		try {
			localStorage.setItem(ASSET_GATEWAY_URL_KEY, nextUrl);
			if (nextToken) localStorage.setItem(ASSET_GATEWAY_TOKEN_KEY, nextToken);
			else localStorage.removeItem(ASSET_GATEWAY_TOKEN_KEY);
		} catch {}
		return {
			url: nextUrl,
			token: nextToken
		};
	}
	function gmRequest(details) {
		const timeoutMs = details.timeout ?? 15e3;
		return new Promise((resolve, reject) => {
			if (details.signal?.aborted) {
				reject(new Error("Aborted"));
				return;
			}
			let settled = false;
			let gmHandle;
			let hardTimer = null;
			const cleanup = () => {
				if (hardTimer) {
					clearTimeout(hardTimer);
					hardTimer = null;
				}
				details.signal?.removeEventListener("abort", onExternalAbort);
			};
			const fail = (err) => {
				if (settled) return;
				settled = true;
				cleanup();
				reject(err);
			};
			const succeed = (val) => {
				if (settled) return;
				settled = true;
				cleanup();
				resolve(val);
			};
			const onExternalAbort = () => {
				try {
					gmHandle?.abort?.();
				} catch {}
				fail(new Error("Aborted"));
			};
			details.signal?.addEventListener("abort", onExternalAbort, { once: true });
			hardTimer = setTimeout(() => {
				try {
					gmHandle?.abort?.();
				} catch {}
				fail(new Error(`Request timeout (${timeoutMs}ms)`));
			}, timeoutMs + 1500);
			if (typeof GM_xmlhttpRequest === "function") {
				try {
					gmHandle = GM_xmlhttpRequest({
						method: details.method,
						url: details.url,
						headers: details.headers,
						data: details.data,
						responseType: details.responseType,
						timeout: timeoutMs,
						onload: (res) => succeed({
							status: res.status,
							responseText: res.responseText ?? "",
							response: res.response,
							responseHeaders: res.responseHeaders ?? ""
						}),
						onerror: (err) => fail(new Error(String(err || "GM_xmlhttpRequest error"))),
						ontimeout: () => fail(new Error(`GM timeout (${timeoutMs}ms)`)),
						onabort: () => fail(new Error("GM aborted"))
					});
				} catch (err) {
					fail(err instanceof Error ? err : new Error(String(err)));
				}
				return;
			}
			const controller = new AbortController();
			const fetchTimer = setTimeout(() => controller.abort(), timeoutMs);
			fetch(details.url, {
				method: details.method,
				headers: details.headers,
				body: details.data,
				signal: controller.signal
			}).then(async (resp) => {
				const responseText = details.responseType === "arraybuffer" ? "" : await resp.text();
				const response = details.responseType === "arraybuffer" ? await resp.arrayBuffer() : responseText;
				const headerLines = [];
				resp.headers.forEach((v, k) => headerLines.push(`${k}: ${v}`));
				succeed({
					status: resp.status,
					responseText,
					response,
					responseHeaders: headerLines.join("\n")
				});
			}).catch((err) => fail(err instanceof Error ? err : new Error(String(err)))).finally(() => clearTimeout(fetchTimer));
		});
	}
	function extractHeader(rawHeaders, name) {
		const lower = name.toLowerCase();
		for (const line of rawHeaders.split(/\r?\n/)) {
			const idx = line.indexOf(":");
			if (idx <= 0) continue;
			if (line.slice(0, idx).trim().toLowerCase() === lower) return line.slice(idx + 1).trim();
		}
		return "";
	}
	var cachedAssetUrlTransformer = null;
	function extractExportedFunction(value) {
		const queue = [value];
		const seen = new Set();
		while (queue.length > 0 && seen.size < 12) {
			const candidate = queue.shift();
			if (!candidate || seen.has(candidate)) continue;
			seen.add(candidate);
			if (typeof candidate === "function") return candidate;
			if (typeof candidate !== "object") continue;
			const rec = candidate;
			for (const key of ["A", "default"]) try {
				if (rec[key]) queue.push(rec[key]);
			} catch {}
		}
		return null;
	}
	function findAssetUrlTransformer(requireFn) {
		if (cachedAssetUrlTransformer) return cachedAssetUrlTransformer;
		if (!requireFn?.m) return null;
		for (const id of Object.keys(requireFn.m)) {
			const factory = requireFn.m[id];
			if (typeof factory !== "function") continue;
			let src = "";
			try {
				src = Function.prototype.toString.call(factory);
			} catch {
				continue;
			}
			if (!src.includes("invalid path") || !src.includes("encryptPath") || !src.includes("ENABLE_CRYPTO")) continue;
			try {
				const resolver = extractExportedFunction(requireFn(id));
				if (resolver) {
					cachedAssetUrlTransformer = resolver;
					return resolver;
				}
			} catch {}
		}
		return null;
	}
	function buildOfficialAssetUrl(assetMap, requireFn, relativePath, cardHash) {
		const win = getPageWindow();
		const root = String(win.primEnv?.ASSET_ROOT || "").replace(/\/+$/, "");
		if (!root) return null;
		const cleanRel = relativePath.replace(/^\/+/, "");
		const plainUrl = `${root}/${cardHash ? cleanRel.replace(/([^/]+)$/, `${cardHash}_$1`) : cleanRel}`;
		const transformer = findAssetUrlTransformer(requireFn);
		let resolved = plainUrl;
		if (transformer) try {
			const out = transformer(plainUrl);
			if (typeof out !== "string" || !out) return null;
			resolved = out;
		} catch {
			return null;
		}
		else if (win.primEnv?.ENABLE_CRYPTO) return null;
		if (resolved.startsWith("//")) resolved = `${location.protocol}${resolved}`;
		const qs = typeof assetMap?.getQueryString === "function" ? assetMap.getQueryString(plainUrl) || assetMap.getQueryString(cleanRel) || "" : "";
		if (qs && !resolved.includes("?")) resolved += qs;
		return resolved;
	}
	async function checkGatewayR2Asset(gatewayUrl, relPath, signal) {
		const encoded = relPath.split("/").map(encodeURIComponent).join("/");
		try {
			const res = await gmRequest({
				method: "HEAD",
				url: `${gatewayUrl}/assets/${encoded}?_=${Date.now()}`,
				headers: { "Cache-Control": "no-cache" },
				timeout: 8e3,
				signal
			});
			if (res.status !== 200) return "miss";
			const src = extractHeader(res.responseHeaders, "x-asset-source").toLowerCase();
			if (src === "r2-hit") return "r2-hit";
			if (src === "fallback-archived") return "fallback-archived";
			return "miss";
		} catch {
			return "miss";
		}
	}
	async function existsInGatewayR2(gatewayUrl, relPath, signal) {
		return await checkGatewayR2Asset(gatewayUrl, relPath, signal) !== "miss";
	}
	async function uploadBinaryToGateway(cfg, relPath, buffer, contentType, signal, timeoutMs = 18e3) {
		const encoded = relPath.split("/").map(encodeURIComponent).join("/");
		const res = await gmRequest({
			method: "PUT",
			url: `${cfg.url}/api/upload/${encoded}`,
			headers: {
				Authorization: `Bearer ${cfg.token}`,
				"Content-Type": contentType
			},
			data: buffer,
			timeout: timeoutMs,
			signal
		});
		if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}: ${res.responseText.slice(0, 140)}`);
	}
	async function pushStorySnapshotToGateway(snapshot, cfg = readAssetGatewayConfig()) {
		if (!cfg.token) throw new Error("请先配置自有资源网关 ADMIN_TOKEN");
		const cleanInfo = snapshot.path.replace(/^\/+/, "");
		const relPath = cleanInfo.startsWith("json/") ? cleanInfo : `json/${cleanInfo}`;
		const jsonText = JSON.stringify(snapshot.items);
		const encoded = relPath.split("/").map(encodeURIComponent).join("/");
		const res = await gmRequest({
			method: "PUT",
			url: `${cfg.url}/api/upload/${encoded}`,
			headers: {
				Authorization: `Bearer ${cfg.token}`,
				"Content-Type": "application/json; charset=utf-8"
			},
			data: jsonText,
			timeout: 25e3
		});
		if (res.status < 200 || res.status >= 300) throw new Error(`上传剧情失败 (HTTP ${res.status}): ${res.responseText.slice(0, 140)}`);
		return {
			path: relPath,
			bytes: jsonText.length
		};
	}
	function dateStrToUnix(dateStr) {
		if (!dateStr) return void 0;
		const ms = Date.parse(`${dateStr}T00:00:00+09:00`);
		return Number.isFinite(ms) ? Math.floor(ms / 1e3) : void 0;
	}
	async function sleepMs(ms) {
		await new Promise((resolve) => setTimeout(resolve, ms));
	}
	function buildKnownStorySet(assetMap) {
		if (!assetMap || typeof assetMap.getUrls !== "function") return null;
		const urls = assetMap.getUrls();
		if (!Array.isArray(urls) || urls.length === 0) return null;
		const set = new Set();
		for (const raw of urls) {
			if (typeof raw !== "string") continue;
			const m = raw.replace(/\\/g, "/").replace(/[?#].*$/, "").match(/(?:^|\/)json\/([a-z0-9_-]+\/[a-z0-9_-]+\.json)$/i);
			if (m) set.add(m[1].toLowerCase());
		}
		return set.size > 0 ? set : null;
	}
	var WHISPER_AUDIO_PATH_RE = /(?:^|\/)(sounds\/voice\/whisper\/(\d{6,12})\/([^/?#]+\.(?:m4a|mp3|ogg|wav)))$/i;
	function guessAudioContentType(relPath) {
		const lower = relPath.toLowerCase();
		if (lower.endsWith(".m4a")) return "audio/mp4";
		if (lower.endsWith(".mp3")) return "audio/mpeg";
		if (lower.endsWith(".ogg")) return "audio/ogg";
		if (lower.endsWith(".wav")) return "audio/wav";
		return "application/octet-stream";
	}
	function isLikelyAudioBuffer(buf) {
		if (buf.byteLength < 512) return false;
		const view = new Uint8Array(buf, 0, Math.min(buf.byteLength, 64));
		let pos = 0;
		while (pos < view.length && (view[pos] === 32 || view[pos] === 9 || view[pos] === 10 || view[pos] === 13)) pos += 1;
		const first = view[pos] ?? 0;
		return first !== 60 && first !== 123 && first !== 91;
	}
	function discoverWhisperAssetsFromUrls(urls, filterSupportIdolId) {
		const filterId = filterSupportIdolId?.trim() || "";
		const byCard = new Map();
		const seenRel = new Set();
		const diagnosticSamples = [];
		for (const raw of urls) {
			if (typeof raw !== "string" || !raw) continue;
			const cleaned = raw.replace(/\\/g, "/").replace(/[?#].*$/, "");
			if (diagnosticSamples.length < 5 && /whisper/i.test(cleaned)) diagnosticSamples.push(cleaned);
			const match = cleaned.match(WHISPER_AUDIO_PATH_RE);
			if (!match) continue;
			const relPath = match[1];
			const supportIdolId = match[2];
			const filename = match[3];
			if (filterId && supportIdolId !== filterId) continue;
			const dedupKey = relPath.toLowerCase();
			if (seenRel.has(dedupKey)) continue;
			seenRel.add(dedupKey);
			let list = byCard.get(supportIdolId);
			if (!list) {
				list = [];
				byCard.set(supportIdolId, list);
			}
			list.push({
				supportIdolId,
				filename,
				relPath,
				rawAssetPath: cleaned
			});
		}
		let totalTracks = 0;
		for (const list of byCard.values()) {
			list.sort((a, b) => a.filename.localeCompare(b.filename, void 0, {
				numeric: true,
				sensitivity: "base"
			}));
			totalTracks += list.length;
		}
		return {
			byCard,
			totalTracks,
			diagnosticSamples
		};
	}
	function discoverWhisperAssetsInAssetMap(assetMap, filterSupportIdolId) {
		if (!assetMap || typeof assetMap.getUrls !== "function") return {
			byCard: new Map(),
			totalTracks: 0,
			diagnosticSamples: []
		};
		const urls = assetMap.getUrls();
		if (!Array.isArray(urls) || urls.length === 0) return {
			byCard: new Map(),
			totalTracks: 0,
			diagnosticSamples: []
		};
		return discoverWhisperAssetsFromUrls(urls, filterSupportIdolId);
	}
	function deriveCharacterIdFromCardId(cardId) {
		if (!/^[12]\d{9}$/.test(cardId)) return void 0;
		const num = Number(cardId.slice(3, 6));
		if (!Number.isFinite(num) || num <= 0 || num > 99) return void 0;
		return String(num);
	}
	function discoverCardIdsFromUrls(urls) {
		const produceSet = new Set();
		const supportSet = new Set();
		for (const raw of urls) {
			if (typeof raw !== "string" || !raw) continue;
			const cleaned = raw.replace(/\\/g, "/").replace(/[?#].*$/, "");
			const pMatch = cleaned.match(/(?:^|\/)(?:images\/content\/idols\/(?:icon|card|fes_card|sd|stand)\/|movies\/idols\/card\/)(1\d{9})(?:\.[a-z0-9]+)$/i);
			if (pMatch) {
				produceSet.add(pMatch[1]);
				continue;
			}
			const sMatch = cleaned.match(/(?:^|\/)images\/content\/support_idols\/(?:icon|card)\/(2\d{9})(?:\.[a-z0-9]+)$/i) ?? cleaned.match(/(?:^|\/)sounds\/voice\/whisper\/(2\d{9})\//i);
			if (sMatch) supportSet.add(sMatch[1]);
		}
		return {
			produceIds: Array.from(produceSet).sort(),
			supportIds: Array.from(supportSet).sort()
		};
	}
	function selectOfficialNewCardCandidates(params) {
		const hotKeys = new Set();
		for (const entry of params.radarNewEntries ?? []) {
			if (entry.category !== "produce_events" || !entry.cardType || !entry.characterId) continue;
			const charNum = String(Number(entry.characterId));
			if (charNum && charNum !== "NaN") hotKeys.add(`${entry.cardType}:${charNum}`);
		}
		const candidates = [];
		const pushCard = (enzaId, isProduce) => {
			if (params.existingCardIds.has(enzaId)) return;
			const charId = deriveCharacterIdFromCardId(enzaId);
			const isPromo = enzaId[1] === "9";
			const key = charId ? `${isProduce ? "Produce" : "Support"}:${charId}` : "";
			const matchedRadar = Boolean(key && hotKeys.has(key));
			const tier = matchedRadar && !isPromo ? 0 : !isPromo ? 1 : matchedRadar ? 2 : 3;
			const seq = Number(enzaId.slice(6, 9)) || 0;
			candidates.push({
				enzaId,
				isProduce,
				matchedRadar,
				tier,
				seq
			});
		};
		for (const id of params.discovered.produceIds) pushCard(id, true);
		for (const id of params.discovered.supportIds) pushCard(id, false);
		candidates.sort((a, b) => {
			if (a.tier !== b.tier) return a.tier - b.tier;
			if (a.seq !== b.seq) return b.seq - a.seq;
			return b.enzaId.localeCompare(a.enzaId);
		});
		const cap = Math.max(1, params.limit ?? 20);
		return candidates.slice(0, cap).map(({ enzaId, isProduce, matchedRadar }) => ({
			enzaId,
			isProduce,
			matchedRadar
		}));
	}
	function buildRadarCatalogUpsertItems(params) {
		const nowUnix = params.nowUnix ?? Math.floor(Date.now() / 1e3);
		const gameEventGroups = new Map();
		const preloadedCardGroups = new Map();
		const specialPaths = [];
		const seenSpecialPaths = new Set();
		for (const raw of params.readyPaths) {
			const clean = raw.trim().replace(/^\/+/, "").replace(/^assets\/json\//, "").replace(/^json\//, "");
			if (!clean || params.existingStoryPaths.has(clean.toLowerCase())) continue;
			const eventMatch = clean.match(/^game_event_communications\/(\d{7})(\d{2})\.json$/i);
			if (eventMatch) {
				const prefix = eventMatch[1];
				const epNum = Number(eventMatch[2]);
				const list = gameEventGroups.get(prefix) ?? [];
				if (!list.some((x) => x.path === clean)) {
					list.push({
						epNum,
						path: clean
					});
					gameEventGroups.set(prefix, list);
				}
				continue;
			}
			const cardEventMatch = clean.match(/^produce_events\/([23])(\d{3})(\d{3})(\d{2})\.json$/i);
			if (cardEventMatch) {
				const isProduce = cardEventMatch[1] === "2";
				const charId3 = cardEventMatch[2];
				const cardSeq = cardEventMatch[3];
				const epNum = Number(cardEventMatch[4]);
				const key = `${cardEventMatch[1]}-${charId3}-${cardSeq}`;
				let group = preloadedCardGroups.get(key);
				if (!group) {
					group = {
						isProduce,
						charId3,
						cardSeq,
						eps: []
					};
					preloadedCardGroups.set(key, group);
				}
				if (!group.eps.some((x) => x.path === clean)) group.eps.push({
					epNum,
					path: clean
				});
				continue;
			}
			const specialMatch = clean.match(/^special_communications\/([a-z0-9_-]+)\.json$/i);
			if (specialMatch && !seenSpecialPaths.has(clean.toLowerCase())) {
				seenSpecialPaths.add(clean.toLowerCase());
				specialPaths.push({
					storyId: specialMatch[1],
					path: clean
				});
			}
		}
		const items = [];
		for (const [, group] of Array.from(preloadedCardGroups.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
			group.eps.sort((a, b) => a.epNum - b.epNum || a.path.localeCompare(b.path));
			const charName = RADAR_CHARACTER_NAMES[group.charId3] || group.charId3;
			const charNum = String(Number(group.charId3));
			const communications = group.eps.map((ep) => ({
				name: ep.epNum === 11 && group.isProduce ? "True End" : `第${ep.epNum}話`,
				title: ep.epNum === 11 && group.isProduce ? "True End" : `Episode ${String(ep.epNum).padStart(2, "0")}`,
				jsonPath: ep.path
			}));
			items.push({
				group: group.isProduce ? "produceIdolEvents" : "supportIdolEvents",
				entry: {
					characterId: charNum !== "NaN" ? charNum : void 0,
					openAt: nowUnix,
					name: `【待命名新卡 ${charName}】${group.isProduce ? "P卡" : "S卡"} #${group.cardSeq}`,
					communications
				}
			});
		}
		for (const [prefix, eps] of Array.from(gameEventGroups.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
			eps.sort((a, b) => a.epNum - b.epNum || a.path.localeCompare(b.path));
			const communications = eps.map((ep) => ({
				name: ep.epNum === 1 ? "オープニング" : `第${ep.epNum - 1}話`,
				title: `Episode ${String(ep.epNum).padStart(2, "0")}`,
				jsonPath: ep.path
			}));
			items.push({
				group: "gameEvents",
				entry: {
					openAt: nowUnix,
					name: `活动剧情 #${prefix}`,
					communications
				}
			});
		}
		for (const sp of specialPaths.sort((a, b) => a.path.localeCompare(b.path))) items.push({
			group: "specialEvents",
			entry: {
				openAt: nowUnix,
				name: `特别剧情 #${sp.storyId}`,
				communications: [{
					name: sp.storyId,
					title: sp.storyId,
					jsonPath: sp.path
				}]
			}
		});
		return items;
	}
	async function fetchGatewayCatalogSnapshot(gatewayUrl, signal) {
		const existingCardIds = new Set();
		const existingStoryPaths = new Set();
		try {
			const res = await gmRequest({
				method: "GET",
				url: `${gatewayUrl}/catalog?_=${Date.now()}`,
				headers: { "Cache-Control": "no-cache" },
				timeout: 12e3,
				signal
			});
			if (res.status !== 200) return {
				loaded: false,
				existingCardIds,
				existingStoryPaths
			};
			const parsed = JSON.parse(res.responseText);
			for (const group of [
				"produceIdolEvents",
				"supportIdolEvents",
				"gameEvents",
				"specialEvents",
				"characterEvents"
			]) {
				const entries = parsed[group];
				if (!Array.isArray(entries)) continue;
				for (const rawEntry of entries) {
					if (!rawEntry || typeof rawEntry !== "object") continue;
					const entry = rawEntry;
					const cardMatch = (typeof entry.thumb === "string" ? entry.thumb : "").match(/(?:^|\/)(?:idols|support_idols)\/icon\/([12]\d{9})\.[a-z0-9]+$/i);
					if (cardMatch) existingCardIds.add(cardMatch[1]);
					const comms = entry.communications;
					if (Array.isArray(comms)) for (const rawComm of comms) {
						if (!rawComm || typeof rawComm !== "object") continue;
						const norm = (typeof rawComm.jsonPath === "string" ? rawComm.jsonPath : "").trim().replace(/^\/+/, "").replace(/^assets\/json\//, "").replace(/^json\//, "").toLowerCase();
						if (norm) existingStoryPaths.add(norm);
					}
				}
			}
			return {
				loaded: true,
				existingCardIds,
				existingStoryPaths
			};
		} catch {
			return {
				loaded: false,
				existingCardIds,
				existingStoryPaths
			};
		}
	}
	var OBSERVED_OFFICIAL_CARD_PATH_RE = /(?:gacha|statusMax|characterAlbums|userIdols|userSupportIdols)/i;
	var observedOfficialCards = new Map();
	function getObservedOfficialCards() {
		return Array.from(observedOfficialCards.values());
	}
	function mergeObservedCardMeta(next) {
		const prev = observedOfficialCards.get(next.cardId);
		if (!prev) {
			observedOfficialCards.set(next.cardId, next);
			return;
		}
		const eventMap = new Map();
		for (const ev of prev.events) eventMap.set(ev.eventId, ev);
		for (const ev of next.events) {
			const old = eventMap.get(ev.eventId);
			eventMap.set(ev.eventId, {
				eventId: ev.eventId,
				title: ev.title || old?.title || ""
			});
		}
		observedOfficialCards.set(next.cardId, {
			cardId: next.cardId,
			isProduce: next.isProduce,
			cardHash: next.cardHash || prev.cardHash,
			cardName: next.cardName || prev.cardName,
			events: Array.from(eventMap.values())
		});
	}
	function recordObservedOfficialCardsFromApi(reqPath, body) {
		if (!body || typeof body !== "object") return 0;
		if (reqPath && !OBSERVED_OFFICIAL_CARD_PATH_RE.test(reqPath)) return 0;
		let found = 0;
		let visitedCount = 0;
		const seen = new WeakSet();
		const walk = (node, depth) => {
			if (!node || typeof node !== "object" || depth > 5 || visitedCount >= 400) return;
			if (seen.has(node)) return;
			seen.add(node);
			visitedCount += 1;
			if (Array.isArray(node)) {
				for (const item of node) {
					if (visitedCount >= 400) break;
					walk(item, depth + 1);
				}
				return;
			}
			const rec = node;
			const rawId = typeof rec.id === "string" || typeof rec.id === "number" ? String(rec.id).trim() : "";
			const rawHash = typeof rec.hash === "string" ? rec.hash.trim() : "";
			if (/^[12]\d{9}$/.test(rawId) && /^[a-f0-9]{16,64}$/i.test(rawHash)) {
				const meta = extractCardMetaFromStatusMax(rec, rawId[0] === "1", rawId);
				if (meta && meta.cardHash) {
					mergeObservedCardMeta(meta);
					found += 1;
				}
			}
			for (const key of Object.keys(rec)) {
				if (visitedCount >= 400) break;
				const child = rec[key];
				if (child && typeof child === "object") walk(child, depth + 1);
			}
		};
		walk(body, 0);
		return found;
	}
	function extractCardMetaFromStatusMax(response, isProduce, cardId) {
		if (!response || typeof response !== "object") return null;
		const rec = response;
		const body = rec.body && typeof rec.body === "object" ? rec.body : rec;
		const card = isProduce ? body.idol && typeof body.idol === "object" ? body.idol : body : body.supportIdol && typeof body.supportIdol === "object" ? body.supportIdol : body;
		const cardHash = String(card.hash ?? "").trim();
		const cardName = String(card.name ?? "").trim();
		const fields = isProduce ? ["produceIdolEvents", "produceAfterEvents"] : ["produceSupportIdolEvents"];
		const events = [];
		const seen = new Set();
		for (const field of fields) {
			const arr = card[field];
			if (!Array.isArray(arr)) continue;
			for (const ev of arr) {
				if (!ev || typeof ev !== "object") continue;
				const evRec = ev;
				const eventId = String(evRec.id ?? evRec.eventId ?? "").trim();
				if (!/^\d{6,12}$/.test(eventId) || seen.has(eventId)) continue;
				seen.add(eventId);
				events.push({
					eventId,
					title: String(evRec.title ?? evRec.name ?? "").trim()
				});
			}
		}
		if (!cardHash && !cardName && events.length === 0) return null;
		return {
			cardId,
			isProduce,
			cardHash,
			cardName,
			events
		};
	}
	async function fetchCardMetaFromStatusMax(apiClient, isProduce, cardId) {
		if (!apiClient || typeof apiClient.get !== "function") return null;
		try {
			const endpoint = isProduce ? "userIdols/statusMax" : "userSupportIdols/statusMax";
			const query = isProduce ? { idolId: cardId } : { supportIdolId: cardId };
			return extractCardMetaFromStatusMax(await callWithTimeout(apiClient.get(endpoint, query), 1e4), isProduce, cardId);
		} catch {
			return null;
		}
	}
	async function fetchWithRetryAfter(win, url, timeoutMs, signal, onLog) {
		const resp = await fetchWithTimeout(win, url, timeoutMs, signal);
		if (resp.status !== 429 || signal?.aborted) return resp;
		const retryHeader = resp.headers.get("Retry-After");
		let delayMs = 3e3;
		if (retryHeader) {
			const secs = Number(retryHeader);
			if (Number.isFinite(secs) && secs > 0) delayMs = Math.min(15e3, Math.max(1e3, secs * 1e3));
		}
		onLog?.("warn", `官服触发 HTTP 429 限流，退避 ${Math.round(delayMs / 1e3)}s 后重试一次...`);
		await sleepMs(delayMs);
		if (signal?.aborted) throw new Error("Aborted");
		return fetchWithTimeout(win, url, timeoutMs, signal);
	}
	async function convertWebpToPngIfNeeded(win, buf, contentType) {
		const view = new Uint8Array(buf, 0, Math.min(buf.byteLength, 12));
		if (view.length >= 8 && view[0] === 137 && view[1] === 80 && view[2] === 78 && view[3] === 71) return {
			buf,
			contentType: "image/png"
		};
		if (!(contentType.includes("webp") || view.length >= 12 && view[0] === 82 && view[1] === 73 && view[2] === 70 && view[3] === 70 && view[8] === 87 && view[9] === 69 && view[10] === 66 && view[11] === 80) || typeof win.createImageBitmap !== "function" || typeof document === "undefined") return {
			buf,
			contentType: contentType.startsWith("image/") ? contentType : "image/png"
		};
		try {
			const blob = new Blob([buf], { type: "image/webp" });
			const bmp = await win.createImageBitmap(blob);
			const canvas = document.createElement("canvas");
			canvas.width = bmp.width;
			canvas.height = bmp.height;
			const ctx = canvas.getContext("2d");
			if (!ctx) {
				bmp.close();
				return {
					buf,
					contentType: "image/webp"
				};
			}
			ctx.drawImage(bmp, 0, 0);
			bmp.close();
			const pngBlob = await new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
			if (!pngBlob) return {
				buf,
				contentType: "image/webp"
			};
			return {
				buf: await pngBlob.arrayBuffer(),
				contentType: "image/png"
			};
		} catch {
			return {
				buf,
				contentType: "image/webp"
			};
		}
	}
	function extractWhisperMetaFromStatusMax(response, supportIdolId) {
		const map = new Map();
		if (!response || typeof response !== "object") return map;
		const rec = response;
		const body = rec.body && typeof rec.body === "object" ? rec.body : rec;
		const supportIdol = body.supportIdol && typeof body.supportIdol === "object" ? body.supportIdol : body;
		const rawList = Array.isArray(supportIdol.idolWhisperVoices) ? supportIdol.idolWhisperVoices : Array.isArray(body.idolWhisperVoices) ? body.idolWhisperVoices : [];
		for (const item of rawList) {
			if (!item || typeof item !== "object") continue;
			const it = item;
			const rawId = String(it.id ?? "").trim();
			if (!rawId) continue;
			const paddedId = /^\d+$/.test(rawId) ? rawId.padStart(12, "0") : rawId;
			const filename = `${paddedId}.m4a`;
			const voiceHash = String(it.voiceHash ?? "").trim();
			const title = String(it.title ?? it.name ?? "").trim();
			if (it.idolId && String(it.idolId).trim() && String(it.idolId).trim() !== supportIdolId) continue;
			map.set(filename.toLowerCase(), {
				id: paddedId,
				filename,
				voiceHash,
				title
			});
		}
		return map;
	}
	async function fetchWhisperMetaFromGameApi(apiClient, supportIdolId) {
		if (!apiClient || typeof apiClient.get !== "function") return new Map();
		try {
			return extractWhisperMetaFromStatusMax(await callWithTimeout(apiClient.get("userSupportIdols/statusMax", { supportIdolId }), 1e4), supportIdolId);
		} catch {
			return new Map();
		}
	}
	async function upsertWhisperTitlesToGateway(cfg, supportIdolId, titles, signal) {
		if (Object.keys(titles).length === 0) return false;
		try {
			const res = await gmRequest({
				method: "PUT",
				url: `${cfg.url}/api/whisper/${encodeURIComponent(supportIdolId)}/meta`,
				headers: {
					Authorization: `Bearer ${cfg.token}`,
					"Content-Type": "application/json"
				},
				data: JSON.stringify({ titles }),
				timeout: 12e3,
				signal
			});
			return res.status >= 200 && res.status < 300;
		} catch {
			return false;
		}
	}
	async function fetchExistingWhisperCardState(gatewayUrl, supportIdolId, signal) {
		const filenames = new Set();
		let untitledCount = 0;
		try {
			const res = await gmRequest({
				method: "GET",
				url: `${gatewayUrl}/api/whisper/${encodeURIComponent(supportIdolId)}?_=${Date.now()}`,
				headers: { "Cache-Control": "no-cache" },
				timeout: 8e3,
				signal
			});
			if (res.status === 200 && res.responseText) {
				const parsed = JSON.parse(res.responseText);
				for (const t of parsed.tracks ?? []) {
					if (!t?.filename) continue;
					filenames.add(t.filename.toLowerCase());
					const stem = t.filename.replace(/\.[^.]+$/, "");
					if (!t.title || t.title.trim() === stem) untitledCount += 1;
				}
			}
		} catch {}
		return {
			filenames,
			untitledCount
		};
	}
	function isGachaPreviewClip(supportIdolId, filename) {
		return filename.replace(/\.[^.]+$/, "").toLowerCase() === `${supportIdolId}00`.toLowerCase();
	}
	async function syncWhisperVoicesToGateway(opts) {
		const cfg = opts.cfg ?? readAssetGatewayConfig();
		if (!cfg.token) throw new Error("请先配置自有资源网关 ADMIN_TOKEN");
		const discovery = discoverWhisperAssetsInAssetMap(opts.assetMap);
		const targetIds = opts.supportIdolIds && opts.supportIdolIds.length > 0 ? Array.from(new Set(opts.supportIdolIds.map((id) => id.trim()).filter(Boolean))) : Array.from(discovery.byCard.keys()).sort((a, b) => b.localeCompare(a, void 0, { numeric: true }));
		const summary = {
			checkedCards: 0,
			checkedTracks: 0,
			uploadedTracks: 0,
			skippedTracks: 0,
			failedTracks: 0,
			missingCards: []
		};
		if (targetIds.length === 0) {
			opts.onLog?.("info", "当前游戏资源清单未检测到耳语语音 S 卡。");
			return summary;
		}
		opts.onLog?.("info", `全量检索到 ${targetIds.length} 张耳语 S 卡（清单共 ${discovery.totalTracks} 条音频），开始逐卡核验...`);
		let totalPlannedTracks = targetIds.reduce((acc, id) => acc + (discovery.byCard.get(id)?.length ?? 0), 0);
		const win = getPageWindow();
		for (const supportIdolId of targetIds) {
			if (opts.signal?.aborted) break;
			summary.checkedCards += 1;
			const assetTracks = discovery.byCard.get(supportIdolId) ?? [];
			const existingState = opts.force ? {
				filenames: new Set(),
				untitledCount: 0
			} : await fetchExistingWhisperCardState(cfg.url, supportIdolId, opts.signal);
			const nonPreviewAssetTracks = assetTracks.filter((t) => !isGachaPreviewClip(supportIdolId, t.filename));
			if (!opts.force && nonPreviewAssetTracks.length > 0 && nonPreviewAssetTracks.every((t) => existingState.filenames.has(t.filename.toLowerCase())) && existingState.untitledCount === 0) {
				summary.checkedTracks += assetTracks.length;
				summary.skippedTracks += nonPreviewAssetTracks.length;
				opts.onProgress?.(`耳语核验 (${summary.checkedCards}/${targetIds.length}) ${supportIdolId} 已全齐`, summary.checkedTracks, Math.max(1, totalPlannedTracks));
				opts.onLog?.("skip", `[${summary.checkedCards}/${targetIds.length}] 耳语卡 ${supportIdolId}（${nonPreviewAssetTracks.length} 轨）已全部在 R2，跳过`);
				opts.onSummaryChange?.({ ...summary });
				continue;
			}
			const apiMetaMap = await fetchWhisperMetaFromGameApi(opts.apiClient, supportIdolId);
			const trackByFile = new Map();
			for (const t of assetTracks) trackByFile.set(t.filename.toLowerCase(), t);
			for (const [key, meta] of apiMetaMap.entries()) if (!trackByFile.has(key)) {
				const relPath = `sounds/voice/whisper/${supportIdolId}/${meta.filename}`;
				trackByFile.set(key, {
					supportIdolId,
					filename: meta.filename,
					relPath,
					rawAssetPath: relPath
				});
			}
			const tracks = Array.from(trackByFile.values()).sort((a, b) => a.filename.localeCompare(b.filename, void 0, {
				numeric: true,
				sensitivity: "base"
			}));
			if (tracks.length > assetTracks.length) totalPlannedTracks += tracks.length - assetTracks.length;
			if (tracks.length === 0) {
				summary.missingCards.push(supportIdolId);
				const sampleHint = discovery.diagnosticSamples.length > 0 ? `（清单样例：${discovery.diagnosticSamples[0]}）` : "";
				opts.onLog?.("warn", `耳语卡 ${supportIdolId} 未找到可采音轨（清单共含 ${discovery.byCard.size} 张耳语卡）${sampleHint}`);
				opts.onSummaryChange?.({ ...summary });
				continue;
			}
			const hashCount = Array.from(apiMetaMap.values()).filter((m) => m.voiceHash).length;
			opts.onLog?.("info", `[${summary.checkedCards}/${targetIds.length}] 耳语卡 ${supportIdolId} 发现 ${tracks.length} 条记录（正片 voiceHash ${hashCount} 轨），开始补采...`);
			const titlesToSave = {};
			for (const meta of apiMetaMap.values()) if (meta.title) titlesToSave[meta.filename] = meta.title;
			let uploadedInCard = 0;
			for (const track of tracks) {
				if (opts.signal?.aborted) break;
				summary.checkedTracks += 1;
				opts.onProgress?.(`直采耳语 (${summary.checkedCards}/${targetIds.length}) ${supportIdolId}/${track.filename}`, summary.checkedTracks, Math.max(1, totalPlannedTracks));
				const lowerFile = track.filename.toLowerCase();
				const trackMeta = apiMetaMap.get(lowerFile);
				if (!trackMeta && apiMetaMap.size > 0 && isGachaPreviewClip(supportIdolId, track.filename)) {
					opts.onLog?.("skip", `忽略卡池试听切片 ${track.filename}（非正片轨）`);
					continue;
				}
				if (!opts.force && existingState.filenames.has(lowerFile)) {
					summary.skippedTracks += 1;
					opts.onLog?.("skip", `耳语 ${track.relPath} 已在 R2，跳过`);
					opts.onSummaryChange?.({ ...summary });
					continue;
				}
				const voiceHash = trackMeta?.voiceHash || "";
				const cardHash = opts.cardHashes?.get(supportIdolId) || "";
				const urlCandidates = [];
				if (voiceHash) {
					const voiceUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, track.relPath, voiceHash);
					if (voiceUrl) urlCandidates.push(voiceUrl);
				}
				if (cardHash && cardHash !== voiceHash) {
					const hashedUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, track.relPath, cardHash);
					if (hashedUrl && !urlCandidates.includes(hashedUrl)) urlCandidates.push(hashedUrl);
				}
				const plainUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, track.relPath, "");
				if (plainUrl && !urlCandidates.includes(plainUrl)) urlCandidates.push(plainUrl);
				if (urlCandidates.length === 0) {
					summary.failedTracks += 1;
					opts.onLog?.("warn", `耳语 ${track.relPath} 加密地址未就绪`);
					opts.onSummaryChange?.({ ...summary });
					continue;
				}
				const t0 = Date.now();
				let downloadedBuf = null;
				let contentType = guessAudioContentType(track.relPath);
				let lastErr = "";
				for (const officialUrl of urlCandidates) {
					if (opts.signal?.aborted) break;
					try {
						const resp = await fetchWithRetryAfter(win, officialUrl, 6e4, opts.signal, opts.onLog);
						if (!resp.ok) {
							lastErr = `官服 HTTP ${resp.status}`;
							continue;
						}
						const ct = (resp.headers.get("Content-Type") || "").toLowerCase();
						if (ct.includes("text/html")) {
							lastErr = "官服返回 HTML";
							continue;
						}
						const buf = await resp.arrayBuffer();
						if (!isLikelyAudioBuffer(buf)) {
							lastErr = `音频校验失败 (${buf.byteLength} B)`;
							continue;
						}
						downloadedBuf = buf;
						if (ct.startsWith("audio/")) contentType = ct;
						break;
					} catch (err) {
						lastErr = err instanceof Error ? err.message : String(err);
					}
				}
				if (!downloadedBuf) {
					summary.failedTracks += 1;
					opts.onLog?.("err", `耳语 ${track.relPath} 拉取失败：${lastErr || "未知错误"}`);
					opts.onSummaryChange?.({ ...summary });
					continue;
				}
				try {
					await uploadBinaryToGateway(cfg, track.relPath, downloadedBuf, contentType, opts.signal, 9e4);
					summary.uploadedTracks += 1;
					uploadedInCard += 1;
					const sizeMb = (downloadedBuf.byteLength / 1048576).toFixed(2);
					opts.onLog?.("ok", `已上传耳语 ${track.relPath} (${sizeMb} MB, ${Date.now() - t0}ms)`);
					opts.onSummaryChange?.({ ...summary });
					await sleepMs(120);
				} catch (err) {
					summary.failedTracks += 1;
					opts.onLog?.("err", `上传耳语 ${track.relPath} 失败：${err instanceof Error ? err.message : String(err)}`);
					opts.onSummaryChange?.({ ...summary });
				}
			}
			if (!opts.signal?.aborted && Object.keys(titlesToSave).length > 0 && (uploadedInCard > 0 || existingState.untitledCount > 0)) {
				if (await upsertWhisperTitlesToGateway(cfg, supportIdolId, titlesToSave, opts.signal)) opts.onLog?.("ok", `已同步耳语卡 ${supportIdolId} 的 ${Object.keys(titlesToSave).length} 条官服轨目标题`);
			}
		}
		return summary;
	}
	async function fetchWithTimeout(win, url, timeoutMs = 8e3, signal) {
		if (signal?.aborted) throw new Error("Aborted");
		const controller = new AbortController();
		const onAbort = () => controller.abort();
		signal?.addEventListener("abort", onAbort, { once: true });
		const timer = setTimeout(() => controller.abort(), timeoutMs);
		try {
			return await win.fetch(url, {
				credentials: "include",
				cache: "no-store",
				signal: controller.signal
			});
		} finally {
			clearTimeout(timer);
			signal?.removeEventListener("abort", onAbort);
		}
	}
	async function callWithTimeout(promise, timeoutMs = 8e3) {
		let timer = null;
		try {
			return await Promise.race([promise, new Promise((resolve) => {
				timer = setTimeout(() => resolve(null), timeoutMs);
			})]);
		} catch {
			return null;
		} finally {
			if (timer) clearTimeout(timer);
		}
	}
	async function fetchRawOfficialStoryJson(opts) {
		if (opts.signal?.aborted) return null;
		const clean = opts.logicalPath.trim().replace(/^\/+/, "").replace(/^assets\/json\//, "").replace(/^json\//, "");
		if (!clean || !clean.endsWith(".json")) return null;
		if (opts.knownStories && !opts.knownStories.has(clean.toLowerCase())) {
			opts.onLog?.("skip", `剧情 ${clean} 不在当前游戏清单，跳过`);
			return null;
		}
		const win = getPageWindow();
		const officialUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, `json/${clean}`, "");
		let verifiedExists = false;
		if (officialUrl) try {
			const resp = await fetchWithTimeout(win, officialUrl, 8e3, opts.signal);
			if (!resp.ok) {
				const hint = resp.status === 403 || resp.status === 404 ? "（官服维护期可能尚未放行该 CDN 文件）" : "";
				opts.onLog?.("warn", `剧情 ${clean} 官服 HTTP ${resp.status}${hint}`);
				return null;
			}
			verifiedExists = true;
			const text = await resp.text();
			const trimmed = text.replace(/^\uFEFF/, "").trimStart();
			if (trimmed.startsWith("[")) {
				const parsed = JSON.parse(trimmed);
				if (Array.isArray(parsed) && parsed.length > 0) return parsed;
			}
			if (typeof opts.scenarioModule?.decryptResource === "function") try {
				const dec = await callWithTimeout(Promise.resolve(opts.scenarioModule.decryptResource(text)), 4e3);
				const parsed = typeof dec === "string" ? JSON.parse(dec) : dec;
				if (Array.isArray(parsed) && parsed.length > 0) return parsed;
			} catch {}
		} catch (err) {
			opts.onLog?.("warn", `剧情 ${clean} 预拉取失败：${err instanceof Error ? err.message : String(err)}`);
			return null;
		}
		if (!opts.rawScenarioLoad || !verifiedExists && officialUrl) return null;
		const mod = opts.scenarioModule;
		const savedHandleError = mod?._handleError;
		if (mod && typeof savedHandleError === "function") mod._handleError = () => void 0;
		try {
			const res = await callWithTimeout(opts.rawScenarioLoad(`assets/json/${clean}`), 5e3);
			if (Array.isArray(res) && res.length > 0) return res;
			opts.onLog?.("warn", `剧情 ${clean} 解密超时或返回空`);
			return null;
		} finally {
			if (mod && typeof savedHandleError === "function") mod._handleError = savedHandleError;
		}
	}
	async function uploadStoryJsonIfMissing(opts) {
		if (opts.signal?.aborted) return "skipped";
		const clean = opts.logicalPath.trim().replace(/^\/+/, "").replace(/^assets\/json\//, "").replace(/^json\//, "");
		const relPath = `json/${clean}`;
		if (await existsInGatewayR2(opts.cfg.url, relPath, opts.signal)) {
			opts.onLog?.("skip", `${relPath} 已在 R2，跳过`);
			return "skipped";
		}
		const t0 = Date.now();
		const items = await fetchRawOfficialStoryJson({
			logicalPath: clean,
			assetMap: opts.assetMap,
			requireFn: opts.requireFn,
			rawScenarioLoad: opts.rawScenarioLoad,
			scenarioModule: opts.scenarioModule,
			knownStories: opts.knownStories,
			signal: opts.signal,
			onLog: opts.onLog
		});
		if (!items || items.length === 0) return "failed";
		const jsonText = JSON.stringify(items);
		const encoded = relPath.split("/").map(encodeURIComponent).join("/");
		const res = await gmRequest({
			method: "PUT",
			url: `${opts.cfg.url}/api/upload/${encoded}`,
			headers: {
				Authorization: `Bearer ${opts.cfg.token}`,
				"Content-Type": "application/json; charset=utf-8"
			},
			data: jsonText,
			timeout: 15e3,
			signal: opts.signal
		});
		if (res.status >= 200 && res.status < 300) {
			opts.onLog?.("ok", `已上传 ${relPath} (${jsonText.length} B, ${Date.now() - t0}ms)`);
			return "uploaded";
		}
		opts.onLog?.("err", `上传 ${relPath} 失败 (HTTP ${res.status})`);
		return "failed";
	}
	async function syncOfficialStoriesToGateway(opts) {
		const cfg = opts.cfg ?? readAssetGatewayConfig();
		if (!cfg.token) throw new Error("请先配置自有资源网关 ADMIN_TOKEN");
		const knownStories = buildKnownStorySet(opts.assetMap);
		const unique = Array.from(new Set(opts.paths.filter(Boolean))).slice(0, opts.limit ?? 80);
		const summary = {
			checked: 0,
			uploaded: 0,
			skipped: 0,
			failed: 0,
			upsertedCatalogEntries: 0
		};
		const readyPaths = [];
		for (const storyPath of unique) {
			if (opts.signal?.aborted) break;
			summary.checked += 1;
			opts.onProgress?.(`直采雷达剧情 (${summary.checked}/${unique.length}) ${storyPath}`, summary.checked, unique.length);
			try {
				const outcome = await uploadStoryJsonIfMissing({
					cfg,
					logicalPath: storyPath,
					assetMap: opts.assetMap,
					requireFn: opts.requireFn,
					rawScenarioLoad: opts.rawScenarioLoad,
					scenarioModule: opts.scenarioModule,
					knownStories,
					signal: opts.signal,
					onLog: opts.onLog
				});
				if (outcome === "uploaded") {
					summary.uploaded += 1;
					readyPaths.push(storyPath);
					await sleepMs(150);
				} else if (outcome === "skipped") {
					summary.skipped += 1;
					readyPaths.push(storyPath);
				} else summary.failed += 1;
			} catch (err) {
				summary.failed += 1;
				opts.onLog?.("err", `${storyPath} 异常：${err instanceof Error ? err.message : String(err)}`);
			}
		}
		if (!opts.signal?.aborted && summary.failed > 0 && summary.uploaded === 0) opts.onLog?.("warn", `本次雷达有 ${summary.failed} 话拉取/解密未成功；若游戏当前处于维护中，官服通常会在开服前后才放行新剧情文件。`);
		if (!opts.signal?.aborted && opts.registerCatalog !== false && readyPaths.length > 0) {
			let existingStoryPaths = opts.existingStoryPaths;
			if (!existingStoryPaths) {
				const snap = await fetchGatewayCatalogSnapshot(cfg.url, opts.signal);
				if (snap.loaded) existingStoryPaths = snap.existingStoryPaths;
			}
			if (existingStoryPaths) {
				const radarCatalogItems = buildRadarCatalogUpsertItems({
					readyPaths,
					existingStoryPaths
				});
				if (radarCatalogItems.length > 0) {
					opts.onLog?.("info", `正在向 R2 自动登记 ${radarCatalogItems.length} 条雷达新卡/活动/特别剧情目录...`);
					try {
						const upsertRes = await gmRequest({
							method: "POST",
							url: `${cfg.url}/api/catalog/upsert`,
							headers: {
								Authorization: `Bearer ${cfg.token}`,
								"Content-Type": "application/json"
							},
							data: JSON.stringify({ items: radarCatalogItems }),
							timeout: 15e3,
							signal: opts.signal
						});
						if (upsertRes.status >= 200 && upsertRes.status < 300) {
							let added = radarCatalogItems.length;
							try {
								const parsed = JSON.parse(upsertRes.responseText);
								if (typeof parsed.added === "number") added = parsed.added;
							} catch {}
							summary.upsertedCatalogEntries = added;
							if (added > 0) opts.onLog?.("ok", `已自动登记 ${added} 条雷达新卡/活动/特别剧情目录到 R2`);
							else opts.onLog?.("skip", `雷达新卡/活动/特别剧情目录均已在 R2`);
						} else opts.onLog?.("err", `雷达目录登记失败 (HTTP ${upsertRes.status})`);
					} catch (err) {
						opts.onLog?.("err", `雷达目录登记异常：${err instanceof Error ? err.message : String(err)}`);
					}
				}
			}
		}
		return summary;
	}
	async function syncRecentOfficialCardsToGateway(opts) {
		const cfg = opts.cfg ?? readAssetGatewayConfig();
		if (!cfg.token) throw new Error("请先配置自有资源网关 ADMIN_TOKEN");
		opts.onProgress?.("正在比对官服 ASSET_MAP 与自有 R2 目录...", 0, 1);
		const catalogSnap = await fetchGatewayCatalogSnapshot(cfg.url, opts.signal);
		if (catalogSnap.loaded) opts.onLog?.("info", `已加载自有网关目录快照：已有卡片 ${catalogSnap.existingCardIds.size} 张｜剧情 ${catalogSnap.existingStoryPaths.size} 话`);
		else opts.onLog?.("warn", "拉取自有网关 /catalog 失败，将跳过 ASSET_MAP 全量差集比对");
		const assetMapDiff = catalogSnap.loaded && opts.assetMap && typeof opts.assetMap.getUrls === "function" ? selectOfficialNewCardCandidates({
			discovered: discoverCardIdsFromUrls(opts.assetMap.getUrls()),
			existingCardIds: catalogSnap.existingCardIds,
			radarNewEntries: opts.radarNewEntries,
			limit: opts.officialLimit ?? 20
		}) : [];
		const observedCards = getObservedOfficialCards().filter((c) => !catalogSnap.loaded || !catalogSnap.existingCardIds.has(c.cardId)).slice(0, opts.officialLimit ?? 20);
		if (observedCards.length > 0) opts.onLog?.("info", `已无感捕获 ${observedCards.length} 张游戏内已开池新卡元数据（免主动探测，零 1180 风险）`);
		if (assetMapDiff.length > 0) {
			const radarMatched = assetMapDiff.filter((c) => c.matchedRadar).length;
			opts.onLog?.("info", `官服 ASSET_MAP 检测到 ${assetMapDiff.length} 张未入库卡${radarMatched > 0 ? `（含 ${radarMatched} 张匹配雷达角色）` : ""}；为防未开池预载卡触发官服 1180 弹窗，不主动盲查接口——点进游戏抽卡/新卡详情页即可自动捕获。`);
		} else if (catalogSnap.loaded) opts.onLog?.("info", "纯官服 ASSET_MAP 与 R2 目录比对无新增未入库卡片");
		let datasiteCards = [];
		if (!opts.signal?.aborted) {
			opts.onLog?.("info", "正在拉取辅助资料站近期卡片补充元数据 (api.shinycolors.moe，可选)...");
			try {
				const recentRes = await gmRequest({
					method: "GET",
					url: `${DATASITE_API_ROOT}/info/recentUpdate`,
					timeout: 1e4,
					signal: opts.signal
				});
				if (recentRes.status === 200) {
					const recentRaw = JSON.parse(recentRes.responseText);
					datasiteCards = (Array.isArray(recentRaw) ? recentRaw : []).slice(0, opts.limit ?? 8);
				} else opts.onLog?.("warn", `资料站 recentUpdate 返回 HTTP ${recentRes.status}，已跳过（不影响官服直采）`);
			} catch (err) {
				opts.onLog?.("warn", `资料站 recentUpdate 暂不可达（${err instanceof Error ? err.message : String(err)}），继续直采`);
			}
		}
		const datasiteById = new Map();
		for (const dc of datasiteCards) {
			const id = String(dc.enzaId || "").trim();
			if (/^[12]\d{9}$/.test(id)) datasiteById.set(id, dc);
		}
		const tasks = [];
		const seenCardIds = new Set();
		for (const obs of observedCards) {
			if (seenCardIds.has(obs.cardId)) continue;
			seenCardIds.add(obs.cardId);
			const ds = datasiteById.get(obs.cardId);
			tasks.push({
				enzaId: obs.cardId,
				isProduce: obs.isProduce,
				rawType: ds?.cardType || (obs.isProduce ? "P_LIVE" : "S_LIVE"),
				source: "observed",
				observed: obs,
				datasite: ds
			});
		}
		for (const dc of datasiteCards) {
			const enzaId = String(dc.enzaId || "").trim();
			const rawType = String(dc.cardType || "");
			const isProduce = rawType.startsWith("P_");
			const isSupport = rawType.startsWith("S_");
			if (!isProduce && !isSupport || !/^\d{6,12}$/.test(enzaId) || seenCardIds.has(enzaId)) continue;
			seenCardIds.add(enzaId);
			tasks.push({
				enzaId,
				isProduce,
				rawType,
				source: "datasite",
				datasite: dc
			});
		}
		opts.onLog?.("info", `本次待核验卡片共 ${tasks.length} 张（无感捕获 ${observedCards.length} 张），开始逐卡直采...`);
		const knownStories = buildKnownStorySet(opts.assetMap);
		const summary = {
			checkedCards: 0,
			uploadedImages: 0,
			skippedImages: 0,
			uploadedStories: 0,
			skippedStories: 0,
			uploadedWhispers: 0,
			skippedWhispers: 0,
			failedWhispers: 0,
			upsertedCatalogEntries: 0,
			failedCards: 0
		};
		const catalogItems = [];
		const win = getPageWindow();
		for (const task of tasks) {
			if (opts.signal?.aborted) break;
			const { enzaId, isProduce, rawType, source, observed, datasite } = task;
			summary.checkedCards += 1;
			let cardHash = String(observed?.cardHash || datasite?.cardHash || "").trim();
			let statusMaxMeta = observed ?? null;
			if ((!cardHash || source === "observed" && statusMaxMeta && statusMaxMeta.events.length === 0) && opts.apiClient) {
				const fetched = await fetchCardMetaFromStatusMax(opts.apiClient, isProduce, enzaId);
				if (fetched?.cardHash) {
					cardHash = fetched.cardHash;
					statusMaxMeta = fetched;
					opts.onLog?.("info", `通过官服 statusMax 补齐已开池卡 ${enzaId}${fetched.cardName ? ` ${fetched.cardName}` : ""}（话数 ${fetched.events.length}）`);
				}
			}
			const label = statusMaxMeta?.cardName || datasite?.cardName || enzaId;
			opts.onProgress?.(`直采新卡 (${summary.checkedCards}/${tasks.length}) ${label}`, summary.checkedCards, tasks.length);
			opts.onLog?.("info", `[${summary.checkedCards}/${tasks.length}] 检查 ${rawType} ${label} (${enzaId})`);
			const artRelPaths = isProduce ? [
				`images/content/idols/icon/${enzaId}.png`,
				`images/content/idols/card/${enzaId}.jpg`,
				`images/content/idols/fes_card/${enzaId}.jpg`
			] : [`images/content/support_idols/icon/${enzaId}.png`, `images/content/support_idols/card/${enzaId}.jpg`];
			let cardHadErr = false;
			for (const relPath of artRelPaths) {
				if (opts.signal?.aborted) break;
				const isIcon = relPath.includes("/icon/");
				if (await existsInGatewayR2(cfg.url, relPath, opts.signal)) {
					summary.skippedImages += 1;
					opts.onLog?.("skip", `卡图 ${relPath} 已在 R2`);
					opts.onSummaryChange?.({ ...summary });
					continue;
				}
				if (!cardHash) {
					opts.onLog?.("warn", `卡图 ${relPath} 缺少 cardHash，跳过`);
					continue;
				}
				const candidatePaths = isIcon ? [relPath, relPath.replace(/\.png$/i, ".webp")] : [relPath];
				const t0 = Date.now();
				let uploaded = false;
				let lastStatus = 0;
				for (const candPath of candidatePaths) {
					if (opts.signal?.aborted) break;
					const officialUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, candPath, cardHash);
					if (!officialUrl) continue;
					try {
						const resp = await fetchWithRetryAfter(win, officialUrl, 12e3, opts.signal, opts.onLog);
						lastStatus = resp.status;
						if (!resp.ok) continue;
						const ct = (resp.headers.get("Content-Type") || (isIcon ? "image/png" : "image/jpeg")).toLowerCase();
						if (ct.includes("text/html")) continue;
						const rawBuf = await resp.arrayBuffer();
						if (rawBuf.byteLength < (isIcon ? 64 : 512)) continue;
						const finalPayload = isIcon ? await convertWebpToPngIfNeeded(win, rawBuf, ct) : {
							buf: rawBuf,
							contentType: ct.startsWith("image/") ? ct : "image/jpeg"
						};
						await uploadBinaryToGateway(cfg, relPath, finalPayload.buf, finalPayload.contentType, opts.signal);
						summary.uploadedImages += 1;
						opts.onLog?.("ok", `已上传${isIcon ? "图标" : "卡图"} ${relPath} (${Math.round(finalPayload.buf.byteLength / 1024)} KB, ${Date.now() - t0}ms)`);
						opts.onSummaryChange?.({ ...summary });
						uploaded = true;
						break;
					} catch (err) {
						cardHadErr = true;
						opts.onLog?.("err", `卡图 ${relPath} 失败：${err instanceof Error ? err.message : String(err)}`);
						break;
					}
				}
				if (!uploaded && !cardHadErr && lastStatus > 0) opts.onLog?.("warn", `卡图 ${relPath} 官服 HTTP ${lastStatus}`);
			}
			if (!opts.signal?.aborted && isProduce && cardHash) {
				const movieRel = `movies/idols/card/${enzaId}.mp4`;
				if (await existsInGatewayR2(cfg.url, movieRel, opts.signal)) {
					summary.skippedImages += 1;
					opts.onLog?.("skip", `动态卡面 ${movieRel} 已在 R2`);
				} else {
					const movieUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, movieRel, cardHash);
					if (movieUrl) {
						const t0 = Date.now();
						try {
							const resp = await fetchWithRetryAfter(win, movieUrl, 6e4, opts.signal, opts.onLog);
							if (resp.ok) {
								const ct = (resp.headers.get("Content-Type") || "video/mp4").toLowerCase();
								if (!ct.includes("text/html")) {
									const buf = await resp.arrayBuffer();
									if (isLikelyAudioBuffer(buf)) {
										await uploadBinaryToGateway(cfg, movieRel, buf, ct.startsWith("video/") ? ct : "video/mp4", opts.signal, 9e4);
										summary.uploadedImages += 1;
										opts.onLog?.("ok", `已上传动态卡面 ${movieRel} (${(buf.byteLength / 1048576).toFixed(2)} MB, ${Date.now() - t0}ms)`);
										opts.onSummaryChange?.({ ...summary });
									}
								}
							}
						} catch (err) {
							opts.onLog?.("warn", `动态卡面 ${movieRel} 跳过：${err instanceof Error ? err.message : String(err)}`);
						}
					}
				}
			}
			if (opts.signal?.aborted) break;
			let comms = [];
			let resolvedCardName = statusMaxMeta?.cardName || String(datasite?.cardName || "").trim();
			if (statusMaxMeta && statusMaxMeta.events.length > 0) comms = statusMaxMeta.events.map((ev, idx) => ({
				name: `第${idx + 1}話`,
				title: ev.title,
				jsonPath: `produce_events/${ev.eventId}.json`
			}));
			else if (datasite?.cardUuid) try {
				const epEndpoint = isProduce ? "pCardInfo" : "sCardInfo";
				const epField = isProduce ? "cardIdolEvents" : "cardSupportEvents";
				const detailRes = await gmRequest({
					method: "GET",
					url: `${DATASITE_API_ROOT}/info/${epEndpoint}?cardId=${encodeURIComponent(datasite.cardUuid)}`,
					timeout: 1e4,
					signal: opts.signal
				});
				if (detailRes.status === 200) {
					const detail = JSON.parse(detailRes.responseText);
					comms = (Array.isArray(detail[epField]) ? detail[epField] : []).filter((ev) => ev && ev.eventId).map((ev, idx) => ({
						name: `第${idx + 1}話`,
						title: String(ev.eventTitle || ev.eventName || ""),
						jsonPath: `produce_events/${String(ev.eventId)}.json`
					}));
					if (!resolvedCardName && typeof detail.cardName === "string") resolvedCardName = detail.cardName.trim();
				}
			} catch (err) {
				cardHadErr = true;
				opts.onLog?.("warn", `卡片详情 ${label} 拉取失败：${err instanceof Error ? err.message : String(err)}`);
			}
			if (resolvedCardName || comms.length > 0 || source === "observed" && cardHash) {
				const thumb = isProduce ? `images/content/idols/icon/${enzaId}.png` : `images/content/support_idols/icon/${enzaId}.png`;
				const charId = datasite?.idolId ? String(datasite.idolId) : deriveCharacterIdFromCardId(enzaId);
				const openAt = dateStrToUnix(datasite?.releaseDate) ?? Math.floor(Date.now() / 1e3);
				catalogItems.push({
					group: isProduce ? "produceIdolEvents" : "supportIdolEvents",
					entry: {
						thumb,
						characterId: charId,
						openAt,
						name: resolvedCardName || enzaId,
						communications: comms
					}
				});
				for (const comm of comms) {
					if (opts.signal?.aborted) break;
					try {
						const outcome = await uploadStoryJsonIfMissing({
							cfg,
							logicalPath: comm.jsonPath,
							assetMap: opts.assetMap,
							requireFn: opts.requireFn,
							rawScenarioLoad: opts.rawScenarioLoad,
							scenarioModule: opts.scenarioModule,
							knownStories,
							signal: opts.signal,
							onLog: opts.onLog
						});
						if (outcome === "uploaded") {
							summary.uploadedStories += 1;
							opts.onSummaryChange?.({ ...summary });
							await sleepMs(120);
						} else if (outcome === "skipped") {
							summary.skippedStories += 1;
							opts.onSummaryChange?.({ ...summary });
						}
					} catch (err) {
						opts.onLog?.("err", `剧情 ${comm.jsonPath} 异常：${err instanceof Error ? err.message : String(err)}`);
					}
				}
			}
			if (cardHadErr) {
				summary.failedCards += 1;
				opts.onSummaryChange?.({ ...summary });
			}
		}
		if (!opts.signal?.aborted && catalogItems.length > 0) {
			opts.onLog?.("info", `正在核验 ${catalogItems.length} 条新卡目录元数据...`);
			try {
				const upsertRes = await gmRequest({
					method: "POST",
					url: `${cfg.url}/api/catalog/upsert`,
					headers: {
						Authorization: `Bearer ${cfg.token}`,
						"Content-Type": "application/json"
					},
					data: JSON.stringify({ items: catalogItems }),
					timeout: 15e3,
					signal: opts.signal
				});
				if (upsertRes.status >= 200 && upsertRes.status < 300) {
					for (const item of catalogItems) {
						const commsList = item.entry.communications;
						if (Array.isArray(commsList)) for (const c of commsList) {
							const jp = typeof c?.jsonPath === "string" ? c.jsonPath : "";
							if (jp) catalogSnap.existingStoryPaths.add(jp.toLowerCase());
						}
					}
					let added = catalogItems.length;
					let changed = true;
					try {
						const parsed = JSON.parse(upsertRes.responseText);
						if (typeof parsed.added === "number") added = parsed.added;
						if (typeof parsed.changed === "boolean") changed = parsed.changed;
					} catch {}
					summary.upsertedCatalogEntries = added;
					if (added > 0) opts.onLog?.("ok", `已新增登记 ${added} 条新卡目录到 R2`);
					else if (changed) opts.onLog?.("ok", `已更新 ${catalogItems.length} 条已有卡片目录元数据`);
					else opts.onLog?.("skip", `${catalogItems.length} 条卡片目录均已在 R2，无需重复写入`);
					opts.onSummaryChange?.({ ...summary });
				} else opts.onLog?.("err", `目录登记失败 (HTTP ${upsertRes.status})`);
			} catch (err) {
				opts.onLog?.("err", `目录登记异常：${err instanceof Error ? err.message : String(err)}`);
			}
		}
		return {
			...summary,
			catalogSnapshot: catalogSnap
		};
	}
	var STATIC_VOICE_JSON_PATH_RE = /(?:^|\/)((?:sounds\/)?json\/(?:[^/?#]+\/)*[^/?#]+\.json)$/i;
	function discoverStaticVoiceJsonsFromUrls(urls) {
		const out = new Set();
		for (const raw of urls) {
			if (typeof raw !== "string" || !raw) continue;
			const m = raw.replace(/\\/g, "/").replace(/[?#].*$/, "").match(STATIC_VOICE_JSON_PATH_RE);
			if (!m) continue;
			const relPath = m[1];
			const probe = relPath.replace(/communications?/gi, "");
			if (!/(comment|voice|conversation)/i.test(probe)) continue;
			out.add(relPath);
		}
		return Array.from(out).sort();
	}
	async function syncStaticVoiceJsonsToGateway(opts) {
		const cfg = opts.cfg ?? readAssetGatewayConfig();
		const summary = {
			checked: 0,
			uploaded: 0,
			skipped: 0,
			failed: 0,
			paths: []
		};
		if (!cfg.token) throw new Error("请先配置自有资源网关 ADMIN_TOKEN");
		const urls = opts.assetMap && typeof opts.assetMap.getUrls === "function" ? opts.assetMap.getUrls() : [];
		const paths = discoverStaticVoiceJsonsFromUrls(Array.isArray(urls) ? urls : []);
		summary.paths = paths;
		if (paths.length === 0) {
			opts.onLog?.("info", "当前游戏资源清单未发现静态语音 JSON。");
			return summary;
		}
		opts.onLog?.("info", `发现 ${paths.length} 个静态语音 JSON，样例：${paths.slice(0, 3).join(" | ")}`);
		const win = getPageWindow();
		for (const relPath of paths) {
			if (opts.signal?.aborted) break;
			summary.checked += 1;
			opts.onProgress?.(`语音JSON ${summary.checked}/${paths.length}`, summary.checked, paths.length);
			if (await existsInGatewayR2(cfg.url, relPath, opts.signal)) {
				summary.skipped += 1;
				opts.onSummaryChange?.({ ...summary });
				continue;
			}
			const officialUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, relPath, "");
			if (!officialUrl) {
				summary.failed += 1;
				opts.onLog?.("warn", `语音JSON ${relPath} 加密地址未就绪`);
				continue;
			}
			try {
				const resp = await fetchWithRetryAfter(win, officialUrl, 15e3, opts.signal, opts.onLog);
				if (!resp.ok) {
					summary.failed += 1;
					opts.onLog?.("err", `语音JSON ${relPath} 官服 HTTP ${resp.status}`);
					continue;
				}
				let text = (await resp.text()).replace(/^\uFEFF/, "");
				let trimmed = text.trimStart();
				if (!trimmed.startsWith("[") && !trimmed.startsWith("{")) {
					if (typeof opts.scenarioModule?.decryptResource === "function") {
						const dec = await callWithTimeout(Promise.resolve(opts.scenarioModule.decryptResource(text)), 4e3);
						text = typeof dec === "string" ? dec : dec ? JSON.stringify(dec) : "";
						trimmed = text.trimStart();
					}
				}
				if (!trimmed.startsWith("[") && !trimmed.startsWith("{")) {
					summary.failed += 1;
					opts.onLog?.("err", `语音JSON ${relPath} 解析失败（非 JSON）`);
					continue;
				}
				JSON.parse(trimmed);
				const buf = new TextEncoder().encode(trimmed).buffer;
				await uploadBinaryToGateway(cfg, relPath, buf, "application/json; charset=utf-8", opts.signal, 2e4);
				summary.uploaded += 1;
				opts.onLog?.("ok", `已上传语音JSON ${relPath} (${buf.byteLength} B)`);
				await sleepMs(120);
			} catch (err) {
				summary.failed += 1;
				opts.onLog?.("err", `语音JSON ${relPath} 异常：${err instanceof Error ? err.message : String(err)}`);
			}
			opts.onSummaryChange?.({ ...summary });
		}
		return summary;
	}
	var ALBUM_PRELUDE_COMMENT_CHARACTER_IDS = new Set([
		1,
		4,
		12,
		13,
		14,
		16,
		18,
		19,
		20,
		21,
		25,
		26
	]);
	var ALBUM_CHARACTER_IDS = Array.from({ length: 28 }, (_, i) => i + 1);
	var ALBUM_VOICE_ASSET_RE = /(?:^|\/)(sounds\/voice\/(?:characters|idols|support_idols)\/[^/?#]+\/[^/?#]+\.m4a)$/i;
	var ALBUM_IDOL_VOICE_RE = /^(?:gasha$|letter$|mypage_idol_talking_|awake_step_)/i;
	var ALBUM_SUPPORT_VOICE_RE = /^(?:mypage_support_idol_talking_|letter$)/i;
	function isLikelyMp4AudioBuffer(buf) {
		if (buf.byteLength < 16) return false;
		const view = new Uint8Array(buf, 0, Math.min(buf.byteLength, 64));
		if (view[0] === 31 && view[1] === 139) return false;
		let pos = 0;
		while (pos < view.length && (view[pos] === 32 || view[pos] === 9 || view[pos] === 10 || view[pos] === 13)) pos += 1;
		const first = view[pos] ?? 0;
		if (first === 60 || first === 123 || first === 91) return false;
		return view[4] === 102 && view[5] === 116 && view[6] === 121 && view[7] === 112;
	}
	function parseAlbumCharacterIdsInput(raw) {
		const trimmed = raw.trim();
		if (!trimmed) return [...ALBUM_CHARACTER_IDS];
		const tokens = trimmed.split(/[\s,，]+/).filter(Boolean);
		const out = [];
		const seen = new Set();
		for (const tok of tokens) {
			if (!/^\d{1,3}$/.test(tok)) return null;
			const id = Number.parseInt(tok, 10);
			if (id < 1 || id > 28) return null;
			if (!seen.has(id)) {
				seen.add(id);
				out.push(id);
			}
		}
		return out.length > 0 ? out : null;
	}
	function resolveAlbumVoiceRelPath(entry, mergedVoices, characterId) {
		const rawVoice = (entry.voice ?? "").trim();
		if (!rawVoice) return null;
		const cleanVoice = rawVoice.replace(/\.m4a$/i, "");
		if (!cleanVoice || /[\\/]/.test(cleanVoice)) return null;
		if (ALBUM_IDOL_VOICE_RE.test(cleanVoice)) {
			const matchIdol = entry.idolId && entry.idolId.trim() || mergedVoices.find((v) => (v.voice ?? "").trim() === rawVoice && v.idolId?.trim())?.idolId?.trim() || "";
			if (matchIdol) return `sounds/voice/idols/${matchIdol}/${cleanVoice}.m4a`;
		}
		if (ALBUM_SUPPORT_VOICE_RE.test(cleanVoice)) {
			const matchSupport = entry.supportIdolId && entry.supportIdolId.trim() || mergedVoices.find((v) => (v.voice ?? "").trim() === rawVoice && v.supportIdolId?.trim())?.supportIdolId?.trim() || "";
			if (matchSupport) return `sounds/voice/support_idols/${matchSupport}/${cleanVoice}.m4a`;
		}
		return `sounds/voice/characters/${String(characterId).padStart(3, "0")}/${cleanVoice}.m4a`;
	}
	function unwrapAlbumResponseBody(response) {
		if (!response || typeof response !== "object") return null;
		const rec = response;
		if (rec.body && typeof rec.body === "object" && !Array.isArray(rec.body)) return rec.body;
		return rec;
	}
	function toOptionalId(val) {
		if (val === void 0 || val === null) return void 0;
		return String(val).trim() || void 0;
	}
	function buildAlbumVoicePlan(response, characterId, preludeComments = [], options) {
		const body = unwrapAlbumResponseBody(response);
		if (!body || !Array.isArray(body.voices)) return null;
		if (body.id !== void 0 && Number(body.id) !== characterId) return null;
		const lockedOnly = options?.lockedOnly !== false;
		const homeOnly = Boolean(options?.homeOnly);
		const mergedVoices = [];
		for (const item of body.voices) {
			if (!item || typeof item !== "object") continue;
			const rec = item;
			const trustComment = typeof rec.characterTrustLevelComment === "string" && rec.characterTrustLevelComment.trim() ? rec.characterTrustLevelComment.trim() : void 0;
			mergedVoices.push({
				voiceId: toOptionalId(rec.voiceId ?? rec.id) ?? "",
				voice: typeof rec.voice === "string" ? rec.voice.trim() : "",
				title: typeof rec.title === "string" ? rec.title.trim() : "",
				voiceType: typeof rec.voiceType === "string" ? rec.voiceType.trim() : "",
				isReleased: Boolean(rec.isReleased),
				idolId: toOptionalId(rec.idolId),
				supportIdolId: toOptionalId(rec.supportIdolId),
				...trustComment ? { characterTrustLevelComment: trustComment } : {},
				source: "api"
			});
		}
		if (ALBUM_PRELUDE_COMMENT_CHARACTER_IDS.has(characterId) && Array.isArray(preludeComments)) {
			const preludeReleased = (Array.isArray(body.idolCostumes) ? body.idolCostumes : []).some((c) => {
				if (!c || typeof c !== "object") return false;
				const rec = c;
				return (rec.characterId === void 0 || Number(rec.characterId) === characterId) && Boolean(rec.isPrelude) && Boolean(rec.isReleased);
			});
			for (const raw of preludeComments) {
				if (!raw || typeof raw !== "object") continue;
				const rec = raw;
				const voice = typeof rec.voice === "string" ? rec.voice.trim() : "";
				if (!voice) continue;
				mergedVoices.push({
					voiceId: toOptionalId(rec.id ?? rec.voiceId) ?? "",
					voice,
					title: typeof rec.voiceName === "string" ? rec.voiceName.trim() : "",
					voiceType: "home",
					isReleased: preludeReleased,
					idolId: toOptionalId(rec.idolId),
					supportIdolId: toOptionalId(rec.supportIdolId),
					source: "prelude_comment"
				});
			}
		}
		const audioEntries = mergedVoices.filter((v) => v.voice.length > 0);
		const lockedEntries = audioEntries.filter((v) => !v.isReleased);
		const homeEntries = audioEntries.filter((v) => v.voiceType.toLowerCase() === "home");
		const homeLockedEntries = homeEntries.filter((v) => !v.isReleased);
		const trustCommentsCount = mergedVoices.filter((v) => Boolean(v.characterTrustLevelComment)).length;
		let selected = lockedOnly ? lockedEntries : audioEntries;
		if (homeOnly) selected = selected.filter((v) => v.voiceType.toLowerCase() === "home");
		const planned = [];
		const seenPath = new Set();
		for (const entry of selected) {
			const relPath = resolveAlbumVoiceRelPath(entry, mergedVoices, characterId);
			if (!relPath) continue;
			const dedupKey = relPath.toLowerCase();
			if (seenPath.has(dedupKey)) continue;
			seenPath.add(dedupKey);
			planned.push({
				...entry,
				characterId,
				relPath
			});
		}
		return {
			totalVoices: mergedVoices.length,
			audioCount: audioEntries.length,
			lockedCount: lockedEntries.length,
			homeCount: homeEntries.length,
			homeLockedCount: homeLockedEntries.length,
			trustCommentsCount,
			planned
		};
	}
	function buildKnownAlbumVoiceSet(assetMap) {
		if (!assetMap || typeof assetMap.getUrls !== "function") return null;
		const urls = assetMap.getUrls();
		if (!Array.isArray(urls) || urls.length === 0) return null;
		const set = new Set();
		for (const raw of urls) {
			if (typeof raw !== "string" || !raw) continue;
			const m = raw.replace(/\\/g, "/").replace(/[?#].*$/, "").match(ALBUM_VOICE_ASSET_RE);
			if (m) set.add(m[1].toLowerCase());
		}
		return set;
	}
	async function fetchPreludeCommentsFromGateway(gatewayUrl, characterId, signal) {
		if (!ALBUM_PRELUDE_COMMENT_CHARACTER_IDS.has(characterId)) return [];
		const relPath = `sounds/json/prelude_mypage_voices/${String(characterId).padStart(3, "0")}/mypage_comments.json`;
		try {
			const res = await gmRequest({
				method: "GET",
				url: `${gatewayUrl}/assets/${relPath}?_=${Date.now()}`,
				headers: { "Cache-Control": "no-cache" },
				timeout: 1e4,
				signal
			});
			if (res.status !== 200) return [];
			const parsed = JSON.parse(res.responseText.replace(/^\uFEFF/, ""));
			return Array.isArray(parsed) ? parsed : [];
		} catch {
			return [];
		}
	}
	async function syncAlbumVoicesToGateway(opts) {
		const cfg = opts.cfg ?? readAssetGatewayConfig();
		const skipAudio = Boolean(opts.skipAudio);
		if (!skipAudio && !cfg.token) throw new Error("请先配置自有资源网关 ADMIN_TOKEN");
		if (!opts.apiClient || typeof opts.apiClient.post !== "function") throw new Error("游戏 API_CLIENT.post 尚未就绪，请进入游戏主页后再试");
		const targetIds = opts.characterIds && opts.characterIds.length > 0 ? Array.from(new Set(opts.characterIds.filter((id) => id >= 1 && id <= 28))) : [...ALBUM_CHARACTER_IDS];
		const lockedOnly = opts.lockedOnly !== false;
		const homeOnly = Boolean(opts.homeOnly);
		const knownVoicePaths = skipAudio ? null : buildKnownAlbumVoiceSet(opts.assetMap);
		const win = getPageWindow();
		const summary = {
			checkedCharacters: 0,
			checkedTracks: 0,
			uploadedTracks: 0,
			r2HitTracks: 0,
			fallbackArchivedTracks: 0,
			skippedTracks: 0,
			missingInAssetMap: 0,
			failedTracks: 0,
			failedCharacters: 0,
			items: []
		};
		const modeParts = [
			lockedOnly ? "仅未解锁" : "全部非空音频",
			homeOnly ? "仅主页类(home)" : "全部类型",
			skipAudio ? "仅导清单" : "核验并补采音频"
		];
		opts.onLog?.("info", `开始只读采集角色专辑语音（${targetIds.length} 名角色｜${modeParts.join("｜")}）...`);
		let consecutiveApiFailures = 0;
		for (const characterId of targetIds) {
			if (opts.signal?.aborted) break;
			summary.checkedCharacters += 1;
			const pad3 = String(characterId).padStart(3, "0");
			opts.onProgress?.(`读取角色 #${pad3} 专辑 (${summary.checkedCharacters}/${targetIds.length})...`, summary.checkedCharacters - 1, Math.max(1, targetIds.length));
			let albumResp = null;
			try {
				albumResp = await callWithTimeout(opts.apiClient.post(`characterAlbums/characters/${characterId}`, {}), 12e3);
			} catch (err) {
				opts.onLog?.("warn", `角色 #${pad3} characterAlbums 读取异常：${err instanceof Error ? err.message : String(err)}`);
			}
			const preludeComments = ALBUM_PRELUDE_COMMENT_CHARACTER_IDS.has(characterId) ? await fetchPreludeCommentsFromGateway(cfg.url, characterId, opts.signal) : [];
			const plan = buildAlbumVoicePlan(albumResp, characterId, preludeComments, {
				lockedOnly,
				homeOnly
			});
			if (!plan) {
				summary.failedCharacters += 1;
				consecutiveApiFailures += 1;
				opts.onLog?.("warn", `角色 #${pad3} 专辑响应无效或超时，已跳过。`);
				opts.onSummaryChange?.({ ...summary });
				if (consecutiveApiFailures >= 3) {
					opts.onLog?.("warn", "连续 3 名角色读取失败，已提前中止以避免异常请求。");
					break;
				}
				await sleepMs(300);
				continue;
			}
			consecutiveApiFailures = 0;
			summary.items.push(...plan.planned);
			opts.onLog?.("info", `[${summary.checkedCharacters}/${targetIds.length}] 角色 #${pad3}：总条目 ${plan.totalVoices}｜音频 ${plan.audioCount}｜未解锁 ${plan.lockedCount}｜主页类 ${plan.homeCount}(未解锁 ${plan.homeLockedCount})｜信赖度评论 ${plan.trustCommentsCount}｜命中 ${plan.planned.length}`);
			if (skipAudio) {
				opts.onProgress?.(`已扫描角色 #${pad3} (${summary.checkedCharacters}/${targetIds.length})`, summary.checkedCharacters, Math.max(1, targetIds.length));
				opts.onSummaryChange?.({ ...summary });
				await sleepMs(120);
				continue;
			}
			for (let i = 0; i < plan.planned.length; i += 1) {
				if (opts.signal?.aborted) break;
				const item = plan.planned[i];
				summary.checkedTracks += 1;
				const frac = (summary.checkedCharacters - 1) / Math.max(1, targetIds.length) + 1 / Math.max(1, targetIds.length) * ((i + 1) / Math.max(1, plan.planned.length));
				opts.onProgress?.(`#${pad3} 语音 ${i + 1}/${plan.planned.length}`, Math.round(frac * 100), 100);
				if (knownVoicePaths && !knownVoicePaths.has(item.relPath.toLowerCase())) {
					summary.missingInAssetMap += 1;
					opts.onLog?.("skip", `ASSET_MAP 无此路径，跳过（不猜版本）：${item.relPath}`);
					opts.onSummaryChange?.({ ...summary });
					continue;
				}
				const r2State = await checkGatewayR2Asset(cfg.url, item.relPath, opts.signal);
				if (r2State === "r2-hit") {
					summary.r2HitTracks += 1;
					summary.skippedTracks += 1;
					opts.onSummaryChange?.({ ...summary });
					continue;
				}
				if (r2State === "fallback-archived") {
					summary.fallbackArchivedTracks += 1;
					summary.skippedTracks += 1;
					opts.onLog?.("ok", `网关回源补档 ${item.relPath}`);
					opts.onSummaryChange?.({ ...summary });
					continue;
				}
				const officialUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, item.relPath, "");
				if (!officialUrl) {
					summary.failedTracks += 1;
					opts.onLog?.("warn", `专辑语音 ${item.relPath} 加密地址未就绪`);
					opts.onSummaryChange?.({ ...summary });
					continue;
				}
				try {
					const resp = await fetchWithRetryAfter(win, officialUrl, 3e4, opts.signal, opts.onLog);
					if (!resp.ok) {
						summary.failedTracks += 1;
						opts.onLog?.("err", `专辑语音 ${item.relPath} 官服 HTTP ${resp.status}`);
						opts.onSummaryChange?.({ ...summary });
						continue;
					}
					if ((resp.headers.get("Content-Type") || "").toLowerCase().includes("text/html")) {
						summary.failedTracks += 1;
						opts.onLog?.("err", `专辑语音 ${item.relPath} 官服返回 HTML`);
						opts.onSummaryChange?.({ ...summary });
						continue;
					}
					const buf = await resp.arrayBuffer();
					if (!isLikelyMp4AudioBuffer(buf)) {
						summary.failedTracks += 1;
						opts.onLog?.("err", `专辑语音 ${item.relPath} 非有效 AAC/ftyp 音频 (${buf.byteLength} B)`);
						opts.onSummaryChange?.({ ...summary });
						continue;
					}
					await uploadBinaryToGateway(cfg, item.relPath, buf, "audio/mp4", opts.signal, 6e4);
					summary.uploadedTracks += 1;
					opts.onLog?.("ok", `已上传专辑语音 ${item.relPath} (${(buf.byteLength / 1024).toFixed(1)} KB)`);
					opts.onSummaryChange?.({ ...summary });
					await sleepMs(80);
				} catch (err) {
					summary.failedTracks += 1;
					opts.onLog?.("err", `专辑语音 ${item.relPath} 异常：${err instanceof Error ? err.message : String(err)}`);
					opts.onSummaryChange?.({ ...summary });
				}
			}
			if (!opts.signal?.aborted) await sleepMs(250);
		}
		return summary;
	}
	var ANNOUNCE_TABS = [
		"topics",
		"update",
		"problem",
		"contents"
	];
	var ANNOUNCE_UPDATE_TYPES = [
		"update",
		"event",
		"event_notice",
		"gasha",
		"campaign",
		"ticket",
		"ticket_v2",
		"song_info",
		"package",
		"information"
	];
	var ANNOUNCE_PROBLEM_TYPES = ["problem", "maintenance"];
	var ANNOUNCE_PAGE_LIMIT = 25;
	var UPSERT_BATCH_SIZE = 15;
	var OFFICIAL_ORIGIN = "https://shinycolors.enza.fun";
	function buildAnnounceListQuery(types, limit = ANNOUNCE_PAGE_LIMIT, offset = 0) {
		const parts = [];
		for (const t of types) parts.push(`filter=${encodeURIComponent(t)}`);
		parts.push(`limit=${Math.max(1, Math.floor(limit))}`);
		parts.push(`offset=${Math.max(0, Math.floor(offset))}`);
		return parts.join("&");
	}
	function buildAnnounceFolderPath(id, hash) {
		const padded = String(id).trim().padStart(8, "0");
		return `upload/announces/${hash && hash.trim() ? `${hash.trim()}_` : ""}${padded}`;
	}
	function fnv1aHex(input, seed) {
		let h = seed >>> 0;
		for (let i = 0; i < input.length; i += 1) {
			h ^= input.charCodeAt(i);
			h = Math.imul(h, 16777619) >>> 0;
		}
		return h.toString(16).padStart(8, "0");
	}
	function guessImageExt(urlStr, contentType) {
		const ct = (contentType || "").toLowerCase();
		if (ct.includes("image/png")) return "png";
		if (ct.includes("image/jpeg") || ct.includes("image/jpg")) return "jpg";
		if (ct.includes("image/webp")) return "webp";
		if (ct.includes("image/gif")) return "gif";
		if (ct.includes("image/svg")) return "svg";
		const m = (urlStr.split(/[?#]/)[0] || "").match(/\.([a-zA-Z0-9]{2,5})$/);
		const ext = m ? m[1].toLowerCase() : "";
		if ([
			"png",
			"jpg",
			"jpeg",
			"webp",
			"gif",
			"svg"
		].includes(ext)) return ext === "jpeg" ? "jpg" : ext;
		return "png";
	}
	function deterministicNoticeImageRelPath(resolvedUrl, contentType) {
		return `announces/images/${fnv1aHex(resolvedUrl, 0x811c9dc5)}${fnv1aHex(`sc-notice:${resolvedUrl}`, 0x9e3779b1)}.${guessImageExt(resolvedUrl, contentType)}`;
	}
	function resolveMaybeRelativeUrl(raw, baseUrl = `${OFFICIAL_ORIGIN}/`) {
		const trimmed = raw.trim();
		if (!trimmed) return null;
		if (/^(?:data:|blob:|javascript:|mailto:|tel:|#)/i.test(trimmed)) return null;
		try {
			return new URL(trimmed, baseUrl).href;
		} catch {
			return null;
		}
	}
	function decodeBasicEntities(text) {
		return text.replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, "\"").replace(/&#39;/gi, "'");
	}
	function extractCssUrls(cssText) {
		const urls = [];
		const re = /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi;
		let m;
		while ((m = re.exec(cssText)) !== null) if (m[2]) urls.push(m[2].trim());
		return urls;
	}
	function sanitizeAndExtractNoticeHtml(rawHtml, baseUrl = `${OFFICIAL_ORIGIN}/`) {
		const imageRefsMap = new Map();
		const addRef = (rawVal) => {
			if (!rawVal) return;
			const trimmed = rawVal.trim();
			if (!trimmed) return;
			const resolved = resolveMaybeRelativeUrl(trimmed, baseUrl);
			if (resolved) imageRefsMap.set(trimmed, resolved);
		};
		if (typeof DOMParser === "function") {
			const doc = new DOMParser().parseFromString(`<div id="__sc_notice_root__">${rawHtml}</div>`, "text/html");
			const root = doc.getElementById("__sc_notice_root__") ?? doc.body;
			root.querySelectorAll("script, noscript, iframe, object, embed, meta, base").forEach((el) => {
				el.remove();
			});
			root.querySelectorAll("*").forEach((el) => {
				for (const attr of Array.from(el.attributes)) {
					const name = attr.name.toLowerCase();
					const val = attr.value;
					if (name.startsWith("on")) {
						el.removeAttribute(attr.name);
						continue;
					}
					if ((name === "href" || name === "src" || name === "action") && /^\s*javascript:/i.test(val)) {
						el.removeAttribute(attr.name);
						continue;
					}
					if (name === "style" && val.includes("url(")) for (const u of extractCssUrls(val)) addRef(u);
				}
				if (el.tagName === "IMG") {
					const src = el.getAttribute("src");
					if (src) addRef(src);
				} else if (el.tagName === "STYLE" && el.textContent) for (const u of extractCssUrls(el.textContent)) addRef(u);
			});
			const clone = root.cloneNode(true);
			clone.querySelectorAll("style").forEach((el) => el.remove());
			const plainText = (clone.textContent || "").replace(/\s+/g, " ").trim();
			const excerpt = plainText.slice(0, 240);
			return {
				sanitizedHtml: root.innerHTML,
				plainText,
				excerpt,
				imageRefs: Array.from(imageRefsMap.entries()).map(([raw, resolvedUrl]) => ({
					raw,
					resolvedUrl
				}))
			};
		}
		let cleaned = rawHtml.replace(/<(script|noscript|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1>/gi, "").replace(/<(meta|base)\b[^>]*\/?>/gi, "").replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/\s+(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, "");
		const imgRe = /<img\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/gi;
		let im;
		while ((im = imgRe.exec(cleaned)) !== null) addRef(im[1] || im[2]);
		for (const u of extractCssUrls(cleaned)) addRef(u);
		const textOnly = decodeBasicEntities(cleaned.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
		return {
			sanitizedHtml: cleaned,
			plainText: textOnly,
			excerpt: textOnly.slice(0, 240),
			imageRefs: Array.from(imageRefsMap.entries()).map(([raw, resolvedUrl]) => ({
				raw,
				resolvedUrl
			}))
		};
	}
	function rewriteNoticeHtmlImageUrls(html, rawToGatewayUrl) {
		if (rawToGatewayUrl.size === 0) return html;
		let out = html;
		const entries = Array.from(rawToGatewayUrl.entries()).sort((a, b) => b[0].length - a[0].length);
		for (const [raw, nextUrl] of entries) {
			if (!raw || raw === nextUrl) continue;
			out = out.split(raw).join(nextUrl);
			if (raw.includes("&")) {
				const escaped = raw.replace(/&/g, "&amp;");
				out = out.split(escaped).join(nextUrl);
			}
		}
		return out;
	}
	function parseAnnounceApiResponse(resp) {
		if (!resp || typeof resp !== "object") return {
			items: [],
			totalCount: null
		};
		const rec = resp;
		const rawBody = rec.body;
		const items = Array.isArray(rawBody) ? rawBody : Array.isArray(resp) ? resp : [];
		let totalCount = null;
		const headers = rec.headers ?? rec.header;
		if (headers && typeof headers === "object") {
			for (const [k, v] of Object.entries(headers)) if (k.toLowerCase() === "x-total-count") {
				const n = Number(v);
				if (Number.isFinite(n) && n >= 0) totalCount = n;
			}
		}
		return {
			items,
			totalCount
		};
	}
	async function fetchExistingAnnounceCatalog(gatewayUrl, signal) {
		const map = new Map();
		try {
			const res = await gmRequest({
				method: "GET",
				url: `${gatewayUrl}/api/announces/catalog?_=${Date.now()}`,
				headers: { "Cache-Control": "no-cache" },
				timeout: 15e3,
				signal
			});
			if (res.status < 200 || res.status >= 300) return map;
			const parsed = JSON.parse(res.responseText);
			for (const item of parsed.items ?? []) if (item && typeof item.id === "string" && item.id) map.set(item.id, item);
		} catch {}
		return map;
	}
	async function upsertAnnounceBatchToGateway(cfg, items, searchTexts, signal) {
		const res = await gmRequest({
			method: "POST",
			url: `${cfg.url}/api/announces/upsert`,
			headers: {
				Authorization: `Bearer ${cfg.token}`,
				"Content-Type": "application/json; charset=utf-8"
			},
			data: JSON.stringify({
				items,
				searchTexts
			}),
			timeout: 25e3,
			signal
		});
		if (res.status < 200 || res.status >= 300) throw new Error(`announces/upsert HTTP ${res.status}: ${res.responseText.slice(0, 180)}`);
		const parsed = JSON.parse(res.responseText);
		return {
			added: Number(parsed.added ?? 0),
			updated: Number(parsed.updated ?? 0),
			totalCount: Number(parsed.totalCount ?? 0)
		};
	}
	async function uploadNoticeHtmlToGateway(cfg, relPath, html, signal) {
		const encoded = relPath.split("/").map(encodeURIComponent).join("/");
		const res = await gmRequest({
			method: "PUT",
			url: `${cfg.url}/api/upload/${encoded}`,
			headers: {
				Authorization: `Bearer ${cfg.token}`,
				"Content-Type": "text/html; charset=utf-8"
			},
			data: html,
			timeout: 2e4,
			signal
		});
		if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}: ${res.responseText.slice(0, 140)}`);
	}
	async function fetchBinaryWithCorsFallback(win, url, signal, onLog) {
		if (url.startsWith(OFFICIAL_ORIGIN) || url.startsWith("/")) try {
			const resp = await fetchWithRetryAfter(win, url, 12e3, signal, onLog);
			if (resp && resp.ok) {
				const ct = resp.headers.get("content-type") || "application/octet-stream";
				if (!ct.toLowerCase().includes("text/html")) {
					const buffer = await resp.arrayBuffer();
					if (buffer.byteLength > 0) return {
						buffer,
						contentType: ct
					};
				}
			}
		} catch {}
		try {
			const res = await gmRequest({
				method: "GET",
				url,
				responseType: "arraybuffer",
				timeout: 15e3,
				signal
			});
			if (res.status < 200 || res.status >= 300) return null;
			const rawBuf = res.response;
			if (!(rawBuf instanceof ArrayBuffer) || rawBuf.byteLength === 0) return null;
			const ctMatch = res.responseHeaders.match(/^content-type:\s*(.+)$/im);
			const ct = ctMatch ? ctMatch[1].trim() : "application/octet-stream";
			if (ct.toLowerCase().includes("text/html")) return null;
			return {
				buffer: rawBuf,
				contentType: ct
			};
		} catch {
			return null;
		}
	}
	function appendVersionParam(url, updatedAt) {
		if (!updatedAt || url.includes("?v=")) return url;
		return `${url}${url.includes("?") ? "&" : "?"}v=${updatedAt}`;
	}
	async function syncOfficialAnnouncesToGateway(opts) {
		const cfg = opts.cfg ?? readAssetGatewayConfig();
		if (!cfg.token) throw new Error("请先配置自有资源网关 ADMIN_TOKEN");
		if (!opts.apiClient || typeof opts.apiClient.get !== "function") throw new Error("游戏 API_CLIENT 尚未就绪，请进入游戏主页后再试");
		const mode = opts.mode ?? "incremental";
		const maxPagesPerTab = Math.max(1, Math.min(200, opts.maxPagesPerTab ?? 120));
		const win = getPageWindow();
		const log = opts.onLog;
		const emitProgress = (label, pct) => opts.onProgress?.(label, pct);
		const summary = {
			mode,
			discoveredTotal: 0,
			archivedNotices: 0,
			updatedNotices: 0,
			skippedNotices: 0,
			uploadedBanners: 0,
			uploadedInlineImages: 0,
			upsertedCatalog: 0,
			failedNotices: 0
		};
		const notifySummary = () => opts.onSummaryChange?.({ ...summary });
		emitProgress("读取 R2 已有公告目录...", 2);
		log?.("info", `开始只读采集游戏内公告（模式：${mode === "full" ? "全量历史" : "增量更新"}｜网关：${cfg.url}）`);
		const existingMap = await fetchExistingAnnounceCatalog(cfg.url, opts.signal);
		log?.("info", `R2 已有归档公告 ${existingMap.size} 条`);
		const discovered = new Map();
		const recordItems = (items, tab) => {
			for (const raw of items) {
				if (!raw || raw.id === void 0 || raw.id === null) continue;
				if (raw.announceType === "personal") continue;
				const id = String(raw.id).trim();
				if (!/^\d{1,12}$/.test(id)) continue;
				const prev = discovered.get(id);
				if (!prev) discovered.set(id, {
					item: raw,
					tabs: new Set([tab])
				});
				else {
					prev.tabs.add(tab);
					if (Number(raw.updatedAt ?? 0) >= Number(prev.item.updatedAt ?? 0)) prev.item = {
						...prev.item,
						...raw
					};
				}
			}
		};
		const singleTabs = [{
			tab: "topics",
			path: "announces/topics",
			label: "主题 (topics)"
		}, {
			tab: "contents",
			path: "announces/contents",
			label: "内容信息 (contents)"
		}];
		for (let i = 0; i < singleTabs.length; i += 1) {
			if (opts.signal?.aborted) break;
			const t = singleTabs[i];
			emitProgress(`拉取 ${t.label}...`, 4 + i * 3);
			try {
				const parsed = parseAnnounceApiResponse(await callWithTimeout(opts.apiClient.get(t.path), 12e3));
				recordItems(parsed.items, t.tab);
				log?.("info", `${t.label}：获取 ${parsed.items.length} 条`);
			} catch (err) {
				log?.("warn", `${t.label} 获取失败：${err instanceof Error ? err.message : String(err)}`);
			}
		}
		const pagedTabs = [{
			tab: "update",
			types: ANNOUNCE_UPDATE_TYPES,
			label: "全部 (update)",
			pctBase: 10,
			pctSpan: 12
		}, {
			tab: "problem",
			types: ANNOUNCE_PROBLEM_TYPES,
			label: "维护·问题 (problem)",
			pctBase: 22,
			pctSpan: 6
		}];
		for (const pt of pagedTabs) {
			if (opts.signal?.aborted) break;
			let offset = 0;
			let totalCount = null;
			let pageNum = 0;
			let tabFetched = 0;
			while (pageNum < maxPagesPerTab && !opts.signal?.aborted) {
				pageNum += 1;
				const qs = buildAnnounceListQuery(pt.types, ANNOUNCE_PAGE_LIMIT, offset);
				const pct = totalCount && totalCount > 0 ? pt.pctBase + Math.min(pt.pctSpan, Math.round(offset / totalCount * pt.pctSpan)) : pt.pctBase + Math.min(pt.pctSpan, pageNum);
				emitProgress(`拉取 ${pt.label} 第 ${pageNum} 页${totalCount ? ` (共 ${totalCount} 条)` : ""}...`, pct);
				let parsed;
				try {
					parsed = parseAnnounceApiResponse(await callWithTimeout(opts.apiClient.get(`announces?${qs}`), 12e3));
				} catch (err) {
					log?.("warn", `${pt.label} 第 ${pageNum} 页拉取异常：${err instanceof Error ? err.message : String(err)}`);
					break;
				}
				if (parsed.totalCount !== null) totalCount = parsed.totalCount;
				if (parsed.items.length === 0) break;
				recordItems(parsed.items, pt.tab);
				tabFetched += parsed.items.length;
				if (mode === "incremental" && existingMap.size > 0) {
					if (parsed.items.every((it) => {
						if (it.announceType === "personal") return true;
						const id = String(it.id).trim();
						const ex = existingMap.get(id);
						if (!ex) return false;
						const itemUpd = Math.floor(Number(it.updatedAt ?? it.openAt ?? 0));
						return ex.updatedAt >= itemUpd && ex.tabs.includes(pt.tab);
					})) {
						log?.("info", `${pt.label} 第 ${pageNum} 页均已归档且无更新，增量提前结束（已扫 ${tabFetched} / ${totalCount ?? "?"} 条）`);
						break;
					}
				}
				offset += parsed.items.length;
				if (parsed.items.length < ANNOUNCE_PAGE_LIMIT) break;
				if (totalCount !== null && offset >= totalCount) break;
			}
			log?.("info", `${pt.label} 列表扫描完成：本轮拉取 ${tabFetched} 条${totalCount !== null ? `（官服总计 ${totalCount} 条）` : ""}`);
		}
		const ordered = Array.from(discovered.entries()).sort((a, b) => {
			const oa = Number(a[1].item.openAt ?? 0);
			const ob = Number(b[1].item.openAt ?? 0);
			if (ob !== oa) return ob - oa;
			return Number(b[0]) - Number(a[0]);
		});
		summary.discoveredTotal = ordered.length;
		notifySummary();
		if (ordered.length === 0) {
			log?.("warn", "未从官服拉取到任何公告条目，请确认已在游戏主页登录。");
			return summary;
		}
		const pendingCatalog = [];
		const pendingSearch = {};
		const mirroredImageUrlCache = new Map();
		const flushBatch = async (force = false) => {
			if (pendingCatalog.length === 0) return;
			if (!force && pendingCatalog.length < UPSERT_BATCH_SIZE) return;
			const batchItems = pendingCatalog.splice(0, pendingCatalog.length);
			const batchSearch = { ...pendingSearch };
			for (const k of Object.keys(pendingSearch)) delete pendingSearch[k];
			const up = await upsertAnnounceBatchToGateway(cfg, batchItems, batchSearch, opts.signal);
			summary.upsertedCatalog += up.added + up.updated;
			notifySummary();
			log?.("ok", `已同步公告目录到 R2：+${up.added} 新增 / ${up.updated} 更新（R2 总计 ${up.totalCount} 条）`);
		};
		for (let i = 0; i < ordered.length; i += 1) {
			if (opts.signal?.aborted) break;
			const [id, { item, tabs }] = ordered[i];
			const tabList = ANNOUNCE_TABS.filter((t) => tabs.has(t));
			const openAt = Math.floor(Number(item.openAt ?? 0));
			const updatedAt = Math.floor(Number(item.updatedAt ?? openAt));
			const existing = existingMap.get(id);
			const title = (item.title || "").trim() || existing?.title || `お知らせ #${id}`;
			const announceType = (item.announceType || existing?.announceType || "information").trim();
			const folderPath = buildAnnounceFolderPath(id, item.hash || existing?.hash);
			const htmlRelPath = `announces/items/${id}/index.html`;
			const tabsAdded = tabList.some((t) => !existing?.tabs.includes(t));
			const contentUpToDate = Boolean(existing && existing.updatedAt >= updatedAt && existing.htmlPath);
			const pct = 30 + Math.round((i + 1) / ordered.length * 68);
			if (contentUpToDate) {
				if (tabsAdded && existing) {
					pendingCatalog.push({
						...existing,
						tabs: ANNOUNCE_TABS.filter((t) => existing.tabs.includes(t) || tabList.includes(t))
					});
					await flushBatch(false);
				} else {
					summary.skippedNotices += 1;
					notifySummary();
				}
				continue;
			}
			emitProgress(`[${i + 1}/${ordered.length}] 归档 #${id} ${title.slice(0, 26)}`, pct);
			try {
				const bannerFlags = [
					{
						enabled: Boolean(item.hasThumbnail),
						file: "listBanner.png",
						field: "listBannerPath"
					},
					{
						enabled: Boolean(item.isPickup),
						file: "pickupBanner.png",
						field: "pickupBannerPath"
					},
					{
						enabled: Boolean(item.isContent),
						file: "contentBanner.png",
						field: "contentBannerPath"
					}
				];
				const archivedBanners = {};
				for (const bf of bannerFlags) {
					if (!bf.enabled || opts.signal?.aborted) continue;
					const rel = `announces/items/${id}/${bf.file}`;
					if (existing?.[bf.field] === rel && existing.updatedAt >= updatedAt) {
						archivedBanners[bf.field] = rel;
						continue;
					}
					const officialUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, `${folderPath}/${bf.file}`, "");
					if (!officialUrl) continue;
					const bin = await fetchBinaryWithCorsFallback(win, appendVersionParam(officialUrl, updatedAt), opts.signal, log);
					if (bin) {
						await uploadBinaryToGateway(cfg, rel, bin.buffer, bin.contentType || "image/png", opts.signal);
						archivedBanners[bf.field] = rel;
						summary.uploadedBanners += 1;
					}
				}
				const htmlOfficialUrl = buildOfficialAssetUrl(opts.assetMap, opts.requireFn, `${folderPath}/index.html`, "");
				if (!htmlOfficialUrl) throw new Error("无法构造加密 index.html 路径（encryptPath 未就绪）");
				const htmlResp = await fetchWithRetryAfter(win, appendVersionParam(htmlOfficialUrl, updatedAt), 12e3, opts.signal, log);
				if (!htmlResp || !htmlResp.ok) throw new Error(`正文 HTML 拉取失败 (HTTP ${htmlResp?.status ?? "ERR"})`);
				const parsedHtml = sanitizeAndExtractNoticeHtml(await htmlResp.text(), `${OFFICIAL_ORIGIN}/`);
				const rawToGatewayUrl = new Map();
				for (const ref of parsedHtml.imageRefs) {
					if (opts.signal?.aborted) break;
					const cachedPublicUrl = mirroredImageUrlCache.get(ref.resolvedUrl);
					if (cachedPublicUrl) {
						rawToGatewayUrl.set(ref.raw, cachedPublicUrl);
						continue;
					}
					const guessedRel = deterministicNoticeImageRelPath(ref.resolvedUrl);
					if (await existsInGatewayR2(cfg.url, guessedRel, opts.signal)) {
						const pubUrl = `${cfg.url}/assets/${guessedRel}`;
						mirroredImageUrlCache.set(ref.resolvedUrl, pubUrl);
						rawToGatewayUrl.set(ref.raw, pubUrl);
						continue;
					}
					const imgBin = await fetchBinaryWithCorsFallback(win, ref.resolvedUrl, opts.signal, log);
					if (!imgBin) continue;
					const finalRel = deterministicNoticeImageRelPath(ref.resolvedUrl, imgBin.contentType);
					if (finalRel === guessedRel || !await existsInGatewayR2(cfg.url, finalRel, opts.signal)) {
						await uploadBinaryToGateway(cfg, finalRel, imgBin.buffer, imgBin.contentType, opts.signal);
						summary.uploadedInlineImages += 1;
					}
					const pubUrl = `${cfg.url}/assets/${finalRel}`;
					mirroredImageUrlCache.set(ref.resolvedUrl, pubUrl);
					rawToGatewayUrl.set(ref.raw, pubUrl);
				}
				await uploadNoticeHtmlToGateway(cfg, htmlRelPath, rewriteNoticeHtmlImageUrls(parsedHtml.sanitizedHtml, rawToGatewayUrl), opts.signal);
				const entry = {
					id,
					title,
					announceType,
					tabs: ANNOUNCE_TABS.filter((t) => tabList.includes(t) || Boolean(existing?.tabs.includes(t))),
					openAt,
					updatedAt,
					displayLabelEndAt: item.displayLabelEndAt ? Math.floor(Number(item.displayLabelEndAt)) : void 0,
					shouldShowUpdateLabel: typeof item.shouldShowUpdateLabel === "boolean" ? item.shouldShowUpdateLabel : void 0,
					hasThumbnail: Boolean(item.hasThumbnail),
					isPickup: Boolean(item.isPickup),
					isContent: Boolean(item.isContent),
					hash: item.hash || existing?.hash,
					folderPath,
					htmlPath: htmlRelPath,
					listBannerPath: archivedBanners.listBannerPath ?? existing?.listBannerPath,
					pickupBannerPath: archivedBanners.pickupBannerPath ?? existing?.pickupBannerPath,
					contentBannerPath: archivedBanners.contentBannerPath ?? existing?.contentBannerPath,
					excerpt: parsedHtml.excerpt,
					archivedAt: new Date().toISOString()
				};
				pendingCatalog.push(entry);
				if (parsedHtml.plainText) pendingSearch[id] = parsedHtml.plainText;
				if (existing) summary.updatedNotices += 1;
				else summary.archivedNotices += 1;
				notifySummary();
				await flushBatch(false);
			} catch (err) {
				summary.failedNotices += 1;
				notifySummary();
				log?.("warn", `公告 #${id} 归档失败：${err instanceof Error ? err.message : String(err)}`);
			}
		}
		if (!opts.signal?.aborted) {
			await flushBatch(true);
			emitProgress("公告同步完成！", 100);
		} else if (pendingCatalog.length > 0) try {
			await flushBatch(true);
		} catch {}
		return summary;
	}
	var NOTICE_SYNC_CHANNEL = "sczh-notice-sync-v1";
	var GM_NOTICE_CMD_KEY = "sczh:noticeSync:cmd";
	var GM_NOTICE_STATE_KEY = "sczh:noticeSync:state";
	var GM_NOTICE_PONG_KEY = "sczh:noticeSync:pong";
	var CMD_TTL_MS = 6e4;
	function isFreshNoticeSyncCommand(cmd, nowMs = Date.now()) {
		if (!cmd || typeof cmd !== "object") return false;
		const c = cmd;
		if (typeof c.requestId !== "string" || !c.requestId.trim()) return false;
		if (c.action !== "ping" && c.action !== "start" && c.action !== "abort") return false;
		if (typeof c.ts !== "number" || !Number.isFinite(c.ts)) return false;
		return Math.abs(nowMs - c.ts) <= CMD_TTL_MS;
	}
	function hasGmStorage() {
		return typeof GM_getValue === "function" && typeof GM_setValue === "function";
	}
	function subscribeGmKey(key, onRemoteChange) {
		if (!hasGmStorage()) return () => void 0;
		if (typeof GM_addValueChangeListener === "function") {
			const id = GM_addValueChangeListener(key, (_name, _oldVal, newVal, remote) => {
				if (!remote) return;
				onRemoteChange(newVal);
			});
			return () => {
				if (typeof GM_removeValueChangeListener === "function") GM_removeValueChangeListener(id);
			};
		}
		let lastSerialized = JSON.stringify(GM_getValue(key, null) ?? null);
		const timer = setInterval(() => {
			const cur = GM_getValue(key, null) ?? null;
			const ser = JSON.stringify(cur);
			if (ser !== lastSerialized) {
				lastSerialized = ser;
				onRemoteChange(cur);
			}
		}, 1e3);
		return () => clearInterval(timer);
	}
	function mountNoticeSiteSyncBridge(adminVersion) {
		const pageWin = getPageWindow();
		const canBridge = hasGmStorage();
		const postToPage = (kind, payload) => {
			try {
				pageWin.postMessage({
					channel: NOTICE_SYNC_CHANNEL,
					from: "admin-script",
					kind,
					payload
				}, "*");
			} catch {}
		};
		try {
			pageWin.__sczhNoticeSyncBridge = {
				available: canBridge,
				adminVersion
			};
		} catch {}
		const onMessage = (ev) => {
			if (ev.source !== pageWin) return;
			const data = ev.data;
			if (!data || data.channel !== "sczh-notice-sync-v1" || data.from !== "notice-site") return;
			if (data.kind === "hello") {
				postToPage("bridge-ready", {
					available: canBridge,
					adminVersion
				});
				return;
			}
			if (!canBridge) {
				postToPage("bridge-error", { message: "维护者脚本缺少 GM_setValue 权限，请升级到最新维护者脚本。" });
				return;
			}
			const requestId = typeof data.requestId === "string" && data.requestId.trim() ? data.requestId.trim() : `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
			if (data.kind === "ping" || data.kind === "start" || data.kind === "abort") {
				const cmd = {
					requestId,
					action: data.kind,
					mode: data.mode === "full" ? "full" : "incremental",
					ts: Date.now()
				};
				GM_setValue(GM_NOTICE_CMD_KEY, cmd);
			}
		};
		pageWin.addEventListener("message", onMessage);
		const offPong = subscribeGmKey(GM_NOTICE_PONG_KEY, (val) => {
			if (val && typeof val === "object") postToPage("pong", val);
		});
		const offState = subscribeGmKey(GM_NOTICE_STATE_KEY, (val) => {
			if (val && typeof val === "object") postToPage("state", val);
		});
		postToPage("bridge-ready", {
			available: canBridge,
			adminVersion
		});
		return () => {
			pageWin.removeEventListener("message", onMessage);
			offPong();
			offState();
		};
	}
	function mountGameNoticeSyncListener(opts) {
		if (!hasGmStorage()) return () => void 0;
		const handledIds = new Set();
		const publishState = (state) => {
			try {
				GM_setValue(GM_NOTICE_STATE_KEY, state);
			} catch {}
		};
		return subscribeGmKey(GM_NOTICE_CMD_KEY, (raw) => {
			if (!isFreshNoticeSyncCommand(raw)) return;
			if (handledIds.has(raw.requestId)) return;
			handledIds.add(raw.requestId);
			if (handledIds.size > 100) {
				const first = handledIds.values().next().value;
				if (first) handledIds.delete(first);
			}
			if (raw.action === "ping") {
				const st = opts.getStatus();
				const pong = {
					pongId: raw.requestId,
					ready: st.ready,
					busy: st.busy,
					hasToken: st.hasToken,
					gatewayUrl: st.gatewayUrl,
					adminVersion: opts.adminVersion,
					ts: Date.now()
				};
				GM_setValue(GM_NOTICE_PONG_KEY, pong);
				return;
			}
			if (raw.action === "abort") {
				opts.onAbort();
				return;
			}
			if (raw.action === "start") opts.onStart(raw.requestId, raw.mode === "full" ? "full" : "incremental", publishState);
		});
	}
	var IDOL_ROAD_CONDITION = "アイドルロードを進行して獲得";
	var PERSIST_DB_NAME = "sczh-admin-mypage-v1";
	var PERSIST_KEY = "mypage-comments";
	function classifyMypageVoice(voice) {
		const v = String(voice ?? "").trim();
		if (!v) return "other";
		if (/_(head|breast|belly)_/i.test(v)) return "touch";
		if (/prelude/i.test(v)) return "prelude";
		if (/casting/i.test(v)) return "casting";
		if (/birthday/i.test(v)) return "birthday";
		if (/support_idol/i.test(v)) return "support";
		if (/^mypage_\d{10}_\d{3}$/i.test(v)) return "cascolle";
		if (/^mypage_\d{10}_\d+_\d+$/i.test(v)) return "card";
		if (/^mypage_\d{3}_\d{2}$/i.test(v)) return "idol";
		return "other";
	}
	function deriveCharacterIdFromMypageVoice(voice) {
		const v = String(voice ?? "").trim();
		const mDirect = v.match(/^mypage_(\d{3})_/i);
		if (mDirect) return String(Number(mDirect[1]));
		const mCasting = v.match(/^mypage_(?:casting|prelude)_voice_(\d{3})_/i);
		if (mCasting) return String(Number(mCasting[1]));
		const mCard = v.match(/^mypage_[12]\d{2}(\d{3})\d{4}_/i);
		if (mCard) return String(Number(mCard[1]));
		return "";
	}
	function normalizeMypageCommentText(text) {
		return normalizeLookupText(decodeCsvNewlines(text)).trim();
	}
	function compactMypageCommentText(text) {
		return normalizeMypageCommentText(text).replace(/[\s\u3000]+/g, "");
	}
	function asCleanStr(val) {
		if (typeof val === "string") return val.trim();
		if (typeof val === "number" && Number.isFinite(val)) return String(val);
		return "";
	}
	function normalizeCharacterId(val) {
		const id = asCleanStr(val);
		return /^\d+$/.test(id) ? String(Number(id)) : "";
	}
	function scoreRecordRichness(rec) {
		let score = 0;
		for (const f of [
			"id",
			"characterId",
			"speakerName",
			"voiceName",
			"voiceType",
			"commentType",
			"timePeriod",
			"releasedConditionComment",
			"animation1",
			"animation2",
			"animation3",
			"animation4",
			"lip",
			"voicePath",
			"mypageConversationGroupId"
		]) {
			const v = rec[f];
			if (typeof v === "string" && v.length > 0) score += 1;
		}
		if (rec.idolRoad) score += 1;
		return score;
	}
	function pickRicherMypageRecord(existing, incoming) {
		const existingScore = scoreRecordRichness(existing);
		const primary = scoreRecordRichness(incoming) > existingScore ? incoming : existing;
		const secondary = primary === incoming ? existing : incoming;
		const merged = {
			animation1: primary.animation1 || secondary.animation1,
			animation2: primary.animation2 || secondary.animation2,
			animation3: primary.animation3 || secondary.animation3,
			animation4: primary.animation4 || secondary.animation4,
			characterId: primary.characterId || secondary.characterId,
			comment: primary.comment || secondary.comment,
			commentType: primary.commentType || secondary.commentType,
			id: primary.id || secondary.id,
			lip: primary.lip || secondary.lip,
			releasedConditionComment: primary.idolRoad || secondary.idolRoad ? IDOL_ROAD_CONDITION : primary.releasedConditionComment || secondary.releasedConditionComment,
			speakerName: primary.speakerName || secondary.speakerName,
			timePeriod: primary.timePeriod || secondary.timePeriod,
			voice: primary.voice,
			voiceName: primary.voiceName || secondary.voiceName,
			voiceType: primary.voiceType || secondary.voiceType,
			category: primary.category !== "other" ? primary.category : secondary.category,
			idolRoad: primary.idolRoad || secondary.idolRoad
		};
		const voicePath = primary.voicePath || secondary.voicePath;
		const conversationId = primary.mypageConversationGroupId || secondary.mypageConversationGroupId;
		if (voicePath) merged.voicePath = voicePath;
		if (conversationId) merged.mypageConversationGroupId = conversationId;
		return {
			merged,
			changed: Object.keys(merged).some((key) => merged[key] !== existing[key])
		};
	}
	function buildRecordFromRaw(rec, inheritedCharId) {
		const voice = asCleanStr(rec.voice);
		if (!voice || !/^mypage/i.test(voice)) return null;
		const rawComment = typeof rec.comment === "string" ? rec.comment : "";
		if (!rawComment.trim()) return null;
		const characterId = normalizeCharacterId(rec.characterId) || deriveCharacterIdFromMypageVoice(voice) || inheritedCharId;
		const releasedConditionComment = asCleanStr(rec.releasedConditionComment);
		const idolRoad = releasedConditionComment === IDOL_ROAD_CONDITION || rec.idolRoad === true;
		const voicePath = asCleanStr(rec.voicePath);
		const conversationId = asCleanStr(rec.mypageConversationGroupId);
		return {
			animation1: asCleanStr(rec.animation1),
			animation2: asCleanStr(rec.animation2),
			animation3: asCleanStr(rec.animation3),
			animation4: asCleanStr(rec.animation4),
			characterId,
			comment: rawComment,
			commentType: asCleanStr(rec.commentType),
			id: asCleanStr(rec.id),
			lip: asCleanStr(rec.lip),
			releasedConditionComment,
			speakerName: asCleanStr(rec.speakerName),
			timePeriod: asCleanStr(rec.timePeriod),
			voice,
			voiceName: asCleanStr(rec.voiceName),
			voiceType: asCleanStr(rec.voiceType),
			category: classifyMypageVoice(voice),
			idolRoad,
			...voicePath && !/^(?:[a-z][a-z\d+.-]*:|\/\/)|[?#]/i.test(voicePath) ? { voicePath } : {},
			...conversationId ? { mypageConversationGroupId: conversationId } : {}
		};
	}
	function extractMypageCommentsFromPayload(payload, options = {}) {
		if (!payload || typeof payload !== "object") return [];
		const maxDepth = options.maxDepth ?? 10;
		const maxNodes = options.maxNodes ?? 6e3;
		const maxEntries = options.maxEntries ?? 6e4;
		const seen = new WeakSet();
		const byVoice = new Map();
		let visited = 0;
		let inspected = 0;
		const walk = (node, depth, inheritedCharId) => {
			if (!node || typeof node !== "object" || depth > maxDepth || visited >= maxNodes || inspected >= maxEntries) return;
			if (seen.has(node)) return;
			seen.add(node);
			visited += 1;
			if (Array.isArray(node)) {
				for (const item of node) {
					if (visited >= maxNodes || inspected++ >= maxEntries) break;
					walk(item, depth + 1, inheritedCharId);
				}
				return;
			}
			const rec = node;
			const nextCharId = normalizeCharacterId(rec.characterId) || inheritedCharId;
			if (typeof rec.voice === "string" && typeof rec.comment === "string") {
				const built = buildRecordFromRaw(rec, nextCharId);
				if (built) {
					const prev = byVoice.get(built.voice);
					if (!prev) byVoice.set(built.voice, built);
					else byVoice.set(built.voice, pickRicherMypageRecord(prev, built).merged);
				}
			}
			for (const key of Object.keys(rec)) {
				if (visited >= maxNodes || inspected++ >= maxEntries) break;
				const child = rec[key];
				if (child && typeof child === "object") walk(child, depth + 1, nextCharId);
			}
		};
		walk(payload, 0, "");
		return Array.from(byVoice.values());
	}
	var MypageCommentStore = class {
		records = new Map();
		cache;
		hydration = null;
		writes = Promise.resolve();
		constructor(cache) {
			this.cache = cache === void 0 ? new IndexedDbCache(PERSIST_DB_NAME) : cache;
		}
		async hydrate() {
			if (!this.hydration) this.hydration = this.loadCachedRecords();
			await this.hydration;
			return this.records.size;
		}
		async loadCachedRecords() {
			if (!this.cache) return this.records.size;
			try {
				const entry = await this.cache.get(PERSIST_KEY);
				if (Array.isArray(entry?.value)) for (const raw of entry.value) {
					if (!raw || typeof raw !== "object") continue;
					const item = buildRecordFromRaw(raw, "");
					if (!item) continue;
					const prev = this.records.get(item.voice);
					if (!prev) this.records.set(item.voice, item);
					else this.records.set(item.voice, pickRicherMypageRecord(prev, item).merged);
				}
			} catch {}
			return this.records.size;
		}
		ingestPayload(_reqPath, payload) {
			const extracted = extractMypageCommentsFromPayload(payload);
			if (extracted.length === 0) return {
				added: 0,
				updated: 0,
				total: this.records.size,
				characterIds: []
			};
			let added = 0;
			let updated = 0;
			const touchedChars = new Set();
			for (const item of extracted) {
				const prev = this.records.get(item.voice);
				if (!prev) {
					this.records.set(item.voice, item);
					added += 1;
					if (item.characterId) touchedChars.add(item.characterId);
				} else {
					const { merged, changed } = pickRicherMypageRecord(prev, item);
					if (changed) {
						this.records.set(item.voice, merged);
						updated += 1;
						if (merged.characterId) touchedChars.add(merged.characterId);
					}
				}
			}
			if (added > 0 || updated > 0) this.flushPersist();
			return {
				added,
				updated,
				total: this.records.size,
				characterIds: Array.from(touchedChars).sort((a, b) => Number(a) - Number(b))
			};
		}
		getStats() {
			const byCategory = {
				touch: 0,
				idol: 0,
				card: 0,
				cascolle: 0,
				casting: 0,
				birthday: 0,
				support: 0,
				prelude: 0,
				other: 0
			};
			const chars = new Set();
			for (const rec of this.records.values()) {
				byCategory[rec.category] = (byCategory[rec.category] ?? 0) + 1;
				if (rec.characterId) chars.add(rec.characterId);
			}
			const characterIds = Array.from(chars).sort((a, b) => Number(a) - Number(b));
			return {
				total: this.records.size,
				characters: characterIds.length,
				characterIds,
				byCategory
			};
		}
		exportAllRecords() {
			return Array.from(this.records.values()).sort((a, b) => {
				const ca = Number(a.characterId) || 9999;
				const cb = Number(b.characterId) || 9999;
				if (ca !== cb) return ca - cb;
				if (a.category !== b.category) return a.category.localeCompare(b.category);
				return a.voice.localeCompare(b.voice);
			});
		}
		exportJson() {
			return JSON.stringify(this.exportAllRecords(), null, 2);
		}
		exportUntranslatedCsv(existingExact, existingCompact) {
			const records = this.exportAllRecords();
			const seenComments = new Set();
			const untranslatedRows = [];
			let alreadyTranslated = 0;
			for (const rec of records) {
				const norm = normalizeMypageCommentText(rec.comment);
				const compact = compactMypageCommentText(norm);
				if (!compact || seenComments.has(compact)) continue;
				seenComments.add(compact);
				if (existingExact.has(norm) || compact && existingCompact.has(compact)) {
					alreadyTranslated += 1;
					continue;
				}
				untranslatedRows.push({
					text: encodeCsvNewlines(norm),
					trans: ""
				});
			}
			const csv = untranslatedRows.length > 0 ? import_papaparse_min.default.unparse(untranslatedRows, {
				columns: ["text", "trans"],
				newline: "\n"
			}) + "\n" : null;
			return {
				totalCaptured: records.length,
				uniqueComments: seenComments.size,
				alreadyTranslated,
				untranslatedCount: untranslatedRows.length,
				csv
			};
		}
		flushPersist() {
			return this.enqueueWrite(async () => {
				await this.hydrate();
				if (!this.cache) return;
				const list = this.exportAllRecords();
				await this.cache.set(PERSIST_KEY, String(list.length), list);
			});
		}
		async clear() {
			await this.hydrate();
			this.records.clear();
			await this.enqueueWrite(async () => {
				await this.cache?.delete(PERSIST_KEY);
			});
		}
		enqueueWrite(task) {
			this.writes = this.writes.then(task).catch(() => void 0);
			return this.writes;
		}
	};
	function triggerTextDownload(filename, content, mime = "text/csv;charset=utf-8") {
		if (typeof document === "undefined") return;
		const payload = mime.includes("text/csv") && !content.startsWith("﻿") ? `\uFEFF${content}` : content;
		const blob = new Blob([payload], { type: mime });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = filename;
		a.style.display = "none";
		(document.body ?? document.documentElement).appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(url), 1e3);
	}
	var BRIDGE_KEY = "__sczhRuntimeBridge";
	function readBridge() {
		try {
			const bridge = getPageWindow()[BRIDGE_KEY];
			return bridge && typeof bridge === "object" ? bridge : null;
		} catch {
			return null;
		}
	}
	async function bootstrapAdmin() {
		if (location.hostname !== "shinycolors.enza.fun") {
			console.info(`[${APP_NAME}-admin] v${ADMIN_VERSION} notice-site sync bridge loaded`);
			mountNoticeSiteSyncBridge(ADMIN_VERSION);
			return;
		}
		console.info(`[${APP_NAME}-admin] v${ADMIN_VERSION} loaded`);
		const directCollectPanel = new DirectCollectPanel();
		const mypageStore = new MypageCommentStore();
		let directCollectBusy = false;
		let directCollectAbort = null;
		let lastRadarResult = null;
		let capturedRequireFn = null;
		let capturedAppBundle = null;
		let capturedExtraHints;
		let cachedAssetMap = null;
		let cachedApiClient = null;
		let rawScenarioModule = null;
		let rawScenarioLoadFn = null;
		let bridgeGetStoryIndexKeys = null;
		let bridgeGetLastStory = null;
		let fallbackRepo = null;
		const syncMypageBadge = () => {
			const stats = mypageStore.getStats();
			directCollectPanel.setMypageStats(stats.total, stats.characters);
		};
		const onPassiveApiResponse = (_method, reqPath, body) => {
			try {
				recordObservedOfficialCardsFromApi(reqPath, body);
			} catch {}
			try {
				const res = mypageStore.ingestPayload(reqPath, body);
				if (res.added > 0 || res.updated > 0) {
					const stats = mypageStore.getStats();
					directCollectPanel.setMypageStats(stats.total, stats.characters);
					if (res.added > 0) {
						const charTag = res.characterIds.length > 0 ? `角色 #${res.characterIds.map((id) => id.padStart(3, "0")).join(",#")}｜` : "";
						directCollectPanel.appendLog("ok", `被动捕获主页气泡 +${res.added} 条（${charTag}累计 ${stats.total} 条 / ${stats.characters} 角色）`);
					}
				}
			} catch {}
		};
		try {
			const pageWin = getPageWindow();
			registerApiResponseObserver(pageWin, onPassiveApiResponse);
			installApiQueueInterceptor(pageWin);
		} catch {}
		mypageStore.hydrate().then(() => {
			syncMypageBadge();
		});
		const syncFromBridge = () => {
			const b = readBridge();
			if (!b?.require) return false;
			capturedRequireFn = b.require;
			if (b.appBundle) capturedAppBundle = b.appBundle;
			if (b.moduleHints) capturedExtraHints = b.moduleHints;
			if (b.rawScenarioModule) rawScenarioModule = b.rawScenarioModule;
			if (b.rawScenarioLoad) rawScenarioLoadFn = b.rawScenarioLoad;
			if (b.getStoryIndexKeys) bridgeGetStoryIndexKeys = b.getStoryIndexKeys;
			if (b.getLastStory) bridgeGetLastStory = b.getLastStory;
			return true;
		};
		const ensureAssetMap = () => {
			syncFromBridge();
			if (!capturedRequireFn) return null;
			if (!cachedAssetMap) {
				const val = locateAllModules(capturedRequireFn, {
					appBundle: capturedAppBundle,
					extraHints: capturedExtraHints,
					names: ["ASSET_MAP"]
				}).ASSET_MAP?.value;
				if (val && typeof val.getUrls === "function") cachedAssetMap = val;
			}
			return cachedAssetMap;
		};
		const ensureApiClient = () => {
			syncFromBridge();
			if (!capturedRequireFn) return cachedApiClient;
			if (!cachedApiClient) {
				const val = locateAllModules(capturedRequireFn, {
					appBundle: capturedAppBundle,
					extraHints: capturedExtraHints,
					names: ["API_CLIENT"]
				}).API_CLIENT?.value;
				if (val && typeof val.get === "function") cachedApiClient = val;
			}
			return cachedApiClient;
		};
		const ensureScenarioRaw = () => {
			syncFromBridge();
			if (rawScenarioLoadFn || !capturedRequireFn) return;
			const mod = locateAllModules(capturedRequireFn, {
				appBundle: capturedAppBundle,
				extraHints: capturedExtraHints,
				names: ["SCENARIO"]
			}).SCENARIO?.value;
			if (mod && typeof mod.load === "function") {
				rawScenarioModule = mod;
				rawScenarioLoadFn = mod.load.bind(mod);
			}
		};
		const getStoryIndexKeys = async () => {
			syncFromBridge();
			if (bridgeGetStoryIndexKeys) return new Set(await bridgeGetStoryIndexKeys());
			if (!fallbackRepo) fallbackRepo = new DataRepository();
			const index = await fallbackRepo.getStoryIndex();
			return new Set(index.keys());
		};
		const runStoryRadarScan = async () => {
			const assetMap = ensureAssetMap();
			if (!assetMap || typeof assetMap.getUrls !== "function") return null;
			const urls = assetMap.getUrls();
			if (!Array.isArray(urls) || urls.length === 0) return null;
			const storyIndexKeys = await getStoryIndexKeys();
			const baseline = readStoryRadarBaseline();
			const result = scanRadarDiff({
				urls,
				storyIndexKeys,
				baseline
			});
			if (!baseline && result.allPaths.length > 0) writeStoryRadarBaseline(result.allPaths, result.scannedAt);
			lastRadarResult = result;
			return result;
		};
		const configureGateway = () => {
			const cur = readAssetGatewayConfig();
			const nextUrl = prompt("输入自有资源网关地址（默认 https://assets.283-studio.org）：", cur.url);
			if (nextUrl === null) return;
			const nextToken = prompt("输入网关 ADMIN_TOKEN（仅保存在本机浏览器 localStorage，留空可清除）：", cur.token);
			if (nextToken === null) return;
			const saved = writeAssetGatewayConfig({
				url: nextUrl,
				token: nextToken
			});
			showToast(saved.token ? `自有资源网关已配置：${saved.url}` : "网关地址已更新（未配置 ADMIN_TOKEN，仅只读）", { variant: "info" });
		};
		const runFullWhisperSweep = async () => {
			if (directCollectBusy) {
				directCollectPanel.show();
				return;
			}
			const activeCfg = readAssetGatewayConfig();
			if (!activeCfg.token) {
				showToast("请先点击「配置自有资源网关」填入 ADMIN_TOKEN", { variant: "warn" });
				return;
			}
			const activeMap = ensureAssetMap();
			if (!activeMap || !capturedRequireFn) {
				showToast("游戏资源模块尚未就绪，请进入游戏主页后再试", { variant: "warn" });
				return;
			}
			directCollectBusy = true;
			directCollectAbort = new AbortController();
			const wSignal = directCollectAbort.signal;
			const wStats = {
				uploadedImages: 0,
				uploadedStories: 0,
				uploadedWhispers: 0,
				upsertedCatalog: 0,
				skipped: 0,
				failed: 0
			};
			directCollectPanel.show(panelCallbacks);
			directCollectPanel.reset("全量检索并补采全部 S 卡耳语语音...");
			directCollectPanel.appendLog("info", `目标网关：${activeCfg.url}`);
			try {
				const wRes = await syncWhisperVoicesToGateway({
					assetMap: activeMap,
					requireFn: capturedRequireFn,
					apiClient: ensureApiClient(),
					cfg: activeCfg,
					signal: wSignal,
					onLog: (lv, text) => directCollectPanel.appendLog(lv, text),
					onProgress: (msg, done = 0, total = 1) => {
						directCollectPanel.setProgress(Math.round(done / Math.max(1, total) * 100), msg);
					},
					onSummaryChange: (s) => {
						wStats.uploadedWhispers = s.uploadedTracks;
						wStats.skipped = s.skippedTracks;
						wStats.failed = s.failedTracks;
						directCollectPanel.setStats({ ...wStats });
					}
				});
				if (wSignal.aborted) {
					directCollectPanel.setRunningState(false, "已停止");
					directCollectPanel.appendLog("warn", "已停止全量耳语采集（已上传部分会保留，下次自动续传）。");
				} else {
					directCollectPanel.setProgress(100, "全量耳语检索与采集完成");
					directCollectPanel.setRunningState(false, "已完成");
					const msg = `全量耳语完成（${wRes.checkedCards} 张卡）：新传 +${wRes.uploadedTracks}｜跳过 ${wRes.skippedTracks}｜失败 ${wRes.failedTracks}`;
					directCollectPanel.appendLog("ok", msg);
					showToast(msg, { variant: "info" });
				}
			} catch (err) {
				const msg = err instanceof Error ? err.message : String(err);
				directCollectPanel.setRunningState(false, wSignal.aborted ? "已停止" : "出错");
				directCollectPanel.appendLog("err", `全量耳语采集失败：${msg}`);
				showToast(`全量耳语采集失败：${msg}`, { variant: "warn" });
			} finally {
				directCollectBusy = false;
				directCollectAbort = null;
			}
		};
		const runAlbumVoiceSweep = async () => {
			if (directCollectBusy) {
				directCollectPanel.show();
				return;
			}
			const activeCfg = readAssetGatewayConfig();
			if (!activeCfg.token) {
				showToast("请先点击「配置自有资源网关」填入 ADMIN_TOKEN", { variant: "warn" });
				return;
			}
			const activeMap = ensureAssetMap();
			const apiClient = ensureApiClient();
			if (!activeMap || !capturedRequireFn || !apiClient || typeof apiClient.post !== "function") {
				showToast("游戏资源模块或 API_CLIENT.post 尚未就绪，请进入游戏主页后再试", { variant: "warn" });
				return;
			}
			const rawIds = window.prompt("按主页类（voiceType=home）筛选未解锁专辑语音。\n输入角色 ID（1-28，逗号分隔，如 1,3）；留空扫描全部 28 名角色：", "");
			if (rawIds === null) return;
			const characterIds = parseAlbumCharacterIdsInput(rawIds);
			if (!characterIds) {
				showToast("角色 ID 格式无效，请输入 1-28 的整数（如 1,3）或留空", { variant: "warn" });
				return;
			}
			const skipAudio = window.confirm("是否仅导出主页类清单 JSON（跳过音频核验，几秒完成）？\n\n点「确定」= 仅导出清单 JSON\n点「取消」= 同时核验并补采主页类音频");
			directCollectBusy = true;
			directCollectAbort = new AbortController();
			const aSignal = directCollectAbort.signal;
			const aStats = {
				uploadedImages: 0,
				uploadedStories: 0,
				uploadedWhispers: 0,
				uploadedVoiceJson: 0,
				upsertedCatalog: 0,
				skipped: 0,
				failed: 0
			};
			directCollectPanel.show(panelCallbacks);
			directCollectPanel.reset(`${skipAudio ? "导出" : "采集"}主页类专辑语音（${characterIds.length} 名角色）...`);
			directCollectPanel.appendLog("info", `目标网关：${activeCfg.url}`);
			try {
				const aRes = await syncAlbumVoicesToGateway({
					characterIds,
					lockedOnly: true,
					homeOnly: true,
					skipAudio,
					assetMap: activeMap,
					requireFn: capturedRequireFn,
					apiClient,
					cfg: activeCfg,
					signal: aSignal,
					onLog: (lv, text) => directCollectPanel.appendLog(lv, text),
					onProgress: (msg, done = 0, total = 1) => {
						directCollectPanel.setProgress(Math.round(done / Math.max(1, total) * 100), msg);
					},
					onSummaryChange: (s) => {
						aStats.skipped = s.skippedTracks + s.missingInAssetMap;
						aStats.failed = s.failedTracks + s.failedCharacters;
						directCollectPanel.setStats({ ...aStats });
					}
				});
				if (aSignal.aborted) {
					directCollectPanel.setRunningState(false, "已停止");
					directCollectPanel.appendLog("warn", "已停止主页类专辑语音扫描（已上传部分会保留）。");
				} else {
					if (aRes.items.length > 0) {
						triggerTextDownload(`sczh-album-home-voices-${Date.now()}.json`, JSON.stringify({
							generatedAt: new Date().toISOString(),
							lockedOnly: true,
							homeOnly: true,
							skipAudio,
							count: aRes.items.length,
							items: aRes.items
						}, null, 2), "application/json; charset=utf-8");
						directCollectPanel.appendLog("ok", `已导出主页类清单 JSON（共 ${aRes.items.length} 条）`);
					}
					directCollectPanel.setProgress(100, skipAudio ? `清单导出完成：${aRes.items.length} 条` : `主页类完成：新传 +${aRes.uploadedTracks}`);
					directCollectPanel.setRunningState(false, "已完成");
					const msg = skipAudio ? `主页类清单完成（${aRes.checkedCharacters} 角色）：共 ${aRes.items.length} 条｜失败角色 ${aRes.failedCharacters}` : `主页类完成（${aRes.checkedCharacters} 角色）：新传 +${aRes.uploadedTracks}｜原已在R2 ${aRes.r2HitTracks}｜网关补档 ${aRes.fallbackArchivedTracks}｜清单缺失 ${aRes.missingInAssetMap}｜失败 ${aRes.failedTracks}`;
					directCollectPanel.appendLog("ok", msg);
					showToast(msg, { variant: "info" });
				}
			} catch (err) {
				const msg = err instanceof Error ? err.message : String(err);
				directCollectPanel.setRunningState(false, aSignal.aborted ? "已停止" : "出错");
				directCollectPanel.appendLog("err", `专辑语音采集失败：${msg}`);
				showToast(`专辑语音采集失败：${msg}`, { variant: "warn" });
			} finally {
				directCollectBusy = false;
				directCollectAbort = null;
			}
		};
		const exportUntranslatedMypageCsv = async () => {
			await mypageStore.hydrate();
			syncMypageBadge();
			const stats = mypageStore.getStats();
			if (stats.total === 0) {
				showToast("暂未捕获主页气泡：请在游戏内打开任意 P 卡详情、叶月 S 卡详情或偶像之路页面后再导出", { variant: "warn" });
				return;
			}
			try {
				const repo = new DataRepository({ cache: new MemoryCache() });
				const [typeText, commStory] = await Promise.all([repo.loadTextByManifest("data/type-text.csv"), repo.loadTextByManifest("data/comm-story.csv")]);
				if (!typeText || !commStory) throw new Error("无法读取完整汉化词库，请检查数据源后重试");
				const typeTextMap = parseKeyValueCsv(typeText);
				const commStoryMap = parseKeyValueCsv(commStory);
				if (!typeTextMap.size || !commStoryMap.size) throw new Error("汉化词库为空或格式异常，请检查数据源后重试");
				const existingExact = new Set();
				const existingCompact = new Set();
				for (const map of [typeTextMap, commStoryMap]) for (const [k, v] of map) {
					if (!v || !v.trim()) continue;
					const norm = normalizeMypageCommentText(k);
					if (!norm) continue;
					existingExact.add(norm);
					const compact = compactMypageCommentText(norm);
					if (compact) existingCompact.add(compact);
				}
				const res = mypageStore.exportUntranslatedCsv(existingExact, existingCompact);
				if (!res.csv || res.untranslatedCount === 0) {
					const msg = `已捕获 ${res.totalCaptured} 条（${stats.characters} 角色 / 唯一 ${res.uniqueComments} 条），当前汉化库已全部覆盖！`;
					directCollectPanel.appendLog("info", msg);
					showToast(msg, { variant: "info" });
					return;
				}
				triggerTextDownload(`sczh-untranslated-mypage-comments-${Date.now()}.csv`, res.csv);
				const msg = `已导出未翻主页气泡 CSV：${res.untranslatedCount} 条（共捕获 ${res.totalCaptured} 条，已翻 ${res.alreadyTranslated} 条）`;
				directCollectPanel.appendLog("ok", msg);
				showToast(msg, { variant: "info" });
			} catch (err) {
				showToast(`导出未翻主页气泡失败：${err instanceof Error ? err.message : String(err)}`, { variant: "warn" });
			}
		};
		const exportAllMypageJson = async () => {
			await mypageStore.hydrate();
			syncMypageBadge();
			const records = mypageStore.exportAllRecords();
			if (records.length === 0) {
				showToast("暂未捕获主页气泡：请在游戏内打开任意 P 卡详情、叶月 S 卡详情或偶像之路页面后再导出", { variant: "warn" });
				return;
			}
			const stats = mypageStore.getStats();
			triggerTextDownload(`sczh-mypage-comments-${Date.now()}.json`, mypageStore.exportJson(), "application/json; charset=utf-8");
			const msg = `已导出完整主页气泡 JSON：${records.length} 条（${stats.characters} 名角色，含动作字段）`;
			directCollectPanel.appendLog("ok", msg);
			showToast(msg, { variant: "info" });
		};
		const clearMypageCache = async () => {
			await mypageStore.hydrate();
			const stats = mypageStore.getStats();
			if (stats.total === 0) {
				showToast("已捕获主页气泡缓存本为空", { variant: "info" });
				return;
			}
			if (!window.confirm(`确定清空已缓存的 ${stats.total} 条主页气泡（${stats.characters} 名角色）吗？`)) return;
			await mypageStore.clear();
			syncMypageBadge();
			directCollectPanel.appendLog("info", "已清空被动捕获的主页气泡本地缓存。");
			showToast("已清空主页气泡本地缓存", { variant: "info" });
		};
		const runNoticeSync = async (mode = "incremental", remoteOpts) => {
			const remoteLogs = [];
			const nowTime = () => {
				const d = new Date();
				const p = (n) => String(n).padStart(2, "0");
				return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
			};
			let lastPct = 0;
			let lastLabel = "准备采集游戏内公告...";
			let lastSummary;
			let lastPushAt = 0;
			const pushRemote = (status, force = false, error) => {
				if (!remoteOpts) return;
				const now = Date.now();
				if (!force && now - lastPushAt < 300) return;
				lastPushAt = now;
				remoteOpts.publishState({
					requestId: remoteOpts.requestId,
					status,
					mode,
					pct: lastPct,
					label: lastLabel,
					summary: lastSummary,
					logs: remoteLogs.slice(-80),
					error,
					ts: now
				});
			};
			const emitLog = (level, text) => {
				directCollectPanel.appendLog(level, text);
				if (remoteOpts) {
					remoteLogs.push({
						time: nowTime(),
						level,
						text
					});
					if (remoteLogs.length > 120) remoteLogs.shift();
					pushRemote("running", false);
				}
			};
			if (directCollectBusy) {
				directCollectPanel.show(panelCallbacks);
				if (remoteOpts) pushRemote("error", true, "游戏页当前正在执行其他采集任务，请稍后再试");
				return;
			}
			const cfg = readAssetGatewayConfig();
			if (!cfg.token) {
				const errMsg = "请先在游戏页维护者菜单点击「配置自有资源网关」填入 ADMIN_TOKEN";
				showToast(errMsg, { variant: "warn" });
				pushRemote("error", true, errMsg);
				return;
			}
			const apiClient = ensureApiClient();
			const assetMap = ensureAssetMap();
			if (!apiClient || !capturedRequireFn) {
				const errMsg = "游戏 API_CLIENT 尚未就绪，请先进入游戏主页后再同步公告";
				showToast(errMsg, { variant: "warn" });
				pushRemote("error", true, errMsg);
				return;
			}
			directCollectBusy = true;
			directCollectAbort = new AbortController();
			const signal = directCollectAbort.signal;
			directCollectPanel.show(panelCallbacks);
			directCollectPanel.reset(mode === "full" ? "准备全量采集游戏内历史公告..." : "准备增量采集游戏内最新公告...");
			pushRemote("running", true);
			try {
				const res = await syncOfficialAnnouncesToGateway({
					apiClient,
					assetMap,
					requireFn: capturedRequireFn,
					cfg,
					mode,
					signal,
					onLog: emitLog,
					onProgress: (label, pct) => {
						lastLabel = label;
						lastPct = pct;
						directCollectPanel.setProgress(pct, label);
						pushRemote("running", false);
					},
					onSummaryChange: (s) => {
						lastSummary = s;
						directCollectPanel.setStats({
							uploadedImages: s.uploadedBanners + s.uploadedInlineImages,
							uploadedStories: s.archivedNotices + s.updatedNotices,
							uploadedWhispers: 0,
							uploadedVoiceJson: 0,
							upsertedCatalog: s.upsertedCatalog,
							skipped: s.skippedNotices,
							failed: s.failedNotices
						});
						pushRemote("running", false);
					}
				});
				lastSummary = res;
				if (signal.aborted) {
					lastLabel = "已停止公告同步";
					directCollectPanel.setRunningState(false, "已停止");
					emitLog("warn", "公告采集已手动停止（已完成批次已写入 R2）。");
					pushRemote("aborted", true);
				} else {
					lastPct = 100;
					lastLabel = "公告同步完成！";
					directCollectPanel.setProgress(100, lastLabel);
					directCollectPanel.setRunningState(false, "已完成");
					const msg = `公告同步完成：新增 +${res.archivedNotices}｜更新 ${res.updatedNotices}｜配图 +${res.uploadedBanners + res.uploadedInlineImages}｜跳过 ${res.skippedNotices}｜失败 ${res.failedNotices}`;
					emitLog("ok", msg);
					showToast(msg, { variant: "info" });
					pushRemote("done", true);
				}
			} catch (err) {
				const msg = err instanceof Error ? err.message : String(err);
				lastLabel = `公告同步失败：${msg}`;
				directCollectPanel.setRunningState(false, signal.aborted ? "已停止" : "出错");
				emitLog("err", lastLabel);
				showToast(lastLabel, { variant: "warn" });
				pushRemote(signal.aborted ? "aborted" : "error", true, msg);
			} finally {
				directCollectBusy = false;
				directCollectAbort = null;
			}
		};
		const panelCallbacks = {
			onAbort: () => directCollectAbort?.abort(),
			onCollectAllWhispers: () => {
				runFullWhisperSweep();
			},
			onCollectAlbumVoices: () => {
				runAlbumVoiceSweep();
			},
			onCollectNotices: () => {
				const full = window.confirm("是否执行「全量历史公告」采集？\n\n点「确定」= 翻完官服全部历史页（首次建库推荐）；\n点「取消」= 仅增量采集最新未入库或有更新的公告。");
				runNoticeSync(full ? "full" : "incremental");
			},
			onExportUntranslatedMypage: () => {
				exportUntranslatedMypageCsv();
			},
			onExportMypageJson: () => {
				exportAllMypageJson();
			},
			onClearMypageCache: () => {
				clearMypageCache();
			}
		};
		mountGameNoticeSyncListener({
			adminVersion: ADMIN_VERSION,
			getStatus: () => {
				const cfg = readAssetGatewayConfig();
				return {
					ready: Boolean(ensureApiClient() && capturedRequireFn),
					busy: directCollectBusy,
					hasToken: Boolean(cfg.token),
					gatewayUrl: cfg.url
				};
			},
			onStart: (requestId, mode, publishState) => {
				runNoticeSync(mode, {
					requestId,
					publishState
				});
			},
			onAbort: () => {
				directCollectAbort?.abort();
			}
		});
		const runOneClickDirectCollect = async () => {
			if (directCollectBusy) {
				directCollectPanel.show(panelCallbacks);
				return;
			}
			const cfg = readAssetGatewayConfig();
			if (!cfg.token) {
				showToast("请先点击「配置自有资源网关」填入 ADMIN_TOKEN", { variant: "warn" });
				return;
			}
			const assetMap = ensureAssetMap();
			ensureScenarioRaw();
			if (!assetMap || !capturedRequireFn) {
				showToast("游戏资源模块尚未就绪，请进入游戏主页后再点一键直采", { variant: "warn" });
				return;
			}
			directCollectBusy = true;
			directCollectAbort = new AbortController();
			const signal = directCollectAbort.signal;
			const liveStats = {
				uploadedImages: 0,
				uploadedStories: 0,
				uploadedWhispers: 0,
				uploadedVoiceJson: 0,
				upsertedCatalog: 0,
				skipped: 0,
				failed: 0
			};
			const syncStats = () => directCollectPanel.setStats({ ...liveStats });
			directCollectPanel.show(panelCallbacks);
			directCollectPanel.reset("准备启动一键直采...");
			directCollectPanel.appendLog("info", `目标网关：${cfg.url}`);
			try {
				let curUploaded = 0;
				const snap = bridgeGetLastStory?.() ?? null;
				if (snap && !signal.aborted) {
					directCollectPanel.setProgress(5, `推送当前剧情：${snap.path}`);
					try {
						const pushed = await pushStorySnapshotToGateway(snap, cfg);
						curUploaded = 1;
						liveStats.uploadedStories += 1;
						directCollectPanel.appendLog("ok", `已推送当前剧情 ${pushed.path} (${pushed.bytes} B)`);
						syncStats();
					} catch (e) {
						liveStats.failed += 1;
						directCollectPanel.appendLog("warn", `当前剧情推送失败：${e instanceof Error ? e.message : String(e)}`);
						syncStats();
					}
				}
				const radar = !signal.aborted ? lastRadarResult ?? await runStoryRadarScan() : null;
				const cardRes = await syncRecentOfficialCardsToGateway({
					assetMap,
					requireFn: capturedRequireFn,
					apiClient: ensureApiClient(),
					rawScenarioLoad: rawScenarioLoadFn,
					scenarioModule: rawScenarioModule,
					radarNewEntries: radar?.newSinceBaseline,
					cfg,
					signal,
					onLog: (lv, text) => directCollectPanel.appendLog(lv, text),
					onProgress: (msg, done = 0, total = 1) => {
						const pct = 10 + Math.round(done / Math.max(1, total) * 55);
						directCollectPanel.setProgress(pct, msg);
					},
					onSummaryChange: (s) => {
						liveStats.uploadedImages = s.uploadedImages;
						liveStats.uploadedStories = curUploaded + s.uploadedStories;
						liveStats.uploadedWhispers = s.uploadedWhispers;
						liveStats.upsertedCatalog = s.upsertedCatalogEntries;
						liveStats.skipped = s.skippedImages + s.skippedStories + s.skippedWhispers;
						liveStats.failed = s.failedCards + s.failedWhispers;
						syncStats();
					}
				});
				let radarUploaded = 0;
				if (!signal.aborted && radar && (rawScenarioLoadFn || assetMap)) {
					const hasNewDelta = radar.newSinceBaseline.length > 0;
					const candidates = (hasNewDelta ? radar.newSinceBaseline : radar.uncoveredStories).map((x) => x.path);
					const radarLimit = hasNewDelta ? 80 : 25;
					if (candidates.length > 0) {
						if (hasNewDelta) {
							const breakdown = Object.entries(radar.newByCategory).map(([k, v]) => `${k}: ${v}`).join("｜");
							directCollectPanel.appendLog("info", `开始全量直采本次雷达新增剧情（共 ${candidates.length} 话${breakdown ? `：${breakdown}` : ""}）...`);
						} else directCollectPanel.appendLog("info", `开始直采雷达未覆盖候选剧情（最多 ${radarLimit} 话 / 共 ${candidates.length} 话）...`);
						const radarRes = await syncOfficialStoriesToGateway({
							paths: candidates,
							assetMap,
							requireFn: capturedRequireFn,
							rawScenarioLoad: rawScenarioLoadFn,
							scenarioModule: rawScenarioModule,
							cfg,
							limit: radarLimit,
							existingStoryPaths: cardRes.catalogSnapshot?.loaded ? cardRes.catalogSnapshot.existingStoryPaths : void 0,
							signal,
							onLog: (lv, text) => directCollectPanel.appendLog(lv, text),
							onProgress: (msg, done = 0, total = 1) => {
								const pct = 68 + Math.round(done / Math.max(1, total) * 30);
								directCollectPanel.setProgress(pct, msg);
							}
						});
						radarUploaded = radarRes.uploaded;
						liveStats.uploadedStories = curUploaded + cardRes.uploadedStories + radarUploaded;
						liveStats.upsertedCatalog = cardRes.upsertedCatalogEntries + radarRes.upsertedCatalogEntries;
						liveStats.skipped += radarRes.skipped;
						liveStats.failed += radarRes.failed;
						syncStats();
					} else directCollectPanel.appendLog("info", "雷达暂无待补采的新剧情。");
				}
				if (!signal.aborted) {
					const vjSkippedBase = liveStats.skipped;
					const vjFailedBase = liveStats.failed;
					try {
						const vjRes = await syncStaticVoiceJsonsToGateway({
							assetMap,
							requireFn: capturedRequireFn,
							scenarioModule: rawScenarioModule,
							cfg,
							signal,
							onLog: (lv, text) => directCollectPanel.appendLog(lv, text),
							onProgress: (msg) => directCollectPanel.setProgress(72, msg),
							onSummaryChange: (s) => {
								liveStats.uploadedVoiceJson = s.uploaded;
								liveStats.skipped = vjSkippedBase + s.skipped;
								liveStats.failed = vjFailedBase + s.failed;
								syncStats();
							}
						});
						liveStats.uploadedVoiceJson = vjRes.uploaded;
						liveStats.skipped = vjSkippedBase + vjRes.skipped;
						liveStats.failed = vjFailedBase + vjRes.failed;
						syncStats();
					} catch (vjErr) {
						directCollectPanel.appendLog("err", `语音JSON扫描异常：${vjErr instanceof Error ? vjErr.message : String(vjErr)}`);
					}
				}
				if (!signal.aborted) {
					const baseSkipped = liveStats.skipped;
					const baseFailed = liveStats.failed;
					const whisperRes = await syncWhisperVoicesToGateway({
						assetMap,
						requireFn: capturedRequireFn,
						apiClient: ensureApiClient(),
						cfg,
						signal,
						onLog: (lv, text) => directCollectPanel.appendLog(lv, text),
						onProgress: (msg, done = 0, total = 1) => {
							const pct = 75 + Math.round(done / Math.max(1, total) * 23);
							directCollectPanel.setProgress(pct, msg);
						},
						onSummaryChange: (s) => {
							liveStats.uploadedWhispers = s.uploadedTracks;
							liveStats.skipped = baseSkipped + s.skippedTracks;
							liveStats.failed = baseFailed + s.failedTracks;
							syncStats();
						}
					});
					liveStats.uploadedWhispers = whisperRes.uploadedTracks;
					liveStats.skipped = baseSkipped + whisperRes.skippedTracks;
					liveStats.failed = baseFailed + whisperRes.failedTracks;
					syncStats();
				}
				if (signal.aborted) {
					directCollectPanel.setRunningState(false, "已停止");
					directCollectPanel.appendLog("warn", "用户已手动停止本次一键直采。");
				} else {
					directCollectPanel.setProgress(100, "一键直采全部完成！");
					directCollectPanel.setRunningState(false, "已完成");
					const summaryMsg = `一键直采完成：卡图 +${liveStats.uploadedImages}｜剧情 +${liveStats.uploadedStories}｜耳语 +${liveStats.uploadedWhispers}｜语音JSON +${liveStats.uploadedVoiceJson}｜目录 +${liveStats.upsertedCatalog}｜跳过 ${liveStats.skipped}`;
					directCollectPanel.appendLog("ok", summaryMsg);
					showToast(summaryMsg, { variant: "info" });
				}
			} catch (err) {
				const msg = err instanceof Error ? err.message : String(err);
				directCollectPanel.setRunningState(false, signal.aborted ? "已停止" : "出错");
				directCollectPanel.appendLog("err", `采集终止：${msg}`);
				showToast(`一键直采失败：${msg}`, { variant: "warn" });
			} finally {
				directCollectBusy = false;
				directCollectAbort = null;
			}
		};
		if (typeof GM_registerMenuCommand === "function") {
			GM_registerMenuCommand(`打开维护者采集面板 (v${ADMIN_VERSION})`, () => {
				directCollectPanel.show(panelCallbacks);
			});
			GM_registerMenuCommand("一键直采（卡图 + 剧情 + 语音JSON + 耳语 + 目录）", () => {
				runOneClickDirectCollect();
			});
			GM_registerMenuCommand("采集游戏公告（增量同步到 R2）", () => {
				runNoticeSync("incremental");
			});
			GM_registerMenuCommand("采集游戏公告（全量历史同步到 R2）", () => {
				runNoticeSync("full");
			});
			GM_registerMenuCommand("全量采耳语", () => {
				runFullWhisperSweep();
			});
			GM_registerMenuCommand("采专辑语音（主页类）", () => {
				runAlbumVoiceSweep();
			});
			GM_registerMenuCommand("扫描游戏新剧情（雷达）", () => {
				(async () => {
					const res = await runStoryRadarScan();
					if (!res) {
						showToast("游戏资源清单尚未就绪，请进入游戏主页后再扫描", { variant: "warn" });
						return;
					}
					const summary = formatRadarSummaryText(res);
					if (summary && res.newSinceBaseline.length > 0) navigator.clipboard?.writeText(summary);
					showToast(res.hasBaseline ? `雷达扫描完成：新增 ${res.newSinceBaseline.length} 话，汉化未覆盖 ${res.uncoveredStories.length} 话` : `首次扫描已建基线（共 ${res.totalGameStories} 话，汉化未覆盖 ${res.uncoveredStories.length} 话）`, { variant: "info" });
				})();
			});
			GM_registerMenuCommand("切换启动自动雷达扫描", () => {
				showToast(toggleStoryRadarFlag() ? "新剧情雷达已开启（启动后自动只读扫描）" : "新剧情雷达已关闭", { variant: "info" });
			});
			GM_registerMenuCommand("导出未翻主页气泡 CSV（被动捕获）", () => {
				exportUntranslatedMypageCsv();
			});
			GM_registerMenuCommand("导出已捕获主页气泡 JSON（含动作）", () => {
				exportAllMypageJson();
			});
			GM_registerMenuCommand("清空已捕获主页气泡缓存", () => {
				clearMypageCache();
			});
			GM_registerMenuCommand("配置自有资源网关", configureGateway);
		}
		let attached = syncFromBridge();
		if (!attached) for (let i = 0; i < 12; i += 1) {
			await new Promise((r) => setTimeout(r, 250));
			if (syncFromBridge()) {
				attached = true;
				break;
			}
		}
		if (!attached) {
			const reqRes = await installRequireCapture({
				timeoutMs: 3e4,
				validateRequire: isShinyColorsGameRequire
			}).promise;
			capturedRequireFn = reqRes.require;
			capturedAppBundle = reqRes.appBundle;
			ensureScenarioRaw();
		}
		if (readStoryRadarFlag() && capturedRequireFn) setTimeout(() => {
			runStoryRadarScan().catch(() => void 0);
		}, 2500);
	}
	bootstrapAdmin();
})();
