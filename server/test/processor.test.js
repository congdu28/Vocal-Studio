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

  return { vocalWav, beatWav, stereoSong, vocalVideo };
}

async function runTests() {
  console.log('1. Creating synthetic test fixtures...');
  const { vocalWav, beatWav, stereoSong, vocalVideo } = ensureTestFixtures();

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

    console.log('');
    console.log('✅ ALL V1.1 SERVER TESTS PASSED!');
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
