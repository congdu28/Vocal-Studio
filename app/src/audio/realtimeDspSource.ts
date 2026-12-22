import { StudioParams } from '../types/studio';

export type RealtimeMonitorMode = 'after' | 'before';

export interface RealtimeAudioEvent {
  type: 'booted' | 'vocalReady' | 'beatReady' | 'tick' | 'ended' | 'error';
  duration?: number;
  peaks?: number[];
  time?: number;
  playing?: boolean;
  peakL?: number;
  peakR?: number;
  message?: string;
}

export interface StudioDspRuntime {
  loadArrayBuffer: (
    slot: 'vocal' | 'beat',
    arrayBuffer: ArrayBuffer,
    options?: { preservePosition?: boolean }
  ) => Promise<void>;
  clearSlot: (slot: 'vocal' | 'beat') => void;
  play: (atSec?: number) => Promise<void>;
  pause: () => void;
  seek: (sec: number) => void;
  setParams: (params: StudioParams) => void;
  setMonitorMode: (mode: RealtimeMonitorMode) => void;
  setTrim: (startSec: number, endSec: number) => void;
  setPlaybackRate: (rate: number) => void;
  dispose: () => void;
}

/**
 * Shared JS source for the Web Audio DSP Engine (injected into hidden WebView on native).
 * Exact 1:1 mirror of Vocal Studio's FFmpeg filter chain (filterChain.ts).
 */
const ENGINE_SCRIPT = `(function () {
  var defaultParams = {
    denoise: 45, dereverb: 40, declip: true, isolateVocal: false,
    pitchSemitones: 0, warmth: 35, brightness: 15, deess: true,
    compression: 55, doubler: 24, reverb: 48, echo: 18,
    loudnorm: true, vocalGain: 100, beatGain: 80, syncMs: 0,
    trimStart: 0, trimEnd: 0
  };

  function post(evt) {
    try {
      if (window.__VS_ON_EVENT) {
        window.__VS_ON_EVENT(evt);
      } else if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(evt));
      }
    } catch (_e) {}
  }

  function makeImpulseResponse(ctx, seconds, decay) {
    var rate = ctx.sampleRate;
    var length = Math.max(1, Math.floor(rate * seconds));
    var impulse = ctx.createBuffer(2, length, rate);
    for (var ch = 0; ch < 2; ch++) {
      var data = impulse.getChannelData(ch);
      var seed = ch === 0 ? 1234567 : 7654321;
      for (var i = 0; i < length; i++) {
        seed = (seed * 16807) % 2147483647;
        var white = ((seed - 1) / 1073741823.5) - 1;
        var env = Math.pow(1 - i / length, decay);
        var earlyBoost = i < rate * 0.045 ? 0.55 + (i / (rate * 0.045)) * 0.45 : 1;
        data[i] = white * env * earlyBoost * 0.55;
      }
    }
    return impulse;
  }

  function extractPeaks(audioBuffer, bars) {
    var count = bars || 72;
    var ch0 = audioBuffer.getChannelData(0);
    var ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : null;
    var len = ch0.length;
    if (len < count) return new Array(count).fill(0.15);
    var block = Math.max(1, Math.floor(len / count));
    var peaks = new Array(count);
    var maxPeak = 0;
    for (var i = 0; i < count; i++) {
      var start = i * block;
      var end = i === count - 1 ? len : Math.min(len, start + block);
      var stride = Math.max(1, Math.floor((end - start) / 256));
      var localMax = 0;
      for (var j = start; j < end; j += stride) {
        var a = Math.abs(ch0[j]);
        if (ch1) {
          var b = Math.abs(ch1[j]);
          if (b > a) a = b;
        }
        if (a > localMax) localMax = a;
      }
      peaks[i] = localMax;
      if (localMax > maxPeak) maxPeak = localMax;
    }
    if (maxPeak <= 0.0001) return new Array(count).fill(0.12);
    return peaks.map(function (p) {
      var val = Math.pow(p / maxPeak, 0.72);
      return Number(Math.max(0.08, Math.min(1, val)).toFixed(3));
    });
  }

  function createEngine() {
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    var ctx = null;
    var nodes = null;

    var vocalBuffer = null;
    var beatBuffer = null;
    var vocalSource = null;
    var beatSource = null;

    var params = Object.assign({}, defaultParams);
    var monitorMode = 'after';
    var trimStart = 0;
    var trimEnd = 0;

    var isPlaying = false;
    var startCtxTime = 0;
    var startOffset = 0;
    var pauseOffset = 0;
    var playbackRate = 1.0;
    var lastSyncMs = 0;
    var tickTimer = null;

    function ensureContext() {
      if (ctx) return ctx;
      ctx = new AudioCtx();

      // Master bus + limiter + stereo VU analysers
      var masterLimiter = ctx.createDynamicsCompressor();
      masterLimiter.threshold.value = -1.5;
      masterLimiter.knee.value = 3;
      masterLimiter.ratio.value = 20;
      masterLimiter.attack.value = 0.003;
      masterLimiter.release.value = 0.06;

      var vuSplitter = ctx.createChannelSplitter(2);
      var analyserL = ctx.createAnalyser();
      var analyserR = ctx.createAnalyser();
      analyserL.fftSize = 256;
      analyserR.fftSize = 256;
      var timeBufL = new Float32Array(analyserL.fftSize);
      var timeBufR = new Float32Array(analyserR.fftSize);

      masterLimiter.connect(ctx.destination);
      masterLimiter.connect(vuSplitter);
      vuSplitter.connect(analyserL, 0);
      vuSplitter.connect(analyserR, 1);

      // Vocal input split -> dry original bypass vs studio DSP chain
      var vocalInput = ctx.createGain();
      var originalBusGain = ctx.createGain();
      var studioBusGain = ctx.createGain();
      var vocalLevelGain = ctx.createGain();

      vocalInput.connect(originalBusGain);
      originalBusGain.connect(masterLimiter);

      // 1-7 EQ & cleanup filters
      var highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';

      var dereverb1 = ctx.createBiquadFilter();
      dereverb1.type = 'peaking';
      dereverb1.Q.value = 1.4;

      var dereverb2 = ctx.createBiquadFilter();
      dereverb2.type = 'peaking';
      dereverb2.frequency.value = 620;
      dereverb2.Q.value = 1.6;

      var warmthEq = ctx.createBiquadFilter();
      warmthEq.type = 'peaking';
      warmthEq.frequency.value = 160;
      warmthEq.Q.value = 1.0;

      var presenceEq = ctx.createBiquadFilter();
      presenceEq.type = 'peaking';
      presenceEq.frequency.value = 3600;
      presenceEq.Q.value = 1.1;

      var airEq = ctx.createBiquadFilter();
      airEq.type = 'highshelf';
      airEq.frequency.value = 10000;

      var deessEq = ctx.createBiquadFilter();
      deessEq.type = 'peaking';
      deessEq.frequency.value = 6800;
      deessEq.Q.value = 2.2;

      // 8 Compressor + Makeup
      var compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -20;
      compressor.knee.value = 12;
      compressor.attack.value = 0.01;
      compressor.release.value = 0.14;
      var compMakeupGain = ctx.createGain();

      vocalInput.connect(highpass);
      highpass.connect(dereverb1);
      dereverb1.connect(dereverb2);
      dereverb2.connect(warmthEq);
      warmthEq.connect(presenceEq);
      presenceEq.connect(airEq);
      airEq.connect(deessEq);
      deessEq.connect(compressor);
      compressor.connect(compMakeupGain);

      // 8.5 Vocal Doubler (Haas L 11ms / R 19ms)
      var dblDryGain = ctx.createGain();
      var dblHp = ctx.createBiquadFilter();
      dblHp.type = 'highpass';
      dblHp.frequency.value = 240;
      var dblLp = ctx.createBiquadFilter();
      dblLp.type = 'lowpass';
      dblLp.frequency.value = 6500;
      var dblSplit = ctx.createChannelSplitter(2);
      var dblDelayL = ctx.createDelay(0.1);
      dblDelayL.delayTime.value = 0.011;
      var dblDelayR = ctx.createDelay(0.1);
      dblDelayR.delayTime.value = 0.019;
      var dblMerge = ctx.createChannelMerger(2);
      var dblWetGain = ctx.createGain();
      var dblOut = ctx.createGain();

      compMakeupGain.connect(dblDryGain);
      dblDryGain.connect(dblOut);

      compMakeupGain.connect(dblHp);
      dblHp.connect(dblLp);
      dblLp.connect(dblSplit);
      dblSplit.connect(dblDelayL, 0);
      dblSplit.connect(dblDelayR, 1);
      dblDelayL.connect(dblMerge, 0, 0);
      dblDelayR.connect(dblMerge, 0, 1);
      dblMerge.connect(dblWetGain);
      dblWetGain.connect(dblOut);

      // 9 Studio Reverb (24ms pre-delay + synthetic stereo IR)
      var revDryGain = ctx.createGain();
      var revHp = ctx.createBiquadFilter();
      revHp.type = 'highpass';
      revHp.frequency.value = 260;
      var revPreDelay = ctx.createDelay(0.2);
      revPreDelay.delayTime.value = 0.024;
      var revConvolver = ctx.createConvolver();
      revConvolver.buffer = makeImpulseResponse(ctx, 2.2, 2.6);
      var revLp = ctx.createBiquadFilter();
      revLp.type = 'lowpass';
      revLp.frequency.value = 5000;
      var revWetGain = ctx.createGain();
      var revOut = ctx.createGain();

      dblOut.connect(revDryGain);
      revDryGain.connect(revOut);

      dblOut.connect(revHp);
      revHp.connect(revPreDelay);
      revPreDelay.connect(revConvolver);
      revConvolver.connect(revLp);
      revLp.connect(revWetGain);
      revWetGain.connect(revOut);

      // 10 Echo / Delay (260ms feedback delay)
      var echoHp = ctx.createBiquadFilter();
      echoHp.type = 'highpass';
      echoHp.frequency.value = 300;
      var echoDelay = ctx.createDelay(1.0);
      echoDelay.delayTime.value = 0.26;
      var echoFeedback = ctx.createGain();
      var echoLp = ctx.createBiquadFilter();
      echoLp.type = 'lowpass';
      echoLp.frequency.value = 4200;
      var echoWetGain = ctx.createGain();

      revOut.connect(vocalLevelGain);

      revOut.connect(echoHp);
      echoHp.connect(echoDelay);
      echoDelay.connect(echoLp);
      echoLp.connect(echoFeedback);
      echoFeedback.connect(echoDelay);
      echoLp.connect(echoWetGain);
      echoWetGain.connect(vocalLevelGain);

      vocalLevelGain.connect(studioBusGain);
      studioBusGain.connect(masterLimiter);

      // Beat Karaoke path
      var beatInput = ctx.createGain();
      var beatPocketEq = ctx.createBiquadFilter();
      beatPocketEq.type = 'peaking';
      beatPocketEq.frequency.value = 2400;
      beatPocketEq.Q.value = 1.0;
      beatPocketEq.gain.value = -2.5;
      var beatGainNode = ctx.createGain();

      beatInput.connect(beatPocketEq);
      beatPocketEq.connect(beatGainNode);
      beatGainNode.connect(masterLimiter);

      nodes = {
        masterLimiter: masterLimiter,
        analyserL: analyserL,
        analyserR: analyserR,
        timeBufL: timeBufL,
        timeBufR: timeBufR,
        vocalInput: vocalInput,
        originalBusGain: originalBusGain,
        studioBusGain: studioBusGain,
        vocalLevelGain: vocalLevelGain,
        highpass: highpass,
        dereverb1: dereverb1,
        dereverb2: dereverb2,
        warmthEq: warmthEq,
        presenceEq: presenceEq,
        airEq: airEq,
        deessEq: deessEq,
        compressor: compressor,
        compMakeupGain: compMakeupGain,
        dblDryGain: dblDryGain,
        dblWetGain: dblWetGain,
        revDryGain: revDryGain,
        revWetGain: revWetGain,
        echoFeedback: echoFeedback,
        echoWetGain: echoWetGain,
        beatInput: beatInput,
        beatGainNode: beatGainNode
      };

      applyParamsNow(params);
      applyMonitorNow(monitorMode);
      return ctx;
    }

    function applyMonitorNow(mode) {
      if (!nodes || !ctx) return;
      var now = ctx.currentTime;
      var isAfter = mode !== 'before';
      nodes.studioBusGain.gain.setTargetAtTime(isAfter ? 1 : 0, now, 0.015);
      nodes.originalBusGain.gain.setTargetAtTime(isAfter ? 0 : 1, now, 0.015);
    }

    function applyParamsNow(p) {
      if (!nodes || !ctx) return;
      var now = ctx.currentTime;
      var denoise = Number(p.denoise) || 0;
      var dereverb = Number(p.dereverb) || 0;
      var warmth = Number(p.warmth) || 0;
      var brightness = Number(p.brightness) || 0;
      var compression = Number(p.compression) || 0;
      var doubler = Number(p.doubler) || 0;
      var reverb = Number(p.reverb) || 0;
      var echo = Number(p.echo) || 0;
      var vocalGain = Number(p.vocalGain);
      if (!isFinite(vocalGain)) vocalGain = 100;
      var beatGain = Number(p.beatGain);
      if (!isFinite(beatGain)) beatGain = 80;

      nodes.highpass.frequency.setTargetAtTime(75 + (denoise / 100) * 35, now, 0.02);

      if (dereverb > 0) {
        var dr = dereverb / 100;
        nodes.dereverb1.frequency.setTargetAtTime(320, now, 0.02);
        nodes.dereverb1.gain.setTargetAtTime(-1.2 - dr * 3.8, now, 0.02);
        nodes.dereverb2.gain.setTargetAtTime(-0.6 - dr * 2.9, now, 0.02);
      } else {
        nodes.dereverb1.frequency.setTargetAtTime(280, now, 0.02);
        nodes.dereverb1.gain.setTargetAtTime(-2.2, now, 0.02);
        nodes.dereverb2.gain.setTargetAtTime(0, now, 0.02);
      }

      nodes.warmthEq.gain.setTargetAtTime((warmth / 100) * 6.5, now, 0.02);
      nodes.presenceEq.gain.setTargetAtTime((brightness / 100) * 5.5, now, 0.02);
      nodes.airEq.gain.setTargetAtTime((brightness / 100) * 4.5, now, 0.02);
      nodes.deessEq.gain.setTargetAtTime(p.deess ? -3.5 : 0, now, 0.02);

      if (compression > 0) {
        var ratio = 1.5 + (compression / 100) * 4.5;
        var makeupDb = 1.0 + (compression / 100) * 4.5;
        nodes.compressor.threshold.setTargetAtTime(-20, now, 0.02);
        nodes.compressor.ratio.setTargetAtTime(ratio, now, 0.02);
        nodes.compMakeupGain.gain.setTargetAtTime(Math.pow(10, makeupDb / 20), now, 0.02);
      } else {
        nodes.compressor.ratio.setTargetAtTime(1, now, 0.02);
        nodes.compMakeupGain.gain.setTargetAtTime(1, now, 0.02);
      }

      var dblWet = (doubler / 100) * 0.34;
      nodes.dblWetGain.gain.setTargetAtTime(dblWet, now, 0.02);
      nodes.dblDryGain.gain.setTargetAtTime(1 - dblWet * 0.2, now, 0.02);

      var revWet = (reverb / 100) * 0.45;
      nodes.revWetGain.gain.setTargetAtTime(revWet, now, 0.02);
      nodes.revDryGain.gain.setTargetAtTime(1 - revWet * 0.25, now, 0.02);

      var echoWet = (echo / 100) * 0.36;
      var echoFb = Math.min(0.55, 0.22 + (echo / 100) * 0.26);
      nodes.echoWetGain.gain.setTargetAtTime(echoWet, now, 0.02);
      nodes.echoFeedback.gain.setTargetAtTime(echoFb, now, 0.02);

      nodes.vocalLevelGain.gain.setTargetAtTime(Math.max(0.05, vocalGain / 100), now, 0.02);
      nodes.beatGainNode.gain.setTargetAtTime(Math.max(0, beatGain / 100), now, 0.02);
    }

    function stopSources() {
      if (vocalSource) {
        try { vocalSource.onended = null; vocalSource.stop(); vocalSource.disconnect(); } catch (_e) {}
        vocalSource = null;
      }
      if (beatSource) {
        try { beatSource.stop(); beatSource.disconnect(); } catch (_e) {}
        beatSource = null;
      }
    }

    function stopTick() {
      if (tickTimer) {
        clearInterval(tickTimer);
        tickTimer = null;
      }
    }

    function getEffectiveEnd() {
      if (!vocalBuffer) return 0;
      return (trimEnd > trimStart && trimEnd < vocalBuffer.duration) ? trimEnd : vocalBuffer.duration;
    }

    function getCurrentTime() {
      if (!vocalBuffer) return 0;
      if (!isPlaying || !ctx) return pauseOffset;
      var elapsed = Math.max(0, ctx.currentTime - startCtxTime);
      return Math.min(getEffectiveEnd(), startOffset + elapsed * playbackRate);
    }

    function computePeak(analyser, buf) {
      analyser.getFloatTimeDomainData(buf);
      var max = 0;
      for (var i = 0; i < buf.length; i++) {
        var v = Math.abs(buf[i]);
        if (v > max) max = v;
      }
      return Math.min(1, Number(Math.pow(max, 0.7).toFixed(3)));
    }

    function startTick() {
      stopTick();
      tickTimer = setInterval(function () {
        if (!isPlaying || !vocalBuffer || !nodes) {
          stopTick();
          return;
        }
        var cur = getCurrentTime();
        var end = getEffectiveEnd();
        if (cur >= end - 0.03) {
          stopSources();
          isPlaying = false;
          pauseOffset = end;
          stopTick();
          post({ type: 'tick', time: end, playing: false, peakL: 0, peakR: 0 });
          post({ type: 'ended', time: end });
          return;
        }
        post({
          type: 'tick',
          time: Number(cur.toFixed(3)),
          playing: true,
          peakL: computePeak(nodes.analyserL, nodes.timeBufL),
          peakR: computePeak(nodes.analyserR, nodes.timeBufR)
        });
      }, 80);
    }

    function startPlaybackAt(offsetSec) {
      if (!vocalBuffer) return;
      ensureContext();
      stopSources();

      var end = getEffectiveEnd();
      var startAt = offsetSec;
      if (!isFinite(startAt) || startAt < trimStart || startAt >= end - 0.08) {
        startAt = Math.max(0, Math.min(trimStart, Math.max(0, vocalBuffer.duration - 0.1)));
      }
      var syncSec = (Number(params.syncMs) || 0) / 1000;
      lastSyncMs = Number(params.syncMs) || 0;

      var now = ctx.currentTime + 0.025;
      vocalSource = ctx.createBufferSource();
      vocalSource.buffer = vocalBuffer;
      vocalSource.playbackRate.value = playbackRate;
      vocalSource.connect(nodes.vocalInput);

      var vWhen = syncSec > 0 && beatBuffer ? now + syncSec / playbackRate : now;
      vocalSource.start(vWhen, startAt);

      if (beatBuffer) {
        var beatOffset = Math.max(0, startAt);
        if (beatOffset < beatBuffer.duration - 0.05) {
          beatSource = ctx.createBufferSource();
          beatSource.buffer = beatBuffer;
          beatSource.playbackRate.value = playbackRate;
          beatSource.connect(nodes.beatInput);
          var bWhen = syncSec < 0 ? now + Math.abs(syncSec) / playbackRate : now;
          beatSource.start(bWhen, beatOffset);
        }
      }

      startCtxTime = now;
      startOffset = startAt;
      pauseOffset = startAt;
      isPlaying = true;
      startTick();
      post({ type: 'tick', time: startAt, playing: true, peakL: 0, peakR: 0 });
    }

    return {
      loadArrayBuffer: function (slot, arrayBuffer, opts) {
        ensureContext();
        var preserve = Boolean(opts && opts.preservePosition);
        var wasPlaying = isPlaying;
        var prevTime = getCurrentTime();
        return ctx.decodeAudioData(arrayBuffer.slice(0)).then(function (decoded) {
          if (slot === 'vocal') {
            stopSources();
            vocalBuffer = decoded;
            if (!preserve) {
              isPlaying = false;
              pauseOffset = Math.max(0, Math.min(trimStart, decoded.duration));
              stopTick();
            }
            var peaks = extractPeaks(decoded, 72);
            post({
              type: 'vocalReady',
              duration: Number(decoded.duration.toFixed(2)),
              peaks: peaks
            });
            if (preserve && wasPlaying) {
              startPlaybackAt(Math.min(prevTime, Math.max(0, decoded.duration - 0.1)));
            } else if (preserve) {
              pauseOffset = Math.min(prevTime, Math.max(0, decoded.duration - 0.1));
            }
          } else {
            beatBuffer = decoded;
            post({
              type: 'beatReady',
              duration: Number(decoded.duration.toFixed(2))
            });
            if (isPlaying) {
              startPlaybackAt(getCurrentTime());
            }
          }
        }).catch(function (err) {
          post({ type: 'error', message: (err && err.message) ? err.message : 'Không giải mã được âm thanh.' });
        });
      },
      clearSlot: function (slot) {
        if (slot === 'vocal') {
          stopSources();
          stopTick();
          isPlaying = false;
          pauseOffset = 0;
          vocalBuffer = null;
        } else {
          beatBuffer = null;
          if (isPlaying) {
            startPlaybackAt(getCurrentTime());
          }
        }
      },
      play: function (atSec) {
        if (!vocalBuffer) return Promise.resolve();
        ensureContext();
        var resumeFn = function () {
          var target = (typeof atSec === 'number' && isFinite(atSec)) ? atSec : pauseOffset;
          startPlaybackAt(target);
        };
        if (ctx.state === 'suspended') {
          return ctx.resume().then(resumeFn).catch(resumeFn);
        }
        resumeFn();
        return Promise.resolve();
      },
      pause: function () {
        if (!isPlaying) return;
        pauseOffset = getCurrentTime();
        stopSources();
        isPlaying = false;
        stopTick();
        post({ type: 'tick', time: pauseOffset, playing: false, peakL: 0, peakR: 0 });
      },
      seek: function (sec) {
        if (!vocalBuffer) return;
        var clamped = Math.max(0, Math.min(vocalBuffer.duration, Number(sec) || 0));
        pauseOffset = clamped;
        if (isPlaying) {
          startPlaybackAt(clamped);
        } else {
          post({ type: 'tick', time: clamped, playing: false, peakL: 0, peakR: 0 });
        }
      },
      setParams: function (nextParams) {
        params = Object.assign({}, params, nextParams || {});
        applyParamsNow(params);
        var nextSync = Number(params.syncMs) || 0;
        if (isPlaying && beatBuffer && nextSync !== lastSyncMs) {
          startPlaybackAt(getCurrentTime());
        }
      },
      setMonitorMode: function (mode) {
        monitorMode = mode === 'before' ? 'before' : 'after';
        applyMonitorNow(monitorMode);
      },
      setTrim: function (startSec, endSec) {
        trimStart = Math.max(0, Number(startSec) || 0);
        trimEnd = Math.max(0, Number(endSec) || 0);
        if (trimEnd <= trimStart) trimEnd = 0;
      },
      setPlaybackRate: function (nextRate) {
        var r = Number(nextRate);
        if (!isFinite(r) || r <= 0) r = 1;
        r = Math.max(0.5, Math.min(2.0, r));
        if (Math.abs(r - playbackRate) < 0.001) return;
        if (isPlaying && ctx) {
          var cur = getCurrentTime();
          startOffset = cur;
          startCtxTime = ctx.currentTime;
          pauseOffset = cur;
          playbackRate = r;
          if (vocalSource && vocalSource.playbackRate) {
            vocalSource.playbackRate.setValueAtTime(r, ctx.currentTime);
          }
          if (beatSource && beatSource.playbackRate) {
            beatSource.playbackRate.setValueAtTime(r, ctx.currentTime);
          }
        } else {
          playbackRate = r;
        }
      },
      dispose: function () {
        stopSources();
        stopTick();
        isPlaying = false;
        if (ctx && ctx.close) {
          try { ctx.close(); } catch (_e) {}
        }
        ctx = null;
        nodes = null;
      }
    };
  }

  window.__VS_CREATE_ENGINE = createEngine;
  if (window.ReactNativeWebView) {
    var engine = createEngine();
    var chunkMap = { vocal: [], beat: [] };

    window.__VS_CHUNK_START = function (slot) {
      chunkMap[slot] = [];
    };
    window.__VS_CHUNK_ADD = function (slot, b64) {
      if (!chunkMap[slot]) chunkMap[slot] = [];
      chunkMap[slot].push(b64);
    };
    window.__VS_CHUNK_END = function (slot, preserve) {
      try {
        var joined = (chunkMap[slot] || []).join('');
        chunkMap[slot] = [];
        var binStr = atob(joined);
        joined = null;
        var len = binStr.length;
        var bytes = new Uint8Array(len);
        for (var i = 0; i < len; i++) {
          bytes[i] = binStr.charCodeAt(i);
        }
        engine.loadArrayBuffer(slot, bytes.buffer, { preservePosition: Boolean(preserve) });
      } catch (err) {
        chunkMap[slot] = [];
        post({ type: 'error', message: (err && err.message) ? err.message : 'Lỗi đọc dữ liệu âm thanh.' });
      }
    };

    window.__VS_CMD = function (cmd) {
      if (!cmd) return;
      switch (cmd.type) {
        case 'play': engine.play(cmd.atSec); break;
        case 'pause': engine.pause(); break;
        case 'seek': engine.seek(cmd.sec); break;
        case 'params': engine.setParams(cmd.params); break;
        case 'monitor': engine.setMonitorMode(cmd.mode); break;
        case 'trim': engine.setTrim(cmd.startSec, cmd.endSec); break;
        case 'rate': engine.setPlaybackRate(cmd.rate); break;
        case 'clear': engine.clearSlot(cmd.slot); break;
      }
    };

    post({ type: 'booted' });
  }
})();`;

export function getRealtimeWebViewHtml(): string {
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:transparent">
<script>${ENGINE_SCRIPT}</script>
</body>
</html>`;
}

/**
 * Direct Web Audio runtime (for Expo Web without WebView).
 */
export function createStudioDspRuntime(
  onEvent: (evt: RealtimeAudioEvent) => void
): StudioDspRuntime {
  const w = globalThis as any;
  if (!w.__VS_CREATE_ENGINE) {
    w.__VS_ON_EVENT = onEvent;
    // eslint-disable-next-line no-new-func
    new Function(ENGINE_SCRIPT)();
  } else {
    w.__VS_ON_EVENT = onEvent;
  }
  return w.__VS_CREATE_ENGINE() as StudioDspRuntime;
}
