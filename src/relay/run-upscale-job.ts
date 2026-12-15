import fs from 'node:fs';
import { Api } from 'grammy';
import { getBotIdFromToken, loadConfig } from '../config.js';
import {
  handleBatchFolderAutoUpscale,
  handleLocalBatchAutoUpscale,
  handleSingleVideoAutoUpscale,
} from './autoUpscale.js';

interface DetachedJobSpec {
  kind: 'single' | 'drive_folder' | 'local_folder';
  botId: string;
  chatId: number;
  localVideoPath?: string;
  localFolderPath?: string;
  driveFolderRef?: string;
  caption?: string;
  rawText?: string;
  videoMeta?: { width?: number; height?: number; duration?: number } | null;
}

async function main(): Promise<void> {
  const specPath = process.argv[2];
  if (!specPath || !fs.existsSync(specPath)) {
    process.exit(1);
  }
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf-8')) as DetachedJobSpec;
  try {
    fs.unlinkSync(specPath);
  } catch {
    // ignore
  }

  const config = loadConfig();
  const token = config.telegramBotTokens.find((t) => getBotIdFromToken(t) === spec.botId);
  if (!token) {
    process.exit(1);
  }
  const api = new Api(token);

  if (spec.kind === 'single' && spec.localVideoPath) {
    await handleSingleVideoAutoUpscale({
      api,
      botId: spec.botId,
      chatId: spec.chatId,
      localVideoPath: spec.localVideoPath,
      caption: spec.caption ?? '',
      videoMeta: spec.videoMeta ?? null,
    });
  } else if (spec.kind === 'drive_folder' && spec.driveFolderRef) {
    await handleBatchFolderAutoUpscale({
      api,
      botId: spec.botId,
      chatId: spec.chatId,
      driveFolderRef: spec.driveFolderRef,
      rawText: spec.rawText ?? '',
    });
  } else if (spec.kind === 'local_folder' && spec.localFolderPath) {
    await handleLocalBatchAutoUpscale({
      api,
      botId: spec.botId,
      chatId: spec.chatId,
      localFolderPath: spec.localFolderPath,
      rawText: spec.rawText ?? '',
    });
  }
}

void main().catch(() => {
  process.exit(1);
});
