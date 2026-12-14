// Pre-LLM Guardrails & Offloading Layer:
// 1) Profanity & disrespectful addressing filter ("bộ lọc xưng hô bậy bạ")
// 2) Common questions / small-talk matcher ("câu hỏi thường gặp")
// Runs BEFORE calling Ollama to protect tone and reduce LLM load.

function stripAccents(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function normalizeSpacing(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeAscii(str) {
  return normalizeSpacing(stripAccents(str));
}

// Check if any whole word or phrase exists in normalized space-delimited text
function findTokenMatch(normalizedText, terms) {
  if (!normalizedText || !terms || !terms.length) return null;
  const padded = ` ${normalizedText} `;
  for (const term of terms) {
    const clean = normalizeSpacing(term);
    if (!clean) continue;
    if (padded.includes(` ${clean} `)) {
      return term;
    }
  }
  return null;
}

function findAsciiTokenMatch(asciiText, terms) {
  if (!asciiText || !terms || !terms.length) return null;
  const padded = ` ${asciiText} `;
  for (const term of terms) {
    const clean = normalizeAscii(term);
    if (!clean) continue;
    if (padded.includes(` ${clean} `)) {
      return term;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// 1. Profanity & Disrespectful Addressing Filter
// ---------------------------------------------------------------------------

// Accented Vietnamese terms (matched against diacritic-preserving normalized text
// to avoid false positives like "máy tính" vs "mày", "tạo tài khoản" vs "tao", "lớn" vs "lồn")
const ACCENTED_PROFANITY = [
  'địt', 'đụ', 'đéo', 'đếch', 'đệch', 'cặc', 'lồn', 'buồi', 'dái', 'đĩ', 'phò',
  'đĩ điếm', 'đồ chó', 'con chó', 'thằng chó', 'óc chó', 'ngu ngốc', 'ngu xuẩn',
  'đần độn', 'chết tiệt', 'khốn nạn', 'mất dạy', 'vô học', 'cút đi', 'biến đi',
  'đậu má', 'đụ má', 'địt mẹ', 'đồ điên', 'thằng điên', 'con điên', 'khùng điên',
  'vãi lồn', 'vãi cặc', 'vãi đái', 'vãi chưởng', 'câm mồm', 'ngậm mồm', 'im mồm',
  'chửi thề', 'đồ ngu', 'thằng ngu', 'con ngu', 'bọn ngu', 'lũ ngu', 'đồ khốn',
];

// Accented disrespectful addressing / rude pronouns toward the assistant or others
const ACCENTED_DISRESPECTFUL_ADDRESSING = [
  'mày', 'chúng mày', 'bọn mày', 'tụi mày', 'bố mày', 'mẹ mày', 'má mày', 'cha mày',
  'ông nội mày', 'thằng này', 'thằng kia', 'thằng bot', 'thằng ai', 'thằng ranh',
  'con bot', 'con này', 'con kia', 'đồ ranh', 'lũ chúng mày', 'tao', 'bọn tao', 'tụi tao',
];

// Unambiguous unaccented / slang / teencode / English profanity
const ASCII_PROFANITY = [
  'dm', 'dmm', 'dcm', 'dcmm', 'dkm', 'dkmm', 'vcl', 'vl', 'vkl', 'vcc', 'clgt',
  'dit me', 'du ma', 'dau ma', 'oc cho', 'con cho', 'thang cho', 'do cho',
  'thang ngu', 'con ngu', 'do ngu', 'may ngu', 'bot ngu', 'ai ngu',
  'chet tiet', 'khon nan', 'mat day', 'vo hoc', 'cam mom', 'ngam mom', 'im mom',
  'cut di', 'bien di', 'vai lon', 'vai cac', 'vai dai', 'thang dien', 'con dien',
  'fuck', 'fucking', 'fucker', 'shit', 'bullshit', 'bitch', 'asshole', 'bastard',
  'motherfucker', 'wtf', 'stfu', 'idiot', 'stupid bot', 'dumb bot',
];

// Unambiguous unaccented disrespectful addressing phrases
// (Avoid matching bare "may" or "tao" in ASCII because "may tinh", "tao tai khoan" are normal!)
const ASCII_DISRESPECTFUL_ADDRESSING = [
  'bo may', 'me may', 'ma may', 'cha may', 'chung may', 'bon may', 'tui may',
  'may la ai', 'may biet', 'may tim', 'may tra', 'may giup', 'may co', 'may noi',
  'tao muon', 'tao can', 'tao hoi', 'tao tim', 'bon tao', 'tui tao',
  'thang bot', 'con bot', 'thang nay', 'thang kia', 'con nay', 'con kia',
];

// Standalone single-word insults that are safe to check in ASCII too
const STANDALONE_INSULTS = ['ngu', 'cut', 'dien', 'khung'];

// Combined default banned words list (exposed to admin UI for viewing & editing)
const DEFAULT_BANNED_WORDS = Array.from(
  new Set([
    ...ACCENTED_PROFANITY,
    ...ACCENTED_DISRESPECTFUL_ADDRESSING,
    ...ASCII_PROFANITY,
    ...ASCII_DISRESPECTFUL_ADDRESSING,
  ])
);

const FILTER_REPLIES = {
  profanity:
    'Xin lỗi, tôi không thể xử lý tin nhắn chứa ngôn từ thiếu chuẩn mực. Vui lòng sử dụng lời lẽ lịch sự để tôi hỗ trợ bạn tra cứu sách và tác giả tốt hơn!',
  disrespectful_addressing:
    'Để cuộc trò chuyện thân thiện và hiệu quả hơn, bạn vui lòng sử dụng cách xưng hô lịch sự (ví dụ: "bạn/tôi" hoặc "mình") nhé! Bạn đang cần tìm cuốn sách hay tác giả nào?',
  custom_blocked:
    'Tin nhắn của bạn chứa từ ngữ chưa phù hợp với quy tắc giao tiếp của thư viện. Vui lòng diễn đạt lại lịch sự hơn để tôi hỗ trợ bạn nhé!',
};

function checkProfanityAndAddressing(text, activeBannedWords = null) {
  const norm = normalizeSpacing(text);
  const ascii = normalizeAscii(text);

  if (!norm) return { blocked: false };

  // When admin provides an edited bannedWords list, use it as the source of truth
  if (Array.isArray(activeBannedWords)) {
    const accentedSet = new Set([...ACCENTED_PROFANITY, ...ACCENTED_DISRESPECTFUL_ADDRESSING]);
    const addressingSet = new Set([...ACCENTED_DISRESPECTFUL_ADDRESSING, ...ASCII_DISRESPECTFUL_ADDRESSING]);

    for (const term of activeBannedWords) {
      const cleanTerm = normalizeSpacing(term);
      if (!cleanTerm) continue;
      // Accented Vietnamese terms match diacritic-preserving text; ASCII terms match ASCII text
      const isAccentedTerm = cleanTerm !== normalizeAscii(cleanTerm) || accentedSet.has(term);
      const matched = isAccentedTerm
        ? findTokenMatch(norm, [term])
        : findAsciiTokenMatch(ascii, [term]);

      if (matched) {
        const category = addressingSet.has(term) ? 'disrespectful_addressing' : 'profanity';
        return {
          blocked: true,
          category,
          matchedTerm: matched,
          reply: FILTER_REPLIES[category] || FILTER_REPLIES.custom_blocked,
        };
      }
    }

    if (STANDALONE_INSULTS.includes(ascii)) {
      return {
        blocked: true,
        category: 'profanity',
        matchedTerm: ascii,
        reply: FILTER_REPLIES.profanity,
      };
    }

    return { blocked: false };
  }

  // Fallback default check
  const profanityHit =
    findTokenMatch(norm, ACCENTED_PROFANITY) ||
    findAsciiTokenMatch(ascii, ASCII_PROFANITY);
  if (profanityHit) {
    return {
      blocked: true,
      category: 'profanity',
      matchedTerm: profanityHit,
      reply: FILTER_REPLIES.profanity,
    };
  }

  if (STANDALONE_INSULTS.includes(ascii)) {
    return {
      blocked: true,
      category: 'profanity',
      matchedTerm: ascii,
      reply: FILTER_REPLIES.profanity,
    };
  }

  const addressingHit =
    findTokenMatch(norm, ACCENTED_DISRESPECTFUL_ADDRESSING) ||
    findAsciiTokenMatch(ascii, ASCII_DISRESPECTFUL_ADDRESSING);
  if (addressingHit) {
    return {
      blocked: true,
      category: 'disrespectful_addressing',
      matchedTerm: addressingHit,
      reply: FILTER_REPLIES.disrespectful_addressing,
    };
  }

  return { blocked: false };
}

// ---------------------------------------------------------------------------
// 2. Common Questions (FAQ) & Small-talk Offloader
// ---------------------------------------------------------------------------

// Pure small-talk exact matches (only when the entire message is small-talk,
// so "xin chào, tìm sách Nguyễn Nhật Ánh" still goes to LLM + Function Calling!)
const EXACT_SMALL_TALK = [
  {
    id: 'greeting',
    patterns: [
      'xin chao', 'chao', 'chao ban', 'chao bot', 'chao ai', 'chao tro ly',
      'hello', 'hi', 'hey', 'alo', 'helo', 'hii', 'chao buoi sang',
      'chao buoi chieu', 'chao buoi toi', 'good morning', 'good afternoon', 'good evening',
    ],
    reply:
      'Xin chào bạn! Tôi là Trợ lý AI Thư viện. Tôi có thể giúp bạn:\n' +
      '• Tra cứu sách theo tên, ISBN, nhà xuất bản, năm xuất bản\n' +
      '• Tìm tác giả và danh sách các tác phẩm của tác giả\n' +
      '• Xem các thể loại sách hiện có trong thư viện\n' +
      '• Giải đáp các câu hỏi thường gặp về cách sử dụng hệ thống\n\n' +
      'Bạn đang muốn tìm sách hay tác giả nào?',
  },
  {
    id: 'thanks',
    patterns: [
      'cam on', 'cam on ban', 'cam on bot', 'cam on nhieu', 'cam on nha', 'cam on nhe',
      'cam on tro ly', 'thank', 'thanks', 'thank you', 'tks', 'ty', 'ok cam on', 'oke cam on',
    ],
    reply:
      'Không có chi ạ! Rất vui được hỗ trợ bạn. Nếu bạn cần tìm thêm sách hoặc tác giả nào khác, cứ nhắn cho tôi nhé!',
  },
  {
    id: 'goodbye',
    patterns: [
      'tam biet', 'bye', 'bye bye', 'goodbye', 'hen gap lai', 'chao tam biet', 'see you',
    ],
    reply:
      'Tạm biệt bạn! Chúc bạn có những giờ đọc sách thật thú vị. Hẹn gặp lại bạn lần sau!',
  },
  {
    id: 'ok_ack',
    patterns: ['ok', 'oke', 'okay', 'okie', 'vang', 'da', 'roi', 'duoc roi'],
    reply:
      'Vâng ạ! Bạn có cần tôi tra cứu thêm thông tin về sách, tác giả hay thể loại nào nữa không?',
  },
];

// Built-in FAQ rules (phrase-based, checked when message does NOT look like a specific book/author DB lookup)
const DEFAULT_FAQS = [
  {
    id: 'faq_library_tabs',
    title: 'Các chức năng & tab trong hệ thống thư viện',
    keywords: [
      'cac chuc nang', 'nhung chuc nang', 'chuc nang nao', 'chuc nang gi',
      'chuc nang cua thu vien', 'chuc nang dang co', 'thu vien co chuc nang gi',
      'cac tab', 'tab nao', 'cac muc', 'menu co gi', 'web co nhung gi', 'trang web co gi',
      'co nhung tinh nang gi', 'cac tinh nang', 'tinh nang nao',
    ],
    reply:
      'Hệ thống {{SITE_NAME}} hiện có các tab chức năng chính sau trên thanh điều hướng:\n' +
      '• Tra cứu: Tìm kiếm sách theo tên, thể loại, tác giả, ISBN; xem chi tiết sách và đọc thử tài liệu PDF/EPUB.\n' +
      '• Mượn sách & lịch sử (Độc giả): Theo dõi yêu cầu mượn sách, trạng thái duyệt, hạn trả và lịch sử mượn.\n' +
      '• Thông báo: Xem các thông báo chung mới nhất từ thư viện (kèm biểu tượng chuông thông báo).\n' +
      '• Phản ánh: Gửi góp ý, báo lỗi hoặc đề xuất bổ sung sách mới tới thủ thư/quản trị viên.\n' +
      '• Tài khoản & Mật khẩu: Xem thông tin cá nhân và đổi mật khẩu (ở góc trên bên phải).\n' +
      '• Dành cho Thủ thư / Quản trị viên: Quản lý sách, Duyệt mượn/trả, Quản lý tài khoản, Trợ lý AI, Nhật ký hệ thống và Tùy chỉnh giao diện.',
  },
  {
    id: 'faq_library_info',
    title: 'Thông tin cơ bản về thư viện',
    keywords: [
      'gioi thieu thu vien', 'thong tin thu vien', 'thong tin co ban', 've thu vien',
      'thu vien nay la gi', 'smart library la gi', 'he thong thu vien',
    ],
    reply:
      '{{SITE_NAME}} là hệ thống quản lý thư viện số hỗ trợ độc giả:\n' +
      '• Tra cứu kho sách theo tên sách, tác giả, thể loại, nhà xuất bản, năm xuất bản và ISBN.\n' +
      '• Đọc thử và tải tài liệu điện tử (PDF/EPUB) trực tuyến ngay tại trang chi tiết sách.\n' +
      '• Đăng ký mượn sách trực tuyến, theo dõi trạng thái duyệt, hạn trả và lịch sử mượn.\n' +
      '• Xem thông báo mới từ thư viện và gửi phản ánh/góp ý trực tiếp tới thủ thư.\n' +
      '• Giờ mở cửa phục vụ tại quầy: Thứ 2 – Thứ 7 (07:30 – 20:00). Hệ thống tra cứu trực tuyến hoạt động 24/7.',
  },
  {
    id: 'faq_opening_hours',
    title: 'Giờ mở cửa & thời gian phục vụ',
    keywords: [
      'gio mo cua', 'mo cua may gio', 'may gio mo cua', 'may gio dong cua', 'gio dong cua',
      'thoi gian mo cua', 'thoi gian phuc vu', 'thoi gian lam viec', 'lich mo cua',
      'chu nhat co mo cua', 'thu bay co mo cua', 'gio lam viec',
    ],
    reply:
      'Thời gian phục vụ của {{SITE_NAME}}:\n' +
      '• Giờ mở cửa tại quầy: Thứ 2 – Thứ 7, từ 07:30 đến 20:00 (nghỉ Chủ nhật).\n' +
      '• Hỗ trợ tra cứu & đăng ký mượn trực tuyến: 24/7 trên hệ thống.\n' +
      '• Đối tượng phục vụ: Độc giả, Thủ thư và Quản trị viên.',
  },
  {
    id: 'faq_bot_identity',
    title: 'Giới thiệu trợ lý AI',
    keywords: [
      'ban la ai', 'ban ten la gi', 'ban lam duoc gi', 'ban co the lam gi',
      'chuc nang cua ban', 'ho tro gi', 'tro giup', 'huong dan su dung', 'help',
    ],
    reply:
      'Tôi là Trợ lý AI của hệ thống {{SITE_NAME}}. Tôi kết nối trực tiếp với danh mục Sách, Tác giả và Thể loại của thư viện để giúp bạn:\n' +
      '1. Tìm kiếm sách theo tên, từ khóa, ISBN, nhà xuất bản hoặc năm xuất bản.\n' +
      '2. Tra cứu thông tin tác giả và liệt kê các cuốn sách của tác giả đó.\n' +
      '3. Xem danh sách thể loại thực tế và thống kê tổng quan kho sách.\n' +
      '4. Giải đáp thông tin cơ bản về thư viện (giờ mở cửa, cách mượn/trả sách, đọc thử PDF/EPUB...).\n\n' +
      'Ví dụ bạn có thể hỏi: "Các loại sách có trong thư viện", "Tìm sách của Nguyễn Nhật Ánh" hoặc "Giờ mở cửa thư viện".',
  },
  {
    id: 'faq_how_to_borrow',
    title: 'Hướng dẫn mượn sách',
    keywords: [
      'cach muon sach', 'lam sao de muon sach', 'lam the nao de muon sach',
      'muon sach nhu the nao', 'quy trinh muon sach', 'huong dan muon sach',
      'dang ky muon sach', 'muon sach o dau',
    ],
    reply:
      'Để mượn sách trên hệ thống Smart Library, bạn thực hiện theo các bước sau:\n' +
      '1. Đăng nhập vào tài khoản độc giả của bạn.\n' +
      '2. Vào mục "Tra cứu" để tìm cuốn sách cần mượn và nhấn xem chi tiết.\n' +
      '3. Chọn bản sao còn sẵn và gửi yêu cầu mượn sách.\n' +
      '4. Theo dõi trạng thái duyệt trong mục "Mượn sách & lịch sử" hoặc biểu tượng chuông thông báo.\n' +
      '5. Khi yêu cầu được duyệt, bạn mang thông tin đến quầy thư viện để nhận sách.',
  },
  {
    id: 'faq_how_to_return',
    title: 'Hướng dẫn trả sách & hạn mượn',
    keywords: [
      'cach tra sach', 'tra sach nhu the nao', 'quy dinh tra sach',
      'thoi han muon', 'han tra sach', 'gia han sach', 'muon duoc bao lau',
    ],
    reply:
      'Về việc trả sách và thời hạn mượn:\n' +
      '• Bạn có thể xem hạn trả cụ thể của từng cuốn sách đang mượn trong mục "Mượn sách & lịch sử".\n' +
      '• Khi hoàn tất đọc, bạn mang sách đến quầy thư viện để thủ thư xác nhận trả sách trên hệ thống.\n' +
      '• Vui lòng trả đúng hạn để tránh trạng thái quá hạn (Overdue). Nếu cần hỗ trợ thêm, hãy gửi tin ở mục "Phản ánh".',
  },
  {
    id: 'faq_preview_online',
    title: 'Đọc thử trực tuyến (PDF/EPUB)',
    keywords: [
      'doc thu', 'doc online', 'doc truc tuyen', 'tai pdf', 'tai sach', 'file epub', 'xem truoc sach',
    ],
    reply:
      'Một số đầu sách trong thư viện có hỗ trợ tài liệu đọc thử định dạng PDF hoặc EPUB:\n' +
      '• Bạn mở trang chi tiết của cuốn sách muốn xem.\n' +
      '• Nếu cuốn sách có tài liệu đính kèm, nút đọc thử trực tuyến hoặc tải tài liệu sẽ hiển thị ngay trong phần chi tiết sách.',
  },
  {
    id: 'faq_password_account',
    title: 'Tài khoản & Đổi mật khẩu',
    keywords: [
      'doi mat khau', 'quen mat khau', 'cap nhat tai khoan', 'thong tin ca nhan', 'sua mat khau',
    ],
    reply:
      'Để đổi mật khẩu hoặc xem thông tin tài khoản:\n' +
      '• Nhấn vào biểu tượng tài khoản ở góc trên bên phải thanh điều hướng.\n' +
      '• Chọn mục "Tài khoản & Mật khẩu" để thay đổi mật khẩu.\n' +
      '• Nếu bạn quên mật khẩu và không thể đăng nhập, vui lòng liên hệ trực tiếp quản trị viên hoặc thủ thư để được cấp lại.',
  },
  {
    id: 'faq_feedback_contact',
    title: 'Gửi góp ý / Liên hệ thư viện',
    keywords: [
      'gui phan anh', 'gui gop y', 'bao loi', 'lien he thu thu', 'lien he admin', 'lien he thu vien',
    ],
    reply:
      'Bạn có thể gửi góp ý, báo lỗi hoặc đề xuất bổ sung sách mới ngay trên hệ thống bằng cách vào mục "Phản ánh" trên thanh điều hướng. Quản trị viên và thủ thư sẽ tiếp nhận và phản hồi trực tiếp tại đó.',
  },
  {
    id: 'faq_how_to_search',
    title: 'Cách tra cứu sách',
    keywords: [
      'cach tim sach', 'huong dan tim sach', 'tra cuu nhu the nao', 'tim sach o dau',
    ],
    reply:
      'Bạn có thể tra cứu sách theo 2 cách:\n' +
      '1. Dùng thanh tìm kiếm và bộ lọc thể loại ngay tại trang "Tra cứu" (trang chủ).\n' +
      '2. Nhắn trực tiếp cho tôi tại đây, ví dụ: "Tìm sách về lập trình", "Sách của tác giả Tô Hoài", hoặc "Thư viện có những thể loại nào?".',
  },
];

// Signals that the user is actually asking for a dynamic DB query rather than a static FAQ
const DB_LOOKUP_SIGNALS = [
  'tac gia', 'cuon sach', 'quyen sach', 'isbn', 'nha xuat ban', 'nxb',
  'nam xuat ban', 'co sach', 'co cuon', 'co quyen', 'bao nhieu sach',
  'bao nhieu tac gia', 'the loai', 'loai sach', 'danh sach sach', 'danh sach tac gia',
  'sach nao', 'sach ve', 'sach cua', 'viet sach', 'sang tac',
];

function looksLikeDbLookup(ascii) {
  return Boolean(findAsciiTokenMatch(ascii, DB_LOOKUP_SIGNALS));
}

function applySiteTemplate(reply, siteName = 'Smart Library') {
  return String(reply || '').replace(/\{\{SITE_NAME\}\}/g, siteName || 'Smart Library');
}

// Strip common polite Vietnamese filler particles for short small-talk matching
function stripPoliteParticles(ascii) {
  return ascii
    .replace(/\b(a|nhe|nha|nhi|oi|ne|nhieu|rat nhieu|lam|voi|nua|nhe ban)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchFaq(text, activeFaqs = null, siteName = 'Smart Library') {
  const ascii = normalizeAscii(text);
  if (!ascii) return { matched: false };

  // 1. Pure small-talk (only when the entire message — ignoring polite particles — is small-talk,
  // so compound requests like "xin chào, tìm sách của Nguyễn Nhật Ánh" still reach LLM)
  const stripped = stripPoliteParticles(ascii);
  for (const item of EXACT_SMALL_TALK) {
    if (item.patterns.includes(ascii) || (stripped && item.patterns.includes(stripped))) {
      return {
        matched: true,
        faqId: item.id,
        title: item.id,
        reply: applySiteTemplate(item.reply, siteName),
      };
    }
  }

  // 2. Active FAQs list (default + admin-edited/added FAQs; skip if message looks like a specific book/author DB lookup)
  const faqList = Array.isArray(activeFaqs) ? activeFaqs : DEFAULT_FAQS;
  if (!looksLikeDbLookup(ascii)) {
    for (const faq of faqList) {
      if (!faq || !faq.reply) continue;
      const keywords = Array.isArray(faq.keywords)
        ? faq.keywords
        : String(faq.keywords || '').split(',').map((s) => s.trim()).filter(Boolean);
      const hit = findAsciiTokenMatch(ascii, keywords);
      if (hit) {
        return {
          matched: true,
          faqId: faq.id || 'faq',
          title: faq.title || 'FAQ',
          matchedKeyword: hit,
          reply: applySiteTemplate(faq.reply, siteName),
        };
      }
    }
  }

  return { matched: false };
}

module.exports = {
  stripAccents,
  normalizeSpacing,
  normalizeAscii,
  checkProfanityAndAddressing,
  matchFaq,
  DEFAULT_BANNED_WORDS,
  DEFAULT_FAQS,
};
