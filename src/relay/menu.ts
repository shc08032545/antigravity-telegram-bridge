import { type Api, InlineKeyboard } from 'grammy';
import {
  loadModelState,
  type ModelSelectionState,
} from './modelState.js';

export interface MenuScreen {
  text: string;
  reply_markup: InlineKeyboard;
}

/**
 * Shared Telegram bottom-left Menu (/) commands used consistently
 * across both Direct Relay and Always-Online Standby Daemon modes.
 */
export const BOT_COMMANDS = [
  { command: 'menu', description: '🏠 เมนูหลัก' },
  { command: 'ltx', description: '🎬 LTX-2.5 (22B) เจนคลิป+เสียง 1080p เท่านั้น' },
  { command: 'krea', description: '🎨 Krea 2 (FP8) + Realism LoRA เจนรูปสมจริง' },
  { command: 'h3', description: '🎥 MiniMax-H3-NF4 เจนคลิป+เสียง 32kHz' },
  { command: 'upscale', description: '⚡ อัปสเกล 1080p (Colab GPU)' },
  { command: 'gpu', description: '🖥️ เช็ก Colab GPU (0% โควตา)' },
  { command: 'portfolio', description: '💼 พอร์ตหลัก & วิเคราะห์หุ้น' },
  { command: 'upscale_inbox', description: '📦 อัปสเกลทั้งโฟลเดอร์ Inbox' },
  { command: 'hyperframes', description: '🎞 สารคดี v12.0' },
  { command: 'history', description: '🏛️ History AI 20 ฉาก' },
  { command: 'shortfilm', description: '🎬 หนังสั้น AI' },
  { command: 'cartoon', description: '🖍️ การ์ตูนลุงแดง (เรื่องลับไทย)' },
  { command: 'affiliate', description: '🛍 คลิป Affiliate' },
  { command: 'quota', description: '🔋 เช็กโควตา API' },
  { command: 'status', description: '⚙️ สถานะ & ตั้งค่า' },
];

export function getMenuCommandsSignature(): string {
  return JSON.stringify(BOT_COMMANDS);
}

/**
 * Clears stale command scopes (e.g. old all_private_chats overrides)
 * and registers BOT_COMMANDS cleanly on both default and all_private_chats.
 */
export async function syncTelegramMenuCommands(
  api: Api,
  chatIds: number[] = [],
): Promise<void> {
  const uniqueChatIds = Array.from(new Set(chatIds));
  await Promise.all([
    api.deleteMyCommands({ scope: { type: 'all_private_chats' } }).catch(() => undefined),
    api.deleteMyCommands({ scope: { type: 'all_group_chats' } }).catch(() => undefined),
    ...uniqueChatIds.map((chatId) =>
      api
        .deleteMyCommands({ scope: { type: 'chat', chat_id: chatId } })
        .catch(() => undefined),
    ),
  ]);
  await Promise.all([
    api.setMyCommands(BOT_COMMANDS).catch(() => undefined),
    api
      .setMyCommands(BOT_COMMANDS, { scope: { type: 'all_private_chats' } })
      .catch(() => undefined),
    api
      .setChatMenuButton({ menu_button: { type: 'commands' } })
      .catch(() => undefined),
  ]);
}

export function buildMainMenu(): MenuScreen {
  const kb = new InlineKeyboard()
    .text('🎨 Krea 2 Realism', 'menu:krea2_image')
    .text('🎬 LTX-2.5 1080p', 'menu:ltx25_video')
    .row()
    .text('🎥 MiniMax-H3 NF4', 'menu:minimax_h3')
    .text('⚡ อัปสเกล 1080p', 'menu:upscale')
    .row()
    .text('🖥️ เช็ก Colab GPU', 'upscale:gpu')
    .text('💼 พอร์ตหลัก (US)', 'menu:portfolio')
    .row()
    .text('📊 หุ้น & ข่าว', 'menu:market')
    .text('🏛️ History AI 20 ฉาก', 'menu:history_studio')
    .row()
    .text('🎞 สารคดี v12.0', 'menu:hyperframes')
    .text('🎬 หนังสั้น AI', 'menu:shortfilm')
    .row()
    .text('🖍️ การ์ตูนลุงแดง', 'menu:cartoon')
    .text('🛍 Affiliate 30 วิ', 'menu:affiliate')
    .row()
    .text('🔋 เช็กโควตา', 'menu:quota')
    .text('☁️ Drive & ไฟล์', 'menu:tools')
    .row()
    .text('⚙️ ตั้งค่า & สถานะ', 'menu:system');

  return {
    text: [
      '🏠 <b>เมนูหลัก</b>',
      'เลือกหมวดที่ต้องการ หรือพิมพ์/ส่งไฟล์มาได้เลยครับ:',
    ].join('\n'),
    reply_markup: kb,
  };
}

export function buildSubMenu(section: string): MenuScreen | null {
  if (section === 'main') {
    return buildMainMenu();
  }

  if (section === 'krea2_image' || section === 'qwen_image') {
    const kb = new InlineKeyboard()
      .text('⚡ Krea 2 Turbo + Realism (10-Step)', 'act:krea2:turbo')
      .row()
      .text('💎 Krea 2 RAW + Realism (30-Step)', 'act:krea2:raw')
      .row()
      .text('📐 เจนแบบ 16:9 แนวนอน', 'act:krea2:landscape')
      .text('📱 เจนแบบ 9:16 แนวตั้ง', 'act:krea2:portrait')
      .row()
      .text('🖥️ เช็ก Colab GPU', 'upscale:gpu')
      .text('🛑 ปิด Colab GPU ทั้งหมด', 'act:krea2:stop_all')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🎨 <b>Krea 2 (FP8) + Realism LoRA (Google Colab • Unfiltered)</b>',
        '• เจนภาพสมจริงระดับภาพถ่ายฟิล์ม 35mm ไร้เงามัน AI (<code>Comfy-Org/Krea-2 FP8</code> + <code>gokaygokay/Krea-2-Realism-LoRA</code>)',
        '• รันลื่นทั้ง <b>Colab L4 (22 GB)</b> และ <b>T4 High-RAM (15 GB)</b> โหลดฟรีไม่ใช้ Token ปิด GPU อัตโนมัติทุกครั้ง',
        '',
        'แตะเลือกโหมดด้านล่าง หรือพิมพ์ด่วน <code>/krea พรอมป์ที่ต้องการ...</code> (หรือ <code>/img ...</code>) ได้เลยครับ:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'ltx25_video') {
    const kb = new InlineKeyboard()
      .text('🖼️ I2V 1080p (รูป → คลิป+เสียง)', 'act:ltx25:i2v')
      .row()
      .text('🎬 T2V 1080p (ข้อความ → คลิป+เสียง)', 'act:ltx25:t2v')
      .row()
      .text('🎞️ Batch หลายฉาก 1080p (1 เซสชัน)', 'act:ltx25:batch')
      .row()
      .text('📱 9:16 (1080×1920)', 'act:ltx25:portrait')
      .text('📐 16:9 (1920×1080)', 'act:ltx25:landscape')
      .row()
      .text('🧪 ทดสอบระบบ LTX-2.5', 'act:ltx25:setup_test')
      .text('🖥️ เช็ก Colab GPU', 'upscale:gpu')
      .row()
      .text('🛑 ปิด Colab GPU ทั้งหมด', 'act:ltx25:stop_all')
      .text('📖 คู่มือ & คำสั่ง', 'act:ltx25:guide')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🎬 <b>LTX-2.5 (22B Audio+Video • บังคับ Full HD 1080p เท่านั้น)</b>',
        '• โมเดลหลัก: <code>LTX-2.5-22B-Distilled UD-Q4_K_XL</code> + Gemma-4-12B + 2× Latent Spatial Upscaler + เสียง AAC 48kHz ซิงก์ในตัว',
        '• <b>กฎเหล็ก 1080p เท่านั้น:</b> ตรวจ <code>ffprobe</code> + Luma/NaN Guard ทุกคลิป (<code>1080×1920</code> แนวตั้ง / <code>1920×1080</code> แนวนอน)',
        '• บน <b>L4/A100</b> เรนเดอร์ Native 1080p ตรงๆ • บน <b>T4-highmem</b> fallback เรนเดอร์ 704×1280 + Real-ESRGAN GPU → 1080p ในเซสชันเดียว + ปิด GPU อัตโนมัติ',
        '',
        'แตะเลือกโหมดด้านล่าง หรือพิมพ์ด่วน <code>/ltx พรอมป์ที่ต้องการ...</code> ได้เลยครับ:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'minimax_h3') {
    const kb = new InlineKeyboard()
      .text('🎬 T2VA (ข้อความ → คลิป+เสียง 32kHz)', 'act:h3:t2va')
      .row()
      .text('🖼️ FL2VA (รูปเฟรมแรก/ท้าย → คลิป+เสียง)', 'act:h3:fl2va')
      .row()
      .text('🎭 Ref2VA (คุมหน้า/ฉาก สูงสุด 9 รูป)', 'act:h3:ref2va')
      .row()
      .text('🧪 ทดสอบ H3-NF4 บน Colab', 'act:h3:setup_test')
      .text('🖥️ เช็ก Colab GPU', 'upscale:gpu')
      .row()
      .text('🛑 ปิด Colab GPU ทั้งหมด', 'act:h3:stop_all')
      .text('📖 คู่มือ & คำสั่ง', 'act:h3:guide')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🎥 <b>MiniMax-H3-NF4 / Hailuo 3.0 (Google Colab CLI)</b>',
        '• สร้างวิดีโอ <b>24 FPS + เสียง Stereo 32 kHz ซิงก์ในตัว</b> (5–15 วิ • 9:16 / 16:9 / 1:1)',
        '• ใช้ <code>DiffSynth-Studio/MiniMax-H3-NF4</code> (4-bit NF4 • โหลดเบา ~28 GB • กิน VRAM 8–18 GB รัน <b>L4 / T4 High-RAM</b> ได้!)',
        '• รองรับครบ 3 โหมด: <code>t2va</code> • <code>fl2va</code> • <code>ref2va</code> (ล็อกตัวละครจากภาพ Krea 2 ได้สูงสุด 9 รูป) + ปิด GPU อัตโนมัติ',
        '',
        'แตะเลือกโหมดด้านล่าง หรือพิมพ์ด่วน <code>/h3 พรอมป์ที่ต้องการ...</code> ได้เลยครับ:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'upscale') {
    const kb = new InlineKeyboard()
      .text('🖥️ เช็ก Colab GPU (0% โควตา)', 'upscale:gpu')
      .row()
      .text('📦 อัปสเกล Inbox (T4 ประหยัด)', 'upscale:inbox_t4')
      .text('🚀 อัปสเกล Inbox (L4 เร็ว 3x)', 'upscale:inbox_l4')
      .row()
      .text('✨ Inbox HQ (L4 + x4plus)', 'upscale:inbox_hq')
      .text('📂 ลิงก์ Drive & วิธีใช้', 'upscale:links')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '⚡ <b>ระบบอัปสเกล 360p → 1080p (Colab GPU • 0% โควตา Antigravity)</b>',
        '• <b>คลิปเดี่ยว:</b> ส่งไฟล์วิดีโอเข้าแชทนี้ตรงๆ (ใส่แคปชัน <code>L4</code> / <code>hq</code> / <code>anime</code> ได้)',
        '• <b>ทั้งโฟลเดอร์ (เช่น 15 คลิป):</b> พิมพ์ <code>/upscale_folder ลิงก์โฟลเดอร์Drive</code> (เติม <code>L4</code> ได้)',
        '• <b>โยนลง Inbox:</b> ใส่ไฟล์ใน <code>MyDrive/video-upscaler-colab/inbox/</code> แล้วกดปุ่มด้านล่าง ระบบเปิด 1 GPU Session อัปสเกลรวดเดียว + Push ขึ้น Drive + ปิด GPU คืนอัตโนมัติ!',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'history_studio') {
    const kb = new InlineKeyboard()
      .text('💡 5 ไอเดียประวัติศาสตร์', 'act:history_studio:ideas')
      .text('📜 สร้างตอนใหม่ (Pre-Flight)', 'act:history_studio:new')
      .row()
      .text('🖥️ สร้าง Dashboard 9 แท็บ', 'act:history_studio:dashboard')
      .text('⏱ ซิงก์ซับ Whisper', 'act:history_studio:sync_subs')
      .row()
      .text('📂 ดูตอนในเครื่อง', 'act:history_studio:list')
      .text('🔄 Git Pull ล่าสุด', 'act:history_studio:pull')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🏛️ <b>History AI Production Studio (20 ฉาก)</b>',
        'ชุดโปรดักชัน 11 ไฟล์ • Pre-Flight Fact-Check • Storyboard 2×2 • S2V • Dashboard 9 แท็บ',
        '',
        'เลือกขั้นตอน หรือพิมพ์หัวข้อประวัติศาสตร์ที่อยากสร้างได้เลยครับ:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'hyperframes') {
    const kb = new InlineKeyboard()
      .text('🏛️ ไอเดียประวัติศาสตร์', 'act:hyperframes:history_ideas')
      .text('🇹🇭 เรื่องลับไทย', 'act:hyperframes:untold_facts')
      .row()
      .text('🔎 ข่าวร้อนวันนี้', 'act:hyperframes:find_news')
      .text('🎬 สร้างตอนใหม่ v12.1', 'act:hyperframes:new_vertical')
      .row()
      .text('🖼️ ปก / สไลด์ / 16:9', 'menu:hf_extras')
      .text('📂 ไฟล์ & กฎ v12.1', 'menu:hf_files')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🎞 <b>HyperFrames Studio v12.1 (Unified Standard)</b>',
        '<code>/plan</code> → <code>/teamwork</code> → <code>/create</code> → <code>/compact</code>',
        'มาตรฐานเดียวทุกตอน (<code>episode_standard.py</code> + 10 กฎเหล็ก Auto-Block) • ซับไร้กล่องขอบดำวิ่งทีละคำ • ไร้ Top HUD • แผนที่ GeoJSON 77 จังหวัด v12.3 Clarity-First (แผนที่ย่อย + หมุดเลข 1→2→3 ไร้กรอบขยายดาวเทียม) • SVG ผ่าตัดขยับจริง • วิดีโอ B-Roll จริง + ส่ง MP4 ขึ้นแชท',
        '',
        'แตะเลือกด้านล่าง หรือพิมพ์หัวข้อส่งมาได้เลยครับ:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'hf_extras') {
    const kb = new InlineKeyboard()
      .text('📜 ตอนประวัติศาสตร์ 9:16', 'act:hyperframes:history_new')
      .text('🖥 YouTube 16:9', 'act:hyperframes:new_landscape')
      .row()
      .text('🖼️ ทำปก A/B', 'act:hyperframes:embed_cover')
      .text('📑 สไลด์ Carousel', 'act:hyperframes:carousel')
      .row()
      .text('⚡ อัปเกรดคลิปเก่า → v12.1', 'act:hyperframes:upgrade_existing')
      .row()
      .text('⬅️ กลับ HyperFrames', 'menu:hyperframes');

    return {
      text: [
        '🖼️ <b>เครื่องมือเสริม HyperFrames v12.1</b>',
        'เลือกโหมดสร้างเพิ่ม ทำปก แตกสไลด์ หรืออัปเกรดตอนเก่า:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'hf_files') {
    const kb = new InlineKeyboard()
      .text('📊 สถิติ EP Tracker', 'act:hyperframes:tracker')
      .text('📜 กฎทำคลิป v12.1 (10 ข้อ)', 'act:hyperframes:rules')
      .row()
      .text('📂 คลิปในเครื่อง', 'act:hyperframes:list')
      .text('☁️ ไฟล์ใน Drive', 'act:hyperframes:drive')
      .row()
      .text('🧪 ระบบ v12.1 & PHash', 'act:hyperframes:v11_health')
      .text('⬅️ กลับ HyperFrames', 'menu:hyperframes');

    return {
      text: [
        '📂 <b>ไฟล์ สถิติ &amp; กฎ HyperFrames v12.1</b>',
        'ดูรายการตอน กฎ 4 ขั้นตอน (<code>/plan /teamwork /create /compact</code>) + 10 กฎเหล็ก Auto-Block หรือเช็กระบบ v12.1 + PHash:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'shortfilm') {
    const kb = new InlineKeyboard()
      .text('💡 ไอเดียข่าวจริงใหม่', 'act:shortfilm:new_idea')
      .text('📋 เช็กลิสต์ตอน', 'act:shortfilm:checklist')
      .row()
      .text('☁️ ไฟล์ใน Drive', 'act:shortfilm:drive')
      .text('📁 ไฟล์ในเครื่อง', 'act:shortfilm:status')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🎬 <b>หนังสั้น AI (15 ฉาก • 9:16)</b>',
        'โครงสร้างข่าวจริง: สาเหตุ → หักมุม → แนวทางแก้ไข',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'cartoon') {
    const kb = new InlineKeyboard()
      .text('💡 5 ไอเดียเรื่องลับไทย', 'act:cartoon:ideas')
      .text('📝 เขียนบท + กล่องอัดเสียง', 'act:cartoon:new_script')
      .row()
      .text('🎬 เรนเดอร์จากไฟล์เสียง', 'act:cartoon:render')
      .text('🖼️ ตรวจ Sheet & ท่าลุงแดง', 'act:cartoon:qa_poses')
      .row()
      .text('📂 ตัวอย่าง & สถานะสกิล', 'act:cartoon:status')
      .text('📖 กติกา & วิธีทำตอนใหม่', 'act:cartoon:rules')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🖍️ <b>สารคดีการ์ตูน "เรื่องลับไทย" (ลุงแดง • 9:16 30fps)</b>',
        '• สกิล: <code>thai-cartoon-short</code> (SVG → Chrome PNG → OpenCV → ffmpeg)',
        '• ได้ <code>final.mp4</code> + <code>cover.jpg</code> + <code>qa/sheet.jpg</code> โทนสว่าง ป้าย "ภาพจำลอง" ไม่มีซับคาราโอเกะ',
        '',
        'แตะเลือกขั้นตอนด้านล่าง หรือพิมพ์ด่วน <code>/cartoon หัวข้อตอนใหม่...</code> ได้เลยครับ:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'affiliate') {
    const kb = new InlineKeyboard()
      .text('🎬 คลิป MP4 จริง (CHAR-HOST-01)', 'act:affiliate:hf_new')
      .row()
      .text('👤 ดูตัวละครประจำช่อง', 'act:affiliate:hf_character')
      .text('📜 กฎ Affiliate v1.0', 'act:affiliate:hf_rules')
      .row()
      .text('📋 ชุด Prompt+Storyboard (Flow)', 'act:affiliate:start')
      .row()
      .text('☁️ ไฟล์ใน Drive', 'act:affiliate:drive')
      .text('📁 ไฟล์ในเครื่อง', 'act:affiliate:status')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🛍 <b>HyperFrames Affiliate Studio v1.0 (แยกขาดจากระบบหลัก)</b>',
        'ตัวละครประจำช่อง <b>CHAR-HOST-01 (นนท์)</b> × รูปสินค้าจริง → เจนภาพไลฟ์สไตล์สมจริง + ไดคัตสินค้า + SVG ชี้จุดเด่น → เรนเดอร์ MP4 30 วิพร้อมลงขายทันที',
        '',
        'ส่งรูปสินค้า + ชื่อ/จุดเด่น หรือแตะเลือกด้านล่างได้เลยครับ:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'portfolio') {
    const kb = new InlineKeyboard()
      .text('🔎 วิเคราะห์พอร์ตหลักวันนี้', 'act:portfolio:analyze')
      .row()
      .text('🎯 คาดการณ์ความน่าจะเป็น', 'act:portfolio:forecast')
      .text('⚖️ แผน Rebalance', 'act:portfolio:rebalance')
      .row()
      .text('ANET', 'act:portfolio:stock:ANET')
      .text('GOOGL', 'act:portfolio:stock:GOOGL')
      .text('NVDA', 'act:portfolio:stock:NVDA')
      .row()
      .text('MU', 'act:portfolio:stock:MU')
      .text('VRT', 'act:portfolio:stock:VRT')
      .text('GEV', 'act:portfolio:stock:GEV')
      .row()
      .text('📸 อัปเดตพอร์ตหลัก', 'act:portfolio:update')
      .text('🇺🇸 ข่าวหุ้นอเมริกา', 'act:news:us')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '💼 <b>พอร์ตหลัก (Dime! US • 6 สินทรัพย์)</b>',
        '• ถือครอง: <code>ANET</code> (41.8%) • <code>GOOGL</code> (25.8%) • <code>NVDA</code> (20.6%) • <code>MU</code> (4.9%) • <code>VRT</code> (3.8%) • <code>GEV</code> (3.2%)',
        '• ข้อมูลพอร์ตบันทึกไว้ที่ <code>/home/antigravity/portfolio/main_portfolio.json</code>',
        '',
        'แตะเลือกวิเคราะห์ทั้งพอร์ต รายตัว คาดการณ์ความน่าจะเป็น หรือส่งภาพแคป Dime! ใหม่เพื่ออัปเดตได้เลยครับ:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'market') {
    const kb = new InlineKeyboard()
      .text('💼 พอร์ตหลัก (6 หุ้น)', 'menu:portfolio')
      .text('🎯 คาดการณ์ความน่าจะเป็น', 'act:portfolio:forecast')
      .row()
      .text('🇺🇸 หุ้นอเมริกา', 'act:news:us')
      .text('🇹🇭 ข่าวไทย', 'act:news:th')
      .text('🥇 ทองคำ', 'act:news:gold')
      .row()
      .text('🚀 NVDA', 'act:trading:NVDA')
      .text('⚡ TSLA', 'act:trading:TSLA')
      .text('🇹🇭 PTT.BK', 'act:trading:PTT.BK')
      .row()
      .text('📊 หุ้นอื่นเพิ่มเติม', 'menu:trading')
      .text('📂 รายงานที่รันไว้', 'act:trading:list')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '📊 <b>หุ้น &amp; ข่าววันนี้</b>',
        'เลือกดูพอร์ตหลัก ข่าวตลาด หรือพิมพ์ <code>/analyze ชื่อหุ้น</code> ได้เลยครับ:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'trading') {
    const kb = new InlineKeyboard()
      .text('🚀 NVDA', 'act:trading:NVDA')
      .text('🍎 AAPL', 'act:trading:AAPL')
      .text('⚡ TSLA', 'act:trading:TSLA')
      .row()
      .text('🪟 MSFT', 'act:trading:MSFT')
      .text('🇹🇭 PTT.BK', 'act:trading:PTT.BK')
      .text('₿ BTC-USD', 'act:trading:BTC-USD')
      .row()
      .text('📂 รายงานที่เคยรันไว้', 'act:trading:list')
      .text('⬅️ กลับ', 'menu:market');

    return {
      text: [
        '📊 <b>วิเคราะห์หุ้น (TradingAgents)</b>',
        'แตะเลือกหุ้น หรือพิมพ์ <code>/analyze META</code>:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'news') {
    const kb = new InlineKeyboard()
      .text('🇺🇸 หุ้นอเมริกา', 'act:news:us')
      .text('🇹🇭 ข่าวไทย', 'act:news:th')
      .row()
      .text('🚀 ข่าว NVDA', 'act:news:nvda')
      .text('🥇 ราคาทองคำ', 'act:news:gold')
      .row()
      .text('⬅️ กลับ', 'menu:market');

    return {
      text: '📰 <b>ข่าว &amp; ตลาดวันนี้</b>\nเลือกหัวข้อข่าวที่ต้องการครับ:',
      reply_markup: kb,
    };
  }

  if (section === 'quota') {
    const kb = new InlineKeyboard()
      .text('🎙️ เช็ก API เสียง Google', 'act:quota:google_ai_studio')
      .row()
      .text('🌐 เช็ก Antigravity & VM', 'act:quota:antigravity_web')
      .row()
      .text('⚡ เช็กทั้งหมด', 'act:quota:all')
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🔋 <b>เช็กโควตา API &amp; ระบบ</b>',
        'ตรวจสิทธิ์เจนเสียง <code>3.8 Flash TTS</code> และพื้นที่เครื่อง VM:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'tools') {
    const kb = new InlineKeyboard()
      .text('🕒 ไฟล์ Drive ล่าสุด', 'act:gdrive:recent')
      .text('📊 พื้นที่ Drive', 'act:gdrive:status')
      .row()
      .text('🐙 GitHub Repos', 'act:github:my_repos')
      .text('📁 Workspace', 'menu:projects')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '☁️ <b>Drive &amp; ไฟล์งาน</b>',
        'ดูไฟล์ Google Drive, GitHub หรือโปรเจกต์ในเครื่อง:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'gdrive') {
    const kb = new InlineKeyboard()
      .text('🕒 ไฟล์ล่าสุด 10 รายการ', 'act:gdrive:recent')
      .text('📊 พื้นที่ Drive', 'act:gdrive:status')
      .row()
      .text('⬅️ กลับ', 'menu:tools');

    return {
      text: '☁️ <b>Google Drive</b>\nเลือกดูไฟล์ล่าสุด หรือพิมพ์ชื่อไฟล์เพื่อค้นหา:',
      reply_markup: kb,
    };
  }

  if (section === 'github') {
    const kb = new InlineKeyboard()
      .text('📦 Repo ของฉัน', 'act:github:my_repos')
      .text('🔎 หา Repo หุ้น', 'act:github:stock_repos')
      .row()
      .text('🤖 Bridge Tests', 'act:bridge:status')
      .text('⬅️ กลับ', 'menu:tools');

    return {
      text: '🐙 <b>GitHub</b>\nจัดการและค้นหา Repositories:',
      reply_markup: kb,
    };
  }

  if (section === 'projects') {
    const kb = new InlineKeyboard()
      .text('🧰 Video Toolkit', 'act:hyperframes:toolkit')
      .text('🤖 Telegram Bridge', 'act:bridge:tree')
      .row()
      .text('🧪 Test Repo', 'act:test:status')
      .text('⬅️ กลับ', 'menu:tools');

    return {
      text: [
        '📁 <b>โปรเจกต์ใน Workspace</b>',
        '• <code>hyperframes-studio</code> (v12.0) • <code>history-ai-production-studio</code> (20 ฉาก)',
        '• <code>thai-shortfilm-studio</code> • <code>thai-cartoon-short</code> (ลุงแดง)',
        '• <code>motion-infographic-affiliate</code> • <code>TradingAgents</code> • <code>antigravity-telegram-bridge</code>',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'model') {
    return buildModelMenu();
  }

  if (section === 'system') {
    const state = loadModelState();
    const kb = new InlineKeyboard()
      .text('🧠 เปลี่ยน Model', 'menu:model')
      .text('🟢 เช็กสถานะ', 'sys:status')
      .row()
      .text('🏓 Ping', 'sys:ping')
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '⚙️ <b>ตั้งค่า &amp; สถานะ</b>',
        `• Tier: <code>${state.relayTier}</code> • Gemini: <code>${state.geminiModel}</code>`,
        '• โหมด: Direct Relay (<code>@lucariooobot</code>)',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  return null;
}

export function buildModelMenu(state: ModelSelectionState = loadModelState()): MenuScreen {
  const mark = (selected: boolean, label: string) =>
    selected ? `✅ ${label}` : label;

  const kb = new InlineKeyboard()
    .text(mark(state.relayTier === 'inherit', '⚡ Default'), 'model:relay:inherit')
    .text(mark(state.relayTier === 'pro', '🧠 Pro'), 'model:relay:pro')
    .row()
    .text(mark(state.relayTier === 'flash', '🚀 Flash'), 'model:relay:flash')
    .text(mark(state.relayTier === 'flash_lite', '🪶 Flash Lite'), 'model:relay:flash_lite')
    .row()
    .text(
      mark(state.geminiModel === 'gemini-3.8-flash', '✨ 3.8-flash'),
      'model:gemini:gemini-3.8-flash',
    )
    .text(
      mark(state.geminiModel === 'gemini-3.5-flash', '⚡ 3.5-flash'),
      'model:gemini:gemini-3.5-flash',
    )
    .row()
    .text('⬅️ กลับ', 'menu:system');

  return {
    text: [
      '🧠 <b>เลือก Model</b>',
      `• Antigravity Tier: <code>${state.relayTier}</code>`,
      `• Gemini API: <code>${state.geminiModel}</code>`,
    ].join('\n'),
    reply_markup: kb,
  };
}

export function resolveActionPrompt(callbackData: string): string | null {
  if (callbackData.startsWith('act:portfolio:stock:')) {
    const ticker = callbackData.slice('act:portfolio:stock:'.length);
    return `อ่านข้อมูลพอร์ตหลักจาก /home/antigravity/portfolio/main_portfolio.json แล้ววิเคราะห์เจาะลึกหุ้น ${ticker} (ราคา/ข่าวล่าสุดวันนี้, งบ/ปัจจัยพื้นฐาน, แนวรับ-แนวต้าน, ผลกระทบต่อสัดส่วนในพอร์ตหลัก และกรอบการจัดการความเสี่ยงแบบกระชับเป็นภาษาไทย)`;
  }

  if (callbackData.startsWith('act:trading:')) {
    const target = callbackData.slice('act:trading:'.length);
    if (target === 'list') {
      return 'แสดงรายการรายงานวิเคราะห์หุ้นทั้งหมดที่เคยรันไว้ใน /home/antigravity/TradingAgents/results พร้อมสรุปผลล่าสุด';
    }
    return `ใช้ TradingAgents วิเคราะห์หุ้น ${target} (ข้อมูลล่าสุด ภาษาไทย พร้อมแนบไฟล์ complete_report.html)`;
  }

  const map: Record<string, string> = {
    'act:ltx25:i2v':
      'พร้อมสร้างวิดีโอสมจริง 24fps + เสียงซิงก์ในตัวด้วย LTX-2.5 (22B Distilled ผ่านคำสั่ง ltx25-video บน Colab GPU • บังคับออก Full HD 1080p เท่านั้น: 1080×1920 หรือ 1920×1080 + ปิด GPU อัตโนมัติ) — ถามผู้ใช้สั้นๆ ให้ส่งรูปภาพต้นฉบับ (เช่น ภาพจาก Krea 2) พร้อมแคปชันบรรยายการเคลื่อนไหว มุมกล้อง และเสียงที่ต้องการ (ค่าเริ่มต้น 9:16 1080×1920 ยาว 5 วิ)',
    'act:ltx25:t2v':
      'พร้อมสร้างวิดีโอ+เสียงซิงก์ในตัวจากข้อความด้วย LTX-2.5 (22B Distilled ผ่านคำสั่ง ltx25-video บน Colab GPU • บังคับออก Full HD 1080p เท่านั้น + ปิด GPU อัตโนมัติ) — ถามผู้ใช้สั้นๆ ให้พิมพ์พรอมป์ภาพและเสียง พร้อมระบุสัดส่วน (9:16 1080×1920 หรือ 16:9 1920×1080) และความยาว (ค่าเริ่มต้น 5 วิ)',
    'act:ltx25:batch':
      'พร้อมรัน Batch LTX-2.5 หลายฉากต่อเนื่องใน 1 Colab Session แบบโหลดโมเดล 43 GB ครั้งเดียว (ผ่าน ltx25-video --manifest • บังคับออก Full HD 1080p เท่านั้นทุกฉาก + อัปโหลด Drive + ปิด GPU อัตโนมัติ) — ถามผู้ใช้สั้นๆ ว่าจะเรนเดอร์ตอน/โฟลเดอร์ไหน (เช่น EP.2 มองโกลบุกแบกแดด หรือตอนใหม่)',
    'act:ltx25:portrait':
      'พร้อมสร้างวิดีโอแนวตั้ง 9:16 Full HD 1080p (1080×1920 เท่านั้น) ด้วย LTX-2.5 (ltx25-video --aspect 9:16) — ถามผู้ใช้สั้นๆ ให้ส่งรูปพร้อมแคปชัน (I2V) หรือพิมพ์พรอมป์ (T2V) ได้เลย',
    'act:ltx25:landscape':
      'พร้อมสร้างวิดีโอแนวนอน 16:9 Full HD 1080p (1920×1080 เท่านั้น) ด้วย LTX-2.5 (ltx25-video --aspect 16:9) — ถามผู้ใช้สั้นๆ ให้ส่งรูปพร้อมแคปชัน (I2V) หรือพิมพ์พรอมป์ (T2V) ได้เลย',
    'act:ltx25:setup_test':
      'รัน ltx25-video --setup-test --gpu L4 เพื่อตรวจความพร้อมของ Google Colab GPU (VRAM/RAM/Disk และสถานะ Native 1080p) แล้วปิด GPU อัตโนมัติ พร้อมรายงานผลและยอด compute units คงเหลือเป็นภาษาไทย',
    'act:ltx25:stop_all':
      'รัน ltx25-video --stop-all เพื่อปิด Google Colab GPU session ที่ค้างอยู่ทั้งหมดทันที แล้วรายงานผลยืนยัน Active assignments: 0 และยอด compute units คงเหลือ',
    'act:ltx25:guide':
      'อ่าน /home/antigravity/shc08032545/hyperframes-studio/ltx25_colab/README.md แล้วสรุปวิธีใช้งาน LTX-2.5 (22B Audio+Video • บังคับ 1080p เท่านั้น) ทั้งโหมด I2V / T2V / Batch และคำสั่งด่วน /ltx แบบกระชับอ่านง่ายเป็นภาษาไทย',
    'act:krea2:turbo':
      'พร้อมเจนภาพสมจริงระดับภาพถ่ายฟิล์ม 35mm ด้วย Krea 2 Turbo (FP8) + Krea-2-Realism-LoRA (10-Step ผ่านคำสั่ง krea2-image บน Colab L4/T4 • Unfiltered • ส่ง PNG เข้าแชท + อัปโหลด Drive + ปิด GPU อัตโนมัติ) — ถามผู้ใช้สั้นๆ ให้พิมพ์พรอมป์และสัดส่วนที่ต้องการ (ค่าเริ่มต้น 9:16)',
    'act:krea2:raw':
      'พร้อมเจนภาพสมจริงขั้นสุดด้วย Krea 2 RAW (FP8) + Krea-2-Realism-LoRA (30-Step ผ่านคำสั่ง krea2-image --variant raw บน Colab L4/T4) — ถามผู้ใช้สั้นๆ ให้พิมพ์พรอมป์และสัดส่วนที่ต้องการ (9:16 / 16:9 / 1:1 / 3:4)',
    'act:krea2:landscape':
      'พร้อมเจนภาพแนวนอน 16:9 (1344×768) ด้วย Krea 2 (FP8) + Realism LoRA (krea2-image --aspect 16:9) — ถามผู้ใช้สั้นๆ ให้พิมพ์พรอมป์ที่ต้องการได้เลย',
    'act:krea2:portrait':
      'พร้อมเจนภาพแนวตั้ง 9:16 (768×1344) ด้วย Krea 2 (FP8) + Realism LoRA (krea2-image --aspect 9:16) — ถามผู้ใช้สั้นๆ ให้พิมพ์พรอมป์ที่ต้องการได้เลย',
    'act:krea2:stop_all':
      'รัน krea2-image --stop-all เพื่อปิด Google Colab GPU session ที่ค้างอยู่ทั้งหมดทันที แล้วรายงานผลยืนยัน Active assignments: 0 และยอด compute units คงเหลือ',
    'act:qwen:turbo':
      'พร้อมเจนภาพสมจริงระดับภาพถ่ายฟิล์มด้วย Krea 2 (FP8) + Realism LoRA (แทน Qwen ผ่านคำสั่ง krea2-image) — ถามผู้ใช้สั้นๆ ให้พิมพ์พรอมป์และสัดส่วนที่ต้องการ (ค่าเริ่มต้น 9:16)',
    'act:qwen:stop_all':
      'รัน krea2-image --stop-all เพื่อปิด Google Colab GPU session ที่ค้างอยู่ทั้งหมดทันที แล้วรายงานผลยืนยัน Active assignments: 0 และยอด compute units คงเหลือ',
    'act:h3:t2va':
      'พร้อมสร้างวิดีโอ 24fps + เสียง Stereo 32 kHz ด้วย MiniMax-H3-NF4 (โหมด t2va ผ่าน minimax-h3 --quant nf4 บน Colab L4/T4 High-RAM) — ถามผู้ใช้สั้นๆ ให้พิมพ์พรอมป์ที่ต้องการ พร้อมระบุสัดส่วน (ค่าเริ่มต้น 9:16) และความยาว (5–15 วิ ค่าเริ่มต้น 5 วิ)',
    'act:h3:fl2va':
      'พร้อมสร้างวิดีโอ+เสียง 32 kHz จากภาพเฟรมแรก/เฟรมสุดท้ายด้วย MiniMax-H3-NF4 (โหมด fl2va ผ่าน minimax-h3 --quant nf4 บน Colab CLI) — ถามผู้ใช้สั้นๆ ให้ส่งรูปเฟรมแรก (และรูปเฟรมท้ายถ้ามี) พร้อมแคปชันบรรยายการเคลื่อนไหวและเสียงที่ต้องการ',
    'act:h3:ref2va':
      'พร้อมสร้างวิดีโอ+เสียง 32 kHz แบบ Omni-Reference ด้วย MiniMax-H3-NF4 (โหมด ref2va ผ่าน minimax-h3 --quant nf4 บน Colab CLI ล็อกตัวละคร/ฉากจากภาพ Krea 2 ได้สูงสุด 9 รูป) — ถามผู้ใช้สั้นๆ ให้ส่งรูปตัวละคร/ฉากอ้างอิงพร้อมพรอมป์ได้เลย',
    'act:h3:setup_test':
      'รัน minimax-h3 --setup-test --quant nf4 --gpu L4 เพื่อทดสอบความพร้อมของ MiniMax-H3-NF4 บน Google Colab GPU (ตรวจ VRAM/RAM/Disk + DiffSynth-Studio + bitsandbytes แล้วปิด GPU อัตโนมัติ) พร้อมรายงานผลและยอด compute units คงเหลือเป็นภาษาไทย',
    'act:h3:stop_all':
      'รัน minimax-h3 --stop-all เพื่อปิด Google Colab GPU session ที่ค้างอยู่ทั้งหมดทันที แล้วรายงานผลยืนยัน Active assignments: 0 และยอด compute units คงเหลือ',
    'act:h3:guide':
      'อ่าน /home/antigravity/shc08032545/hyperframes-studio/minimax_h3_colab/README.md และ /home/antigravity/shc08032545/hyperframes-studio/krea2_colab/README.md แล้วสรุปวิธีใช้งาน Krea 2 (FP8) + Realism LoRA และ MiniMax-H3-NF4 (32kHz Audio) แบบกระชับอ่านง่ายเป็นภาษาไทย',
    'act:portfolio:analyze':
      'อ่านพอร์ตหลักจาก /home/antigravity/portfolio/main_portfolio.json แล้วดึงราคา/ข่าวตลาดสหรัฐฯ ล่าสุดวันนี้ วิเคราะห์สุขภาพพอร์ตหลักทั้ง 6 ตัว (ANET, GOOGL, NVDA, MU, VRT, GEV) ความเสี่ยงกระจุกตัว และแนวทางรับมือคืนนี้แบบกระชับเป็นภาษาไทย',
    'act:portfolio:forecast':
      'อ่านพอร์ตหลักจาก /home/antigravity/portfolio/main_portfolio.json พร้อมดึงฟิวเจอร์สสหรัฐฯ ข่าวมหภาค/ธนาคารกลาง และปัจจัยตลาดล่าสุดวันนี้ เพื่อคาดการณ์ความน่าจะเป็นของตลาดหุ้นสหรัฐฯ (ฉากทัศน์หลัก/บวก/ลบ พร้อม % ความน่าจะเป็น) และผลกระทบตรงต่อหุ้นทั้ง 6 ตัวในพอร์ตหลัก',
    'act:portfolio:rebalance':
      'อ่านพอร์ตหลักจาก /home/antigravity/portfolio/main_portfolio.json พร้อมดึงราคาตลาดล่าสุด แล้วคำนวณแผน Rebalance พอร์ตหลักอย่างละเอียดเป็นตัวเลข USD และสัดส่วน % (ลดความเสี่ยงกระจุกตัวของ ANET และสร้างกันชนนอกธีม AI) แบบอ่านง่ายเป็นภาษาไทย',
    'act:portfolio:update':
      'แสดงสรุปพอร์ตหลักปัจจุบันจาก /home/antigravity/portfolio/main_portfolio.json สั้นๆ แล้วแจ้งผู้ใช้ว่าส่งภาพแคปหน้าจอพอร์ต Dime! ล่าสุดเข้ามาในแชทนี้ได้เลยเพื่ออัปเดตพอร์ตหลักทันที',
    'act:history_studio:ideas':
      'ใช้ระบบ /home/antigravity/shc08032545/history-ai-production-studio (อ่านกฎจาก .agents/rules/pre_flight_check.md และ .agents/skills/history-script-generator/SKILL.md) ค้นหาและเสนอ 5 ไอเดียสารคดีประวัติศาสตร์ 9:16 (20 ฉากตามจังหวะคำพูด) ที่ข้อมูลหลักฐานตรวจสอบได้จริง ภาพสวยสมจริงระดับภาพยนตร์ และมีคำถามชวนถก (Dilemma CTA) เพื่อให้ผู้ใช้เลือกทำ Pre-Flight Plan Check ต่อ',
    'act:history_studio:new':
      'พร้อมเริ่มผลิตตอนใหม่ด้วยโปรเจกต์ /home/antigravity/shc08032545/history-ai-production-studio (มาตรฐาน 20 ฉาก speech-driven • 11 ไฟล์ต่อตอน • อ้างอิง .agents/rules/pre_flight_check.md, history_prompt_override.md, video_prompt_pro.md และ .agents/skills/history-script-generator/SKILL.md + video-prompt-pro/SKILL.md) — ถามผู้ใช้สั้นๆ ให้พิมพ์หัวข้อประวัติศาสตร์ที่ต้องการ เพื่อเริ่มด่าน Pre-Flight Plan Check (Fact-Check + โครง 20 ฉาก) ให้ผู้ใช้ตรวจอนุมัติก่อนเขียนไฟล์ชุดเต็ม 11 ไฟล์',
    'act:history_studio:dashboard':
      'ตรวจสอบโฟลเดอร์ตอนที่มีใน /home/antigravity/shc08032545/history-ai-production-studio แล้วถามหรือรัน python3 .agents/skills/history-script-generator/scripts/build_dashboard.py เพื่อสร้าง dashboard.html 9 แท็บพร้อมส่งไฟล์/ลิงก์ให้ผู้ใช้',
    'act:history_studio:sync_subs':
      'ตรวจสอบโฟลเดอร์ตอนที่มีไฟล์เสียงใน /home/antigravity/shc08032545/history-ai-production-studio แล้วรัน python3 .agents/skills/history-script-generator/scripts/sync_subs.py (Whisper dead-air trim) เพื่อสร้าง subtitles.srt ที่ซิงก์เสียงเป๊ะ 5–7 คำ/บรรทัด',
    'act:history_studio:list':
      'แสดงรายการโฟลเดอร์ตอน สกิล กฎ และไฟล์ล่าสุดใน /home/antigravity/shc08032545/history-ai-production-studio พร้อมสถานะ git commit ล่าสุด',
    'act:history_studio:pull':
      'รัน git -C /home/antigravity/shc08032545/history-ai-production-studio pull --ff-only แล้วสรุป commit และไฟล์ที่อัปเดตล่าสุดเป็นภาษาไทย',
    'act:affiliate:hf_new':
      'พร้อมเริ่มผลิตคลิปขาย Affiliate 30 วินาที (9:16, 30fps MP4 จริงพร้อมลงขายทันที) ด้วยสกิล hyperframes-affiliate ในโปรเจกต์แยก /home/antigravity/shc08032545/hyperframes-affiliate (ใช้ตัวละครประจำช่อง CHAR-HOST-01 นนท์ แนบคู่รูปสินค้าจริงเพื่อเจนภาพไลฟ์สไตล์สมจริง + ไดคัตสินค้าจริง + แผนภาพ SVG ชี้จุดเด่น/แว่นขยาย X-Ray + ซับไร้กล่องขอบดำวิ่งทีละคำ bottom:355px + เสียง 3.8 Flash TTS Puck -14 LUFS + ฝังปก Safe Zone 3:4 + ส่ง MP4 ขึ้นแชท & Drive + 3 กล่อง Copy) — ถามผู้ใช้สั้นๆ ให้ส่งรูปสินค้าจริง + ชื่อ/จุดเด่นสินค้าได้เลย',
    'act:affiliate:hf_character':
      'อ่าน /home/antigravity/shc08032545/hyperframes-affiliate/characters/character_registry.json แล้วส่งภาพ Reference Sheet ของตัวละครประจำช่อง CHAR-HOST-01 (characters/host_01_non/char_sheet_16x9.jpg) และภาพเดโมคู่สินค้าจริงให้ผู้ใช้ดู พร้อมถามว่าต้องการใช้คนนี้ ปรับลุค หรือสร้างตัวละครเพิ่ม (เช่น ตัวละครหญิง)',
    'act:affiliate:hf_rules':
      'อ่าน /home/antigravity/shc08032545/hyperframes-affiliate/AFFILIATE_RULES.md แล้วสรุปกฎการผลิตคลิป Affiliate 30 วิ (ระบบแยกจากสารคดีหลัก) ให้ผู้ใช้ดูแบบอ่านง่ายกระชับ',
    'act:affiliate:start':
      'พร้อมเริ่มโปรเจกต์ใหม่ด้วย skill motion-infographic-affiliate v2.9 (ชุด Master Prompt + Storyboard 3 แผ่นสำหรับเจนใน Google Flow/Veo • Output เก็บลง Google Drive โฟลเดอร์ 1DaX-ltIh5DHTt-qGrK3rRZxmdz-M5nXW) — แนะนำสั้นๆ ให้ผู้ใช้ส่งรูป/ข้อมูลสินค้าและเลือก YES VIDEO หรือ NO VIDEO',
    'act:affiliate:drive':
      'แสดงรายการไฟล์และโฟลเดอร์ Output ใน Google Drive โฟลเดอร์ Affiliate (ID: 1DaX-ltIh5DHTt-qGrK3rRZxmdz-M5nXW) พร้อมลิงก์เปิดดู',
    'act:affiliate:status':
      'ตรวจสอบไฟล์แคมเปญ ตัวละคร และสถานะ git ในโปรเจกต์แยก /home/antigravity/shc08032545/hyperframes-affiliate และ /home/antigravity/shc08032545/motion-infographic-affiliate',
    'act:shortfilm:new_idea':
      'ไอเดียเรื่องใหม่ (ใช้ skill thai-shortfilm-studio โครงสร้างข่าวจริง สาเหตุ → หักมุม → แนวทางแก้ไข)',
    'act:shortfilm:checklist':
      'แสดงสรุปรายการตอนทั้งหมดจาก /home/antigravity/shc08032545/thai-shortfilm-studio/EPISODE_CHECKLIST.md พร้อมสถานะการผลิตและลิงก์ Drive',
    'act:shortfilm:drive':
      'แสดงรายการโฟลเดอร์และไฟล์ทั้งหมดใน Google Drive โฟลเดอร์ thai-shortfilm-studio (ID: 1TZlFs9Xm-WFaql5vkyqUbdoEeTx5RwJj) พร้อมลิงก์เปิดดู',
    'act:shortfilm:status':
      'ตรวจสอบไฟล์และสถานะ git ในโปรเจกต์ /home/antigravity/shc08032545/thai-shortfilm-studio',
    'act:cartoon:ideas':
      'ใช้สกิล thai-cartoon-short (อ่าน /home/antigravity/.gemini/skills/thai-cartoon-short/SKILL.md) ค้นหาและเสนอ 5 ไอเดียตอนใหม่ของซีรีส์สารคดีการ์ตูน 9:16 "เรื่องลับไทย" (ตัวละครลุงแดง) ตามกติกาเนื้อหาเป๊ะ (ไม่ใส่ชื่อคนยังมีชีวิต/บริษัท/พรรค/มูลนิธิ, ไม่วาดหรือแต่งคำพูดพระมหากษัตริย์, ใช้คำกันพลาด "ตามบันทึก/อ้างว่า/มีคำอธิบายว่า", โครงเรื่อง ต้นเหตุ → เรื่องราว/จุดหักมุม → คำถามเปิดเป็นกลาง ไม่มีช่วงเสนอทางแก้) พร้อม Hook A/B และคำปิด A/B ให้ผู้ใช้เลือกทำต่อ',
    'act:cartoon:new_script':
      'พร้อมเขียนบทตอนใหม่สำหรับสกิล thai-cartoon-short (ซีรีส์สารคดีการ์ตูน 9:16 "เรื่องลับไทย" ตัวละครลุงแดง • บทลง tts.txt บรรทัดละประโยค เว้นวรรคจุดหยุด ตัวเลขเขียนเป็นคำอ่าน ส่งกล่องคัดลอกสะอาดให้ผู้ใช้อัดเสียงเอง พร้อมเสนอ Hook A/B และคำปิด A/B) — ถามผู้ใช้สั้นๆ ว่าอยากทำหัวข้อเรื่องลับไทยเรื่องอะไรได้เลย',
    'act:cartoon:render':
      'พร้อมเรนเดอร์คลิปสารคดีการ์ตูนลุงแดง 9:16 (1080×1920 30fps • final.mp4 + cover.jpg + qa/sheet.jpg) ด้วยสกิล thai-cartoon-short (/home/antigravity/.gemini/skills/thai-cartoon-short/build.py) — ถามผู้ใช้สั้นๆ ให้ส่งไฟล์เสียงพากย์ (.wav / .mp3 / .m4a) และระบุชื่อตอน (หรือจะลองทดสอบเรนเดอร์จากตอนตัวอย่าง spelling2485 ก็ได้)',
    'act:cartoon:qa_poses':
      'ตรวจสอบภาพอ้างอิงลุงแดง (/home/antigravity/.gemini/skills/thai-cartoon-short/ref/lung_daeng.jpg), รายการท่าและสีหน้าใน engine/lung.py (wave, idle, shock, hold, chin, paint, desk / smile, neutral, o, sad, happy, think) และส่งภาพอ้างอิงลุงแดงให้ผู้ใช้ดูพร้อมวิธีรัน stills / pose_test.py เพื่อตรวจ QA ก่อนเรนเดอร์',
    'act:cartoon:status':
      'ตรวจสอบไฟล์ทั้งหมดในสกิล /home/antigravity/.gemini/skills/thai-cartoon-short (ตอนตัวอย่าง episodes/spelling2485, engine, fonts, ref) และเช็กความพร้อมของเครื่องมือ (Python deps, Chrome, Node/npm, ffmpeg/ffprobe) พร้อมสรุปสถานะสั้นๆ เป็นภาษาไทย',
    'act:cartoon:rules':
      'อ่าน /home/antigravity/.gemini/skills/thai-cartoon-short/SKILL.md แล้วสรุปขั้นตอนทำตอนใหม่ (1-5) และกติกาเนื้อหาทั้งหมดของซีรีส์ "เรื่องลับไทย" (ลุงแดง) แบบอ่านง่ายกระชับเป็นภาษาไทย',
    'act:hyperframes:find_news':
      'ใช้สกิล hyperframes-studio v12.1 (มาตรฐานเดียวทุกตอน: import v12_engine/episode_standard.py + 10 กฎเหล็ก Auto-Block ใน qa_checker.py + 4 ขั้นตอน /plan → /teamwork → /create → /compact • ซับไร้กล่องขอบดำ 11px วิ่งทีละคำ .sub-tok ล็อก bottom:355px • ไร้ Top HUD ลอย • แผนที่ GeoJSON 77 จังหวัด v12.3 Clarity-First (แผนที่ย่อย + หมุดเลข 1→2→3 ไร้กรอบขยายดาวเทียม) + Animated SVG Cutaway + Real Video B-Roll + 2.5D Depth-Mask + ตัดไว 1.8–3.8 วิ/ช็อต + PHash v2.0 0% ซ้ำ + เสียง 3.8 Puck tempo=1.0 + อ้างอิงชื่อสำนักข่าว/ป้ายที่มาภาพ .src-credit + จบด้วยคำถามปลายเปิดอย่างเดียว ห้ามพูด/ขึ้นป้าย "คอมเมนต์มาเลยครับ" + ส่ง MP4 ขึ้นแชท Telegram + 3 กล่อง Copy) ค้นหาข่าวร้อน/ประเด็นสืบสวนจริงในไทยวันนี้ (เน้นสายสารพิษ/ขยะอิเล็กทรอนิกส์/สิ่งแวดล้อมและข่าวเดือดที่คนดูชอบ) เช็ก EPISODE_TRACKER.md ไม่ให้ซ้ำ แล้วเสนอ 5 ไอเดียตอนใหม่พร้อม 0–3 วิ Shock Hook, มู้ด BGM, คำถามปลายเปิดปิดท้าย และหลักฐานชั้นต้น (1:25–1:42 นาที) เพื่อให้ผู้ใช้เลือกทำต่อ',
    'act:hyperframes:untold_facts':
      'ใช้สกิล hyperframes-studio v12.1 (มาตรฐานเดียวทุกตอน: import v12_engine/episode_standard.py + 10 กฎเหล็ก Auto-Block + 4 ขั้นตอน /plan → /teamwork → /create → /compact • ซับไร้กล่องขอบดำ 11px วิ่งทีละคำ .sub-tok ล็อก bottom:355px • ไร้ Top HUD ลอย • แผนที่ GeoJSON 77 จังหวัด v12.3 Clarity-First (แผนที่ย่อย + หมุดเลข 1→2→3 ไร้กรอบขยายดาวเทียม) + Animated SVG Cutaway + Real Video B-Roll + 2.5D Depth-Mask + ตัดไว 1.8–3.8 วิ/ช็อต + ฟุตเทจใหม่ 100% PHash v2.0 + เสียง 3.8 Puck + อ้างอิงชื่อสำนักข่าว/ป้ายที่มาภาพ .src-credit + จบด้วยคำถามปลายเปิดอย่างเดียว ห้ามพูด/ขึ้นป้าย "คอมเมนต์มาเลยครับ" + ส่ง MP4 ขึ้นแชท + 3 กล่อง Copy) ค้นหา "เรื่องจริงที่คนไทยส่วนใหญ่ไม่เคยรู้ในประเทศไทย" เช็กไม่ซ้ำตอนเก่า แล้วเสนอ 5 ไอเดียตอนใหม่พร้อม Shock Hook, แผนที่ GeoJSON, คำถามปลายเปิดปิดท้าย และ 3 ตัวเลขจำติดหัว เพื่อให้ผู้ใช้เลือกทำต่อ',
    'act:hyperframes:history_ideas':
      'ใช้สกิล hyperframes-studio v12.1 โหมดสารคดีประวัติศาสตร์ (มาตรฐานเดียวทุกตอน: import v12_engine/episode_standard.py + 10 กฎเหล็ก Auto-Block + 4 ขั้นตอน /plan → /teamwork → /create → /compact • ซับไร้กล่องขอบดำ 11px วิ่งทีละคำ .sub-tok ล็อก bottom:355px • ไร้ Top HUD ลอย • แผนที่ GeoJSON + Animated SVG Cutaway + Real Video B-Roll + 2.5D Depth-Mask + Cinema Color Grading historical_sepia + เสียง 3.8 Puck + อ้างอิงแหล่งข้อมูล/ป้ายที่มาภาพ .src-credit + จบด้วยคำถามปลายเปิดอย่างเดียว ห้ามพูด/ขึ้นป้าย "คอมเมนต์มาเลยครับ" + ส่ง MP4 ขึ้นแชท + 3 กล่อง Copy) ค้นหา 5 ไอเดีย "เรื่องจริงในประวัติศาสตร์ไทยและโลกที่คนส่วนใหญ่ไม่เคยรู้" พร้อมปี พ.ศ./ค.ศ. ที่ตรวจสอบแล้ว, Shock Hook และคำถามปลายเปิดปิดท้ายชวนคิด เพื่อให้ผู้ใช้เลือกสร้างต่อ',
    'act:hyperframes:history_new':
      'พร้อมสร้างสารคดีประวัติศาสตร์ตอนใหม่ด้วย hyperframes-studio v12.1 (import v12_engine/episode_standard.py + 10 กฎเหล็ก Auto-Block + /plan → /teamwork → /create → /compact + ซับไร้กล่องวิ่งทีละคำ + ไร้ Top HUD + แผนที่ GeoJSON + Animated SVG + Video B-Roll + 2.5D Depth-Mask + ส่ง MP4 ขึ้นแชท + 3 กล่อง Copy) — ถามผู้ใช้สั้นๆ ให้พิมพ์หัวข้อประวัติศาสตร์หรือยุคที่อยากเล่าได้เลย',
    'act:hyperframes:new_vertical':
      'พร้อมสร้างตอนใหม่แนวตั้ง 9:16 ด้วยสกิล hyperframes-studio v12.1 (มาตรฐานเดียวทุกตอน: import v12_engine/episode_standard.py + 10 กฎเหล็ก Auto-Block ใน qa_checker.py + 4 ขั้นตอน /plan → /teamwork Multi-Agent คู่ขนาน → /create เรนเดอร์+ส่ง MP4 ขึ้นแชท Telegram + 3 กล่อง Copy → /compact อัปเดต PHash v2.0 & Episode Tracker • ซับไร้กล่องขอบดำ 11px วิ่งทีละคำ .sub-tok ล็อก bottom:355px • ไร้ Top HUD ลอย • แผนที่ GeoJSON 77 จังหวัด v12.3 Clarity-First (แผนที่ย่อย + หมุดเลข 1→2→3 ไร้กรอบขยายดาวเทียม) + Animated SVG Cutaway + Real Video B-Roll + 2.5D Depth-Mask) — ถามผู้ใช้สั้นๆ ให้พิมพ์หัวข้อข่าว เรื่องลับ หรือเรื่องประวัติศาสตร์ที่อยากทำได้เลย',
    'act:hyperframes:new_landscape':
      'พร้อมสร้างตอนใหม่แนวนอน YouTube 16:9 ด้วยสกิล hyperframes-studio v12.1 (30fps, มาตรฐาน episode_standard.py + 10 กฎเหล็ก Auto-Block, ครบ 5 ระบบ v12_engine/ + 6 ระบบ v11_engine/, Broadcast Audio -14 LUFS + เสียงล็อก 3.8 Puck) — ถามผู้ใช้สั้นๆ ให้พิมพ์หัวข้อที่ต้องการเล่าได้เลย',
    'act:hyperframes:embed_cover':
      'แสดงรายการไฟล์ MP4 ล่าสุดใน /home/antigravity/shc08032545/hyperframes-studio และถามผู้ใช้ว่าต้องการให้ใช้ v9_engine/hook_cover_lab.py สร้างปก A/B 9:16 (ฟอนต์ Prompt-ExtraBold + ตรวจกรอบ 3:4 Safe Zone) ฝังลงคลิปไหน + 3 กล่อง Copy Title & 5 Hashtags',
    'act:hyperframes:carousel':
      'แสดงรายการตอนที่มีใน /home/antigravity/shc08032545/hyperframes-studio และถามผู้ใช้ว่าต้องการให้ใช้ v9_engine/carousel_gen.py แตกตอนไหนเป็นภาพ Editorial Carousel 5 สไลด์ (4:5 สำหรับ TikTok Photo / IG / FB) พร้อมส่งเข้า Telegram และ Google Drive',
    'act:hyperframes:upgrade_existing':
      'แสดงรายการตอนทั้งหมดใน /home/antigravity/shc08032545/hyperframes-studio พร้อมเวอร์ชัน ความยาว และสถานะ เพื่อถามผู้ใช้ว่าต้องการอัปเกรดตอนไหนเป็นมาตรฐาน v12.1 (episode_standard.py + 10 กฎเหล็ก Auto-Block + ซับไร้กล่องวิ่งทีละคำ + ไร้ Top HUD + แผนที่ GeoJSON 77 จังหวัด v12.3 Clarity-First (แผนที่ย่อย + หมุดเลข 1→2→3 ไร้กรอบขยายดาวเทียม) + Animated SVG Cutaway + Real Video B-Roll + 2.5D Depth-Mask + ฟุตเทจใหม่ 100% PHash v2.0 + Cinema Color Grading + ส่ง MP4 ขึ้นแชท + 3 กล่อง Copy)',
    'act:hyperframes:rules':
      'อ่านไฟล์ /home/antigravity/shc08032545/hyperframes-studio/VIDEO_PRODUCTION_RULES.md แล้วสรุปกฎเหล็กการทำคลิป v12.1 ครบ 10 กฎเหล็ก Auto-Block + โมดูลกลาง episode_standard.py + 4 ขั้นตอน (/plan → /teamwork → /create → /compact + ส่ง MP4 ขึ้นแชท + 3 กล่อง Copy) ให้ผู้ใช้ดูแบบอ่านง่ายกระชับ',
    'act:hyperframes:tracker':
      'รัน python3 /home/antigravity/shc08032545/hyperframes-studio/v9_engine/episode_tracker.py summary แล้วสรุปตารางสถิติ EP.01 ถึงตอนล่าสุด (จำนวนตอน แยกตามสูตรเล่าเรื่อง ความยาวเฉลี่ย ยอดวิว/คอมเมนต์ที่มี) พร้อมบอกวิธีพิมพ์อัปเดตยอดวิวจริงของแต่ละตอนเพื่อวิเคราะห์สูตรที่ปังที่สุด',
    'act:hyperframes:list':
      'แสดงรายการโปรเจกต์และไฟล์วิดีโอ MP4 ทั้งหมดใน /home/antigravity/shc08032545/hyperframes-studio พร้อมความยาว ขนาดไฟล์ และสถานะล่าสุด',
    'act:hyperframes:drive':
      'แสดงรายการไฟล์วิดีโอ MP4 และรูปปกล่าสุดใน Google Drive โฟลเดอร์ hyperframes-studio (ID: 1d9Vucj7nlQ0Dygxd8pAWHqkcgRCPSEBz) พร้อมลิงก์เปิดดู',
    'act:hyperframes:v11_health':
      'ตรวจสอบสถานะระบบ HyperFrames Studio v12.1 ทั้ง 5 ระบบใน /home/antigravity/shc08032545/hyperframes-studio/v12_engine/ (episode_standard.py Single Source of Truth, cartography_pro + thailand_provinces.geojson 77 จังหวัด, svg_explainer_engine, video_broll_engine, depth_text_mask) และ 6 ระบบใน v11_engine/ + 10 กฎเหล็ก Auto-Block ใน v9_engine/qa_checker.py พร้อมพื้นที่ดิสก์คงเหลือ แล้วสรุปเป็นภาษาไทยแบบกระชับ',
    'act:hyperframes:toolkit':
      'สรุปเครื่องมือ Video Production Toolkit ทั้ง 4 หมวดที่ติดตั้งไว้ใน /home/antigravity/video-toolkit/README.md และระบบ v12_engine/ + v11_engine/ + v10_engine/ + v9_engine/ พร้อมสถานะพื้นที่ดิสก์คงเหลือ',
    'act:bridge:status':
      'ตรวจสอบ git status และรัน npm test ในโปรเจกต์ /home/antigravity/shc08032545/antigravity-telegram-bridge',
    'act:bridge:tree':
      'สรุปโครงสร้างไฟล์ของโปรเจกต์ /home/antigravity/shc08032545/antigravity-telegram-bridge',
    'act:test:status':
      'ตรวจสอบไฟล์และสถานะ git ในโปรเจกต์ /home/antigravity/shc08032545/test',
    'act:github:my_repos': 'แสดงรายการ GitHub repositories ทั้งหมดของฉันพร้อมลิงก์และอัปเดตล่าสุด',
    'act:github:stock_repos': 'ค้นหา repo ใน GitHub การวิเคราะห์หุ้น',
    'act:gdrive:status': 'สถานะ Google drive',
    'act:gdrive:recent': 'แสดงไฟล์ที่อัปเดตล่าสุด 10 รายการใน Google Drive',
    'act:quota:google_ai_studio':
      'รันคำสั่ง python3 /home/antigravity/shc08032545/antigravity-telegram-bridge/scripts/check_quota.py --google แล้วสรุปผลแบบกระชับชัดเจนเป็นภาษาไทย (ห้ามพิมพ์ API Key เด็ดขาด!) ว่า Google AI Studio 🔒 Gemini 3.8 Flash TTS (gemini-3.8-flash-tts หลัก • Puck v1beta / gemini-3.8-flash-lite-tts สำรอง) และ Gemini 2.5 Flash ยังเจนเสียง/ใช้งานได้อีกไหม วันนี้เจนไปแล้วกี่รอบ พร้อมแนบลิงก์ https://aistudio.google.com/usage ให้ผู้ใช้ดูกราฟโควตาจริง',
    'act:quota:antigravity_web':
      'รันคำสั่ง python3 /home/antigravity/shc08032545/antigravity-telegram-bridge/scripts/check_quota.py --antigravity แล้วสรุปสถานะโมเดลที่เลือก พื้นที่ดิสก์/RAM ของ VM โควตาเครื่องมือในแชท (เช่น generate_image) และอธิบายตรงไปตรงมาว่าแถบ Quota บัญชีบนหน้าเว็บ Antigravity ต้องดูโดยตรงในหน้าเว็บของเบราว์เซอร์ผู้ใช้ (VM ไม่สามารถดึง session หน้าเว็บผู้ใช้ได้)',
    'act:quota:all':
      'รันคำสั่ง python3 /home/antigravity/shc08032545/antigravity-telegram-bridge/scripts/check_quota.py --all แล้วสรุปทั้งผลตรวจ Google AI Studio API (Gemini 3.8 Flash TTS Puck หลัก เจนเสียงได้ไหม/วันนี้ใช้ไปกี่รอบ + ลิงก์ aistudio.google.com/usage) และสถานะ Antigravity/VM แบบครบถ้วนกระชับเป็นภาษาไทย (ห้ามพิมพ์ API Key เด็ดขาด!)',
    'act:news:us': 'ข่าวหุ้นอเมริกาวันนี้',
    'act:news:th': 'ข่าวไทยวันนี้',
    'act:news:nvda': 'ข่าว nvda ล่าสุด',
    'act:news:gold': 'ราคาทองคำไทยและทองคำโลกวันนี้ล่าสุด',
  };

  return map[callbackData] ?? null;
}
