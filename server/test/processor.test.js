const assert = require('assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');
const ffmpegPath = require('ffmpeg-static');
const { createApp } = require('../src/index');
const { probeMedia, safeUnlink } = require('../src/services/processor');

const TMP_TEST_DIR = path.resolve(__dirname, '../tmp/test_fixtures');

function ensureTestFixtures() {
  fs.mkdirSync(TMP_TEST_DIR, { recursive: true });
  const vocalWav = path.join(TMP_TEST_DIR, 'vocal.wav');
  const beatWav = path.join(TMP_TEST_DIR, 'beat.wav');
  const stereoSong = path.join(TMP_TEST_DIR, 'stereo_song.wav');
  const vocalVideo = path.join(TMP_TEST_DIR, 'vocal_video.mp4');

  // 4s vocal mono
  const r1 = spawnSync(
    ffmpegPath,
    ['-y', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=4', '-ar', '44100', '-ac', '1', vocalWav],
    { encoding: 'utf8' }
  );
  if (r1.status !== 0) throw new Error(`Create vocalWav failed: ${r1.stderr}`);

  // 4s FLAC audio
  const vocalFlac = path.join(TMP_TEST_DIR, 'vocal.flac');
  const rFlac = spawnSync(
    ffmpegPath,
    ['-y', '-i', vocalWav, '-c:a', 'flac', vocalFlac],
    { encoding: 'utf8' }
  );
  if (rFlac.status !== 0) throw new Error(`Create vocalFlac failed: ${rFlac.stderr}`);

  // 4s OGG Vorbis/Opus audio
  const vocalOgg = path.join(TMP_TEST_DIR, 'vocal.ogg');
  const rOgg = spawnSync(
    ffmpegPath,
    ['-y', '-i', vocalWav, '-c:a', 'libopus', vocalOgg],
    { encoding: 'utf8' }
  );
  if (rOgg.status !== 0) throw new Error(`Create vocalOgg failed: ${rOgg.stderr}`);

  // 4s MKV video with MPEG2 codec (tests non-MP4 codec auto-transcode to H.264 MP4)
  const videoMkv = path.join(TMP_TEST_DIR, 'clip.mkv');
  const rMkv = spawnSync(
    ffmpegPath,
    [
      '-y',
      '-f', 'lavfi', '-i', 'testsrc=duration=3:size=320x240:rate=25',
      '-f', 'lavfi', '-i', 'sine=frequency=300:duration=3',
      '-c:v', 'mpeg2video', '-q:v', '8',
      '-c:a', 'mp2',
      '-shortest',
      videoMkv,
    ],
    { encoding: 'utf8' }
  );
  if (rMkv.status !== 0) throw new Error(`Create videoMkv failed: ${rMkv.stderr}`);

  // 4s beat stereo
  const r2 = spawnSync(
    ffmpegPath,
    ['-y', '-f', 'lavfi', '-i', 'sine=frequency=180:duration=4', '-ar', '44100', '-ac', '2', beatWav],
    { encoding: 'utf8' }
  );
  if (r2.status !== 0) throw new Error(`Create beatWav failed: ${r2.stderr}`);

  // 4s stereo song (center vocal 440Hz + left 220Hz + right 550Hz)
  const r3 = spawnSync(
    ffmpegPath,
    [
      '-y',
      '-f', 'lavfi', '-i', 'sine=frequency=220:duration=4',
      '-f', 'lavfi', '-i', 'sine=frequency=550:duration=4',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4',
      '-filter_complex', '[0:a][2:a]amix=inputs=2:normalize=0[l];[1:a][2:a]amix=inputs=2:normalize=0[r];[l][r]amerge=inputs=2[out]',
      '-map', '[out]',
      '-ar', '44100',
      stereoSong,
    ],
    { encoding: 'utf8' }
  );
  if (r3.status !== 0) throw new Error(`Create stereoSong failed: ${r3.stderr}`);

  // 4s video hát test
  const r4 = spawnSync(
    ffmpegPath,
    [
      '-y',
      '-f', 'lavfi', '-i', 'testsrc=duration=4:size=320x240:rate=25',
      '-i', stereoSong,
      '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-shortest',
      vocalVideo,
    ],
    { encoding: 'utf8' }
  );
  if (r4.status !== 0) throw new Error(`Create vocalVideo failed: ${r4.stderr}`);

  // Synthetic PNG background image for visualizer
  const bgPng = path.join(TMP_TEST_DIR, 'bg.png');
  const r5 = spawnSync(
    ffmpegPath,
    ['-y', '-f', 'lavfi', '-i', 'color=c=#1E3A8A:s=640x480:d=1', '-frames:v', '1', bgPng],
    { encoding: 'utf8' }
  );
  if (r5.status !== 0) throw new Error(`Create bgPng failed: ${r5.stderr}`);

  return { vocalWav, vocalFlac, vocalOgg, videoMkv, beatWav, stereoSong, vocalVideo, bgPng };
}

function measureMeanVolumeDb(filePath) {
  const res = spawnSync(
    ffmpegPath,
    ['-hide_banner', '-i', filePath, '-af', 'volumedetect', '-f', 'null', '-'],
    { encoding: 'utf8' }
  );
  const m = /mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/.exec(res.stderr || '');
  if (!m) throw new Error(`Could not measure mean_volume for ${filePath}`);
  return parseFloat(m[1]);
}

async function runTests() {
  console.log('1. Creating synthetic test fixtures...');
  const { vocalWav, vocalFlac, vocalOgg, videoMkv, beatWav, stereoSong, vocalVideo, bgPng } = ensureTestFixtures();

  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Test server started at ${baseUrl}`);

  const createdFiles = [];

  try {
    // Test 1: /api/health + aiCapabilities
    console.log('2. Testing GET /api/health (with aiCapabilities)...');
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.strictEqual(healthRes.status, 200);
    const health = await healthRes.json();
    assert.strictEqual(health.ok, true);
    assert(health.aiCapabilities && health.aiCapabilities.vocalSeparation, 'aiCapabilities required');
    console.log('   OK:', health);

    // Test 1b: /api/probe + waveform peaks
    console.log('2b. Testing POST /api/probe (72-bar waveform)...');
    const probeForm = new FormData();
    probeForm.append('media', new Blob([fs.readFileSync(vocalWav)], { type: 'audio/wav' }), 'vocal.wav');
    const probeRes = await fetch(`${baseUrl}/api/probe`, { method: 'POST', body: probeForm });
    assert.strictEqual(probeRes.status, 200);
    const probeJson = await probeRes.json();
    assert(Array.isArray(probeJson.waveform) && probeJson.waveform.length === 72, 'waveform must have 72 bars');
    assert(probeJson.waveform.every((v) => v >= 0 && v <= 1), 'waveform peaks must be in [0, 1]');
    console.log(`   OK: waveform=${probeJson.waveform.length} bars, duration=${probeJson.probe.duration}s`);

    // Test 2: /api/preview with deep dereverb + declip + high denoise + pitchSemitones=2
    console.log('3. Testing POST /api/preview (dereverb=70, declip=true, denoise=65, pitchSemitones=2)...');
    const previewForm = new FormData();
    previewForm.append('media', new Blob([fs.readFileSync(vocalWav)], { type: 'audio/wav' }), 'vocal.wav');
    previewForm.append(
      'params',
      JSON.stringify({
        presetId: 'ballad',
        denoise: 65,
        dereverb: 70,
        declip: true,
        pitchSemitones: 2,
        warmth: 35,
        brightness: 15,
        deess: true,
        compression: 55,
        doubler: 65,
        reverb: 48,
        echo: 18,
        loudnorm: true,
      })
    );
    previewForm.append('previewStart', '0');
    previewForm.append('previewDuration', '3');

    const prevRes = await fetch(`${baseUrl}/api/preview`, { method: 'POST', body: previewForm });
    const prevJson = await prevRes.json();
    assert.strictEqual(prevRes.status, 200, `preview failed: ${JSON.stringify(prevJson)}`);
    assert(Array.isArray(prevJson.waveform) && prevJson.waveform.length === 72, 'preview waveform required');
    const beforeBin = await fetch(`${baseUrl}${prevJson.beforeUrl}`);
    const afterBin = await fetch(`${baseUrl}${prevJson.afterUrl}`);
    assert(Buffer.from(await beforeBin.arrayBuffer()).length > 5000);
    assert(Buffer.from(await afterBin.arrayBuffer()).length > 5000);
    createdFiles.push(path.basename(prevJson.beforeUrl), path.basename(prevJson.afterUrl));
    console.log('   OK: deep dereverb preview rendered');

    // Test 3: /api/separate
    console.log('4. Testing POST /api/separate (vocal + beat extraction)...');
    const sepForm = new FormData();
    sepForm.append('media', new Blob([fs.readFileSync(stereoSong)], { type: 'audio/wav' }), 'stereo_song.wav');
    const sepRes = await fetch(`${baseUrl}/api/separate`, { method: 'POST', body: sepForm });
    const sepJson = await sepRes.json();
    assert.strictEqual(sepRes.status, 200, `separate failed: ${JSON.stringify(sepJson)}`);
    assert(sepJson.vocalUrl && sepJson.beatUrl, 'vocalUrl and beatUrl required');
    assert(sepJson.vocalSizeBytes > 5000 && sepJson.beatSizeBytes > 5000, 'separated MP3s must be non-empty');
    createdFiles.push(sepJson.vocalFilename, sepJson.beatFilename);
    console.log(`   OK: engine=${sepJson.engine}, vocal=${sepJson.vocalSizeBytes}B, beat=${sepJson.beatSizeBytes}B`);

    // Test 4: /api/render video mp4 with isolateVocal=true + dereverb=60 + denoise=60
    console.log('5. Testing POST /api/render (video mp4, isolateVocal=true, anlmdn+dereverb)...');
    const vidForm = new FormData();
    vidForm.append('media', new Blob([fs.readFileSync(vocalVideo)], { type: 'video/mp4' }), 'vocal_video.mp4');
    vidForm.append('outputFormat', 'mp4');
    vidForm.append(
      'params',
      JSON.stringify({ presetId: 'bolero', isolateVocal: true, dereverb: 60, denoise: 60, declip: true })
    );

    const vidRes = await fetch(`${baseUrl}/api/render`, { method: 'POST', body: vidForm });
    const vidJson = await vidRes.json();
    assert.strictEqual(vidRes.status, 200, `video isolate render failed: ${JSON.stringify(vidJson)}`);
    const vidOutPath = path.resolve(__dirname, '../tmp', vidJson.filename);
    const vidProbe = await probeMedia(vidOutPath);
    assert.strictEqual(vidProbe.hasVideo, true);
    assert.strictEqual(vidProbe.hasAudio, true);
    createdFiles.push(vidJson.filename);
    console.log(`   OK: ${vidJson.filename}, duration=${vidProbe.duration}s, size=${vidJson.sizeBytes}B`);

    // Test 5: /api/render Mode 2 (vocal video + beat audio + syncMs + trim)
    console.log('6. Testing POST /api/render (Mode 2: video + beat + syncMs=120 + trim 0.5..3.5)...');
    const mixForm = new FormData();
    mixForm.append('media', new Blob([fs.readFileSync(vocalVideo)], { type: 'video/mp4' }), 'vocal_video.mp4');
    mixForm.append('beat', new Blob([fs.readFileSync(beatWav)], { type: 'audio/wav' }), 'beat.wav');
    mixForm.append('outputFormat', 'mp4');
    mixForm.append(
      'params',
      JSON.stringify({ presetId: 'pop', syncMs: 120, vocalGain: 105, beatGain: 80, trimStart: 0.5, trimEnd: 3.5 })
    );

    const mixRes = await fetch(`${baseUrl}/api/render`, { method: 'POST', body: mixForm });
    const mixJson = await mixRes.json();
    assert.strictEqual(mixRes.status, 200, `mix render failed: ${JSON.stringify(mixJson)}`);
    const mixOutPath = path.resolve(__dirname, '../tmp', mixJson.filename);
    const mixProbe = await probeMedia(mixOutPath);
    assert.strictEqual(mixProbe.hasVideo, true);
    assert.strictEqual(mixProbe.hasAudio, true);
    assert(mixProbe.duration >= 2.4 && mixProbe.duration <= 3.6, `Expected ~3s duration, got ${mixProbe.duration}s`);
    createdFiles.push(mixJson.filename);
    console.log(`   OK: ${mixJson.filename}, duration=${mixProbe.duration}s, size=${mixJson.sizeBytes}B`);

    // Test 6: Diverse formats (.flac, .ogg opus, .mkv mpeg2 -> h264 mp4)
    console.log('7. Testing universal formats (.flac, .ogg opus, .mkv mpeg2->mp4)...');
    for (const [label, filePath, fname, mime] of [
      ['FLAC', vocalFlac, 'vocal.flac', 'audio/flac'],
      ['OGG', vocalOgg, 'vocal.ogg', 'audio/ogg'],
    ]) {
      const f = new FormData();
      f.append('media', new Blob([fs.readFileSync(filePath)], { type: mime }), fname);
      const pr = await fetch(`${baseUrl}/api/probe`, { method: 'POST', body: f });
      const pj = await pr.json();
      assert.strictEqual(pr.status, 200, `${label} probe failed: ${JSON.stringify(pj)}`);
      assert(pj.probe.hasAudio && pj.waveform.length === 72, `${label} must probe audio + 72 bars`);
      console.log(`   OK: ${label} probed (codec=${pj.probe.audioCodec})`);
    }
    const mkvForm = new FormData();
    mkvForm.append('media', new Blob([fs.readFileSync(videoMkv)], { type: 'video/x-matroska' }), 'clip.mkv');
    mkvForm.append('outputFormat', 'mp4');
    mkvForm.append('params', JSON.stringify({ presetId: 'acoustic' }));
    const mkvRes = await fetch(`${baseUrl}/api/render`, { method: 'POST', body: mkvForm });
    const mkvJson = await mkvRes.json();
    assert.strictEqual(mkvRes.status, 200, `MKV render failed: ${JSON.stringify(mkvJson)}`);
    const mkvOutPath = path.resolve(__dirname, '../tmp', mkvJson.filename);
    const mkvProbe = await probeMedia(mkvOutPath);
    assert.strictEqual(mkvProbe.videoCodec, 'h264', `Expected transcoded h264, got ${mkvProbe.videoCodec}`);
    assert.strictEqual(mkvProbe.hasAudio, true);
    createdFiles.push(mkvJson.filename);
    console.log(`   OK: MKV(mpeg2) auto-transcoded to MP4(${mkvProbe.videoCodec})`);

    // Test 7: vocalGain in single-file mode must measurably change loudness even with loudnorm=true
    console.log('8. Testing vocalGain effect in single-file mode (50% vs 160% with loudnorm=true)...');
    const vols = [];
    for (const gain of [50, 160]) {
      const gf = new FormData();
      gf.append('media', new Blob([fs.readFileSync(vocalWav)], { type: 'audio/wav' }), 'vocal.wav');
      gf.append('outputFormat', 'mp3');
      gf.append('params', JSON.stringify({ presetId: 'acoustic', vocalGain: gain, loudnorm: true }));
      const gr = await fetch(`${baseUrl}/api/render`, { method: 'POST', body: gf });
      const gj = await gr.json();
      assert.strictEqual(gr.status, 200, `vocalGain ${gain} render failed`);
      const gp = path.resolve(__dirname, '../tmp', gj.filename);
      vols.push(measureMeanVolumeDb(gp));
      createdFiles.push(gj.filename);
    }
    assert(vols[1] > vols[0] + 4, `Expected 160% (${vols[1]}dB) to be >4dB louder than 50% (${vols[0]}dB)`);
    console.log(`   OK: vocalGain 50%=${vols[0]}dB vs 160%=${vols[1]}dB`);

    // Test 8: /api/visualizer (wave default backdrop & bars with PNG background)
    console.log('9. Testing POST /api/visualizer (9:16 720x1280 wave + bars with bgImage)...');
    const vizWaveForm = new FormData();
    vizWaveForm.append('media', new Blob([fs.readFileSync(vocalWav)], { type: 'audio/wav' }), 'vocal.wav');
    vizWaveForm.append('params', JSON.stringify({ presetId: 'ballad', doubler: 50 }));
    vizWaveForm.append('style', 'wave');
    const vizWaveRes = await fetch(`${baseUrl}/api/visualizer`, { method: 'POST', body: vizWaveForm });
    const vizWaveJson = await vizWaveRes.json();
    assert.strictEqual(vizWaveRes.status, 200, `viz wave failed: ${JSON.stringify(vizWaveJson)}`);
    const vizWaveProbe = await probeMedia(path.resolve(__dirname, '../tmp', vizWaveJson.filename));
    assert.strictEqual(vizWaveProbe.hasVideo, true);
    assert.strictEqual(vizWaveProbe.hasAudio, true);
    assert.strictEqual(vizWaveProbe.width, 720);
    assert.strictEqual(vizWaveProbe.height, 1280);
    assert(vizWaveProbe.duration >= 3.2 && vizWaveProbe.duration <= 4.8, `Expected ~4s viz wave, got ${vizWaveProbe.duration}s`);
    createdFiles.push(vizWaveJson.filename);
    console.log(`   OK: viz wave ${vizWaveProbe.width}x${vizWaveProbe.height}, ${vizWaveProbe.duration}s, ${vizWaveJson.sizeBytes}B`);

    const vizBarsForm = new FormData();
    vizBarsForm.append('media', new Blob([fs.readFileSync(vocalWav)], { type: 'audio/wav' }), 'vocal.wav');
    vizBarsForm.append('bgImage', new Blob([fs.readFileSync(bgPng)], { type: 'image/png' }), 'bg.png');
    vizBarsForm.append('params', JSON.stringify({ presetId: 'pop', doubler: 40 }));
    vizBarsForm.append('style', 'bars');
    const vizBarsRes = await fetch(`${baseUrl}/api/visualizer`, { method: 'POST', body: vizBarsForm });
    const vizBarsJson = await vizBarsRes.json();
    assert.strictEqual(vizBarsRes.status, 200, `viz bars failed: ${JSON.stringify(vizBarsJson)}`);
    const vizBarsProbe = await probeMedia(path.resolve(__dirname, '../tmp', vizBarsJson.filename));
    assert.strictEqual(vizBarsProbe.hasVideo, true);
    assert.strictEqual(vizBarsProbe.hasAudio, true);
    assert.strictEqual(vizBarsProbe.width, 720);
    assert.strictEqual(vizBarsProbe.height, 1280);
    assert(vizBarsProbe.duration >= 3.2 && vizBarsProbe.duration <= 4.8, `Expected ~4s viz bars, got ${vizBarsProbe.duration}s`);
    createdFiles.push(vizBarsJson.filename);
    console.log(`   OK: viz bars+bg ${vizBarsProbe.width}x${vizBarsProbe.height}, ${vizBarsProbe.duration}s, ${vizBarsJson.sizeBytes}B`);

    // Test 9: /api/prepare-audio (realtime full-length MP3 + pitchSemitones=2)
    console.log('10. Testing POST /api/prepare-audio (pitchSemitones=2)...');
    const prepForm = new FormData();
    prepForm.append('media', new Blob([fs.readFileSync(vocalVideo)], { type: 'video/mp4' }), 'vocal_video.mp4');
    prepForm.append('pitchSemitones', '2');
    prepForm.append('isolateVocal', 'false');
    const prepRes = await fetch(`${baseUrl}/api/prepare-audio`, { method: 'POST', body: prepForm });
    const prepJson = await prepRes.json();
    assert.strictEqual(prepRes.status, 200, `prepare-audio failed: ${JSON.stringify(prepJson)}`);
    assert(prepJson.vocalAudioUrl && prepJson.probe?.hasVideo, 'vocalAudioUrl and probe required');
    const prepBin = await fetch(`${baseUrl}${prepJson.vocalAudioUrl}`);
    assert(Buffer.from(await prepBin.arrayBuffer()).length > 5000, 'prepared MP3 must be non-empty');
    createdFiles.push(path.basename(prepJson.vocalAudioUrl));
    console.log(`   OK: prepared realtime audio ${prepJson.vocalAudioUrl}, duration=${prepJson.probe.duration}s`);

    // Test 10: Multi-quality exports (WAV master 24-bit 48kHz, MP3 compact 128k, Visualizer high 1080x1920)
    console.log('11. Testing multi-quality exports (WAV master, MP3 compact, Visualizer high 1080x1920)...');
    const wavForm = new FormData();
    wavForm.append('media', new Blob([fs.readFileSync(vocalWav)], { type: 'audio/wav' }), 'vocal.wav');
    wavForm.append('outputFormat', 'wav');
    wavForm.append('quality', 'master');
    wavForm.append('params', JSON.stringify({ presetId: 'acoustic' }));
    const wavRes = await fetch(`${baseUrl}/api/render`, { method: 'POST', body: wavForm });
    const wavJson = await wavRes.json();
    assert.strictEqual(wavRes.status, 200, `WAV master failed: ${JSON.stringify(wavJson)}`);
    assert.strictEqual(wavJson.format, 'wav');
    createdFiles.push(wavJson.filename);

    const mp3cForm = new FormData();
    mp3cForm.append('media', new Blob([fs.readFileSync(vocalWav)], { type: 'audio/wav' }), 'vocal.wav');
    mp3cForm.append('outputFormat', 'mp3');
    mp3cForm.append('quality', 'compact');
    mp3cForm.append('params', JSON.stringify({ presetId: 'acoustic' }));
    const mp3cRes = await fetch(`${baseUrl}/api/render`, { method: 'POST', body: mp3cForm });
    const mp3cJson = await mp3cRes.json();
    assert.strictEqual(mp3cRes.status, 200, `MP3 compact failed: ${JSON.stringify(mp3cJson)}`);
    assert(wavJson.sizeBytes > mp3cJson.sizeBytes * 5, 'WAV master must be much larger than MP3 compact');
    createdFiles.push(mp3cJson.filename);

    const vizHdForm = new FormData();
    vizHdForm.append('media', new Blob([fs.readFileSync(vocalWav)], { type: 'audio/wav' }), 'vocal.wav');
    vizHdForm.append('style', 'wave');
    vizHdForm.append('quality', 'high');
    vizHdForm.append('params', JSON.stringify({ presetId: 'ballad' }));
    const vizHdRes = await fetch(`${baseUrl}/api/visualizer`, { method: 'POST', body: vizHdForm });
    const vizHdJson = await vizHdRes.json();
    assert.strictEqual(vizHdRes.status, 200, `Visualizer high failed: ${JSON.stringify(vizHdJson)}`);
    const vizHdProbe = await probeMedia(path.resolve(__dirname, '../tmp', vizHdJson.filename));
    assert.strictEqual(vizHdProbe.width, 1080);
    assert.strictEqual(vizHdProbe.height, 1920);
    createdFiles.push(vizHdJson.filename);
    console.log(`   OK: WAV master=${wavJson.sizeBytes}B, MP3 compact=${mp3cJson.sizeBytes}B, viz HD=${vizHdProbe.width}x${vizHdProbe.height}`);

    // Test 11: Video Aspect Ratio + Fit Modes (9:16 crop, 16:9 blur, 1:1 pad)
    console.log('12. Testing v2.4 aspect ratios & fit modes (9:16 crop, 16:9 blur, 1:1 pad)...');
    for (const [label, ratio, fitMode, quality, expW, expH] of [
      ['9:16 crop compact', '9:16', 'crop', 'compact', 720, 1280],
      ['16:9 blur compact', '16:9', 'blur', 'compact', 1280, 720],
      ['1:1 pad compact', '1:1', 'pad', 'compact', 720, 720],
    ]) {
      const rf = new FormData();
      rf.append('media', new Blob([fs.readFileSync(vocalVideo)], { type: 'video/mp4' }), 'vocal_video.mp4');
      rf.append('outputFormat', 'mp4');
      rf.append('quality', quality);
      rf.append('params', JSON.stringify({ presetId: 'ballad', video: { aspectRatio: ratio, fitMode } }));
      const rr = await fetch(`${baseUrl}/api/render`, { method: 'POST', body: rf });
      const rj = await rr.json();
      assert.strictEqual(rr.status, 200, `${label} failed: ${JSON.stringify(rj)}`);
      const rp = await probeMedia(path.resolve(__dirname, '../tmp', rj.filename));
      assert.strictEqual(rp.width, expW, `${label}: expected width ${expW}, got ${rp.width}`);
      assert.strictEqual(rp.height, expH, `${label}: expected height ${expH}, got ${rp.height}`);
      assert.strictEqual(rp.hasAudio, true);
      createdFiles.push(rj.filename);
      console.log(`   OK: ${label} -> ${rp.width}x${rp.height}`);
    }

    // Test 12: Visualizer with 16:9 (1280x720) and 1:1 (720x720)
    console.log('13. Testing v2.4 multi-aspect visualizers (16:9 & 1:1)...');
    for (const [ratio, expW, expH] of [
      ['16:9', 1280, 720],
      ['1:1', 720, 720],
    ]) {
      const vf = new FormData();
      vf.append('media', new Blob([fs.readFileSync(vocalWav)], { type: 'audio/wav' }), 'vocal.wav');
      vf.append('style', 'wave');
      vf.append('quality', 'standard');
      vf.append('params', JSON.stringify({ presetId: 'ballad', video: { aspectRatio: ratio } }));
      const vr = await fetch(`${baseUrl}/api/visualizer`, { method: 'POST', body: vf });
      const vj = await vr.json();
      assert.strictEqual(vr.status, 200, `viz ${ratio} failed: ${JSON.stringify(vj)}`);
      const vp = await probeMedia(path.resolve(__dirname, '../tmp', vj.filename));
      assert.strictEqual(vp.width, expW);
      assert.strictEqual(vp.height, expH);
      createdFiles.push(vj.filename);
      console.log(`   OK: viz ${ratio} -> ${vp.width}x${vp.height}`);
    }

    // Test 13: Speed 1.5x (preservePitch: true) & 0.75x (preservePitch: false)
    console.log('14. Testing v2.4 speed controls (1.5x preservePitch=true, 0.75x preservePitch=false)...');
    const spFastForm = new FormData();
    spFastForm.append('media', new Blob([fs.readFileSync(vocalVideo)], { type: 'video/mp4' }), 'vocal_video.mp4');
    spFastForm.append('outputFormat', 'mp4');
    spFastForm.append('quality', 'compact');
    spFastForm.append('params', JSON.stringify({ presetId: 'pop', video: { speed: 1.5, preservePitch: true } }));
    const spFastRes = await fetch(`${baseUrl}/api/render`, { method: 'POST', body: spFastForm });
    const spFastJson = await spFastRes.json();
    assert.strictEqual(spFastRes.status, 200, `speed 1.5x failed: ${JSON.stringify(spFastJson)}`);
    const spFastProbe = await probeMedia(path.resolve(__dirname, '../tmp', spFastJson.filename));
    assert(spFastProbe.duration >= 2.3 && spFastProbe.duration <= 3.1, `Expected ~2.67s for 1.5x, got ${spFastProbe.duration}s`);
    createdFiles.push(spFastJson.filename);

    const spSlowForm = new FormData();
    spSlowForm.append('media', new Blob([fs.readFileSync(vocalVideo)], { type: 'video/mp4' }), 'vocal_video.mp4');
    spSlowForm.append('outputFormat', 'mp4');
    spSlowForm.append('quality', 'compact');
    spSlowForm.append('params', JSON.stringify({ presetId: 'ballad', video: { speed: 0.75, preservePitch: false } }));
    const spSlowRes = await fetch(`${baseUrl}/api/render`, { method: 'POST', body: spSlowForm });
    const spSlowJson = await spSlowRes.json();
    assert.strictEqual(spSlowRes.status, 200, `speed 0.75x failed: ${JSON.stringify(spSlowJson)}`);
    const spSlowProbe = await probeMedia(path.resolve(__dirname, '../tmp', spSlowJson.filename));
    assert(spSlowProbe.duration >= 4.9 && spSlowProbe.duration <= 5.9, `Expected ~5.33s for 0.75x, got ${spSlowProbe.duration}s`);
    createdFiles.push(spSlowJson.filename);
    console.log(`   OK: 1.5x=${spFastProbe.duration}s, 0.75x=${spSlowProbe.duration}s`);

    // Test 14: Color filters & adjustments (cinema + sliders, vintage, bw)
    console.log('15. Testing v2.4 LGPLv3 color filters (cinema+sliders, vintage, bw)...');
    for (const [label, videoCfg] of [
      ['cinema+sliders', { filterPreset: 'cinema', brightness: 15, contrast: 20, saturation: 25, temperature: 15, sharpen: 40, vignette: 35 }],
      ['vintage', { filterPreset: 'vintage' }],
      ['bw', { filterPreset: 'bw' }],
    ]) {
      const cf = new FormData();
      cf.append('media', new Blob([fs.readFileSync(vocalVideo)], { type: 'video/mp4' }), 'vocal_video.mp4');
      cf.append('outputFormat', 'mp4');
      cf.append('quality', 'compact');
      cf.append('params', JSON.stringify({ presetId: 'acoustic', video: videoCfg }));
      const cr = await fetch(`${baseUrl}/api/render`, { method: 'POST', body: cf });
      const cj = await cr.json();
      assert.strictEqual(cr.status, 200, `color ${label} failed: ${JSON.stringify(cj)}`);
      const cp = await probeMedia(path.resolve(__dirname, '../tmp', cj.filename));
      assert.strictEqual(cp.hasVideo, true);
      createdFiles.push(cj.filename);
      console.log(`   OK: color ${label} -> ${cj.sizeBytes}B`);
    }

    // Test 15: POST /api/preview-frame & /api/prepare-audio with speed=1.25&preservePitch=true
    console.log('16. Testing POST /api/preview-frame & /api/prepare-audio speed compensation...');
    const frameForm = new FormData();
    frameForm.append('media', new Blob([fs.readFileSync(vocalVideo)], { type: 'video/mp4' }), 'vocal_video.mp4');
    frameForm.append('timeSec', '1.2');
    frameForm.append('params', JSON.stringify({
      video: { aspectRatio: '9:16', fitMode: 'blur', filterPreset: 'cinema', brightness: 10, sharpen: 25 },
    }));
    const frameRes = await fetch(`${baseUrl}/api/preview-frame`, { method: 'POST', body: frameForm });
    const frameJson = await frameRes.json();
    assert.strictEqual(frameRes.status, 200, `preview-frame failed: ${JSON.stringify(frameJson)}`);
    const frameBin = await fetch(`${baseUrl}${frameJson.frameUrl}`);
    const frameBuf = Buffer.from(await frameBin.arrayBuffer());
    assert(frameBuf.length > 1000, `Expected JPEG > 1000B, got ${frameBuf.length}B`);
    assert(frameJson.height > frameJson.width, `Expected portrait frame, got ${frameJson.width}x${frameJson.height}`);
    createdFiles.push(path.basename(frameJson.frameUrl));

    const rtSpeedForm = new FormData();
    rtSpeedForm.append('media', new Blob([fs.readFileSync(vocalVideo)], { type: 'video/mp4' }), 'vocal_video.mp4');
    rtSpeedForm.append('pitchSemitones', '0');
    rtSpeedForm.append('speed', '1.25');
    rtSpeedForm.append('preservePitch', 'true');
    const rtSpeedRes = await fetch(`${baseUrl}/api/prepare-audio`, { method: 'POST', body: rtSpeedForm });
    const rtSpeedJson = await rtSpeedRes.json();
    assert.strictEqual(rtSpeedRes.status, 200, `prepare-audio speed failed: ${JSON.stringify(rtSpeedJson)}`);
    const rtSpeedName = path.basename(rtSpeedJson.vocalAudioUrl);
    const rtSpeedProbe = await probeMedia(path.resolve(__dirname, '../tmp', rtSpeedName));
    assert(rtSpeedProbe.duration >= 3.6 && rtSpeedProbe.duration <= 4.4, `Expected original ~4s duration preserved, got ${rtSpeedProbe.duration}s`);
    createdFiles.push(rtSpeedName);
    console.log(`   OK: preview-frame ${frameJson.width}x${frameJson.height} (${frameBuf.length}B), rt-speed dur=${rtSpeedProbe.duration}s`);

    // Test 16: MP4 render with 2 Vietnamese UTF-8 libass text layers + 9:16 blur + speed 1.25x
    console.log('17. Testing v2.4 MP4 render with 2 Vietnamese libass text layers (9:16 blur, 1.25x)...');
    const txtRenderForm = new FormData();
    txtRenderForm.append('media', new Blob([fs.readFileSync(vocalVideo)], { type: 'video/mp4' }), 'vocal_video.mp4');
    txtRenderForm.append('outputFormat', 'mp4');
    txtRenderForm.append('quality', 'compact');
    txtRenderForm.append('params', JSON.stringify({
      presetId: 'ballad',
      video: {
        aspectRatio: '9:16',
        fitMode: 'blur',
        speed: 1.25,
        preservePitch: true,
        textLayers: [
          {
            id: 'txt_title',
            text: 'Tiếng Việt có dấu: Đường Một Chiều 🎤',
            x: 0.5,
            y: 0.2,
            fontSize: 48,
            color: '#FFFFFF',
            bgColor: null,
            bgOpacity: 0,
            outlineColor: '#000000',
            outlineWidth: 3,
            bold: true,
            italic: false,
            stylePreset: 'classic',
            startSec: 0,
            endSec: 2.5,
            fade: true,
          },
          {
            id: 'txt_sub',
            text: 'Bản thu âm thử nghiệm\nVocal Studio v2.4',
            x: 0.5,
            y: 0.8,
            fontSize: 40,
            color: '#FFD60A',
            bgColor: '#000000',
            bgOpacity: 65,
            outlineColor: '#000000',
            outlineWidth: 0,
            bold: true,
            italic: true,
            stylePreset: 'pill',
            startSec: 0.4,
            endSec: 0,
            fade: true,
          },
        ],
      },
    }));
    const txtRenderRes = await fetch(`${baseUrl}/api/render`, { method: 'POST', body: txtRenderForm });
    const txtRenderJson = await txtRenderRes.json();
    assert.strictEqual(txtRenderRes.status, 200, `text MP4 render failed: ${JSON.stringify(txtRenderJson)}`);
    const txtRenderProbe = await probeMedia(path.resolve(__dirname, '../tmp', txtRenderJson.filename));
    assert.strictEqual(txtRenderProbe.hasVideo, true);
    assert.strictEqual(txtRenderProbe.hasAudio, true);
    assert.strictEqual(txtRenderProbe.width, 720, `Expected width 720, got ${txtRenderProbe.width}`);
    assert.strictEqual(txtRenderProbe.height, 1280, `Expected height 1280, got ${txtRenderProbe.height}`);
    assert(txtRenderProbe.duration >= 2.8 && txtRenderProbe.duration <= 3.6, `Expected ~3.2s for 1.25x, got ${txtRenderProbe.duration}s`);
    assert(txtRenderJson.sizeBytes > 10000, `Expected non-empty MP4, got ${txtRenderJson.sizeBytes}B`);
    createdFiles.push(txtRenderJson.filename);
    console.log(`   OK: text MP4 ${txtRenderProbe.width}x${txtRenderProbe.height}, ${txtRenderProbe.duration}s, ${txtRenderJson.sizeBytes}B`);

    // Test 17: 1:1 Visualizer & preview-frame with Vietnamese libass text layer
    console.log('18. Testing v2.4 visualizer (1:1) & preview-frame with Vietnamese libass text...');
    const sampleTextLayer = {
      id: 'txt_viz',
      text: 'Đường Một Chiều • Phiên bản đặc biệt',
      x: 0.5,
      y: 0.82,
      fontSize: 44,
      color: '#FFFFFF',
      bgColor: '#0A84FF',
      bgOpacity: 70,
      outlineColor: '#000000',
      outlineWidth: 0,
      bold: true,
      italic: false,
      stylePreset: 'pill',
      startSec: 0,
      endSec: 0,
      fade: true,
    };
    const vizTxtForm = new FormData();
    vizTxtForm.append('media', new Blob([fs.readFileSync(vocalWav)], { type: 'audio/wav' }), 'vocal.wav');
    vizTxtForm.append('style', 'wave');
    vizTxtForm.append('quality', 'standard');
    vizTxtForm.append('params', JSON.stringify({
      presetId: 'ballad',
      video: { aspectRatio: '1:1', textLayers: [sampleTextLayer] },
    }));
    const vizTxtRes = await fetch(`${baseUrl}/api/visualizer`, { method: 'POST', body: vizTxtForm });
    const vizTxtJson = await vizTxtRes.json();
    assert.strictEqual(vizTxtRes.status, 200, `viz text failed: ${JSON.stringify(vizTxtJson)}`);
    const vizTxtProbe = await probeMedia(path.resolve(__dirname, '../tmp', vizTxtJson.filename));
    assert.strictEqual(vizTxtProbe.hasVideo, true);
    assert.strictEqual(vizTxtProbe.hasAudio, true);
    assert.strictEqual(vizTxtProbe.width, 720);
    assert.strictEqual(vizTxtProbe.height, 720);
    createdFiles.push(vizTxtJson.filename);

    const frameTxtForm = new FormData();
    frameTxtForm.append('media', new Blob([fs.readFileSync(vocalVideo)], { type: 'video/mp4' }), 'vocal_video.mp4');
    frameTxtForm.append('timeSec', '1.5');
    frameTxtForm.append('params', JSON.stringify({
      video: { aspectRatio: '9:16', fitMode: 'crop', textLayers: [sampleTextLayer] },
    }));
    const frameTxtRes = await fetch(`${baseUrl}/api/preview-frame`, { method: 'POST', body: frameTxtForm });
    const frameTxtJson = await frameTxtRes.json();
    assert.strictEqual(frameTxtRes.status, 200, `preview-frame text failed: ${JSON.stringify(frameTxtJson)}`);
    const frameTxtBin = await fetch(`${baseUrl}${frameTxtJson.frameUrl}`);
    const frameTxtBuf = Buffer.from(await frameTxtBin.arrayBuffer());
    assert(frameTxtBuf.length > 1000, `Expected JPEG > 1000B, got ${frameTxtBuf.length}B`);
    createdFiles.push(path.basename(frameTxtJson.frameUrl));

    const leftoverAss = fs.readdirSync(path.resolve(__dirname, '../tmp')).filter((f) => f.endsWith('.ass'));
    assert.strictEqual(leftoverAss.length, 0, `Expected zero leftover .ass files, found: ${leftoverAss.join(', ')}`);
    console.log(`   OK: viz text ${vizTxtProbe.width}x${vizTxtProbe.height}, preview-frame text ${frameTxtJson.width}x${frameTxtJson.height} (${frameTxtBuf.length}B), 0 leftover .ass`);

    // Test 18: High-bitrate 1080p MP4 — only master stream-copies; compact & standard re-encode
    console.log('19. Testing quality control (high-bitrate 1080p: compact vs standard vs master)...');
    const highBitrateVideo = path.join(TMP_TEST_DIR, 'high_bitrate_1080p.mp4');
    const rHb = spawnSync(
      ffmpegPath,
      [
        '-y',
        '-f', 'lavfi', '-i', 'testsrc2=size=1920x1080:rate=30:duration=3',
        '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3',
        '-vf', 'noise=alls=35:allf=t',
        '-c:v', 'libx264', '-preset', 'ultrafast',
        '-b:v', '14M', '-minrate', '12M', '-maxrate', '16M', '-bufsize', '16M',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '192k',
        '-t', '3',
        highBitrateVideo,
      ],
      { encoding: 'utf8' }
    );
    if (rHb.status !== 0) throw new Error(`Create highBitrateVideo failed: ${rHb.stderr}`);
    const hbSrcSize = fs.statSync(highBitrateVideo).size;
    assert(hbSrcSize > 3_500_000, `Expected high-bitrate fixture > 3.5MB, got ${hbSrcSize}B`);
    const hbBytes = fs.readFileSync(highBitrateVideo);

    const hbResults = {};
    for (const q of ['compact', 'standard', 'master']) {
      const hf = new FormData();
      hf.append('media', new Blob([hbBytes], { type: 'video/mp4' }), 'high_bitrate_1080p.mp4');
      hf.append('outputFormat', 'mp4');
      hf.append('quality', q);
      hf.append('params', JSON.stringify({ presetId: 'ballad' }));
      const hr = await fetch(`${baseUrl}/api/render`, { method: 'POST', body: hf });
      const hj = await hr.json();
      assert.strictEqual(hr.status, 200, `high-bitrate ${q} render failed: ${JSON.stringify(hj)}`);
      const hp = await probeMedia(path.resolve(__dirname, '../tmp', hj.filename));
      createdFiles.push(hj.filename);
      hbResults[q] = { sizeBytes: hj.sizeBytes, width: hp.width, height: hp.height };
    }

    assert.strictEqual(hbResults.compact.width, 1280, `compact expected width 1280, got ${hbResults.compact.width}`);
    assert.strictEqual(hbResults.compact.height, 720, `compact expected height 720, got ${hbResults.compact.height}`);
    assert(hbResults.compact.sizeBytes < hbSrcSize * 0.45, `compact (${hbResults.compact.sizeBytes}B) should be <45% of src (${hbSrcSize}B)`);

    assert.strictEqual(hbResults.standard.width, 1920, `standard expected width 1920, got ${hbResults.standard.width}`);
    assert.strictEqual(hbResults.standard.height, 1080, `standard expected height 1080, got ${hbResults.standard.height}`);
    assert(hbResults.standard.sizeBytes < hbSrcSize * 0.65, `standard (${hbResults.standard.sizeBytes}B) should be re-encoded <65% of src (${hbSrcSize}B)`);

    assert.strictEqual(hbResults.master.width, 1920, `master expected width 1920, got ${hbResults.master.width}`);
    assert.strictEqual(hbResults.master.height, 1080, `master expected height 1080, got ${hbResults.master.height}`);
    assert(hbResults.master.sizeBytes > hbSrcSize * 0.85, `master (${hbResults.master.sizeBytes}B) should be stream-copied >85% of src (${hbSrcSize}B)`);
    assert(hbResults.master.sizeBytes > hbResults.standard.sizeBytes * 1.4, `master (${hbResults.master.sizeBytes}B) should be >1.4x standard (${hbResults.standard.sizeBytes}B)`);
    console.log(`   OK: src=${hbSrcSize}B, compact=${hbResults.compact.sizeBytes}B (1280x720), standard=${hbResults.standard.sizeBytes}B (1920x1080), master=${hbResults.master.sizeBytes}B (1920x1080)`);

    console.log('');
    console.log('✅ ALL V2.4 SERVER TESTS PASSED!');
  } finally {
    server.close();
    for (const f of createdFiles) {
      safeUnlink(path.resolve(__dirname, '../tmp', f));
    }
    fs.rmSync(TMP_TEST_DIR, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('❌ TEST FAILED:', err);
  process.exit(1);
});
