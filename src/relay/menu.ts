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
  { command: 'menu', description: '🏠 เมนูหลักเลือกใช้งาน Project' },
  { command: 'hyperframes', description: '🎞 สารคดี v10.0 (2.5D + ประวัติศาสตร์)' },
  { command: 'quota', description: '🔋 เช็ก Quota API เสียง & Antigravity' },
  { command: 'shortfilm', description: '🎬 หนังสั้น AI 15 ฉาก (สาเหตุ→หักมุม→ทางออก)' },
  { command: 'affiliate', description: '🛍 ทำคลิป Affiliate 30 วิ (เก็บลง Drive)' },
  { command: 'analyze', description: '📊 วิเคราะห์หุ้น (เช่น /analyze NVDA)' },
  { command: 'news', description: '📰 ข่าวหุ้นอเมริกา & ข่าวไทยวันนี้' },
  { command: 'drive', description: '☁️ เช็กสถานะและไฟล์ Google Drive' },
  { command: 'projects', description: '📁 จัดการโปรเจกต์ใน Workspace' },
  { command: 'model', description: '🧠 เลือก Model (Antigravity / Gemini)' },
  { command: 'status', description: '🟢 เช็กสถานะระบบ Direct Relay' },
];

/**
 * Clears stale command scopes (e.g. old all_private_chats overrides)
 * and registers BOT_COMMANDS cleanly on both default and all_private_chats.
 */
export async function syncTelegramMenuCommands(
  api: Api,
  chatIds: number[] = [],
): Promise<void> {
  await api.deleteMyCommands({ scope: { type: 'all_private_chats' } }).catch(() => undefined);
  await api.deleteMyCommands({ scope: { type: 'all_group_chats' } }).catch(() => undefined);
  for (const chatId of chatIds) {
    await api
      .deleteMyCommands({ scope: { type: 'chat', chat_id: chatId } })
      .catch(() => undefined);
  }
  await api.setMyCommands(BOT_COMMANDS).catch(() => undefined);
  await api
    .setMyCommands(BOT_COMMANDS, { scope: { type: 'all_private_chats' } })
    .catch(() => undefined);
  await api
    .setChatMenuButton({ menu_button: { type: 'commands' } })
    .catch(() => undefined);
}

export function buildMainMenu(): MenuScreen {
  const kb = new InlineKeyboard()
    .text('🎞 HyperFrames v10.0 (2.5D + ประวัติศาสตร์)', 'menu:hyperframes')
    .row()
    .text('🔋 เช็ก Quota API เสียง & Antigravity', 'menu:quota')
    .row()
    .text('🎬 หนังสั้น AI (สาเหตุ→หักมุม→ทางออก)', 'menu:shortfilm')
    .row()
    .text('🛍 Affiliate Studio (30 วิ → Drive)', 'menu:affiliate')
    .row()
    .text('📊 วิเคราะห์หุ้น', 'menu:trading')
    .text('📰 ข่าว & ตลาดวันนี้', 'menu:news')
    .row()
    .text('☁️ Google Drive', 'menu:gdrive')
    .text('🐙 GitHub & Repos', 'menu:github')
    .row()
    .text('📁 Workspace & Toolkit', 'menu:projects')
    .text('⚙️ สถานะ & โหมด', 'menu:system');

  return {
    text: [
      '🏠 <b>Antigravity — เมนูหลัก</b>',
      '',
      'เลือกโปรเจกต์หรือเครื่องมือที่ต้องการใช้งานได้เลยครับ:',
      '<i>(หรือพิมพ์คำสั่ง / ส่งรูป / ส่งไฟล์มาได้ตลอดเวลา)</i>',
    ].join('\n'),
    reply_markup: kb,
  };
}

export function buildSubMenu(section: string): MenuScreen | null {
  if (section === 'main') {
    return buildMainMenu();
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
      .text('📂 ดูรายงานที่เคยรันไว้', 'act:trading:list')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '📊 <b>TradingAgents — วิเคราะห์หุ้น Multi-Agent</b>',
        '',
        'แตะหุ้นที่ต้องการวิเคราะห์ (ได้สรุปไทย + ไฟล์ <code>complete_report.html</code>)',
        'หรือพิมพ์ <code>/analyze ชื่อหุ้น</code> เช่น <code>/analyze META</code>',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'news') {
    const kb = new InlineKeyboard()
      .text('🇺🇸 หุ้นอเมริกาวันนี้', 'act:news:us')
      .text('🇹🇭 ข่าวไทยวันนี้', 'act:news:th')
      .row()
      .text('🚀 ข่าว NVDA ล่าสุด', 'act:news:nvda')
      .text('🥇 ราคาทองคำวันนี้', 'act:news:gold')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '📰 <b>ข่าว & ตลาดวันนี้ (Real-time Search)</b>',
        '',
        'เลือกหัวข้อข่าวที่ต้องการสรุปล่าสุดได้เลยครับ:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'gdrive') {
    const kb = new InlineKeyboard()
      .text('📊 สถานะ & พื้นที่ Drive', 'act:gdrive:status')
      .row()
      .text('🕒 ไฟล์อัปเดตล่าสุด 10 รายการ', 'act:gdrive:recent')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '☁️ <b>Google Drive</b>',
        '',
        'เลือกดูสถานะ ไฟล์ล่าสุด หรือพิมพ์ชื่อไฟล์ที่ต้องการค้นหาได้เลยครับ:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'shortfilm') {
    const kb = new InlineKeyboard()
      .text('💡 ไอเดียข่าวจริงใหม่ (สาเหตุ→หักมุม→ทางออก)', 'act:shortfilm:new_idea')
      .row()
      .text('📋 เช็กลิสต์ตอนทั้งหมด (EPISODE_CHECKLIST)', 'act:shortfilm:checklist')
      .row()
      .text('☁️ ไฟล์ใน Drive', 'act:shortfilm:drive')
      .text('📁 ไฟล์ใน Workspace', 'act:shortfilm:status')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🎬 <b>Thai Shortfilm Studio (Real-News 3-Act)</b>',
        '• โครงสร้าง: <b>ข่าวจริง • สาเหตุ (S01–05) → หักมุม (S06–10) → แนวทางแก้ไข (S11–15)</b>',
        '• มาตรฐาน: <b>15 ฉาก × 10 วิ • 9:16 • 24fps</b> + แพ็กครบ 6 ไฟล์ขึ้น Drive อัตโนมัติ',
        '• Repo: <code>shc08032545/thai-shortfilm-studio</code>',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'github') {
    const kb = new InlineKeyboard()
      .text('📦 Repo ของฉันทั้งหมด', 'act:github:my_repos')
      .row()
      .text('🔎 ค้นหา Repo วิเคราะห์หุ้น', 'act:github:stock_repos')
      .row()
      .text('🤖 Bridge Tests & Git', 'act:bridge:status')
      .text('🧪 Test Repo Status', 'act:test:status')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🐙 <b>GitHub & Repositories</b>',
        '',
        'จัดการและค้นหาโปรเจกต์บน GitHub ผ่าน <code>gh</code> CLI:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'affiliate') {
    const kb = new InlineKeyboard()
      .text('🎬 เริ่มทำคลิปสินค้าใหม่ (ส่งรูป/ข้อมูล)', 'act:affiliate:start')
      .row()
      .text('☁️ ดูไฟล์ Output ใน Google Drive', 'act:affiliate:drive')
      .row()
      .text('📁 สถานะโปรเจกต์ใน Workspace', 'act:affiliate:status')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🛍 <b>Motion Infographic Affiliate Studio (v2.9)</b>',
        '• Repo: <code>shc08032545/motion-infographic-affiliate</code>',
        '• Output Drive: <code>04_AI_โปรเจกต์และโน้ต / โปรเจกต์และเอกสาร_AI / motion-infographic-affiliate</code>',
        '',
        'ส่ง <b>รูปสินค้า + ชื่อ/จุดเด่น</b> มาในแชทนี้ได้เลย ระบบจะถามโหมด <b>YES VIDEO / NO VIDEO</b> แล้วสร้างชุดงาน Master Prompt 30 วิ (9:16) พร้อมอัปโหลดไฟล์ Output ลง Google Drive ให้อัตโนมัติ!',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'hyperframes') {
    const kb = new InlineKeyboard()
      .text('🔎 ค้นหาข่าวร้อนวันนี้', 'act:hyperframes:find_news')
      .text('🇹🇭 เรื่องลับไทยที่ยังไม่มีใครทำ', 'act:hyperframes:untold_facts')
      .row()
      .text('🏛️ ค้นหาเรื่องประวัติศาสตร์ลับ (5 ไอเดีย)', 'act:hyperframes:history_ideas')
      .row()
      .text('📜 สร้างตอนประวัติศาสตร์ v10.0 (9:16)', 'act:hyperframes:history_new')
      .row()
      .text('🎬 สร้างตอนสืบสวนใหม่ 9:16 (v10.0)', 'act:hyperframes:new_vertical')
      .row()
      .text('🖥 สร้างตอน 16:9 YouTube (v10.0)', 'act:hyperframes:new_landscape')
      .row()
      .text('🖼️ ทำปก A/B 3:4 Safe Zone + Copy', 'act:hyperframes:embed_cover')
      .text('📑 แตกสไลด์ Carousel 5 แผ่น', 'act:hyperframes:carousel')
      .row()
      .text('⚡ อัปเกรดคลิปเก่า → v10.0', 'act:hyperframes:upgrade_existing')
      .text('📊 สถิติ EP Tracker', 'act:hyperframes:tracker')
      .row()
      .text('📂 คลิปใน Workspace', 'act:hyperframes:list')
      .text('☁️ ไฟล์ใน Drive', 'act:hyperframes:drive')
      .row()
      .text('🔋 เช็กโควตา API เสียง', 'act:quota:google_ai_studio')
      .text('🧰 เช็ก Video Toolkit', 'act:hyperframes:toolkit')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🎞 <b>HyperFrames Studio v10.0 — Sovereign Documentary &amp; Historical Engine</b>',
        '• 🎙️ <b>เสียงล็อกถาวร:</b> <code>gemini-3.8-flash-tts</code> (<code>Puck</code> • SDK <code>v1beta</code> ดิบคลีน <code>tempo=1.0</code>) + ซับ <code>faster-whisper</code> + <b>Waveform Prosody Choreography</b> + BGM 6 มู้ด + <b>-14 LUFS</b>',
        '• 🎥 <b>ภาพระดับ v10.0:</b> กล้อง 2.5D ไร้คัต (Infinite Canvas + Red-String) + <b>แผนที่ 3D เอียงกล้องโดรน &amp; แผนที่โบราณ</b> + <b>PDF Document Forensics</b> + <b>AI Vision Director QA</b>',
        '• 🏛️ <b>โหมดประวัติศาสตร์:</b> ตรวจปี <code>พ.ศ.↔ค.ศ.</code> อัตโนมัติ + Chronology Scrubber + แยกชั้นภาพประวัติศาสตร์ 2.5D Parallax + อดีต vs ปัจจุบัน + BGM <code>chronicle / epic_history</code>',
        '• 🧠 <b>Retention Physics:</b> จำลองกราฟคนปัดหนี 3 วิ + Hook A/B Scorer + ปก A/B + 5-Slide Carousel',
        '',
        'แตะเลือกเมนูด้านล่าง หรือพิมพ์หัวข้อสืบสวน/ประวัติศาสตร์ที่อยากสร้างได้เลยครับ:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'quota') {
    const kb = new InlineKeyboard()
      .text('🎙️ เช็ก API Google AI Studio (เจนเสียงได้ไหม?)', 'act:quota:google_ai_studio')
      .row()
      .text('🌐 เช็ก Quota หน้าเว็บ Antigravity & VM', 'act:quota:antigravity_web')
      .row()
      .text('⚡ เช็กทั้งหมดพร้อมกัน', 'act:quota:all')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🔋 <b>เช็กโควตา API & Antigravity</b>',
        '',
        '• <b>🎙️ Google AI Studio API:</b> ทดสอบยิงจริงแบบเบาที่สุดเพื่อตรวจว่า <b>🔒 Gemini 3.8 Flash TTS (Puck หลัก • v1beta)</b> + 3.8 Lite (สำรอง) และ <b>Gemini Flash</b> ยังใช้งานได้หรือไม่ + นับรอบวันนี้ + ลิงก์กราฟ Usage จริง',
        '• <b>🌐 Antigravity Web & VM:</b> ตรวจสถานะโมเดลที่เลือก, โควตาเครื่องมือในแชท, พื้นที่ดิสก์/RAM และลิงก์เช็กแถบ Quota บนหน้าเว็บ Antigravity',
        '',
        'แตะเลือกหัวข้อที่ต้องการตรวจสอบได้เลยครับ:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'projects') {
    const kb = new InlineKeyboard()
      .text('🎞 HyperFrames v10.0', 'menu:hyperframes')
      .text('🎬 Shortfilm Studio', 'menu:shortfilm')
      .row()
      .text('🛍 Affiliate Studio', 'menu:affiliate')
      .text('📊 TradingAgents', 'menu:trading')
      .row()
      .text('🧰 Video Toolkit (4 หมวด)', 'act:hyperframes:toolkit')
      .text('🤖 Telegram Bridge', 'act:bridge:tree')
      .row()
      .text('🧪 Test Repo', 'act:test:status')
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '📁 <b>โปรเจกต์ใน Workspace (/home/antigravity)</b>',
        '• <code>hyperframes-studio</code> — สารคดี สารคดี v9.0 Pro Engine ประวัติศาสตร์ v10.0 Sovereign Engine (🔒 Gemini 3.8 Flash TTS Puck (SDK v1beta ดิบคลีน) • ซับ faster-whisper • จบคำถามปลายเปิด)',
        '• <code>video-toolkit</code> — Remotion, Motion Canvas, Revideo, Manim, MoviePy, Editly',
        '• <code>thai-shortfilm-studio</code> — หนังสั้น AI 15 ฉาก (สาเหตุ→หักมุม→แนวทางแก้ไข)',
        '• <code>motion-infographic-affiliate</code> — คลิปขายสินค้า Affiliate 30 วิ (Output → Drive)',
        '• <code>TradingAgents</code> — วิเคราะห์หุ้น Multi-Agent',
        '• <code>antigravity-telegram-bridge</code> — สะพาน Telegram Bot',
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
      .text('🔋 เช็ก Quota API & Antigravity', 'menu:quota')
      .row()
      .text('🧠 เลือก Model', 'menu:model')
      .text('🟢 เช็กสถานะ', 'sys:status')
      .row()
      .text('🏓 ทดสอบ Ping', 'sys:ping')
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '⚙️ <b>สถานะระบบ (Direct Relay — @lucariooobot)</b>',
        '',
        `• <b>Antigravity Tier:</b> <code>${state.relayTier}</code>`,
        `• <b>Gemini API Model:</b> <code>${state.geminiModel}</code>`,
        '• <b>โหมดรอรับข้อความ:</b> <b>Direct Relay เฉพาะ @lucariooobot</b> (พักอัตโนมัติเมื่อเงียบครบ 20 นาที)',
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
      mark(state.geminiModel === 'gemini-3.8-flash', '✨ gemini-3.8-flash'),
      'model:gemini:gemini-3.8-flash',
    )
    .row()
    .text(
      mark(state.geminiModel === 'gemini-3.5-flash', '⚡ gemini-3.5-flash'),
      'model:gemini:gemini-3.5-flash',
    )
    .text(
      mark(state.geminiModel === 'gemini-3.5-flash-lite', '🪶 3.5-flash-lite'),
      'model:gemini:gemini-3.5-flash-lite',
    )
    .row()
    .text('⬅️ กลับเมนูหลัก', 'menu:main');

  return {
    text: [
      '🧠 <b>เลือก Model ที่ใช้งาน</b>',
      '',
      '<b>1) Antigravity Tier (โหมด Direct Relay — แถว 1–2):</b>',
      `• ปัจจุบัน: <code>${state.relayTier}</code>`,
      '  <i>(Default = โมเดลหลักของแชท, Pro/Flash/Flash Lite = เรียก subagent tier นั้นทำงานให้)</i>',
      '',
      '<b>2) Gemini API Model (Standby Daemon & TradingAgents — แถว 3–4):</b>',
      `• ปัจจุบัน: <code>${state.geminiModel}</code>`,
      '',
      'แตะปุ่มด้านล่างเพื่อเปลี่ยนได้ทันทีครับ:',
    ].join('\n'),
    reply_markup: kb,
  };
}

export function resolveActionPrompt(callbackData: string): string | null {
  if (callbackData.startsWith('act:trading:')) {
    const target = callbackData.slice('act:trading:'.length);
    if (target === 'list') {
      return 'แสดงรายการรายงานวิเคราะห์หุ้นทั้งหมดที่เคยรันไว้ใน /home/antigravity/TradingAgents/results พร้อมสรุปผลล่าสุด';
    }
    return `ใช้ TradingAgents วิเคราะห์หุ้น ${target} (ข้อมูลล่าสุด ภาษาไทย พร้อมแนบไฟล์ complete_report.html)`;
  }

  const map: Record<string, string> = {
    'act:affiliate:start':
      'พร้อมเริ่มโปรเจกต์ใหม่ด้วย skill motion-infographic-affiliate v2.9 (Output เก็บลง Google Drive โฟลเดอร์ 1DaX-ltIh5DHTt-qGrK3rRZxmdz-M5nXW) — แนะนำสั้นๆ ให้ผู้ใช้ส่งรูป/ข้อมูลสินค้าและเลือก YES VIDEO หรือ NO VIDEO',
    'act:affiliate:drive':
      'แสดงรายการไฟล์และโฟลเดอร์ Output ใน Google Drive โฟลเดอร์ motion-infographic-affiliate (ID: 1DaX-ltIh5DHTt-qGrK3rRZxmdz-M5nXW) พร้อมลิงก์เปิดดู',
    'act:affiliate:status':
      'ตรวจสอบไฟล์และสถานะ git ในโปรเจกต์ /home/antigravity/shc08032545/motion-infographic-affiliate',
    'act:shortfilm:new_idea':
      'ไอเดียเรื่องใหม่ (ใช้ skill thai-shortfilm-studio โครงสร้างข่าวจริง สาเหตุ → หักมุม → แนวทางแก้ไข)',
    'act:shortfilm:checklist':
      'แสดงสรุปรายการตอนทั้งหมดจาก /home/antigravity/shc08032545/thai-shortfilm-studio/EPISODE_CHECKLIST.md พร้อมสถานะการผลิตและลิงก์ Drive',
    'act:shortfilm:drive':
      'แสดงรายการโฟลเดอร์และไฟล์ทั้งหมดใน Google Drive โฟลเดอร์ thai-shortfilm-studio (ID: 1TZlFs9Xm-WFaql5vkyqUbdoEeTx5RwJj) พร้อมลิงก์เปิดดู',
    'act:shortfilm:status':
      'ตรวจสอบไฟล์และสถานะ git ในโปรเจกต์ /home/antigravity/shc08032545/thai-shortfilm-studio',
    'act:hyperframes:find_news':
      'ใช้สกิล hyperframes-studio v10.0 Sovereign Engine (v10_engine/ ครบทั้ง 7 ระบบ • ล็อกเสียง google-genai gemini-3.8-flash-tts Puck v1beta ดิบคลีน tempo=1.0 + ซิงก์ซับ faster-whisper + Prosody Choreography + Retention Physics) ค้นหาข่าวร้อน/ประเด็นสืบสวนจริงในไทยวันนี้ แล้วเสนอ 5 ไอเดียตอนใหม่พร้อม Hook A/B, มู้ด BGM, คำถามปลายเปิดปิดท้าย และหลักฐานชั้นต้นที่ดึงมาใช้ได้ (1:00–1:35 นาที) เพื่อให้ผู้ใช้เลือกทำต่อ',
    'act:hyperframes:untold_facts':
      'ใช้สกิล hyperframes-studio v10.0 Sovereign Engine (v10_engine/ ครบทั้ง 7 ระบบ • กล้อง 2.5D ไร้คัต + แผนที่ 3D เอียงกล้องโดรน + PDF Forensics + ล็อกเสียง 3.8 Puck ดิบคลีน) ค้นหา "เรื่องจริงที่คนไทยส่วนใหญ่ไม่เคยรู้ในประเทศไทย และยังไม่มีช่อง YouTube / TikTok / สารคดีไทยช่องไหนทำ" พร้อมเช็กเว็บ/YouTube คัดเรื่องซ้ำออก แล้วเสนอ 5 ไอเดียตอนใหม่พร้อม Hook A/B, แผนที่ 3D, คำถามปลายเปิด และ 2–3 ตัวเลขจำติดหัว (1:00–1:35 นาที) เพื่อให้ผู้ใช้เลือกทำต่อ',
    'act:hyperframes:history_ideas':
      'ใช้สกิล hyperframes-studio v10.0 โหมดสารคดีประวัติศาสตร์ (v10_engine/history_engine.py + map_3d_engine antique_parchment + Chronology Scrubber พ.ศ.↔ค.ศ. + 2.5D Parallax ภาพประวัติศาสตร์ + BGM chronicle/epic_history + ล็อกเสียง 3.8 Puck ดิบคลีน) ค้นหา 5 ไอเดีย "เรื่องจริงในประวัติศาสตร์ไทยและประวัติศาสตร์โลกที่คนส่วนใหญ่ไม่เคยรู้/ถูกเข้าใจผิด" (เช่น อยุธยา รัตนโกสินทร์ สงครามโลก หรือคดีประวัติศาสตร์) พร้อมปี พ.ศ./ค.ศ. ที่ตรวจสอบแล้ว, Hook A/B, หลักฐานจดหมายเหตุ/แผนที่โบราณ และคำถามปลายเปิดชวนคอมเมนต์ เพื่อให้ผู้ใช้เลือกสร้างต่อ',
    'act:hyperframes:history_new':
      'พร้อมสร้างสารคดีประวัติศาสตร์ตอนใหม่ด้วย hyperframes-studio v10.0 โหมด Historical Documentary Engine (9:16, 30fps, 1:00–1:35 นาที • ตรวจปี พ.ศ.↔ค.ศ. อัตโนมัติ, แถบ Chronology Scrubber, กล้อง 2.5D ไร้คัต, ภาพประวัติศาสตร์แยกชั้น 2.5D Parallax, แผนที่โบราณ 3D antique_parchment, เอกสารจดหมายเหตุไฮไลต์, เปรียบเทียบอดีต vs ปัจจุบัน, BGM chronicle/epic_history + เสียงล็อก 3.8 Puck ดิบคลีน + AI Vision Director QA) — ถามผู้ใช้สั้นๆ ให้พิมพ์หัวข้อประวัติศาสตร์หรือยุคที่อยากเล่าได้เลย',
    'act:hyperframes:new_vertical':
      'พร้อมสร้างตอนใหม่แนวตั้ง 9:16 ด้วยสกิล hyperframes-studio v10.0 Sovereign Engine (ครบทั้ง 7 ระบบใน v10_engine/: กล้อง 2.5D ไร้คัต Infinite Canvas + Waveform Prosody Choreography + แผนที่ 3D เอียงกล้องโดรน + Self-Healing AI Vision Director QA + Retention-Curve & Hook A/B + PDF Forensics + Historical Mode + เสียงล็อก 3.8 Puck ดิบคลีน + ซับ faster-whisper + ปก A/B + 5-Slide Carousel) — ถามผู้ใช้สั้นๆ ให้พิมพ์หัวข้อข่าว เรื่องลับ หรือเรื่องประวัติศาสตร์ที่อยากทำได้เลย',
    'act:hyperframes:new_landscape':
      'พร้อมสร้างตอนใหม่แนวนอน YouTube 16:9 ด้วยสกิล hyperframes-studio v10.0 Sovereign Engine (30fps, 1:00–1:35 นาที, กล้อง 2.5D ไร้คัต, แผนที่ 3D, Prosody Choreography, Vision Director QA, Broadcast Audio -14 LUFS) — ถามผู้ใช้สั้นๆ ให้พิมพ์หัวข้อที่ต้องการเล่าได้เลย',
    'act:hyperframes:embed_cover':
      'แสดงรายการไฟล์ MP4 ล่าสุดใน /home/antigravity/shc08032545/hyperframes-studio และถามผู้ใช้ว่าต้องการให้ใช้ v9_engine/hook_cover_lab.py สร้างปก A/B 9:16 (พร้อมตรวจกรอบ 3:4 Safe Zone) ฝังลงคลิปไหน + กล่อง 1-Tap Copy (Title + 5 Hashtags)',
    'act:hyperframes:carousel':
      'แสดงรายการตอนที่มีใน /home/antigravity/shc08032545/hyperframes-studio และถามผู้ใช้ว่าต้องการให้ใช้ v9_engine/carousel_gen.py แตกตอนไหนเป็นภาพ Editorial Carousel 5 สไลด์ (4:5 สำหรับ TikTok Photo / IG / FB) พร้อมส่งเข้า Telegram และ Google Drive',
    'act:hyperframes:upgrade_existing':
      'แสดงรายการตอนทั้งหมดใน /home/antigravity/shc08032545/hyperframes-studio พร้อมเวอร์ชัน ความยาว และสถานะ เพื่อถามผู้ใช้ว่าต้องการอัปเกรดตอนไหนเป็นมาตรฐาน v10.0 Sovereign Engine (กล้อง 2.5D ไร้คัต + Prosody Choreography + แผนที่ 3D + Vision Director QA + เสียงล็อก 3.8 Puck ดิบคลีน)',
    'act:hyperframes:tracker':
      'รัน python3 /home/antigravity/shc08032545/hyperframes-studio/v9_engine/episode_tracker.py summary แล้วสรุปตารางสถิติ EP.01 ถึงตอนล่าสุด (จำนวนตอน แยกตามสูตรเล่าเรื่อง ความยาวเฉลี่ย ยอดวิว/คอมเมนต์ที่มี) พร้อมบอกวิธีพิมพ์อัปเดตยอดวิวจริงของแต่ละตอนเพื่อวิเคราะห์สูตรที่ปังที่สุด',
    'act:hyperframes:list':
      'แสดงรายการโปรเจกต์และไฟล์วิดีโอ MP4 ทั้งหมดใน /home/antigravity/shc08032545/hyperframes-studio พร้อมความยาว ขนาดไฟล์ และสถานะล่าสุด',
    'act:hyperframes:drive':
      'แสดงรายการไฟล์วิดีโอ MP4 และรูปปกล่าสุดใน Google Drive โฟลเดอร์ hyperframes-studio (ID: 1d9Vucj7nlQ0Dygxd8pAWHqkcgRCPSEBz) พร้อมลิงก์เปิดดู',
    'act:hyperframes:toolkit':
      'สรุปเครื่องมือ Video Production Toolkit ทั้ง 4 หมวดที่ติดตั้งไว้ใน /home/antigravity/video-toolkit/README.md และระบบ v9_engine/ พร้อมสถานะพื้นที่ดิสก์คงเหลือ',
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
