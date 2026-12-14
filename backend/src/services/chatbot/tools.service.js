// Function Calling DB Tools — STRICTLY READ-ONLY & SCOPED TO:
// books, authors, book_authors, categories
// Never imports or queries users, borrow_records, book_copies, book_previews, audit_logs, announcements, or feedbacks.

const { Op } = require('sequelize');
const { Book, Author, BookAuthor, Category } = require('../../models');

const ALLOWED_TABLES = Object.freeze(['books', 'authors', 'book_authors', 'categories']);
const MAX_LIMIT = 15;
const DEFAULT_LIMIT = 8;

function clampLimit(val, fallback = DEFAULT_LIMIT) {
  const n = parseInt(val, 10);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(n, MAX_LIMIT);
}

function cleanStr(val, maxLen = 120) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function truncate(val, maxLen = 240) {
  const s = String(val || '').trim();
  if (!s) return null;
  return s.length > maxLen ? `${s.slice(0, maxLen)}...` : s;
}

function formatBookSummary(book, descLen = 200) {
  return {
    id: book.id,
    title: book.title,
    isbn: book.isbn || null,
    publisher: book.publisher || null,
    publicationYear: book.publicationYear || null,
    category: book.Category ? book.Category.name : null,
    authors: (book.Authors || []).map((a) => a.name),
    description: truncate(book.description, descLen),
  };
}

function toSourceItem(book) {
  return {
    bookId: book.id,
    title: book.title,
    authors: (book.Authors || []).map((a) => a.name),
    category: book.Category ? book.Category.name : null,
  };
}

// Build a flexible LIKE condition: full phrase OR all tokens matched (for multi-word queries)
function buildTextSearchWhere(fields, keyword) {
  const kw = cleanStr(keyword);
  if (!kw) return null;

  const phraseOr = fields.map((f) => ({ [f]: { [Op.like]: `%${kw}%` } }));
  const tokens = kw.split(/\s+/).filter((t) => t.length >= 2).slice(0, 5);

  if (tokens.length <= 1) {
    return { [Op.or]: phraseOr };
  }

  const tokenAnd = tokens.map((tok) => ({
    [Op.or]: fields.map((f) => ({ [f]: { [Op.like]: `%${tok}%` } })),
  }));

  return {
    [Op.or]: [
      ...phraseOr,
      { [Op.and]: tokenAnd },
    ],
  };
}

// ---------------------------------------------------------------------------
// Tool Definitions (Ollama / OpenAI Function Calling JSON Schema)
// ---------------------------------------------------------------------------

const TOOL_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'search_books',
      description:
        'Tìm kiếm sách trong CSDL thư viện (bảng books, authors, book_authors, categories) theo từ khóa tên sách/mô tả, tên tác giả, tên thể loại, nhà xuất bản, năm xuất bản hoặc mã ISBN.',
      parameters: {
        type: 'object',
        properties: {
          keyword: {
            type: 'string',
            description: 'Từ khóa tìm theo tên sách, mô tả, nhà xuất bản hoặc ISBN.',
          },
          authorName: {
            type: 'string',
            description: 'Tên tác giả cần lọc.',
          },
          categoryName: {
            type: 'string',
            description: 'Tên thể loại sách cần lọc (ví dụ: Văn học, Công nghệ thông tin, Lịch sử).',
          },
          publisher: {
            type: 'string',
            description: 'Tên nhà xuất bản.',
          },
          publicationYear: {
            type: 'integer',
            description: 'Năm xuất bản (số nguyên, ví dụ: 2022).',
          },
          isbn: {
            type: 'string',
            description: 'Mã ISBN của sách.',
          },
          limit: {
            type: 'integer',
            description: 'Số lượng sách tối đa trả về (mặc định 8, tối đa 15).',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_book_detail',
      description:
        'Lấy thông tin chi tiết của một cuốn sách cụ thể (bao gồm mô tả đầy đủ, tác giả và tiểu sử tác giả, thể loại, NXB, năm xuất bản, ISBN) theo ID, tên sách hoặc ISBN.',
      parameters: {
        type: 'object',
        properties: {
          bookId: {
            type: 'integer',
            description: 'ID của sách trong bảng books.',
          },
          title: {
            type: 'string',
            description: 'Tên cuốn sách cần xem chi tiết.',
          },
          isbn: {
            type: 'string',
            description: 'Mã ISBN của cuốn sách.',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_authors',
      description:
        'Tìm kiếm tác giả trong bảng authors theo tên hoặc tiểu sử, kèm theo danh sách các cuốn sách tác giả đó đã viết.',
      parameters: {
        type: 'object',
        properties: {
          keyword: {
            type: 'string',
            description: 'Tên tác giả hoặc từ khóa trong tiểu sử tác giả. Để trống để liệt kê các tác giả.',
          },
          limit: {
            type: 'integer',
            description: 'Số lượng tác giả tối đa trả về (mặc định 8, tối đa 15).',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_books_by_author',
      description:
        'Lấy thông tin một tác giả và toàn bộ danh sách sách của tác giả đó trong thư viện (truy vấn authors, book_authors, books, categories).',
      parameters: {
        type: 'object',
        properties: {
          authorName: {
            type: 'string',
            description: 'Tên tác giả cần tra cứu sách.',
          },
          authorId: {
            type: 'integer',
            description: 'ID của tác giả (nếu biết).',
          },
          limit: {
            type: 'integer',
            description: 'Số sách tối đa trả về (mặc định 10, tối đa 15).',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_categories',
      description:
        'Liệt kê các thể loại sách trong bảng categories kèm mô tả và số lượng đầu sách thuộc mỗi thể loại.',
      parameters: {
        type: 'object',
        properties: {
          keyword: {
            type: 'string',
            description: 'Từ khóa lọc tên hoặc mô tả thể loại (không bắt buộc).',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_catalog_stats',
      description:
        'Thống kê tổng quan danh mục sách: tổng số đầu sách, tổng số tác giả, tổng số thể loại, danh sách thể loại phổ biến và 5 đầu sách mới nhất.',
      parameters: {
        type: 'object',
        properties: {},
        required: [],
      },
    },
  },
];

// ---------------------------------------------------------------------------
// Tool Implementations (Read-only Sequelize queries on allowed tables only)
// ---------------------------------------------------------------------------

async function runSearchBooks(args = {}) {
  const keyword = cleanStr(args.keyword);
  const authorName = cleanStr(args.authorName);
  const categoryName = cleanStr(args.categoryName);
  const publisher = cleanStr(args.publisher);
  const isbn = cleanStr(args.isbn);
  const year = parseInt(args.publicationYear, 10);
  const limit = clampLimit(args.limit, DEFAULT_LIMIT);

  const andClauses = [];
  if (keyword) {
    const kwWhere = buildTextSearchWhere(['title', 'description', 'publisher', 'isbn'], keyword);
    if (kwWhere) andClauses.push(kwWhere);
  }
  if (publisher) {
    andClauses.push({ publisher: { [Op.like]: `%${publisher}%` } });
  }
  if (isbn) {
    andClauses.push({ isbn: { [Op.like]: `%${isbn}%` } });
  }
  if (Number.isFinite(year) && year > 1000 && year < 3000) {
    andClauses.push({ publicationYear: year });
  }

  const authorInclude = {
    model: Author,
    attributes: ['id', 'name'],
    through: { attributes: [] },
    required: Boolean(authorName),
    ...(authorName ? { where: { name: { [Op.like]: `%${authorName}%` } } } : {}),
  };

  const categoryInclude = {
    model: Category,
    attributes: ['id', 'name'],
    required: Boolean(categoryName),
    ...(categoryName ? { where: { name: { [Op.like]: `%${categoryName}%` } } } : {}),
  };

  // Query matching book IDs first when filtering by M2M Author so all co-authors remain attached cleanly
  let rows = await Book.findAll({
    where: andClauses.length ? { [Op.and]: andClauses } : undefined,
    include: [authorInclude, categoryInclude],
    order: [['id', 'DESC']],
    limit,
    subQuery: false,
  });

  // If keyword found nothing in Book columns, also check if the keyword matches an Author or Category name
  if (rows.length === 0 && keyword && !authorName && !categoryName) {
    const byAuthorOrCat = await Book.findAll({
      include: [
        {
          model: Author,
          attributes: ['id', 'name'],
          through: { attributes: [] },
          required: true,
          where: { name: { [Op.like]: `%${keyword}%` } },
        },
        { model: Category, attributes: ['id', 'name'] },
      ],
      order: [['id', 'DESC']],
      limit,
      subQuery: false,
    });

    if (byAuthorOrCat.length > 0) {
      rows = byAuthorOrCat;
    } else {
      const byCategory = await Book.findAll({
        include: [
          { model: Author, attributes: ['id', 'name'], through: { attributes: [] } },
          {
            model: Category,
            attributes: ['id', 'name'],
            required: true,
            where: { name: { [Op.like]: `%${keyword}%` } },
          },
        ],
        order: [['id', 'DESC']],
        limit,
        subQuery: false,
      });
      rows = byCategory;
    }
  }

  // Hydrate full author lists for matched book IDs (in case author filter narrowed included authors)
  if (rows.length > 0 && authorName) {
    const ids = rows.map((b) => b.id);
    rows = await Book.findAll({
      where: { id: { [Op.in]: ids } },
      include: [
        { model: Author, attributes: ['id', 'name'], through: { attributes: [] } },
        { model: Category, attributes: ['id', 'name'] },
      ],
      order: [['id', 'DESC']],
    });
  }

  return {
    data: {
      totalReturned: rows.length,
      books: rows.map((b) => formatBookSummary(b, 200)),
    },
    sources: rows.map(toSourceItem),
  };
}

async function runGetBookDetail(args = {}) {
  const bookId = parseInt(args.bookId, 10);
  const title = cleanStr(args.title);
  const isbn = cleanStr(args.isbn);

  const include = [
    { model: Author, attributes: ['id', 'name', 'biography'], through: { attributes: [] } },
    { model: Category, attributes: ['id', 'name', 'description'] },
  ];

  let book = null;
  if (Number.isFinite(bookId) && bookId > 0) {
    book = await Book.findByPk(bookId, { include });
  } else if (isbn) {
    book = await Book.findOne({ where: { isbn: { [Op.like]: `%${isbn}%` } }, include });
  } else if (title) {
    book = await Book.findOne({
      where: buildTextSearchWhere(['title'], title),
      include,
      order: [['id', 'DESC']],
    });
  }

  if (!book) {
    return {
      data: { found: false, message: 'Không tìm thấy cuốn sách phù hợp trong cơ sở dữ liệu.' },
      sources: [],
    };
  }

  return {
    data: {
      found: true,
      book: {
        id: book.id,
        title: book.title,
        isbn: book.isbn || null,
        publisher: book.publisher || null,
        publicationYear: book.publicationYear || null,
        description: truncate(book.description, 600),
        category: book.Category
          ? {
              id: book.Category.id,
              name: book.Category.name,
              description: truncate(book.Category.description, 200),
            }
          : null,
        authors: (book.Authors || []).map((a) => ({
          id: a.id,
          name: a.name,
          biography: truncate(a.biography, 240),
        })),
      },
    },
    sources: [toSourceItem(book)],
  };
}

async function runSearchAuthors(args = {}) {
  const keyword = cleanStr(args.keyword);
  const limit = clampLimit(args.limit, DEFAULT_LIMIT);

  const where = keyword ? buildTextSearchWhere(['name', 'biography'], keyword) : undefined;
  const authors = await Author.findAll({
    where,
    include: [
      {
        model: Book,
        attributes: ['id', 'title', 'publicationYear'],
        through: { attributes: [] },
      },
    ],
    order: [['name', 'ASC']],
    limit,
  });

  const sources = [];
  const seenBookIds = new Set();

  const formatted = authors.map((a) => {
    const books = (a.Books || []).slice(0, 6).map((b) => {
      if (!seenBookIds.has(b.id) && sources.length < 8) {
        seenBookIds.add(b.id);
        sources.push({ bookId: b.id, title: b.title, authors: [a.name], category: null });
      }
      return { id: b.id, title: b.title, publicationYear: b.publicationYear || null };
    });

    return {
      id: a.id,
      name: a.name,
      biography: truncate(a.biography, 240),
      bookCount: (a.Books || []).length,
      books,
    };
  });

  return {
    data: {
      totalReturned: formatted.length,
      authors: formatted,
    },
    sources,
  };
}

async function runGetBooksByAuthor(args = {}) {
  const authorId = parseInt(args.authorId, 10);
  const authorName = cleanStr(args.authorName);
  const limit = clampLimit(args.limit, 10);

  let authors = [];
  if (Number.isFinite(authorId) && authorId > 0) {
    const one = await Author.findByPk(authorId);
    if (one) authors = [one];
  } else if (authorName) {
    authors = await Author.findAll({
      where: buildTextSearchWhere(['name'], authorName),
      order: [['name', 'ASC']],
      limit: 5,
    });
  } else {
    return {
      data: { found: false, message: 'Vui lòng cung cấp tên hoặc ID tác giả.' },
      sources: [],
    };
  }

  if (authors.length === 0) {
    return {
      data: { found: false, message: `Không tìm thấy tác giả "${authorName || authorId}" trong thư viện.` },
      sources: [],
    };
  }

  const authorIds = authors.map((a) => a.id);
  // Use BookAuthor junction table to fetch exact book IDs written by matched authors
  const links = await BookAuthor.findAll({
    where: { authorId: { [Op.in]: authorIds } },
    attributes: ['bookId'],
  });
  const bookIds = [...new Set(links.map((l) => l.bookId))].slice(0, limit);

  const books = bookIds.length
    ? await Book.findAll({
        where: { id: { [Op.in]: bookIds } },
        include: [
          { model: Author, attributes: ['id', 'name'], through: { attributes: [] } },
          { model: Category, attributes: ['id', 'name'] },
        ],
        order: [['publicationYear', 'DESC'], ['id', 'DESC']],
      })
    : [];

  return {
    data: {
      found: true,
      authors: authors.map((a) => ({
        id: a.id,
        name: a.name,
        biography: truncate(a.biography, 300),
      })),
      totalBooks: books.length,
      books: books.map((b) => formatBookSummary(b, 180)),
    },
    sources: books.map(toSourceItem),
  };
}

async function runListCategories(args = {}) {
  const keyword = cleanStr(args.keyword);
  const where = keyword ? buildTextSearchWhere(['name', 'description'], keyword) : undefined;

  const categories = await Category.findAll({
    where,
    include: [{ model: Book, attributes: ['id', 'title'] }],
    order: [['name', 'ASC']],
  });

  return {
    data: {
      totalCategories: categories.length,
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        description: truncate(c.description, 160),
        bookCount: (c.Books || []).length,
        sampleBooks: (c.Books || []).slice(0, 3).map((b) => b.title),
      })),
    },
    sources: [],
  };
}

async function runGetCatalogStats() {
  const [totalBooks, totalAuthors, totalCategories, categories, latestBooks] = await Promise.all([
    Book.count(),
    Author.count(),
    Category.count(),
    Category.findAll({ include: [{ model: Book, attributes: ['id'] }] }),
    Book.findAll({
      include: [
        { model: Author, attributes: ['id', 'name'], through: { attributes: [] } },
        { model: Category, attributes: ['id', 'name'] },
      ],
      order: [['id', 'DESC']],
      limit: 5,
    }),
  ]);

  const topCategories = categories
    .map((c) => ({ name: c.name, bookCount: (c.Books || []).length }))
    .sort((a, b) => b.bookCount - a.bookCount)
    .slice(0, 8);

  return {
    data: {
      totalBooks,
      totalAuthors,
      totalCategories,
      topCategories,
      latestBooks: latestBooks.map((b) => formatBookSummary(b, 120)),
    },
    sources: latestBooks.map(toSourceItem),
  };
}

const TOOL_HANDLERS = {
  search_books: runSearchBooks,
  get_book_detail: runGetBookDetail,
  search_authors: runSearchAuthors,
  get_books_by_author: runGetBooksByAuthor,
  list_categories: runListCategories,
  get_catalog_stats: runGetCatalogStats,
};

async function executeTool(name, rawArgs) {
  const handler = TOOL_HANDLERS[name];
  if (!handler) {
    return {
      ok: false,
      error: `Hàm "${name}" không được phép gọi. Chỉ hỗ trợ các hàm tra cứu books/authors/categories.`,
      data: { error: `Unknown or disallowed tool: ${name}` },
      sources: [],
    };
  }

  let parsedArgs = rawArgs;
  if (typeof rawArgs === 'string') {
    try {
      parsedArgs = rawArgs.trim() ? JSON.parse(rawArgs) : {};
    } catch {
      parsedArgs = {};
    }
  }
  if (!parsedArgs || typeof parsedArgs !== 'object') {
    parsedArgs = {};
  }

  try {
    const result = await handler(parsedArgs);
    return {
      ok: true,
      name,
      args: parsedArgs,
      data: result.data,
      sources: result.sources || [],
    };
  } catch (err) {
    return {
      ok: false,
      name,
      args: parsedArgs,
      error: err.message,
      data: { error: 'Lỗi khi truy vấn cơ sở dữ liệu.' },
      sources: [],
    };
  }
}

function getToolsMetadata() {
  return TOOL_DEFINITIONS.map((t) => ({
    name: t.function.name,
    description: t.function.description,
    parameters: Object.keys(t.function.parameters?.properties || {}),
  }));
}

module.exports = {
  ALLOWED_TABLES,
  TOOL_DEFINITIONS,
  executeTool,
  getToolsMetadata,
};
