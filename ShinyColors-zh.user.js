// ==UserScript==
// @name         偶像大师闪耀色彩 (ShinyColors) 汉化
// @namespace    https://github.com/Yiyiko/ShinyColors-zh
// @version      0.3.46
// @author       Yiyiko
// @description  偶像大师闪耀色彩网页版汉化脚本（支持桌面端与手机端 Firefox / Kiwi / X 浏览器）。录剧情视频到公开网站请先取得译者同意。
// @license      MIT
// @icon         https://shinycolors.enza.fun/icon_192x192.png
// @source       https://github.com/Yiyiko/ShinyColors-zh.git
// @supportURL   https://github.com/Yiyiko/ShinyColors-zh/issues
// @downloadURL  https://Yiyiko.github.io/ShinyColors-zh/ShinyColors-zh.user.js
// @updateURL    https://Yiyiko.github.io/ShinyColors-zh/ShinyColors-zh.user.js
// @match        https://shinycolors.enza.fun/*
// @connect      Yiyiko.github.io
// @connect      cdn.jsdelivr.net
// @connect      clients5.google.com
// @connect      translate.googleapis.com
// @connect      api.mymemory.translated.net
// @connect      generativelanguage.googleapis.com
// @connect      open.bigmodel.cn
// @connect      api.siliconflow.cn
// @connect      api.deepseek.com
// @connect      opencode.ai
// @connect      openrouter.ai
// @connect      api.openai.com
// @connect      api.interpreter.caiyunai.com
// @connect      127.0.0.1
// @connect      localhost
// @connect      *
// @grant        GM_registerMenuCommand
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
	function installEzgCapture(options = {}) {
		const target = options.targetWindow ?? getPageWindow();
		const timeoutMs = options.timeoutMs ?? 3e4;
		const startedAt = Date.now();
		let captured = null;
		let storedValue = target.ezg;
		let settled = false;
		let timer = null;
		let installedDefineProperty = false;
		let originalDescriptor;
		const cleanup = () => {
			if (timer !== null) {
				clearTimeout(timer);
				timer = null;
			}
			if (installedDefineProperty) {
				installedDefineProperty = false;
				try {
					if (originalDescriptor) Object.defineProperty(target, "ezg", originalDescriptor);
					else Object.defineProperty(target, "ezg", {
						configurable: true,
						writable: true,
						enumerable: true,
						value: storedValue
					});
				} catch {}
			}
		};
		let resolveFn;
		const promise = new Promise((resolve) => {
			resolveFn = resolve;
		});
		const finish = (ezg, method) => {
			if (settled) return;
			settled = true;
			if (timer !== null) {
				clearTimeout(timer);
				timer = null;
			}
			if (ezg) {
				captured = ezg;
				options.onCaptured?.(ezg, method);
			}
			resolveFn({
				ezg,
				method,
				elapsedMs: Date.now() - startedAt
			});
		};
		if (storedValue && typeof storedValue === "object") {
			finish(storedValue, "existing");
			return {
				promise,
				getCurrent: () => captured,
				cleanup
			};
		}
		originalDescriptor = Object.getOwnPropertyDescriptor(target, "ezg");
		if (!originalDescriptor || originalDescriptor.configurable) try {
			Object.defineProperty(target, "ezg", {
				configurable: true,
				enumerable: true,
				get() {
					if (originalDescriptor?.get) return originalDescriptor.get.call(target);
					return storedValue;
				},
				set(value) {
					storedValue = value;
					if (originalDescriptor?.set) originalDescriptor.set.call(target, value);
					if (value && typeof value === "object" && !captured) finish(value, "defineProperty");
				}
			});
			installedDefineProperty = true;
		} catch {}
		timer = setTimeout(() => {
			if (!settled) {
				const latest = target.ezg;
				if (latest && typeof latest === "object") finish(latest, "existing");
				else finish(null, "timeout");
			}
		}, timeoutMs);
		return {
			promise,
			getCurrent: () => captured,
			cleanup
		};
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
	var STORY_PATH_PREFIXES = [
		"produce_events/",
		"produce_communications/",
		"produce_communications_promises/",
		"produce_communication_promise_results/",
		"game_event_communications/",
		"special_communications/",
		"character_special_communications/",
		"mypage_communications/",
		"produce_communication_cheers/",
		"produce_communication_auditions/",
		"produce_communication_judges/",
		"produce_communication_televisions/",
		"business_unit_communication/",
		"poker_produce_events/",
		"support_skills/"
	];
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
	function isStoryPath(rawPath) {
		const norm = normalizeStoryPath(rawPath);
		return STORY_PATH_PREFIXES.some((prefix) => norm.startsWith(prefix));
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
	var PURE_NUMERIC_OR_PUNCT_RE = /^[0-9０-９\s.,:/%+()\-~〜!！?？]+$/;
	var ASCII_WORD_CHAR_RE = /[A-Za-z0-9]/;
	function collapseInjectedNewlines(text) {
		return text.replace(/[ \t\u3000]*\n+[ \t\u3000]*/g, (_match, offset, whole) => {
			const prev = offset > 0 ? whole[offset - 1] : "";
			const nextIdx = offset + _match.length;
			const next = nextIdx < whole.length ? whole[nextIdx] : "";
			return ASCII_WORD_CHAR_RE.test(prev) && ASCII_WORD_CHAR_RE.test(next) ? " " : "";
		});
	}
	var PixiTextMatcher = class {
		commonMap;
		typeTextMap;
		commonNoWrapMap = new Map();
		typeTextNoWrapMap = new Map();
		staticCache = new Map();
		typingTtlMs;
		now;
		activeTyping = [];
		constructor(options = {}) {
			this.commonMap = options.commonMap ?? new Map();
			this.typeTextMap = options.typeTextMap ?? new Map();
			this.typingTtlMs = options.typingTtlMs ?? 1e4;
			this.now = options.now ?? (() => Date.now());
			this.rebuildNoWrapIndexes();
		}
		setDictionaries(commonMap, typeTextMap) {
			this.commonMap = commonMap;
			this.typeTextMap = typeTextMap;
			this.staticCache.clear();
			this.rebuildNoWrapIndexes();
		}
		rebuildNoWrapIndexes() {
			this.commonNoWrapMap.clear();
			for (const [k, v] of this.commonMap) {
				if (k.includes("\n")) continue;
				const compact = k.replace(/[\s\u3000]+/g, "");
				if (compact && !this.commonNoWrapMap.has(compact)) this.commonNoWrapMap.set(compact, v);
			}
			for (const [k, v] of this.commonMap) {
				if (!k.includes("\n")) continue;
				const compact = k.replace(/[\s\u3000]+/g, "");
				if (compact && !this.commonNoWrapMap.has(compact)) this.commonNoWrapMap.set(compact, v);
			}
			this.typeTextNoWrapMap.clear();
			for (const [k, v] of this.typeTextMap) {
				if (k.includes("\n")) continue;
				const compact = k.replace(/[\s\u3000]+/g, "");
				if (compact && !this.typeTextNoWrapMap.has(compact)) this.typeTextNoWrapMap.set(compact, v);
			}
			for (const [k, v] of this.typeTextMap) {
				if (!k.includes("\n")) continue;
				const compact = k.replace(/[\s\u3000]+/g, "");
				if (compact && !this.typeTextNoWrapMap.has(compact)) this.typeTextNoWrapMap.set(compact, v);
			}
		}
		pruneExpired() {
			if (this.activeTyping.length === 0) return;
			const current = this.now();
			let hasExpired = false;
			for (let i = 0; i < this.activeTyping.length; i++) if (this.activeTyping[i].expiresAt <= current) {
				hasExpired = true;
				break;
			}
			if (hasExpired) this.activeTyping = this.activeTyping.filter((item) => item.expiresAt > current);
		}
		recordTyping(text) {
			this.pruneExpired();
			this.activeTyping.push({
				text,
				expiresAt: this.now() + this.typingTtlMs
			});
		}
		isTypingPrefix(text) {
			if (this.activeTyping.length === 0) return false;
			this.pruneExpired();
			for (const item of this.activeTyping) if (item.text.startsWith(text)) return true;
			return false;
		}
		translateTypeText(text) {
			if (typeof text !== "string" || !text.trim()) return text;
			const key = normalizeLookupText(text);
			const result = this.typeTextMap.get(key) ?? this.typeTextNoWrapMap.get(key.replace(/[\s\u3000]+/g, "")) ?? text;
			this.recordTyping(result);
			return result;
		}
		translateStaticText(text) {
			if (typeof text !== "string" || !text.trim()) return text;
			if (text.startsWith("‌")) return text;
			if (PURE_NUMERIC_OR_PUNCT_RE.test(text)) return text;
			if (this.isTypingPrefix(text)) return text;
			const cached = this.staticCache.get(text);
			if (cached !== void 0) return cached === null ? text : cached;
			const key = normalizeLookupText(text);
			let hit = this.commonMap.get(key) ?? this.typeTextMap.get(key) ?? null;
			if (hit === null) {
				const compact = key.replace(/[\s\u3000]+/g, "");
				const compactHit = this.commonNoWrapMap.get(compact) ?? this.typeTextNoWrapMap.get(compact) ?? null;
				if (compactHit !== null) hit = !key.includes("\n") && compactHit.includes("\n") ? collapseInjectedNewlines(compactHit) : compactHit;
			}
			if (this.staticCache.size >= 4e3) this.staticCache.clear();
			this.staticCache.set(text, hit);
			return hit ?? text;
		}
	};
	var BILINGUAL_STORAGE_KEY = "sczh:bilingualConfig";
	var DEFAULT_BILINGUAL_CONFIG = {
		mode: "off",
		inBoxJpScale: .68,
		inBoxCnScale: .92,
		floatJpFontSize: 15,
		bottomCnFontSize: 23,
		overlayOpacity: .82,
		showCopyButton: true,
		bottomOutsideCanvas: true,
		typewriterCps: 18,
		syncDurationToMain: true
	};
	function getTypewriterIntervalMs(cps) {
		const safeCps = clamp(cps, 5, 60, DEFAULT_BILINGUAL_CONFIG.typewriterCps);
		return Math.max(16, Math.round(1e3 / safeCps));
	}
	function computeScaledTypewriterIntervalMs(options) {
		const mainLen = Array.from(options.mainText.replace(/\s+/g, "")).length;
		const secLen = Array.from(options.secondaryText).length;
		if (secLen <= 1) return 16;
		const msPerMain = typeof options.mainMsPerChar === "number" && Number.isFinite(options.mainMsPerChar) ? Math.min(180, Math.max(12, options.mainMsPerChar)) : getTypewriterIntervalMs(options.fallbackCps ?? DEFAULT_BILINGUAL_CONFIG.typewriterCps);
		const totalMs = Math.max(160, Math.max(1, mainLen) * msPerMain);
		return Math.min(220, Math.max(16, Math.round(totalMs / secLen)));
	}
	function clamp(val, min, max, fallback) {
		if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
		return Math.min(max, Math.max(min, val));
	}
	function isValidMode(v) {
		return v === "off" || v === "in-box" || v === "float-jp" || v === "bottom-cn";
	}
	function sanitizeBilingualConfig(raw) {
		const src = raw ?? {};
		return {
			mode: isValidMode(src.mode) ? src.mode : DEFAULT_BILINGUAL_CONFIG.mode,
			inBoxJpScale: clamp(src.inBoxJpScale ?? DEFAULT_BILINGUAL_CONFIG.inBoxJpScale, .5, .85, .68),
			inBoxCnScale: clamp(src.inBoxCnScale ?? DEFAULT_BILINGUAL_CONFIG.inBoxCnScale, .75, 1.05, .92),
			floatJpFontSize: Math.round(clamp(src.floatJpFontSize ?? DEFAULT_BILINGUAL_CONFIG.floatJpFontSize, 12, 24, 15)),
			bottomCnFontSize: Math.round(clamp(src.bottomCnFontSize ?? DEFAULT_BILINGUAL_CONFIG.bottomCnFontSize, 16, 34, 23)),
			overlayOpacity: clamp(src.overlayOpacity ?? DEFAULT_BILINGUAL_CONFIG.overlayOpacity, .45, .98, .82),
			showCopyButton: typeof src.showCopyButton === "boolean" ? src.showCopyButton : DEFAULT_BILINGUAL_CONFIG.showCopyButton,
			bottomOutsideCanvas: typeof src.bottomOutsideCanvas === "boolean" ? src.bottomOutsideCanvas : DEFAULT_BILINGUAL_CONFIG.bottomOutsideCanvas,
			typewriterCps: Math.round(clamp(src.typewriterCps ?? DEFAULT_BILINGUAL_CONFIG.typewriterCps, 5, 60, 18)),
			syncDurationToMain: typeof src.syncDurationToMain === "boolean" ? src.syncDurationToMain : DEFAULT_BILINGUAL_CONFIG.syncDurationToMain
		};
	}
	function loadBilingualConfig() {
		try {
			if (typeof localStorage === "undefined") return { ...DEFAULT_BILINGUAL_CONFIG };
			const raw = localStorage.getItem(BILINGUAL_STORAGE_KEY);
			if (!raw) return { ...DEFAULT_BILINGUAL_CONFIG };
			return sanitizeBilingualConfig(JSON.parse(raw));
		} catch {
			return { ...DEFAULT_BILINGUAL_CONFIG };
		}
	}
	function saveBilingualConfig(config) {
		try {
			if (typeof localStorage === "undefined") return;
			localStorage.setItem(BILINGUAL_STORAGE_KEY, JSON.stringify(sanitizeBilingualConfig(config)));
		} catch {}
	}
	function stripLeadingMarker(text) {
		return text.startsWith("‌") ? text.slice(1) : text;
	}
	function compactKey(text) {
		return text.replace(/[\s\u3000]+/g, "");
	}
	var BilingualStore = class {
		config;
		listeners = new Set();
		byZh = new Map();
		byJp = new Map();
		byCompactZh = new Map();
		byCompactJp = new Map();
		currentStoryPairs = [];
		lastStoryCursor = -1;
		maxEntries;
		constructor(options = {}) {
			this.config = options.initialConfig ? sanitizeBilingualConfig(options.initialConfig) : loadBilingualConfig();
			this.maxEntries = options.maxEntries ?? 2400;
		}
		beginStory() {
			this.currentStoryPairs = [];
			this.lastStoryCursor = -1;
		}
		getConfig() {
			return { ...this.config };
		}
		getMode() {
			return this.config.mode;
		}
		updateConfig(patch) {
			this.config = sanitizeBilingualConfig({
				...this.config,
				...patch
			});
			saveBilingualConfig(this.config);
			for (const listener of this.listeners) try {
				listener(this.getConfig());
			} catch {}
			return this.getConfig();
		}
		subscribe(listener) {
			this.listeners.add(listener);
			return () => {
				this.listeners.delete(listener);
			};
		}
		registerPair(rawJp, rawZh, speaker) {
			const jp = normalizeLookupText(stripLeadingMarker(rawJp));
			const zh = normalizeLookupText(stripLeadingMarker(rawZh));
			if (!jp || !zh || jp === zh) return;
			const pair = {
				jp,
				zh,
				speaker: speaker?.trim() || void 0
			};
			this.byZh.set(zh, pair);
			this.byJp.set(jp, pair);
			const cZh = compactKey(zh);
			const cJp = compactKey(jp);
			if (cZh) this.byCompactZh.set(cZh, pair);
			if (cJp) this.byCompactJp.set(cJp, pair);
			if (cZh && cJp) {
				this.currentStoryPairs.push({
					pair,
					compactZh: cZh,
					compactJp: cJp
				});
				if (this.currentStoryPairs.length > 400) this.currentStoryPairs.shift();
			}
			this.pruneIfNeeded();
		}
		lookup(rawText) {
			if (typeof rawText !== "string" || !rawText.trim()) return null;
			const norm = normalizeLookupText(stripLeadingMarker(rawText));
			if (!norm) return null;
			const direct = this.byZh.get(norm) ?? this.byJp.get(norm);
			if (direct) return direct;
			const compact = compactKey(norm);
			if (!compact) return null;
			return this.byCompactZh.get(compact) ?? this.byCompactJp.get(compact) ?? null;
		}
		lookupWithPrefix(rawText) {
			if (typeof rawText !== "string" || !rawText.trim()) return null;
			if (this.byZh.size === 0 && this.currentStoryPairs.length === 0) return null;
			const norm = normalizeLookupText(stripLeadingMarker(rawText));
			if (!norm) return null;
			const compact = compactKey(norm);
			const exact = this.byZh.get(norm) ?? this.byJp.get(norm) ?? (compact ? this.byCompactZh.get(compact) ?? this.byCompactJp.get(compact) : void 0) ?? null;
			if (exact) {
				const idx = this.currentStoryPairs.findIndex((e) => e.pair === exact);
				if (idx >= 0) this.lastStoryCursor = idx;
				return {
					pair: exact,
					isExact: true,
					ratio: 1
				};
			}
			if (compact.length < 1 || this.currentStoryPairs.length === 0) return null;
			const nextIdx = this.lastStoryCursor + 1;
			if (nextIdx >= 0 && nextIdx < this.currentStoryPairs.length) {
				const nextEntry = this.currentStoryPairs[nextIdx];
				if (nextEntry.compactZh.startsWith(compact)) {
					const ratio = Math.min(1, compact.length / Math.max(1, nextEntry.compactZh.length));
					return {
						pair: nextEntry.pair,
						isExact: false,
						ratio
					};
				}
				if (nextEntry.compactJp.startsWith(compact)) {
					const ratio = Math.min(1, compact.length / Math.max(1, nextEntry.compactJp.length));
					return {
						pair: nextEntry.pair,
						isExact: false,
						ratio
					};
				}
			}
			if (compact.length < 2) return null;
			let zhMatch = null;
			let zhMatches = 0;
			for (const entry of this.currentStoryPairs) if (entry.compactZh.startsWith(compact)) {
				zhMatch = entry;
				zhMatches += 1;
				if (zhMatches > 1 && compact.length < 5) break;
			}
			if (zhMatch && (zhMatches === 1 || compact.length >= 5)) {
				const ratio = Math.min(1, compact.length / Math.max(1, zhMatch.compactZh.length));
				return {
					pair: zhMatch.pair,
					isExact: false,
					ratio
				};
			}
			let jpMatch = null;
			let jpMatches = 0;
			for (const entry of this.currentStoryPairs) if (entry.compactJp.startsWith(compact)) {
				jpMatch = entry;
				jpMatches += 1;
				if (jpMatches > 1 && compact.length < 5) break;
			}
			if (jpMatch && (jpMatches === 1 || compact.length >= 5)) {
				const ratio = Math.min(1, compact.length / Math.max(1, jpMatch.compactJp.length));
				return {
					pair: jpMatch.pair,
					isExact: false,
					ratio
				};
			}
			return null;
		}
		size() {
			return this.byZh.size;
		}
		clearPairs() {
			this.byZh.clear();
			this.byJp.clear();
			this.byCompactZh.clear();
			this.byCompactJp.clear();
			this.currentStoryPairs = [];
			this.lastStoryCursor = -1;
		}
		pruneIfNeeded() {
			if (this.byZh.size <= this.maxEntries) return;
			const dropCount = Math.floor(this.maxEntries * .25);
			let dropped = 0;
			for (const [k, pair] of this.byZh) {
				this.byZh.delete(k);
				this.byJp.delete(pair.jp);
				this.byCompactZh.delete(compactKey(pair.zh));
				this.byCompactJp.delete(compactKey(pair.jp));
				dropped += 1;
				if (dropped >= dropCount) break;
			}
		}
	};
	function estimateTextWidth(text, fontSize) {
		let width = 0;
		for (const ch of text) {
			const code = ch.charCodeAt(0);
			if (code <= 127) width += fontSize * .56;
			else if (code >= 65377 && code <= 65439) width += fontSize * .58;
			else width += fontSize * 1.02;
		}
		return width;
	}
	function splitNonEmptyLines(text) {
		const normalized = text.replace(/\r\n?/g, "\n");
		const nonEmpty = normalized.split("\n").map((l) => l.trimEnd()).filter((l) => l.trim().length > 0);
		return nonEmpty.length > 0 ? nonEmpty : [normalized.trim()];
	}
	function softWrapLines(lines, fontSize, maxWidth, measure) {
		const out = [];
		for (const line of lines) {
			if (measure(line, fontSize) <= maxWidth) {
				out.push(line);
				continue;
			}
			let current = "";
			for (const ch of line) {
				const next = current + ch;
				if (current && measure(next, fontSize) > maxWidth) {
					out.push(current);
					current = ch;
				} else current = next;
			}
			if (current) out.push(current);
		}
		return out;
	}
	function computeInBoxLayout(input) {
		const baseFont = Math.max(12, input.baseFontSize);
		const baseLine = Math.max(baseFont * 1.15, input.baseLineHeight);
		const maxWidth = Math.max(160, input.maxWidth);
		const maxHeight = Math.max(baseLine * 2.4, input.maxHeight);
		const measure = input.measureLine ?? estimateTextWidth;
		const jpScale = clamp(input.jpScale ?? DEFAULT_BILINGUAL_CONFIG.inBoxJpScale, .5, .85, .68);
		const cnScale = clamp(input.cnScale ?? DEFAULT_BILINGUAL_CONFIG.inBoxCnScale, .75, 1.05, .92);
		let jpLines = splitNonEmptyLines(input.jp);
		let cnLines = splitNonEmptyLines(input.cn);
		const minJpFont = Math.max(11, Math.floor(baseFont * .48));
		const minCnFont = Math.max(14, Math.floor(baseFont * .68));
		let jpFontSize = Math.max(minJpFont, Math.round(baseFont * jpScale));
		let cnFontSize = Math.max(minCnFont, Math.round(baseFont * cnScale));
		while (jpFontSize > minJpFont && jpLines.some((l) => measure(l, jpFontSize) > maxWidth)) jpFontSize -= 1;
		if (jpLines.some((l) => measure(l, jpFontSize) > maxWidth)) jpLines = softWrapLines(jpLines, jpFontSize, maxWidth, measure);
		while (cnFontSize > minCnFont && cnLines.some((l) => measure(l, cnFontSize) > maxWidth)) cnFontSize -= 1;
		if (cnLines.some((l) => measure(l, cnFontSize) > maxWidth)) cnLines = softWrapLines(cnLines, cnFontSize, maxWidth, measure);
		let jpLineHeight = Math.round(jpFontSize * 1.24);
		let cnLineHeight = Math.round(cnFontSize * 1.22);
		let gap = Math.max(4, Math.round(baseFont * .24));
		const calcTotal = () => jpLines.length * jpLineHeight + gap + cnLines.length * cnLineHeight;
		if (calcTotal() > maxHeight) {
			jpLineHeight = Math.round(jpFontSize * 1.14);
			cnLineHeight = Math.round(cnFontSize * 1.14);
			gap = Math.max(3, Math.round(baseFont * .14));
		}
		if (calcTotal() > maxHeight) {
			const ratio = maxHeight / calcTotal();
			jpFontSize = Math.max(10, Math.floor(jpFontSize * ratio));
			cnFontSize = Math.max(12, Math.floor(cnFontSize * ratio));
			jpLineHeight = Math.max(11, Math.floor(jpLineHeight * ratio));
			cnLineHeight = Math.max(13, Math.floor(cnLineHeight * ratio));
			gap = Math.max(2, Math.floor(gap * ratio));
		}
		const totalHeight = calcTotal();
		const jpOffsetY = jpLines.length + cnLines.length >= 4 ? -Math.round(baseLine * .22) : jpLines.length + cnLines.length === 3 ? -Math.round(baseLine * .12) : 0;
		const cnOffsetY = jpOffsetY + jpLines.length * jpLineHeight + gap;
		return {
			jpText: jpLines.join("\n"),
			cnText: cnLines.join("\n"),
			jpFontSize,
			jpLineHeight,
			jpOffsetY,
			cnFontSize,
			cnLineHeight,
			cnOffsetY,
			totalHeight
		};
	}
	function translateSingleSpeakerToken(token, nameMap) {
		const trimmed = trimSpaces(token);
		if (!trimmed) return token;
		if (nameMap.has(trimmed)) return nameMap.get(trimmed);
		const numMatch = trimmed.match(/^(.*?)([0-9０-９])$/);
		if (numMatch) {
			const [, base, suffix] = numMatch;
			if (nameMap.has(base)) return nameMap.get(base) + suffix;
		}
		return token;
	}
	function translateSpeaker(speaker, nameMap) {
		if (!speaker || !nameMap || nameMap.size === 0) return speaker ?? "";
		const trimmed = trimSpaces(speaker);
		if (!trimmed) return speaker;
		if (nameMap.has(trimmed)) return nameMap.get(trimmed);
		let current = trimmed;
		for (const sep of ["＆", "&"]) if (current.includes(sep)) current = current.split(sep).map((part) => translateSingleSpeakerToken(part, nameMap)).join(sep);
		if (current === trimmed) current = translateSingleSpeakerToken(trimmed, nameMap);
		return current;
	}
	function applyStoryTranslation(items, options) {
		const { story, commMap, nameMap, tagMarker = "", onLineMatched } = options;
		const nextId = createUniqueStoryIdGenerator();
		const textCounts = new Map();
		const canonCounts = new Map();
		const stats = {
			totalLines: 0,
			matchedLines: 0,
			matchedById: 0,
			matchedByText: 0,
			matchedByComm: 0,
			matchedSelects: 0,
			totalSelects: 0,
			matchedSpeakers: 0,
			coveragePct: 0
		};
		for (const item of items) {
			if (!item || typeof item !== "object") continue;
			if (typeof item.speaker === "string" && item.speaker.trim() && nameMap) {
				const nextSpeaker = translateSpeaker(item.speaker, nameMap);
				if (nextSpeaker !== item.speaker) {
					item.speaker = nextSpeaker;
					stats.matchedSpeakers += 1;
				}
			}
			if (typeof item.text === "string" && item.text.trim()) {
				stats.totalLines += 1;
				const originalJp = item.text;
				const uid = nextId(item.id !== void 0 ? String(item.id) : void 0);
				const norm = normalizeLookupText(originalJp);
				const occ = textCounts.get(norm) ?? 0;
				textCounts.set(norm, occ + 1);
				const canon = normalizeStoryPunctKey(norm);
				const canonOcc = canonCounts.get(canon) ?? 0;
				canonCounts.set(canon, canonOcc + 1);
				let translated;
				if (story && uid && story.byId.has(uid)) {
					translated = story.byId.get(uid);
					stats.matchedById += 1;
				} else if (story && story.byText.has(`${norm}#${occ}`)) {
					translated = story.byText.get(`${norm}#${occ}`);
					stats.matchedByText += 1;
				} else if (story && story.byText.has(norm)) {
					translated = story.byText.get(norm);
					stats.matchedByText += 1;
				} else if (story?.byCanonText?.has(`${canon}#${canonOcc}`)) {
					translated = story.byCanonText.get(`${canon}#${canonOcc}`);
					stats.matchedByText += 1;
				} else if (story?.byCanonText?.has(canon)) {
					translated = story.byCanonText.get(canon);
					stats.matchedByText += 1;
				} else if (commMap && commMap.has(norm)) {
					translated = commMap.get(norm);
					stats.matchedByComm += 1;
				}
				if (translated) {
					onLineMatched?.(originalJp, translated, typeof item.speaker === "string" ? item.speaker : void 0);
					item.text = tagMarker ? `${tagMarker}${translated}` : translated;
					stats.matchedLines += 1;
				}
			}
			if (typeof item.select === "string" && item.select.trim()) {
				stats.totalSelects += 1;
				const normSel = normalizeLookupText(item.select);
				const transSel = story?.bySelect.get(normSel) ?? commMap?.get(normSel);
				if (transSel) {
					item.select = transSel;
					stats.matchedSelects += 1;
				}
			}
		}
		const totalTrackable = stats.totalLines + stats.totalSelects;
		const totalMatched = stats.matchedLines + stats.matchedSelects;
		stats.coveragePct = totalTrackable > 0 ? Math.round(totalMatched / totalTrackable * 1e3) / 10 : 100;
		return stats;
	}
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
	function exportStoryToCsv(entries, infoPath, translator = "") {
		const rows = [];
		for (const item of entries) {
			const text = trimSpaces(encodeCsvNewlines(item.text));
			if (text) rows.push({
				id: item.id !== void 0 && item.id !== null && String(item.id).trim() !== "" ? String(item.id).trim() : "0000000000000",
				name: trimSpaces(item.speaker),
				text,
				trans: ""
			});
			else if (item.select) {
				const select = trimSpaces(encodeCsvNewlines(item.select));
				if (select) rows.push({
					id: "select",
					name: "",
					text: select,
					trans: ""
				});
			}
		}
		rows.push({
			id: "info",
			name: normalizeStoryPath(infoPath),
			text: "",
			trans: ""
		});
		rows.push({
			id: "译者",
			name: translator,
			text: "",
			trans: ""
		});
		return import_papaparse_min.default.unparse(rows, {
			columns: [
				"id",
				"name",
				"text",
				"trans"
			],
			newline: "\n"
		}) + "\n";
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
	var APP_VERSION = "0.3.46";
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
	var CUSTOM_SOURCE_STORAGE_KEY = "sczh:customSource";
	var SOURCE_FAILURE_COOLDOWN_MS = 3e5;
	function readCustomSource() {
		try {
			return localStorage.getItem(CUSTOM_SOURCE_STORAGE_KEY);
		} catch {
			return null;
		}
	}
	function writeCustomSource(url) {
		try {
			if (!url || !url.trim()) localStorage.removeItem(CUSTOM_SOURCE_STORAGE_KEY);
			else localStorage.setItem(CUSTOM_SOURCE_STORAGE_KEY, url.trim());
		} catch {}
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
	var PREVIEW_STORAGE_KEY = "sczh:preview-csv";
	var StoryEditorStore = class {
		lastStory = null;
		untranslated = new Map();
		untranslatedVoices = new Set();
		previewMap = new Map();
		loadedPreview = false;
		recordUntranslatedVoice(text) {
			const clean = text.trim();
			if (!clean || this.untranslatedVoices.size >= 500) return;
			this.untranslatedVoices.add(clean);
		}
		getUntranslatedVoiceCount() {
			return this.untranslatedVoices.size;
		}
		exportUntranslatedVoicesCsv() {
			if (this.untranslatedVoices.size === 0) return null;
			const rows = Array.from(this.untranslatedVoices).map((t) => ({
				text: encodeCsvNewlines(t),
				trans: ""
			}));
			return import_papaparse_min.default.unparse(rows, {
				columns: ["text", "trans"],
				newline: "\n"
			}) + "\n";
		}
		recordLoadedStory(logicalPath, rawItems, hasTranslation) {
			const norm = normalizeStoryPath(logicalPath);
			const cloned = rawItems.map((item) => ({ ...item }));
			this.lastStory = {
				path: norm,
				items: cloned,
				capturedAt: new Date().toISOString()
			};
			if (!hasTranslation) this.untranslated.set(norm, cloned);
		}
		getLastStory() {
			return this.lastStory;
		}
		getUntranslatedPaths() {
			return Array.from(this.untranslated.keys());
		}
		exportLastStoryCsv(translator = "") {
			if (!this.lastStory) return null;
			return {
				filename: `${this.lastStory.path.replace(/\.json$/i, "").replace(/\//g, "_")}.csv`,
				content: exportStoryToCsv(this.lastStory.items, this.lastStory.path, translator)
			};
		}
		setPreviewCsv(csvText) {
			const parsed = parseStoryCsv(csvText);
			if (!parsed.infoPath) return null;
			this.ensurePreviewLoaded();
			this.previewMap.set(parsed.infoPath, parsed);
			this.persistPreview(parsed.infoPath, csvText);
			return parsed;
		}
		getPreview(logicalPath) {
			this.ensurePreviewLoaded();
			return this.previewMap.get(normalizeStoryPath(logicalPath)) ?? null;
		}
		clearPreviews() {
			this.previewMap.clear();
			try {
				sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
			} catch {}
		}
		ensurePreviewLoaded() {
			if (this.loadedPreview) return;
			this.loadedPreview = true;
			try {
				const raw = sessionStorage.getItem(PREVIEW_STORAGE_KEY);
				if (!raw) return;
				const obj = JSON.parse(raw);
				for (const [k, csv] of Object.entries(obj)) this.previewMap.set(normalizeStoryPath(k), parseStoryCsv(csv));
			} catch {}
		}
		persistPreview(infoPath, csvText) {
			try {
				const raw = sessionStorage.getItem(PREVIEW_STORAGE_KEY);
				const obj = raw ? JSON.parse(raw) : {};
				obj[infoPath] = csvText;
				sessionStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(obj));
			} catch {}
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
	function compileRoutePattern(pattern) {
		if (!pattern.includes("{") && !pattern.includes("(") && !pattern.includes("\\?")) return pattern;
		const exp = pattern.replace(/\{num\}/g, "\\d+").replace(/\{uuid\}/g, "[a-f\\d]{8}-([a-f\\d]{4}-){3}[a-f\\d]{12}");
		return new RegExp(`^${exp}$`);
	}
	var ApiRouter = class {
		exactRoutes = {
			GET: new Map(),
			POST: new Map(),
			PUT: new Map(),
			PATCH: new Map(),
			DELETE: new Map()
		};
		regexRoutes = {
			GET: [],
			POST: [],
			PUT: [],
			PATCH: [],
			DELETE: []
		};
		register(method, patterns, handler) {
			const list = typeof patterns === "string" ? [patterns] : patterns;
			for (const pat of list) {
				const compiled = compileRoutePattern(pat);
				if (typeof compiled === "string") {
					const bucket = this.exactRoutes[method];
					const existing = bucket.get(compiled);
					if (existing) existing.push(handler);
					else bucket.set(compiled, [handler]);
				} else this.regexRoutes[method].push({
					matcher: compiled,
					handlers: [handler]
				});
			}
		}
		async dispatch(method, reqPath, body) {
			if (!body || typeof body !== "object") return 0;
			const upper = method.toUpperCase();
			const exactBucket = this.exactRoutes[upper];
			const regexEntries = this.regexRoutes[upper];
			if (!exactBucket && (!regexEntries || regexEntries.length === 0)) return 0;
			let executed = 0;
			const exactHandlers = exactBucket?.get(reqPath);
			if (exactHandlers) for (const fn of exactHandlers) {
				await fn(body);
				executed += 1;
			}
			if (regexEntries && regexEntries.length > 0) for (const entry of regexEntries) {
				if (!entry.matcher.test(reqPath)) continue;
				for (const fn of entry.handlers) {
					await fn(body);
					executed += 1;
				}
			}
			return executed;
		}
	};
	function translateRewardContent(content, missionMatcher, itemMatcher) {
		if (!content || typeof content !== "object") return;
		const obj = content;
		if (!missionMatcher.translateField(obj, "name")) itemMatcher.translateField(obj, "name");
		if (!missionMatcher.translateField(obj, "comment")) itemMatcher.translateLinesField(obj, "comment");
	}
	function translateMissionList(list, missionMatcher, itemMatcher) {
		if (!Array.isArray(list)) return;
		for (const entry of list) {
			const rec = entry;
			const mission = rec?.mission ?? rec;
			if (!mission || typeof mission !== "object") continue;
			missionMatcher.translateField(mission, "title");
			missionMatcher.translateField(mission, "comment");
			missionMatcher.translateField(mission, "afterAchievedComment");
			missionMatcher.translateField(mission, "beforeAchievedComment");
			translateRewardContent((mission.missionReward ?? mission.lectureMissionReward)?.content, missionMatcher, itemMatcher);
		}
	}
	var JP_KANA_RE = /[\u3040-\u30ff]/;
	var JP_KANA_GLOBAL_RE = /[\u3040-\u30ff]/g;
	var QUOTED_JP_RE = /「([^」]+)」/g;
	var ABILITY_SCENARIO_TAG_RE = /^([\s\S]+?)([（(])(G\.R\.A\.D\.|W\.I\.N\.G\.|S\.T\.E\.P\.|Landing Point|ファン感謝祭|say\s*"Halo"|トワコレ|パラコレ|マイコレ|Vo|Da|Vi|Me|SP)([）)])([＋+○◎]*)$/;
	var ABILITY_RANK_SUFFIX_RE = /^([\s\S]+?)([＋+○◎]+)$/;
	var SCENARIO_TAG_TRANSLATIONS = {
		ファン感謝祭: "粉丝感谢祭",
		トワコレ: "TowaColle",
		パラコレ: "ParaColle",
		マイコレ: "MyColle"
	};
	function countKana(text) {
		return (text.match(JP_KANA_GLOBAL_RE) ?? []).length;
	}
	function translateBestText(raw, primary, secondary) {
		const p = primary.translate(raw);
		if (!secondary) return p;
		if (p === raw) return secondary.translate(raw);
		if (!JP_KANA_RE.test(p)) return p;
		let best = p;
		let bestKana = countKana(p);
		const s = secondary.translate(raw);
		if (s !== raw) {
			const sKana = countKana(s);
			if (sKana < bestKana || !JP_KANA_RE.test(s) && sKana === 0) {
				best = s;
				bestKana = sKana;
			}
		}
		if (bestKana > 0) {
			const chainedP = secondary.translate(p);
			if (chainedP !== p) {
				const cKana = countKana(chainedP);
				if (cKana < bestKana) {
					best = chainedP;
					bestKana = cKana;
				}
			}
		}
		if (bestKana > 0 && s !== raw) {
			const chainedS = primary.translate(s);
			if (chainedS !== s) {
				if (countKana(chainedS) < bestKana) best = chainedS;
			}
		}
		return best;
	}
	function translateBestField(obj, key, primary, secondary) {
		if (!obj || typeof obj[key] !== "string") return false;
		const before = obj[key];
		const after = translateBestText(before, primary, secondary);
		if (after !== before) {
			obj[key] = after;
			return true;
		}
		return false;
	}
	function translateAbilityNameText(raw, gradMatcher, skillMatcher) {
		if (!raw || !raw.trim()) return raw;
		const direct = translateBestText(raw, gradMatcher, skillMatcher);
		if (direct !== raw && !JP_KANA_RE.test(direct)) return direct;
		let best = direct;
		let bestKana = countKana(direct);
		const tagMatch = ABILITY_SCENARIO_TAG_RE.exec(raw);
		if (tagMatch) {
			const [, base, openParen, tagBody, closeParen, rankSuffix] = tagMatch;
			const candidate = `${translateAbilityNameText(base, gradMatcher, skillMatcher)}${openParen}${SCENARIO_TAG_TRANSLATIONS[tagBody] ?? tagBody}${closeParen}${rankSuffix}`;
			if (candidate !== raw) {
				const cKana = countKana(candidate);
				if (cKana < bestKana || best === raw && candidate !== raw) {
					best = candidate;
					bestKana = cKana;
				}
			}
		}
		if (bestKana > 0 || best === raw) {
			const rankMatch = ABILITY_RANK_SUFFIX_RE.exec(raw);
			if (rankMatch) {
				const [, base, rankSuffix] = rankMatch;
				const translatedBase = translateBestText(base, gradMatcher, skillMatcher);
				if (translatedBase !== base) {
					const candidate = `${translatedBase}${rankSuffix}`;
					if (countKana(candidate) < bestKana || best === raw && candidate !== raw) best = candidate;
				}
			}
		}
		return best;
	}
	function translateAbilityNameField(obj, key, gradMatcher, skillMatcher) {
		if (!obj || typeof obj[key] !== "string") return false;
		const before = obj[key];
		const after = translateAbilityNameText(before, gradMatcher, skillMatcher);
		if (after !== before) {
			obj[key] = after;
			return true;
		}
		return false;
	}
	function translateAbilityDescriptionText(raw, gradMatcher, skillMatcher) {
		if (!raw || !raw.trim()) return raw;
		const direct = translateBestText(raw, gradMatcher, skillMatcher);
		if (!JP_KANA_RE.test(direct)) return direct;
		if (!raw.includes("「") || !raw.includes("」")) return direct;
		let out = "";
		let cursor = 0;
		QUOTED_JP_RE.lastIndex = 0;
		let match;
		while ((match = QUOTED_JP_RE.exec(raw)) !== null) {
			if (match.index > cursor) out += translateBestText(raw.slice(cursor, match.index), gradMatcher, skillMatcher);
			out += `「${translateAbilityNameText(match[1], gradMatcher, skillMatcher)}」`;
			cursor = match.index + match[0].length;
		}
		if (cursor < raw.length) out += translateBestText(raw.slice(cursor), gradMatcher, skillMatcher);
		return countKana(out) <= countKana(direct) ? out : direct;
	}
	function translateAbilityDescriptionField(obj, key, gradMatcher, skillMatcher) {
		if (!obj || typeof obj[key] !== "string") return false;
		const before = obj[key];
		const after = translateAbilityDescriptionText(before, gradMatcher, skillMatcher);
		if (after !== before) {
			obj[key] = after;
			return true;
		}
		return false;
	}
	function translateAcquireOutsideChunk(chunk, gradMatcher, skillMatcher) {
		if (!chunk) return chunk;
		const normalized = chunk.startsWith("を習得") ? `习得${chunk.slice(3)}` : chunk;
		if (!JP_KANA_RE.test(normalized)) return normalized;
		return normalized.split("、").map((seg) => seg ? translateBestText(seg, gradMatcher, skillMatcher) : seg).join("、");
	}
	function translateAcquireCommentText(raw, gradMatcher, skillMatcher) {
		if (!raw || !raw.trim()) return raw;
		return raw.split("。").map((part) => {
			if (!part) return part;
			if (!part.includes("「") || !part.includes("」")) return translateBestText(part, gradMatcher, skillMatcher);
			let out = "";
			let cursor = 0;
			QUOTED_JP_RE.lastIndex = 0;
			let match;
			while ((match = QUOTED_JP_RE.exec(part)) !== null) {
				if (match.index > cursor) out += translateAcquireOutsideChunk(part.slice(cursor, match.index), gradMatcher, skillMatcher);
				out += `「${translateAbilityNameText(match[1], gradMatcher, skillMatcher)}」`;
				cursor = match.index + match[0].length;
			}
			if (cursor < part.length) out += translateAcquireOutsideChunk(part.slice(cursor), gradMatcher, skillMatcher);
			return out;
		}).join("。");
	}
	function translateSkillObject(obj, skillMatcher, gradMatcher) {
		if (!obj || typeof obj !== "object") return;
		if (Array.isArray(obj)) {
			for (const item of obj) translateSkillObject(item, skillMatcher, gradMatcher);
			return;
		}
		const rec = obj;
		translateBestField(rec, "name", skillMatcher, gradMatcher);
		translateBestField(rec, "comment", skillMatcher, gradMatcher);
		skillMatcher.translateField(rec, "releaseConditions");
		if (Array.isArray(rec.skillEffects)) {
			for (const eff of rec.skillEffects) if (eff && typeof eff === "object") {
				const effRec = eff;
				translateBestField(effRec, "effectName", skillMatcher, gradMatcher);
				translateBestField(effRec, "effectDescription", skillMatcher, gradMatcher);
			}
		}
		if (Array.isArray(rec.skillDescriptions)) for (let i = 0; i < rec.skillDescriptions.length; i++) {
			const desc = rec.skillDescriptions[i];
			if (typeof desc === "string") rec.skillDescriptions[i] = translateBestText(desc, skillMatcher, gradMatcher);
			else if (desc && typeof desc === "object") {
				translateBestField(desc, "comment", skillMatcher, gradMatcher);
				translateBestField(desc, "description", skillMatcher, gradMatcher);
			}
		}
		if (rec.linkSkill) translateSkillObject(rec.linkSkill, skillMatcher, gradMatcher);
		if (rec.plusSkill) translateSkillObject(rec.plusSkill, skillMatcher, gradMatcher);
		if (Array.isArray(rec.refrainSkills)) for (const r of rec.refrainSkills) translateSkillObject(r, skillMatcher, gradMatcher);
		if (rec.growthSkill && typeof rec.growthSkill === "object") {
			const gs = rec.growthSkill;
			translateBestField(gs, "name", skillMatcher, gradMatcher);
			if (Array.isArray(gs.levels)) for (const lvl of gs.levels) translateSkillObject(lvl, skillMatcher, gradMatcher);
		}
	}
	function translateAbilityObject(obj, gradMatcher, skillMatcher) {
		if (!obj || typeof obj !== "object") return;
		if (Array.isArray(obj)) {
			for (const item of obj) translateAbilityObject(item, gradMatcher, skillMatcher);
			return;
		}
		const rec = obj;
		if (rec.ability && typeof rec.ability === "object") translateAbilityObject(rec.ability, gradMatcher, skillMatcher);
		translateAbilityNameField(rec, "name", gradMatcher, skillMatcher);
		translateAbilityDescriptionField(rec, "comment", gradMatcher, skillMatcher);
		for (const field of ["acquireComment", "releaseComment"]) if (typeof rec[field] === "string" && rec[field]) {
			const next = translateAcquireCommentText(rec[field], gradMatcher, skillMatcher);
			if (next !== rec[field]) rec[field] = next;
		}
		if (Array.isArray(rec.produceAbilityAcquireConditionComments)) {
			for (const cond of rec.produceAbilityAcquireConditionComments) if (cond && typeof cond === "object") translateAbilityNameField(cond, "name", gradMatcher, skillMatcher);
		}
		if (Array.isArray(rec.skillEffects)) {
			for (const eff of rec.skillEffects) if (eff && typeof eff === "object") {
				const effRec = eff;
				translateBestField(effRec, "effectName", gradMatcher, skillMatcher);
				translateBestField(effRec, "effectDescription", gradMatcher, skillMatcher);
			}
		}
	}
	function translateProduceGrowthObject(pg, skillMatcher, gradMatcher) {
		if (!pg || typeof pg !== "object") return;
		const rec = pg;
		translateAbilityNameField(rec, "name", gradMatcher, skillMatcher);
		translateSkillObject(rec.activeSkill, skillMatcher, gradMatcher);
		translateSkillObject(rec.passiveSkill, skillMatcher, gradMatcher);
		translateAbilityObject(rec.ability, gradMatcher, skillMatcher);
	}
	function translateGrowthList(list, skillMatcher, gradMatcher) {
		if (!Array.isArray(list)) return;
		for (const g of list) translateProduceGrowthObject(g?.produceGrowth, skillMatcher, gradMatcher);
	}
	function translateIndividualityObject(ind, gradMatcher, skillMatcher) {
		if (!ind || typeof ind !== "object") return;
		const rec = ind;
		translateAbilityNameField(rec, "name", gradMatcher, skillMatcher);
		translateAbilityDescriptionField(rec, "description", gradMatcher, skillMatcher);
		translateSkillObject(rec.activeSkill, skillMatcher, gradMatcher);
		translateSkillObject(rec.passiveSkill, skillMatcher, gradMatcher);
		translateAbilityObject(rec.ability, gradMatcher, skillMatcher);
		if (rec.growth && typeof rec.growth === "object") translateProduceGrowthObject(rec.growth, skillMatcher, gradMatcher);
	}
	function translateKnowHowBookIndividualityEntry(entry, gradMatcher, skillMatcher) {
		if (!entry || typeof entry !== "object") return;
		translateIndividualityObject(entry.individuality, gradMatcher, skillMatcher);
	}
	function translateKnowHowBookObject(book, gradMatcher, skillMatcher) {
		if (!book || typeof book !== "object") return;
		const entries = book.userKnowHowBookIndividualities;
		if (!Array.isArray(entries)) return;
		for (const entry of entries) translateKnowHowBookIndividualityEntry(entry, gradMatcher, skillMatcher);
	}
	function translateKnowHowBooks(books, gradMatcher, skillMatcher) {
		if (!Array.isArray(books)) return;
		for (const book of books) translateKnowHowBookObject(book, gradMatcher, skillMatcher);
	}
	function translateSkillPanels(panels, skillMatcher, gradMatcher) {
		if (!Array.isArray(panels)) return;
		for (const panel of panels) {
			if (!panel || typeof panel !== "object") continue;
			const rec = panel;
			skillMatcher.translateField(rec, "releaseConditions");
			translateSkillObject(rec.passiveSkills, skillMatcher, gradMatcher);
			translateSkillObject(rec.quickSkills, skillMatcher, gradMatcher);
			translateSkillObject(rec.skill, skillMatcher, gradMatcher);
			translateSkillObject(rec.concertActiveSkill, skillMatcher, gradMatcher);
			if (Array.isArray(rec.activeSkills)) rec.activeSkills.forEach((s) => translateSkillObject(s, skillMatcher, gradMatcher));
			if (rec.ability) {
				if (gradMatcher) translateAbilityObject(rec.ability, gradMatcher, skillMatcher);
				else translateSkillObject(rec.ability, skillMatcher);
			}
		}
	}
	function registerDefaultApiRoutes(router, repo, editor, translator) {
		const handleMissions = async (data) => {
			const [missionMatcher, itemMatcher] = await Promise.all([repo.getTemplateMatcher("data/etc/mission.csv"), repo.getTemplateMatcher("data/etc/item.csv")]);
			translateMissionList(data.dailyUserMissions, missionMatcher, itemMatcher);
			translateMissionList(data.weeklyUserMissions, missionMatcher, itemMatcher);
			translateMissionList(data.normalUserMissions, missionMatcher, itemMatcher);
			translateMissionList(data.specialUserMissions, missionMatcher, itemMatcher);
			translateMissionList(data.reportUserMissions, missionMatcher, itemMatcher);
			translateMissionList(data.lectureMissions, missionMatcher, itemMatcher);
			translateMissionList(data.fesMatchRankingUserMissions, missionMatcher, itemMatcher);
			translateMissionList(data.pointUserMissions, missionMatcher, itemMatcher);
			translateMissionList(data.lapUserMissions, missionMatcher, itemMatcher);
			translateMissionList(data.best_scoreUserMissions, missionMatcher, itemMatcher);
			if (Array.isArray(data.eventUserMissions)) for (const grp of data.eventUserMissions) translateMissionList(grp?.userMissions, missionMatcher, itemMatcher);
			const beginner = data.beginnerMission;
			if (beginner) {
				if (beginner.clearedLectureMission) translateMissionList([beginner.clearedLectureMission], missionMatcher, itemMatcher);
				if (beginner.progressLectureMission) translateMissionList([beginner.progressLectureMission], missionMatcher, itemMatcher);
			}
			const recMission = data.userRecommendedMission?.mission;
			if (recMission) translateMissionList([recMission], missionMatcher, itemMatcher);
			const desk = data.producerDesk;
			if (Array.isArray(desk?.messages)) {
				for (let i = 0; i < desk.messages.length; i++) if (typeof desk.messages[i] === "string") desk.messages[i] = missionMatcher.translate(desk.messages[i]);
			}
			if (Array.isArray(data.progresses)) {
				for (const p of data.progresses) if (p && typeof p === "object") {
					missionMatcher.translateField(p, "title");
					missionMatcher.translateField(p, "comment");
				}
			}
		};
		router.register("GET", [
			"userMissions",
			"userBeginnerMissions/top",
			"idolRoads/top"
		], handleMissions);
		router.register("POST", [
			"myPage",
			"userLectureMissions/{num}/actions/receive",
			"producerDesk/top"
		], handleMissions);
		const ITEM_SUBKEYS = [
			"produceItem",
			"recoveryItem",
			"exchangeItem",
			"lotteryTicket",
			"evolutionItem",
			"gashaTicket",
			"scoutTicket",
			"enhancementItem"
		];
		const handleItems = async (data) => {
			const itemMatcher = await repo.getTemplateMatcher("data/etc/item.csv");
			const list = Array.isArray(data) ? data : Array.isArray(data.userProduceItems) ? data.userProduceItems : null;
			if (list) for (const row of list) {
				if (!row || typeof row !== "object") continue;
				const rec = row;
				for (const sub of ITEM_SUBKEYS) if (rec[sub] && typeof rec[sub] === "object") {
					itemMatcher.translateField(rec[sub], "name");
					itemMatcher.translateLinesField(rec[sub], "comment");
					break;
				}
				if (rec.content && typeof rec.content === "object") itemMatcher.translateField(rec.content, "name");
				itemMatcher.translateField(rec, "note");
			}
			const translateShops = (shops) => {
				if (!Array.isArray(shops)) return;
				for (const s of shops) {
					const shop = s?.userShop ?? s;
					if (!Array.isArray(shop?.shopMerchandises)) continue;
					for (const m of shop.shopMerchandises) {
						if (!m || typeof m !== "object") continue;
						const merch = m;
						itemMatcher.translateField(merch, "title");
						itemMatcher.translateField(merch, "shopTitle");
						itemMatcher.translateLinesField(merch, "comment");
					}
				}
			};
			translateShops(data.userShops);
			translateShops(data.userEventShops);
		};
		router.register("GET", [
			"userShops",
			"userIdolPieceShops",
			"userRecoveryItems",
			"userProduceItems",
			"userExchangeItems",
			"userLotteryTickets",
			"userEvolutionItems",
			"userGashaTickets",
			"userScoutTickets",
			"userEnhancementItems",
			"userPresents\\?limit={num}",
			"userPresentHistories\\?limit={num}"
		], handleItems);
		router.register("POST", ["produces/{num}/actions/ready"], handleItems);
		const translateIdolSkills = (idol, skillMatcher, gradMatcher) => {
			if (!idol || typeof idol !== "object") return;
			const rec = idol;
			translateSkillPanels(rec.skillPanels, skillMatcher, gradMatcher);
			translateSkillObject(rec.memoryAppeals, skillMatcher, gradMatcher);
			translateSkillObject(rec.activeSkills, skillMatcher, gradMatcher);
			translateSkillObject(rec.passiveSkills, skillMatcher, gradMatcher);
			translateSkillObject(rec.quickSkills, skillMatcher, gradMatcher);
			translateAbilityObject(rec.abilities, gradMatcher, skillMatcher);
		};
		const translateSupportIdolSkills = (spt, skillMatcher, gradMatcher) => {
			if (!spt || typeof spt !== "object") return;
			const rec = spt;
			translateSkillPanels(rec.skillPanels, skillMatcher, gradMatcher);
			const activeWrap = rec.supportIdolActiveSkill;
			if (activeWrap?.activeSkills) translateSkillObject(activeWrap.activeSkills, skillMatcher, gradMatcher);
			translateSkillObject(rec.activeSkills, skillMatcher, gradMatcher);
			translateSkillObject(rec.passiveSkills, skillMatcher, gradMatcher);
			translateSkillObject(rec.quickSkills, skillMatcher, gradMatcher);
			translateAbilityObject(rec.abilities, gradMatcher, skillMatcher);
		};
		const translateFesIdolSkills = (fesIdol, skillMatcher, gradMatcher) => {
			if (!fesIdol || typeof fesIdol !== "object") return;
			const rec = fesIdol;
			translateSkillObject(rec.activeSkills, skillMatcher, gradMatcher);
			translateSkillObject(rec.memoryAppeal, skillMatcher, gradMatcher);
			translateSkillObject(rec.passiveSkills, skillMatcher, gradMatcher);
			translateSkillObject(rec.quickSkills, skillMatcher, gradMatcher);
			translateSkillObject(rec.fesConcertPassiveSkills, skillMatcher, gradMatcher);
			translateAbilityObject(rec.abilities, gradMatcher, skillMatcher);
			translateAbilityObject(rec.concertAbilities, gradMatcher, skillMatcher);
			translateAbilityObject(rec.userFesIdolAbilities, gradMatcher, skillMatcher);
			translateIdolSkills(rec.idol, skillMatcher, gradMatcher);
			if (Array.isArray(rec.userFesSupportIdols)) for (const s of rec.userFesSupportIdols) translateSupportIdolSkills(s?.supportIdol, skillMatcher, gradMatcher);
		};
		const translateProduceIdolSkills = (prodIdol, skillMatcher, gradMatcher) => {
			if (!prodIdol || typeof prodIdol !== "object") return;
			const rec = prodIdol;
			translateSkillObject(rec.activeSkills, skillMatcher, gradMatcher);
			translateSkillObject(rec.passiveSkills, skillMatcher, gradMatcher);
			translateSkillObject(rec.quickSkills, skillMatcher, gradMatcher);
			translateSkillObject(rec.limitBreaks, skillMatcher, gradMatcher);
			translateSkillObject(rec.memoryAppeal, skillMatcher, gradMatcher);
			translateAbilityObject(rec.abilities, gradMatcher, skillMatcher);
			translateAbilityObject(rec.concertAbilities, gradMatcher, skillMatcher);
			translateSkillPanels(rec.skillPanels, skillMatcher, gradMatcher);
			translateIdolSkills(rec.userIdol?.idol, skillMatcher, gradMatcher);
		};
		const translateAuditionReward = (aud, skillMatcher, gradMatcher) => {
			const reward = aud?.clearReward;
			if (!reward || typeof reward !== "object") return;
			translateAbilityNameField(reward, "name", gradMatcher, skillMatcher);
			translateSkillObject(reward.activeSkill, skillMatcher, gradMatcher);
			translateSkillObject(reward.passiveSkill, skillMatcher, gradMatcher);
			translateAbilityObject(reward.ability, gradMatcher, skillMatcher);
		};
		const translateAuditionRewards = (auditions, skillMatcher, gradMatcher) => {
			if (!Array.isArray(auditions)) return;
			for (const aud of auditions) translateAuditionReward(aud, skillMatcher, gradMatcher);
		};
		const translateDeckMembersSkills = (members, skillMatcher, gradMatcher) => {
			if (!Array.isArray(members)) return;
			for (const m of members) {
				if (!m || typeof m !== "object") continue;
				const rec = m;
				translateFesIdolSkills(rec.userFesIdol, skillMatcher, gradMatcher);
				translateSupportIdolSkills(rec.userFightSupportIdol?.supportIdol, skillMatcher, gradMatcher);
			}
		};
		const applySkillsPayload = (data, skillMatcher, gradMatcher) => {
			translateIdolSkills(data.idol, skillMatcher, gradMatcher);
			translateSupportIdolSkills(data.supportIdol, skillMatcher, gradMatcher);
			translateSupportIdolSkills(data.userSupportIdol?.supportIdol, skillMatcher, gradMatcher);
			if (Array.isArray(data.userIdols)) for (const item of data.userIdols) translateIdolSkills(item?.idol, skillMatcher, gradMatcher);
			if (Array.isArray(data.userSupportIdols)) for (const item of data.userSupportIdols) translateSupportIdolSkills(item?.supportIdol, skillMatcher, gradMatcher);
			translateSkillPanels(data.skillPanels, skillMatcher, gradMatcher);
			translateSkillObject(data.activeSkills, skillMatcher, gradMatcher);
			translateSkillObject(data.passiveSkills, skillMatcher, gradMatcher);
			translateSkillObject(data.quickSkills, skillMatcher, gradMatcher);
			translateSkillObject(data.fanActiveSkills, skillMatcher, gradMatcher);
			translateSkillObject(data.feverActiveSkill, skillMatcher, gradMatcher);
			translateAbilityObject(data.abilities, gradMatcher, skillMatcher);
			translateAbilityObject(data.userProduceAbilities, gradMatcher, skillMatcher);
			translateAbilityObject(data.produceAbilities, gradMatcher, skillMatcher);
			if (data.concertEvent && typeof data.concertEvent === "object") translateAbilityObject(data.concertEvent.abilities, gradMatcher, skillMatcher);
			if (Array.isArray(data.produceEvents)) {
				for (const ev of data.produceEvents) if (ev && typeof ev === "object") translateAbilityObject(ev.abilities, gradMatcher, skillMatcher);
			}
			translateFesIdolSkills(data.userFesIdol, skillMatcher, gradMatcher);
			if (Array.isArray(data.userFesIdols)) for (const fi of data.userFesIdols) translateFesIdolSkills(fi, skillMatcher, gradMatcher);
			translateProduceIdolSkills(data.userProduceIdol, skillMatcher, gradMatcher);
			if (Array.isArray(data.userProduceSupportIdols)) for (const ps of data.userProduceSupportIdols) {
				if (!ps || typeof ps !== "object") continue;
				const rec = ps;
				translateSkillObject(rec.activeSkill, skillMatcher, gradMatcher);
				translateSkillPanels(rec.skillPanels, skillMatcher, gradMatcher);
				translateSupportIdolSkills(rec.userSupportIdol?.supportIdol, skillMatcher, gradMatcher);
			}
			if (Array.isArray(data.userProduceLimitedSkills)) for (const lim of data.userProduceLimitedSkills) {
				if (!lim || typeof lim !== "object") continue;
				const rec = lim;
				translateSkillObject(rec, skillMatcher, gradMatcher);
				translateSkillObject(rec.skill, skillMatcher, gradMatcher);
				translateSkillObject(rec.limitedSkill, skillMatcher, gradMatcher);
				translateSkillObject(rec.activeSkill, skillMatcher, gradMatcher);
				translateSkillObject(rec.passiveSkill, skillMatcher, gradMatcher);
				translateSkillObject(rec.passiveSkills, skillMatcher, gradMatcher);
				translateAbilityObject(rec.ability, gradMatcher, skillMatcher);
			}
			translateGrowthList(data.userProduceGrowths, skillMatcher, gradMatcher);
			translateProduceGrowthObject(data.releasedProduceGrowth, skillMatcher, gradMatcher);
			if (Array.isArray(data.userProduceAreas)) {
				for (const area of data.userProduceAreas) if (area && typeof area === "object") translateGrowthList(area.userProduceGrowths, skillMatcher, gradMatcher);
			}
			translateIndividualityObject(data.individuality, gradMatcher, skillMatcher);
			if (Array.isArray(data.individualities)) for (const ind of data.individualities) translateIndividualityObject(ind, gradMatcher, skillMatcher);
			if (Array.isArray(data.availableIndividualities)) for (const ind of data.availableIndividualities) translateIndividualityObject(ind, gradMatcher, skillMatcher);
			translateKnowHowBookObject(data.userKnowHowBook, gradMatcher, skillMatcher);
			translateKnowHowBooks(data.userKnowHowBooks, gradMatcher, skillMatcher);
			translateKnowHowBookIndividualityEntry(data.userKnowHowBookIndividuality, gradMatcher, skillMatcher);
			if (Array.isArray(data.userKnowHowBookIndividualityHistories)) for (const hist of data.userKnowHowBookIndividualityHistories) translateKnowHowBookIndividualityEntry(hist, gradMatcher, skillMatcher);
			if (Array.isArray(data.userKnowHowBookHistories)) for (const hist of data.userKnowHowBookHistories) {
				const books = hist?.userKnowHowBookHistoryBooks;
				if (Array.isArray(books)) for (const item of books) translateKnowHowBookObject(item?.userKnowHowBook, gradMatcher, skillMatcher);
			}
			if (Array.isArray(data.userKnowHowBookPresets)) {
				for (const preset of data.userKnowHowBookPresets) if (preset && typeof preset === "object") {
					const rec = preset;
					translateKnowHowBooks(rec.userKnowHowBooks, gradMatcher, skillMatcher);
					if (Array.isArray(rec.userKnowHowBookPresetBooks)) for (const item of rec.userKnowHowBookPresetBooks) translateKnowHowBookObject(item?.userKnowHowBook, gradMatcher, skillMatcher);
				}
			}
			if (data.knowHowBookPacking && typeof data.knowHowBookPacking === "object") {
				const packingEntries = data.knowHowBookPacking.knowHowBookPackingIndividualities;
				if (Array.isArray(packingEntries)) for (const item of packingEntries) translateKnowHowBookIndividualityEntry(item, gradMatcher, skillMatcher);
			}
			translateAuditionReward(data.produceAudition, skillMatcher, gradMatcher);
			translateAuditionReward(data.produceConcert, skillMatcher, gradMatcher);
			translateAuditionRewards(data.produceAuditions, skillMatcher, gradMatcher);
			if (Array.isArray(data.produceAuditionSchedules)) for (const sch of data.produceAuditionSchedules) translateAuditionRewards(sch?.produceAuditions, skillMatcher, gradMatcher);
			translateDeckMembersSkills(data.userFesDeck?.userFesDeckMembers, skillMatcher, gradMatcher);
			translateDeckMembersSkills(data.userFesEventDeck?.userFesEventDeckMembers, skillMatcher, gradMatcher);
			translateDeckMembersSkills(data.userRaidDeck?.userRaidDeckMembers, skillMatcher, gradMatcher);
			if (Array.isArray(data.userJointFesDecks)) for (const deck of data.userJointFesDecks) translateDeckMembersSkills(deck?.userFesDeckMembers, skillMatcher, gradMatcher);
		};
		const handleSkills = async (data) => {
			const [skillMatcher, gradMatcher] = await Promise.all([repo.getTemplateMatcher("data/skill.csv"), repo.getTemplateMatcher("data/etc/grad-skill.csv")]);
			if (Array.isArray(data)) {
				for (const item of data) {
					if (!item || typeof item !== "object") continue;
					const rec = item;
					translateIdolSkills(rec.idol, skillMatcher, gradMatcher);
					translateSupportIdolSkills(rec.supportIdol, skillMatcher, gradMatcher);
				}
				return;
			}
			applySkillsPayload(data, skillMatcher, gradMatcher);
			if (typeof data.gameData === "string" && data.gameData.trim().startsWith("{")) try {
				const parsed = JSON.parse(data.gameData);
				if (parsed && typeof parsed === "object") {
					applySkillsPayload(parsed, skillMatcher, gradMatcher);
					data.gameData = JSON.stringify(parsed);
				}
			} catch {}
		};
		router.register("GET", [
			"userIdols",
			"v2/userIdols",
			"userIdols/{num}",
			"userIdols/statusMax",
			"userReserveIdols/userIdol/{num}",
			"userSupportIdols/{num}",
			"userSupportIdols/statusMax",
			"v2/userSupportIdols",
			"userReserveSupportIdols/userSupportIdol/{num}",
			"userProduce(Teaching)?Idols/{num}",
			"userProduceTeachingIdol",
			"userProduce(Teaching)?SupportIdols/{num}",
			"userFesIdols",
			"userFesIdols/{num}",
			"earthUsers/{uuid}/userFesIdols/{num}",
			"userProduces",
			"userProduces/skillPanels",
			"userProduceTeachings/skillPanels",
			"userProduces/growths",
			"userProduceAbilities",
			"userProduceAreas",
			"userKnowHowBooks",
			"userKnowHowBooks/{num}",
			"userKnowHowBooks/actions/detailIndividuality\\?.*",
			"userKnowHowBookPresets",
			"knowHowBookPackings/{num}",
			"userDecks/{num}/userKnowHowBooks",
			"userDecks/{num}/userKnowHowBooks/recommend",
			"produces/{num}/decks",
			"fes(Match)?Concert/actions/resume",
			"poker/produceDecks(\\?.*)?",
			"poker/fesDecks",
			"v2/userJointFesDecks"
		], handleSkills);
		router.register("POST", [
			"userProduceAreas",
			"userProduceAbilities",
			"userProduceAbilities/{num}",
			"userProduce(Teaching)?s/skillPanels/{num}",
			"userProduces/limitedSkills/{num}",
			"userProduces/growths",
			"userProduces/growths/{num}",
			"userProduceKnowHowBooks",
			"userKnowHowBookHistories",
			"userKnowHowBooks/actions/(redraw|add|delete)Individuality",
			"produces/actions/(resume|next|act|endWeek|result|finish|individualitiesRedraw)",
			"produceTeachings/resume",
			"produces/auditions/autoFinish",
			"produces/concerts/autoFinish",
			"produces/({num}/audition|concert)/actions/(start|finish)",
			"produceTeachings/(auditions|concerts)/start",
			"produces/{num}/actions/ready",
			"fes(Match|Raid|Tower)?Concert/actions/start",
			"fes(Match)?Concert/actions/resume"
		], handleSkills);
		router.register("PUT", ["userProduces/growths"], handleSkills);
		router.register("PATCH", [
			"poker/produceDecks/{num}",
			"userProduces/releasedSkills",
			"userKnowHowBooks/{num}"
		], handleSkills);
		const handleTitles = async (data) => {
			const titleMatcher = await repo.getTemplateMatcher("data/title.csv");
			const transEvents = (events) => {
				if (!Array.isArray(events)) return;
				for (const ev of events) {
					if (!ev || typeof ev !== "object") continue;
					const rec = ev;
					titleMatcher.translateField(rec, "name");
					if (Array.isArray(rec.communications)) {
						for (const commu of rec.communications) if (commu && typeof commu === "object") {
							titleMatcher.translateField(commu, "name");
							titleMatcher.translateField(commu, "title");
						}
					}
				}
			};
			transEvents(data.gameEvents);
			transEvents(data.specialEvents);
			for (const key of [
				"albumCommunicationTitles",
				"communications",
				"voices"
			]) {
				const list = data[key];
				if (!Array.isArray(list)) continue;
				for (const item of list) if (item && typeof item === "object") {
					titleMatcher.translateField(item, "title");
					titleMatcher.translateField(item, "releasedConditionComment");
				}
			}
		};
		router.register("GET", ["characterAlbums", "album/top"], handleTitles);
		router.register("POST", ["characterAlbums/characters/{num}", "produceMarathons/{num}/top"], handleTitles);
		const translateSupportSkillList = (list, supportMatcher, filterMatcher) => {
			if (!Array.isArray(list)) return;
			for (const item of list) {
				if (!item || typeof item !== "object") continue;
				const rec = item;
				supportMatcher.translateField(rec, "description");
				if (Array.isArray(rec.replaceDescriptions)) {
					for (const rd of rec.replaceDescriptions) if (rd && typeof rd === "object") supportMatcher.translateField(rd, "description");
				}
				if (typeof rec.name === "string") {
					const name = rec.name;
					if (name.includes("マスタリー") && !name.endsWith("マスタリー")) {
						const idx = name.lastIndexOf("マスタリー") + 5;
						const prefix = name.slice(0, idx);
						const suffix = name.slice(idx);
						rec.name = filterMatcher.translate(prefix) + suffix;
					} else filterMatcher.translateField(rec, "name");
				}
			}
		};
		const translateFightSkill = (fightSkill, supportMatcher) => {
			if (!fightSkill || typeof fightSkill !== "object") return;
			const rec = fightSkill;
			supportMatcher.translateField(rec, "name");
			supportMatcher.translateField(rec, "comment");
			if (Array.isArray(rec.skills)) for (const entry of rec.skills) {
				const inner = entry?.skill;
				if (inner && typeof inner === "object") {
					supportMatcher.translateField(inner, "name");
					supportMatcher.translateField(inner, "comment");
				}
			}
		};
		const translateLessonCards = (cards, filterMatcher) => {
			if (!Array.isArray(cards)) return;
			for (const card of cards) {
				if (!card || typeof card !== "object") continue;
				const rec = card;
				filterMatcher.translateField(rec, "name");
				filterMatcher.translateField(rec, "description");
			}
		};
		const translateSupportHolder = (holder, supportMatcher, filterMatcher) => {
			if (!holder || typeof holder !== "object") return;
			const rec = holder;
			translateSupportSkillList(rec.acquiredSupportSkills, supportMatcher, filterMatcher);
			translateSupportSkillList(rec.supportSkills, supportMatcher, filterMatcher);
			translateLessonCards(rec.produceLessonCards, filterMatcher);
			const inner = rec.supportIdol;
			if (inner && typeof inner === "object") {
				translateSupportSkillList(inner.supportSkills, supportMatcher, filterMatcher);
				translateFightSkill(inner.fightSkill, supportMatcher);
			}
		};
		const handleSupportSkills = async (data) => {
			const [supportMatcher, filterMatcher] = await Promise.all([repo.getTemplateMatcher("data/etc/support-skill.csv"), repo.getTemplateMatcher("data/etc/idol-filter.csv")]);
			if (Array.isArray(data)) {
				for (const deck of data) {
					if (!deck || typeof deck !== "object") continue;
					const members = deck.userSupportIdols;
					if (Array.isArray(members)) for (const s of members) translateSupportHolder(s, supportMatcher, filterMatcher);
				}
				return;
			}
			const target = data.userSupportIdol ?? data;
			translateSupportHolder(target, supportMatcher, filterMatcher);
			if (Array.isArray(data.userSupportIdols)) for (const s of data.userSupportIdols) translateSupportHolder(s, supportMatcher, filterMatcher);
			if (Array.isArray(data.userDecks)) for (const deck of data.userDecks) {
				const members = deck?.userSupportIdols;
				if (!Array.isArray(members)) continue;
				for (const s of members) translateSupportHolder(s, supportMatcher, filterMatcher);
			}
			if (Array.isArray(data.userProduceSupportIdols)) for (const ps of data.userProduceSupportIdols) translateSupportHolder(ps?.userSupportIdol, supportMatcher, filterMatcher);
			const fesIdol = data.userFesIdol;
			if (Array.isArray(fesIdol?.userFesSupportIdols)) for (const s of fesIdol.userFesSupportIdols) translateSupportHolder(s, supportMatcher, filterMatcher);
			if (Array.isArray(data.userJointFesDecks)) for (const deck of data.userJointFesDecks) {
				const members = deck?.userFesDeckMembers;
				if (!Array.isArray(members)) continue;
				for (const m of members) translateSupportHolder(m?.userFightSupportIdol, supportMatcher, filterMatcher);
			}
		};
		router.register("GET", [
			"userSupportIdols/{num}",
			"userSupportIdols/statusMax",
			"v2/userSupportIdols",
			"produceTeachingSupportIdols/{num}",
			"userProduce(Teaching)?SupportIdols/{num}",
			"userReserveSupportIdols/userSupportIdol/{num}",
			"produces/{num}/decks",
			"produces/{num}/actions/ready/userDecks",
			"userFesIdols/{num}",
			"userProduces",
			"userProduces/skillPanels",
			"poker/produceDecks(\\?.*)?",
			"poker/fesDecks",
			"v2/userJointFesDecks"
		], handleSupportSkills);
		router.register("POST", [
			"produces/{num}/actions/ready",
			"userSupportIdols/{num}/produceExSkills/{num}/actions/set",
			"produces/actions/(resume|next|act)",
			"produces/auditions/autoFinish",
			"produces/concerts/autoFinish",
			"userProduces/skillPanels/{num}"
		], handleSupportSkills);
		router.register("PATCH", [
			"userSupportIdols/{num}",
			"produces/{num}/produceItem/consume",
			"poker/produceDecks/{num}"
		], handleSupportSkills);
		const handleExSkills = async (data) => {
			const exMatcher = await repo.getTemplateMatcher("data/etc/ex-skill.csv");
			const translateExList = (list) => {
				if (!Array.isArray(list)) return;
				for (const entry of list) {
					if (!entry || typeof entry !== "object") continue;
					const rec = entry;
					const target = rec.produceExSkill ?? rec;
					exMatcher.translateField(target, "name");
					exMatcher.translateField(target, "description");
					const upg = rec.produceExSkillUpgrade?.produceExSkill;
					if (upg) {
						exMatcher.translateField(upg, "name");
						exMatcher.translateField(upg, "description");
					}
				}
			};
			translateExList(data.userIdolProduceExSkills);
			translateExList(data.userProduceIdolProduceExSkills);
			translateExList(data.userSupportIdolProduceExSkills);
			translateExList(data.userProduceSupportIdolProduceExSkills);
			translateExList(data.produceExSkillRewards);
			translateExList(data.userProduceExSkills);
			if (Array.isArray(data)) {
				translateExList(data);
				for (const item of data) {
					if (!item || typeof item !== "object") continue;
					const rec = item;
					translateExList(rec.userIdolProduceExSkills);
					translateExList(rec.userSupportIdolProduceExSkills);
				}
			}
			if (Array.isArray(data.userSupportIdols)) for (const s of data.userSupportIdols) translateExList(s?.userSupportIdolProduceExSkills);
			if (Array.isArray(data.userIdols)) for (const u of data.userIdols) translateExList(u?.userIdolProduceExSkills);
			const fesIdol = data.userFesIdol;
			if (fesIdol) {
				translateExList(fesIdol.userFesIdolProduceExSkills);
				if (Array.isArray(fesIdol.userFesSupportIdols)) for (const spt of fesIdol.userFesSupportIdols) translateExList(spt?.userFesSupportIdolProduceExSkills);
			}
			if (data.produceExSkill && typeof data.produceExSkill === "object") {
				exMatcher.translateField(data.produceExSkill, "name");
				exMatcher.translateField(data.produceExSkill, "description");
			}
		};
		router.register("GET", [
			"userIdols",
			"v2/userSupportIdols",
			"userIdols/produceExSkillTop",
			"userSupportIdols/produceExSkillTop",
			"userIdols/{num}/produceExSkillTop",
			"userSupportIdols/{num}/produceExSkillTop",
			"userIdols/{num}",
			"userSupportIdols/{num}",
			"userProduce(Teaching)?Idols/{num}",
			"userProduce(Teaching)?SupportIdols/{num}",
			"userFesIdols/{num}",
			"userProducerSkills/summaries",
			"poker/produceDecks(\\?.*)?",
			"poker/fesDecks"
		], handleExSkills);
		router.register("POST", [
			"userIdols/{num}/produceExSkills/{num}/actions/set",
			"userSupportIdols/{num}/produceExSkills/{num}/actions/set",
			"produces/actions/result",
			"userProduceExSkills/actions/upgrade"
		], handleExSkills);
		const handleFilterOptions = async (data) => {
			const filterMatcher = await repo.getTemplateMatcher("data/etc/idol-filter.csv");
			for (const key of ["businesses", "units"]) if (Array.isArray(data[key])) data[key].forEach((item) => filterMatcher.translateField(item, "name"));
			if (Array.isArray(data.produces)) data.produces.forEach((item) => filterMatcher.translateField(item, "title"));
			if (Array.isArray(data.characters)) for (const ch of data.characters) {
				filterMatcher.translateField(ch, "name");
				filterMatcher.translateField(ch, "firstName");
				if (ch.unit && typeof ch.unit === "object") filterMatcher.translateField(ch.unit, "name");
			}
			for (const key of [
				"activeSkills",
				"environmentAptitudes",
				"fightSkills",
				"ideas",
				"idolArrivalTypes",
				"knowHowBooks",
				"musicStyleAptitudes",
				"performanceAptitudes",
				"searchableSupportSkillLessonCardDropRateUpEffects",
				"supportSkillAttributes",
				"supportSkillEffects"
			]) if (Array.isArray(data[key])) data[key].forEach((item) => filterMatcher.translateField(item, "label"));
			if (Array.isArray(data.knowHowBookDetails)) for (const detail of data.knowHowBookDetails) {
				filterMatcher.translateField(detail, "label");
				if (Array.isArray(detail.knowHowBookDetailEffects)) for (const eff of detail.knowHowBookDetailEffects) filterMatcher.translateField(eff, "label");
			}
			translateLessonCards(data.produceLessonCards, filterMatcher);
		};
		router.register("GET", ["searchPopupContents"], handleFilterOptions);
		const handleProduceTitles = async (data) => {
			const titleMatcher = await repo.getTemplateMatcher("data/title.csv");
			if (Array.isArray(data.produceEvents)) {
				for (const ev of data.produceEvents) if (ev && typeof ev === "object") titleMatcher.translateField(ev, "title");
			}
			if (Array.isArray(data.produceHintSettings)) {
				for (const h of data.produceHintSettings) if (h && typeof h === "object") titleMatcher.translateField(h, "title");
			}
			const up = data.userProduce?.produce;
			if (up) titleMatcher.translateField(up, "title");
			if (Array.isArray(data.userProduceAreas)) for (const area of data.userProduceAreas) {
				const p = area?.produce;
				if (p) titleMatcher.translateField(p, "title");
			}
		};
		router.register("GET", ["userProduceAreas"], handleProduceTitles);
		router.register("POST", [
			"myPage",
			"userProduceAreas",
			"produces/actions/(resume|next|finish|act)",
			"produceTeachings/resume"
		], handleProduceTitles);
		const handleCharacterProfile = async (data) => {
			const [profileMap, idolNameMap, filterMatcher] = await Promise.all([
				repo.getProfileMap(),
				repo.getIdolNameMap(),
				repo.getTemplateMatcher("data/etc/idol-filter.csv")
			]);
			const applyProfile = (charObj) => {
				if (!charObj || typeof charObj !== "object") return;
				const chara = charObj;
				if (typeof chara.name === "string") {
					const hit = idolNameMap.get(chara.name);
					if (hit) chara.name = hit;
				}
				if (typeof chara.firstName === "string") {
					const hit = idolNameMap.get(chara.firstName);
					if (hit) chara.firstName = hit;
					else filterMatcher.translateField(chara, "firstName");
				}
				if (chara.unit && typeof chara.unit === "object") filterMatcher.translateField(chara.unit, "name");
				const row = profileMap.get(String(chara.id ?? ""));
				if (!row) return;
				for (const [k, v] of Object.entries(row)) {
					if (k === "id" || !v || !chara[k]) continue;
					if (k === "unit" && typeof chara.unit === "object" && chara.unit !== null) chara.unit.name = v;
					else if (typeof chara[k] === "string") chara[k] = v;
				}
			};
			if (Array.isArray(data)) {
				for (const item of data) {
					if (!item || typeof item !== "object") continue;
					const rec = item;
					applyProfile(rec.idol?.character);
					applyProfile(rec.supportIdol?.character);
				}
				return;
			}
			if (data.id && (data.starSign || data.hobby || data.characterVoice)) applyProfile(data);
			applyProfile(data.userCharacter?.character);
			applyProfile(data.idol?.character);
			applyProfile(data.supportIdol?.character);
			applyProfile(data.userFesIdol?.idol?.character);
			const fesSupports = data.userFesIdol?.userFesSupportIdols;
			if (Array.isArray(fesSupports)) for (const s of fesSupports) applyProfile(s?.supportIdol?.character);
			if (Array.isArray(data.userSupportIdols)) for (const s of data.userSupportIdols) applyProfile(s?.supportIdol?.character);
			if (Array.isArray(data.userProduceSupportIdols)) for (const ps of data.userProduceSupportIdols) applyProfile(ps?.userSupportIdol?.supportIdol?.character);
		};
		router.register("GET", [
			"userIdols",
			"userIdols/{num}",
			"userSupportIdols/{num}",
			"v2/userSupportIdols",
			"userFesIdols/{num}",
			"userProduces/skillPanels",
			"poker/produceDecks(\\?.*)?",
			"poker/fesDecks"
		], handleCharacterProfile);
		router.register("POST", ["characterAlbums/characters/{num}", "userProduces/skillPanels/{num}"], handleCharacterProfile);
		router.register("PATCH", ["poker/produceDecks/{num}"], handleCharacterProfile);
		let mergedSpeakerMap = null;
		const buildSpeakerMap = (nameMap, idolNameMap) => {
			const out = new Map(nameMap);
			for (const [k, v] of idolNameMap) {
				if (!out.has(k)) out.set(k, v);
				const compactK = k.replace(/\s+/g, "");
				const compactV = v.replace(/\s+/g, "");
				if (compactK && !out.has(compactK)) out.set(compactK, compactV);
				const partsK = k.split(/\s+/);
				const partsV = v.split(/\s+/);
				if (partsK.length === 2 && partsV.length === 2) {
					if (partsK[1] && !out.has(partsK[1])) out.set(partsK[1], partsV[1]);
				}
			}
			for (const [k, v] of [
				["鈴木 羽那", "铃木 羽那"],
				["鈴木羽那", "铃木羽那"],
				["羽那", "羽那"],
				["郁田 はるき", "郁田 阳希"],
				["郁田はるき", "郁田阳希"],
				["はるき", "阳希"]
			]) if (!out.has(k)) out.set(k, v);
			return out;
		};
		const translateVoiceField = async (list, field = "comment", translateSpeakerName = false) => {
			if (list.length === 0) return;
			const [typeTextMap, commStoryMap, compactVoiceMap, nameMap, idolNameMap] = await Promise.all([
				repo.getTypeTextMap(),
				repo.getCommStoryMap(),
				repo.getCompactVoiceMap(),
				repo.getNameMap(),
				repo.getIdolNameMap()
			]);
			if (!mergedSpeakerMap && (nameMap.size > 0 || idolNameMap.size > 0)) mergedSpeakerMap = buildSpeakerMap(nameMap, idolNameMap);
			const spMap = mergedSpeakerMap ?? nameMap;
			const missedVoices = [];
			for (const entry of list) {
				if (!entry || typeof entry !== "object") continue;
				const rec = entry;
				if (typeof rec[field] === "string" && rec[field].trim()) {
					const raw = rec[field];
					const norm = normalizeLookupText(raw);
					const compact = norm.replace(/[\s\u3000]+/g, "");
					const hit = typeTextMap.get(norm) ?? commStoryMap.get(norm) ?? compactVoiceMap.get(compact);
					if (hit) rec[field] = hit;
					else {
						editor?.recordUntranslatedVoice(raw);
						missedVoices.push({
							rec,
							norm
						});
					}
				}
				if (translateSpeakerName) {
					for (const nameKey of [
						"speakerName",
						"firstName",
						"name"
					]) if (typeof rec[nameKey] === "string" && rec[nameKey].trim()) {
						const origName = rec[nameKey];
						const nextName = translateSpeaker(origName, spMap);
						if (nextName !== origName) rec[nameKey] = nextName;
					}
				}
			}
			if (missedVoices.length > 0 && translator?.isVoiceTranslationEnabled()) try {
				const mtMap = await translator.translateVoices(missedVoices.map((m) => m.norm), { budgetMs: 2500 });
				for (const { rec, norm } of missedVoices) {
					const trans = mtMap.get(norm);
					if (trans) rec[field] = trans;
				}
			} catch {}
		};
		const collectVoiceObjects = (root, out, seen = new Set(), depth = 0) => {
			if (!root || typeof root !== "object" || depth > 8 || seen.has(root)) return;
			seen.add(root);
			if (Array.isArray(root)) {
				for (const item of root) collectVoiceObjects(item, out, seen, depth + 1);
				return;
			}
			const rec = root;
			if (typeof rec.comment === "string" && rec.comment.trim() || typeof rec.firstName === "string" && rec.firstName.trim() || typeof rec.speakerName === "string" && rec.speakerName.trim()) out.push(rec);
			for (const val of Object.values(rec)) if (val && typeof val === "object") collectVoiceObjects(val, out, seen, depth + 1);
		};
		const handleMyPageVoices = async (data) => {
			const list = [];
			if (data.userHomeDeck) collectVoiceObjects(data.userHomeDeck, list);
			if (data.userHomeAnimationDeck) collectVoiceObjects(data.userHomeAnimationDeck, list);
			if (data.userHomeUnitDeck) collectVoiceObjects(data.userHomeUnitDeck, list);
			await translateVoiceField(list, "comment", true);
		};
		const handleFesTopVoices = async (data) => {
			const members = data.userFesDeck?.userFesDeckMembers;
			if (!Array.isArray(members)) return;
			const list = [];
			for (const m of members) if (Array.isArray(m?.fesTopCharacterReactions)) list.push(...m.fesTopCharacterReactions);
			await translateVoiceField(list, "comment", false);
		};
		const handleProduceVoices = async (data) => {
			const list = [];
			const topReact = data.topCharacterReaction;
			if (topReact) {
				for (const k of [
					"moveReactions",
					"skillReleasedReactions",
					"touchExReactions",
					"touchReactions",
					"waitReactions"
				]) if (Array.isArray(topReact[k])) list.push(...topReact[k]);
			}
			for (const k of [
				"produceStaffComments",
				"produceStaffConcertComments",
				"produceStaffEndingComments",
				"produceStaffFailComments",
				"produceStaffSeasonComments",
				"producePresidentComments",
				"characterTrustLevelUpComments"
			]) if (Array.isArray(data[k])) list.push(...data[k]);
			if (data.characterComment) list.push(...Array.isArray(data.characterComment) ? data.characterComment : [data.characterComment]);
			const lr = data.lessonResult;
			if (lr) {
				for (const k of [
					"produceActCutinComment",
					"produceRestBoostIdolComment",
					"produceRestBoostSupportIdolComment",
					"produceRestComments"
				]) if (lr[k]) list.push(...Array.isArray(lr[k]) ? lr[k] : [lr[k]]);
			}
			await translateVoiceField(list, "comment", true);
		};
		const handleAlbumAndGashaVoices = async (data) => {
			const list = [];
			if (Array.isArray(data.produceIdols)) {
				for (const p of data.produceIdols) if (p?.comment) list.push(p.comment);
			}
			if (Array.isArray(data.voices)) {
				for (const v of data.voices) if (v?.characterTrustLevelComment) list.push(v.characterTrustLevelComment);
			}
			if (Array.isArray(data.gashaDraws)) {
				for (const g of data.gashaDraws) if (g?.comment) list.push(g.comment);
			}
			await translateVoiceField(list, "comment", false);
		};
		router.register("GET", ["userProduces"], handleProduceVoices);
		router.register("POST", ["myPage"], handleMyPageVoices);
		router.register("POST", ["fesTop"], handleFesTopVoices);
		router.register("POST", ["produces/actions/(resume|next|endWeek|act|result|finish)", "produces/({num}/audition|concert)/actions/(start|finish)"], handleProduceVoices);
		router.register("POST", ["characterAlbums/characters/{num}", "gashas/{num}/actions/draw"], handleAlbumAndGashaVoices);
		const translatePokerMeta = (obj, pokerMatcher) => {
			if (!obj || typeof obj !== "object") return;
			const rec = obj;
			pokerMatcher.translateField(rec, "name");
			if (!pokerMatcher.translateField(rec, "description")) pokerMatcher.translateLinesField(rec, "description");
		};
		const translatePokerJokerCard = (card, pokerMatcher) => {
			if (!card || typeof card !== "object") return;
			const rec = card;
			translatePokerMeta(rec, pokerMatcher);
			pokerMatcher.translateField(rec, "customAppearanceDescription");
		};
		const translatePokerIdol = (pokerIdol, pokerMatcher) => {
			if (!pokerIdol || typeof pokerIdol !== "object") return;
			const rec = pokerIdol;
			translatePokerMeta(rec, pokerMatcher);
			for (const key of [
				"pokerIdolSkills",
				"pokerIdolPassiveSkills",
				"pokerParameterLimitBonuses"
			]) if (Array.isArray(rec[key])) for (const s of rec[key]) translatePokerMeta(s, pokerMatcher);
		};
		const translatePokerSupportIdol = (pokerSpt, pokerMatcher) => {
			if (!pokerSpt || typeof pokerSpt !== "object") return;
			const rec = pokerSpt;
			translatePokerMeta(rec, pokerMatcher);
			for (const key of [
				"pokerSupportIdolSkills",
				"pokerSupportIdolPassiveSkills",
				"pokerParameterLimitBonuses"
			]) if (Array.isArray(rec[key])) for (const s of rec[key]) translatePokerMeta(s, pokerMatcher);
			if (Array.isArray(rec.pokerJokerCards)) for (const jc of rec.pokerJokerCards) translatePokerJokerCard(jc, pokerMatcher);
		};
		const translatePokerDeck = (deck, pokerMatcher) => {
			if (!deck || typeof deck !== "object") return;
			const rec = deck;
			pokerMatcher.translateField(rec, "name");
			pokerMatcher.translateField(rec, "mostAchievedHandName");
			translatePokerMeta(rec.userPokerCardFront?.pokerCardFront, pokerMatcher);
			translatePokerMeta(rec.userPokerCardDesign?.pokerCardDesign, pokerMatcher);
			translatePokerMeta(rec.userPokerBlindBackground?.pokerBlindBackground, pokerMatcher);
			translatePokerMeta(rec.userPokerBossBlindBackground?.pokerBlindBackground, pokerMatcher);
			if (Array.isArray(rec.pokerProduceAchievements)) for (const ach of rec.pokerProduceAchievements) translatePokerMeta(ach, pokerMatcher);
		};
		const handlePoker = async (data) => {
			const pokerMatcher = await repo.getTemplateMatcher("data/etc/poker.csv");
			if (Array.isArray(data)) {
				for (const item of data) {
					if (!item || typeof item !== "object") continue;
					const rec = item;
					if ("pokerIdol" in rec) translatePokerIdol(rec.pokerIdol, pokerMatcher);
					if ("pokerSupportIdol" in rec) translatePokerSupportIdol(rec.pokerSupportIdol, pokerMatcher);
					if ("conditionType" in rec || "isAchieved" in rec) translatePokerMeta(rec, pokerMatcher);
				}
				return;
			}
			for (const key of [
				"pokerHands",
				"pokerProduceDeckIdolFilterHands",
				"pokerProduceDeckIdolFilterSkills",
				"pokerProduceDeckSupportIdolFilterChargeTargets",
				"pokerProduceDeckSupportIdolFilterSkills",
				"pokerFesDeckFilterSkillEffects",
				"pokerFesDeckFilterSkillTargets",
				"userPokerFesDeckGroups"
			]) if (Array.isArray(data[key])) for (const item of data[key]) pokerMatcher.translateField(item, "name");
			if (Array.isArray(data.pokerJokerCards)) for (const jc of data.pokerJokerCards) translatePokerJokerCard(jc, pokerMatcher);
			if (Array.isArray(data.pokerCardEnhancements)) for (const enh of data.pokerCardEnhancements) {
				if (!enh || typeof enh !== "object") continue;
				const rec = enh;
				translatePokerMeta(rec, pokerMatcher);
				if (Array.isArray(rec.pokerCardEnhancementSkills)) for (const s of rec.pokerCardEnhancementSkills) translatePokerMeta(s, pokerMatcher);
			}
			if (Array.isArray(data.userPokerCardFronts)) for (const item of data.userPokerCardFronts) translatePokerMeta(item?.pokerCardFront, pokerMatcher);
			if (Array.isArray(data.userPokerCardDesigns)) for (const item of data.userPokerCardDesigns) translatePokerMeta(item?.pokerCardDesign, pokerMatcher);
			if (Array.isArray(data.userPokerBlindBackgrounds)) for (const item of data.userPokerBlindBackgrounds) translatePokerMeta(item?.pokerBlindBackground, pokerMatcher);
			if (Array.isArray(data.pokerProduceCommunications)) {
				for (const comm of data.pokerProduceCommunications) if (comm && typeof comm === "object") pokerMatcher.translateField(comm, "title");
			}
			if (Array.isArray(data.pokerProduces)) for (const prod of data.pokerProduces) {
				if (!prod || typeof prod !== "object") continue;
				const rec = prod;
				if (!pokerMatcher.translateField(rec, "description")) pokerMatcher.translateLinesField(rec, "description");
				if (rec.gameEvent && typeof rec.gameEvent === "object") pokerMatcher.translateField(rec.gameEvent, "name");
			}
			if (Array.isArray(data.userRecoveryItems)) {
				const itemMatcher = await repo.getTemplateMatcher("data/etc/item.csv");
				for (const row of data.userRecoveryItems) {
					const ri = row?.recoveryItem;
					if (ri && typeof ri === "object") {
						itemMatcher.translateField(ri, "name");
						itemMatcher.translateLinesField(ri, "comment");
					}
				}
			}
			if (Array.isArray(data.produceDecks)) for (const deck of data.produceDecks) translatePokerDeck(deck, pokerMatcher);
			if (data.userPokerProduceDeck) translatePokerDeck(data.userPokerProduceDeck, pokerMatcher);
			if (Array.isArray(data.userPokerFesDecks)) for (const deck of data.userPokerFesDecks) translatePokerDeck(deck, pokerMatcher);
			translatePokerIdol(data.pokerIdol, pokerMatcher);
			translatePokerSupportIdol(data.pokerSupportIdol, pokerMatcher);
			translatePokerIdol(data.userIdol?.pokerIdol, pokerMatcher);
			translatePokerIdol(data.idol?.pokerIdol, pokerMatcher);
			translatePokerIdol(data.userFesIdol?.pokerIdol, pokerMatcher);
			translatePokerSupportIdol(data.userSupportIdol?.pokerSupportIdol, pokerMatcher);
			translatePokerSupportIdol(data.supportIdol?.pokerSupportIdol, pokerMatcher);
			if (Array.isArray(data.userIdols)) for (const u of data.userIdols) translatePokerIdol(u?.pokerIdol, pokerMatcher);
			if (Array.isArray(data.userSupportIdols)) for (const s of data.userSupportIdols) translatePokerSupportIdol(s?.pokerSupportIdol, pokerMatcher);
			if (Array.isArray(data.userFesIdols)) for (const f of data.userFesIdols) translatePokerIdol(f?.pokerIdol, pokerMatcher);
		};
		router.register("GET", [
			"poker/pokerHands",
			"poker/jokerCards",
			"poker/achievements",
			"poker/produceDeckFilters",
			"poker/fesDeckFilters",
			"poker/fesDecks",
			"poker/produceDecks(\\?.*)?",
			"poker/top",
			"poker/cardFronts",
			"poker/cardDesigns",
			"poker/blindBackgrounds",
			"poker/produces/prologueCommunications",
			"userIdols(\\?.*)?",
			"v2/userIdols(\\?.*)?",
			"userIdols/{num}(\\?.*)?",
			"userIdols/statusMax(\\?.*)?",
			"userSupportIdols(\\?.*)?",
			"v2/userSupportIdols(\\?.*)?",
			"userSupportIdols/{num}(\\?.*)?",
			"userSupportIdols/statusMax(\\?.*)?",
			"userFesIdols(\\?.*)?",
			"userFesIdols/{num}(\\?.*)?"
		], handlePoker);
		router.register("PATCH", ["poker/produceDecks/{num}"], handlePoker);
		const translateAptitudeList = (list, matcher) => {
			if (!Array.isArray(list)) return;
			for (const item of list) if (item && typeof item === "object") matcher.translateField(item, "name");
		};
		const handleJointFes = async (data) => {
			const jointFesMatcher = await repo.getTemplateMatcher("data/etc/joint-fes.csv");
			if (Array.isArray(data.achieveBonuses)) {
				for (const b of data.achieveBonuses) if (b && typeof b === "object") jointFesMatcher.translateField(b, "title");
			}
			if (Array.isArray(data.areas)) {
				for (const a of data.areas) if (a && typeof a === "object") jointFesMatcher.translateField(a, "name");
			}
			if (data.gameEvent && typeof data.gameEvent === "object") jointFesMatcher.translateField(data.gameEvent, "name");
			if (data.group && typeof data.group === "object") jointFesMatcher.translateField(data.group, "name");
			if (Array.isArray(data.serifs)) await translateVoiceField(data.serifs, "serif", false);
			if (data.area && typeof data.area === "object") {
				const area = data.area;
				jointFesMatcher.translateField(area, "name");
				if (area.environmentAptitude && typeof area.environmentAptitude === "object") jointFesMatcher.translateField(area.environmentAptitude, "name");
			}
			if (Array.isArray(data.stages)) for (const st of data.stages) {
				if (!st || typeof st !== "object") continue;
				const rec = st;
				jointFesMatcher.translateField(rec, "name");
				jointFesMatcher.translateField(rec, "desc");
				if (Array.isArray(rec.achievements)) {
					for (const ach of rec.achievements) if (ach && typeof ach === "object") {
						jointFesMatcher.translateField(ach, "name");
						jointFesMatcher.translateField(ach, "comment");
					}
				}
				if (rec.concertBgm && typeof rec.concertBgm === "object") {
					const bgm = rec.concertBgm;
					jointFesMatcher.translateField(bgm, "artist");
					if (bgm.musicStyleAptitude && typeof bgm.musicStyleAptitude === "object") jointFesMatcher.translateField(bgm.musicStyleAptitude, "name");
					if (bgm.performanceAptitude && typeof bgm.performanceAptitude === "object") jointFesMatcher.translateField(bgm.performanceAptitude, "name");
				}
				if (Array.isArray(rec.rewards)) for (const rew of rec.rewards) {
					const content = rew?.content;
					if (content && typeof content === "object") {
						jointFesMatcher.translateField(content, "name");
						jointFesMatcher.translateField(content, "comment");
					}
				}
			}
			if (Array.isArray(data.trophies)) {
				for (const tr of data.trophies) if (tr && typeof tr === "object") {
					jointFesMatcher.translateField(tr, "name");
					jointFesMatcher.translateField(tr, "comment");
				}
			}
			if (Array.isArray(data.fesDeckMemberUnitBonuses)) for (const b of data.fesDeckMemberUnitBonuses) {
				const unit = b?.unit;
				if (unit && typeof unit === "object") jointFesMatcher.translateField(unit, "name");
			}
			if (Array.isArray(data.userFacilities)) for (const uf of data.userFacilities) {
				const fac = uf?.facility;
				if (!fac || typeof fac !== "object") continue;
				jointFesMatcher.translateField(fac, "name");
				if (Array.isArray(fac.facilityEffects)) {
					for (const eff of fac.facilityEffects) if (eff && typeof eff === "object") jointFesMatcher.translateField(eff, "comment");
				}
			}
			if (Array.isArray(data.userFacilityItems)) for (const ufi of data.userFacilityItems) {
				const fi = ufi?.facilityItem;
				if (fi && typeof fi === "object") {
					jointFesMatcher.translateField(fi, "name");
					jointFesMatcher.translateField(fi, "comment");
				}
			}
			const fesIdol = data.userFesIdol;
			if (fesIdol) {
				translateAptitudeList(fesIdol.environmentAptitudes, jointFesMatcher);
				translateAptitudeList(fesIdol.musicStyleAptitudes, jointFesMatcher);
				translateAptitudeList(fesIdol.performanceAptitudes, jointFesMatcher);
			}
		};
		router.register("GET", [
			"jointFes",
			"jointFes/areas/{num}/stages",
			"jointFes/trophies",
			"v2/userJointFesDecks",
			"facilities",
			"userFesIdols/{num}"
		], handleJointFes);
	}
	function installApiHook(ctx, options = {}) {
		const router = new ApiRouter();
		registerDefaultApiRoutes(router, ctx.repo, ctx.editor, ctx.translator);
		const dispatchTimeoutMs = options.dispatchTimeoutMs ?? 3500;
		const attachedDetail = "queue instance attached (Array.prototype.push restored)";
		const result = installApiQueueInterceptor(getPageWindow(), {
			...options,
			translator: async (method, path, body) => {
				const dispatchPromise = router.dispatch(method, path, body).catch((err) => {
					ctx.diag.recordError("api", err);
				});
				if (dispatchTimeoutMs <= 0) {
					await dispatchPromise;
					return;
				}
				let timer = null;
				await Promise.race([dispatchPromise.finally(() => {
					if (timer !== null) {
						clearTimeout(timer);
						timer = null;
					}
				}), new Promise((resolve) => {
					timer = setTimeout(() => {
						timer = null;
						ctx.diag.recordError("api", new Error(`API translation timed out (${dispatchTimeoutMs}ms, fail-open): ${method} ${path}`));
						resolve();
					}, dispatchTimeoutMs);
				})]);
			},
			onAttached: () => ctx.diag.setHook("api", "ok", attachedDetail)
		});
		const detail = result.alreadyInstalled ? "already installed" : result.attached ? attachedDetail : "queue guard armed (auto-detach on first API request)";
		ctx.diag.setHook("api", "ok", detail);
		return {
			name: "api",
			status: "ok",
			detail
		};
	}
	var BGM_BACKGROUND_STORAGE_KEY = "sczh:bgmBackground";
	var VISIBILITY_EVENTS = [
		"visibilitychange",
		"webkitvisibilitychange",
		"pagehide",
		"freeze"
	];
	var BLUR_EVENTS = ["blur", "focusout"];
	function findDescriptor(obj, prop) {
		let cur = obj;
		while (cur) {
			const desc = Object.getOwnPropertyDescriptor(cur, prop);
			if (desc) return desc;
			cur = Object.getPrototypeOf(cur);
		}
	}
	function isInteractiveFormTarget(target) {
		if (!target || typeof target !== "object") return false;
		const el = target;
		const tag = typeof el.tagName === "string" ? el.tagName.toUpperCase() : "";
		if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return true;
		if (el.isContentEditable) return true;
		return false;
	}
	function shouldBlockBlurEvent(event, win, doc) {
		const target = event.target;
		if (!target) return true;
		if (isInteractiveFormTarget(target)) return false;
		if (target === win || target === doc) return true;
		if (doc && (target === doc.body || target === doc.documentElement)) return true;
		return false;
	}
	var BackgroundBgmController = class {
		doc;
		win;
		storage;
		enabled;
		installed = false;
		listeners = new Set();
		propertyBackups = [];
		originalHasFocus = null;
		hadOwnHasFocus = false;
		visibilityHandler = null;
		blurHandler = null;
		constructor(options = {}) {
			this.doc = options.doc ?? (typeof document !== "undefined" ? document : null);
			this.win = options.win ?? (typeof window !== "undefined" ? getPageWindow() : null);
			this.storage = options.storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
			this.enabled = typeof options.initialEnabled === "boolean" ? options.initialEnabled : this.readPersisted();
		}
		readPersisted() {
			try {
				return this.storage?.getItem(BGM_BACKGROUND_STORAGE_KEY) === "on";
			} catch {
				return false;
			}
		}
		persist(next) {
			try {
				this.storage?.setItem(BGM_BACKGROUND_STORAGE_KEY, next ? "on" : "off");
			} catch {}
		}
		isEnabled() {
			return this.enabled;
		}
		setEnabled(next) {
			const normalized = Boolean(next);
			if (this.enabled === normalized) return this.enabled;
			this.enabled = normalized;
			this.persist(normalized);
			this.emit();
			return this.enabled;
		}
		toggle() {
			return this.setEnabled(!this.enabled);
		}
		subscribe(listener) {
			this.listeners.add(listener);
			return () => {
				this.listeners.delete(listener);
			};
		}
		emit() {
			for (const fn of this.listeners) try {
				fn(this.enabled);
			} catch {}
		}
		install() {
			if (this.installed) return;
			this.installed = true;
			const doc = this.doc;
			const win = this.win;
			if (doc) {
				this.patchDocGetter(doc, "hidden", false);
				this.patchDocGetter(doc, "visibilityState", "visible");
				if ("webkitHidden" in doc) this.patchDocGetter(doc, "webkitHidden", false);
				if ("webkitVisibilityState" in doc) this.patchDocGetter(doc, "webkitVisibilityState", "visible");
				if (typeof doc.hasFocus === "function") {
					this.hadOwnHasFocus = Object.prototype.hasOwnProperty.call(doc, "hasFocus");
					this.originalHasFocus = doc.hasFocus;
					const origHasFocus = doc.hasFocus;
					try {
						Object.defineProperty(doc, "hasFocus", {
							configurable: true,
							writable: true,
							value: () => this.enabled ? true : origHasFocus.call(doc)
						});
					} catch {}
				}
			}
			this.visibilityHandler = (ev) => {
				if (!this.enabled) return;
				ev.stopImmediatePropagation();
			};
			this.blurHandler = (ev) => {
				if (!this.enabled) return;
				if (shouldBlockBlurEvent(ev, win, doc)) ev.stopImmediatePropagation();
			};
			if (win) {
				for (const evt of VISIBILITY_EVENTS) win.addEventListener(evt, this.visibilityHandler, true);
				for (const evt of BLUR_EVENTS) win.addEventListener(evt, this.blurHandler, true);
			}
			if (doc) {
				for (const evt of VISIBILITY_EVENTS) doc.addEventListener(evt, this.visibilityHandler, true);
				for (const evt of BLUR_EVENTS) doc.addEventListener(evt, this.blurHandler, true);
			}
		}
		uninstall() {
			if (!this.installed) return;
			this.installed = false;
			const doc = this.doc;
			const win = this.win;
			if (win && this.visibilityHandler && this.blurHandler) {
				for (const evt of VISIBILITY_EVENTS) win.removeEventListener(evt, this.visibilityHandler, true);
				for (const evt of BLUR_EVENTS) win.removeEventListener(evt, this.blurHandler, true);
			}
			if (doc && this.visibilityHandler && this.blurHandler) {
				for (const evt of VISIBILITY_EVENTS) doc.removeEventListener(evt, this.visibilityHandler, true);
				for (const evt of BLUR_EVENTS) doc.removeEventListener(evt, this.blurHandler, true);
			}
			this.visibilityHandler = null;
			this.blurHandler = null;
			if (doc) {
				for (const backup of this.propertyBackups.splice(0)) try {
					if (backup.hadOwn && backup.ownDesc) Object.defineProperty(doc, backup.key, backup.ownDesc);
					else delete doc[backup.key];
				} catch {}
				if (this.originalHasFocus) {
					try {
						if (this.hadOwnHasFocus) Object.defineProperty(doc, "hasFocus", {
							configurable: true,
							writable: true,
							value: this.originalHasFocus
						});
						else delete doc.hasFocus;
					} catch {}
					this.originalHasFocus = null;
				}
			}
		}
		patchDocGetter(doc, key, spoofedValue) {
			const hadOwn = Object.prototype.hasOwnProperty.call(doc, key);
			const ownDesc = hadOwn ? Object.getOwnPropertyDescriptor(doc, key) : void 0;
			const resolvedDesc = findDescriptor(doc, key);
			const origGetter = resolvedDesc?.get;
			const fallbackValue = resolvedDesc && "value" in resolvedDesc ? resolvedDesc.value : spoofedValue;
			try {
				Object.defineProperty(doc, key, {
					configurable: true,
					enumerable: resolvedDesc?.enumerable ?? true,
					get: () => {
						if (this.enabled) return spoofedValue;
						if (origGetter) return origGetter.call(doc);
						return fallbackValue;
					}
				});
				this.propertyBackups.push({
					key,
					hadOwn,
					ownDesc
				});
			} catch {}
		}
	};
	var FONT_STYLE_ID = "sczh-font-style";
	var FONT_PRELOAD_PREFIX = "sczh-font-preload-";
	var SCZH_FONTS_READY_EVENT = "sczh:fonts-ready";
	var GAME_FONT_CSS_RE = /primula-(?:UDKakugo|Humming)/i;
	var FONT_VERIFY_SAMPLE = "灯织快带他去派出所吧樱木真乃";
	var FONT_RETRY_DELAYS_MS = [
		3e3,
		8e3,
		15e3
	];
	function resolveAssetUrls(ctx, relPath, manifest) {
		const repoAny = ctx.repo;
		if (typeof repoAny.buildAssetUrls === "function") {
			const list = repoAny.buildAssetUrls(relPath, manifest);
			if (list.length > 0) return list;
		}
		const single = ctx.repo.buildAssetUrl(relPath, manifest);
		return single ? [single] : [];
	}
	function upsertFontPreload(id, href) {
		document.getElementById(id)?.remove();
		const link = document.createElement("link");
		link.id = id;
		link.rel = "preload";
		link.as = "font";
		link.type = "font/woff2";
		link.crossOrigin = "anonymous";
		link.href = href;
		(document.head ?? document.documentElement).appendChild(link);
	}
	function neutralizeGameFontStyles(head) {
		let removed = 0;
		const styles = head.querySelectorAll?.("style");
		if (!styles) return 0;
		for (const el of Array.from(styles)) {
			if (el.id === FONT_STYLE_ID) continue;
			const css = el.textContent ?? "";
			if (GAME_FONT_CSS_RE.test(css)) {
				el.remove();
				removed += 1;
			}
		}
		return removed;
	}
	function pushFace(rules, family, weight, urls) {
		const srcList = urls.map((u) => `url("${u}") format("woff2")`).join(",\n    ");
		rules.push(`
@font-face {
  font-family: "${family}";
  font-weight: ${weight};
  font-display: swap;
  src: ${srcList};
}`);
	}
	var REGULAR_WARMUP_QUERIES = ["400 16px \"UDKakugo_SmallPr6-B\"", "400 16px \"UDKakugoSmallPr6-B\""];
	var BOLD_WARMUP_QUERIES = [
		"700 16px \"UDKakugo_SmallPr6-B\"",
		"700 16px \"UDKakugoSmallPr6-B\"",
		"400 16px \"HummingStd-E\"",
		"700 16px \"HummingStd-E\"",
		"400 16px \"UDKakugo_SmallPr6-E\"",
		"700 16px \"UDKakugo_SmallPr6-E\""
	];
	function rotateRetryUrls(urls, attempt) {
		if (urls.length === 0) return [];
		if (attempt <= 0) return [...urls];
		const shift = attempt % urls.length;
		return [...urls.slice(shift), ...urls.slice(0, shift)].map((u) => `${u}${u.includes("?") ? "&" : "?"}r=${attempt}`);
	}
	function dispatchFontsReady(markAllReady) {
		if (typeof window === "undefined") return;
		if (markAllReady) window.__SCZH_FONTS_READY__ = true;
		if (typeof CustomEvent === "function") window.dispatchEvent(new CustomEvent(SCZH_FONTS_READY_EVENT));
	}
	function didGroupSucceed(results) {
		for (const r of results) {
			if (r.status !== "fulfilled") continue;
			if (Array.isArray(r.value)) {
				if (r.value.some((face) => face && typeof face === "object" && face.status === "error")) continue;
			}
			return true;
		}
		return false;
	}
	function scheduleFontWarmup(fontsApi, rebuildStyleForRetry, attempt = 0) {
		const regPromises = REGULAR_WARMUP_QUERIES.map((q) => fontsApi.load(q, FONT_VERIFY_SAMPLE));
		const boldPromises = BOLD_WARMUP_QUERIES.map((q) => fontsApi.load(q, FONT_VERIFY_SAMPLE));
		Promise.all([Promise.allSettled(regPromises), Promise.allSettled(boldPromises)]).then(([regResults, boldResults]) => {
			const regOk = didGroupSucceed(regResults);
			const boldOk = didGroupSucceed(boldResults);
			if (regOk && boldOk) {
				dispatchFontsReady(true);
				return;
			}
			if (regOk || boldOk) dispatchFontsReady(false);
			const nextDelay = FONT_RETRY_DELAYS_MS[attempt];
			if (typeof nextDelay === "number" && typeof setTimeout === "function") setTimeout(() => {
				rebuildStyleForRetry(attempt + 1);
				scheduleFontWarmup(fontsApi, rebuildStyleForRetry, attempt + 1);
			}, nextDelay);
			else if (regOk || boldOk) dispatchFontsReady(true);
		});
	}
	async function installFontHook(ctx) {
		if (typeof document === "undefined") {
			ctx.diag.setHook("font", "notFound", "DOM unavailable");
			return {
				name: "font",
				status: "notFound",
				detail: "DOM unavailable"
			};
		}
		try {
			const { manifest } = await ctx.repo.getManifest();
			const initialHeitiUrls = resolveAssetUrls(ctx, "data/font/heiti.woff2", manifest);
			const initialYuantiUrls = resolveAssetUrls(ctx, "data/font/yuanti.woff2", manifest);
			if (initialHeitiUrls.length === 0 && initialYuantiUrls.length === 0) {
				ctx.diag.setHook("font", "notFound", "font assets missing in manifest");
				return {
					name: "font",
					status: "notFound",
					detail: "font assets missing in manifest"
				};
			}
			const head = document.head ?? document.documentElement;
			let currentStyle = null;
			const mountFontStyle = (attempt) => {
				const freshHeiti = resolveAssetUrls(ctx, "data/font/heiti.woff2", manifest);
				const freshYuanti = resolveAssetUrls(ctx, "data/font/yuanti.woff2", manifest);
				const heitiUrls = rotateRetryUrls(freshHeiti.length > 0 ? freshHeiti : initialHeitiUrls, attempt);
				const yuantiUrls = rotateRetryUrls(freshYuanti.length > 0 ? freshYuanti : initialYuantiUrls, attempt);
				const rules = [];
				const regularUrls = heitiUrls.length > 0 ? heitiUrls : yuantiUrls;
				const boldUrls = yuantiUrls.length > 0 ? yuantiUrls : heitiUrls;
				if (heitiUrls[0]) upsertFontPreload(`${FONT_PRELOAD_PREFIX}heiti`, heitiUrls[0]);
				if (yuantiUrls[0]) upsertFontPreload(`${FONT_PRELOAD_PREFIX}yuanti`, yuantiUrls[0]);
				for (const family of ["UDKakugo_SmallPr6-B", "UDKakugoSmallPr6-B"]) {
					pushFace(rules, family, 400, regularUrls);
					pushFace(rules, family, 700, boldUrls);
				}
				for (const family of ["HummingStd-E", "UDKakugo_SmallPr6-E"]) {
					pushFace(rules, family, 400, boldUrls);
					pushFace(rules, family, 700, boldUrls);
				}
				neutralizeGameFontStyles(head);
				document.getElementById(FONT_STYLE_ID)?.remove();
				const style = document.createElement("style");
				style.id = FONT_STYLE_ID;
				style.textContent = rules.join("\n");
				head.appendChild(style);
				currentStyle = style;
			};
			mountFontStyle(0);
			if (typeof MutationObserver === "function" && head) new MutationObserver(() => {
				if (neutralizeGameFontStyles(head) > 0 && currentStyle && currentStyle.parentNode === head && head.lastChild !== currentStyle) head.appendChild(currentStyle);
			}).observe(head, { childList: true });
			const fontsApi = document.fonts;
			if (fontsApi && typeof fontsApi.load === "function") scheduleFontWarmup(fontsApi, mountFontStyle, 0);
			const detail = [initialHeitiUrls.length > 0 ? "heiti" : "", initialYuantiUrls.length > 0 ? "yuanti" : ""].filter(Boolean).join("+");
			ctx.diag.setHook("font", "ok", detail);
			return {
				name: "font",
				status: "ok",
				detail
			};
		} catch (err) {
			ctx.diag.recordError("font", err);
			ctx.diag.setHook("font", "failed", err instanceof Error ? err.message : String(err));
			return {
				name: "font",
				status: "failed",
				detail: String(err)
			};
		}
	}
	function mergePhrasesInto(target, phraseMap) {
		let count = 0;
		for (const [key, val] of phraseMap) {
			target[key] = val;
			count += 1;
		}
		return count;
	}
	async function installPhraseHook(ctx) {
		const mod = ctx.modules.PHRASE?.value;
		if (!mod || typeof mod.init !== "function" && !mod._polyglot) {
			ctx.diag.setHook("phrase", "notFound", "PHRASE module unavailable");
			return {
				name: "phrase",
				status: "notFound",
				detail: "PHRASE module unavailable"
			};
		}
		let phraseMap = new Map();
		let retrying = false;
		const schedulePhraseRetry = () => {
			if (retrying || phraseMap.size > 0) return;
			retrying = true;
			ctx.repo.getPhraseMap().then((loaded) => {
				if (loaded.size > 0) {
					phraseMap = loaded;
					if (mod._polyglot?.phrases) {
						const applied = mergePhrasesInto(mod._polyglot.phrases, phraseMap);
						ctx.diag.setHook("phrase", "ok", `${applied} entries applied (recovered)`);
					}
				}
			}).catch(() => void 0).finally(() => {
				retrying = false;
			});
		};
		if (typeof mod.init === "function") {
			const origInit = mod.init;
			mod.init = function(phrases, ...rest) {
				if (phrases && typeof phrases === "object") {
					if (phraseMap.size > 0) {
						const merged = { ...phrases };
						const count = mergePhrasesInto(merged, phraseMap);
						ctx.diag.setHook("phrase", "ok", `${count} entries injected on init`);
						return origInit.call(this, merged, ...rest);
					}
					const result = origInit.call(this, phrases, ...rest);
					schedulePhraseRetry();
					return result;
				}
				return origInit.call(this, phrases, ...rest);
			};
		}
		try {
			phraseMap = await ctx.repo.getPhraseMap();
			if (phraseMap.size === 0) {
				ctx.diag.setHook("phrase", "ok", "0 entries (waiting for retry)");
				return {
					name: "phrase",
					status: "ok",
					detail: "0 entries (waiting for retry)"
				};
			}
			let applied = 0;
			if (mod._polyglot?.phrases) applied = mergePhrasesInto(mod._polyglot.phrases, phraseMap);
			const detail = applied > 0 ? `${applied} entries applied` : `armed (${phraseMap.size} entries waiting for init)`;
			ctx.diag.setHook("phrase", "ok", detail);
			return {
				name: "phrase",
				status: "ok",
				detail
			};
		} catch (err) {
			ctx.diag.recordError("phrase", err);
			ctx.diag.setHook("phrase", "failed", err instanceof Error ? err.message : String(err));
			return {
				name: "phrase",
				status: "failed",
				detail: String(err)
			};
		}
	}
	var DEFAULT_IMAGE_HEDGE_DELAY_MS = 2500;
	var DEFAULT_IMAGE_TOTAL_TIMEOUT_MS = 6500;
	function resolveCandidateAssetUrls(repo, relPath, manifest) {
		const repoAny = repo;
		if (typeof repoAny.buildAssetUrls === "function") {
			const urls = repoAny.buildAssetUrls(relPath, manifest);
			if (urls.length > 0) return urls;
		}
		const single = repo.buildAssetUrl(relPath, manifest);
		return single ? [single] : [];
	}
	function probeImageWithHedge(urls, options = {}) {
		if (urls.length === 0 || typeof Image !== "function") return Promise.resolve(urls[0] ?? null);
		const hedgeDelayMs = options.hedgeDelayMs ?? DEFAULT_IMAGE_HEDGE_DELAY_MS;
		const totalTimeoutMs = options.totalTimeoutMs ?? DEFAULT_IMAGE_TOTAL_TIMEOUT_MS;
		return new Promise((resolve) => {
			let settled = false;
			let remaining = urls.length;
			let nextIdx = 0;
			let hedgeTimer = null;
			let totalTimer = null;
			const activeImages = [];
			const launchedUrls = [];
			const cleanup = () => {
				if (hedgeTimer !== null) {
					clearTimeout(hedgeTimer);
					hedgeTimer = null;
				}
				if (totalTimer !== null) {
					clearTimeout(totalTimer);
					totalTimer = null;
				}
				for (const img of activeImages) {
					img.onload = null;
					img.onerror = null;
				}
				activeImages.length = 0;
			};
			const finish = (winner) => {
				if (settled) return;
				settled = true;
				cleanup();
				resolve(winner);
			};
			const scheduleNext = () => {
				if (hedgeTimer !== null) {
					clearTimeout(hedgeTimer);
					hedgeTimer = null;
				}
				if (settled || nextIdx >= urls.length) return;
				hedgeTimer = setTimeout(() => {
					hedgeTimer = null;
					launchNext();
				}, hedgeDelayMs);
			};
			const launchNext = () => {
				if (settled || nextIdx >= urls.length) return;
				const url = urls[nextIdx++];
				launchedUrls.push(url);
				if (nextIdx < urls.length) scheduleNext();
				try {
					const img = new Image();
					activeImages.push(img);
					img.crossOrigin = "anonymous";
					img.onload = () => finish(url);
					img.onerror = () => {
						options.onMirrorFail?.(url);
						remaining -= 1;
						if (settled) return;
						if (remaining <= 0) {
							finish(null);
							return;
						}
						if (nextIdx < urls.length) {
							if (hedgeTimer !== null) {
								clearTimeout(hedgeTimer);
								hedgeTimer = null;
							}
							launchNext();
						}
					};
					img.src = url;
				} catch {
					remaining -= 1;
					if (remaining <= 0) finish(null);
					else launchNext();
				}
			};
			totalTimer = setTimeout(() => {
				totalTimer = null;
				if (!settled) {
					for (const u of launchedUrls) options.onMirrorFail?.(u);
					finish(null);
				}
			}, totalTimeoutMs);
			launchNext();
		});
	}
	async function installResourceHook(ctx, options = {}) {
		const ezg = ctx.modules.AOBA?.value;
		const proto = ezg?.loaders?.Resource?.prototype;
		const loaderProto = ezg?.loaders?.Loader?.prototype;
		if (!proto || typeof proto._loadElement !== "function") {
			ctx.diag.setHook("resource", "notFound", "Resource.prototype._loadElement unavailable");
			return {
				name: "resource",
				status: "notFound",
				detail: "Resource.prototype._loadElement unavailable"
			};
		}
		let manifest = null;
		let imageMap = new Map();
		let pictureMap = new Map();
		const webp = ctx.modules.WEBP?.value;
		const origLoadElement = proto._loadElement;
		const wrappedLoadElement = function(type) {
			try {
				if (type === "image" && manifest && typeof this.name === "string" && typeof this.url === "string") {
					let targetRelPath = null;
					const rule = imageMap.get(this.name);
					if (rule && this.url.endsWith(`v=${rule.version}`)) {
						let relPath = `data/image/${rule.url}`;
						if (webp?.isSupportedWebP?.() && !rule.url.startsWith("tips/") && webp.toWebPUrl) {
							const webpPath = webp.toWebPUrl(relPath);
							if (manifest.files[webpPath]) relPath = webpPath;
						}
						targetRelPath = relPath;
					} else if (rule) ctx.diag.recordResourceMismatch({
						name: this.name,
						expectedVersion: rule.version,
						actualUrl: this.url
					});
					else if (this.name.startsWith("images/")) {
						const picRel = this.name.slice(7);
						if (pictureMap.has(picRel)) targetRelPath = `data/picture/${picRel}`;
					}
					if (targetRelPath) {
						const candidates = resolveCandidateAssetUrls(ctx.repo, targetRelPath, manifest);
						if (candidates.length > 0) {
							if (typeof Image === "function") {
								const origUrl = this.url;
								const origCrossOrigin = this.crossOrigin;
								const resourceName = this.name;
								probeImageWithHedge(candidates, {
									hedgeDelayMs: options.hedgeDelayMs,
									totalTimeoutMs: options.totalTimeoutMs,
									onMirrorFail: (failedUrl) => ctx.repo.reportSourceFailure(failedUrl)
								}).then((winnerUrl) => {
									if (this.isComplete || this.error) return;
									if (winnerUrl) {
										ctx.repo.reportSourceSuccess(winnerUrl);
										this.url = winnerUrl;
										this.crossOrigin = "anonymous";
										ctx.diag.recordResourceReplaced();
									} else {
										this.url = origUrl;
										this.crossOrigin = origCrossOrigin;
										ctx.diag.recordError("resource", new Error(`Mirror timeout/failure, fell back to official UI asset: ${resourceName}`));
									}
									origLoadElement.call(this, type);
								});
								return;
							}
							this.url = candidates[0];
							this.crossOrigin = "anonymous";
							ctx.diag.recordResourceReplaced();
						}
					}
				}
			} catch (err) {
				ctx.diag.recordError("resource", err);
			}
			return origLoadElement.call(this, type);
		};
		let mode;
		try {
			const desc = Object.getOwnPropertyDescriptor(proto, "_loadElement");
			if (!Object.isFrozen(proto) && (!desc || desc.writable || desc.configurable)) {
				proto._loadElement = wrappedLoadElement;
				mode = "proto";
			} else if (loaderProto && typeof loaderProto._loadResource === "function") {
				const origLoadResource = loaderProto._loadResource;
				loaderProto._loadResource = function(resource, dequeue) {
					if (resource && typeof resource === "object" && !resource.__sczhWrapped) try {
						Object.defineProperty(resource, "_loadElement", {
							configurable: true,
							writable: true,
							value: wrappedLoadElement
						});
						resource.__sczhWrapped = true;
					} catch {}
					return origLoadResource.call(this, resource, dequeue);
				};
				mode = "loader-instance";
			} else throw new Error("Resource.prototype is frozen and Loader.prototype._loadResource unavailable");
		} catch (err) {
			ctx.diag.recordError("resource", err);
			ctx.diag.setHook("resource", "failed", err instanceof Error ? err.message : String(err));
			return {
				name: "resource",
				status: "failed",
				detail: String(err)
			};
		}
		try {
			const [loadedManifest, loadedImages, loadedPictures] = await Promise.all([
				ctx.repo.getManifest(),
				ctx.repo.getImageMap(),
				ctx.repo.getPictureMap()
			]);
			manifest = loadedManifest.manifest;
			imageMap = loadedImages;
			pictureMap = loadedPictures;
			const detail = `mode=${mode}, images=${imageMap.size}, pictures=${pictureMap.size}`;
			ctx.diag.setHook("resource", "ok", detail);
			return {
				name: "resource",
				status: "ok",
				detail
			};
		} catch (err) {
			ctx.diag.recordError("resource", err);
			ctx.diag.setHook("resource", "failed", err instanceof Error ? err.message : String(err));
			return {
				name: "resource",
				status: "failed",
				detail: String(err)
			};
		}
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
	function isMypageVoiceJsonPath(rawPath) {
		return /(?:^|\/)(?:mypage_comments|mypage_conversations)\.json(?:\?|$)/i.test(rawPath);
	}
	function collectCommentNodes(root, out, seen = new Set(), depth = 0) {
		if (!root || typeof root !== "object" || depth > 6 || seen.has(root)) return;
		seen.add(root);
		if (Array.isArray(root)) {
			for (const item of root) collectCommentNodes(item, out, seen, depth + 1);
			return;
		}
		const rec = root;
		if (typeof rec.comment === "string" && rec.comment.trim()) out.push(rec);
		for (const val of Object.values(rec)) if (val && typeof val === "object") collectCommentNodes(val, out, seen, depth + 1);
	}
	var STORY_HINTS_STORAGE_KEY = "sczh:storyHints";
	function readStoryHintsFlag(storage) {
		try {
			return (storage ?? (typeof localStorage !== "undefined" ? localStorage : void 0))?.getItem(STORY_HINTS_STORAGE_KEY) === "on";
		} catch {
			return false;
		}
	}
	function toggleStoryHintsFlag(storage) {
		const next = !readStoryHintsFlag(storage);
		try {
			(storage ?? (typeof localStorage !== "undefined" ? localStorage : void 0))?.setItem(STORY_HINTS_STORAGE_KEY, next ? "on" : "off");
		} catch {}
		return next;
	}
	function installStoryHook(ctx) {
		const mod = ctx.modules.SCENARIO?.value;
		if (!mod || typeof mod.load !== "function") {
			ctx.diag.setHook("story", "notFound", "SCENARIO.load unavailable");
			return {
				name: "story",
				status: "notFound",
				detail: "SCENARIO.load unavailable"
			};
		}
		const origLoad = mod.load;
		const shouldShowHints = () => typeof ctx.showStoryHints === "function" ? ctx.showStoryHints() : ctx.showStoryHints ?? false;
		mod.load = async function(rawPath, ...rest) {
			const res = await origLoad.call(this, rawPath, ...rest);
			if (typeof rawPath !== "string" || !Array.isArray(res)) return res;
			if (isMypageVoiceJsonPath(rawPath)) {
				try {
					const [typeTextMap, commMap, compactVoiceMap, nameMap, idolNameMap] = await Promise.all([
						ctx.repo.getTypeTextMap(),
						ctx.repo.getCommStoryMap(),
						ctx.repo.getCompactVoiceMap(),
						ctx.repo.getNameMap(),
						ctx.repo.getIdolNameMap()
					]);
					const spMap = new Map(nameMap);
					for (const [k, v] of idolNameMap) {
						const pk = k.split(/\s+/);
						const pv = v.split(/\s+/);
						if (pk.length === 2 && pv.length === 2 && pk[1] && !spMap.has(pk[1])) spMap.set(pk[1], pv[1]);
					}
					const nodes = [];
					collectCommentNodes(res, nodes);
					const missedNodes = [];
					for (const rec of nodes) {
						const raw = rec.comment;
						const norm = normalizeLookupText(raw);
						const compact = norm.replace(/[\s\u3000]+/g, "");
						const hit = typeTextMap.get(norm) ?? commMap.get(norm) ?? compactVoiceMap.get(compact);
						if (hit) rec.comment = hit;
						else {
							ctx.editor.recordUntranslatedVoice(raw);
							missedNodes.push({
								rec,
								norm
							});
						}
						if (typeof rec.speakerName === "string" && rec.speakerName.trim()) rec.speakerName = translateSpeaker(rec.speakerName, spMap);
					}
					if (missedNodes.length > 0 && ctx.translator?.isVoiceTranslationEnabled()) try {
						const mtMap = await ctx.translator.translateVoices(missedNodes.map((m) => m.norm), { budgetMs: 2500 });
						for (const { rec, norm } of missedNodes) {
							const trans = mtMap.get(norm);
							if (trans) rec.comment = trans;
						}
					} catch (mtErr) {
						ctx.diag.recordError("mt:voice", mtErr);
					}
				} catch (err) {
					ctx.diag.recordError("story:voice", err);
				}
				return res;
			}
			if (!isStoryPath(rawPath)) return res;
			const logicalPath = normalizeStoryPath(rawPath);
			try {
				const items = res;
				const preview = ctx.editor.getPreview(logicalPath);
				const [story, commMap, nameMap] = await Promise.all([
					preview ? Promise.resolve(preview) : ctx.repo.getStory(logicalPath),
					ctx.repo.getCommStoryMap(),
					ctx.repo.getNameMap()
				]);
				ctx.editor.recordLoadedStory(logicalPath, items, Boolean(story));
				ctx.bilingual?.beginStory();
				const stats = applyStoryTranslation(items, {
					story,
					commMap,
					nameMap,
					tagMarker: "‌",
					onLineMatched: (jp, zh, speaker) => {
						ctx.bilingual?.registerPair(jp, zh, speaker);
					}
				});
				let translatorLabel = story ? story.translator || (preview ? "本地预览" : "社区译者") : "暂无译文";
				let isAI = Boolean(story?.isAI);
				let matchedTotal = stats.matchedLines + stats.matchedSelects;
				const totalAll = stats.totalLines + stats.totalSelects;
				let coveragePct = stats.coveragePct;
				const showHints = shouldShowHints();
				if (!story && !preview && ctx.translator?.isStoryTranslationEnabled()) {
					if (showHints) showToast("正在实时机翻本段剧情，请稍候...", {
						variant: "info",
						durationMs: 2500
					});
					try {
						const mt = await ctx.translator.translateStory(logicalPath, items);
						if (mt && (mt.texts.size > 0 || mt.selects.size > 0)) {
							let mtCount = 0;
							for (const [idx, trans] of mt.texts) {
								const target = items[idx];
								if (target && typeof target.text === "string" && !target.text.startsWith("‌")) {
									ctx.bilingual?.registerPair(target.text, trans, typeof target.speaker === "string" ? target.speaker : void 0);
									target.text = `‌${trans}`;
									mtCount += 1;
								}
							}
							for (const [idx, trans] of mt.selects) {
								const target = items[idx];
								if (target && typeof target.select === "string") {
									target.select = trans;
									mtCount += 1;
								}
							}
							matchedTotal = Math.min(totalAll, matchedTotal + mtCount);
							coveragePct = totalAll > 0 ? Math.round(matchedTotal / totalAll * 100) : 100;
							translatorLabel = `实时机翻(${mt.engineLabel})`;
							isAI = true;
							if (showHints) {
								const suffix = mt.fromCache ? "（本地缓存）" : mt.usedFallback ? "（已降级至免费保底）" : "";
								showToast(`本段剧情由 ${translatorLabel} 提供${suffix}`, {
									variant: "ai",
									durationMs: 4e3
								});
							}
						}
					} catch (mtErr) {
						ctx.diag.recordError("mt:story", mtErr);
						if (showHints) showToast(`实时机翻失败：${mtErr instanceof Error ? mtErr.message : String(mtErr)}`, {
							variant: "warn",
							durationMs: 4500
						});
					}
				} else if (showHints) {
					if (preview) showToast(`正在预览本地剧情译文：${logicalPath}`, {
						variant: "info",
						durationMs: 3e3
					});
					else if (story?.isAI) showToast(`本段剧情由 ${story.translator} 提供机翻`, {
						variant: "ai",
						durationMs: 4500
					});
					else if (!story) showToast(`该剧情暂无中文译文（可在菜单中开启实时机翻或导出 CSV）`, {
						variant: "warn",
						durationMs: 3500
					});
				}
				ctx.diag.setLastStory({
					path: logicalPath,
					translator: translatorLabel,
					isAI,
					totalLines: totalAll,
					matchedLines: matchedTotal,
					coveragePct,
					updatedAt: new Date().toISOString()
				});
			} catch (err) {
				ctx.diag.recordError("story", err);
			}
			return res;
		};
		ctx.diag.setHook("story", "ok", `SCENARIO#${ctx.modules.SCENARIO.id}`);
		return {
			name: "story",
			status: "ok",
			detail: `SCENARIO#${ctx.modules.SCENARIO.id}`
		};
	}
	var sharedMeasureCtx;
	function getMeasureContext() {
		if (sharedMeasureCtx !== void 0) return sharedMeasureCtx;
		if (typeof document === "undefined") {
			sharedMeasureCtx = null;
			return null;
		}
		try {
			sharedMeasureCtx = document.createElement("canvas").getContext("2d");
		} catch {
			sharedMeasureCtx = null;
		}
		return sharedMeasureCtx;
	}
	function measureWithFont(text, fontSize, fontFamily) {
		const ctx2d = getMeasureContext();
		if (!ctx2d) return estimateTextWidth(text, fontSize);
		try {
			ctx2d.font = `${fontSize}px ${fontFamily}`;
			const w = ctx2d.measureText(text).width;
			return Number.isFinite(w) && w > 0 ? w : estimateTextWidth(text, fontSize);
		} catch {
			return estimateTextWidth(text, fontSize);
		}
	}
	function parseNumericFontSize(val, fallback = 24) {
		if (typeof val === "number" && Number.isFinite(val) && val > 0) return val;
		if (typeof val === "string") {
			const m = val.match(/(\d+(?:\.\d+)?)/);
			if (m) {
				const n = Number(m[1]);
				if (Number.isFinite(n) && n > 0) return n;
			}
		}
		return fallback;
	}
	function getFontFamilyString(val) {
		if (Array.isArray(val) && val.length > 0) return val.join(", ");
		if (typeof val === "string" && val.trim()) return val;
		return "\"HummingStd-E\", \"UDKakugo_SmallPr6-B\", \"Microsoft YaHei\", sans-serif";
	}
	function getObjY(obj) {
		if (typeof obj.y === "number" && Number.isFinite(obj.y)) return obj.y;
		if (obj.position && typeof obj.position.y === "number") return obj.position.y;
		return 0;
	}
	function setObjY(obj, y) {
		if (typeof obj.y === "number") obj.y = y;
		else if (obj.position && typeof obj.position.y === "number") obj.position.y = y;
	}
	function getObjX(obj) {
		if (typeof obj.x === "number" && Number.isFinite(obj.x)) return obj.x;
		if (obj.position && typeof obj.position.x === "number") return obj.position.x;
		return 0;
	}
	function setObjX(obj, x) {
		if (typeof obj.x === "number") obj.x = x;
		else if (obj.position && typeof obj.position.x === "number") obj.position.x = x;
	}
	function isDisplayObjectVisible(obj) {
		let cur = obj;
		let hops = 0;
		while (cur && hops < 12) {
			if (cur.destroyed) return false;
			if (cur.visible === false || cur.worldVisible === false) return false;
			if (typeof cur.alpha === "number" && cur.alpha <= .05) return false;
			cur = cur.parent;
			hops += 1;
		}
		return Boolean(obj);
	}
	async function installTextHook(ctx) {
		const ezg = ctx.modules.AOBA?.value;
		const TextCtor = ezg?.Text;
		const proto = TextCtor?.prototype;
		if (!proto || !TextCtor) {
			ctx.diag.setHook("text", "notFound", "ezg.Text.prototype unavailable");
			return {
				name: "text",
				status: "notFound",
				detail: "ezg.Text.prototype unavailable"
			};
		}
		try {
			const matcher = new PixiTextMatcher();
			let wrappedCount = 0;
			let dictsLoaded = false;
			const preDictRefs = [];
			const trackedPreDict = new WeakSet();
			let origUpdateTextRef = null;
			const baseStateMap = new WeakMap();
			const auxTextMap = new WeakMap();
			const auxObjects = new WeakSet();
			const inBoxSessionMap = new WeakMap();
			let activeBilingual = null;
			let visWatchTimer = null;
			let hiddenConsecutiveTicks = 0;
			let inBilingualSync = false;
			let inTypeTextCall = false;
			let observedMainMsPerChar = 58;
			let lastSampleTarget = null;
			let lastSampleLen = 0;
			let lastSampleAt = 0;
			const recordMainTypingStep = (target, mainCharLen) => {
				const now = Date.now();
				if (lastSampleTarget === target && mainCharLen > lastSampleLen && mainCharLen - lastSampleLen <= 4) {
					const dt = now - lastSampleAt;
					const deltaChars = mainCharLen - lastSampleLen;
					if (dt >= 12 && dt <= 350) {
						const sampleMsPerChar = Math.min(160, Math.max(12, dt / deltaChars));
						observedMainMsPerChar = observedMainMsPerChar * .72 + sampleMsPerChar * .28;
					}
				}
				lastSampleTarget = target;
				lastSampleLen = mainCharLen;
				lastSampleAt = now;
			};
			const stopSessionTimer = (session) => {
				if (session?.timer) {
					clearInterval(session.timer);
					session.timer = null;
				}
			};
			const clearTargetSession = (target) => {
				const existing = inBoxSessionMap.get(target);
				if (existing) {
					stopSessionTimer(existing);
					inBoxSessionMap.delete(target);
				}
			};
			const writeAuxText = (aux, text) => {
				const tagged = `‌${text}`;
				if ("text" in aux) {
					if (aux.text !== tagged) aux.text = tagged;
				} else if (aux._text !== tagged) aux._text = tagged;
			};
			let burstWindowStart = 0;
			const burstTargets = new Set();
			const burstTexts = new Set();
			const isLogBurst = (target, pairZh) => {
				const now = Date.now();
				if (now - burstWindowStart > 80) {
					burstWindowStart = now;
					burstTargets.clear();
					burstTexts.clear();
				}
				burstTargets.add(target);
				burstTexts.add(pairZh);
				return burstTargets.size >= 3 && burstTexts.size >= 3;
			};
			const ensureBaseState = (target) => {
				let saved = baseStateMap.get(target);
				if (!saved) {
					const fontSize = parseNumericFontSize(target.style?.fontSize, 24);
					const hasLineHeight = typeof target.style?.lineHeight === "number" && target.style.lineHeight > 0;
					saved = {
						fontSize,
						lineHeight: hasLineHeight ? target.style.lineHeight : Math.round(fontSize * 1.38),
						hasLineHeight,
						wordWrap: target.style?.wordWrap,
						wordWrapWidth: target.style?.wordWrapWidth,
						y: getObjY(target)
					};
					baseStateMap.set(target, saved);
				}
				return saved;
			};
			const restoreBaseStyle = (target) => {
				clearTargetSession(target);
				const saved = baseStateMap.get(target);
				if (saved) {
					if (target.style) {
						target.style.fontSize = saved.fontSize;
						if (saved.hasLineHeight) target.style.lineHeight = saved.lineHeight;
						else delete target.style.lineHeight;
					}
					setObjY(target, saved.y);
				}
				const aux = auxTextMap.get(target);
				if (aux) aux.visible = false;
			};
			const stopVisWatcher = () => {
				hiddenConsecutiveTicks = 0;
				if (visWatchTimer) {
					clearInterval(visWatchTimer);
					visWatchTimer = null;
				}
			};
			const hideAllBilingualVisuals = () => {
				if (activeBilingual) {
					clearTargetSession(activeBilingual.target);
					const aux = auxTextMap.get(activeBilingual.target);
					if (aux) aux.visible = false;
				}
				ctx.bilingualOverlay?.hide();
			};
			const startVisWatcher = () => {
				hiddenConsecutiveTicks = 0;
				if (visWatchTimer || typeof setInterval === "undefined") return;
				visWatchTimer = setInterval(() => {
					if (!activeBilingual) {
						stopVisWatcher();
						return;
					}
					const { target } = activeBilingual;
					const visible = isDisplayObjectVisible(target);
					const hasContent = typeof target._text === "string" ? target._text.trim().length > 0 : typeof target.text === "string" ? target.text.trim().length > 0 : true;
					const cfg = ctx.bilingual?.getConfig();
					if (!cfg || cfg.mode === "off" || target.destroyed) {
						hideAllBilingualVisuals();
						activeBilingual = null;
						stopVisWatcher();
						return;
					}
					if (!visible || !hasContent) {
						hiddenConsecutiveTicks += 1;
						if (hiddenConsecutiveTicks >= 2) {
							hideAllBilingualVisuals();
							if (!hasContent) {
								activeBilingual = null;
								stopVisWatcher();
							}
						}
						return;
					}
					hiddenConsecutiveTicks = 0;
					if (cfg.mode === "in-box") {
						const aux = auxTextMap.get(target);
						if (aux) {
							aux.visible = true;
							if (typeof target.alpha === "number") aux.alpha = target.alpha;
						}
					} else ctx.bilingualOverlay?.syncPosition();
				}, 120);
			};
			const sliceByRatio = (full, ratio) => {
				if (ratio >= .995) return full;
				if (ratio <= 0) return "";
				const chars = Array.from(full);
				const count = Math.max(1, Math.min(chars.length, Math.ceil(chars.length * ratio)));
				return chars.slice(0, count).join("");
			};
			const resolveInBoxIntervalMs = (session, cfg) => {
				if (cfg.syncDurationToMain) return computeScaledTypewriterIntervalMs({
					mainText: session.fullCn,
					secondaryText: session.fullJp,
					mainMsPerChar: observedMainMsPerChar,
					fallbackCps: cfg.typewriterCps
				});
				return getTypewriterIntervalMs(cfg.typewriterCps);
			};
			const startSessionTypewriter = (target, session, auxRef, cfg) => {
				if (session.timer || session.revealedJp >= session.jpChars.length || typeof setInterval === "undefined") return;
				session.timer = setInterval(() => {
					if (inBoxSessionMap.get(target) !== session || auxRef.destroyed || target.destroyed) {
						stopSessionTimer(session);
						return;
					}
					session.revealedJp += 1;
					const nextSlice = session.revealedJp >= session.jpChars.length ? session.fullJp : session.jpChars.slice(0, session.revealedJp).join("");
					writeAuxText(auxRef, nextSlice);
					if (session.revealedJp >= session.jpChars.length) stopSessionTimer(session);
				}, resolveInBoxIntervalMs(session, cfg));
			};
			const applyInBoxRender = (target, pair, cfg, options = {}) => {
				const pairKey = `${pair.jp}\0${pair.zh}`;
				const base = ensureBaseState(target);
				const existing = inBoxSessionMap.get(target);
				if (!options.forceReset && existing && existing.pairKey === pairKey) {
					if (target.style) {
						if (target.style.fontSize !== existing.cnFontSize) target.style.fontSize = existing.cnFontSize;
						if (target.style.lineHeight !== existing.cnLineHeight) target.style.lineHeight = existing.cnLineHeight;
					}
					const desiredY = base.y + existing.cnOffsetY;
					if (getObjY(target) !== desiredY) setObjY(target, desiredY);
					const curLen = options.mainCharLen ?? 0;
					const fullCnChars = Array.from(existing.fullCn).length;
					const aux = auxTextMap.get(target);
					if (curLen >= fullCnChars && curLen - existing.lastMainLen >= 6 && existing.revealedJp < existing.jpChars.length) {
						stopSessionTimer(existing);
						existing.revealedJp = existing.jpChars.length;
						if (aux && !aux.destroyed) writeAuxText(aux, existing.fullJp);
					} else if (existing.revealedJp < existing.jpChars.length && !existing.timer && aux && !aux.destroyed) startSessionTypewriter(target, existing, aux, cfg);
					existing.lastMainLen = Math.max(existing.lastMainLen, curLen);
					return `‌${existing.fullCn}`;
				}
				clearTargetSession(target);
				const fontFamily = getFontFamilyString(target.style?.fontFamily);
				const maxWidth = typeof base.wordWrapWidth === "number" && base.wordWrapWidth >= 240 ? base.wordWrapWidth : Math.round(base.fontSize * 30);
				const maxHeight = Math.round(base.lineHeight * 3.15);
				const layout = computeInBoxLayout({
					jp: pair.jp,
					cn: pair.zh,
					baseFontSize: base.fontSize,
					baseLineHeight: base.lineHeight,
					maxWidth,
					maxHeight,
					jpScale: cfg.inBoxJpScale,
					cnScale: cfg.inBoxCnScale,
					measureLine: (line, sz) => measureWithFont(line, sz, fontFamily)
				});
				if (target.style) {
					target.style.fontSize = layout.cnFontSize;
					target.style.lineHeight = layout.cnLineHeight;
				}
				setObjY(target, base.y + layout.cnOffsetY);
				let aux = auxTextMap.get(target);
				if ((!aux || aux.destroyed) && target.parent && typeof target.parent.addChild === "function") try {
					aux = new TextCtor("", {
						fontFamily,
						fontSize: layout.jpFontSize,
						lineHeight: layout.jpLineHeight,
						fill: "#5c6f82",
						align: target.style?.align ?? "left"
					});
					target.parent.addChild(aux);
					auxTextMap.set(target, aux);
					auxObjects.add(aux);
				} catch {
					aux = void 0;
				}
				const jpChars = Array.from(layout.jpText);
				const shouldAnimate = Boolean(options.animate) && jpChars.length > 1 && typeof setInterval !== "undefined";
				const initialCount = shouldAnimate ? 1 : jpChars.length;
				const session = {
					pairKey,
					jpChars,
					fullJp: layout.jpText,
					fullCn: layout.cnText,
					cnFontSize: layout.cnFontSize,
					cnLineHeight: layout.cnLineHeight,
					cnOffsetY: layout.cnOffsetY,
					revealedJp: initialCount,
					lastMainLen: options.mainCharLen ?? 0,
					timer: null
				};
				inBoxSessionMap.set(target, session);
				if (aux && !aux.destroyed) {
					if (aux.style) {
						aux.style.fontSize = layout.jpFontSize;
						aux.style.lineHeight = layout.jpLineHeight;
						aux.style.fill = "#5c6f82";
					}
					setObjX(aux, getObjX(target));
					setObjY(aux, base.y + layout.jpOffsetY);
					if (target.anchor && aux.anchor && typeof aux.anchor.set === "function") aux.anchor.set(target.anchor.x ?? 0, target.anchor.y ?? 0);
					writeAuxText(aux, initialCount >= jpChars.length ? layout.jpText : jpChars.slice(0, initialCount).join(""));
					aux.visible = true;
					aux.alpha = typeof target.alpha === "number" ? target.alpha : 1;
					if (shouldAnimate) startSessionTypewriter(target, session, aux, cfg);
				}
				return `‌${layout.cnText}`;
			};
			const setMainTextImmediate = (target, text) => {
				inBilingualSync = true;
				try {
					if ("text" in target) target.text = text;
					else {
						target._text = text;
						target.updateText?.(false);
					}
				} finally {
					inBilingualSync = false;
				}
			};
			ctx.bilingual?.subscribe((cfg) => {
				if (!activeBilingual) {
					if (cfg.mode === "off" || cfg.mode === "in-box") ctx.bilingualOverlay?.hide();
					return;
				}
				const { target, pair } = activeBilingual;
				if (!isDisplayObjectVisible(target)) {
					hideAllBilingualVisuals();
					return;
				}
				if (cfg.mode === "off") {
					restoreBaseStyle(target);
					ctx.bilingualOverlay?.hide();
					setMainTextImmediate(target, `‌${pair.zh}`);
					stopVisWatcher();
				} else if (cfg.mode === "in-box") {
					ctx.bilingualOverlay?.hide();
					const cnDisplay = applyInBoxRender(target, pair, cfg, {
						animate: false,
						forceReset: true
					});
					setMainTextImmediate(target, cnDisplay);
					startVisWatcher();
				} else if (cfg.mode === "float-jp") {
					restoreBaseStyle(target);
					setMainTextImmediate(target, `‌${pair.zh}`);
					ctx.bilingualOverlay?.showPair(pair, false);
					startVisWatcher();
				} else if (cfg.mode === "bottom-cn") {
					restoreBaseStyle(target);
					setMainTextImmediate(target, `‌${pair.jp}`);
					ctx.bilingualOverlay?.showPair(pair, false);
					startVisWatcher();
				}
			});
			if (typeof proto.typeText === "function") {
				const origTypeText = proto.typeText;
				proto.typeText = function(text, ...rest) {
					if (typeof text === "string" && !auxObjects.has(this)) {
						const isStoryTagged = text.startsWith("‌");
						let nextText = isStoryTagged ? text : matcher.translateTypeText(text);
						if (!isStoryTagged && nextText === text && /[\u3040-\u30ff]/.test(text) && text.trim().length >= 4) ctx.editor?.recordUntranslatedVoice(text);
						else if (!isStoryTagged && nextText !== text) ctx.bilingual?.registerPair(text, nextText);
						const bilingual = ctx.bilingual;
						let activePairForType = null;
						let activeCfgForType = null;
						if (bilingual) {
							const cfg = bilingual.getConfig();
							const pair = bilingual.lookup(nextText) ?? bilingual.lookup(text);
							if (pair) {
								activeBilingual = {
									target: this,
									pair
								};
								activePairForType = pair;
								activeCfgForType = cfg;
								if (cfg.mode === "in-box") {
									ctx.bilingualOverlay?.hide();
									const base = ensureBaseState(this);
									const fontFamily = getFontFamilyString(this.style?.fontFamily);
									const maxWidth = typeof base.wordWrapWidth === "number" && base.wordWrapWidth >= 240 ? base.wordWrapWidth : Math.round(base.fontSize * 30);
									nextText = `‌${computeInBoxLayout({
										jp: pair.jp,
										cn: pair.zh,
										baseFontSize: base.fontSize,
										baseLineHeight: base.lineHeight,
										maxWidth,
										maxHeight: Math.round(base.lineHeight * 3.15),
										jpScale: cfg.inBoxJpScale,
										cnScale: cfg.inBoxCnScale,
										measureLine: (line, sz) => measureWithFont(line, sz, fontFamily)
									}).cnText}`;
								} else if (cfg.mode === "float-jp") {
									restoreBaseStyle(this);
									nextText = `‌${pair.zh}`;
								} else if (cfg.mode === "bottom-cn") {
									restoreBaseStyle(this);
									nextText = `‌${pair.jp}`;
								} else {
									restoreBaseStyle(this);
									ctx.bilingualOverlay?.hide();
								}
								if (cfg.mode !== "off") startVisWatcher();
							} else if (activeBilingual?.target === this) {
								restoreBaseStyle(this);
								activeBilingual = null;
								ctx.bilingualOverlay?.hide();
								stopVisWatcher();
							} else if (baseStateMap.has(this)) restoreBaseStyle(this);
						}
						inTypeTextCall = true;
						let result;
						try {
							result = origTypeText.call(this, nextText, ...rest);
						} finally {
							inTypeTextCall = false;
						}
						if (activePairForType && activeCfgForType && activeCfgForType.mode !== "off") {
							const curRaw = typeof this._text === "string" ? this._text : typeof this.text === "string" ? this.text : "";
							const curClean = curRaw.startsWith("‌") ? curRaw.slice(1) : curRaw;
							const fullClean = nextText.startsWith("‌") ? nextText.slice(1) : nextText;
							const isAsyncTypewriter = fullClean.length > 1 && curClean.length < fullClean.length;
							if (activeCfgForType.mode === "in-box") applyInBoxRender(this, activePairForType, activeCfgForType, {
								animate: isAsyncTypewriter,
								forceReset: true,
								mainCharLen: curClean.length
							});
							else if (activeCfgForType.mode === "float-jp" || activeCfgForType.mode === "bottom-cn") ctx.bilingualOverlay?.showPair(activePairForType, isAsyncTypewriter, observedMainMsPerChar);
						}
						return result;
					}
					return origTypeText.call(this, text, ...rest);
				};
				wrappedCount += 1;
			}
			if (typeof proto.updateText === "function") {
				const origUpdateText = proto.updateText;
				origUpdateTextRef = origUpdateText;
				const clearMetricsCache = () => {
					const metricsCache = ezg?.TextMetrics?._fonts;
					if (metricsCache && typeof metricsCache === "object") for (const k of Object.keys(metricsCache)) delete metricsCache[k];
				};
				let fontsReady = typeof window !== "undefined" && Boolean(window.__SCZH_FONTS_READY__);
				const preFontRefs = [];
				const trackedPreFont = new WeakSet();
				if (fontsReady) clearMetricsCache();
				if (typeof window !== "undefined" && !fontsReady && typeof WeakRef === "function") {
					const onFontsReady = () => {
						const allReady = Boolean(window.__SCZH_FONTS_READY__);
						if (allReady) fontsReady = true;
						clearMetricsCache();
						const refs = allReady ? preFontRefs.splice(0, preFontRefs.length) : [...preFontRefs];
						for (const ref of refs) {
							const obj = ref.deref();
							if (!obj || obj.destroyed) continue;
							if (typeof obj._text !== "string" || obj._text.length === 0) continue;
							try {
								obj.dirty = true;
								origUpdateText.call(obj, false);
							} catch {}
						}
					};
					window.addEventListener(SCZH_FONTS_READY_EVENT, onFontsReady);
					if (typeof setTimeout === "function") setTimeout(() => {
						fontsReady = true;
						preFontRefs.length = 0;
						if (typeof window.removeEventListener === "function") window.removeEventListener(SCZH_FONTS_READY_EVENT, onFontsReady);
					}, 6e4);
				}
				proto.updateText = function(respectDirty) {
					if (!fontsReady && typeof WeakRef === "function" && preFontRefs.length < 300 && !trackedPreFont.has(this)) {
						trackedPreFont.add(this);
						preFontRefs.push(new WeakRef(this));
					}
					if (!dictsLoaded && typeof WeakRef === "function" && preDictRefs.length < 200 && !trackedPreDict.has(this)) {
						trackedPreDict.add(this);
						preDictRefs.push(new WeakRef(this));
					}
					if (!inBilingualSync && !auxObjects.has(this) && typeof this._text === "string" && this._text.length > 0) {
						const isStoryTagged = this._text.startsWith("‌");
						const bilingual = ctx.bilingual;
						let handledByBilingual = false;
						if (bilingual && isStoryTagged && !inTypeTextCall && bilingual.size() > 0) {
							const hit = bilingual.lookupWithPrefix(this._text);
							if (hit && !isLogBurst(this, hit.pair.zh)) {
								handledByBilingual = true;
								const { pair, ratio } = hit;
								const cfg = bilingual.getConfig();
								activeBilingual = {
									target: this,
									pair
								};
								const cleanNow = this._text.slice(1);
								const mainCharLen = Array.from(cleanNow).length;
								const isInProgress = ratio < .995;
								if (isInProgress) recordMainTypingStep(this, mainCharLen);
								if (cfg.mode === "in-box") {
									ctx.bilingualOverlay?.hide();
									const fullCn = applyInBoxRender(this, pair, cfg, {
										animate: isInProgress,
										mainCharLen
									}).slice(1);
									this._text = `‌${sliceByRatio(fullCn, ratio)}`;
									startVisWatcher();
								} else if (cfg.mode === "float-jp") {
									restoreBaseStyle(this);
									ctx.bilingualOverlay?.showPair(pair, isInProgress, observedMainMsPerChar);
									startVisWatcher();
								} else if (cfg.mode === "bottom-cn") {
									restoreBaseStyle(this);
									this._text = `‌${sliceByRatio(pair.jp, ratio)}`;
									ctx.bilingualOverlay?.showPair(pair, isInProgress, observedMainMsPerChar);
									startVisWatcher();
								} else restoreBaseStyle(this);
							}
						}
						if (!handledByBilingual && !isStoryTagged) {
							if (baseStateMap.has(this) && this._text.trim().length > 0) restoreBaseStyle(this);
							const translated = matcher.translateStaticText(this._text);
							if (translated !== this._text) this._text = translated;
						}
					}
					return origUpdateText.call(this, respectDirty);
				};
				wrappedCount += 1;
			}
			const [commonMap, typeTextMap, idolNameMap] = await Promise.all([
				ctx.repo.getCommonTextMap(),
				ctx.repo.getTypeTextMap(),
				ctx.repo.getIdolNameMap()
			]);
			const mergedCommon = new Map(commonMap);
			for (const [k, v] of idolNameMap) {
				if (!mergedCommon.has(k)) mergedCommon.set(k, v);
				const compactK = k.replace(/\s+/g, "");
				const compactV = v.replace(/\s+/g, "");
				if (compactK && !mergedCommon.has(compactK)) mergedCommon.set(compactK, compactV);
				const partsK = k.split(/\s+/);
				const partsV = v.split(/\s+/);
				if (partsK.length === 2 && partsV.length === 2 && partsK[1] && !mergedCommon.has(partsK[1])) mergedCommon.set(partsK[1], partsV[1]);
			}
			matcher.setDictionaries(mergedCommon, typeTextMap);
			dictsLoaded = true;
			if (origUpdateTextRef && preDictRefs.length > 0) {
				const refs = preDictRefs.splice(0, preDictRefs.length);
				for (const ref of refs) {
					const obj = ref.deref();
					if (!obj || obj.destroyed || typeof obj._text !== "string" || obj._text.length === 0) continue;
					if (obj._text.startsWith("‌")) continue;
					const translated = matcher.translateStaticText(obj._text);
					if (translated !== obj._text) {
						obj._text = translated;
						obj.dirty = true;
						try {
							origUpdateTextRef.call(obj, false);
						} catch {}
					}
				}
			}
			const detail = `wrapped=${wrappedCount}, common=${commonMap.size}, typeText=${typeTextMap.size}`;
			ctx.diag.setHook("text", "ok", detail);
			return {
				name: "text",
				status: "ok",
				detail
			};
		} catch (err) {
			ctx.diag.recordError("text", err);
			ctx.diag.setHook("text", "failed", err instanceof Error ? err.message : String(err));
			return {
				name: "text",
				status: "failed",
				detail: String(err)
			};
		}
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
	var MT_CONFIG_STORAGE_KEY = "sczh:mt-config:v1";
	var MT_PRESETS = [
		{
			id: "free-google",
			label: "免 Key 免费保底（多源自动防限流）",
			protocol: "free-google",
			defaultBaseUrl: "https://clients5.google.com/translate_a/t",
			defaultModel: "multi-free-nmt",
			requiresKey: false,
			hint: "零配置开箱即用：自动依次尝试 Google Chrome 扩展源 → Google GTX → MyMemory 独立源（防 429 限流，内置 283 角色译名修正）。"
		},
		{
			id: "opencode-go",
			label: "OpenCode Go 套餐（自动带 Session 头）",
			protocol: "openai-compat",
			defaultBaseUrl: "https://opencode.ai/zen/go/v1/chat/completions",
			defaultModel: "deepseek-v4.1-flash",
			requiresKey: true,
			hint: "填入 OpenCode Console 的 Go API Key，脚本会自动附带每次会话唯一的 x-opencode-session 头。"
		},
		{
			id: "gemini",
			label: "Google Gemini（免费层推荐）",
			protocol: "gemini",
			defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta",
			defaultModel: "gemini-2.5-flash",
			requiresKey: true,
			hint: "可在 Google AI Studio 免费申请 API Key，二次元日文语境与角色口癖表现极佳。"
		},
		{
			id: "zhipu",
			label: "智谱 BigModel（国内直连 · 免费模型）",
			protocol: "openai-compat",
			defaultBaseUrl: "https://open.bigmodel.cn/api/paas/v4/chat/completions",
			defaultModel: "glm-4-flash",
			requiresKey: true,
			hint: "国内直连无需代理；glm-4-flash 在智谱开放平台提供免费调用额度，注册领 Key 即可使用。"
		},
		{
			id: "siliconflow",
			label: "硅基流动 SiliconFlow（国内直连）",
			protocol: "openai-compat",
			defaultBaseUrl: "https://api.siliconflow.cn/v1/chat/completions",
			defaultModel: "Qwen/Qwen2.5-7B-Instruct",
			requiresKey: true,
			hint: "国内直连稳定，Qwen2.5-7B-Instruct 等小模型免费/极低成本。"
		},
		{
			id: "deepseek",
			label: "DeepSeek API",
			protocol: "openai-compat",
			defaultBaseUrl: "https://api.deepseek.com/v1/chat/completions",
			defaultModel: "deepseek-chat",
			requiresKey: true,
			hint: "中文文风非常自然，价格极低（约 1 分钱可翻数十篇剧情）。"
		},
		{
			id: "openrouter",
			label: "OpenRouter（支持 :free 免费模型）",
			protocol: "openai-compat",
			defaultBaseUrl: "https://openrouter.ai/api/v1/chat/completions",
			defaultModel: "qwen/qwen3-8b:free",
			requiresKey: true,
			hint: "注册后可用带 :free 后缀的免费模型（模型列表可按需修改）。"
		},
		{
			id: "ollama",
			label: "本地 Ollama（完全免费离线）",
			protocol: "openai-compat",
			defaultBaseUrl: "http://127.0.0.1:11434/v1/chat/completions",
			defaultModel: "qwen2.5:7b",
			requiresKey: false,
			hint: "连接本机 Ollama 服务，完全免费离线且不限速（无需填 API Key）。"
		},
		{
			id: "caiyun",
			label: "彩云小译（自填 Token）",
			protocol: "caiyun",
			defaultBaseUrl: "https://api.interpreter.caiyunai.com/v1/translator",
			defaultModel: "ja2zh",
			requiresKey: true,
			hint: "老版汉化同款极速引擎，需填入自己申请的彩云小译 Token。"
		},
		{
			id: "openai-compat",
			label: "自定义 OpenAI 兼容接口",
			protocol: "openai-compat",
			defaultBaseUrl: "https://api.openai.com/v1/chat/completions",
			defaultModel: "gpt-4o-mini",
			requiresKey: true,
			hint: "支持任意兼容 /v1/chat/completions 的第三方中转站或自建服务。"
		}
	];
	function getMtPreset(id) {
		return MT_PRESETS.find((p) => p.id === id) ?? MT_PRESETS[0];
	}
	function createDefaultMtConfig() {
		const preset = getMtPreset("free-google");
		return {
			enabled: false,
			translateStories: true,
			translateVoices: true,
			fallbackToFree: true,
			provider: preset.id,
			baseUrl: preset.defaultBaseUrl,
			apiKey: "",
			model: preset.defaultModel,
			timeoutMs: 3e4,
			customPrompt: ""
		};
	}
	function loadMtConfig() {
		const defaults = createDefaultMtConfig();
		try {
			const raw = localStorage.getItem(MT_CONFIG_STORAGE_KEY);
			if (!raw) return defaults;
			const parsed = JSON.parse(raw);
			const provider = parsed.provider && MT_PRESETS.some((p) => p.id === parsed.provider) ? parsed.provider : defaults.provider;
			const preset = getMtPreset(provider);
			return {
				enabled: typeof parsed.enabled === "boolean" ? parsed.enabled : defaults.enabled,
				translateStories: typeof parsed.translateStories === "boolean" ? parsed.translateStories : defaults.translateStories,
				translateVoices: typeof parsed.translateVoices === "boolean" ? parsed.translateVoices : defaults.translateVoices,
				fallbackToFree: typeof parsed.fallbackToFree === "boolean" ? parsed.fallbackToFree : defaults.fallbackToFree,
				provider,
				baseUrl: typeof parsed.baseUrl === "string" && parsed.baseUrl.trim() ? parsed.baseUrl.trim() : preset.defaultBaseUrl,
				apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey.trim() : "",
				model: typeof parsed.model === "string" && parsed.model.trim() ? parsed.model.trim() : preset.defaultModel,
				timeoutMs: typeof parsed.timeoutMs === "number" && parsed.timeoutMs >= 3e3 && parsed.timeoutMs <= 12e4 ? parsed.timeoutMs : defaults.timeoutMs,
				customPrompt: typeof parsed.customPrompt === "string" ? parsed.customPrompt : ""
			};
		} catch {
			return defaults;
		}
	}
	function saveMtConfig(config) {
		try {
			localStorage.setItem(MT_CONFIG_STORAGE_KEY, JSON.stringify(config));
		} catch {}
	}
	function gmRequest(req) {
		return new Promise((resolve, reject) => {
			GM_xmlhttpRequest({
				method: req.method ?? "GET",
				url: req.url,
				headers: req.headers,
				data: req.body,
				anonymous: req.anonymous,
				timeout: req.timeoutMs ?? 3e4,
				onload: (res) => {
					resolve({
						status: res.status,
						text: res.responseText
					});
				},
				onerror: (err) => {
					reject(new Error(`GM_xmlhttpRequest network error: ${String(err?.error ?? err)}`));
				},
				ontimeout: () => {
					reject(new Error(`Request timeout (${req.timeoutMs ?? 3e4}ms)`));
				}
			});
		});
	}
	async function fetchRequest(req) {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? 3e4);
		try {
			const res = await fetch(req.url, {
				method: req.method ?? "GET",
				headers: req.headers,
				body: req.body,
				signal: controller.signal
			});
			const text = await res.text();
			return {
				status: res.status,
				text
			};
		} finally {
			clearTimeout(timer);
		}
	}
	var defaultMtHttpClient = (req) => {
		if (typeof GM_xmlhttpRequest === "function") return gmRequest(req);
		return fetchRequest(req);
	};
	var DEFAULT_SYSTEM_PROMPT = [
		"你是《偶像大师 闪耀色彩》（THE iDOLM@STER SHINY COLORS）的专业日译中本地化译者。",
		"请将用户提供的日文台词数组逐条翻译为自然、贴合角色性格与口癖的简体中文。",
		"规则：",
		"1. 常用译名：プロデューサー→制作人，283プロ→283事务所，櫻木真乃→樱木真乃，風野灯織→风野灯织，八宮めぐる→八宫巡，月岡恋鐘→月冈恋钟，田中摩美々→田中摩美美，白瀬咲耶→白濑咲耶，三峰結華→三峰结华，幽谷霧子→幽谷雾子，小宮果穂→小宫果穗，園田智代子→园田智代子，西城樹里→西城树里，杜野凛世→杜野凛世，有栖川夏葉→有栖川夏叶，大崎甘奈→大崎甘奈，大崎甜花→大崎甜花，桑山千雪→桑山千雪，芹沢あさひ→芹泽朝日，黛冬優子→黛冬优子，和泉愛依→和泉爱依，浅倉透→浅仓透，樋口円香→樋口圆香，福丸小糸→福丸小糸，市川雛菜→市川雏菜，七草にちか→七草日花，緋田美琴→绯田美琴，斑鳩ルカ→斑鸠路加，鈴木羽那→铃木羽那，郁田はるき→郁田阳希，はづき→叶月。",
		"2. 尽量保留原文的换行符 \\n 节奏，不要合并或删减条目。",
		"3. 严格只输出一个 JSON 字符串数组（例如 [\"译文1\",\"译文2\"]），数组长度必须与输入条数完全一致，不要包含 Markdown 代码块或任何解释。"
	].join("\n");
	var FREE_POST_REPLACEMENTS = [
		[/制片人/g, "制作人"],
		[/生产商/g, "制作人"],
		[/生产者/g, "制作人"],
		[/283\s*Pro/gi, "283事务所"],
		[/樱木真野/g, "樱木真乃"],
		[/风野灯织|风野绯织/g, "风野灯织"],
		[/\bToori\b|\bHiori\b/gi, "灯织"],
		[/\bMano\b/gi, "真乃"],
		[/\bMeguru\b/gi, "巡"],
		[/\bKogane\b/gi, "恋钟"],
		[/\bMamimi\b/gi, "摩美美"],
		[/\bNichika\b/gi, "日花"],
		[/\bMikoto\b/gi, "美琴"],
		[/\bRuka\b|\bLuca\b/gi, "路加"],
		[/八宫巡|八宫惠/g, "八宫巡"],
		[/月冈恋钟|月冈小金/g, "月冈恋钟"],
		[/田中真美美|田中麻美/g, "田中摩美美"],
		[/七草日花|七草妮可|七草日香/g, "七草日花"],
		[/斑鸠卢卡|斑鸠露卡/g, "斑鸠路加"],
		[/铃木花|铃木羽奈/g, "铃木羽那"],
		[/郁田春[希树]/g, "郁田阳希"],
		[/黛冬子/g, "黛冬优子"]
	];
	function applyShinyTermsFix(text) {
		let out = text;
		for (const [re, rep] of FREE_POST_REPLACEMENTS) out = out.replace(re, rep);
		return out.trim();
	}
	function buildUserPayload(lines) {
		const arr = lines.map((l, idx) => ({
			i: idx,
			s: l.speaker || "",
			t: l.text
		}));
		return `请按顺序翻译以下 ${lines.length} 条台词，只返回长度为 ${lines.length} 的 JSON 字符串数组：\n${JSON.stringify(arr)}`;
	}
	function parseLlmArrayResponse(raw, expectedLength) {
		const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
		const tryParse = (candidate) => {
			try {
				const parsed = JSON.parse(candidate);
				if (Array.isArray(parsed) && parsed.length === expectedLength) return parsed.map((v) => {
					if (typeof v === "string") return v;
					if (v && typeof v === "object" && "t" in v && typeof v.t === "string") return v.t;
					return String(v ?? "");
				});
				if (parsed && typeof parsed === "object") {
					for (const val of Object.values(parsed)) if (Array.isArray(val) && val.length === expectedLength) return val.map((x) => String(x ?? ""));
				}
			} catch {}
			return null;
		};
		const direct = tryParse(cleaned);
		if (direct) return direct;
		const firstBracket = cleaned.indexOf("[");
		const lastBracket = cleaned.lastIndexOf("]");
		if (firstBracket >= 0 && lastBracket > firstBracket) {
			const sliced = tryParse(cleaned.slice(firstBracket, lastBracket + 1));
			if (sliced) return sliced;
		}
		if (expectedLength === 1 && cleaned.length > 0) return [cleaned.replace(/^["']|["']$/g, "")];
		throw new Error(`LLM 返回格式无法解析为长度为 ${expectedLength} 的 JSON 数组`);
	}
	var cachedOpenCodeSessionId = null;
	function getOpenCodeSessionId() {
		if (cachedOpenCodeSessionId) return cachedOpenCodeSessionId;
		try {
			if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
				cachedOpenCodeSessionId = crypto.randomUUID();
				return cachedOpenCodeSessionId;
			}
		} catch {}
		cachedOpenCodeSessionId = `sczh-${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`;
		return cachedOpenCodeSessionId;
	}
	function normalizeOpenAiEndpoint(baseUrl) {
		const trimmed = baseUrl.trim().replace(/\/+$/, "");
		if (/\/chat\/completions$/i.test(trimmed)) return trimmed;
		if (/\/v1$/i.test(trimmed)) return `${trimmed}/chat/completions`;
		return trimmed;
	}
	async function translateWithOpenAiCompat(options) {
		const { config, lines } = options;
		const http = options.http ?? defaultMtHttpClient;
		const preset = getMtPreset(config.provider);
		if (preset.requiresKey && !config.apiKey) throw new Error(`${preset.label} 尚未填写 API Key`);
		const url = normalizeOpenAiEndpoint(config.baseUrl || preset.defaultBaseUrl);
		const headers = { "Content-Type": "application/json" };
		if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
		if (config.provider === "openrouter") {
			headers["HTTP-Referer"] = "https://shinycolors.enza.fun/";
			headers["X-Title"] = "ShinyColors-zh";
		}
		if (config.provider === "opencode-go" || /opencode\.ai/i.test(url)) headers["x-opencode-session"] = getOpenCodeSessionId();
		const systemPrompt = config.customPrompt.trim() || DEFAULT_SYSTEM_PROMPT;
		const res = await http({
			url,
			method: "POST",
			headers,
			body: JSON.stringify({
				model: config.model || preset.defaultModel,
				temperature: .3,
				messages: [{
					role: "system",
					content: systemPrompt
				}, {
					role: "user",
					content: buildUserPayload(lines)
				}]
			}),
			timeoutMs: config.timeoutMs
		});
		if (res.status < 200 || res.status >= 300) throw new Error(`OpenAI 兼容接口 HTTP ${res.status}: ${res.text.slice(0, 180)}`);
		const content = JSON.parse(res.text).choices?.[0]?.message?.content;
		if (!content) throw new Error("OpenAI 兼容接口返回内容为空");
		return parseLlmArrayResponse(content, lines.length);
	}
	async function translateWithGemini(options) {
		const { config, lines } = options;
		const http = options.http ?? defaultMtHttpClient;
		if (!config.apiKey) throw new Error("Google Gemini 尚未填写 API Key");
		const base = (config.baseUrl || "https://generativelanguage.googleapis.com/v1beta").replace(/\/+$/, "");
		const model = (config.model || "gemini-2.5-flash").replace(/^models\//, "");
		const url = `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
		const systemPrompt = config.customPrompt.trim() || DEFAULT_SYSTEM_PROMPT;
		const res = await http({
			url,
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				systemInstruction: { parts: [{ text: systemPrompt }] },
				contents: [{
					role: "user",
					parts: [{ text: buildUserPayload(lines) }]
				}],
				generationConfig: {
					temperature: .3,
					responseMimeType: "application/json"
				}
			}),
			timeoutMs: config.timeoutMs
		});
		if (res.status < 200 || res.status >= 300) throw new Error(`Gemini API HTTP ${res.status}: ${res.text.slice(0, 180)}`);
		const content = JSON.parse(res.text).candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
		if (!content.trim()) throw new Error("Gemini API 返回内容为空");
		return parseLlmArrayResponse(content, lines.length);
	}
	async function translateWithCaiyun(options) {
		const { config, lines } = options;
		const http = options.http ?? defaultMtHttpClient;
		if (!config.apiKey) throw new Error("彩云小译尚未填写 Token");
		const res = await http({
			url: config.baseUrl || "https://api.interpreter.caiyunai.com/v1/translator",
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				"x-authorization": `token ${config.apiKey}`
			},
			body: JSON.stringify({
				source: lines.map((l) => l.text),
				trans_type: config.model || "ja2zh",
				request_id: `sczh-${Date.now()}`,
				detect: false
			}),
			timeoutMs: config.timeoutMs
		});
		if (res.status < 200 || res.status >= 300) throw new Error(`彩云小译 HTTP ${res.status}: ${res.text.slice(0, 180)}`);
		const data = JSON.parse(res.text);
		if (!Array.isArray(data.target) || data.target.length !== lines.length) throw new Error("彩云小译返回数组长度不匹配");
		return data.target.map(applyShinyTermsFix);
	}
	async function translateWithFreeGoogle(options) {
		const { config, lines } = options;
		const http = options.http ?? defaultMtHttpClient;
		const tierTimeoutMs = Math.min(config.timeoutMs, 8e3);
		const errors = [];
		try {
			const out = [];
			for (let i = 0; i < lines.length; i += 25) {
				const slice = lines.slice(i, i + 25);
				const res = await http({
					url: "https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=ja&tl=zh-CN",
					method: "POST",
					headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
					body: slice.map((l) => `q=${encodeURIComponent(l.text)}`).join("&"),
					anonymous: true,
					timeoutMs: tierTimeoutMs
				});
				if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}`);
				const parsed = JSON.parse(res.text);
				if (Array.isArray(parsed) && parsed.length === slice.length) for (const item of parsed) {
					const text = Array.isArray(item) ? String(item[0] ?? "") : String(item ?? "");
					out.push(applyShinyTermsFix(text));
				}
				else throw new Error("unexpected response shape");
			}
			return out;
		} catch (err) {
			errors.push(`clients5: ${err instanceof Error ? err.message : String(err)}`);
		}
		try {
			const endpoint = "https://translate.googleapis.com/translate_a/single";
			const requestGtx = async (queryText) => {
				const res = await http({
					url: `${endpoint}?client=gtx&sl=ja&tl=zh-CN&dt=t`,
					method: "POST",
					headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
					body: `q=${encodeURIComponent(queryText)}`,
					anonymous: true,
					timeoutMs: tierTimeoutMs
				});
				if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}`);
				const parsed = JSON.parse(res.text);
				return (Array.isArray(parsed[0]) ? parsed[0] : []).map((seg) => typeof seg?.[0] === "string" ? seg[0] : "").join("");
			};
			if (lines.length === 1) return [applyShinyTermsFix(await requestGtx(lines[0].text) || lines[0].text)];
			const out = new Array(lines.length);
			let cursor = 0;
			while (cursor < lines.length) {
				const batchIdx = [];
				const parts = [];
				let charCount = 0;
				while (cursor < lines.length) {
					const encoded = lines[cursor].text.replace(/\r?\n/g, " ⏎ ");
					const piece = `[${cursor}] ${encoded}`;
					if (batchIdx.length > 0 && charCount + piece.length > 1200) break;
					batchIdx.push(cursor);
					parts.push(piece);
					charCount += piece.length + 1;
					cursor += 1;
				}
				const mergedText = await requestGtx(parts.join("\n"));
				const matched = new Map();
				const markerRe = /(?:【|\[)\s*(\d+)\s*(?:】|\])\s*([\s\S]*?)(?=(?:【|\[)\s*\d+\s*(?:】|\])|$)/g;
				let m;
				while ((m = markerRe.exec(mergedText)) !== null) matched.set(Number(m[1]), applyShinyTermsFix(m[2].replace(/\s*⏎\s*/g, "\n")));
				for (const idx of batchIdx) out[idx] = matched.get(idx) ?? applyShinyTermsFix(await requestGtx(lines[idx].text));
			}
			return out;
		} catch (err) {
			errors.push(`gtx: ${err instanceof Error ? err.message : String(err)}`);
		}
		try {
			const out = new Array(lines.length);
			let cursor = 0;
			while (cursor < lines.length) {
				const batchIdx = [];
				const parts = [];
				let charCount = 0;
				while (cursor < lines.length) {
					const encoded = lines[cursor].text.replace(/\r?\n/g, " ⏎ ");
					const piece = `[${cursor}] ${encoded}`;
					if (batchIdx.length > 0 && charCount + piece.length > 420) break;
					batchIdx.push(cursor);
					parts.push(piece);
					charCount += piece.length + 1;
					cursor += 1;
				}
				const queryText = batchIdx.length === 1 ? lines[batchIdx[0]].text : parts.join("\n");
				const res = await http({
					url: `https://api.mymemory.translated.net/get?q=${encodeURIComponent(queryText)}&langpair=ja|zh-CN`,
					method: "GET",
					anonymous: true,
					timeoutMs: tierTimeoutMs
				});
				if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status}`);
				const translated = JSON.parse(res.text).responseData?.translatedText;
				if (!translated) throw new Error("empty translatedText");
				if (batchIdx.length === 1) out[batchIdx[0]] = applyShinyTermsFix(translated);
				else {
					const matched = new Map();
					const markerRe = /(?:【|\[)\s*(\d+)\s*(?:】|\])\s*([\s\S]*?)(?=(?:【|\[)\s*\d+\s*(?:】|\])|$)/g;
					let m;
					while ((m = markerRe.exec(translated)) !== null) matched.set(Number(m[1]), applyShinyTermsFix(m[2].replace(/\s*⏎\s*/g, "\n")));
					for (const idx of batchIdx) out[idx] = matched.get(idx) ?? applyShinyTermsFix(lines[idx].text);
				}
			}
			return out;
		} catch (err) {
			errors.push(`mymemory: ${err instanceof Error ? err.message : String(err)}`);
		}
		throw new Error(`免费保底 3 个通道均失败 (${errors.join(" | ")})`);
	}
	async function dispatchProviderTranslate(options) {
		const preset = getMtPreset(options.config.provider);
		const chunkSize = preset.protocol === "free-google" || preset.protocol === "caiyun" ? 40 : 25;
		if (options.lines.length <= chunkSize) return runSingleChunk(preset.protocol, options);
		const results = [];
		for (let i = 0; i < options.lines.length; i += chunkSize) {
			const slice = options.lines.slice(i, i + chunkSize);
			const translated = await runSingleChunk(preset.protocol, {
				...options,
				lines: slice
			});
			results.push(...translated);
		}
		return results;
	}
	function runSingleChunk(protocol, options) {
		switch (protocol) {
			case "gemini": return translateWithGemini(options);
			case "openai-compat": return translateWithOpenAiCompat(options);
			case "caiyun": return translateWithCaiyun(options);
			default: return translateWithFreeGoogle(options);
		}
	}
	function quickHash(text) {
		let h = 0x811c9dc5;
		for (let i = 0; i < text.length; i++) {
			h ^= text.charCodeAt(i);
			h = Math.imul(h, 16777619);
		}
		return (h >>> 0).toString(16).padStart(8, "0");
	}
	var RuntimeTranslator = class {
		cache;
		http;
		freeCooldownMs;
		now;
		config;
		inflightStories = new Map();
		voiceMemCache = new Map();
		freeCircuitOpenUntil = 0;
		constructor(options = {}) {
			this.cache = options.cache ?? new IndexedDbCache("sczh-mt-cache-v1");
			this.http = options.http ?? defaultMtHttpClient;
			this.config = options.config ?? loadMtConfig();
			this.freeCooldownMs = options.freeCooldownMs ?? 18e4;
			this.now = options.now ?? (() => Date.now());
		}
		getConfig() {
			return { ...this.config };
		}
		updateConfig(next) {
			this.config = { ...next };
			this.freeCircuitOpenUntil = 0;
			saveMtConfig(this.config);
		}
		isFreeCircuitOpen() {
			return this.now() < this.freeCircuitOpenUntil;
		}
		isStoryTranslationEnabled() {
			return this.config.enabled && this.config.translateStories;
		}
		isVoiceTranslationEnabled() {
			return this.config.enabled && this.config.translateVoices;
		}
		async clearCache() {
			this.voiceMemCache.clear();
			this.freeCircuitOpenUntil = 0;
			await this.cache.clear();
		}
		formatEngineLabel(cfg, fallbackUsed) {
			if (fallbackUsed || cfg.provider === "free-google") return "免费保底(Google)";
			const preset = getMtPreset(cfg.provider);
			const shortName = preset.id === "openai-compat" ? "自定义AI" : preset.id.toUpperCase();
			return cfg.model ? `${shortName}/${cfg.model}` : shortName;
		}
		async runFreeWithCircuit(lines, bypassCircuit) {
			if (!bypassCircuit && this.isFreeCircuitOpen()) throw new Error("免费保底通道冷却中，稍后自动重试");
			try {
				const outputs = await translateWithFreeGoogle({
					config: this.config,
					lines,
					http: this.http
				});
				this.freeCircuitOpenUntil = 0;
				return outputs;
			} catch (err) {
				this.freeCircuitOpenUntil = this.now() + this.freeCooldownMs;
				throw err;
			}
		}
		async runWithFallback(lines, options = {}) {
			const cfg = this.config;
			const preset = getMtPreset(cfg.provider);
			const bypassCircuit = Boolean(options.bypassCircuit);
			const canUsePrimary = cfg.provider === "free-google" || !preset.requiresKey || Boolean(cfg.apiKey);
			if (cfg.provider === "free-google") return {
				outputs: await this.runFreeWithCircuit(lines, bypassCircuit),
				engineLabel: this.formatEngineLabel(cfg, false),
				usedFallback: false
			};
			if (canUsePrimary) try {
				return {
					outputs: await dispatchProviderTranslate({
						config: cfg,
						lines,
						http: this.http
					}),
					engineLabel: this.formatEngineLabel(cfg, false),
					usedFallback: false
				};
			} catch (primaryErr) {
				if (!cfg.fallbackToFree) throw primaryErr;
				return {
					outputs: await this.runFreeWithCircuit(lines, bypassCircuit),
					engineLabel: this.formatEngineLabel(cfg, true),
					usedFallback: true
				};
			}
			if (cfg.fallbackToFree) return {
				outputs: await this.runFreeWithCircuit(lines, bypassCircuit),
				engineLabel: this.formatEngineLabel(cfg, true),
				usedFallback: true
			};
			throw new Error(`${preset.label} 尚未填写 API Key，且未开启免费保底`);
		}
		async translateStory(logicalPath, items) {
			if (!this.isStoryTranslationEnabled()) return null;
			const normPath = normalizeStoryPath(logicalPath);
			const lineSlots = [];
			for (let i = 0; i < items.length; i++) {
				const item = items[i];
				if (!item || typeof item !== "object") continue;
				if (typeof item.text === "string" && item.text.trim()) lineSlots.push({
					index: i,
					kind: "text",
					input: {
						text: normalizeLookupText(item.text),
						speaker: item.speaker
					}
				});
				else if (typeof item.select === "string" && item.select.trim()) lineSlots.push({
					index: i,
					kind: "select",
					input: { text: normalizeLookupText(item.select) }
				});
			}
			if (lineSlots.length === 0) return null;
			const contentHash = quickHash(`${this.config.provider}:${this.config.model}:${lineSlots.map((s) => s.input.text).join("")}`);
			const cacheKey = `mt:story:${normPath}`;
			const cached = await this.cache.get(cacheKey);
			if (cached && cached.hash === contentHash && cached.value) return {
				texts: new Map(cached.value.texts),
				selects: new Map(cached.value.selects),
				engineLabel: cached.value.engineLabel,
				fromCache: true,
				usedFallback: cached.value.engineLabel.includes("免费保底")
			};
			const existing = this.inflightStories.get(cacheKey);
			if (existing) return existing;
			const job = (async () => {
				const { outputs, engineLabel, usedFallback } = await this.runWithFallback(lineSlots.map((s) => s.input));
				const texts = new Map();
				const selects = new Map();
				for (let i = 0; i < lineSlots.length; i++) {
					const slot = lineSlots[i];
					const translated = outputs[i]?.trim();
					if (!translated) continue;
					if (slot.kind === "text") texts.set(slot.index, translated);
					else selects.set(slot.index, translated);
				}
				await this.cache.set(cacheKey, contentHash, {
					texts: Array.from(texts.entries()),
					selects: Array.from(selects.entries()),
					engineLabel
				});
				return {
					texts,
					selects,
					engineLabel,
					fromCache: false,
					usedFallback
				};
			})().finally(() => {
				this.inflightStories.delete(cacheKey);
			});
			this.inflightStories.set(cacheKey, job);
			return job;
		}
		async translateVoices(rawTexts, options = {}) {
			const result = new Map();
			if (!this.isVoiceTranslationEnabled() || rawTexts.length === 0) return result;
			const unique = [];
			const seen = new Set();
			for (const t of rawTexts) {
				const norm = normalizeLookupText(t);
				if (norm && !seen.has(norm)) {
					seen.add(norm);
					unique.push(norm);
				}
			}
			const needIdb = [];
			for (const norm of unique) {
				const memHit = this.voiceMemCache.get(norm);
				if (memHit) result.set(norm, memHit);
				else needIdb.push(norm);
			}
			const pending = [];
			if (needIdb.length > 0) {
				const cachedList = await Promise.all(needIdb.map((norm) => this.cache.get(`mt:voice:${quickHash(norm)}`).catch(() => null)));
				for (let i = 0; i < needIdb.length; i++) {
					const norm = needIdb[i];
					const cached = cachedList[i];
					if (cached && cached.value) {
						result.set(norm, cached.value);
						this.voiceMemCache.set(norm, cached.value);
					} else pending.push(norm);
				}
			}
			if (pending.length === 0) return result;
			if (this.config.provider === "free-google" && this.isFreeCircuitOpen()) return result;
			const slice = pending.slice(0, 60);
			const netJob = (async () => {
				const fresh = new Map();
				const { outputs } = await this.runWithFallback(slice.map((t) => ({ text: t })));
				const writes = [];
				for (let i = 0; i < slice.length; i++) {
					const norm = slice[i];
					const trans = outputs[i]?.trim();
					if (trans) {
						fresh.set(norm, trans);
						if (this.voiceMemCache.size >= 4e3) this.voiceMemCache.clear();
						this.voiceMemCache.set(norm, trans);
						writes.push(this.cache.set(`mt:voice:${quickHash(norm)}`, this.config.provider, trans));
					}
				}
				await Promise.allSettled(writes);
				return fresh;
			})();
			const budgetMs = options.budgetMs;
			if (typeof budgetMs === "number" && budgetMs > 0) {
				let timer = null;
				const timeoutToken = Symbol("voice-mt-budget");
				const raced = await Promise.race([netJob.catch(() => null), new Promise((resolve) => {
					timer = setTimeout(() => resolve(timeoutToken), budgetMs);
				})]).finally(() => {
					if (timer !== null) clearTimeout(timer);
				});
				if (raced === timeoutToken) {
					netJob.catch(() => void 0);
					return result;
				}
				if (raced) for (const [k, v] of raced) result.set(k, v);
				return result;
			}
			const fresh = await netJob;
			for (const [k, v] of fresh) result.set(k, v);
			return result;
		}
		async testConnection() {
			const start = Date.now();
			try {
				const { outputs, engineLabel, usedFallback } = await this.runWithFallback([{
					text: "プロデューサーさん、今日も一緒に頑張りましょうね！",
					speaker: "真乃"
				}], { bypassCircuit: true });
				return {
					ok: true,
					engineLabel,
					sampleOutput: outputs[0],
					elapsedMs: Date.now() - start,
					usedFallback
				};
			} catch (err) {
				return {
					ok: false,
					engineLabel: this.formatEngineLabel(this.config, false),
					elapsedMs: Date.now() - start,
					error: err instanceof Error ? err.message : String(err)
				};
			}
		}
	};
	function escapeHtml$2(text) {
		return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
	}
	function findPrimaryGameCanvas() {
		if (typeof document === "undefined") return null;
		const canvases = Array.from(document.querySelectorAll("canvas"));
		let best = null;
		let bestArea = 0;
		for (const c of canvases) {
			const rect = c.getBoundingClientRect();
			const area = rect.width * rect.height;
			if (area > bestArea && rect.width >= 200 && rect.height >= 150) {
				best = c;
				bestArea = area;
			}
		}
		return best;
	}
	function formatProgressiveHtml(fullText, revealedCount) {
		const chars = Array.from(fullText);
		if (revealedCount >= chars.length) return escapeHtml$2(fullText).replace(/\n/g, "<br/>");
		const count = Math.max(0, Math.min(chars.length, revealedCount));
		const revealed = escapeHtml$2(chars.slice(0, count).join("")).replace(/\n/g, "<br/>");
		const hidden = escapeHtml$2(chars.slice(count).join("")).replace(/\n/g, "<br/>");
		return hidden ? `${revealed}<span style="visibility:hidden">${hidden}</span>` : revealed;
	}
	var BilingualOverlay = class {
		store;
		host = null;
		shadow = null;
		barEl = null;
		textEl = null;
		renderedMode = null;
		currentPair = null;
		revealedCount = Number.MAX_SAFE_INTEGER;
		typeTimer = null;
		dismissedForCurrent = false;
		visible = false;
		unsubscribe = null;
		resizeHandler = null;
		copyResetTimer = null;
		constructor(store) {
			this.store = store;
			this.unsubscribe = this.store.subscribe(() => {
				this.dismissedForCurrent = false;
				this.renderedMode = null;
				this.stopTypeTimer();
				this.revealedCount = Number.MAX_SAFE_INTEGER;
				this.render();
			});
		}
		stopTypeTimer() {
			if (this.typeTimer) {
				clearInterval(this.typeTimer);
				this.typeTimer = null;
			}
		}
		showPair(pair, animate = false, mainMsPerChar) {
			const cfg = this.store.getConfig();
			if (this.currentPair && this.currentPair.jp === pair.jp && this.currentPair.zh === pair.zh && this.visible && this.renderedMode === cfg.mode) return;
			this.stopTypeTimer();
			this.currentPair = pair;
			this.dismissedForCurrent = false;
			this.visible = true;
			const mainText = cfg.mode === "float-jp" ? pair.zh : pair.jp;
			const fullText = cfg.mode === "float-jp" ? pair.jp : pair.zh;
			const totalChars = Array.from(fullText).length;
			if (animate && totalChars > 1 && typeof setInterval !== "undefined") {
				const intervalMs = cfg.syncDurationToMain ? computeScaledTypewriterIntervalMs({
					mainText,
					secondaryText: fullText,
					mainMsPerChar,
					fallbackCps: cfg.typewriterCps
				}) : getTypewriterIntervalMs(cfg.typewriterCps);
				this.revealedCount = 1;
				this.render();
				this.typeTimer = setInterval(() => {
					if (!this.visible || this.dismissedForCurrent || !this.currentPair) {
						this.stopTypeTimer();
						return;
					}
					this.revealedCount += 1;
					if (this.textEl) this.textEl.innerHTML = formatProgressiveHtml(fullText, this.revealedCount);
					if (this.revealedCount >= totalChars) this.stopTypeTimer();
				}, intervalMs);
			} else {
				this.revealedCount = Number.MAX_SAFE_INTEGER;
				this.render();
			}
		}
		finishTyping() {
			this.stopTypeTimer();
			if (!this.currentPair) return;
			this.revealedCount = Number.MAX_SAFE_INTEGER;
			const fullText = this.store.getConfig().mode === "float-jp" ? this.currentPair.jp : this.currentPair.zh;
			if (this.textEl) this.textEl.innerHTML = formatProgressiveHtml(fullText, this.revealedCount);
		}
		hide() {
			this.stopTypeTimer();
			this.visible = false;
			if (this.host) this.host.style.display = "none";
		}
		isVisible() {
			return this.visible && !this.dismissedForCurrent && this.host?.style.display === "block";
		}
		syncPosition() {
			if (!this.visible || this.dismissedForCurrent) return;
			const cfg = this.store.getConfig();
			if (cfg.mode !== "float-jp" && cfg.mode !== "bottom-cn") return;
			this.applyPosition(cfg);
		}
		destroy() {
			this.stopTypeTimer();
			this.unsubscribe?.();
			this.unsubscribe = null;
			if (this.resizeHandler && typeof window !== "undefined") {
				window.removeEventListener("resize", this.resizeHandler);
				window.removeEventListener("scroll", this.resizeHandler, true);
				window.visualViewport?.removeEventListener("resize", this.resizeHandler);
				window.visualViewport?.removeEventListener("scroll", this.resizeHandler);
				this.resizeHandler = null;
			}
			if (this.copyResetTimer) {
				clearTimeout(this.copyResetTimer);
				this.copyResetTimer = null;
			}
			this.host?.remove();
			this.host = null;
			this.shadow = null;
			this.barEl = null;
		}
		ensureMounted() {
			if (typeof document === "undefined") return false;
			if (this.host && this.shadow) return true;
			const host = document.createElement("div");
			host.id = "sczh-bilingual-overlay-host";
			host.style.position = "fixed";
			host.style.inset = "0";
			host.style.pointerEvents = "none";
			host.style.zIndex = "2147483640";
			host.style.display = "none";
			const shadow = host.attachShadow({ mode: "open" });
			(document.body ?? document.documentElement).appendChild(host);
			this.host = host;
			this.shadow = shadow;
			if (typeof window !== "undefined" && !this.resizeHandler) {
				this.resizeHandler = () => this.syncPosition();
				window.addEventListener("resize", this.resizeHandler, { passive: true });
				window.addEventListener("scroll", this.resizeHandler, {
					passive: true,
					capture: true
				});
				window.visualViewport?.addEventListener("resize", this.resizeHandler, { passive: true });
				window.visualViewport?.addEventListener("scroll", this.resizeHandler, { passive: true });
			}
			return true;
		}
		render() {
			const cfg = this.store.getConfig();
			if (!this.visible || this.dismissedForCurrent || !this.currentPair || cfg.mode !== "float-jp" && cfg.mode !== "bottom-cn") {
				if (this.host) this.host.style.display = "none";
				return;
			}
			if (!this.ensureMounted() || !this.shadow || !this.host) return;
			const bgAlpha = cfg.overlayOpacity.toFixed(2);
			const pair = this.currentPair;
			if (cfg.mode === "float-jp") {
				const jpHtml = formatProgressiveHtml(pair.jp, this.revealedCount);
				this.shadow.innerHTML = `
        <style>
          .wrap {
            position: fixed;
            box-sizing: border-box;
            pointer-events: auto;
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 7px 12px;
            border-radius: 10px;
            background: rgba(15, 23, 42, ${bgAlpha});
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
            border: 1px solid rgba(255, 255, 255, 0.22);
            box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
            color: #f1f5f9;
            font-family: "Yu Gothic", "Meiryo", "Hiragino Sans", system-ui, sans-serif;
            transition: opacity 0.14s ease;
          }
          .badge {
            flex: 0 0 auto;
            background: #38bdf8;
            color: #0f172a;
            font-weight: 800;
            font-size: 11px;
            line-height: 1;
            padding: 4px 6px;
            border-radius: 5px;
            letter-spacing: 0.4px;
            user-select: none;
          }
          .text {
            flex: 1 1 auto;
            font-size: ${cfg.floatJpFontSize}px;
            line-height: 1.38;
            color: #f8fafc;
            user-select: text;
            cursor: text;
            word-break: break-word;
            text-shadow: 0 1px 2px rgba(0, 0, 0, 0.55);
          }
          .actions {
            flex: 0 0 auto;
            display: flex;
            align-items: center;
            gap: 5px;
            user-select: none;
          }
          .btn {
            background: rgba(51, 65, 85, 0.85);
            color: #f1f5f9;
            border: 1px solid rgba(148, 163, 184, 0.45);
            border-radius: 6px;
            padding: 3px 8px;
            font-size: 11px;
            cursor: pointer;
            line-height: 1.3;
          }
          .btn:hover { background: rgba(71, 85, 105, 0.95); }
          .btn-x {
            background: transparent;
            border-color: transparent;
            color: #94a3b8;
            padding: 2px 5px;
            font-size: 14px;
          }
          .btn-x:hover { color: #f8fafc; background: rgba(255, 255, 255, 0.1); }
          @media (max-height: 500px), (max-width: 640px) {
            .wrap {
              padding: 5px 8px;
              gap: 6px;
              border-radius: 8px;
              max-height: 28dvh;
              overflow-y: auto;
            }
            .badge { font-size: 9.5px; padding: 3px 5px; }
            .text { font-size: min(${cfg.floatJpFontSize}px, 3.6vw, 4.4dvh); line-height: 1.32; }
            .btn { padding: 2px 6px; font-size: 10px; }
            .btn-x { font-size: 13px; padding: 1px 4px; }
          }
        </style>
        <div class="wrap" id="sczh-bar">
          <span class="badge">JP</span>
          <div class="text" id="sczh-text" lang="ja">${jpHtml}</div>
          <div class="actions">
            ${cfg.showCopyButton ? "<button class=\"btn\" id=\"sczh-copy\" type=\"button\" title=\"复制日文原文\">复制</button>" : ""}
            <button class="btn btn-x" id="sczh-dismiss" type="button" title="暂时隐藏本句">×</button>
          </div>
        </div>
      `;
				this.shadow.getElementById("sczh-copy")?.addEventListener("click", (e) => {
					e.stopPropagation();
					const btn = e.currentTarget;
					navigator.clipboard?.writeText(pair.jp);
					btn.textContent = "已复制";
					if (this.copyResetTimer) clearTimeout(this.copyResetTimer);
					this.copyResetTimer = setTimeout(() => {
						btn.textContent = "复制";
					}, 1200);
				});
			} else {
				const cnHtml = formatProgressiveHtml(pair.zh, this.revealedCount);
				this.shadow.innerHTML = `
        <style>
          .wrap {
            position: fixed;
            box-sizing: border-box;
            pointer-events: auto;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 9px 36px 10px;
            background: rgba(12, 16, 26, ${bgAlpha});
            backdrop-filter: blur(6px);
            -webkit-backdrop-filter: blur(6px);
            border-top: 2px solid rgba(56, 189, 248, 0.55);
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.42);
            text-align: center;
            font-family: "HummingStd-E", "UDKakugo_SmallPr6-B", "Microsoft YaHei", system-ui, sans-serif;
          }
          .wrap.floating-inside {
            border-radius: 10px;
            border: 1px solid rgba(56, 189, 248, 0.35);
          }
          .text {
            font-size: ${cfg.bottomCnFontSize}px;
            line-height: 1.36;
            font-weight: 600;
            color: #ffffff;
            user-select: text;
            word-break: break-word;
            text-shadow:
              0 1px 3px rgba(0, 0, 0, 0.95),
              1px 0 2px rgba(0, 0, 0, 0.95),
              -1px 0 2px rgba(0, 0, 0, 0.95),
              0 -1px 2px rgba(0, 0, 0, 0.95),
              0 2px 6px rgba(0, 0, 0, 0.8);
          }
          .btn-x {
            position: absolute;
            right: 8px;
            top: 6px;
            background: transparent;
            border: none;
            color: rgba(148, 163, 184, 0.7);
            font-size: 14px;
            cursor: pointer;
            padding: 2px 6px;
            border-radius: 4px;
          }
          .btn-x:hover { color: #f8fafc; background: rgba(255, 255, 255, 0.12); }
          @media (max-height: 500px), (max-width: 640px) {
            .wrap {
              padding: 6px 28px 7px;
              max-height: 28dvh;
              overflow-y: auto;
            }
            .text { font-size: min(${cfg.bottomCnFontSize}px, 4.6vw, 5.8dvh); line-height: 1.3; }
            .btn-x { right: 5px; top: 4px; font-size: 13px; padding: 2px 4px; }
          }
        </style>
        <div class="wrap" id="sczh-bar">
          <div class="text" id="sczh-text" lang="zh-CN">${cnHtml}</div>
          <button class="btn-x" id="sczh-dismiss" type="button" title="暂时隐藏本句">×</button>
        </div>
      `;
			}
			this.barEl = this.shadow.getElementById("sczh-bar");
			this.textEl = this.shadow.getElementById("sczh-text");
			this.renderedMode = cfg.mode;
			this.shadow.getElementById("sczh-dismiss")?.addEventListener("click", (e) => {
				e.stopPropagation();
				this.dismissedForCurrent = true;
				if (this.host) this.host.style.display = "none";
			});
			this.host.style.display = "block";
			this.applyPosition(cfg);
		}
		applyPosition(cfg) {
			if (!this.barEl || typeof window === "undefined") return;
			const canvas = findPrimaryGameCanvas();
			const vv = window.visualViewport;
			const vw = Math.round(vv?.width || window.innerWidth);
			const vh = Math.round(vv?.height || window.innerHeight);
			if (cfg.mode === "float-jp") {
				if (canvas) {
					const rect = canvas.getBoundingClientRect();
					const left = Math.max(8, Math.round(rect.left + rect.width * .072));
					const width = Math.min(vw - left - 8, Math.round(rect.width * .89));
					const bottomFromViewport = Math.max(12, Math.round(vh - rect.bottom + rect.height * .265));
					this.barEl.style.transform = "";
					this.barEl.style.left = `max(${left}px, calc(8px + env(safe-area-inset-left, 0px)))`;
					this.barEl.style.width = `min(${Math.max(220, width)}px, calc(100vw - 16px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)))`;
					this.barEl.style.bottom = `max(${bottomFromViewport}px, calc(12px + env(safe-area-inset-bottom, 0px)))`;
					this.barEl.style.top = "auto";
				} else {
					this.barEl.style.left = "50%";
					this.barEl.style.transform = "translateX(-50%)";
					this.barEl.style.width = "min(860px, calc(90vw - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)))";
					this.barEl.style.bottom = "max(26dvh, calc(16px + env(safe-area-inset-bottom, 0px)))";
					this.barEl.style.top = "auto";
				}
				return;
			}
			if (canvas) {
				const rect = canvas.getBoundingClientRect();
				const spaceBelow = vh - rect.bottom;
				const useOutside = cfg.bottomOutsideCanvas && spaceBelow >= 56;
				this.barEl.classList.toggle("floating-inside", !useOutside);
				this.barEl.style.transform = "";
				if (useOutside) {
					this.barEl.style.left = `max(${Math.max(0, Math.round(rect.left))}px, env(safe-area-inset-left, 0px))`;
					this.barEl.style.width = `min(${Math.min(vw, Math.round(rect.width))}px, calc(100vw - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)))`;
					this.barEl.style.top = `${Math.round(rect.bottom)}px`;
					this.barEl.style.bottom = "auto";
				} else {
					const left = Math.max(8, Math.round(rect.left + rect.width * .04));
					const width = Math.min(vw - left - 8, Math.round(rect.width * .92));
					const bottomFromViewport = Math.max(8, Math.round(vh - rect.bottom + 8));
					this.barEl.style.left = `max(${left}px, calc(8px + env(safe-area-inset-left, 0px)))`;
					this.barEl.style.width = `min(${Math.max(220, width)}px, calc(100vw - 16px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)))`;
					this.barEl.style.bottom = `max(${bottomFromViewport}px, calc(8px + env(safe-area-inset-bottom, 0px)))`;
					this.barEl.style.top = "auto";
				}
			} else {
				this.barEl.classList.add("floating-inside");
				this.barEl.style.left = "50%";
				this.barEl.style.transform = "translateX(-50%)";
				this.barEl.style.width = "min(920px, calc(94vw - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)))";
				this.barEl.style.bottom = "max(12px, calc(8px + env(safe-area-inset-bottom, 0px)))";
				this.barEl.style.top = "auto";
			}
		}
	};
	var MODE_CARDS = [
		{
			mode: "off",
			title: "关闭双语",
			shortTitle: "关闭双语",
			tag: "默认",
			desc: "仅中文译文，保持原版对话框"
		},
		{
			mode: "in-box",
			title: "方案 3 · 框内双层",
			shortTitle: "方案 3 双层",
			tag: "原生一体",
			desc: "上层小号日文 + 下层主号中文"
		},
		{
			mode: "float-jp",
			title: "方案 4A · 悬浮日文条",
			shortTitle: "方案 4A 悬浮",
			tag: "划词复制",
			desc: "框内大字中文，框顶毛玻璃日文"
		},
		{
			mode: "bottom-cn",
			title: "方案 4B · 底部字幕",
			shortTitle: "方案 4B 底部",
			tag: "双语录屏",
			desc: "框内日文 + 画布底部描边中文"
		}
	];
	function formatBilingualModeLabel(mode) {
		switch (mode) {
			case "in-box": return "方案 3";
			case "float-jp": return "方案 4A";
			case "bottom-cn": return "方案 4B";
			default: return "已关闭";
		}
	}
	var PREVIEW_SAMPLES = {
		normal: {
			jp: "……と、こんな感じかな\nもし何かあったらなんでも相談してくれ",
			cn: "……大致就是这些内容了，\n要是有什么问题，随时找我商量。"
		},
		long: {
			jp: "次のライブは普段より規模も大きくて、プレッシャーも相当かかると思うけど\n美琴ならきっとステージの上で最高のパフォーマンスを見せてくれるって信じてるよ",
			cn: "下次演出的规模比平时大得多，身上的压力肯定也会相当沉重，\n不过我相信美琴一定能在舞台上展现出最棒的演出表现的。"
		}
	};
	function escapeHtml$1(text) {
		return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
	}
	var BilingualSettingsPanel = class {
		store;
		options;
		host = null;
		shadow = null;
		visible = false;
		previewLong = false;
		keydownHandler = null;
		constructor(store, options = {}) {
			this.store = store;
			this.options = options;
		}
		toggle() {
			if (this.visible) this.hide();
			else this.show();
		}
		show() {
			if (typeof document === "undefined") return;
			this.options.onBeforeShow?.();
			if (!this.host) this.mount();
			this.visible = true;
			if (this.host) this.host.style.display = "block";
			this.render();
		}
		hide() {
			this.visible = false;
			if (this.host) this.host.style.display = "none";
		}
		isVisible() {
			return this.visible;
		}
		destroy() {
			if (this.keydownHandler && typeof window !== "undefined") {
				window.removeEventListener("keydown", this.keydownHandler);
				this.keydownHandler = null;
			}
			this.host?.remove();
			this.host = null;
			this.shadow = null;
		}
		mount() {
			const host = document.createElement("div");
			host.id = "sczh-bilingual-panel-host";
			host.style.position = "fixed";
			host.style.top = "max(12px, env(safe-area-inset-top, 12px))";
			host.style.left = "50%";
			host.style.transform = "translateX(-50%)";
			host.style.zIndex = "2147483647";
			host.style.display = "none";
			const shadow = host.attachShadow({ mode: "open" });
			(document.body ?? document.documentElement).appendChild(host);
			this.host = host;
			this.shadow = shadow;
			if (typeof window !== "undefined" && !this.keydownHandler) {
				this.keydownHandler = (ev) => {
					if (ev.key === "Escape" && this.visible) this.hide();
				};
				window.addEventListener("keydown", this.keydownHandler);
			}
		}
		renderPreviewHtml(cfg) {
			const sample = this.previewLong ? PREVIEW_SAMPLES.long : PREVIEW_SAMPLES.normal;
			const jpHtml = escapeHtml$1(sample.jp).replace(/\n/g, "<br/>");
			const cnHtml = escapeHtml$1(sample.cn).replace(/\n/g, "<br/>");
			if (cfg.mode === "off") return `
        <div class="pv-stage">
          <div class="pv-box">
            <div class="pv-name">✦ 制作人</div>
            <div class="pv-cn-main">${cnHtml}</div>
          </div>
        </div>
      `;
			if (cfg.mode === "in-box") {
				const layout = computeInBoxLayout({
					jp: sample.jp,
					cn: sample.cn,
					baseFontSize: 15,
					baseLineHeight: 20,
					maxWidth: 420,
					maxHeight: 68,
					jpScale: cfg.inBoxJpScale,
					cnScale: cfg.inBoxCnScale
				});
				return `
        <div class="pv-stage">
          <div class="pv-box">
            <div class="pv-name">✦ 制作人</div>
            <div class="pv-inbox-jp" style="font-size:${layout.jpFontSize}px;line-height:${layout.jpLineHeight}px;">${escapeHtml$1(layout.jpText).replace(/\n/g, "<br/>")}</div>
            <div class="pv-inbox-cn" style="font-size:${layout.cnFontSize}px;line-height:${layout.cnLineHeight}px;margin-top:4px;">${escapeHtml$1(layout.cnText).replace(/\n/g, "<br/>")}</div>
          </div>
        </div>
      `;
			}
			if (cfg.mode === "float-jp") {
				const miniJpSize = Math.max(10, Math.round(cfg.floatJpFontSize * .72));
				return `
        <div class="pv-stage">
          <div class="pv-float-bar" style="background:rgba(15,23,42,${cfg.overlayOpacity.toFixed(2)});font-size:${miniJpSize}px;">
            <span class="pv-jp-badge">JP</span>
            <span class="pv-float-text">${jpHtml}</span>
            ${cfg.showCopyButton ? "<span class=\"pv-copy-pill\">复制</span>" : ""}
          </div>
          <div class="pv-box">
            <div class="pv-name">✦ 制作人</div>
            <div class="pv-cn-main">${cnHtml}</div>
          </div>
        </div>
      `;
			}
			const miniSubSize = Math.max(11, Math.round(cfg.bottomCnFontSize * .62));
			return `
      <div class="pv-stage pv-stage-4b">
        <div class="pv-box">
          <div class="pv-name">✦ 制作人</div>
          <div class="pv-jp-orig">${jpHtml}</div>
        </div>
        <div class="pv-bottom-sub" style="background:rgba(12,16,26,${cfg.overlayOpacity.toFixed(2)});font-size:${miniSubSize}px;">
          ${cnHtml}
        </div>
      </div>
    `;
		}
		renderModeControlsHtml(cfg) {
			if (cfg.mode === "off") return `<div class="off-hint">选择上方任意双语方案后，将在此显示对应字号、透明度与打字速度调节项。</div>`;
			const modeTitle = cfg.mode === "in-box" ? "方案 3 · 框内双层参数" : cfg.mode === "float-jp" ? "方案 4A · 悬浮日文条参数" : "方案 4B · 底部字幕参数";
			const sliders = [];
			if (cfg.mode === "in-box") sliders.push(`
        <div class="slider-row">
          <span>日文字号比例</span>
          <input type="range" id="bi-jp-scale" min="50" max="85" step="1" value="${Math.round(cfg.inBoxJpScale * 100)}" />
          <span class="val" id="bi-jp-scale-val">${Math.round(cfg.inBoxJpScale * 100)}%</span>
        </div>
        <div class="slider-row">
          <span>中文字号比例</span>
          <input type="range" id="bi-cn-scale" min="75" max="105" step="1" value="${Math.round(cfg.inBoxCnScale * 100)}" />
          <span class="val" id="bi-cn-scale-val">${Math.round(cfg.inBoxCnScale * 100)}%</span>
        </div>
      `);
			else if (cfg.mode === "float-jp") sliders.push(`
        <div class="slider-row">
          <span>悬浮日文字号</span>
          <input type="range" id="bi-float-jp-size" min="12" max="24" step="1" value="${cfg.floatJpFontSize}" />
          <span class="val" id="bi-float-jp-val">${cfg.floatJpFontSize}px</span>
        </div>
        <div class="slider-row">
          <span>字幕背景透明度</span>
          <input type="range" id="bi-opacity" min="45" max="98" step="1" value="${Math.round(cfg.overlayOpacity * 100)}" />
          <span class="val" id="bi-opacity-val">${Math.round(cfg.overlayOpacity * 100)}%</span>
        </div>
      `);
			else sliders.push(`
        <div class="slider-row">
          <span>底部中文字号</span>
          <input type="range" id="bi-bottom-cn-size" min="16" max="34" step="1" value="${cfg.bottomCnFontSize}" />
          <span class="val" id="bi-bottom-cn-val">${cfg.bottomCnFontSize}px</span>
        </div>
        <div class="slider-row">
          <span>字幕背景透明度</span>
          <input type="range" id="bi-opacity" min="45" max="98" step="1" value="${Math.round(cfg.overlayOpacity * 100)}" />
          <span class="val" id="bi-opacity-val">${Math.round(cfg.overlayOpacity * 100)}%</span>
        </div>
      `);
			sliders.push(`
      <div class="slider-row" style="${cfg.syncDurationToMain ? "opacity:0.52;" : ""}">
        <span>自定义打字速度</span>
        <input type="range" id="bi-cps" min="5" max="60" step="1" value="${cfg.typewriterCps}" ${cfg.syncDurationToMain ? "disabled" : ""} />
        <span class="val" id="bi-cps-val">${cfg.syncDurationToMain ? "等比例" : `${cfg.typewriterCps}字/秒`}</span>
      </div>
    `);
			const checks = [`
        <label class="chk">
          <input type="checkbox" id="bi-sync-duration" ${cfg.syncDurationToMain ? "checked" : ""} />
          按主台词时长等比例缩放次字幕速度
        </label>
      `];
			if (cfg.mode === "float-jp") checks.push(`
        <label class="chk">
          <input type="checkbox" id="bi-show-copy" ${cfg.showCopyButton ? "checked" : ""} />
          悬浮日文条显示“复制”按钮
        </label>
      `);
			else if (cfg.mode === "bottom-cn") checks.push(`
        <label class="chk">
          <input type="checkbox" id="bi-outside" ${cfg.bottomOutsideCanvas ? "checked" : ""} />
          底部字幕优先置于画布外侧
        </label>
      `);
			return `
      <div class="controls">
        <div class="controls-hdr"><span>${modeTitle}</span></div>
        ${sliders.join("")}
        <div class="checks">${checks.join("")}</div>
      </div>
    `;
		}
		render() {
			if (!this.shadow) return;
			const cfg = this.store.getConfig();
			const cardsHtml = MODE_CARDS.map((card) => {
				return `
        <button type="button" class="mode-card ${cfg.mode === card.mode ? "active" : ""}" data-mode="${card.mode}">
          <div class="mode-top">
            <span class="mode-title full-title">${card.title}</span>
            <span class="mode-title short-title">${card.shortTitle}</span>
            <span class="mode-tag">${card.tag}</span>
          </div>
          <div class="mode-desc">${card.desc}</div>
        </button>
      `;
			}).join("");
			this.shadow.innerHTML = `
      <style>
        .card {
          box-sizing: border-box;
          width: 470px;
          max-width: calc(100vw - 16px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
          max-height: calc(100dvh - 24px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
          overflow-y: auto;
          overscroll-behavior: contain;
          background: rgba(15, 23, 42, 0.96); color: #e2e8f0;
          border: 1px solid rgba(56, 189, 248, 0.45); border-radius: 12px;
          padding: 13px 15px; font: 12px/1.45 system-ui, -apple-system, sans-serif;
          box-shadow: 0 18px 44px rgba(0, 0, 0, 0.58); text-align: left;
        }
        .hdr { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; }
        .title-wrap { display: flex; align-items: baseline; gap: 7px; flex-wrap: wrap; }
        .title { font-weight: 700; font-size: 14px; color: #38bdf8; }
        .subtitle { font-size: 11px; color: #94a3b8; }
        .mode-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 10px; }
        .mode-card {
          text-align: left; padding: 8px 9px; border-radius: 9px; cursor: pointer;
          background: rgba(30, 41, 59, 0.82); border: 1px solid #334155; color: #e2e8f0;
          transition: border-color 0.14s, background 0.14s;
        }
        .mode-card:hover { background: rgba(51, 65, 85, 0.85); border-color: #64748b; }
        .mode-card.active {
          background: rgba(2, 132, 199, 0.24); border-color: #38bdf8;
          box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.35);
        }
        .mode-top { display: flex; justify-content: space-between; align-items: center; gap: 5px; margin-bottom: 3px; }
        .mode-title { font-weight: 700; font-size: 12px; color: #f8fafc; }
        .short-title { display: none; }
        .mode-tag {
          font-size: 10px; padding: 1px 6px; border-radius: 99px;
          background: rgba(56, 189, 248, 0.2); color: #7dd3fc; white-space: nowrap;
        }
        .mode-desc { font-size: 11px; color: #94a3b8; line-height: 1.35; }
        .pv-hdr { display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px; }
        .sec-title { font-size: 11px; font-weight: 700; color: #94a3b8; letter-spacing: 0.4px; }
        .pv-stage {
          background: linear-gradient(135deg, #334155 0%, #1e293b 100%);
          border: 1px solid #334155; border-radius: 8px; padding: 9px 9px 7px;
          margin-bottom: 10px; overflow: hidden;
        }
        .pv-stage-4b { padding-bottom: 0; }
        .pv-box {
          background: linear-gradient(180deg, #f2f9fc 0%, #e4f1f7 100%);
          color: #30343c; border-radius: 7px; padding: 6px 10px 8px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.22);
        }
        .pv-name {
          font-size: 10.5px; font-weight: 700; color: #475569;
          border-bottom: 1px dotted #94a3b8; padding-bottom: 2px; margin-bottom: 4px;
        }
        .pv-cn-main { font-size: 12.5px; line-height: 1.4; color: #2d323a; font-weight: 600; }
        .pv-jp-orig { font-size: 11.5px; line-height: 1.4; color: #334155; }
        .pv-inbox-jp { color: #5c6f82; }
        .pv-inbox-cn { color: #2d323a; font-weight: 600; }
        .pv-float-bar {
          display: flex; align-items: center; gap: 6px; padding: 4px 8px;
          border-radius: 6px; border: 1px solid rgba(255,255,255,0.22);
          color: #f8fafc; margin-bottom: 5px; line-height: 1.35;
        }
        .pv-jp-badge {
          background: #38bdf8; color: #0f172a; font-size: 9px; font-weight: 800;
          padding: 2px 4px; border-radius: 3px; flex: 0 0 auto;
        }
        .pv-float-text { flex: 1 1 auto; }
        .pv-copy-pill {
          background: rgba(51,65,85,0.85); color: #e2e8f0; border: 1px solid rgba(148,163,184,0.45);
          font-size: 9px; padding: 1px 5px; border-radius: 4px; flex: 0 0 auto;
        }
        .pv-bottom-sub {
          margin: 7px -9px 0; padding: 6px 10px; text-align: center;
          border-top: 2px solid rgba(56, 189, 248, 0.55); color: #ffffff;
          font-weight: 600; line-height: 1.35;
          text-shadow: 0 1px 3px rgba(0,0,0,0.95), 0 0 2px rgba(0,0,0,0.95);
        }
        .off-hint {
          background: rgba(30, 41, 59, 0.45); border: 1px dashed rgba(71, 85, 105, 0.55);
          border-radius: 8px; padding: 8px 10px; margin-bottom: 10px;
          font-size: 11px; color: #94a3b8;
        }
        .controls {
          background: rgba(30, 41, 59, 0.5); border: 1px solid rgba(71, 85, 105, 0.45);
          border-radius: 9px; padding: 9px 11px; margin-bottom: 10px;
        }
        .controls-hdr {
          font-size: 10.5px; font-weight: 700; color: #38bdf8; margin-bottom: 7px;
        }
        .slider-row {
          display: grid; grid-template-columns: 118px 1fr 56px; align-items: center;
          gap: 8px; margin-bottom: 7px; font-size: 11.5px; color: #cbd5e1;
        }
        .slider-row:last-child { margin-bottom: 0; }
        .val { text-align: right; font-family: ui-monospace, monospace; color: #7dd3fc; font-size: 11px; }
        input[type="range"] { width: 100%; accent-color: #38bdf8; cursor: pointer; }
        .checks {
          display: flex; flex-wrap: wrap; gap: 8px 14px; margin-top: 8px;
          padding-top: 7px; border-top: 1px solid rgba(71,85,105,0.4);
        }
        .chk { display: flex; align-items: center; gap: 5px; font-size: 11.5px; color: #e2e8f0; cursor: pointer; }
        .footer { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
        button.btn {
          background: #1e293b; color: #e2e8f0; border: 1px solid #475569;
          border-radius: 6px; padding: 4px 10px; cursor: pointer; font-size: 11.5px;
        }
        button.btn:hover { background: #334155; }
        button.mini { padding: 2px 8px; font-size: 10.5px; }

        @media (max-width: 520px) {
          .card { padding: 11px 12px; }
          .subtitle { display: none; }
          .mode-grid { gap: 6px; }
          .mode-card { padding: 7px 8px; }
          .mode-tag { display: none; }
          .slider-row { grid-template-columns: 102px 1fr 50px; gap: 6px; font-size: 11px; }
        }

        @media (max-height: 500px) {
          .card {
            padding: 9px 11px;
            max-height: calc(100dvh - 14px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
          }
          .hdr { margin-bottom: 7px; }
          .subtitle { display: none; }
          .mode-grid { grid-template-columns: repeat(4, 1fr); gap: 5px; margin-bottom: 7px; }
          .mode-card { padding: 6px 5px; text-align: center; }
          .mode-top { justify-content: center; margin-bottom: 0; }
          .full-title, .mode-tag, .mode-desc { display: none; }
          .short-title { display: inline; font-size: 11px; }
          .pv-hdr, #bi-preview-wrap { display: none; }
          .controls { padding: 7px 9px; margin-bottom: 7px; }
          .controls-hdr { margin-bottom: 5px; }
          .slider-row { margin-bottom: 5px; }
          .checks { margin-top: 6px; padding-top: 5px; gap: 6px 12px; }
        }
      </style>
      <div class="card">
        <div class="hdr">
          <div class="title-wrap">
            <span class="title">${APP_NAME} · 双语字幕</span>
            <span class="subtitle">实时生效 · 不污染履历</span>
          </div>
          <button type="button" class="btn" id="bi-close">关闭</button>
        </div>

        <div class="mode-grid">${cardsHtml}</div>

        <div class="pv-hdr">
          <span class="sec-title">实时效果预览</span>
          <button type="button" class="btn mini" id="bi-toggle-sample">
            ${this.previewLong ? "常规句预览" : "42 字长句预览"}
          </button>
        </div>
        <div id="bi-preview-wrap">${this.renderPreviewHtml(cfg)}</div>

        ${this.renderModeControlsHtml(cfg)}

        <div class="footer">
          <button type="button" class="btn" id="bi-reset">恢复默认</button>
          <span style="font-size:11px;color:#94a3b8;">本会话已缓存 ${this.store.size()} 条双语</span>
        </div>
      </div>
    `;
			this.bindEvents();
		}
		refreshPreviewOnly() {
			if (!this.shadow) return;
			const wrap = this.shadow.getElementById("bi-preview-wrap");
			if (wrap) wrap.innerHTML = this.renderPreviewHtml(this.store.getConfig());
		}
		bindEvents() {
			if (!this.shadow) return;
			this.shadow.getElementById("bi-close")?.addEventListener("click", () => this.hide());
			this.shadow.getElementById("bi-toggle-sample")?.addEventListener("click", () => {
				this.previewLong = !this.previewLong;
				this.render();
			});
			this.shadow.querySelectorAll(".mode-card").forEach((btn) => {
				btn.addEventListener("click", () => {
					const mode = btn.dataset.mode;
					this.store.updateConfig({ mode });
					this.render();
				});
			});
			const bindSlider = (inputId, valId, suffix, apply) => {
				const input = this.shadow.getElementById(inputId);
				const valEl = this.shadow.getElementById(valId);
				input?.addEventListener("input", () => {
					const num = Number(input.value);
					if (valEl) valEl.textContent = `${num}${suffix}`;
					this.store.updateConfig(apply(num));
					this.refreshPreviewOnly();
				});
			};
			bindSlider("bi-cps", "bi-cps-val", "字/秒", (n) => ({ typewriterCps: n }));
			bindSlider("bi-jp-scale", "bi-jp-scale-val", "%", (n) => ({ inBoxJpScale: n / 100 }));
			bindSlider("bi-cn-scale", "bi-cn-scale-val", "%", (n) => ({ inBoxCnScale: n / 100 }));
			bindSlider("bi-float-jp-size", "bi-float-jp-val", "px", (n) => ({ floatJpFontSize: n }));
			bindSlider("bi-bottom-cn-size", "bi-bottom-cn-val", "px", (n) => ({ bottomCnFontSize: n }));
			bindSlider("bi-opacity", "bi-opacity-val", "%", (n) => ({ overlayOpacity: n / 100 }));
			const syncDurChk = this.shadow.getElementById("bi-sync-duration");
			syncDurChk?.addEventListener("change", () => {
				this.store.updateConfig({ syncDurationToMain: syncDurChk.checked });
				this.render();
			});
			const copyChk = this.shadow.getElementById("bi-show-copy");
			copyChk?.addEventListener("change", () => {
				this.store.updateConfig({ showCopyButton: copyChk.checked });
				this.refreshPreviewOnly();
			});
			const outsideChk = this.shadow.getElementById("bi-outside");
			outsideChk?.addEventListener("change", () => {
				this.store.updateConfig({ bottomOutsideCanvas: outsideChk.checked });
				this.refreshPreviewOnly();
			});
			this.shadow.getElementById("bi-reset")?.addEventListener("click", () => {
				this.store.updateConfig({ ...DEFAULT_BILINGUAL_CONFIG });
				this.render();
				showToast("双语字幕设置已恢复默认", { variant: "info" });
			});
		}
	};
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
	function pickLocalCsvFile() {
		return new Promise((resolve) => {
			if (typeof document === "undefined") {
				resolve(null);
				return;
			}
			const input = document.createElement("input");
			input.type = "file";
			input.accept = ".csv,text/csv";
			input.style.display = "none";
			input.addEventListener("change", async () => {
				const file = input.files?.[0];
				input.remove();
				if (!file) {
					resolve(null);
					return;
				}
				resolve(await file.text());
			});
			(document.body ?? document.documentElement).appendChild(input);
			input.click();
		});
	}
	var DiagnosticsStore = class {
		state;
		listeners = new Set();
		constructor() {
			this.state = {
				version: APP_VERSION,
				enabled: true,
				boot: {
					require: {
						captured: false,
						method: "timeout",
						chunkVar: null,
						appBundle: null,
						elapsedMs: 0
					},
					ezg: {
						captured: false,
						method: "timeout",
						elapsedMs: 0
					}
				},
				modules: {},
				hooks: {
					story: { status: "pending" },
					phrase: { status: "pending" },
					text: { status: "pending" },
					api: { status: "pending" },
					resource: { status: "pending" },
					font: { status: "pending" }
				},
				data: {
					source: "未加载",
					version: "-",
					upstreamCommit: "-"
				},
				lastStory: null,
				resourceReplacedCount: 0,
				resourceMismatches: [],
				errors: []
			};
		}
		getSnapshot() {
			return this.state;
		}
		subscribe(listener) {
			this.listeners.add(listener);
			return () => this.listeners.delete(listener);
		}
		emit() {
			for (const fn of this.listeners) try {
				fn();
			} catch {}
		}
		setEnabled(enabled) {
			this.state.enabled = enabled;
			this.emit();
		}
		setRequireBoot(res) {
			this.state.boot.require = {
				captured: Boolean(res.require),
				method: res.method,
				chunkVar: res.chunkVar,
				appBundle: res.appBundle,
				elapsedMs: res.elapsedMs
			};
			this.emit();
		}
		setEzgBoot(res) {
			this.state.boot.ezg = {
				captured: Boolean(res.ezg),
				method: res.method,
				elapsedMs: res.elapsedMs
			};
			this.emit();
		}
		setModules(results) {
			const summary = {};
			for (const [name, res] of Object.entries(results)) summary[name] = {
				id: res.id,
				source: res.source
			};
			this.state.modules = summary;
			this.emit();
		}
		setHook(name, status, detail) {
			this.state.hooks[name] = {
				status,
				detail
			};
			this.emit();
		}
		setDataInfo(info) {
			this.state.data = {
				...this.state.data,
				...info
			};
			this.emit();
		}
		setLastStory(entry) {
			this.state.lastStory = entry;
			this.emit();
		}
		recordResourceReplaced() {
			this.state.resourceReplacedCount += 1;
			this.emit();
		}
		recordResourceMismatch(item) {
			if (this.state.resourceMismatches.length >= 20) return;
			if (this.state.resourceMismatches.some((x) => x.name === item.name)) return;
			this.state.resourceMismatches.push(item);
			this.emit();
		}
		recordError(scope, err) {
			const message = err instanceof Error ? err.message : String(err);
			this.state.errors.push({
				scope,
				message,
				at: new Date().toISOString()
			});
			if (this.state.errors.length > 50) this.state.errors.shift();
			this.emit();
		}
	};
	var DiagnosticsPanel = class {
		store;
		actions;
		host = null;
		shadow = null;
		visible = false;
		unsubscribe = null;
		keydownHandler = null;
		detachDrag = null;
		dragPos = null;
		constructor(store, actions) {
			this.store = store;
			this.actions = actions;
		}
		toggle() {
			if (this.visible) this.hide();
			else this.show();
		}
		show() {
			if (typeof document === "undefined") return;
			this.actions?.onBeforeShow?.();
			if (!this.host) this.mount();
			this.visible = true;
			if (this.host) this.host.style.display = "block";
			this.render();
		}
		hide() {
			this.visible = false;
			if (this.host) this.host.style.display = "none";
		}
		isVisible() {
			return this.visible;
		}
		refresh() {
			if (this.visible) this.render();
		}
		destroy() {
			this.detachDrag?.();
			this.detachDrag = null;
			if (this.keydownHandler && typeof window !== "undefined") {
				window.removeEventListener("keydown", this.keydownHandler);
				this.keydownHandler = null;
			}
			this.unsubscribe?.();
			this.unsubscribe = null;
			this.host?.remove();
			this.host = null;
			this.shadow = null;
		}
		mount() {
			const host = document.createElement("div");
			host.id = "sczh-diagnostics-host";
			host.style.position = "fixed";
			host.style.top = "max(12px, env(safe-area-inset-top, 12px))";
			host.style.left = "50%";
			host.style.transform = "translateX(-50%)";
			host.style.zIndex = "2147483647";
			host.style.display = "none";
			const shadow = host.attachShadow({ mode: "open" });
			(document.body ?? document.documentElement).appendChild(host);
			this.host = host;
			this.shadow = shadow;
			this.unsubscribe = this.store.subscribe(() => {
				if (this.visible) this.render();
			});
			if (typeof window !== "undefined" && !this.keydownHandler) {
				this.keydownHandler = (ev) => {
					if (ev.key === "Escape" && this.visible) this.hide();
				};
				window.addEventListener("keydown", this.keydownHandler);
			}
		}
		render() {
			if (!this.shadow) return;
			const s = this.store.getSnapshot();
			const badgeColor = (status) => {
				if (status === "ok" || status === "true") return "#22c55e";
				if (status === "failed") return "#ef4444";
				if (status === "notFound") return "#f59e0b";
				return "#94a3b8";
			};
			const hasProblem = s.errors.length > 0 || Object.values(s.hooks).some((entry) => entry.status === "failed");
			const modRows = Object.entries(s.modules).map(([name, info]) => `<tr><td>${name}</td><td><code>${info?.id ?? "-"}</code></td><td>${info?.source ?? "-"}</td></tr>`).join("");
			const hookPills = Object.entries(s.hooks).map(([name, entry]) => `<span class="pill" title="${entry.detail ?? entry.status}"><span class="dot" style="background:${badgeColor(entry.status)}"></span>${name}</span>`).join("");
			const hookDetailRows = Object.entries(s.hooks).map(([name, entry]) => `<tr><td>${name}</td><td><span class="dot" style="background:${badgeColor(entry.status)}"></span>${entry.status}</td><td>${entry.detail ?? ""}</td></tr>`).join("");
			const storyText = s.lastStory ? `${s.lastStory.matchedLines}/${s.lastStory.totalLines} (${s.lastStory.coveragePct}%) · ${s.lastStory.translator || "未知"}${s.lastStory.isAI ? " [AI]" : ""}` : "尚未加载剧情";
			const voiceInfo = this.actions?.getUntranslatedVoicesCsv?.() ?? {
				count: 0,
				csv: null
			};
			const bgmOn = this.actions?.isBgmBackgroundEnabled?.() ?? false;
			const fabVisible = this.actions?.isFloatingEntryVisible?.() ?? false;
			const storyHintsOn = this.actions?.isStoryHintsEnabled?.() ?? false;
			const biLabel = this.actions?.getBilingualModeLabel?.() ?? "设置";
			const mtLabel = this.actions?.getMtSummaryLabel?.() ?? "设置";
			const prevToolsOpen = this.shadow.getElementById("details-tools")?.hasAttribute("open") ?? false;
			const prevTechOpen = this.shadow.getElementById("details-tech")?.hasAttribute("open") ?? false;
			this.shadow.innerHTML = `
      <style>
        .card {
          box-sizing: border-box;
          width: 440px;
          max-width: calc(100vw - 16px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
          max-height: calc(100dvh - 24px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
          overflow-y: auto;
          overscroll-behavior: contain;
          background: rgba(15, 23, 42, 0.96); color: #e2e8f0;
          border: 1px solid rgba(56, 189, 248, 0.42); border-radius: 12px;
          padding: 13px 15px; font: 12px/1.45 system-ui, -apple-system, sans-serif;
          box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55); text-align: left;
        }
        .hdr { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; }
        .title { font-weight: 700; font-size: 14px; color: #38bdf8; }
        .quick-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 10px; }
        .q-tile {
          background: rgba(30, 41, 59, 0.84); border: 1px solid #334155; border-radius: 8px;
          padding: 7px 10px; display: flex; justify-content: space-between; align-items: center;
          gap: 6px; cursor: pointer; color: #f1f5f9; text-align: left;
          font: 12px/1.3 system-ui, -apple-system, sans-serif;
          transition: border-color 0.14s, background 0.14s;
        }
        .q-tile:hover { background: rgba(51, 65, 85, 0.88); border-color: #64748b; }
        .q-tile.active {
          background: rgba(16, 185, 129, 0.15); border-color: rgba(52, 211, 153, 0.55);
        }
        .q-name { font-weight: 600; font-size: 11.5px; }
        .q-val {
          font-size: 10px; padding: 1px 6px; border-radius: 99px; white-space: nowrap;
          background: rgba(56, 189, 248, 0.16); color: #7dd3fc;
        }
        .q-tile.active .q-val { background: rgba(16, 185, 129, 0.24); color: #6ee7b7; }
        .q-val.off { background: rgba(148, 163, 184, 0.16); color: #94a3b8; }
        .summary {
          background: rgba(30, 41, 59, 0.48); border: 1px solid rgba(71, 85, 105, 0.45);
          border-radius: 9px; padding: 9px 11px; margin-bottom: 9px;
        }
        .sum-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; font-size: 11.5px; margin-bottom: 5px; }
        .sum-row:last-of-type { margin-bottom: 0; }
        .sum-k { color: #94a3b8; flex: 0 0 auto; }
        .sum-v { color: #f1f5f9; font-weight: 600; text-align: right; overflow: hidden; text-overflow: ellipsis; }
        .inline-toggle {
          background: rgba(30, 41, 59, 0.9); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.4);
          border-radius: 99px; padding: 1px 8px; font-size: 10.5px; cursor: pointer; margin-left: 6px;
        }
        .inline-toggle:hover { background: rgba(51, 65, 85, 0.95); }
        .pills {
          display: flex; flex-wrap: wrap; gap: 5px;
          margin-top: 8px; padding-top: 7px; border-top: 1px solid rgba(71, 85, 105, 0.4);
        }
        .pill {
          display: inline-flex; align-items: center; gap: 4px;
          background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(148, 163, 184, 0.24);
          border-radius: 99px; padding: 2px 7px; font-size: 10.5px; color: #cbd5e1;
        }
        .dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; }
        details.tech {
          background: rgba(30, 41, 59, 0.45); border: 1px dashed rgba(148, 163, 184, 0.3);
          border-radius: 8px; padding: 6px 10px; margin-bottom: 8px;
        }
        details.tech summary {
          cursor: pointer; font-size: 11px; color: #94a3b8; user-select: none; list-style: none;
        }
        details.tech summary::-webkit-details-marker { display: none; }
        details.tech[open] summary { color: #7dd3fc; margin-bottom: 7px; }
        .tool-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
        .tool-toggle { width: 100%; margin-bottom: 7px; }
        .tool-sub { font-weight: 400; font-size: 10.5px; color: #94a3b8; }
        h4 { margin: 8px 0 4px; font-size: 10.5px; text-transform: uppercase; color: #94a3b8; }
        table { width: 100%; border-collapse: collapse; font-size: 11px; }
        td { padding: 3px 4px; border-bottom: 1px solid rgba(148, 163, 184, 0.16); word-break: break-word; }
        code { background: rgba(148, 163, 184, 0.16); padding: 1px 4px; border-radius: 4px; font-family: ui-monospace, monospace; font-size: 10.5px; }
        .muted { color: #94a3b8; font-size: 11px; }
        .btns { display: flex; gap: 7px; flex-wrap: wrap; margin-top: 2px; }
        button.btn {
          background: #1e293b; color: #e2e8f0; border: 1px solid #475569;
          border-radius: 6px; padding: 5px 10px; cursor: pointer; font-size: 11.5px;
        }
        button.btn:hover { background: #334155; }
        button.tool-btn {
          background: #1e293b; color: #e2e8f0; border: 1px solid #475569;
          border-radius: 6px; padding: 5px 8px; cursor: pointer; font-size: 11px; text-align: left;
        }
        button.tool-btn:hover { background: #334155; }

        @media (max-width: 460px) {
          .card { padding: 11px 12px; }
          .quick-grid, .tool-grid { grid-template-columns: 1fr; }
        }
        @media (max-height: 500px) {
          .card {
            padding: 9px 11px;
            max-height: calc(100dvh - 14px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
          }
          .quick-grid { gap: 5px; margin-bottom: 7px; }
          .q-tile { padding: 5px 8px; }
          .summary { padding: 7px 9px; margin-bottom: 7px; }
        }
      </style>
      <div class="card">
        <div class="hdr" id="diag-drag-hdr" title="按住标题栏可拖动面板">
          <div class="title"><span style="color:#64748b;margin-right:5px;letter-spacing:-1px">⋮⋮</span>${APP_NAME} v${s.version}</div>
          <button type="button" class="btn" id="btn-close">关闭</button>
        </div>

        <div class="quick-grid">
          <button type="button" class="q-tile" id="btn-bilingual">
            <span class="q-name">双语字幕</span>
            <span class="q-val">${biLabel} ▸</span>
          </button>
          <button type="button" class="q-tile" id="btn-mt">
            <span class="q-name">实时机翻</span>
            <span class="q-val ${mtLabel === "已关闭" ? "off" : ""}">${mtLabel} ▸</span>
          </button>
          <button type="button" class="q-tile ${bgmOn ? "active" : ""}" id="btn-bgm">
            <span class="q-name">BGM 后台播放</span>
            <span class="q-val ${bgmOn ? "" : "off"}">${bgmOn ? "已开启" : "已关闭"}</span>
          </button>
          <button type="button" class="q-tile ${fabVisible ? "active" : ""}" id="btn-fab">
            <span class="q-name">页内悬浮入口</span>
            <span class="q-val ${fabVisible ? "" : "off"}">${fabVisible ? "已显示" : "已隐藏"}</span>
          </button>
        </div>

        <div class="summary">
          <div class="sum-row">
            <span class="sum-k">汉化总开关 / 数据</span>
            <span class="sum-v">
              ${s.enabled ? "已启用" : "已暂停"} · v${s.data.version}
              <button type="button" class="inline-toggle" id="btn-toggle-enabled">${s.enabled ? "停用" : "启用"}</button>
            </span>
          </div>
          <div class="sum-row">
            <span class="sum-k">当前剧情覆盖</span>
            <span class="sum-v">${storyText}</span>
          </div>
          <div class="pills">${hookPills}</div>
        </div>

        <details class="tech" id="details-tools" ${prevToolsOpen ? "open" : ""}>
          <summary>▸ 译者与数据工具（CSV 导入导出 / 数据源 / 清缓存）</summary>
          <button type="button" class="q-tile tool-toggle ${storyHintsOn ? "active" : ""}" id="btn-story-hints">
            <span class="q-name">进剧情底部提示弹窗<span class="tool-sub">（预览 / 机翻 / 未翻）</span></span>
            <span class="q-val ${storyHintsOn ? "" : "off"}">${storyHintsOn ? "已开启" : "已关闭"}</span>
          </button>
          <div class="tool-grid">
            <button type="button" class="tool-btn" id="btn-export-story">导出当前剧情原文 CSV</button>
            <button type="button" class="tool-btn" id="btn-import-preview">导入本地剧情 CSV 预览</button>
            <button type="button" class="tool-btn" id="btn-custom-source">设置自定义数据源</button>
            <button type="button" class="tool-btn" id="btn-clear">清空本地翻译缓存</button>
          </div>
        </details>

        <details class="tech" id="details-tech" ${prevTechOpen || hasProblem ? "open" : ""}>
          <summary>▸ 底层运行详情（Boot / 模块 ID / 错误日志 ${s.errors.length}）</summary>
          <div class="muted">主包：<code>${s.boot.require.appBundle ?? "未知"}</code> · 源：<code>${s.data.source}</code> · 上游：<code>${s.data.upstreamCommit}</code></div>
          <h4>Boot 捕获</h4>
          <div>require: <b>${s.boot.require.captured ? "OK" : "FAIL"}</b> (${s.boot.require.method}, ${s.boot.require.elapsedMs}ms, chunk=<code>${s.boot.require.chunkVar ?? "-"}</code>)</div>
          <div>ezg: <b>${s.boot.ezg.captured ? "OK" : "FAIL"}</b> (${s.boot.ezg.method}, ${s.boot.ezg.elapsedMs}ms)</div>
          <h4>模块定位</h4>
          <table><tbody>${modRows || "<tr><td colspan=\"3\" class=\"muted\">等待定位...</td></tr>"}</tbody></table>
          <h4>Hook 明细</h4>
          <table><tbody>${hookDetailRows}</tbody></table>
          <h4>最近错误 (${s.errors.length})</h4>
          <div class="muted">${s.errors.slice(-3).map((e) => `[${e.scope}] ${e.message}`).join("<br/>") || "无"}</div>
        </details>

        <div class="btns">
          <button type="button" class="btn" id="btn-copy">复制诊断报告</button>
          <button type="button" class="btn" id="btn-copy-voices">复制未翻语音(${voiceInfo.count})</button>
        </div>
      </div>
    `;
			this.detachDrag?.();
			this.detachDrag = null;
			const dragHdr = this.shadow.getElementById("diag-drag-hdr");
			if (dragHdr && this.host) this.detachDrag = attachPanelDrag({
				host: this.host,
				handle: dragHdr,
				positionRef: this.dragPos,
				onPositionChange: (pos) => {
					this.dragPos = pos;
				}
			});
			this.shadow.getElementById("btn-close")?.addEventListener("click", () => this.hide());
			this.shadow.getElementById("btn-bilingual")?.addEventListener("click", () => {
				this.actions?.onOpenBilingualSettings?.();
			});
			this.shadow.getElementById("btn-mt")?.addEventListener("click", () => {
				this.actions?.onOpenMtSettings?.();
			});
			this.shadow.getElementById("btn-bgm")?.addEventListener("click", () => {
				const next = this.actions?.onToggleBgmBackground?.();
				if (typeof next === "boolean") showToast(`BGM 后台播放已${next ? "开启（切后台不断音）" : "关闭"}`, { variant: "info" });
				this.render();
			});
			this.shadow.getElementById("btn-fab")?.addEventListener("click", () => {
				const next = this.actions?.onToggleFloatingEntry?.();
				if (typeof next === "boolean") showToast(`页内悬浮入口已${next ? "显示" : "隐藏"}`, { variant: "info" });
				this.render();
			});
			this.shadow.getElementById("btn-story-hints")?.addEventListener("click", () => {
				const next = this.actions?.onToggleStoryHints?.();
				if (typeof next === "boolean") showToast(`进剧情底部提示弹窗已${next ? "开启" : "关闭"}`, { variant: "info" });
				this.render();
			});
			this.shadow.getElementById("btn-toggle-enabled")?.addEventListener("click", () => {
				const next = this.actions?.onToggleEnabled?.();
				showToast(`${APP_NAME} 汉化开关：${typeof next === "boolean" ? next ? "启用" : "停用" : "已切换"}，刷新页面后生效`, { variant: "info" });
				this.render();
			});
			this.shadow.getElementById("btn-export-story")?.addEventListener("click", () => {
				const exported = this.actions?.editor?.exportLastStoryCsv();
				if (!exported) {
					showToast("当前尚未加载任何剧情，无法导出 CSV", { variant: "warn" });
					return;
				}
				triggerTextDownload(exported.filename, exported.content);
				showToast(`已导出：${exported.filename}`, { variant: "info" });
			});
			this.shadow.getElementById("btn-import-preview")?.addEventListener("click", async () => {
				const text = await pickLocalCsvFile();
				if (!text) return;
				const parsed = this.actions?.editor?.setPreviewCsv(text);
				if (!parsed) {
					showToast("CSV 缺少有效 info 行，无法绑定剧情路径", { variant: "warn" });
					return;
				}
				showToast(`已载入本地预览（${parsed.infoPath}），重新进入剧情生效`, { variant: "info" });
			});
			this.shadow.getElementById("btn-custom-source")?.addEventListener("click", () => {
				const current = readCustomSource() ?? "";
				const next = prompt("输入自定义数据源根 URL（例如 http://127.0.0.1:8787/），留空则恢复默认 GitHub Pages / jsDelivr 源：", current);
				if (next === null) return;
				writeCustomSource(next);
				showToast(next.trim() ? `自定义源已设为：${next.trim()}（刷新生效）` : "已恢复默认数据源（刷新生效）", { variant: "info" });
			});
			this.shadow.getElementById("btn-clear")?.addEventListener("click", async () => {
				await this.actions?.onClearCache?.();
				showToast("本地翻译缓存已清空", { variant: "info" });
			});
			this.shadow.getElementById("btn-copy")?.addEventListener("click", () => {
				const text = JSON.stringify(this.store.getSnapshot(), null, 2);
				navigator.clipboard?.writeText(text);
				showToast("诊断报告已复制到剪贴板", { variant: "info" });
			});
			this.shadow.getElementById("btn-copy-voices")?.addEventListener("click", () => {
				const latest = this.actions?.getUntranslatedVoicesCsv?.();
				if (latest?.csv) {
					navigator.clipboard?.writeText(latest.csv);
					showToast(`已复制 ${latest.count} 条未翻语音 CSV`, { variant: "info" });
				} else showToast("当前暂未记录未翻语音", { variant: "info" });
			});
		}
	};
	var FLOATING_ENTRY_VISIBLE_KEY = "sczh:floatingEntryVisible";
	var FLOATING_ENTRY_POS_KEY = "sczh:floatingEntryPos";
	var DEFAULT_POSITION = {
		side: "right",
		topRatio: .34
	};
	var DRAG_THRESHOLD_PX = 6;
	var PILL_HEIGHT = 42;
	function detectDefaultFloatingEntryVisible(env) {
		if (!(env && typeof env.hasGmMenu === "boolean" ? env.hasGmMenu : typeof GM_registerMenuCommand === "function")) return true;
		if (env && typeof env.coarsePointer === "boolean" ? env.coarsePointer : typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches) return true;
		if ((env && typeof env.maxTouchPoints === "number" ? env.maxTouchPoints : typeof navigator !== "undefined" && typeof navigator.maxTouchPoints === "number" ? navigator.maxTouchPoints : 0) > 0) return true;
		const ua = env && typeof env.userAgent === "string" ? env.userAgent : typeof navigator !== "undefined" ? navigator.userAgent : "";
		return /Android|iPhone|iPad|iPod|Mobile|XBrowser|Kiwi/i.test(ua);
	}
	function clampTopRatio(ratio) {
		if (typeof ratio !== "number" || !Number.isFinite(ratio)) return DEFAULT_POSITION.topRatio;
		return Math.min(.88, Math.max(.06, ratio));
	}
	function snapFloatingPosition(options) {
		const vw = Math.max(1, options.viewportWidth);
		const vh = Math.max(1, options.viewportHeight);
		const pillH = options.pillHeight ?? PILL_HEIGHT;
		const safeTop = options.safeTop ?? 10;
		const safeBottom = options.safeBottom ?? 10;
		const clampedTop = Math.min(Math.max(safeTop, options.top), Math.max(safeTop, vh - safeBottom - pillH));
		return {
			side: options.centerX < vw / 2 ? "left" : "right",
			topRatio: clampTopRatio(clampedTop / vh)
		};
	}
	function computeDockedTopPx(topRatio, viewportHeight, pillHeight = PILL_HEIGHT, safeTop = 10, safeBottom = 10) {
		const vh = Math.max(pillHeight + safeTop + safeBottom, viewportHeight);
		const raw = Math.round(clampTopRatio(topRatio) * vh);
		return Math.min(Math.max(safeTop, raw), Math.max(safeTop, vh - safeBottom - pillHeight));
	}
	function escapeHtml(text) {
		return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
	}
	var FloatingEntry = class {
		options;
		storage;
		host = null;
		shadow = null;
		visible;
		menuOpen = false;
		position;
		listeners = new Set();
		resizeHandler = null;
		keydownHandler = null;
		outsidePointerHandler = null;
		domReadyHandler = null;
		constructor(options) {
			this.options = options;
			this.storage = options.storage ?? (typeof localStorage !== "undefined" ? localStorage : null);
			this.visible = typeof options.initialVisible === "boolean" ? options.initialVisible : this.readPersistedVisible(options.deviceEnv);
			this.position = this.readPersistedPosition();
		}
		readPersistedVisible(deviceEnv) {
			try {
				const saved = this.storage?.getItem(FLOATING_ENTRY_VISIBLE_KEY);
				if (saved === "on") return true;
				if (saved === "off") return false;
			} catch {}
			return detectDefaultFloatingEntryVisible(deviceEnv);
		}
		persistVisible(next) {
			try {
				this.storage?.setItem(FLOATING_ENTRY_VISIBLE_KEY, next ? "on" : "off");
			} catch {}
		}
		readPersistedPosition() {
			try {
				const raw = this.storage?.getItem(FLOATING_ENTRY_POS_KEY);
				if (!raw) return { ...DEFAULT_POSITION };
				const parsed = JSON.parse(raw);
				return {
					side: parsed.side === "left" ? "left" : "right",
					topRatio: clampTopRatio(parsed.topRatio ?? DEFAULT_POSITION.topRatio)
				};
			} catch {
				return { ...DEFAULT_POSITION };
			}
		}
		persistPosition(pos) {
			try {
				this.storage?.setItem(FLOATING_ENTRY_POS_KEY, JSON.stringify(pos));
			} catch {}
		}
		isVisible() {
			return this.visible;
		}
		getPosition() {
			return { ...this.position };
		}
		setVisible(next, persist = true) {
			const normalized = Boolean(next);
			this.visible = normalized;
			if (!normalized) this.menuOpen = false;
			if (persist) this.persistVisible(normalized);
			if (normalized) {
				this.mount();
				if (this.host) this.host.style.display = "block";
				this.render();
			} else if (this.host) this.host.style.display = "none";
			this.emit();
			return this.visible;
		}
		toggleVisible() {
			return this.setVisible(!this.visible, true);
		}
		closeMenu() {
			if (!this.menuOpen) return;
			this.menuOpen = false;
			this.render();
		}
		refresh() {
			if (!this.visible || !this.shadow) return;
			this.render();
		}
		subscribe(listener) {
			this.listeners.add(listener);
			return () => {
				this.listeners.delete(listener);
			};
		}
		emit() {
			for (const fn of this.listeners) try {
				fn(this.visible);
			} catch {}
		}
		mount() {
			if (typeof document === "undefined") return;
			if (this.host) {
				this.host.style.display = this.visible ? "block" : "none";
				if (this.visible) this.render();
				return;
			}
			const doMount = () => {
				if (this.host) return;
				const parent = document.body ?? document.documentElement;
				if (!parent) return;
				const host = document.createElement("div");
				host.id = "sczh-floating-entry-host";
				host.style.position = "fixed";
				host.style.inset = "0";
				host.style.pointerEvents = "none";
				host.style.zIndex = "2147483645";
				host.style.display = this.visible ? "block" : "none";
				const shadow = host.attachShadow({ mode: "open" });
				parent.appendChild(host);
				this.host = host;
				this.shadow = shadow;
				if (typeof window !== "undefined" && !this.resizeHandler) {
					this.resizeHandler = () => {
						if (this.visible && this.shadow) this.render();
					};
					window.addEventListener("resize", this.resizeHandler, { passive: true });
					window.visualViewport?.addEventListener("resize", this.resizeHandler, { passive: true });
				}
				if (typeof window !== "undefined" && !this.keydownHandler) {
					this.keydownHandler = (ev) => {
						if (ev.key === "Escape" && this.menuOpen) this.closeMenu();
					};
					window.addEventListener("keydown", this.keydownHandler);
				}
				if (typeof document !== "undefined" && !this.outsidePointerHandler) {
					this.outsidePointerHandler = (ev) => {
						if (!this.menuOpen || !this.host) return;
						if (!(typeof ev.composedPath === "function" ? ev.composedPath() : []).includes(this.host)) this.closeMenu();
					};
					document.addEventListener("pointerdown", this.outsidePointerHandler, true);
				}
				if (this.visible) this.render();
			};
			if (document.body) doMount();
			else if (document.readyState === "loading") {
				this.domReadyHandler = () => {
					doMount();
				};
				document.addEventListener("DOMContentLoaded", this.domReadyHandler, { once: true });
			} else doMount();
		}
		destroy() {
			if (this.domReadyHandler && typeof document !== "undefined") {
				document.removeEventListener("DOMContentLoaded", this.domReadyHandler);
				this.domReadyHandler = null;
			}
			if (this.resizeHandler && typeof window !== "undefined") {
				window.removeEventListener("resize", this.resizeHandler);
				window.visualViewport?.removeEventListener("resize", this.resizeHandler);
				this.resizeHandler = null;
			}
			if (this.keydownHandler && typeof window !== "undefined") {
				window.removeEventListener("keydown", this.keydownHandler);
				this.keydownHandler = null;
			}
			if (this.outsidePointerHandler && typeof document !== "undefined") {
				document.removeEventListener("pointerdown", this.outsidePointerHandler, true);
				this.outsidePointerHandler = null;
			}
			this.host?.remove();
			this.host = null;
			this.shadow = null;
		}
		getViewportSize() {
			if (typeof window === "undefined") return {
				vw: 800,
				vh: 450
			};
			const vv = window.visualViewport;
			return {
				vw: Math.round(vv?.width || window.innerWidth || 800),
				vh: Math.round(vv?.height || window.innerHeight || 450)
			};
		}
		render() {
			if (!this.shadow) return;
			const { vh } = this.getViewportSize();
			const topPx = computeDockedTopPx(this.position.topRatio, vh, PILL_HEIGHT, 12, 16);
			const isLeft = this.position.side === "left";
			const bgmOn = this.options.isBgmBackgroundEnabled();
			const biLabel = escapeHtml(this.options.getBilingualModeLabel());
			const mtLabel = escapeHtml(this.options.getMtSummaryLabel());
			const popTopPx = Math.min(Math.max(10, topPx - 48), Math.max(10, vh - 236));
			this.shadow.innerHTML = `
      <style>
        .pill {
          position: fixed;
          top: ${topPx}px;
          ${isLeft ? "left: env(safe-area-inset-left, 0px);" : "right: env(safe-area-inset-right, 0px);"}
          pointer-events: auto;
          touch-action: none;
          user-select: none;
          -webkit-user-select: none;
          width: 34px;
          height: ${PILL_HEIGHT}px;
          border-radius: ${isLeft ? "0 12px 12px 0" : "12px 0 0 12px"};
          background: rgba(15, 23, 42, ${this.menuOpen ? "0.94" : "0.62"});
          border: 1px solid rgba(56, 189, 248, ${this.menuOpen ? "0.85" : "0.48"});
          ${isLeft ? "border-left: none;" : "border-right: none;"}
          color: #38bdf8;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 2px;
          cursor: grab;
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          font: 800 12px/1 system-ui, -apple-system, sans-serif;
          transition: opacity 0.16s ease, background 0.16s ease;
          opacity: ${this.menuOpen ? "1" : "0.68"};
        }
        .pill:hover, .pill.dragging { opacity: 1; background: rgba(15, 23, 42, 0.94); }
        .pill.dragging { cursor: grabbing; border-radius: 12px; border: 1px solid rgba(56, 189, 248, 0.85); }
        .dot {
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: ${bgmOn ? "#34d399" : "rgba(148, 163, 184, 0.45)"};
        }
        .popover {
          position: fixed;
          top: ${popTopPx}px;
          ${isLeft ? "left: calc(42px + env(safe-area-inset-left, 0px));" : "right: calc(42px + env(safe-area-inset-right, 0px));"}
          pointer-events: auto;
          width: 196px;
          max-width: calc(100vw - 56px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
          max-height: calc(100dvh - 20px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
          overflow-y: auto;
          background: rgba(15, 23, 42, 0.96);
          border: 1px solid rgba(56, 189, 248, 0.48);
          border-radius: 11px;
          padding: 7px;
          box-shadow: 0 14px 34px rgba(0, 0, 0, 0.58);
          color: #e2e8f0;
          font: 12px/1.4 system-ui, -apple-system, sans-serif;
          display: ${this.menuOpen ? "block" : "none"};
        }
        .pop-hdr {
          font-size: 10.5px;
          font-weight: 700;
          color: #38bdf8;
          padding: 2px 7px 6px;
          border-bottom: 1px solid rgba(71, 85, 105, 0.4);
          margin-bottom: 4px;
        }
        .item {
          width: 100%;
          border: none;
          background: transparent;
          color: #e2e8f0;
          border-radius: 7px;
          padding: 7px 8px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          font: 12px/1.3 system-ui, -apple-system, sans-serif;
          text-align: left;
        }
        .item:hover { background: rgba(51, 65, 85, 0.72); }
        .item.active { background: rgba(16, 185, 129, 0.16); color: #a7f3d0; }
        .item.muted { color: #94a3b8; font-size: 11px; }
        .badge {
          font-size: 10px;
          padding: 1px 6px;
          border-radius: 99px;
          background: rgba(56, 189, 248, 0.16);
          color: #7dd3fc;
          white-space: nowrap;
        }
        .item.active .badge { background: rgba(16, 185, 129, 0.24); color: #6ee7b7; }
        .sep { height: 1px; background: rgba(71, 85, 105, 0.36); margin: 4px 0; }
      </style>
      <button type="button" class="pill" id="sczh-fab-pill" aria-label="${APP_NAME} 快捷入口" title="${APP_NAME} 快捷菜单（可拖动贴边）">
        <span>中</span>
        <span class="dot" aria-hidden="true"></span>
      </button>
      <div class="popover" id="sczh-fab-pop" role="menu">
        <div class="pop-hdr">${APP_NAME} 快捷菜单</div>
        <button type="button" class="item" id="fab-bilingual">
          <span>双语字幕设置</span>
          <span class="badge">${biLabel}</span>
        </button>
        <button type="button" class="item" id="fab-mt">
          <span>实时机翻设置</span>
          <span class="badge">${mtLabel}</span>
        </button>
        <button type="button" class="item" id="fab-diag">
          <span>控制与诊断面板</span>
          <span class="badge">打开</span>
        </button>
        <button type="button" class="item ${bgmOn ? "active" : ""}" id="fab-bgm">
          <span>BGM 后台播放</span>
          <span class="badge">${bgmOn ? "开" : "关"}</span>
        </button>
        <div class="sep"></div>
        <button type="button" class="item muted" id="fab-hide">
          <span>隐藏悬浮入口</span>
          <span>×</span>
        </button>
      </div>
    `;
			this.bindEvents();
		}
		bindEvents() {
			if (!this.shadow) return;
			const pill = this.shadow.getElementById("sczh-fab-pill");
			if (pill) {
				let dragging = false;
				let moved = false;
				let startX = 0;
				let startY = 0;
				let startLeft = 0;
				let startTop = 0;
				let currentLeft = 0;
				let currentTop = 0;
				const onPointerMove = (ev) => {
					if (!dragging) return;
					const dx = ev.clientX - startX;
					const dy = ev.clientY - startY;
					if (!moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
						moved = true;
						this.menuOpen = false;
						const pop = this.shadow?.getElementById("sczh-fab-pop");
						if (pop) pop.style.display = "none";
						pill.classList.add("dragging");
					}
					if (!moved) return;
					const { vw, vh } = this.getViewportSize();
					currentLeft = Math.min(Math.max(0, startLeft + dx), Math.max(0, vw - 34));
					currentTop = Math.min(Math.max(8, startTop + dy), Math.max(8, vh - PILL_HEIGHT - 8));
					pill.style.left = `${Math.round(currentLeft)}px`;
					pill.style.right = "auto";
					pill.style.top = `${Math.round(currentTop)}px`;
				};
				const finishDrag = (ev) => {
					if (!dragging) return;
					dragging = false;
					pill.classList.remove("dragging");
					if (typeof pill.releasePointerCapture === "function") try {
						pill.releasePointerCapture(ev.pointerId);
					} catch {}
					if (moved) {
						const { vw, vh } = this.getViewportSize();
						this.position = snapFloatingPosition({
							centerX: currentLeft + 17,
							top: currentTop,
							viewportWidth: vw,
							viewportHeight: vh,
							pillHeight: PILL_HEIGHT
						});
						this.persistPosition(this.position);
						this.render();
					} else {
						this.menuOpen = !this.menuOpen;
						this.render();
					}
				};
				pill.addEventListener("pointerdown", (ev) => {
					if (ev.button !== 0 && ev.pointerType === "mouse") return;
					dragging = true;
					moved = false;
					startX = ev.clientX;
					startY = ev.clientY;
					const rect = pill.getBoundingClientRect();
					startLeft = rect.left;
					startTop = rect.top;
					currentLeft = rect.left;
					currentTop = rect.top;
					if (typeof pill.setPointerCapture === "function") try {
						pill.setPointerCapture(ev.pointerId);
					} catch {}
				});
				pill.addEventListener("pointermove", onPointerMove);
				pill.addEventListener("pointerup", finishDrag);
				pill.addEventListener("pointercancel", finishDrag);
			}
			this.shadow.getElementById("fab-bilingual")?.addEventListener("click", () => {
				this.menuOpen = false;
				this.render();
				this.options.onOpenBilingual();
			});
			this.shadow.getElementById("fab-mt")?.addEventListener("click", () => {
				this.menuOpen = false;
				this.render();
				this.options.onOpenMt();
			});
			this.shadow.getElementById("fab-diag")?.addEventListener("click", () => {
				this.menuOpen = false;
				this.render();
				this.options.onOpenDiagnostics();
			});
			this.shadow.getElementById("fab-bgm")?.addEventListener("click", () => {
				const next = this.options.onToggleBgmBackground();
				this.render();
				showToast(`BGM 后台播放已${next ? "开启（切后台不断音）" : "关闭"}`, { variant: "info" });
			});
			this.shadow.getElementById("fab-hide")?.addEventListener("click", () => {
				this.setVisible(false, true);
				showToast("悬浮入口已隐藏（可在油猴菜单或控制面板中重新显示）", { variant: "info" });
			});
		}
	};
	function registerUserscriptMenus(actions) {
		if (typeof GM_registerMenuCommand !== "function") return;
		GM_registerMenuCommand(`打开控制与诊断面板 (v${APP_VERSION})`, () => {
			actions.panel.toggle();
		});
		if (actions.bilingualPanel) GM_registerMenuCommand("双语字幕设置", () => {
			actions.bilingualPanel?.toggle();
		});
		if (actions.mtPanel) GM_registerMenuCommand("实时机翻设置", () => {
			actions.mtPanel?.toggle();
		});
		if (actions.onToggleBgmBackground) GM_registerMenuCommand("切换 BGM 后台播放", () => {
			showToast(`BGM 后台播放已${actions.onToggleBgmBackground?.() ? "开启（切后台不断音）" : "关闭"}`, { variant: "info" });
		});
	}
	function formatMtSummaryLabel(cfg) {
		if (!cfg.enabled) return "已关闭";
		switch (cfg.provider) {
			case "free-google": return "免费保底";
			case "zhipu": return "智谱";
			case "siliconflow": return "硅基流动";
			case "gemini": return "Gemini";
			case "deepseek": return "DeepSeek";
			case "openrouter": return "OpenRouter";
			case "opencode-go": return "OpenCode";
			case "ollama": return "Ollama";
			case "caiyun": return "彩云";
			default: return "自定义 AI";
		}
	}
	function escapeAttr(val) {
		return val.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
	}
	var TranslateSettingsPanel = class {
		translator;
		options;
		host = null;
		shadow = null;
		visible = false;
		keydownHandler = null;
		constructor(translator, options = {}) {
			this.translator = translator;
			this.options = options;
		}
		toggle() {
			if (this.visible) this.hide();
			else this.show();
		}
		show() {
			if (typeof document === "undefined") return;
			this.options.onBeforeShow?.();
			if (!this.host) this.mount();
			this.visible = true;
			if (this.host) this.host.style.display = "block";
			this.render();
		}
		hide() {
			this.visible = false;
			if (this.host) this.host.style.display = "none";
		}
		isVisible() {
			return this.visible;
		}
		destroy() {
			if (this.keydownHandler && typeof window !== "undefined") {
				window.removeEventListener("keydown", this.keydownHandler);
				this.keydownHandler = null;
			}
			this.host?.remove();
			this.host = null;
			this.shadow = null;
		}
		mount() {
			const host = document.createElement("div");
			host.id = "sczh-mt-settings-host";
			host.style.position = "fixed";
			host.style.top = "max(12px, env(safe-area-inset-top, 12px))";
			host.style.left = "50%";
			host.style.transform = "translateX(-50%)";
			host.style.zIndex = "2147483647";
			host.style.display = "none";
			const shadow = host.attachShadow({ mode: "open" });
			(document.body ?? document.documentElement).appendChild(host);
			this.host = host;
			this.shadow = shadow;
			if (typeof window !== "undefined" && !this.keydownHandler) {
				this.keydownHandler = (ev) => {
					if (ev.key === "Escape" && this.visible) this.hide();
				};
				window.addEventListener("keydown", this.keydownHandler);
			}
		}
		render() {
			if (!this.shadow) return;
			const cfg = this.translator.getConfig();
			const currentPreset = getMtPreset(cfg.provider);
			const isFree = cfg.provider === "free-google";
			const openAdvanced = cfg.provider === "openai-compat" || cfg.provider === "ollama" || Boolean(cfg.customPrompt.trim()) || Boolean(cfg.baseUrl) && cfg.baseUrl !== currentPreset.defaultBaseUrl;
			const presetOptions = MT_PRESETS.map((p) => `<option value="${p.id}" ${p.id === cfg.provider ? "selected" : ""}>${escapeAttr(p.label)}</option>`).join("");
			this.shadow.innerHTML = `
      <style>
        .card {
          box-sizing: border-box;
          width: 440px;
          max-width: calc(100vw - 16px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
          max-height: calc(100dvh - 24px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
          overflow-y: auto;
          overscroll-behavior: contain;
          background: rgba(15, 23, 42, 0.96); color: #e2e8f0;
          border: 1px solid rgba(56, 189, 248, 0.45); border-radius: 12px;
          padding: 13px 15px; font: 12px/1.45 system-ui, -apple-system, sans-serif;
          box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55); text-align: left;
        }
        .hdr { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 9px; }
        .title { font-weight: 700; font-size: 14px; color: #38bdf8; }
        .note {
          background: rgba(56, 189, 248, 0.11); border: 1px solid rgba(56, 189, 248, 0.25);
          border-radius: 7px; padding: 6px 9px; font-size: 11px; color: #bae6fd; margin-bottom: 9px;
        }
        .row { margin-bottom: 8px; }
        .row label { display: block; font-size: 11px; color: #94a3b8; margin-bottom: 3px; }
        .checks { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 9px; }
        .chk { display: flex; align-items: center; gap: 6px; font-size: 11.5px; color: #f1f5f9; cursor: pointer; }
        input[type="text"], input[type="password"], select, textarea {
          width: 100%; box-sizing: border-box; background: #0f172a; color: #f8fafc;
          border: 1px solid #334155; border-radius: 6px; padding: 6px 8px;
          font: 12px/1.4 ui-monospace, SFMono-Regular, Consolas, monospace;
        }
        textarea { min-height: 48px; resize: vertical; font-family: system-ui, sans-serif; }
        .hint { font-size: 11px; color: #94a3b8; margin-top: 4px; }
        .key-wrap { display: flex; gap: 6px; }
        .key-wrap input { flex: 1; min-width: 0; }
        .hidden { display: none !important; }
        details.adv {
          background: rgba(30, 41, 59, 0.45);
          border: 1px dashed rgba(148, 163, 184, 0.3);
          border-radius: 8px;
          padding: 6px 10px;
          margin-bottom: 10px;
        }
        details.adv summary {
          cursor: pointer;
          font-size: 11px;
          color: #94a3b8;
          user-select: none;
          list-style: none;
        }
        details.adv summary::-webkit-details-marker { display: none; }
        details.adv[open] summary { color: #7dd3fc; margin-bottom: 8px; }
        .btns { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 10px; }
        button {
          background: #1e293b; color: #e2e8f0; border: 1px solid #475569;
          border-radius: 6px; padding: 5px 11px; cursor: pointer; font-size: 11.5px;
        }
        button:hover { background: #334155; }
        button.primary { background: #0284c7; border-color: #0ea5e9; color: #fff; font-weight: 600; }
        button.primary:hover { background: #0369a1; }
        .status { margin-top: 9px; padding: 7px 9px; border-radius: 6px; font-size: 11px; display: none; word-break: break-all; white-space: pre-line; }
        .status.ok { display: block; background: rgba(34, 197, 94, 0.14); border: 1px solid rgba(34, 197, 94, 0.4); color: #bbf7d0; }
        .status.err { display: block; background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(239, 68, 68, 0.4); color: #fecaca; }
        .status.info { display: block; background: rgba(148, 163, 184, 0.14); border: 1px solid rgba(148, 163, 184, 0.35); color: #e2e8f0; }

        @media (max-width: 460px) {
          .card { padding: 11px 12px; }
          .checks { grid-template-columns: 1fr; }
        }
        @media (max-height: 500px) {
          .card {
            padding: 9px 11px;
            max-height: calc(100dvh - 14px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
          }
          .note { padding: 4px 8px; margin-bottom: 7px; font-size: 10.5px; }
          .row { margin-bottom: 6px; }
        }
      </style>
      <div class="card">
        <div class="hdr">
          <div class="title">${APP_NAME} · 实时机翻设置</div>
          <button type="button" id="mt-close">关闭</button>
        </div>
        <div class="note">
          优先级：<b>社区人工 &gt; 本地人工 &gt; 离线 AI &gt; 实时机翻</b>（默认关闭防卡顿；Key 仅存本机，译文缓存于 IndexedDB）。
        </div>
        <div class="checks">
          <label class="chk"><input type="checkbox" id="mt-enabled" ${cfg.enabled ? "checked" : ""} /> 启用实时机翻</label>
          <label class="chk"><input type="checkbox" id="mt-fallback" ${cfg.fallbackToFree ? "checked" : ""} /> 失败时自动免费保底</label>
          <label class="chk"><input type="checkbox" id="mt-stories" ${cfg.translateStories ? "checked" : ""} /> 未翻剧情自动机翻</label>
          <label class="chk"><input type="checkbox" id="mt-voices" ${cfg.translateVoices ? "checked" : ""} /> 未翻语音自动机翻</label>
        </div>
        <div class="row">
          <label for="mt-provider">翻译引擎预设</label>
          <select id="mt-provider">${presetOptions}</select>
          <div class="hint" id="mt-hint">${escapeAttr(currentPreset.hint)}</div>
        </div>
        <div class="row ${isFree || !currentPreset.requiresKey ? "hidden" : ""}" id="mt-key-row">
          <label for="mt-key">API Key / Token（仅保存在本机浏览器）</label>
          <div class="key-wrap">
            <input type="password" id="mt-key" value="${escapeAttr(cfg.apiKey)}" placeholder="sk-... / AIza... / Token" />
            <button type="button" id="mt-toggle-key">显示</button>
          </div>
        </div>
        <div class="row ${isFree ? "hidden" : ""}" id="mt-model-row">
          <label for="mt-model">模型名称（Model）</label>
          <input type="text" id="mt-model" value="${escapeAttr(cfg.model)}" />
        </div>
        <details class="adv ${isFree ? "hidden" : ""}" id="mt-advanced" ${openAdvanced ? "open" : ""}>
          <summary>▸ 高级选项（Endpoint 接口地址 / 自定义系统提示词）</summary>
          <div class="row">
            <label for="mt-url">API 接口地址（Endpoint）</label>
            <input type="text" id="mt-url" value="${escapeAttr(cfg.baseUrl)}" />
          </div>
          <div class="row" style="margin-bottom:0;">
            <label for="mt-prompt">自定义系统提示词（留空使用内置 283 术语提示词）</label>
            <textarea id="mt-prompt" placeholder="留空即可获得内置 283 角色译名与口癖提示词">${escapeAttr(cfg.customPrompt)}</textarea>
          </div>
        </details>
        <div class="btns">
          <button type="button" class="primary" id="mt-save">保存设置</button>
          <button type="button" id="mt-test">测试连接</button>
          <button type="button" id="mt-clear-cache">清空机翻缓存</button>
        </div>
        <div class="status" id="mt-status"></div>
      </div>
    `;
			const q = (id) => this.shadow.getElementById(id);
			const providerEl = q("mt-provider");
			const urlEl = q("mt-url");
			const modelEl = q("mt-model");
			const keyEl = q("mt-key");
			const hintEl = q("mt-hint");
			const promptEl = q("mt-prompt");
			const statusEl = q("mt-status");
			const keyRow = q("mt-key-row");
			const modelRow = q("mt-model-row");
			const advEl = q("mt-advanced");
			const syncPresetVisibility = (providerId) => {
				const preset = getMtPreset(providerId);
				const freeMode = providerId === "free-google";
				keyRow.classList.toggle("hidden", freeMode || !preset.requiresKey);
				modelRow.classList.toggle("hidden", freeMode);
				advEl.classList.toggle("hidden", freeMode);
				advEl.open = providerId === "openai-compat" || providerId === "ollama";
			};
			const readForm = () => {
				const provider = providerEl.value;
				const preset = getMtPreset(provider);
				return {
					enabled: q("mt-enabled").checked,
					fallbackToFree: q("mt-fallback").checked,
					translateStories: q("mt-stories").checked,
					translateVoices: q("mt-voices").checked,
					provider,
					baseUrl: urlEl.value.trim() || preset.defaultBaseUrl,
					model: modelEl.value.trim() || preset.defaultModel,
					apiKey: keyEl.value.trim(),
					timeoutMs: cfg.timeoutMs,
					customPrompt: promptEl.value
				};
			};
			const setStatus = (cls, msg) => {
				statusEl.className = `status ${cls}`;
				statusEl.textContent = msg;
			};
			providerEl.addEventListener("change", () => {
				const providerId = providerEl.value;
				const preset = getMtPreset(providerId);
				urlEl.value = preset.defaultBaseUrl;
				modelEl.value = preset.defaultModel;
				hintEl.textContent = preset.hint;
				syncPresetVisibility(providerId);
			});
			q("mt-toggle-key").addEventListener("click", (ev) => {
				const btn = ev.currentTarget;
				if (keyEl.type === "password") {
					keyEl.type = "text";
					btn.textContent = "隐藏";
				} else {
					keyEl.type = "password";
					btn.textContent = "显示";
				}
			});
			q("mt-close").addEventListener("click", () => this.hide());
			q("mt-save").addEventListener("click", () => {
				const next = readForm();
				this.translator.updateConfig(next);
				this.options.onConfigChange?.();
				setStatus("ok", next.enabled ? `已启用并保存：${getMtPreset(next.provider).label}（建议点「测试连接」验证连通性）` : "已保存（当前实时机翻为关闭状态）。");
				showToast("实时机翻设置已保存", { variant: "info" });
			});
			q("mt-test").addEventListener("click", async () => {
				const next = readForm();
				this.translator.updateConfig(next);
				this.options.onConfigChange?.();
				setStatus("info", "正在发送测试台词，请稍候...");
				const res = await this.translator.testConnection();
				if (res.ok) {
					const tag = res.usedFallback ? "（已自动降级至免费保底）" : "";
					setStatus("ok", `连接成功 [${res.engineLabel}]${tag} · ${res.elapsedMs}ms\n示例译文：${res.sampleOutput}`);
				} else setStatus("err", `测试失败 (${res.elapsedMs}ms)：${res.error}`);
			});
			q("mt-clear-cache").addEventListener("click", async () => {
				await this.translator.clearCache();
				setStatus("ok", "已清空所有本地机翻缓存，重新进入剧情将重新翻译。");
				showToast("机翻缓存已清空", { variant: "info" });
			});
		}
	};
	var ENABLED_STORAGE_KEY = "sczh:enabled";
	function readEnabledFlag() {
		try {
			return localStorage.getItem(ENABLED_STORAGE_KEY) !== "off";
		} catch {
			return true;
		}
	}
	function toggleEnabledFlag() {
		const next = !readEnabledFlag();
		try {
			localStorage.setItem(ENABLED_STORAGE_KEY, next ? "on" : "off");
		} catch {}
		return next;
	}
	async function bootstrap() {
		const readyState = typeof document !== "undefined" ? document.readyState : "unknown";
		const href = typeof location !== "undefined" ? location.href : "unknown";
		const enabled = readEnabledFlag();
		console.info(`[${APP_NAME}] v${APP_VERSION} loaded (enabled=${enabled}, readyState=${readyState}, url=${href})`);
		const repo = new DataRepository();
		const diag = new DiagnosticsStore();
		const editor = new StoryEditorStore();
		const translator = new RuntimeTranslator();
		const bilingual = new BilingualStore();
		const bilingualOverlay = new BilingualOverlay(bilingual);
		const bgmController = new BackgroundBgmController();
		diag.setEnabled(enabled);
		let panel;
		let bilingualPanel;
		let mtPanel;
		let floatingEntry;
		const closeOtherPanels = (except) => {
			floatingEntry?.closeMenu();
			if (except !== "diag") panel?.hide();
			if (except !== "bilingual") bilingualPanel?.hide();
			if (except !== "mt") mtPanel?.hide();
		};
		bilingualPanel = new BilingualSettingsPanel(bilingual, { onBeforeShow: () => closeOtherPanels("bilingual") });
		mtPanel = new TranslateSettingsPanel(translator, {
			onBeforeShow: () => closeOtherPanels("mt"),
			onConfigChange: () => {
				floatingEntry?.refresh();
				panel?.refresh();
			}
		});
		panel = new DiagnosticsPanel(diag, {
			editor,
			onBeforeShow: () => closeOtherPanels("diag"),
			onClearCache: () => repo.clearCache(),
			onToggleEnabled: () => {
				const next = toggleEnabledFlag();
				diag.setEnabled(next);
				return next;
			},
			onOpenMtSettings: () => mtPanel.show(),
			onOpenBilingualSettings: () => bilingualPanel.show(),
			onToggleBgmBackground: () => bgmController.toggle(),
			isBgmBackgroundEnabled: () => bgmController.isEnabled(),
			onToggleFloatingEntry: () => floatingEntry.toggleVisible(),
			isFloatingEntryVisible: () => floatingEntry.isVisible(),
			onToggleStoryHints: () => toggleStoryHintsFlag(),
			isStoryHintsEnabled: () => readStoryHintsFlag(),
			getBilingualModeLabel: () => formatBilingualModeLabel(bilingual.getMode()),
			getMtSummaryLabel: () => formatMtSummaryLabel(translator.getConfig()),
			getUntranslatedVoicesCsv: () => ({
				count: editor.getUntranslatedVoiceCount(),
				csv: editor.exportUntranslatedVoicesCsv()
			})
		});
		floatingEntry = new FloatingEntry({
			getBilingualModeLabel: () => formatBilingualModeLabel(bilingual.getMode()),
			getMtSummaryLabel: () => formatMtSummaryLabel(translator.getConfig()),
			isBgmBackgroundEnabled: () => bgmController.isEnabled(),
			onOpenBilingual: () => bilingualPanel.toggle(),
			onOpenMt: () => mtPanel.toggle(),
			onOpenDiagnostics: () => panel.toggle(),
			onToggleBgmBackground: () => bgmController.toggle()
		});
		floatingEntry.mount();
		bilingual.subscribe(() => {
			floatingEntry.refresh();
			panel.refresh();
		});
		bgmController.subscribe(() => {
			floatingEntry.refresh();
			panel.refresh();
		});
		floatingEntry.subscribe(() => {
			panel.refresh();
		});
		registerUserscriptMenus({
			panel,
			mtPanel,
			bilingualPanel,
			onToggleBgmBackground: () => bgmController.toggle()
		});
		if (!enabled) return;
		bgmController.install();
		const ezgHandle = installEzgCapture({ timeoutMs: 3e4 });
		const reqHandle = installRequireCapture({
			timeoutMs: 3e4,
			validateRequire: isShinyColorsGameRequire
		});
		let fontHookStarted = false;
		let fontHookPromise = null;
		const manifestPromise = repo.getManifest().then((loaded) => {
			diag.setDataInfo({
				source: loaded.source,
				version: loaded.manifest.version,
				upstreamCommit: loaded.manifest.upstreamCommit.slice(0, 8)
			});
			Promise.allSettled([
				repo.getPhraseMap(),
				repo.getCommonTextMap(),
				repo.getTypeTextMap(),
				repo.getIdolNameMap(),
				repo.getImageMap(),
				repo.getPictureMap()
			]);
			if (typeof document !== "undefined" && document.head) {
				fontHookStarted = true;
				fontHookPromise = installFontHook({
					modules: {},
					repo,
					diag,
					editor,
					translator,
					bilingual,
					bilingualOverlay,
					showStoryHints: () => readStoryHintsFlag()
				});
			}
			return loaded;
		}).catch((err) => {
			diag.recordError("manifest", err);
			diag.setDataInfo({ source: "加载失败（降级）" });
			return null;
		});
		installApiHook({
			modules: {},
			repo,
			diag,
			editor,
			translator
		});
		const reqRes = await reqHandle.promise;
		let manifestGraceTimer = null;
		const loadedManifest = await Promise.race([manifestPromise.finally(() => {
			if (manifestGraceTimer !== null) {
				clearTimeout(manifestGraceTimer);
				manifestGraceTimer = null;
			}
		}), new Promise((resolve) => {
			manifestGraceTimer = setTimeout(() => {
				manifestGraceTimer = null;
				resolve(null);
			}, 1200);
		})]);
		const capturedEzg = ezgHandle.getCurrent();
		ezgHandle.cleanup();
		diag.setRequireBoot(reqRes);
		const modules = locateAllModules(reqRes.require, {
			appBundle: reqRes.appBundle,
			ezgFallback: capturedEzg,
			extraHints: loadedManifest?.manifest.moduleHints,
			names: [
				"AOBA",
				"SCENARIO",
				"PHRASE",
				"WEBP"
			]
		});
		diag.setEzgBoot({
			ezg: capturedEzg ?? modules.AOBA?.value ?? null,
			method: capturedEzg ? "defineProperty" : modules.AOBA?.value ? "existing" : "timeout",
			elapsedMs: reqRes.elapsedMs
		});
		diag.setModules(modules);
		const hookCtx = {
			modules,
			repo,
			diag,
			editor,
			translator,
			bilingual,
			bilingualOverlay,
			showStoryHints: () => readStoryHintsFlag()
		};
		const rawScenarioMod = modules.SCENARIO?.value;
		const rawScenarioModule = rawScenarioMod && typeof rawScenarioMod.load === "function" ? rawScenarioMod : null;
		const rawScenarioLoadFn = rawScenarioModule && typeof rawScenarioModule.load === "function" ? rawScenarioModule.load.bind(rawScenarioModule) : null;
		try {
			getPageWindow().__sczhRuntimeBridge = {
				require: reqRes.require,
				appBundle: reqRes.appBundle,
				moduleHints: loadedManifest?.manifest.moduleHints,
				rawScenarioModule,
				rawScenarioLoad: rawScenarioLoadFn,
				getStoryIndexKeys: async () => Array.from((await repo.getStoryIndex()).keys()),
				getLastStory: () => editor.getLastStory()
			};
		} catch {}
		installStoryHook(hookCtx);
		await Promise.allSettled([
			installPhraseHook(hookCtx),
			installTextHook(hookCtx),
			fontHookStarted && fontHookPromise ? fontHookPromise : installFontHook(hookCtx),
			installResourceHook(hookCtx)
		]);
		console.info(`[${APP_NAME}] Ready:`, diag.getSnapshot().hooks);
	}
	bootstrap();
})();
