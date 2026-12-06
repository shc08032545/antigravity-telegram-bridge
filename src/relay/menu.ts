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
  { command: 'hyperframes', description: '🎞 สารคดี v11.0' },
  { command: 'history', description: '🏛️ History AI 20 ฉาก' },
  { command: 'shortfilm', description: '🎬 หนังสั้น AI' },
  { command: 'affiliate', description: '🛍 คลิป Affiliate' },
  { command: 'quota', description: '🔋 เช็กโควตา API' },
  { command: 'status', description: '⚙️ สถานะ & ตั้งค่า' },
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
    .text('🎞 สารคดี v11.0', 'menu:hyperframes')
    .text('🏛️ History AI 20 ฉาก', 'menu:history_studio')
    .row()
    .text('🎬 หนังสั้น AI', 'menu:shortfilm')
    .text('🛍 Affiliate 30 วิ', 'menu:affiliate')
    .row()
    .text('📊 หุ้น & ข่าว', 'menu:market')
    .text('🔋 เช็กโควตา', 'menu:quota')
    .row()
    .text('☁️ Drive & ไฟล์', 'menu:tools')
    .text('⚙️ ตั้งค่า', 'menu:system');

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
      .text('🎬 สร้างตอนใหม่ v11', 'act:hyperframes:new_vertical')
      .row()
      .text('🖼️ ปก / สไลด์ / 16:9', 'menu:hf_extras')
      .text('📂 ไฟล์ & สถิติ', 'menu:hf_files')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🎞 <b>HyperFrames Studio v11.0 Apex Viral</b>',
        'เสียง <code>3.8 Puck</code> • ซับ <code>stable-ts</code> • 3D Parallax • MapLibre 3D',
        'ฟุตเทจใหม่ 100% (PHash v2.0) • ตัดไว 1.8–3.5 วิ • เกรดสีภาพยนตร์',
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
      .text('⚡ อัปเกรดคลิปเก่า → v11.0', 'act:hyperframes:upgrade_existing')
      .row()
      .text('⬅️ กลับ HyperFrames', 'menu:hyperframes');

    return {
      text: [
        '🖼️ <b>เครื่องมือเสริม HyperFrames v11.0</b>',
        'เลือกโหมดสร้างเพิ่ม ทำปก แตกสไลด์ หรืออัปเกรดตอนเก่า:',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'hf_files') {
    const kb = new InlineKeyboard()
      .text('📊 สถิติ EP Tracker', 'act:hyperframes:tracker')
      .text('🔋 โควตาเสียง', 'act:quota:google_ai_studio')
      .row()
      .text('📂 คลิปในเครื่อง', 'act:hyperframes:list')
      .text('☁️ ไฟล์ใน Drive', 'act:hyperframes:drive')
      .row()
      .text('🧪 ระบบ v11.0 & PHash', 'act:hyperframes:v11_health')
      .text('⬅️ กลับ HyperFrames', 'menu:hyperframes');

    return {
      text: [
        '📂 <b>ไฟล์ &amp; สถิติ HyperFrames v11.0</b>',
        'ดูรายการตอน สถิติยอดวิว ไฟล์ใน Drive หรือเช็กระบบ v11.0 + คลัง PHash:',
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

  if (section === 'affiliate') {
    const kb = new InlineKeyboard()
      .text('🎬 เริ่มทำคลิปสินค้าใหม่', 'act:affiliate:start')
      .row()
      .text('☁️ ไฟล์ใน Drive', 'act:affiliate:drive')
      .text('📁 ไฟล์ในเครื่อง', 'act:affiliate:status')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '🛍 <b>Affiliate Studio (30 วิ • 9:16)</b>',
        'ส่งรูปสินค้า + ชื่อ/จุดเด่นมาในแชทนี้ได้เลยครับ',
      ].join('\n'),
      reply_markup: kb,
    };
  }

  if (section === 'market') {
    const kb = new InlineKeyboard()
      .text('🚀 NVDA', 'act:trading:NVDA')
      .text('⚡ TSLA', 'act:trading:TSLA')
      .text('🇹🇭 PTT.BK', 'act:trading:PTT.BK')
      .row()
      .text('🇺🇸 หุ้นอเมริกา', 'act:news:us')
      .text('🇹🇭 ข่าวไทย', 'act:news:th')
      .text('🥇 ทองคำ', 'act:news:gold')
      .row()
      .text('📊 หุ้นอื่นเพิ่มเติม', 'menu:trading')
      .text('📂 รายงานที่รันไว้', 'act:trading:list')
      .row()
      .text('⬅️ กลับเมนูหลัก', 'menu:main');

    return {
      text: [
        '📊 <b>หุ้น &amp; ข่าววันนี้</b>',
        'เลือกหุ้น/ข่าว หรือพิมพ์ <code>/analyze ชื่อหุ้น</code> ได้เลยครับ:',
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
        '• <code>hyperframes-studio</code> (v11.0) • <code>history-ai-production-studio</code> (20 ฉาก)',
        '• <code>thai-shortfilm-studio</code> • <code>motion-infographic-affiliate</code>',
        '• <code>TradingAgents</code> • <code>antigravity-telegram-bridge</code>',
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
  if (callbackData.startsWith('act:trading:')) {
    const target = callbackData.slice('act:trading:'.length);
    if (target === 'list') {
      return 'แสดงรายการรายงานวิเคราะห์หุ้นทั้งหมดที่เคยรันไว้ใน /home/antigravity/TradingAgents/results พร้อมสรุปผลล่าสุด';
    }
    return `ใช้ TradingAgents วิเคราะห์หุ้น ${target} (ข้อมูลล่าสุด ภาษาไทย พร้อมแนบไฟล์ complete_report.html)`;
  }

  const map: Record<string, string> = {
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
      'ใช้สกิล hyperframes-studio v11.0 Apex Viral Cinema Engine (v11_engine/ ครบทั้ง 6 ระบบ: HyperFrames 0.10.15 + stable-ts & PyThaiNLP ตัดช็อตเร็ว 1.8–3.5 วิ + PHash Registry v2.0 ฟุตเทจใหม่ 100% + MapLibre GL JS 3D + Depth-Anything-V2-Small 3D Parallax + Cinema Color Grading • สูตรไวรัล EP.03 & EP.05 เต็มจอ 9:16 ซับล่าง-กลางจอ bottom:355px + Beat Drop 0.34s + ล็อกเสียง google-genai gemini-3.8-flash-tts Puck v1beta temp=1 tempo=1.0) ค้นหาข่าวร้อน/ประเด็นสืบสวนจริงในไทยวันนี้ แล้วเสนอ 5 ไอเดียตอนใหม่พร้อม 0–3 วิ Shock Hook, มู้ด BGM, คำถาม 2 ขั้วปิดท้าย และหลักฐานชั้นต้น (1:25–1:42 นาที) เพื่อให้ผู้ใช้เลือกทำต่อ',
    'act:hyperframes:untold_facts':
      'ใช้สกิล hyperframes-studio v11.0 Apex Viral Cinema Engine (v11_engine/ ครบทั้ง 6 ระบบ • ฟุตเทจใหม่ 100% PHash v2.0 + 3D Parallax + MapLibre 3D บินโดรน + ตัดไว 1.8–3.5 วิ + เกรดสีภาพยนตร์ + ล็อกเสียง 3.8 Puck ดิบคลีน) ค้นหา "เรื่องจริงที่คนไทยส่วนใหญ่ไม่เคยรู้ในประเทศไทย และยังไม่มีช่อง YouTube / TikTok / สารคดีไทยช่องไหนทำ" พร้อมเช็กเว็บ/YouTube คัดเรื่องซ้ำออก แล้วเสนอ 5 ไอเดียตอนใหม่พร้อม Shock Hook, แผนที่ 3D, คำถาม 2 ขั้ว และ 2–3 ตัวเลขจำติดหัว (1:25–1:42 นาที) เพื่อให้ผู้ใช้เลือกทำต่อ',
    'act:hyperframes:history_ideas':
      'ใช้สกิล hyperframes-studio v11.0 โหมดสารคดีประวัติศาสตร์ (v11_engine/ ครบ 6 ระบบ + Depth-Anything-V2 3D Parallax ภาพประวัติศาสตร์ + MapLibre 3D / antique_parchment + Cinema Color Grading historical_sepia + stable-ts ซิงก์คำระดับมิลลิวินาที + ล็อกเสียง 3.8 Puck ดิบคลีน) ค้นหา 5 ไอเดีย "เรื่องจริงในประวัติศาสตร์ไทยและประวัติศาสตร์โลกที่คนส่วนใหญ่ไม่เคยรู้/ถูกเข้าใจผิด" พร้อมปี พ.ศ./ค.ศ. ที่ตรวจสอบแล้ว, Shock Hook, หลักฐานจดหมายเหตุ/แผนที่ และคำถาม 2 ขั้วชวนคอมเมนต์ เพื่อให้ผู้ใช้เลือกสร้างต่อ',
    'act:hyperframes:history_new':
      'พร้อมสร้างสารคดีประวัติศาสตร์ตอนใหม่ด้วย hyperframes-studio v11.0 Apex Viral (9:16 เต็มจอ 100%, 30fps, 1:25–1:42 นาที • ครบ 6 ระบบ v11_engine/: HyperFrames 0.10.15, stable-ts + PyThaiNLP ตัดไว 1.8–3.5 วิ, PHash v2.0 ฟุตเทจใหม่ 100%, MapLibre 3D, Depth-Anything-V2 3D Parallax, Cinema Color Grading + ซับล่าง-กลางจอ bottom:355px + Beat Drop 0.34s + เสียงล็อก 3.8 Puck ดิบคลีน + Audio QC >= 9/10) — ถามผู้ใช้สั้นๆ ให้พิมพ์หัวข้อประวัติศาสตร์หรือยุคที่อยากเล่าได้เลย',
    'act:hyperframes:new_vertical':
      'พร้อมสร้างตอนใหม่แนวตั้ง 9:16 ด้วยสกิล hyperframes-studio v11.0 Apex Viral Cinema Engine (ครบทั้ง 6 ระบบใน v11_engine/: 1. HyperFrames 0.10.15 • 2. stable-ts + PyThaiNLP ซิงก์คำมิลลิวินาที + ตัดไว 1.8–3.5 วิ • 3. PySceneDetect + PHash Registry v2.0 บังคับฟุตเทจใหม่ 100% ห้ามซ้ำข้ามตอน • 4. MapLibre GL JS 3D บินโดรนจริง • 5. Depth-Anything-V2-Small 3D Parallax 30fps • 6. Cinema Color Grading • คงสูตรไวรัล EP.03 & EP.05 เต็มจอ 9:16 ซับล่าง-กลางจอ bottom:355px + Beat Drop 0.34s + ปก A/B + เสียงล็อก 3.8 Puck ดิบคลีน + Audio QC >= 9/10) — ถามผู้ใช้สั้นๆ ให้พิมพ์หัวข้อข่าว เรื่องลับ หรือเรื่องประวัติศาสตร์ที่อยากทำได้เลย',
    'act:hyperframes:new_landscape':
      'พร้อมสร้างตอนใหม่แนวนอน YouTube 16:9 ด้วยสกิล hyperframes-studio v11.0 Apex Viral Cinema Engine (30fps, ครบ 6 ระบบ v11_engine/: HyperFrames 0.10.15, stable-ts + PyThaiNLP, PHash v2.0 ฟุตเทจใหม่ 100%, MapLibre 3D, Depth-Anything-V2 3D Parallax, Cinema Color Grading, Broadcast Audio -14 LUFS + เสียงล็อก 3.8 Puck) — ถามผู้ใช้สั้นๆ ให้พิมพ์หัวข้อที่ต้องการเล่าได้เลย',
    'act:hyperframes:embed_cover':
      'แสดงรายการไฟล์ MP4 ล่าสุดใน /home/antigravity/shc08032545/hyperframes-studio และถามผู้ใช้ว่าต้องการให้ใช้ v9_engine/hook_cover_lab.py สร้างปก A/B 9:16 (พร้อมตรวจกรอบ 3:4 Safe Zone) ฝังลงคลิปไหน + กล่อง 1-Tap Copy (Title + 5 Hashtags)',
    'act:hyperframes:carousel':
      'แสดงรายการตอนที่มีใน /home/antigravity/shc08032545/hyperframes-studio และถามผู้ใช้ว่าต้องการให้ใช้ v9_engine/carousel_gen.py แตกตอนไหนเป็นภาพ Editorial Carousel 5 สไลด์ (4:5 สำหรับ TikTok Photo / IG / FB) พร้อมส่งเข้า Telegram และ Google Drive',
    'act:hyperframes:upgrade_existing':
      'แสดงรายการตอนทั้งหมดใน /home/antigravity/shc08032545/hyperframes-studio พร้อมเวอร์ชัน ความยาว และสถานะ เพื่อถามผู้ใช้ว่าต้องการอัปเกรดตอนไหนเป็นมาตรฐาน v11.0 Apex Viral Cinema Engine (stable-ts ตัดไว 1.8–3.5 วิ + ฟุตเทจใหม่ 100% PHash v2.0 + Depth-Anything-V2 3D Parallax + MapLibre 3D + Cinema Color Grading + ซับล่าง-กลางจอ bottom:355px + เสียงล็อก 3.8 Puck ดิบคลีน)',
    'act:hyperframes:tracker':
      'รัน python3 /home/antigravity/shc08032545/hyperframes-studio/v9_engine/episode_tracker.py summary แล้วสรุปตารางสถิติ EP.01 ถึงตอนล่าสุด (จำนวนตอน แยกตามสูตรเล่าเรื่อง ความยาวเฉลี่ย ยอดวิว/คอมเมนต์ที่มี) พร้อมบอกวิธีพิมพ์อัปเดตยอดวิวจริงของแต่ละตอนเพื่อวิเคราะห์สูตรที่ปังที่สุด',
    'act:hyperframes:list':
      'แสดงรายการโปรเจกต์และไฟล์วิดีโอ MP4 ทั้งหมดใน /home/antigravity/shc08032545/hyperframes-studio พร้อมความยาว ขนาดไฟล์ และสถานะล่าสุด',
    'act:hyperframes:drive':
      'แสดงรายการไฟล์วิดีโอ MP4 และรูปปกล่าสุดใน Google Drive โฟลเดอร์ hyperframes-studio (ID: 1d9Vucj7nlQ0Dygxd8pAWHqkcgRCPSEBz) พร้อมลิงก์เปิดดู',
    'act:hyperframes:v11_health':
      'ตรวจสอบสถานะระบบ HyperFrames Studio v11.0 ทั้ง 6 ระบบใน /home/antigravity/shc08032545/hyperframes-studio/v11_engine/ (เวอร์ชัน hyperframes CLI, stable-ts + PyThaiNLP, จำนวนไฟล์ใน USED_MEDIA_REGISTRY.json v2.0 SHA-256 + PHash, MapLibre 3D, Depth-Anything-V2-Small cache, Cinema Color Grading) พร้อมพื้นที่ดิสก์คงเหลือ แล้วสรุปเป็นภาษาไทยแบบกระชับ',
    'act:hyperframes:toolkit':
      'สรุปเครื่องมือ Video Production Toolkit ทั้ง 4 หมวดที่ติดตั้งไว้ใน /home/antigravity/video-toolkit/README.md และระบบ v11_engine/ (6 ระบบอัปเกรด) + v10_engine/ + v9_engine/ พร้อมสถานะพื้นที่ดิสก์คงเหลือ',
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
