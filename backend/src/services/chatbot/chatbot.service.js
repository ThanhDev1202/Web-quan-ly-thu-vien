// AI Chatbot Service:
// Pre-LLM Guardrails (Profanity/Addressing Filter + FAQ Offloader)
// -> Local Ollama LLM with Function Calling strictly scoped to (books, authors, book_authors, categories)

const fs = require('fs');
const path = require('path');
const {
  normalizeAscii,
  checkProfanityAndAddressing,
  matchFaq,
  DEFAULT_BANNED_WORDS,
  DEFAULT_FAQS,
} = require('./filter.service');
const {
  ALLOWED_TABLES,
  TOOL_DEFINITIONS,
  executeTool,
  getToolsMetadata,
} = require('./tools.service');

const OLLAMA_URL = (process.env.OLLAMA_URL || 'http://localhost:11434').replace(/\/$/, '');
const CHAT_MODEL = process.env.CHAT_MODEL || 'qwen3.5:0.8b';
const OLLAMA_TIMEOUT_MS = parseInt(process.env.OLLAMA_TIMEOUT_MS || '60000', 10);
const MAX_TOOL_ROUNDS = 3;
const MAX_CALLS_PER_ROUND = 4;
const MAX_HISTORY_MESSAGES = 6;

const DATA_DIR = path.join(__dirname, '../../../data');
const STATE_FILE = path.join(DATA_DIR, 'chatbot-state.json');
const CONFIG_FILE = path.join(DATA_DIR, 'chatbot-config.json');
const THEME_FILE = path.join(DATA_DIR, 'theme-settings.json');
const LEGACY_RAG_STATE = path.join(__dirname, '../../../rag-state.json');

const state = {
  enabled: true,
  lastActiveAt: null,
  lastError: null,
};

function cloneDefaultFaqs() {
  return DEFAULT_FAQS.map((f) => ({
    id: f.id,
    title: f.title,
    keywords: [...f.keywords],
    reply: f.reply,
  }));
}

const config = {
  profanityFilterEnabled: true,
  faqEnabled: true,
  bannedWords: [...DEFAULT_BANNED_WORDS],
  faqs: cloneDefaultFaqs(),
};

function ensureDataDir() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch { /* ignore */ }
}

function loadPersisted() {
  try {
    const saved = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    if (typeof saved.enabled === 'boolean') state.enabled = saved.enabled;
    if (saved.lastActiveAt) state.lastActiveAt = saved.lastActiveAt;
  } catch {
    // Migrate enabled flag from legacy rag-state.json if present
    try {
      const legacy = JSON.parse(fs.readFileSync(LEGACY_RAG_STATE, 'utf8'));
      if (typeof legacy.enabled === 'boolean') state.enabled = legacy.enabled;
    } catch { /* first run */ }
  }

  try {
    const savedCfg = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    if (typeof savedCfg.profanityFilterEnabled === 'boolean') {
      config.profanityFilterEnabled = savedCfg.profanityFilterEnabled;
    }
    if (typeof savedCfg.faqEnabled === 'boolean') {
      config.faqEnabled = savedCfg.faqEnabled;
    }
    if (Array.isArray(savedCfg.bannedWords)) {
      config.bannedWords = savedCfg.bannedWords
        .map((w) => String(w || '').trim())
        .filter(Boolean)
        .slice(0, 500);
    } else if (Array.isArray(savedCfg.customBannedWords) && savedCfg.customBannedWords.length > 0) {
      config.bannedWords = Array.from(
        new Set([...DEFAULT_BANNED_WORDS, ...savedCfg.customBannedWords.map((w) => String(w || '').trim()).filter(Boolean)])
      ).slice(0, 500);
    }

    if (Array.isArray(savedCfg.faqs)) {
      config.faqs = savedCfg.faqs
        .filter((f) => f && f.reply)
        .slice(0, 150);
    } else if (Array.isArray(savedCfg.customFaqs) && savedCfg.customFaqs.length > 0) {
      config.faqs = [...savedCfg.customFaqs.filter((f) => f && f.reply), ...cloneDefaultFaqs()].slice(0, 150);
    }
  } catch { /* first run */ }
}

function persistState() {
  ensureDataDir();
  try {
    fs.writeFileSync(
      STATE_FILE,
      JSON.stringify(
        {
          enabled: state.enabled,
          lastActiveAt: state.lastActiveAt,
        },
        null,
        2
      )
    );
  } catch { /* ignore */ }
}

function persistConfig() {
  ensureDataDir();
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
  } catch { /* ignore */ }
}

loadPersisted();

// ---------------------------------------------------------------------------
// Library Profile, System Prompts & Deterministic Intent Router
// ---------------------------------------------------------------------------

function getLibraryProfile() {
  let siteName = 'Smart Library';
  try {
    const theme = JSON.parse(fs.readFileSync(THEME_FILE, 'utf8'));
    if (theme && typeof theme.siteName === 'string' && theme.siteName.trim()) {
      siteName = theme.siteName.trim();
    }
  } catch { /* use default */ }

  return {
    siteName,
    openingHours: 'Thứ 2 – Thứ 7 (07:30 – 20:00), nghỉ Chủ nhật',
    onlineSupport: '24/7 qua hệ thống tra cứu trực tuyến',
    roles: 'Độc giả, Thủ thư và Quản trị viên',
    features:
      'Tra cứu sách theo tiêu đề/tác giả/thể loại/ISBN/NXB; đọc thử & tải tài liệu PDF/EPUB trực tuyến; đăng ký mượn-trả sách và theo dõi hạn trả; xem thông báo chung và gửi phản ánh tới thủ thư.',
  };
}

function buildSystemPrompt(profile) {
  return [
    `Bạn là Trợ lý AI của hệ thống thư viện số ${profile.siteName}.`,
    'Thông tin cơ bản về thư viện:',
    `- Tên hệ thống: ${profile.siteName}`,
    `- Giờ mở cửa tại quầy: ${profile.openingHours}`,
    `- Hỗ trợ trực tuyến: ${profile.onlineSupport}`,
    `- Đối tượng phục vụ: ${profile.roles}`,
    `- Chức năng chính: ${profile.features}`,
    '',
    'Quy tắc bắt buộc:',
    '1. Luôn trả lời bằng tiếng Việt lịch sự, thân thiện, ngắn gọn và rõ ràng (xưng "tôi", gọi người dùng là "bạn").',
    '2. Khi người dùng hỏi về sách, tác giả, thể loại, ISBN, nhà xuất bản, năm xuất bản hoặc thống kê kho sách: BẮT BUỘC gọi công cụ (function calling) tương ứng để lấy dữ liệu thực tế từ cơ sở dữ liệu.',
    '3. TUYỆT ĐỐI KHÔNG tự bịa đặt danh sách thể loại, tên sách, tác giả, ISBN hay con số không có trong kết quả công cụ. Nếu CSDL không có dữ liệu, hãy nói rõ thư viện hiện chưa có thông tin đó.',
    '4. Nếu câu hỏi của người dùng còn mơ hồ, quá ngắn, thiếu thông tin hoặc chưa rõ ý (ví dụ: không rõ muốn tìm sách theo tên, tác giả hay thể loại, hoặc có nhiều cách hiểu): hãy lịch sự HỎI LẠI người dùng để làm rõ nhu cầu trước khi trả lời hoặc tra cứu.',
    '5. Phạm vi dữ liệu CSDL được phép tra cứu CHỈ gồm: sách (books), tác giả (authors), liên kết sách-tác giả (book_authors) và thể loại (categories). Nếu người dùng hỏi thông tin tài khoản, mật khẩu, nhật ký hệ thống hoặc lịch sử mượn của người khác, hãy lịch sự từ chối.',
    '6. Với giao tiếp thông thường hoặc câu hỏi chung về thư viện (giờ mở cửa, các tab chức năng, tính năng hệ thống...), hãy trả lời dựa trên phần "Thông tin cơ bản về thư viện" ở trên.',
  ].join('\n');
}

function buildPromptToolsSystemPrompt(profile) {
  const toolSpec = TOOL_DEFINITIONS.map((t) => {
    const props = t.function.parameters?.properties || {};
    const argDesc = Object.entries(props)
      .map(([k, v]) => `"${k}": ${v.type} (${v.description})`)
      .join(', ');
    return `- ${t.function.name}({ ${argDesc} }): ${t.function.description}`;
  }).join('\n');

  return [
    buildSystemPrompt(profile),
    '',
    'Khi cần tra cứu CSDL thư viện, hãy trả về DUY NHẤT một khối JSON hợp lệ theo định dạng sau (không thêm văn bản khác):',
    '{"tool": "<tên_hàm>", "arguments": { ... }}',
    'Danh sách hàm được phép gọi:',
    toolSpec,
  ].join('\n');
}

// Clean extracted Vietnamese entity phrase (strip trailing question words & punctuation)
function cleanExtractedEntity(raw) {
  return String(raw || '')
    .replace(/[?!.,;:"'()[\]]+/g, ' ')
    .replace(/\b(trong thư viện|của thư viện|ở thư viện|hiện có|hiện tại|không|ko|k|ạ|nhé|nha|giúp tôi|giúp mình|cho tôi|cho mình|với|đi|nào|gì)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Deterministic Intent Router for clear DB catalog queries:
// Guarantees real MySQL lookup even on small local Ollama models (e.g. 0.8B) so they never hallucinate.
function detectDirectToolCall(question) {
  const raw = String(question || '').trim();
  const ascii = normalizeAscii(raw);
  if (!ascii) return null;

  // 1. Direct ISBN lookup
  const isbnMatch = raw.match(/(?:isbn[:\s-]*)?((?:97[89][-\s]?)?\d{1,5}[-\s]?\d{1,7}[-\s]?\d{1,7}[-\s]?[\dX])/i);
  if (isbnMatch && (ascii.includes('isbn') || isbnMatch[1].replace(/[-\s]/g, '').length >= 10)) {
    return { name: 'get_book_detail', arguments: { isbn: isbnMatch[1].trim() } };
  }

  // 2. Catalog statistics (counts / overview / newest books)
  if (
    /\b(bao nhieu sach|bao nhieu cuon|bao nhieu dau sach|tong so sach|so luong sach|bao nhieu tac gia|tong so tac gia|thong ke thu vien|thong ke sach|thong ke kho sach|sach moi nhat|sach moi nhap)\b/.test(ascii)
  ) {
    return { name: 'get_catalog_stats', arguments: {} };
  }

  // 3. List categories ("các loại sách có trong thư viện", "có những thể loại nào", "danh sách thể loại")
  if (
    /\b(the loai|loai sach|danh muc sach|phan loai sach|nhom sach|chu de sach)\b/.test(ascii) &&
    !/\b(tim sach the loai|sach thuoc the loai|sach the loai)\s+\S+/.test(ascii)
  ) {
    return { name: 'list_categories', arguments: {} };
  }

  // 4. Books by a specific category ("tìm sách thể loại X", "sách thuộc thể loại X")
  const catBookMatch = raw.match(/(?:tìm\s+)?sách\s+(?:thuộc\s+)?(?:thể\s+loại|loại)\s+(.+)$/i);
  if (catBookMatch) {
    const catName = cleanExtractedEntity(catBookMatch[1]);
    if (catName && !/^(nào|gì|có|hiện)$/i.test(catName)) {
      return { name: 'search_books', arguments: { categoryName: catName } };
    }
    return { name: 'list_categories', arguments: {} };
  }

  // 5. Books by a specific author ("sách của tác giả X", "tác phẩm của X", "sách của X", "X viết sách gì")
  const authorBooksPatterns = [
    /(?:tìm\s+)?(?:các\s+)?(?:cuốn\s+|quyển\s+)?(?:sách|tác\s+phẩm)\s+(?:của|do)\s+(?:tác\s+giả|nhà\s+văn)\s+(.+)$/i,
    /(?:tìm\s+)?(?:các\s+)?(?:cuốn\s+|quyển\s+)?(?:sách|tác\s+phẩm)\s+của\s+(.+)$/i,
    /(?:tác\s+giả|nhà\s+văn)\s+(.+?)\s+(?:có\s+)?(?:viết|sáng\s+tác)\s+(?:những\s+)?(?:sách|tác\s+phẩm)/i,
  ];
  for (const re of authorBooksPatterns) {
    const m = raw.match(re);
    if (m) {
      const authorName = cleanExtractedEntity(m[1]);
      if (authorName && authorName.length >= 2 && !/^(thư viện|hệ thống|tôi|mình|bạn)$/i.test(authorName)) {
        return { name: 'get_books_by_author', arguments: { authorName } };
      }
    }
  }

  // 6. List or search authors ("danh sách tác giả", "có những tác giả nào", "tìm tác giả X")
  if (/\b(danh sach tac gia|cac tac gia|nhung tac gia nao|co tac gia nao|liet ke tac gia)\b/.test(ascii)) {
    return { name: 'search_authors', arguments: { limit: 15 } };
  }
  const searchAuthorMatch = raw.match(/(?:tìm|tra\s+cứu|thông\s+tin|tiểu\s+sử)\s+(?:về\s+)?tác\s+giả\s+(.+)$/i);
  if (searchAuthorMatch) {
    const kw = cleanExtractedEntity(searchAuthorMatch[1]);
    return { name: 'search_authors', arguments: kw ? { keyword: kw } : { limit: 15 } };
  }

  // 7. Direct book listing ("thư viện có những sách gì", "danh sách sách")
  if (/\b(danh sach sach|co nhung sach gi|co nhung cuon sach nao|co sach gi|cac cuon sach|cac dau sach|liet ke sach)\b/.test(ascii)) {
    return { name: 'search_books', arguments: { limit: 10 } };
  }

  // 8. Direct book search by keyword ("tìm sách X", "sách về X", "có cuốn X không", "thông tin sách X")
  const bookSearchPatterns = [
    /(?:tìm|tra\s+cứu|kiếm|gợi\s+ý)\s+(?:giúp\s+(?:tôi|mình)\s+)?(?:cuốn\s+|quyển\s+)?sách\s+(?:về\s+|có\s+tên\s+|tên\s+)?(.+)$/i,
    /(?:thư\s+viện\s+)?có\s+(?:cuốn\s+|quyển\s+)?sách\s+(.+?)(?:\s+không|\s+ko|\?|$)/i,
    /(?:thông\s+tin|chi\s+tiết|mô\s+tả)\s+(?:về\s+)?(?:cuốn\s+|quyển\s+)?sách\s+(.+)$/i,
    /^sách\s+về\s+(.+)$/i,
  ];
  for (const re of bookSearchPatterns) {
    const m = raw.match(re);
    if (m) {
      const kw = cleanExtractedEntity(m[1]);
      if (kw && kw.length >= 2 && !/^(nào|gì|theo tác giả|theo thể loại)$/i.test(kw)) {
        return { name: 'search_books', arguments: { keyword: kw } };
      }
    }
  }

  return null;
}

function isToolResultEmpty(toolName, data) {
  if (!data || typeof data !== 'object') return true;
  if (data.found === false) return true;
  if (toolName === 'list_categories') return !Array.isArray(data.categories) || data.categories.length === 0;
  if (toolName === 'search_books' || toolName === 'get_books_by_author') return !Array.isArray(data.books) || data.books.length === 0;
  if (toolName === 'search_authors') return !Array.isArray(data.authors) || data.authors.length === 0;
  return false;
}

function formatGroundedToolReply(toolName, data, profile) {
  const libName = profile?.siteName || 'Smart Library';
  if (!data || typeof data !== 'object') {
    return `Hiện tại chưa tìm thấy dữ liệu phù hợp trong cơ sở dữ liệu của ${libName}.`;
  }

  if (toolName === 'list_categories') {
    const cats = data.categories || [];
    if (cats.length === 0) {
      return `Hiện tại cơ sở dữ liệu của ${libName} chưa có thể loại sách nào được tạo.`;
    }
    const lines = cats.map((c, i) => {
      const desc = c.description ? ` — ${c.description}` : '';
      const sample = c.sampleBooks?.length ? ` (VD: ${c.sampleBooks.join(', ')})` : '';
      return `${i + 1}. ${c.name} (${c.bookCount} đầu sách)${desc}${sample}`;
    });
    return `Hiện tại ${libName} có ${cats.length} thể loại sách trong cơ sở dữ liệu:\n${lines.join('\n')}\n\nBạn muốn tôi tìm sách thuộc thể loại nào?`;
  }

  if (toolName === 'get_catalog_stats') {
    const lines = [
      `Thống kê danh mục hiện tại của ${libName}:`,
      `• Tổng số đầu sách: ${data.totalBooks ?? 0}`,
      `• Tổng số tác giả: ${data.totalAuthors ?? 0}`,
      `• Tổng số thể loại: ${data.totalCategories ?? 0}`,
    ];
    if (Array.isArray(data.topCategories) && data.topCategories.length > 0) {
      lines.push(
        `\nCác thể loại hiện có:\n${data.topCategories
          .map((c, i) => `${i + 1}. ${c.name} (${c.bookCount} đầu sách)`)
          .join('\n')}`
      );
    }
    if (Array.isArray(data.latestBooks) && data.latestBooks.length > 0) {
      lines.push(
        `\nMột số đầu sách mới nhất:\n${data.latestBooks
          .map((b, i) => {
            const authors = b.authors?.length ? ` — ${b.authors.join(', ')}` : '';
            const cat = b.category ? ` [${b.category}]` : '';
            return `${i + 1}. ${b.title}${authors}${cat}`;
          })
          .join('\n')}`
      );
    }
    return lines.join('\n');
  }

  if (toolName === 'get_books_by_author') {
    if (data.found === false) {
      return data.message || `Không tìm thấy tác giả phù hợp trong cơ sở dữ liệu của ${libName}.`;
    }
    const authors = data.authors || [];
    const books = data.books || [];
    const authorHeader = authors
      .map((a) => `• ${a.name}${a.biography ? `: ${a.biography}` : ''}`)
      .join('\n');

    if (books.length === 0) {
      return `Tìm thấy tác giả trong ${libName}:\n${authorHeader}\n\nHiện chưa có đầu sách nào của tác giả này trong thư viện.`;
    }
    const bookLines = books.map((b, i) => {
      const cat = b.category ? ` [${b.category}]` : '';
      const year = b.publicationYear ? ` (${b.publicationYear})` : '';
      return `${i + 1}. ${b.title}${year}${cat}`;
    });
    return `Tác giả trong ${libName}:\n${authorHeader}\n\nDanh sách sách hiện có (${books.length} cuốn):\n${bookLines.join('\n')}`;
  }

  if (toolName === 'search_authors') {
    const authors = data.authors || [];
    if (authors.length === 0) {
      return `Không tìm thấy tác giả nào phù hợp trong cơ sở dữ liệu của ${libName}.`;
    }
    const lines = authors.map((a, i) => {
      const sample = a.books?.length ? ` — Sách: ${a.books.map((b) => b.title).join(', ')}` : '';
      return `${i + 1}. ${a.name} (${a.bookCount ?? 0} đầu sách)${sample}`;
    });
    return `Danh sách tác giả tìm thấy trong ${libName} (${authors.length} tác giả):\n${lines.join('\n')}`;
  }

  if (toolName === 'get_book_detail') {
    if (data.found === false || !data.book) {
      return data.message || `Không tìm thấy cuốn sách phù hợp trong cơ sở dữ liệu của ${libName}.`;
    }
    const b = data.book;
    const authors = (b.authors || []).map((a) => a.name).join(', ') || 'Chưa cập nhật';
    return [
      `Thông tin chi tiết sách "${b.title}":`,
      `• Tác giả: ${authors}`,
      `• Thể loại: ${b.category?.name || 'Chưa phân loại'}`,
      `• Nhà xuất bản: ${b.publisher || 'Chưa cập nhật'}`,
      `• Năm xuất bản: ${b.publicationYear || 'Chưa cập nhật'}`,
      `• Mã ISBN: ${b.isbn || 'Chưa cập nhật'}`,
      b.description ? `• Mô tả: ${b.description}` : null,
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (toolName === 'search_books') {
    const books = data.books || [];
    if (books.length === 0) {
      return `Hiện không tìm thấy cuốn sách nào phù hợp với yêu cầu của bạn trong cơ sở dữ liệu của ${libName}.`;
    }
    const lines = books.map((b, i) => {
      const authors = b.authors?.length ? ` — Tác giả: ${b.authors.join(', ')}` : '';
      const cat = b.category ? ` [${b.category}]` : '';
      const year = b.publicationYear ? ` (${b.publicationYear})` : '';
      return `${i + 1}. ${b.title}${year}${authors}${cat}`;
    });
    return `Tìm thấy ${books.length} cuốn sách trong ${libName}:\n${lines.join('\n')}`;
  }

  return buildFallbackSummaryFromTools([{ ok: true, data }]);
}

function stripThinkingTags(text) {
  return String(text || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();
}

function sanitizeHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-MAX_HISTORY_MESSAGES)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 400),
    }))
    .filter((m) => m.content.length > 0);
}

// Detect if a small LLM emitted a JSON tool call inside plain text content
function extractInlineToolCall(content) {
  const cleaned = stripThinkingTags(content);
  if (!cleaned) return null;

  // Try fenced ```json ... ``` or raw JSON object
  const fenceMatch = cleaned.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/i);
  const candidate = fenceMatch ? fenceMatch[1] : (cleaned.startsWith('{') && cleaned.endsWith('}') ? cleaned : null);
  if (!candidate) return null;

  try {
    const parsed = JSON.parse(candidate);
    const name = parsed.tool || parsed.name || parsed.function?.name;
    const args = parsed.arguments || parsed.args || parsed.parameters || parsed.function?.arguments || {};
    if (typeof name === 'string' && TOOL_DEFINITIONS.some((t) => t.function.name === name)) {
      return { name, arguments: args };
    }
  } catch { /* not a JSON tool call */ }
  return null;
}

function dedupeSources(sources) {
  const map = new Map();
  for (const s of sources) {
    if (!s || !s.bookId) continue;
    if (!map.has(s.bookId)) {
      map.set(s.bookId, s);
    }
  }
  return Array.from(map.values()).slice(0, 8);
}

function buildFallbackSummaryFromTools(executedTools) {
  const last = executedTools[executedTools.length - 1];
  if (!last || !last.ok || !last.data) {
    return 'Xin lỗi, tôi chưa tìm thấy thông tin phù hợp trong thư viện.';
  }
  const d = last.data;
  if (Array.isArray(d.books)) {
    if (d.books.length === 0) return 'Hiện thư viện chưa tìm thấy cuốn sách nào phù hợp với yêu cầu của bạn.';
    const lines = d.books.map((b, i) => {
      const authors = b.authors?.length ? ` — Tác giả: ${b.authors.join(', ')}` : '';
      const cat = b.category ? ` (${b.category})` : '';
      return `${i + 1}. ${b.title}${authors}${cat}`;
    });
    return `Tôi tìm thấy ${d.books.length} cuốn sách phù hợp trong thư viện:\n${lines.join('\n')}`;
  }
  if (d.book) {
    const b = d.book;
    const authors = (b.authors || []).map((a) => a.name).join(', ') || 'Chưa rõ';
    return `Thông tin sách "${b.title}":\n• Tác giả: ${authors}\n• Thể loại: ${b.category?.name || 'Chưa rõ'}\n• NXB: ${b.publisher || 'Chưa rõ'} (${b.publicationYear || 'Chưa rõ'})\n• ISBN: ${b.isbn || 'Chưa rõ'}${b.description ? `\n• Mô tả: ${b.description}` : ''}`;
  }
  if (Array.isArray(d.authors)) {
    if (d.authors.length === 0) return 'Không tìm thấy tác giả phù hợp trong thư viện.';
    const lines = d.authors.map((a, i) => `${i + 1}. ${a.name} (${a.bookCount ?? 0} cuốn sách)`);
    return `Tôi tìm thấy ${d.authors.length} tác giả:\n${lines.join('\n')}`;
  }
  if (Array.isArray(d.categories)) {
    if (d.categories.length === 0) return 'Hiện chưa có thể loại sách nào trong thư viện.';
    const lines = d.categories.map((c, i) => `${i + 1}. ${c.name} (${c.bookCount} đầu sách)`);
    return `Thư viện hiện có ${d.categories.length} thể loại:\n${lines.join('\n')}`;
  }
  if (typeof d.totalBooks === 'number') {
    return `Thư viện hiện có tổng cộng ${d.totalBooks} đầu sách, ${d.totalAuthors} tác giả và ${d.totalCategories} thể loại.`;
  }
  return 'Đã hoàn tất tra cứu nhưng chưa tạo được câu trả lời chi tiết.';
}

// ---------------------------------------------------------------------------
// Ollama HTTP Client
// ---------------------------------------------------------------------------

async function ollamaRequest(endpoint, options = {}, timeoutMs = OLLAMA_TIMEOUT_MS) {
  let res;
  try {
    res = await fetch(`${OLLAMA_URL}${endpoint}`, {
      ...options,
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
  } catch (err) {
    const e = new Error(
      `Không thể kết nối tới máy chủ Ollama (${OLLAMA_URL}). Vui lòng kiểm tra dịch vụ Ollama đã khởi động chưa.`
    );
    e.statusCode = 503;
    e.cause = err;
    throw e;
  }

  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    const detail = data?.error || text.slice(0, 300) || `HTTP ${res.status}`;
    const e = new Error(detail);
    e.statusCode = res.status >= 400 && res.status < 500 ? res.status : 502;
    e.ollamaError = detail;
    throw e;
  }

  return data;
}

async function callOllamaChat(messages, useNativeTools = true) {
  const isThinkingModel = /(qwen3|deepseek-r1|qwq)/i.test(CHAT_MODEL);
  const buildPayload = (includeThink) => {
    const payload = {
      model: CHAT_MODEL,
      stream: false,
      options: { temperature: 0.2 },
      messages,
    };
    if (includeThink) {
      payload.think = false;
    }
    if (useNativeTools) {
      payload.tools = TOOL_DEFINITIONS;
    }
    return payload;
  };

  try {
    return await ollamaRequest('/api/chat', {
      method: 'POST',
      body: JSON.stringify(buildPayload(isThinkingModel)),
    });
  } catch (err) {
    const errMsg = String(err.ollamaError || err.message || '').toLowerCase();
    if (isThinkingModel && errMsg.includes('think')) {
      return ollamaRequest('/api/chat', {
        method: 'POST',
        body: JSON.stringify(buildPayload(false)),
      });
    }
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Main Chat Pipeline (Filter -> FAQ -> Ollama Function Calling)
// ---------------------------------------------------------------------------

async function runOllamaWithTools(question, history, profile) {
  const sanitizedHistory = sanitizeHistory(history);
  let useNativeTools = true;
  let messages = [
    { role: 'system', content: buildSystemPrompt(profile) },
    ...sanitizedHistory,
    { role: 'user', content: question },
  ];

  const collectedSources = [];
  const executedTools = [];

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round += 1) {
    let response;
    try {
      response = await callOllamaChat(messages, useNativeTools && round < MAX_TOOL_ROUNDS);
    } catch (err) {
      // Automatic fallback if selected local Ollama model doesn't support native `tools`
      const errMsg = String(err.ollamaError || err.message || '').toLowerCase();
      if (useNativeTools && errMsg.includes('does not support tools')) {
        useNativeTools = false;
        messages = [
          { role: 'system', content: buildPromptToolsSystemPrompt(profile) },
          ...sanitizedHistory,
          { role: 'user', content: question },
        ];
        response = await callOllamaChat(messages, false);
      } else {
        throw err;
      }
    }

    const assistantMsg = response.message || {};
    const rawContent = assistantMsg.content || '';
    const nativeCalls = Array.isArray(assistantMsg.tool_calls) ? assistantMsg.tool_calls : [];

    // Determine tool calls (native or inline JSON fallback)
    let pendingCalls = [];
    if (nativeCalls.length > 0 && round < MAX_TOOL_ROUNDS) {
      pendingCalls = nativeCalls.slice(0, MAX_CALLS_PER_ROUND).map((tc) => ({
        name: tc.function?.name,
        arguments: tc.function?.arguments || {},
      }));
    } else if (round < MAX_TOOL_ROUNDS) {
      const inlineCall = extractInlineToolCall(rawContent);
      if (inlineCall) {
        pendingCalls = [inlineCall];
      }
    }

    // No tool call requested -> final conversational/synthesized reply
    if (pendingCalls.length === 0) {
      const finalText = stripThinkingTags(rawContent) || buildFallbackSummaryFromTools(executedTools);
      return {
        reply: finalText,
        mode: executedTools.length > 0 ? 'function_calling' : 'llm_chat',
        sources: dedupeSources(collectedSources),
        toolCalls: executedTools.map((t) => ({ name: t.name, args: t.args, ok: t.ok })),
      };
    }

    // Append assistant turn before feeding tool results back
    messages.push(
      nativeCalls.length > 0
        ? { role: 'assistant', content: rawContent, tool_calls: nativeCalls.slice(0, MAX_CALLS_PER_ROUND) }
        : { role: 'assistant', content: rawContent }
    );

    // Execute whitelisted read-only DB tools
    let allEmpty = true;
    for (const call of pendingCalls) {
      const result = await executeTool(call.name, call.arguments);
      executedTools.push(result);
      if (Array.isArray(result.sources)) {
        collectedSources.push(...result.sources);
      }
      if (result.ok && !isToolResultEmpty(call.name, result.data)) {
        allEmpty = false;
      }

      if (useNativeTools && nativeCalls.length > 0) {
        messages.push({
          role: 'tool',
          tool_name: call.name,
          content: JSON.stringify(result.data),
        });
      } else {
        messages.push({
          role: 'user',
          content:
            `Kết quả từ hàm ${call.name} (CSDL thư viện):\n${JSON.stringify(result.data)}\n\n` +
            'Hãy dựa HOÀN TOÀN vào kết quả trên để trả lời câu hỏi của người dùng bằng tiếng Việt ngắn gọn, rõ ràng và lịch sự (không xuất JSON, tuyệt đối không bịa thêm dữ liệu ngoài kết quả trên).',
        });
      }
    }

    // Anti-hallucination guard: if a DB tool returned zero records, return the grounded empty message directly
    if (allEmpty && pendingCalls.length === 1) {
      const last = executedTools[executedTools.length - 1];
      return {
        reply: formatGroundedToolReply(last.name, last.data, profile),
        mode: 'function_calling',
        sources: [],
        toolCalls: executedTools.map((t) => ({ name: t.name, args: t.args, ok: t.ok })),
      };
    }
  }

  // Max rounds reached: return deterministic summary from executed DB tools
  const last = executedTools[executedTools.length - 1];
  return {
    reply: last ? formatGroundedToolReply(last.name, last.data, profile) : buildFallbackSummaryFromTools(executedTools),
    mode: 'function_calling',
    sources: dedupeSources(collectedSources),
    toolCalls: executedTools.map((t) => ({ name: t.name, args: t.args, ok: t.ok })),
  };
}

function detectAmbiguousPrompt(question) {
  const ascii = normalizeAscii(question);
  if (!ascii) return null;

  if (/^(tim sach|tra cuu sach|muon tim sach|kiem sach|sach)$/.test(ascii)) {
    return 'Bạn muốn tìm sách theo tiêu chí nào ạ? Bạn có thể cho tôi biết tên sách, tên tác giả, thể loại hoặc mã ISBN để tôi tra cứu chính xác giúp bạn nhé!';
  }
  if (/^(tim sach theo tac gia|sach theo tac gia|tim tac gia|tac gia)$/.test(ascii)) {
    return 'Bạn muốn tìm sách của tác giả nào ạ? Hãy nhắn tên tác giả để tôi tra cứu toàn bộ tác phẩm của họ trong thư viện nhé!';
  }
  if (/^(tim sach theo the loai|sach theo the loai)$/.test(ascii)) {
    return 'Bạn đang quan tâm đến thể loại sách nào ạ? Nếu chưa rõ thư viện có những thể loại nào, bạn có thể hỏi "Các loại sách có trong thư viện" nhé!';
  }
  return null;
}

async function chat(question, history = []) {
  if (!state.enabled) {
    const e = new Error('Dịch vụ trợ lý AI đang tạm dừng bởi quản trị viên');
    e.statusCode = 503;
    throw e;
  }

  const prompt = String(question || '').trim().slice(0, 600);
  if (!prompt) {
    const e = new Error('Thiếu nội dung câu hỏi');
    e.statusCode = 400;
    throw e;
  }

  const profile = getLibraryProfile();
  state.lastActiveAt = new Date().toISOString();

  // Layer 1: Profanity & Disrespectful Addressing Filter (0 LLM cost)
  if (config.profanityFilterEnabled) {
    const filterResult = checkProfanityAndAddressing(prompt, config.bannedWords);
    if (filterResult.blocked) {
      persistState();
      return {
        reply: filterResult.reply,
        mode: 'filter',
        filtered: true,
        filterCategory: filterResult.category,
        sources: [],
        toolCalls: [],
      };
    }
  }

  // Layer 2: Common Questions (FAQ) & Small-talk Offloader (0 LLM cost)
  if (config.faqEnabled) {
    const faqResult = matchFaq(prompt, config.faqs, profile.siteName);
    if (faqResult.matched) {
      persistState();
      return {
        reply: faqResult.reply,
        mode: 'faq',
        faqId: faqResult.faqId,
        sources: [],
        toolCalls: [],
      };
    }
  }

  // Layer 2.2: Ambiguous / incomplete lookup prompt -> ask user to clarify
  const clarification = detectAmbiguousPrompt(prompt);
  if (clarification) {
    persistState();
    return {
      reply: clarification,
      mode: 'llm_chat',
      sources: [],
      toolCalls: [],
    };
  }

  // Layer 2.5: Deterministic DB Function-Calling Router (Anti-hallucination for direct catalog queries)
  // Guarantees exact MySQL results from (books, authors, book_authors, categories) even with small local LLMs.
  const directCall = detectDirectToolCall(prompt);
  if (directCall) {
    const result = await executeTool(directCall.name, directCall.arguments);
    state.lastError = null;
    persistState();
    return {
      reply: formatGroundedToolReply(directCall.name, result.data, profile),
      mode: 'function_calling',
      sources: dedupeSources(result.sources || []),
      toolCalls: [{ name: directCall.name, args: result.args || directCall.arguments, ok: result.ok }],
    };
  }

  // Layer 3: Local Ollama LLM + DB Function Calling (books/authors/book_authors/categories)
  try {
    const result = await runOllamaWithTools(prompt, history, profile);
    state.lastError = null;
    persistState();
    return result;
  } catch (err) {
    state.lastError = err.message;
    persistState();
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Admin Controls & Status
// ---------------------------------------------------------------------------

function setEnabled(enabled) {
  state.enabled = !!enabled;
  persistState();
  return getStatus();
}

function updateConfig(patch = {}) {
  if (typeof patch.profanityFilterEnabled === 'boolean') {
    config.profanityFilterEnabled = patch.profanityFilterEnabled;
  }
  if (typeof patch.faqEnabled === 'boolean') {
    config.faqEnabled = patch.faqEnabled;
  }
  if (Array.isArray(patch.bannedWords)) {
    config.bannedWords = Array.from(
      new Set(
        patch.bannedWords
          .map((w) => String(w || '').trim())
          .filter(Boolean)
      )
    ).slice(0, 500);
  }
  if (Array.isArray(patch.faqs)) {
    config.faqs = patch.faqs
      .filter((f) => f && String(f.reply || '').trim())
      .map((f, idx) => ({
        id: String(f.id || `faq_${Date.now()}_${idx}`),
        title: String(f.title || 'Câu hỏi thường gặp').trim().slice(0, 120),
        keywords: (Array.isArray(f.keywords) ? f.keywords : String(f.keywords || '').split(','))
          .map((k) => String(k || '').trim())
          .filter(Boolean)
          .slice(0, 30),
        reply: String(f.reply || '').trim().slice(0, 2000),
      }))
      .filter((f) => f.keywords.length > 0)
      .slice(0, 150);
  }
  persistConfig();
  return getStatus();
}

function resetDefaults() {
  config.profanityFilterEnabled = true;
  config.faqEnabled = true;
  config.bannedWords = [...DEFAULT_BANNED_WORDS];
  config.faqs = cloneDefaultFaqs();
  persistConfig();
  return getStatus();
}

async function getStatus() {
  let ollamaOnline = false;
  let installedModels = [];
  try {
    const tags = await ollamaRequest('/api/tags', { method: 'GET' }, 4000);
    ollamaOnline = true;
    installedModels = (tags.models || []).map((m) => m.name);
  } catch {
    ollamaOnline = false;
  }

  return {
    enabled: state.enabled,
    ollamaOnline,
    ollamaUrl: OLLAMA_URL,
    chatModel: CHAT_MODEL,
    modelAvailable: installedModels.some(
      (m) => m === CHAT_MODEL || m.startsWith(`${CHAT_MODEL}:`)
    ),
    installedModels,
    allowedTables: ALLOWED_TABLES,
    tools: getToolsMetadata(),
    config: {
      profanityFilterEnabled: config.profanityFilterEnabled,
      faqEnabled: config.faqEnabled,
      bannedWords: config.bannedWords,
      faqs: config.faqs,
    },
    lastActiveAt: state.lastActiveAt,
    lastError: state.lastError,
  };
}

module.exports = {
  chat,
  getStatus,
  setEnabled,
  updateConfig,
  resetDefaults,
};
