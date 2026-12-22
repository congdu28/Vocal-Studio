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
  const vocalVideo = path.join(TMP_TEST_DIR, 'vocal_video.mp4');

  // Tạo 4s audio giọng test (sine 440Hz + noise nhẹ)
  const r1 = spawnSync(
    ffmpegPath,
    [
      '-y',
      '-f', 'lavfi',
      '-i', 'sine=frequency=330:duration=4',
      '-ar', '44100',
      '-ac', '1',
      vocalWav,
    ],
    { encoding: 'utf8' }
  );
  if (r1.status !== 0) throw new Error(`Create vocalWav failed: ${r1.stderr}`);

  // Tạo 4s beat test (sine 180Hz)
  const r2 = spawnSync(
    ffmpegPath,
    [
      '-y',
      '-f', 'lavfi',
      '-i', 'sine=frequency=180:duration=4',
      '-ar', '44100',
      '-ac', '2',
      beatWav,
    ],
    { encoding: 'utf8' }
  );
  if (r2.status !== 0) throw new Error(`Create beatWav failed: ${r2.stderr}`);

  // Tạo 4s video hát test (testsrc + audio 330Hz)
  const r3 = spawnSync(
    ffmpegPath,
    [
      '-y',
      '-f', 'lavfi',
      '-i', 'testsrc=duration=4:size=320x240:rate=25',
      '-f', 'lavfi',
      '-i', 'sine=frequency=330:duration=4',
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-shortest',
      vocalVideo,
    ],
    { encoding: 'utf8' }
  );
  if (r3.status !== 0) throw new Error(`Create vocalVideo failed: ${r3.stderr}`);

  return { vocalWav, beatWav, vocalVideo };
}

async function runTests() {
  console.log('1. Creating synthetic test fixtures...');
  const { vocalWav, beatWav, vocalVideo } = ensureTestFixtures();

  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Test server started at ${baseUrl}`);

  const createdFiles = [];

  try {
    // Test 1: /api/health
    console.log('2. Testing GET /api/health...');
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.strictEqual(healthRes.status, 200, 'health should return 200');
    const health = await healthRes.json();
    assert.strictEqual(health.ok, true, 'health.ok should be true');
    console.log('   OK:', health);

    // Test 2: /api/preview (audio)
    console.log('3. Testing POST /api/preview (audio)...');
    const previewForm = new FormData();
    const vocalBlob = new Blob([fs.readFileSync(vocalWav)], { type: 'audio/wav' });
    previewForm.append('media', vocalBlob, 'vocal.wav');
    previewForm.append(
      'params',
      JSON.stringify({
        presetId: 'ballad',
        denoise: 45,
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

    const prevRes = await fetch(`${baseUrl}/api/preview`, {
      method: 'POST',
      body: previewForm,
    });
    const prevJson = await prevRes.json();
    assert.strictEqual(prevRes.status, 200, `preview failed: ${JSON.stringify(prevJson)}`);
    assert(prevJson.beforeUrl && prevJson.afterUrl, 'preview URLs required');

    const beforeBin = await fetch(`${baseUrl}${prevJson.beforeUrl}`);
    const afterBin = await fetch(`${baseUrl}${prevJson.afterUrl}`);
    assert.strictEqual(beforeBin.status, 200);
    assert.strictEqual(afterBin.status, 200);
    const beforeBuf = Buffer.from(await beforeBin.arrayBuffer());
    const afterBuf = Buffer.from(await afterBin.arrayBuffer());
    assert(beforeBuf.length > 5000, 'before MP3 should be non-empty');
    assert(afterBuf.length > 5000, 'after MP3 should be non-empty');
    createdFiles.push(path.basename(prevJson.beforeUrl), path.basename(prevJson.afterUrl));
    console.log(`   OK: before=${beforeBuf.length}B, after=${afterBuf.length}B`);

    // Test 3: /api/render video mp4 (Mode 1 - Bolero)
    console.log('4. Testing POST /api/render (video mp4, bolero)...');
    const vidForm = new FormData();
    const vidBlob = new Blob([fs.readFileSync(vocalVideo)], { type: 'video/mp4' });
    vidForm.append('media', vidBlob, 'vocal_video.mp4');
    vidForm.append('outputFormat', 'mp4');
    vidForm.append('params', JSON.stringify({ presetId: 'bolero' }));

    const vidRes = await fetch(`${baseUrl}/api/render`, { method: 'POST', body: vidForm });
    const vidJson = await vidRes.json();
    assert.strictEqual(vidRes.status, 200, `video render failed: ${JSON.stringify(vidJson)}`);
    assert.strictEqual(vidJson.isVideo, true, 'output should be video');
    assert(vidJson.sizeBytes > 10000, 'output mp4 should be non-empty');
    const vidOutPath = path.resolve(__dirname, '../tmp', vidJson.filename);
    const vidProbe = await probeMedia(vidOutPath);
    assert.strictEqual(vidProbe.hasVideo, true, 'rendered mp4 must have video');
    assert.strictEqual(vidProbe.hasAudio, true, 'rendered mp4 must have audio');
    createdFiles.push(vidJson.filename);
    console.log(`   OK: ${vidJson.filename}, duration=${vidProbe.duration}s, size=${vidJson.sizeBytes}B`);

    // Test 4: /api/render Mode 2 (vocal video + beat audio + syncMs + trim)
    console.log('5. Testing POST /api/render (Mode 2: video + beat + syncMs=120 + trim 0.5..3.5)...');
    const mixForm = new FormData();
    mixForm.append('media', new Blob([fs.readFileSync(vocalVideo)], { type: 'video/mp4' }), 'vocal_video.mp4');
    mixForm.append('beat', new Blob([fs.readFileSync(beatWav)], { type: 'audio/wav' }), 'beat.wav');
    mixForm.append('outputFormat', 'mp4');
    mixForm.append(
      'params',
      JSON.stringify({
        presetId: 'pop',
        syncMs: 120,
        vocalGain: 105,
        beatGain: 80,
        trimStart: 0.5,
        trimEnd: 3.5,
      })
    );

    const mixRes = await fetch(`${baseUrl}/api/render`, { method: 'POST', body: mixForm });
    const mixJson = await mixRes.json();
    assert.strictEqual(mixRes.status, 200, `mix render failed: ${JSON.stringify(mixJson)}`);
    const mixOutPath = path.resolve(__dirname, '../tmp', mixJson.filename);
    const mixProbe = await probeMedia(mixOutPath);
    assert.strictEqual(mixProbe.hasVideo, true, 'mix mp4 must have video');
    assert.strictEqual(mixProbe.hasAudio, true, 'mix mp4 must have audio');
    assert(
      mixProbe.duration >= 2.4 && mixProbe.duration <= 3.6,
      `Expected ~3s trimmed duration, got ${mixProbe.duration}s`
    );
    createdFiles.push(mixJson.filename);
    console.log(`   OK: ${mixJson.filename}, duration=${mixProbe.duration}s, size=${mixJson.sizeBytes}B`);

    console.log('');
    console.log('✅ ALL SERVER TESTS PASSED!');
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
