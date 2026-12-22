const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { PRESETS } = require('../dsp/filterChain');
const { getAiCapabilities } = require('../services/aiEngine');
const {
  TMP_DIR,
  ensureTmpDir,
  probeMedia,
  extractWaveformPeaks,
  separateVocalAndBeat,
  renderPreview,
  renderFull,
  renderVisualizer,
  prepareRealtimeAudio,
  renderPreviewFrame,
  getTempFilePath,
  safeUnlink,
} = require('../services/processor');

ensureTmpDir();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureTmpDir();
    cb(null, TMP_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.media';
    const safeExt = ext.replace(/[^a-z0-9.]/g, '') || '.media';
    cb(null, `upload_${uuidv4().slice(0, 12)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 500 * 1024 * 1024, // 500MB cho video hát dài
  },
});

const router = express.Router();

function getServerVersion() {
  try {
    const pkg = require('../../package.json');
    const parts = (pkg.version || '1.0.0').split('.');
    return parts[2] === '0' ? `v${parts[0]}.${parts[1]}` : `v${pkg.version}`;
  } catch {
    return 'v1.1';
  }
}

router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    name: 'Vocal Studio Engine',
    version: getServerVersion(),
    ffmpeg: true,
    aiCapabilities: getAiCapabilities(),
  });
});

router.get('/presets', (_req, res) => {
  res.json({ presets: PRESETS });
});

router.post('/probe', upload.single('media'), async (req, res) => {
  const mediaFile = req.file;
  if (!mediaFile) {
    return res.status(400).json({ error: 'Vui lòng gửi kèm file media.' });
  }
  try {
    const probe = await probeMedia(mediaFile.path);
    const waveform = probe.hasAudio ? await extractWaveformPeaks(mediaFile.path, 72) : null;
    return res.json({ probe, waveform });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Không đọc được thông tin file.' });
  } finally {
    safeUnlink(mediaFile.path);
  }
});

router.post('/separate', upload.single('media'), async (req, res) => {
  const mediaFile = req.file;
  if (!mediaFile) {
    return res.status(400).json({ error: 'Vui lòng chọn file nhạc hoặc video để tách giọng.' });
  }
  try {
    const outputFormat = (req.body?.outputFormat || 'mp3').toLowerCase() === 'wav' ? 'wav' : 'mp3';
    const result = await separateVocalAndBeat({
      inputPath: mediaFile.path,
      outputFormat,
    });
    return res.json({
      vocalUrl: `/api/files/${result.vocalFilename}`,
      beatUrl: `/api/files/${result.beatFilename}`,
      vocalFilename: result.vocalFilename,
      beatFilename: result.beatFilename,
      engine: result.engine,
      duration: result.duration,
      vocalSizeBytes: result.vocalSizeBytes,
      beatSizeBytes: result.beatSizeBytes,
      format: result.format,
      mimeType: result.mimeType,
    });
  } catch (err) {
    console.error('[/api/separate error]', err);
    return res.status(500).json({ error: err.message || 'Lỗi tách giọng / beat.' });
  } finally {
    safeUnlink(mediaFile.path);
  }
});

router.post(
  '/preview',
  upload.fields([
    { name: 'media', maxCount: 1 },
    { name: 'beat', maxCount: 1 },
  ]),
  async (req, res) => {
    const mediaFile = req.files?.media?.[0];
    const beatFile = req.files?.beat?.[0];

    if (!mediaFile) {
      return res.status(400).json({ error: 'Vui lòng chọn video hoặc file ghi âm giọng hát.' });
    }

    try {
      const result = await renderPreview({
        inputPath: mediaFile.path,
        beatPath: beatFile?.path || null,
        params: req.body?.params,
        previewStart: req.body?.previewStart,
        previewDuration: req.body?.previewDuration || 15,
      });

      res.json({
        beforeUrl: `/api/files/${result.beforeFilename}`,
        afterUrl: `/api/files/${result.afterFilename}`,
        previewStart: result.previewStart,
        previewDuration: result.previewDuration,
        duration: result.probe.duration,
        probe: result.probe,
        waveform: result.waveform,
      });
    } catch (err) {
      console.error('[/api/preview error]', err);
      res.status(500).json({ error: err.message || 'Lỗi tạo bản nghe thử.' });
    } finally {
      safeUnlink(mediaFile?.path);
      safeUnlink(beatFile?.path);
    }
  }
);

router.post(
  '/render',
  upload.fields([
    { name: 'media', maxCount: 1 },
    { name: 'beat', maxCount: 1 },
  ]),
  async (req, res) => {
    const mediaFile = req.files?.media?.[0];
    const beatFile = req.files?.beat?.[0];

    if (!mediaFile) {
      return res.status(400).json({ error: 'Vui lòng chọn video hoặc file ghi âm giọng hát.' });
    }

    try {
      const outputFormat = (req.body?.outputFormat || 'mp4').toLowerCase();
      const quality = req.body?.quality || 'standard';
      const result = await renderFull({
        inputPath: mediaFile.path,
        beatPath: beatFile?.path || null,
        params: req.body?.params,
        outputFormat,
        quality,
      });

      res.json({
        downloadUrl: `/api/files/${result.filename}`,
        filename: result.filename,
        mimeType: result.mimeType,
        sizeBytes: result.sizeBytes,
        duration: result.duration,
        isVideo: result.isVideo,
        format: result.format,
      });
    } catch (err) {
      console.error('[/api/render error]', err);
      res.status(500).json({ error: err.message || 'Lỗi xuất file studio.' });
    } finally {
      safeUnlink(mediaFile?.path);
      safeUnlink(beatFile?.path);
    }
  }
);

router.post(
  '/visualizer',
  upload.fields([
    { name: 'media', maxCount: 1 },
    { name: 'beat', maxCount: 1 },
    { name: 'bgImage', maxCount: 1 },
  ]),
  async (req, res) => {
    const mediaFile = req.files?.media?.[0];
    const beatFile = req.files?.beat?.[0];
    const bgImageFile = req.files?.bgImage?.[0];

    if (!mediaFile) {
      return res.status(400).json({ error: 'Vui lòng chọn file âm thanh hoặc video.' });
    }

    try {
      const style = req.body?.style === 'bars' ? 'bars' : 'wave';
      const quality = req.body?.quality || 'standard';
      const result = await renderVisualizer({
        inputPath: mediaFile.path,
        beatPath: beatFile?.path || null,
        bgImagePath: bgImageFile?.path || null,
        params: req.body?.params,
        style,
        quality,
      });

      res.json({
        downloadUrl: `/api/files/${result.filename}`,
        filename: result.filename,
        mimeType: result.mimeType,
        sizeBytes: result.sizeBytes,
        duration: result.duration,
        isVideo: true,
        format: 'mp4',
      });
    } catch (err) {
      console.error('[/api/visualizer error]', err);
      res.status(500).json({ error: err.message || 'Lỗi tạo Video Sóng Âm.' });
    } finally {
      safeUnlink(mediaFile?.path);
      safeUnlink(beatFile?.path);
      safeUnlink(bgImageFile?.path);
    }
  }
);

router.post('/prepare-audio', upload.single('media'), async (req, res) => {
  const mediaFile = req.file;
  if (!mediaFile) {
    return res.status(400).json({ error: 'Vui lòng gửi kèm file media.' });
  }
  try {
    const pitchSemitones = Number(req.body?.pitchSemitones) || 0;
    const isolateVocal = req.body?.isolateVocal === 'true' || req.body?.isolateVocal === true;
    const speed = Number(req.body?.speed) || 1;
    const preservePitch =
      req.body?.preservePitch === undefined
        ? true
        : req.body?.preservePitch === 'true' || req.body?.preservePitch === true;
    const result = await prepareRealtimeAudio({
      inputPath: mediaFile.path,
      pitchSemitones,
      isolateVocal,
      speed,
      preservePitch,
    });
    return res.json({
      probe: result.probe,
      vocalAudioUrl: `/api/files/${result.vocalFilename}`,
      beatAudioUrl: result.beatFilename ? `/api/files/${result.beatFilename}` : null,
    });
  } catch (err) {
    console.error('[/api/prepare-audio error]', err);
    return res.status(500).json({ error: err.message || 'Không chuẩn bị được âm thanh realtime.' });
  } finally {
    safeUnlink(mediaFile.path);
  }
});

router.post('/preview-frame', upload.single('media'), async (req, res) => {
  const mediaFile = req.file;
  if (!mediaFile) {
    return res.status(400).json({ error: 'Vui lòng gửi kèm file video.' });
  }
  try {
    const timeSec = Number(req.body?.timeSec) || 0;
    const result = await renderPreviewFrame({
      inputPath: mediaFile.path,
      params: req.body?.params,
      timeSec,
    });
    return res.json({
      frameUrl: `/api/files/${result.filename}`,
      width: result.width,
      height: result.height,
    });
  } catch (err) {
    console.error('[/api/preview-frame error]', err);
    return res.status(500).json({ error: err.message || 'Không tạo được khung hình xem trước.' });
  } finally {
    safeUnlink(mediaFile.path);
  }
});

router.get('/files/:filename', (req, res) => {
  const filename = path.basename(req.params.filename || '');
  const filePath = getTempFilePath(filename);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File không tồn tại hoặc đã hết hạn.' });
  }

  const stat = fs.statSync(filePath);
  const ext = path.extname(filename).toLowerCase();
  const mimeMap = {
    '.mp4': 'video/mp4',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
  };
  const contentType = mimeMap[ext] || 'application/octet-stream';

  res.setHeader('Content-Type', contentType);
  res.setHeader('Accept-Ranges', 'bytes');

  if (req.query.download === '1') {
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  }

  const range = req.headers.range;
  if (range) {
    const match = /bytes=(\d*)-(\d*)/.exec(range);
    if (match) {
      const start = match[1] ? parseInt(match[1], 10) : 0;
      const end = match[2] ? parseInt(match[2], 10) : stat.size - 1;
      if (start >= stat.size || end >= stat.size || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${stat.size}`).end();
        return;
      }
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
      res.setHeader('Content-Length', end - start + 1);
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }
  }

  res.setHeader('Content-Length', stat.size);
  fs.createReadStream(filePath).pipe(res);
});

module.exports = router;
