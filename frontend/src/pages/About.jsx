import React from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';

export default function About() {
  const { theme } = useTheme();
  const siteName = theme?.siteName || 'Smart Library';

  return (
    <div className="container" style={{ maxWidth: '960px' }}>
      <div className="card" style={{ padding: '32px', marginBottom: '24px' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '12px' }}>
          Chào mừng đến với {siteName}
        </h1>
        <p style={{ color: '#475569', fontSize: '1.02rem', lineHeight: 1.7, marginBottom: '20px' }}>
          {siteName} là hệ thống quản lý thư viện số hiện đại, hỗ trợ độc giả tra cứu kho sách nhanh chóng,
          đọc thử tài liệu điện tử trực tuyến, đăng ký mượn/trả sách tiện lợi và tương tác trực tiếp với
          thủ thư.
        </p>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <Link to="/" className="btn btn-primary">
            Tra cứu kho sách ngay
          </Link>
          <Link to="/login" className="btn btn-secondary">
            Đăng nhập
          </Link>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px', marginBottom: '24px' }}>
        <div className="card" style={{ padding: '22px' }}>
          <h3 style={{ marginBottom: '8px', color: 'var(--primary-color)' }}>Tra cứu & Đọc trực tuyến</h3>
          <p style={{ color: '#475569', fontSize: '0.92rem', lineHeight: 1.6 }}>
            Tìm kiếm sách theo tiêu đề, mã ISBN, nhà xuất bản và thể loại. Hỗ trợ xem trước và tải tài liệu PDF/EPUB trực tuyến.
          </p>
        </div>

        <div className="card" style={{ padding: '22px' }}>
          <h3 style={{ marginBottom: '8px', color: 'var(--primary-color)' }}>Mượn & Trả sách dễ dàng</h3>
          <p style={{ color: '#475569', fontSize: '0.92rem', lineHeight: 1.6 }}>
            Gửi yêu cầu mượn sách trực tuyến, theo dõi trạng thái duyệt, hạn trả và lịch sử mượn sách mọi lúc mọi nơi.
          </p>
        </div>

        <div className="card" style={{ padding: '22px' }}>
          <h3 style={{ marginBottom: '8px', color: 'var(--primary-color)' }}>Thông báo & Phản ánh</h3>
          <p style={{ color: '#475569', fontSize: '0.92rem', lineHeight: 1.6 }}>
            Cập nhật thông báo mới từ thư viện và gửi phản ánh, góp ý trực tiếp tới thủ thư và quản trị viên.
          </p>
        </div>
      </div>

      <div className="card" style={{ padding: '24px' }}>
        <h3 style={{ marginBottom: '12px' }}>Thông tin liên hệ & Giờ phục vụ</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', color: '#475569', fontSize: '0.94rem' }}>
          <div>
            <strong>Giờ mở cửa:</strong> Thứ 2 – Thứ 7 (07:30 – 20:00)
          </div>
          <div>
            <strong>Hỗ trợ trực tuyến:</strong> 24/7 qua hệ thống tra cứu
          </div>
          <div>
            <strong>Đối tượng phục vụ:</strong> Độc giả, Thủ thư, Quản trị viên
          </div>
        </div>
      </div>
    </div>
  );
}
