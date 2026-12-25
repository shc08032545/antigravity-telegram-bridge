import { execFile } from 'node:child_process';
import dns from 'node:dns';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { Api } from 'grammy';
import { getBotIdFromToken, isAuthorized, loadConfig, type AppConfig } from '../config.js';
import { escapeHtml } from '../telegram/formatter.js';
import {
  buildMainMenu,
  buildModelMenu,
  buildSubMenu,
  getMenuCommandsSignature,
  resolveActionPrompt,
  syncTelegramMenuCommands,
} from './menu.js';
import {
  loadModelState,
  saveModelState,
  type GeminiApiModel,
  type RelayModelTier,
} from './modelState.js';
import {
  detectDriveFolderUpscale,
  handleGpuStatusDirect,
  isGpuStatusQuery,
  shouldAutoUpscaleVideo,
  spawnDetachedUpscaleJob,
} from './autoUpscale.js';

dns.setDefaultResultOrder('ipv4first');

const execFileAsync = promisify(execFile);
const PRIMARY_OFFSET_FILE = path.resolve('.relay-offset');
const UPLOADS_DIR = path.resolve('.relay-uploads');
const MENU_SYNC_TTL_MS = 24 * 60 * 60 * 1000;

interface BotCache {
  username?: string;
  menuSignature?: string;
  menuSyncedAt?: number;
  webhookCleared?: boolean;
}

function offsetFileForBot(botId: string, isPrimary: boolean): string {
  return isPrimary ? PRIMARY_OFFSET_FILE : path.resolve(`.relay-offset-${botId}`);
}

function cacheFileForBot(botId: string): string {
  return path.resolve(`.relay-cache-${botId}.json`);
}

function sanitizeFileName(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'attachment.bin';
}

async function readOffset(offsetFile: string): Promise<number> {
  try {
    const raw = (await fs.readFile(offsetFile, 'utf-8')).trim();
    const num = Number(raw);
    return Number.isSafeInteger(num) && num > 0 ? num : 0;
  } catch {
    return 0;
  }
}

async function writeOffset(offsetFile: string, offset: number): Promise<void> {
  await fs.writeFile(offsetFile, `${offset}\n`, 'utf-8');
}

async function readBotCache(cacheFile: string): Promise<BotCache> {
  try {
    const raw = await fs.readFile(cacheFile, 'utf-8');
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as BotCache) : {};
  } catch {
    return {};
  }
}

async function writeBotCache(cacheFile: string, data: BotCache): Promise<void> {
  await fs.writeFile(cacheFile, `${JSON.stringify(data, null, 2)}\n`, 'utf-8');
}

async function downloadTelegramFile(
  api: Api,
  botToken: string,
  fileId: string,
  originalName: string,
  maxBytes: number,
): Promise<string> {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const file = await api.getFile(fileId);
  if (!file.file_path) {
    throw new Error('Telegram API did not return file_path');
  }

  const url = `https://api.telegram.org/file/bot${botToken}/${file.file_path}`;
  const target = path.join(
    UPLOADS_DIR,
    `${Date.now()}_${sanitizeFileName(originalName)}`,
  );

  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) {
        throw new Error(`Download failed with HTTP ${res.status}`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength > maxBytes) {
        throw new Error(`File exceeds limit (${maxBytes} bytes)`);
      }
      await fs.writeFile(target, buf);
      return target;
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
    }
  }

  // Fallback to curl -4 (forces IPv4 and handles transient Node undici issues)
  try {
    await execFileAsync('curl', ['-4', '-fsSL', '--max-time', '60', '-o', target, url]);
    const stat = await fs.stat(target);
    if (stat.size > maxBytes) {
      await fs.unlink(target).catch(() => undefined);
      throw new Error(`File exceeds limit (${maxBytes} bytes)`);
    }
    return target;
  } catch (curlErr) {
    const msg = lastErr instanceof Error ? lastErr.message : String(lastErr);
    const curlMsg = curlErr instanceof Error ? curlErr.message : String(curlErr);
    throw new Error(`${msg} (curl fallback failed: ${curlMsg})`);
  }
}

async function pollBot(
  config: AppConfig,
  botToken: string,
  isPrimary: boolean,
  controller: AbortController,
  tryClaim: () => boolean,
  forceSyncMenu: boolean,
): Promise<void> {
  const botId = getBotIdFromToken(botToken);
  const offsetFile = offsetFileForBot(botId, isPrimary);
  const cacheFile = cacheFileForBot(botId);
  const api = new Api(botToken);
  const [loadedOffset, cache] = await Promise.all([
    readOffset(offsetFile),
    readBotCache(cacheFile),
  ]);
  let offset = loadedOffset;
  let botUsername = cache.username || botId;

  const sig = getMenuCommandsSignature();
  const needsMenuSync =
    forceSyncMenu ||
    cache.menuSignature !== sig ||
    Date.now() - (cache.menuSyncedAt ?? 0) > MENU_SYNC_TTL_MS;
  const needsWebhookClear = !cache.webhookCleared;
  const needsUsername = !cache.username;

  if (needsWebhookClear || needsUsername || needsMenuSync) {
    void (async () => {
      const nextCache: BotCache = { ...cache };
      const tasks: Promise<void>[] = [];
      if (needsWebhookClear) {
        tasks.push(
          api
            .deleteWebhook({ drop_pending_updates: false })
            .then(() => {
              nextCache.webhookCleared = true;
            })
            .catch(() => undefined),
        );
      }
      if (needsUsername) {
        tasks.push(
          api
            .getMe()
            .then((me) => {
              if (me?.username) {
                botUsername = me.username;
                nextCache.username = me.username;
              }
            })
            .catch(() => undefined),
        );
      }
      if (needsMenuSync) {
        tasks.push(
          syncTelegramMenuCommands(api, [
            ...config.allowedUserIds,
            ...config.allowedChatIds,
          ])
            .then(() => {
              nextCache.menuSignature = sig;
              nextCache.menuSyncedAt = Date.now();
            })
            .catch(() => undefined),
        );
      }
      await Promise.all(tasks);
      if (!controller.signal.aborted) {
        await writeBotCache(cacheFile, nextCache).catch(() => undefined);
      }
    })().catch(() => undefined);
  }

  const maxBytes = config.maxFileSizeMb * 1024 * 1024;

  interface PendingBurstItem {
    localPath: string;
    caption: string;
    videoMeta: { width?: number; height?: number; duration?: number } | null;
  }
  const pendingBursts = new Map<
    number,
    { items: PendingBurstItem[]; timer: ReturnType<typeof setTimeout> }
  >();

  const flushVideoBurst = async (targetChatId: number): Promise<void> => {
    const entry = pendingBursts.get(targetChatId);
    if (!entry) return;
    pendingBursts.delete(targetChatId);
    if (entry.items.length === 1) {
      const only = entry.items[0]!;
      spawnDetachedUpscaleJob({
        kind: 'single',
        botId,
        chatId: targetChatId,
        localVideoPath: only.localPath,
        caption: only.caption,
        videoMeta: only.videoMeta,
      });
      return;
    }
    const batchDir = `/tmp/tg_batch_${Date.now()}_${targetChatId}`;
    await fs.mkdir(batchDir, { recursive: true });
    const combinedText = entry.items.map((x) => x.caption).filter(Boolean).join(' ');
    for (let i = 0; i < entry.items.length; i += 1) {
      const it = entry.items[i]!;
      const idxStr = String(i + 1).padStart(2, '0');
      await fs.copyFile(
        it.localPath,
        path.join(batchDir, `clip_${idxStr}_${path.basename(it.localPath)}`),
      );
    }
    spawnDetachedUpscaleJob({
      kind: 'local_folder',
      botId,
      chatId: targetChatId,
      localFolderPath: batchDir,
      rawText: combinedText,
    });
  };

  const enqueueVideoBurst = (targetChatId: number, item: PendingBurstItem): void => {
    const existing = pendingBursts.get(targetChatId);
    if (existing) {
      clearTimeout(existing.timer);
      existing.items.push(item);
      existing.timer = setTimeout(() => void flushVideoBurst(targetChatId), 4000);
    } else {
      pendingBursts.set(targetChatId, {
        items: [item],
        timer: setTimeout(() => void flushVideoBurst(targetChatId), 4000),
      });
    }
  };

  while (!controller.signal.aborted) {
    let updates;
    try {
      updates = await api.getUpdates(
        {
          offset: offset > 0 ? offset : undefined,
          timeout: 20,
          allowed_updates: ['message', 'callback_query'],
        },
        controller.signal as Parameters<Api['getUpdates']>[1],
      );
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes('webhook')) {
        await api.deleteWebhook({ drop_pending_updates: false }).catch(() => undefined);
        continue;
      }
      console.error(`[relay:wait:${botUsername}] getUpdates error: ${msg}`);
      await new Promise((r) => setTimeout(r, 3000));
      continue;
    }

    for (const update of updates) {
      if (controller.signal.aborted) {
        return;
      }
      const nextOffset = update.update_id + 1;
      const commitOffset = async () => {
        offset = nextOffset;
        await writeOffset(offsetFile, offset);
      };

      // Handle interactive Inline Keyboard button presses
      if (update.callback_query) {
        const cb = update.callback_query;
        const userId = cb.from.id;
        const chatId = cb.message?.chat.id ?? userId;
        const username = cb.from.username ?? '';
        const data = cb.data ?? '';

        if (!isAuthorized(config, userId, chatId)) {
          await commitOffset();
          await api
            .answerCallbackQuery(cb.id, {
              text: '⛔ คุณไม่มีสิทธิ์ใช้งานเมนูนี้',
              show_alert: true,
            })
            .catch(() => undefined);
          continue;
        }

        if (data.startsWith('menu:')) {
          await commitOffset();
          const section = data.slice('menu:'.length);
          const screen = buildSubMenu(section);
          await api.answerCallbackQuery(cb.id).catch(() => undefined);

          if (screen && cb.message && 'message_id' in cb.message) {
            await api
              .editMessageText(chatId, cb.message.message_id, screen.text, {
                parse_mode: 'HTML',
                reply_markup: screen.reply_markup,
              })
              .catch(() =>
                api.sendMessage(chatId, screen.text, {
                  parse_mode: 'HTML',
                  reply_markup: screen.reply_markup,
                }),
              );
          }
          continue;
        }

        if (data.startsWith('model:relay:')) {
          await commitOffset();
          const tier = data.slice('model:relay:'.length) as RelayModelTier;
          const updated = saveModelState({ relayTier: tier });
          const screen = buildModelMenu(updated);
          await api
            .answerCallbackQuery(cb.id, {
              text: `เปลี่ยน Antigravity Tier เป็น ${tier} แล้ว ✅`,
            })
            .catch(() => undefined);
          if (cb.message && 'message_id' in cb.message) {
            await api
              .editMessageText(chatId, cb.message.message_id, screen.text, {
                parse_mode: 'HTML',
                reply_markup: screen.reply_markup,
              })
              .catch(() => undefined);
          }
          continue;
        }

        if (data.startsWith('model:gemini:')) {
          await commitOffset();
          const geminiModel = data.slice('model:gemini:'.length) as GeminiApiModel;
          const updated = saveModelState({ geminiModel });
          const screen = buildModelMenu(updated);
          await api
            .answerCallbackQuery(cb.id, {
              text: `เปลี่ยน Gemini Model เป็น ${geminiModel} แล้ว ✅`,
            })
            .catch(() => undefined);
          if (cb.message && 'message_id' in cb.message) {
            await api
              .editMessageText(chatId, cb.message.message_id, screen.text, {
                parse_mode: 'HTML',
                reply_markup: screen.reply_markup,
              })
              .catch(() => undefined);
          }
          continue;
        }

        if (data === 'sys:status') {
          await commitOffset();
          const state = loadModelState();
          await api.answerCallbackQuery(cb.id).catch(() => undefined);
          await api
            .sendMessage(
              chatId,
              `🟢 <b>สถานะระบบ: Antigravity Direct Relay Only (@${escapeHtml(botUsername)})</b>\n• บอตที่เชื่อมต่ออยู่: <b>${config.telegramBotTokens.length} ตัว</b>\n• Antigravity Tier: <code>${state.relayTier}</code>\n• Gemini API Model: <code>${state.geminiModel}</code>\n• โหมดรอรับข้อความ: <b>Direct Relay (Auto-Stop เมื่อเงียบครบ 20 นาที)</b>`,
              { parse_mode: 'HTML' },
            )
            .catch(() => undefined);
          continue;
        }

        if (data === 'sys:ping') {
          await commitOffset();
          await api.answerCallbackQuery(cb.id, { text: '🏓 Pong!' }).catch(() => undefined);
          await api
            .sendMessage(chatId, `🏓 Pong! Antigravity Direct Relay (@${botUsername}) พร้อมรับคำสั่งครับ`)
            .catch(() => undefined);
          continue;
        }

        if (data.startsWith('upscale:')) {
          await commitOffset();
          await api.answerCallbackQuery(cb.id, { text: '⚡ กำลังดำเนินการ (0% โควตา Antigravity)...' }).catch(() => undefined);
          if (data === 'upscale:gpu') {
            await handleGpuStatusDirect(api, chatId);
          } else if (data === 'upscale:inbox_t4') {
            spawnDetachedUpscaleJob({
              kind: 'drive_folder',
              botId,
              chatId,
              driveFolderRef: 'inbox',
              rawText: '/upscale_inbox T4',
            });
          } else if (data === 'upscale:inbox_l4') {
            spawnDetachedUpscaleJob({
              kind: 'drive_folder',
              botId,
              chatId,
              driveFolderRef: 'inbox',
              rawText: '/upscale_inbox L4',
            });
          } else if (data === 'upscale:inbox_hq') {
            spawnDetachedUpscaleJob({
              kind: 'drive_folder',
              botId,
              chatId,
              driveFolderRef: 'inbox',
              rawText: '/upscale_inbox L4 hq',
            });
          } else if (data === 'upscale:links') {
            await api
              .sendMessage(
                chatId,
                [
                  '📂 <b>ลิงก์โฟลเดอร์ Google Drive &amp; วิธีสั่งงาน (0% โควตา Antigravity)</b>',
                  '',
                  '📥 <b>โฟลเดอร์ Inbox (โยนฟุตเทจ 15 คลิปลงที่นี่):</b>',
                  'https://drive.google.com/drive/folders/1aQmE-82-7KmapZRE0XeRPyzCRC7eePgZ',
                  '',
                  '📤 <b>โฟลเดอร์ Outbox (ผลลัพธ์ 1080p):</b>',
                  'https://drive.google.com/drive/folders/1uYOEvrxyei_9NDMTr8G-1k1tPwOrJ6QB',
                  '',
                  '💡 <b>สั่งอัปสเกลโฟลเดอร์ไหนก็ได้ใน Drive ของคุณ:</b>',
                  '<code>/upscale_folder https://drive.google.com/drive/folders/ไอดีโฟลเดอร์ L4</code>',
                  '• ระบบจะดึงครบทุกคลิป → อัปสเกล 1080p ใน 1 เซสชัน Colab GPU → สร้างโฟลเดอร์ย่อย <code>1080p_upscaled</code> แล้ว Push กลับขึ้น Drive อัตโนมัติ!',
                ].join('\n'),
                { parse_mode: 'HTML' },
              )
              .catch(() => undefined);
          }
          continue;
        }

        if (data === 'sys:standby') {
          if (!tryClaim()) return;
          await commitOffset();
          await api
            .answerCallbackQuery(cb.id, { text: 'กำลังสลับเป็น Always-Online Standby...' })
            .catch(() => undefined);
          console.log(
            JSON.stringify({
              type: 'switch_standby',
              botId,
              botUsername,
              chatId,
              userId,
              username,
            }),
          );
          return;
        }

        const actionPrompt = resolveActionPrompt(data);
        if (actionPrompt) {
          if (!tryClaim()) return;
          await commitOffset();
          await api
            .answerCallbackQuery(cb.id, { text: 'รับคำสั่งแล้ว กำลังดำเนินการ...' })
            .catch(() => undefined);
          await api.sendChatAction(chatId, 'typing').catch(() => undefined);

          const ack = await api
            .sendMessage(
              chatId,
              `⏳ <b>รับคำสั่งจากเมนูแล้ว:</b> ${escapeHtml(actionPrompt)}\nกำลังให้ Antigravity ดำเนินการ...`,
              { parse_mode: 'HTML' },
            )
            .catch(() => null);

          console.log(
            JSON.stringify({
              type: 'message',
              source: 'menu_button',
              callbackData: data,
              botId,
              botUsername,
              chatId,
              userId,
              username,
              messageId: cb.message?.message_id ?? null,
              statusMessageId: ack?.message_id ?? null,
              text: actionPrompt,
              selectedModel: loadModelState(),
              attachmentPath: null,
              attachmentError: null,
            }),
          );
          return;
        }

        await commitOffset();
        await api.answerCallbackQuery(cb.id).catch(() => undefined);
        continue;
      }

      const msg = update.message;
      if (!msg) {
        await commitOffset();
        continue;
      }

      const userId = msg.from?.id;
      const chatId = msg.chat.id;
      const username = msg.from?.username ?? '';
      const rawText = (msg.text ?? msg.caption ?? '').trim();

      if (rawText === '/whoami') {
        await commitOffset();
        const authorized = isAuthorized(config, userId, chatId);
        await api
          .sendMessage(
            chatId,
            [
              '🪪 <b>Telegram Identity</b>',
              `• Bot: <code>@${escapeHtml(botUsername)}</code> (<code>${botId}</code>)`,
              `• User ID: <code>${userId ?? 'unknown'}</code>`,
              `• Chat ID: <code>${chatId}</code>`,
              `• Authorized: <b>${authorized ? 'Yes ✅' : 'No ❌'}</b>`,
            ].join('\n'),
            { parse_mode: 'HTML' },
          )
          .catch(() => undefined);
        continue;
      }

      if (!isAuthorized(config, userId, chatId)) {
        await commitOffset();
        if (msg.chat.type === 'private') {
          await api
            .sendMessage(
              chatId,
              '⛔ คุณยังไม่มีสิทธิ์ใช้งานบอตนี้ (ส่ง /whoami เพื่อดู User ID)',
            )
            .catch(() => undefined);
        }
        continue;
      }

      // Instant sub-menu shortcuts from the Telegram Menu (/) button
      const menuShortcutMap: Record<string, string> = {
        '/menu': 'main',
        '/start': 'main',
        '/ltx': 'ltx25_video',
        '/ltx25': 'ltx25_video',
        '/krea': 'krea2_image',
        '/krea2': 'krea2_image',
        '/qwen': 'krea2_image',
        '/img': 'krea2_image',
        '/h3': 'minimax_h3',
        '/minimax': 'minimax_h3',
        '/minimax_h3': 'minimax_h3',
        '/portfolio': 'portfolio',
        '/port': 'portfolio',
        '/upscale': 'upscale',
        '/model': 'model',
        '/quota': 'quota',
        '/affiliate': 'affiliate',
        '/news': 'news',
        '/shortfilm': 'shortfilm',
        '/cartoon': 'cartoon',
        '/lungdaeng': 'cartoon',
        '/hyperframes': 'hyperframes',
        '/history': 'history_studio',
        '/projects': 'projects',
      };

      const shortcutSection = menuShortcutMap[rawText];
      if (shortcutSection) {
        await commitOffset();
        const screen = buildSubMenu(shortcutSection) ?? buildMainMenu();
        await api
          .sendMessage(chatId, screen.text, {
            parse_mode: 'HTML',
            reply_markup: screen.reply_markup,
          })
          .catch(() => undefined);
        continue;
      }

      if (rawText.startsWith('/cartoon ') || rawText.startsWith('/lungdaeng ')) {
        if (!tryClaim()) return;
        await commitOffset();
        const userTopic = rawText.replace(/^\/(cartoon|lungdaeng)\s+/, '').trim();
        const prompt = `ใช้สกิล thai-cartoon-short (คลิปสารคดีการ์ตูน 9:16 ซีรีส์ "เรื่องลับไทย" ตัวละครลุงแดง • SVG → Chrome PNG → OpenCV → ffmpeg 1080×1920 30fps • อ่าน SKILL.md ที่ /home/antigravity/.gemini/skills/thai-cartoon-short/SKILL.md) ทำงานตามคำขอนี้ของผู้ใช้: ${userTopic}`;
        await api.sendChatAction(chatId, 'typing').catch(() => undefined);
        const ack = await api
          .sendMessage(
            chatId,
            `⏳ กำลังส่งคำสั่ง <b>การ์ตูนลุงแดง (เรื่องลับไทย • thai-cartoon-short)</b>:\n<code>${escapeHtml(userTopic)}</code>`,
            { parse_mode: 'HTML' },
          )
          .catch(() => null);
        console.log(
          JSON.stringify({
            type: 'message',
            source: 'slash_cartoon',
            botId,
            botUsername,
            chatId,
            userId,
            username,
            messageId: msg.message_id,
            statusMessageId: ack?.message_id ?? null,
            text: prompt,
            selectedModel: loadModelState(),
            attachmentPath: null,
            attachmentError: null,
          }),
        );
        return;
      }

      if (rawText.startsWith('/ltx ') || rawText.startsWith('/ltx25 ')) {
        if (!tryClaim()) return;
        await commitOffset();
        const userPrompt = rawText.replace(/^\/ltx(25)?\s+/, '').trim();
        const prompt = `ใช้คำสั่ง ltx25-video (รุ่น LTX-2.5 22B Distilled Audio+Video บน Colab GPU • บังคับออก Full HD 1080p เท่านั้น: 1080×1920 @ 24fps + เสียง AAC 48kHz ซิงก์ในตัว • ส่ง MP4 กลับเข้าแชท Telegram แล้วปิด Colab GPU อัตโนมัติ) สร้างคลิป+เสียง 1080p จากพรอมป์นี้: ${userPrompt}`;
        await api.sendChatAction(chatId, 'typing').catch(() => undefined);
        const ack = await api
          .sendMessage(
            chatId,
            `⏳ กำลังส่งคำสั่ง <b>LTX-2.5 (22B Audio+Video • 1080p เท่านั้น)</b>:\n<code>${escapeHtml(userPrompt)}</code>`,
            { parse_mode: 'HTML' },
          )
          .catch(() => null);
        console.log(
          JSON.stringify({
            type: 'message',
            botId,
            botUsername,
            chatId,
            userId,
            username,
            messageId: msg.message_id,
            statusMessageId: ack?.message_id ?? null,
            text: prompt,
            selectedModel: loadModelState(),
            attachmentPath: null,
            attachmentError: null,
          }),
        );
        return;
      }

      if (rawText.startsWith('/krea ') || rawText.startsWith('/krea2 ') || rawText.startsWith('/img ') || rawText.startsWith('/qwen ')) {
        if (!tryClaim()) return;
        await commitOffset();
        const userPrompt = rawText.replace(/^\/(krea2?|img|qwen)\s+/, '').trim();
        const prompt = `ใช้คำสั่ง krea2-image (รุ่น Krea 2 Turbo FP8 + gokaygokay/Krea-2-Realism-LoRA บน Colab GPU • สัดส่วน 9:16 • ส่งไฟล์ PNG กลับเข้าแชท Telegram + อัปโหลด Drive แล้วปิด Colab GPU อัตโนมัติ) เจนภาพสมจริงระดับภาพถ่ายฟิล์มจากพรอมป์นี้: ${userPrompt}`;
        await api.sendChatAction(chatId, 'typing').catch(() => undefined);
        const ack = await api
          .sendMessage(
            chatId,
            `⏳ กำลังส่งคำสั่ง <b>Krea 2 (FP8) + Realism LoRA (Colab GPU)</b>:\n<code>${escapeHtml(userPrompt)}</code>`,
            { parse_mode: 'HTML' },
          )
          .catch(() => null);
        console.log(
          JSON.stringify({
            type: 'message',
            botId,
            botUsername,
            chatId,
            userId,
            username,
            messageId: msg.message_id,
            statusMessageId: ack?.message_id ?? null,
            text: prompt,
            selectedModel: loadModelState(),
            attachmentPath: null,
            attachmentError: null,
          }),
        );
        return;
      }

      if (rawText.startsWith('/h3 ')) {
        if (!tryClaim()) return;
        await commitOffset();
        const userPrompt = rawText.slice('/h3 '.length).trim();
        const prompt = `ใช้คำสั่ง minimax-h3 (รุ่น MiniMax-H3-NF4 • โหมด t2va บน Colab CLI • สัดส่วน 9:16 • 5 วินาที 24fps + เสียง Stereo 32 kHz • อัปโหลด Google Drive และส่ง MP4 กลับเข้าแชท Telegram แล้วปิด Colab GPU อัตโนมัติ) สร้างคลิป+เสียงจากพรอมป์นี้: ${userPrompt}`;
        await api.sendChatAction(chatId, 'typing').catch(() => undefined);
        const ack = await api
          .sendMessage(
            chatId,
            `⏳ กำลังส่งคำสั่ง <b>MiniMax-H3-NF4 + เสียง 32 kHz (Colab GPU)</b>:\n<code>${escapeHtml(userPrompt)}</code>`,
            { parse_mode: 'HTML' },
          )
          .catch(() => null);
        console.log(
          JSON.stringify({
            type: 'message',
            botId,
            botUsername,
            chatId,
            userId,
            username,
            messageId: msg.message_id,
            statusMessageId: ack?.message_id ?? null,
            text: prompt,
            selectedModel: loadModelState(),
            attachmentPath: null,
            attachmentError: null,
          }),
        );
        return;
      }

      if (rawText === '/analyze') {
        await commitOffset();
        const screen = buildSubMenu('trading') ?? buildMainMenu();
        await api
          .sendMessage(chatId, screen.text, {
            parse_mode: 'HTML',
            reply_markup: screen.reply_markup,
          })
          .catch(() => undefined);
        continue;
      }

      if (rawText.startsWith('/analyze ')) {
        if (!tryClaim()) return;
        await commitOffset();
        const ticker = rawText.slice('/analyze '.length).trim().toUpperCase();
        const prompt = `ใช้ TradingAgents วิเคราะห์หุ้น ${ticker} (ข้อมูลล่าสุด ภาษาไทย พร้อมแนบไฟล์ complete_report.html)`;
        await api.sendChatAction(chatId, 'typing').catch(() => undefined);
        const ack = await api
          .sendMessage(
            chatId,
            `⏳ กำลังส่งคำสั่ง <b>TradingAgents</b> วิเคราะห์ <code>${escapeHtml(ticker)}</code>...`,
            { parse_mode: 'HTML' },
          )
          .catch(() => null);
        console.log(
          JSON.stringify({
            type: 'message',
            botId,
            botUsername,
            chatId,
            userId,
            username,
            messageId: msg.message_id,
            statusMessageId: ack?.message_id ?? null,
            text: prompt,
            attachmentPath: null,
            attachmentError: null,
          }),
        );
        return;
      }

      if (rawText === '/drive') {
        await commitOffset();
        const screen = buildSubMenu('gdrive') ?? buildMainMenu();
        await api
          .sendMessage(chatId, screen.text, {
            parse_mode: 'HTML',
            reply_markup: screen.reply_markup,
          })
          .catch(() => undefined);
        continue;
      }

      if (rawText === '/ping') {
        await commitOffset();
        await api
          .sendMessage(chatId, `🏓 Pong! Antigravity Direct Relay (@${botUsername}) พร้อมรับคำสั่งครับ`)
          .catch(() => undefined);
        continue;
      }

      if (rawText === '/status' || rawText === '/mode') {
        await commitOffset();
        await api
          .sendMessage(
            chatId,
            `🟢 <b>Antigravity Direct Relay Only (@${escapeHtml(botUsername)})</b>\n• บอตที่เชื่อมต่ออยู่: <b>${config.telegramBotTokens.length} ตัว</b>\n• สมอง AI: Antigravity ในแชทนี้โดยตรง\n• พิมพ์ <code>/menu</code> เพื่อเปิดเมนูหลัก หรือส่งคำสั่งมาได้เลย`,
            { parse_mode: 'HTML' },
          )
          .catch(() => undefined);
        continue;
      }

      if (rawText === '/new') {
        await commitOffset();
        await api
          .sendMessage(
            chatId,
            '✨ พร้อมรับหัวข้อใหม่แล้วครับ! พิมพ์ <code>/menu</code> เพื่อเลือกโปรเจกต์ หรือส่งคำสั่งใหม่มาได้เลย',
            { parse_mode: 'HTML' },
          )
          .catch(() => undefined);
        continue;
      }

      if (rawText === '/help') {
        await commitOffset();
        const menu = buildMainMenu();
        await api
          .sendMessage(chatId, menu.text, {
            parse_mode: 'HTML',
            reply_markup: menu.reply_markup,
          })
          .catch(() => undefined);
        continue;
      }

      if (rawText === '/stop_relay' || rawText === '/stop-relay') {
        if (!tryClaim()) return;
        await commitOffset();
        console.log(
          JSON.stringify({
            type: 'switch_standby',
            botId,
            botUsername,
            chatId,
            userId,
            username,
          }),
        );
        return;
      }

      const hasAttachment = Boolean(
        (msg.photo && msg.photo.length > 0) ||
          msg.video ||
          msg.animation ||
          msg.video_note ||
          msg.document,
      );
      if (!rawText && !hasAttachment) {
        await commitOffset();
        continue;
      }

      // === ZERO-ANTIGRAVITY-QUOTA DIRECT HANDLERS (0 tokens!) ===
      if (!hasAttachment && isGpuStatusQuery(rawText)) {
        await commitOffset();
        await handleGpuStatusDirect(api, chatId);
        continue;
      }

      const driveFolderRef = !hasAttachment ? detectDriveFolderUpscale(rawText) : null;
      if (driveFolderRef) {
        await commitOffset();
        spawnDetachedUpscaleJob({
          kind: 'drive_folder',
          botId,
          chatId,
          driveFolderRef,
          rawText,
        });
        continue;
      }

      if ((msg.video || msg.animation || msg.video_note) && shouldAutoUpscaleVideo(rawText)) {
        await commitOffset();
        const mediaMaxBytesDirect = Math.max(maxBytes, 20 * 1024 * 1024);
        let directPath: string | null = null;
        let directErr: string | null = null;
        let directMeta: { width?: number; height?: number; duration?: number } | null = null;
        if (msg.video) {
          directMeta = { width: msg.video.width, height: msg.video.height, duration: msg.video.duration };
          if (msg.video.file_size && msg.video.file_size > 20 * 1024 * 1024) {
            directErr = `วิดีโอขนาด ${(msg.video.file_size / (1024 * 1024)).toFixed(1)} MB เกิน 20 MB — กรุณาอัปโหลดลง Google Drive แล้วส่งลิงก์โฟลเดอร์พร้อมพิมพ์ /upscale_folder แทนครับ`;
          } else {
            try {
              directPath = await downloadTelegramFile(
                api,
                botToken,
                msg.video.file_id,
                msg.video.file_name ?? `video_${Date.now()}.mp4`,
                mediaMaxBytesDirect,
              );
            } catch (err) {
              directErr = err instanceof Error ? err.message : String(err);
            }
          }
        } else if (msg.animation) {
          directMeta = { width: msg.animation.width, height: msg.animation.height, duration: msg.animation.duration };
          try {
            directPath = await downloadTelegramFile(
              api,
              botToken,
              msg.animation.file_id,
              msg.animation.file_name ?? `animation_${Date.now()}.mp4`,
              mediaMaxBytesDirect,
            );
          } catch (err) {
            directErr = err instanceof Error ? err.message : String(err);
          }
        } else if (msg.video_note) {
          directMeta = { width: msg.video_note.length, height: msg.video_note.length, duration: msg.video_note.duration };
          try {
            directPath = await downloadTelegramFile(
              api,
              botToken,
              msg.video_note.file_id,
              `video_note_${Date.now()}.mp4`,
              mediaMaxBytesDirect,
            );
          } catch (err) {
            directErr = err instanceof Error ? err.message : String(err);
          }
        }

        if (directPath) {
          enqueueVideoBurst(chatId, {
            localPath: directPath,
            caption: rawText,
            videoMeta: directMeta,
          });
        } else {
          await api
            .sendMessage(chatId, `⚠️ โหลดวิดีโอไม่สำเร็จ: ${escapeHtml(directErr ?? 'unknown error')}`, {
              parse_mode: 'HTML',
            })
            .catch(() => undefined);
        }
        continue;
      }

      if (!tryClaim()) return;
      await commitOffset();

      let attachmentPath: string | null = null;
      let attachmentError: string | null = null;
      let attachmentType: string | null = null;
      let videoMeta: {
        width?: number;
        height?: number;
        duration?: number;
        fileSize?: number;
        mimeType?: string;
      } | null = null;

      const mediaMaxBytes = Math.max(maxBytes, 20 * 1024 * 1024);

      if (msg.photo && msg.photo.length > 0) {
        attachmentType = 'photo';
        const largest = msg.photo[msg.photo.length - 1];
        if (largest) {
          try {
            attachmentPath = await downloadTelegramFile(
              api,
              botToken,
              largest.file_id,
              `photo_${Date.now()}.jpg`,
              maxBytes,
            );
          } catch (err) {
            attachmentError = err instanceof Error ? err.message : String(err);
          }
        }
      } else if (msg.video) {
        attachmentType = 'video';
        videoMeta = {
          width: msg.video.width,
          height: msg.video.height,
          duration: msg.video.duration,
          fileSize: msg.video.file_size,
          mimeType: msg.video.mime_type,
        };
        if (msg.video.file_size && msg.video.file_size > 20 * 1024 * 1024) {
          attachmentError = `วิดีโอขนาด ${(msg.video.file_size / (1024 * 1024)).toFixed(1)} MB เกินขีดจำกัดโหลด 20 MB ของ Telegram Bot API — กรุณาส่งเป็นลิงก์ Google Drive แทนครับ`;
        } else {
          try {
            attachmentPath = await downloadTelegramFile(
              api,
              botToken,
              msg.video.file_id,
              msg.video.file_name ?? `video_${Date.now()}.mp4`,
              mediaMaxBytes,
            );
          } catch (err) {
            attachmentError = err instanceof Error ? err.message : String(err);
          }
        }
      } else if (msg.animation) {
        attachmentType = 'animation';
        videoMeta = {
          width: msg.animation.width,
          height: msg.animation.height,
          duration: msg.animation.duration,
          fileSize: msg.animation.file_size,
          mimeType: msg.animation.mime_type,
        };
        try {
          attachmentPath = await downloadTelegramFile(
            api,
            botToken,
            msg.animation.file_id,
            msg.animation.file_name ?? `animation_${Date.now()}.mp4`,
            mediaMaxBytes,
          );
        } catch (err) {
          attachmentError = err instanceof Error ? err.message : String(err);
        }
      } else if (msg.video_note) {
        attachmentType = 'video_note';
        videoMeta = {
          width: msg.video_note.length,
          height: msg.video_note.length,
          duration: msg.video_note.duration,
          fileSize: msg.video_note.file_size,
        };
        try {
          attachmentPath = await downloadTelegramFile(
            api,
            botToken,
            msg.video_note.file_id,
            `video_note_${Date.now()}.mp4`,
            mediaMaxBytes,
          );
        } catch (err) {
          attachmentError = err instanceof Error ? err.message : String(err);
        }
      } else if (msg.document) {
        attachmentType = 'document';
        try {
          attachmentPath = await downloadTelegramFile(
            api,
            botToken,
            msg.document.file_id,
            msg.document.file_name ?? `file_${Date.now()}.bin`,
            mediaMaxBytes,
          );
        } catch (err) {
          attachmentError = err instanceof Error ? err.message : String(err);
        }
      }

      await api.sendChatAction(chatId, 'typing').catch(() => undefined);
      const ackText = attachmentPath
        ? videoMeta?.width && videoMeta?.height
          ? `⏳ รับวิดีโอ <code>${escapeHtml(path.basename(attachmentPath))}</code> (${videoMeta.width}×${videoMeta.height}) แล้ว กำลังดำเนินการ...`
          : `⏳ รับคำสั่งพร้อมไฟล์ <code>${escapeHtml(path.basename(attachmentPath))}</code> แล้ว กำลังให้ Antigravity ดำเนินการ...`
        : attachmentError
          ? `⚠️ รับข้อความแล้ว แต่โหลดไฟล์แนบไม่สำเร็จ: ${escapeHtml(attachmentError)}`
          : '⏳ รับคำสั่งแล้ว กำลังให้ Antigravity ดำเนินการ...';
      const ack = await api
        .sendMessage(chatId, ackText, { parse_mode: 'HTML' })
        .catch(() => null);

      console.log(
        JSON.stringify({
          type: 'message',
          botId,
          botUsername,
          chatId,
          userId,
          username,
          messageId: msg.message_id,
          statusMessageId: ack?.message_id ?? null,
          text: rawText,
          selectedModel: loadModelState(),
          attachmentPath,
          attachmentType,
          videoMeta,
          attachmentError,
        }),
      );
      return;
    }
  }
}

function parseBotFilter(argv: string[]): Set<string> | null {
  const bots = new Set<string>();
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--bot' && argv[i + 1]) {
      for (const part of argv[i + 1].split(/[\s,]+/)) {
        const trimmed = part.trim();
        if (trimmed) bots.add(trimmed);
      }
      i += 1;
    }
  }
  return bots.size > 0 ? bots : null;
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const config = loadConfig();
  const botFilter = parseBotFilter(argv);
  const forceSyncMenu = argv.includes('--sync-menu');
  const selectedTokens = botFilter
    ? config.telegramBotTokens.filter((token) => botFilter.has(getBotIdFromToken(token)))
    : config.telegramBotTokens;

  if (selectedTokens.length === 0) {
    throw new Error(`No configured Telegram bot matched --bot filter: ${[...(botFilter ?? [])].join(',')}`);
  }

  const controller = new AbortController();
  let claimed = false;

  const tryClaim = (): boolean => {
    if (claimed) return false;
    claimed = true;
    controller.abort();
    return true;
  };

  const primaryBotId = getBotIdFromToken(config.telegramBotToken);
  await Promise.all(
    selectedTokens.map((token) =>
      pollBot(
        config,
        token,
        getBotIdFromToken(token) === primaryBotId,
        controller,
        tryClaim,
        forceSyncMenu,
      ),
    ),
  );
}

main().catch((err) => {
  console.error('[relay:wait] Fatal error:', err);
  process.exit(1);
});
