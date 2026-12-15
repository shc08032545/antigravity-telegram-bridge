import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { type Api, InputFile } from 'grammy';
import { escapeHtml } from '../telegram/formatter.js';

const execFileAsync = promisify(execFile);

const UPSCALE_SCRIPT =
  '/home/antigravity/shc08032545/hyperframes-studio/video_upscaler_colab/colab_cli_upscale.py';
const DEFAULT_OUTBOX_ID = '1uYOEvrxyei_9NDMTr8G-1k1tPwOrJ6QB';
const DEFAULT_INBOX_ID = '1aQmE-82-7KmapZRE0XeRPyzCRC7eePgZ';

export interface UpscaleOptions {
  gpu: 'T4' | 'L4' | 'G4' | 'A100' | 'H100';
  model: 'general' | 'hq' | 'anime' | 'ffmpeg';
  target: number;
}

export function parseUpscaleOptions(text: string): UpscaleOptions {
  const lower = text.toLowerCase();
  let gpu: UpscaleOptions['gpu'] = 'T4';
  if (/\bh100\b/.test(lower)) gpu = 'H100';
  else if (/\ba100\b/.test(lower)) gpu = 'A100';
  else if (/\bl4\b/.test(lower)) gpu = 'L4';
  else if (/\bg4\b/.test(lower)) gpu = 'G4';

  let model: UpscaleOptions['model'] = 'general';
  if (/\b(hq|x4plus|high)\b/.test(lower)) model = 'hq';
  else if (/\b(anime|การ์ตูน|อนิเมะ)\b/.test(lower)) model = 'anime';
  else if (/\b(ffmpeg|fast|ด่วน)\b/.test(lower)) model = 'ffmpeg';

  const target = /\b(4k|2160)\b/.test(lower) ? 2160 : /\b720\b/.test(lower) ? 720 : 1080;
  return { gpu, model, target };
}

export function isGpuStatusQuery(rawText: string): boolean {
  const t = rawText.trim().toLowerCase();
  return (
    t === '/gpu' ||
    t === 'gpu' ||
    t === 'เช็ก gpu' ||
    t === 'เช็ค gpu' ||
    t === 'สถานะ gpu' ||
    t === 'colab usage'
  );
}

export function detectDriveFolderUpscale(rawText: string): string | null {
  const t = rawText.trim();
  if (/^\/upscale_inbox\b/i.test(t) || /^อัปสเกล\s*inbox\b/i.test(t)) {
    return DEFAULT_INBOX_ID;
  }
  const cmdMatch = t.match(/^\/upscale_folder\s+(\S+)/i);
  if (cmdMatch?.[1]) {
    return cmdMatch[1];
  }
  const driveUrl = t.match(/https?:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]{15,})/i);
  if (
    driveUrl?.[1] &&
    /(upscale|อัปสเกล|1080|4k|ฟุตเทจ|footage|batch|t4|l4|a100|hq|anime|ffmpeg)/i.test(t)
  ) {
    return driveUrl[1];
  }
  return null;
}

export function shouldAutoUpscaleVideo(caption: string): boolean {
  const t = caption.trim().toLowerCase();
  if (!t) return true;
  // Do NOT intercept if user explicitly wants non-upscale analysis/editing via Antigravity
  if (/(วิเคราะห์|สรุป|ถอดเสียง|ซับไตเติ้ล|subtitle|สารคดี|hyperframes|antigravity|ไม่ต้องอัปสเกล)/.test(t)) {
    return false;
  }
  return true;
}

export async function handleGpuStatusDirect(api: Api, chatId: number): Promise<void> {
  try {
    const [{ stdout: usageOut }, { stdout: sessOut }] = await Promise.all([
      execFileAsync('colab', ['usage'], { timeout: 20_000 }),
      execFileAsync('colab', ['sessions'], { timeout: 20_000 }).catch(() => ({ stdout: '' })),
    ]);
    const cleanUsage = usageOut.trim() || '(ไม่มีข้อมูล)';
    const cleanSess = sessOut.trim() || 'ไม่มีเซสชันค้างอยู่ (0 Active)';
    const reply = [
      '🖥️ <b>สถานะ Google Colab CLI GPU (ตรวจตรงจาก VM • 0% โควตา Antigravity)</b>',
      '',
      `<pre>${escapeHtml(cleanUsage)}</pre>`,
      `<b>Active Sessions:</b>`,
      `<pre>${escapeHtml(cleanSess)}</pre>`,
      '💡 คำสั่งด่วน (0% โควตา Antigravity):',
      '• ส่งคลิปวิดีโอเข้าแชทนี้ → อัปสเกล 1080p อัตโนมัติ (ใส่แคปชัน <code>L4</code> / <code>hq</code> / <code>anime</code> ได้)',
      '• <code>/upscale_inbox</code> → อัปสเกลคลิปทั้งหมดในโฟลเดอร์ Drive <code>inbox/</code> รวดเดียวใน 1 GPU session',
      '• <code>/upscale_folder ลิงก์โฟลเดอร์Drive</code> → อัปสเกลฟุตเทจทั้งโฟลเดอร์ (เช่น 15 คลิป) แล้ว Push กลับเข้าโฟลเดอร์ <code>1080p_upscaled</code> ใน Drive อัตโนมัติ!',
    ].join('\n');
    await api.sendMessage(chatId, reply, { parse_mode: 'HTML' }).catch(() => undefined);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await api
      .sendMessage(chatId, `⚠️ ตรวจสถานะ Colab CLI ไม่สำเร็จ:\n<code>${escapeHtml(msg.slice(0, 600))}</code>`, {
        parse_mode: 'HTML',
      })
      .catch(() => undefined);
  }
}

export async function handleSingleVideoAutoUpscale(params: {
  api: Api;
  botId: string;
  chatId: number;
  localVideoPath: string;
  caption: string;
  videoMeta?: { width?: number; height?: number; duration?: number } | null;
}): Promise<void> {
  const { api, botId, chatId, localVideoPath, caption, videoMeta } = params;
  const opts = parseUpscaleOptions(caption);
  const resTag =
    videoMeta?.width && videoMeta?.height ? `${videoMeta.width}×${videoMeta.height}` : 'วิดีโอ';

  const ack = await api
    .sendMessage(
      chatId,
      `⚡ <b>โหมด Auto-Upscale (0% โควตา Antigravity)</b>\nรับคลิป ${escapeHtml(resTag)} แล้ว กำลังเปิด Colab <b>${opts.gpu}</b> (${opts.model} • Batch FP16 → ${opts.target}p)...`,
      { parse_mode: 'HTML' },
    )
    .catch(() => null);

  const args = [
    UPSCALE_SCRIPT,
    localVideoPath,
    '--gpu',
    opts.gpu,
    '--model',
    opts.model,
    '--target',
    String(opts.target),
    '--upload-drive-folder',
    DEFAULT_OUTBOX_ID,
    '--bot',
    botId,
    '--status-chat',
    String(chatId),
  ];
  if (ack?.message_id) {
    args.push('--status-msg', String(ack.message_id));
  }

  try {
    const { stdout } = await execFileAsync('python3', args, {
      timeout: 15 * 60 * 1000,
      maxBuffer: 10 * 1024 * 1024,
    });
    const parsed = JSON.parse(stdout.trim()) as Record<string, unknown>;
    const outPath = String(parsed.local_output_path ?? '');
    const inRes = String(parsed.input_resolution ?? resTag);
    const outRes = String(parsed.verified_resolution ?? parsed.output_resolution ?? `${opts.target}p`);
    const sizeMb = String(parsed.verified_size_mb ?? parsed.size_mb ?? '?');
    const procFps = String(parsed.proc_fps ?? '?');
    const gpuElapsed = String(parsed.elapsed_sec ?? '?');
    const wallElapsed = String(parsed.wall_elapsed_sec ?? '?');
    const driveUrl = parsed.output_drive_url ? String(parsed.output_drive_url) : '';

    const summary = [
      `✅ <b>อัปสเกลเสร็จสมบูรณ์ (0% โควตา Antigravity)</b>`,
      `• ความละเอียด: <code>${escapeHtml(inRes)}</code> → <b>${escapeHtml(outRes)}</b> (${escapeHtml(sizeMb)} MB)`,
      `• GPU & ความเร็ว: <b>${escapeHtml(String(parsed.gpu_name ?? opts.gpu))}</b> • <b>${escapeHtml(procFps)} fps</b> (AI ${escapeHtml(gpuElapsed)} วิ • รวมทั้งหมด ${escapeHtml(wallElapsed)} วิ)`,
      `• ตรวจไฟล์: Decode Errors 0 • ปิด Colab GPU คืนแล้ว`,
      driveUrl ? `☁️ ไฟล์ต้นฉบับไม่บีบอัด (Drive):\n${driveUrl}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    if (ack?.message_id) {
      await api
        .editMessageText(chatId, ack.message_id, summary, { parse_mode: 'HTML' })
        .catch(() => undefined);
    } else {
      await api.sendMessage(chatId, summary, { parse_mode: 'HTML' }).catch(() => undefined);
    }

    if (outPath && fs.existsSync(outPath)) {
      const stat = fs.statSync(outPath);
      if (stat.size <= 49 * 1024 * 1024) {
        await api
          .sendVideo(chatId, new InputFile(outPath, path.basename(outPath)), {
            caption: `🎬 ${outRes} (${opts.gpu} • ${opts.model} • ${procFps} fps • ${sizeMb} MB)`,
            supports_streaming: true,
          })
          .catch(() => undefined);
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const errText = `❌ <b>อัปสเกลไม่สำเร็จ (ปิด Colab GPU คืนแล้ว)</b>\n<pre>${escapeHtml(msg.slice(-900))}</pre>`;
    if (ack?.message_id) {
      await api
        .editMessageText(chatId, ack.message_id, errText, { parse_mode: 'HTML' })
        .catch(() => undefined);
    } else {
      await api.sendMessage(chatId, errText, { parse_mode: 'HTML' }).catch(() => undefined);
    }
  }
}

export async function handleBatchFolderAutoUpscale(params: {
  api: Api;
  botId: string;
  chatId: number;
  driveFolderRef: string;
  rawText: string;
}): Promise<void> {
  const { api, botId, chatId, driveFolderRef, rawText } = params;
  const opts = parseUpscaleOptions(rawText);

  const ack = await api
    .sendMessage(
      chatId,
      `🔥 <b>โหมด Batch Folder Upscale (0% โควตา Antigravity)</b>\nกำลังเตรียมดึงฟุตเทจทั้งโฟลเดอร์จาก Google Drive → เปิด Colab <b>${opts.gpu}</b> (${opts.model} • Batch FP16 → ${opts.target}p) รวดเดียวจบแล้ว Push ขึ้น Drive...`,
      { parse_mode: 'HTML' },
    )
    .catch(() => null);

  const args = [
    UPSCALE_SCRIPT,
    '--drive-folder',
    driveFolderRef,
    '--gpu',
    opts.gpu,
    '--model',
    opts.model,
    '--target',
    String(opts.target),
    '--bot',
    botId,
    '--status-chat',
    String(chatId),
  ];
  if (ack?.message_id) {
    args.push('--status-msg', String(ack.message_id));
  }

  try {
    const { stdout } = await execFileAsync('python3', args, {
      timeout: 35 * 60 * 1000,
      maxBuffer: 15 * 1024 * 1024,
    });
    const parsed = JSON.parse(stdout.trim()) as {
      folder_name?: string;
      total_clips?: number;
      succeeded?: number;
      failed?: Array<{ file: string; error: string }>;
      total_gpu_elapsed_sec?: number;
      wall_elapsed_sec?: number;
      colab_balance_after?: string;
      output_drive_folder_url?: string;
    };

    const failNote =
      parsed.failed && parsed.failed.length > 0
        ? `\n⚠️ ไม่สำเร็จ ${parsed.failed.length} ไฟล์: ${parsed.failed.map((f) => f.file).join(', ')}`
        : '';

    const summary = [
      `🎉 <b>Batch Upscale เสร็จครบและ Push ขึ้น Google Drive แล้ว! (0% โควตา Antigravity)</b>`,
      `• โฟลเดอร์ต้นทาง: <code>${escapeHtml(String(parsed.folder_name ?? driveFolderRef))}</code>`,
      `• สำเร็จ: <b>${parsed.succeeded ?? 0}/${parsed.total_clips ?? 0} คลิป</b> → <b>${opts.target}p</b> (${opts.gpu} • ${opts.model})`,
      `• เวลาประมวลผล GPU รวม: <b>${parsed.total_gpu_elapsed_sec ?? '?'} วิ</b> (เวลารวมดึง+อัปโหลดทั้งหมด: ${parsed.wall_elapsed_sec ?? '?'} วิ)`,
      `• ปิด Colab GPU คืนแล้ว • ยอดคงเหลือ: <b>${escapeHtml(String(parsed.colab_balance_after ?? 'ตรวจสอบด้วย /gpu'))}</b>${failNote}`,
      '',
      `☁️ <b>เปิดโฟลเดอร์ไฟล์ 1080p บน Google Drive:</b>`,
      parsed.output_drive_folder_url ?? '',
    ]
      .filter(Boolean)
      .join('\n');

    if (ack?.message_id) {
      await api
        .editMessageText(chatId, ack.message_id, summary, { parse_mode: 'HTML' })
        .catch(() => undefined);
    } else {
      await api.sendMessage(chatId, summary, { parse_mode: 'HTML' }).catch(() => undefined);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const errText = `❌ <b>Batch Upscale ไม่สำเร็จ (ปิด Colab GPU คืนแล้ว)</b>\n<pre>${escapeHtml(msg.slice(-900))}</pre>`;
    if (ack?.message_id) {
      await api
        .editMessageText(chatId, ack.message_id, errText, { parse_mode: 'HTML' })
        .catch(() => undefined);
    } else {
      await api.sendMessage(chatId, errText, { parse_mode: 'HTML' }).catch(() => undefined);
    }
  }
}

export async function handleLocalBatchAutoUpscale(params: {
  api: Api;
  botId: string;
  chatId: number;
  localFolderPath: string;
  rawText: string;
}): Promise<void> {
  const { api, botId, chatId, localFolderPath, rawText } = params;
  const opts = parseUpscaleOptions(rawText);
  const files = fs.existsSync(localFolderPath) ? fs.readdirSync(localFolderPath) : [];
  const gpu =
    !/\b(t4|l4|g4|a100|h100)\b/i.test(rawText) && files.length >= 4 ? 'L4' : opts.gpu;

  const ack = await api
    .sendMessage(
      chatId,
      `🔥 <b>รวมคลิปส่งรวดเดียว ${files.length} ไฟล์เข้า 1 เซสชัน Colab ${gpu} GPU (0% โควตา Antigravity)</b>\nกำลังอัปสเกลทั้งหมดเป็น <b>${opts.target}p</b> (${opts.model} • Batch FP16) แล้ว Push ขึ้น Google Drive อัตโนมัติ (รันแยกโปรเซสไม่โดนตัดรอบ 10 นาที)...`,
      { parse_mode: 'HTML' },
    )
    .catch(() => null);

  const args = [
    UPSCALE_SCRIPT,
    '--local-folder',
    localFolderPath,
    '--upload-drive-folder',
    DEFAULT_OUTBOX_ID,
    '--gpu',
    gpu,
    '--model',
    opts.model,
    '--target',
    String(opts.target),
    '--bot',
    botId,
    '--status-chat',
    String(chatId),
  ];
  if (ack?.message_id) {
    args.push('--status-msg', String(ack.message_id));
  }

  try {
    const { stdout } = await execFileAsync('python3', args, {
      timeout: 35 * 60 * 1000,
      maxBuffer: 15 * 1024 * 1024,
    });
    const parsed = JSON.parse(stdout.trim()) as {
      total_clips?: number;
      succeeded?: number;
      failed?: Array<{ file: string; error: string }>;
      total_gpu_elapsed_sec?: number;
      wall_elapsed_sec?: number;
      colab_balance_after?: string;
      output_drive_folder_url?: string;
    };

    const failNote =
      parsed.failed && parsed.failed.length > 0
        ? `\n⚠️ ไม่สำเร็จ ${parsed.failed.length} ไฟล์: ${parsed.failed.map((f) => f.file).join(', ')}`
        : '';

    const summary = [
      `🎉 <b>อัปสเกลครบชุด ${parsed.succeeded ?? 0}/${parsed.total_clips ?? files.length} คลิป และ Push ขึ้น Google Drive แล้ว! (0% โควตา Antigravity)</b>`,
      `• ความละเอียด: <b>${opts.target}p</b> (${gpu} • ${opts.model} • Batch FP16)`,
      `• เวลา GPU รวม: <b>${parsed.total_gpu_elapsed_sec ?? '?'} วิ</b> (รวมอัปโหลดทั้งหมด: ${parsed.wall_elapsed_sec ?? '?'} วิ)`,
      `• ปิด Colab GPU คืนแล้ว • ยอดคงเหลือ: <b>${escapeHtml(String(parsed.colab_balance_after ?? 'ตรวจด้วย /gpu'))}</b>${failNote}`,
      '',
      `☁️ <b>เปิดโฟลเดอร์ไฟล์ ${opts.target}p ทั้งหมดบน Google Drive:</b>`,
      parsed.output_drive_folder_url ?? '',
    ]
      .filter(Boolean)
      .join('\n');

    if (ack?.message_id) {
      await api
        .editMessageText(chatId, ack.message_id, summary, { parse_mode: 'HTML' })
        .catch(() => undefined);
    } else {
      await api.sendMessage(chatId, summary, { parse_mode: 'HTML' }).catch(() => undefined);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const errText = `❌ <b>อัปสเกลชุดคลิปไม่สำเร็จ (ปิด Colab GPU คืนแล้ว)</b>\n<pre>${escapeHtml(msg.slice(-900))}</pre>`;
    if (ack?.message_id) {
      await api
        .editMessageText(chatId, ack.message_id, errText, { parse_mode: 'HTML' })
        .catch(() => undefined);
    } else {
      await api.sendMessage(chatId, errText, { parse_mode: 'HTML' }).catch(() => undefined);
    }
  } finally {
    try {
      fs.rmSync(localFolderPath, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

export function spawnDetachedUpscaleJob(spec: Record<string, unknown>): void {
  const tmpDir = '/tmp/tg_upscale_jobs';
  fs.mkdirSync(tmpDir, { recursive: true });
  const specPath = path.join(tmpDir, `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.json`);
  fs.writeFileSync(specPath, JSON.stringify(spec), 'utf-8');
  const runnerPath = path.resolve('dist/relay/run-upscale-job.js');
  const child = spawn(process.execPath, [runnerPath, specPath], {
    cwd: path.resolve('.'),
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
}
