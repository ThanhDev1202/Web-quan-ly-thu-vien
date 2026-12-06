
const sequelize = require('../config/db');

const User = require('./user');
const Category = require('./category');
const Author = require('./author');
const Book = require('./book');
const BookAuthor = require('./bookAuthor');
const BookCopy = require('./bookCopy');
const BorrowRecord = require('./borrowRecord');
const AuditLog = require('./auditLog');
const BookPreview = require('./bookPreview');
const Announcement = require('./announcement');
const Feedback = require('./feedback');

Announcement.belongsTo(User, { as: 'author', foreignKey: 'authorId' });
User.hasMany(Announcement, { foreignKey: 'authorId' });

Feedback.belongsTo(User, { as: 'sender', foreignKey: 'userId' });
User.hasMany(Feedback, { as: 'feedbacks', foreignKey: 'userId' });
Feedback.belongsTo(User, { as: 'responder', foreignKey: 'repliedBy' });

// =====================================
// USER - BORROW RECORD
// =====================================

// User who borrows the book
User.hasMany(BorrowRecord, {
    as: 'borrowRecords',
    foreignKey: 'userId',
});

BorrowRecord.belongsTo(User, {
    as: 'user',
    foreignKey: 'userId',
});

// Librarian who processes the borrow request
User.hasMany(BorrowRecord, {
    as: 'processedBorrowRecords',
    foreignKey: 'librarianId',
});

BorrowRecord.belongsTo(User, {
    as: 'librarian',
    foreignKey: 'librarianId',
});


// =====================================
// USER - AUDIT LOG
// =====================================

User.hasMany(AuditLog, {
    foreignKey: 'userId',
});

AuditLog.belongsTo(User, {
    foreignKey: 'userId',
});


// =====================================
// CATEGORY - BOOK
// =====================================

Category.hasMany(Book, {
    foreignKey: 'categoryId',
});

Book.belongsTo(Category, {
    foreignKey: 'categoryId',
});


// =====================================
// BOOK - AUTHOR
// =====================================

Book.belongsToMany(Author, {
    through: BookAuthor,
    foreignKey: 'bookId',
    otherKey: 'authorId',
});

Author.belongsToMany(Book, {
    through: BookAuthor,
    foreignKey: 'authorId',
    otherKey: 'bookId',
});


// =====================================
// BOOK - BOOK COPY
// =====================================

Book.hasMany(BookCopy, {
    foreignKey: 'bookId',
});

BookCopy.belongsTo(Book, {
    foreignKey: 'bookId',
});


// =====================================
// BOOK COPY - BORROW RECORD
// =====================================

BookCopy.hasMany(BorrowRecord, {
    foreignKey: 'copyId',
});

BorrowRecord.belongsTo(BookCopy, {
    foreignKey: 'copyId',
});


// =====================================
// BOOK - BOOK PREVIEW
// =====================================

Book.hasMany(BookPreview, {
    foreignKey: 'bookId',
});

BookPreview.belongsTo(Book, {
    foreignKey: 'bookId',
});


// =====================================
// EXPORT MODELS
// =====================================

module.exports = {
    sequelize,
    User,
    Category,
    Author,
    Book,
    BookAuthor,
    BookCopy,
    BorrowRecord,
    AuditLog,
    BookPreview,
    Announcement,
    Feedback,
};
