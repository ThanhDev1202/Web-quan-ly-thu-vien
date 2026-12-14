import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/api';

const WELCOME_MESSAGE = {
  sender: 'bot',
  text:
    'Xin chào! Tôi là Trợ lý AI Thư viện. Tôi có thể tra cứu trực tiếp sách, tác giả, thể loại từ cơ sở dữ liệu và giải đáp các câu hỏi thường gặp cho bạn.',
  mode: 'welcome',
};

const QUICK_SUGGESTIONS = [
  'Thư viện có bao nhiêu sách?',
  'Có những thể loại sách nào?',
  'Cách mượn sách như thế nào?',
  'Tìm sách theo tác giả',
];

const MODE_LABELS = {
  function_calling: { label: 'Tra cứu CSDL', icon: 'fa-database', cls: 'db' },
  faq: { label: 'Trả lời nhanh (FAQ)', icon: 'fa-bolt', cls: 'faq' },
  filter: { label: 'Bộ lọc ngôn từ', icon: 'fa-shield-halved', cls: 'filter' },
  llm_chat: { label: 'Trợ lý AI', icon: 'fa-sparkles', cls: 'llm' },
};

export default function AIChatBot() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, isOpen]);

  const sendMessage = async (rawText) => {
    const userText = String(rawText || '').trim();
    if (!userText || loading) return;

    // Build compact conversation history (exclude welcome & blocked filter messages)
    const history = messages
      .filter((m) => m.mode !== 'welcome' && m.mode !== 'filter' && !m.isError)
      .slice(-6)
      .map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text,
      }));

    setInput('');
    setMessages((prev) => [...prev, { sender: 'user', text: userText }]);
    setLoading(true);

    try {
      const res = await api.post('/chatbot/chat', {
        prompt: userText,
        history,
      });
      const data = res.data || {};
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: data.reply || 'Tôi chưa có câu trả lời phù hợp.',
          mode: data.mode || 'llm_chat',
          sources: Array.isArray(data.sources) ? data.sources : [],
          toolCalls: Array.isArray(data.toolCalls) ? data.toolCalls : [],
        },
      ]);
    } catch (err) {
      const msg = err.response?.data?.error || 'Có lỗi xảy ra khi kết nối máy chủ AI.';
      setMessages((prev) => [
        ...prev,
        { sender: 'bot', text: msg, isError: true },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleReset = () => {
    if (loading) return;
    setMessages([WELCOME_MESSAGE]);
  };

  return (
    <>
      <button
        type="button"
        className="ai-chat-btn"
        onClick={() => setIsOpen(!isOpen)}
        title="Trò chuyện cùng AI Thư viện"
      >
        <i className={`fa-solid ${isOpen ? 'fa-xmark' : 'fa-robot'}`}></i>
      </button>

      {isOpen && (
        <div className="chat-window">
          <div className="chat-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <i className="fa-solid fa-sparkles"></i>
              <span>Trợ lý AI Thư viện</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                onClick={handleReset}
                title="Làm mới hội thoại"
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'rgba(255,255,255,0.85)',
                  cursor: 'pointer',
                  fontSize: '0.95rem',
                }}
              >
                <i className="fa-solid fa-rotate-right"></i>
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Đóng"
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'white',
                  cursor: 'pointer',
                  fontSize: '1.1rem',
                }}
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
          </div>

          <div className="chat-messages">
            {messages.map((m, idx) => {
              const meta = m.sender === 'bot' ? MODE_LABELS[m.mode] : null;
              return (
                <div
                  key={idx}
                  className={`chat-msg ${m.sender}${m.mode === 'filter' ? ' chat-msg-warning' : ''}${m.isError ? ' chat-msg-error' : ''}`}
                >
                  {meta && (
                    <div
                      className={`chat-mode-tag chat-mode-${meta.cls}`}
                      title={
                        m.toolCalls?.length
                          ? `Hàm đã gọi: ${m.toolCalls.map((t) => t.name).join(', ')}`
                          : meta.label
                      }
                    >
                      <i className={`fa-solid ${meta.icon}`}></i>
                      <span>{meta.label}</span>
                    </div>
                  )}

                  <div className="chat-msg-text">{m.text}</div>

                  {m.sources && m.sources.length > 0 && (
                    <div className="chat-sources">
                      <div className="chat-sources-label">
                        <i className="fa-solid fa-book"></i> Sách liên quan:
                      </div>
                      <div className="chat-sources-list">
                        {m.sources.map((src) => (
                          <button
                            key={src.bookId}
                            type="button"
                            className="chat-source-chip"
                            onClick={() => {
                              navigate(`/books/${src.bookId}`);
                              setIsOpen(false);
                            }}
                          >
                            <i className="fa-solid fa-arrow-up-right-from-square"></i>
                            <span>{src.title}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {messages.length === 1 && !loading && (
              <div className="chat-suggestions">
                {QUICK_SUGGESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="chat-suggestion-chip"
                    onClick={() => sendMessage(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="chat-msg bot">
                <i className="fa-solid fa-spinner fa-spin" style={{ marginRight: 6 }}></i>
                <i>Đang tra cứu & xử lý...</i>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSend} className="chat-input-bar">
            <input
              type="text"
              className="form-control"
              placeholder="Hỏi về sách, tác giả, thể loại..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
            />
            <button type="submit" className="btn btn-primary" disabled={loading || !input.trim()}>
              <i className="fa-solid fa-paper-plane"></i>
            </button>
          </form>
        </div>
      )}
    </>
  );
}
