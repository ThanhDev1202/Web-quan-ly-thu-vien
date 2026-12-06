import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/api';
import { useAuth } from '../context/AuthContext';

const ROLE_LABELS = {
  admin: 'Quản trị viên (Admin)',
  librarian: 'Thủ thư (Librarian)',
  reader: 'Độc giả (Reader)',
};

function ChangePassword() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('profile'); // 'profile' | 'password'

  // Profile state
  const [profile, setProfile] = useState({
    username: '',
    fullName: '',
    email: '',
    phone: '',
    role: '',
    status: '',
    created_at: '',
  });
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  // Change password state
  const [formData, setFormData] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwLoading, setPwLoading] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;

    const loadProfile = async () => {
      setProfileLoading(true);
      setProfileError('');
      try {
        const res = await api.get(`/users/${user.id}`);
        if (!cancelled && res.data) {
          setProfile({
            username: res.data.username || '',
            fullName: res.data.fullName || '',
            email: res.data.email || '',
            phone: res.data.phone || '',
            role: res.data.role || user.role || '',
            status: res.data.status || 'active',
            created_at: res.data.created_at || '',
          });
        }
      } catch (err) {
        if (!cancelled) {
          setProfileError(
            err.response?.data?.message ||
            err.response?.data?.error ||
            'Không thể tải thông tin cá nhân.'
          );
        }
      } finally {
        if (!cancelled) setProfileLoading(false);
      }
    };

    loadProfile();
    return () => { cancelled = true; };
  }, [user?.id, user?.role]);

  const handleProfileChange = (e) => {
    setProfile((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    if (!profile.username.trim() || !profile.fullName.trim() || !profile.email.trim()) {
      setProfileError('Tên đăng nhập, họ tên và email không được để trống.');
      return;
    }

    try {
      setProfileSaving(true);
      const res = await api.put(`/users/${user.id}`, {
        username: profile.username.trim(),
        fullName: profile.fullName.trim(),
        email: profile.email.trim(),
        phone: profile.phone ? profile.phone.trim() : '',
      });
      setProfileSuccess(res.data?.message || 'Cập nhật thông tin cá nhân thành công!');
    } catch (err) {
      setProfileError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Cập nhật thông tin thất bại.'
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');

    if (formData.newPassword !== formData.confirmPassword) {
      setPwError('Mật khẩu xác nhận không khớp');
      return;
    }

    if (formData.oldPassword === formData.newPassword) {
      setPwError('Mật khẩu mới phải khác mật khẩu cũ');
      return;
    }

    try {
      setPwLoading(true);
      const res = await api.put('/auth/changepassword', {
        oldPassword: formData.oldPassword,
        newPassword: formData.newPassword,
      });

      setPwSuccess(res.data.message || 'Đổi mật khẩu thành công!');
      setFormData({
        oldPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
    } catch (err) {
      setPwError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message
      );
    } finally {
      setPwLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: '720px' }}>
      <div className="form-card" style={{ maxWidth: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
          <h2 style={{ margin: 0, color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <i className="fa-solid fa-user-gear"></i>
            Tài Khoản & Mật Khẩu
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => navigate(-1)}
          >
            <i className="fa-solid fa-arrow-left"></i> Quay lại
          </button>
        </div>

        <div className="tabs-container" style={{ marginBottom: '24px' }}>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => setActiveTab('profile')}
          >
            <i className="fa-solid fa-id-card"></i> Thông tin cá nhân
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'password' ? 'active' : ''}`}
            onClick={() => setActiveTab('password')}
          >
            <i className="fa-solid fa-key"></i> Đổi mật khẩu
          </button>
        </div>

        {activeTab === 'profile' ? (
          <div>
            {profileError && (
              <div style={{ background: '#fee2e2', color: '#b91c1c', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.9rem' }}>
                {profileError}
              </div>
            )}
            {profileSuccess && (
              <div style={{ background: '#dcfce7', color: '#15803d', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.9rem' }}>
                {profileSuccess}
              </div>
            )}

            {profileLoading ? (
              <div style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                <i className="fa-solid fa-spinner fa-spin" style={{ marginRight: '8px' }}></i>
                Đang tải thông tin cá nhân...
              </div>
            ) : (
              <>
                <div style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '12px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '14px 16px',
                  marginBottom: '20px',
                  fontSize: '0.88rem',
                  color: '#475569'
                }}>
                  <div>
                    <strong>Vai trò:</strong>{' '}
                    <span className={`role-tag role-${profile.role || 'reader'}`}>
                      {ROLE_LABELS[profile.role] || profile.role}
                    </span>
                  </div>
                  <div>
                    <strong>Trạng thái:</strong>{' '}
                    <span className="badge" style={{
                      background: profile.status === 'active' ? '#dcfce7' : '#fee2e2',
                      color: profile.status === 'active' ? '#15803d' : '#b91c1c',
                    }}>
                      {profile.status === 'active' ? 'Đang hoạt động' : 'Đã khóa'}
                    </span>
                  </div>
                  {profile.created_at && (
                    <div>
                      <strong>Ngày tạo:</strong>{' '}
                      {new Date(profile.created_at).toLocaleDateString('vi-VN')}
                    </div>
                  )}
                </div>

                <form onSubmit={handleProfileSubmit}>
                  <div className="form-group">
                    <label className="form-label">Tên đăng nhập (Username) *:</label>
                    <input
                      type="text"
                      name="username"
                      className="form-control"
                      value={profile.username}
                      onChange={handleProfileChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Họ và tên *:</label>
                    <input
                      type="text"
                      name="fullName"
                      className="form-control"
                      value={profile.fullName}
                      onChange={handleProfileChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Email *:</label>
                    <input
                      type="email"
                      name="email"
                      className="form-control"
                      value={profile.email}
                      onChange={handleProfileChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Số điện thoại:</label>
                    <input
                      type="text"
                      name="phone"
                      className="form-control"
                      placeholder="Nhập số điện thoại..."
                      value={profile.phone}
                      onChange={handleProfileChange}
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ width: '100%', justifyContent: 'center', padding: '12px' }}
                    disabled={profileSaving}
                  >
                    <i className="fa-solid fa-floppy-disk"></i>
                    {profileSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
                  </button>
                </form>
              </>
            )}
          </div>
        ) : (
          <div>
            {pwError && (
              <div style={{ background: '#fee2e2', color: '#b91c1c', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.9rem' }}>
                {pwError}
              </div>
            )}
            {pwSuccess && (
              <div style={{ background: '#dcfce7', color: '#15803d', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.9rem' }}>
                {pwSuccess}
              </div>
            )}

            <form onSubmit={handlePasswordSubmit}>
              <div className="form-group">
                <label className="form-label">Mật khẩu hiện tại *:</label>
                <input
                  className="form-control"
                  type="password"
                  name="oldPassword"
                  value={formData.oldPassword}
                  onChange={handlePasswordChange}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Mật khẩu mới *:</label>
                <input
                  className="form-control"
                  type="password"
                  name="newPassword"
                  value={formData.newPassword}
                  onChange={handlePasswordChange}
                  required
                />
                <small style={{ color: '#64748b' }}>
                  Tối thiểu 8 ký tự, gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt (@$!%*?&).
                </small>
              </div>

              <div className="form-group">
                <label className="form-label">Xác nhận mật khẩu mới *:</label>
                <input
                  className="form-control"
                  type="password"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handlePasswordChange}
                  required
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', padding: '12px' }}
                disabled={pwLoading}
              >
                <i className="fa-solid fa-key"></i>
                {pwLoading ? 'Đang xử lý...' : 'Đổi mật khẩu'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

export default ChangePassword;
