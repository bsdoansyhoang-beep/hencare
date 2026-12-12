import { useState, useEffect } from "react";

const COLORS = {
  blue: "#2B7FE0",
  blueSoft: "#EEF6FF",
  blueLight: "#60A5FA",
  green: "#16A34A",
  greenSoft: "#F0FDF4",
  yellow: "#D97706",
  yellowSoft: "#FFFBEB",
  red: "#DC2626",
  redSoft: "#FEF2F2",
  gray100: "#F3F4F6",
  gray200: "#E5E7EB",
  gray400: "#9CA3AF",
  gray600: "#4B5563",
  gray800: "#1F2937",
  white: "#FFFFFF",
};

const styles = {
  app: {
    fontFamily: "'Inter', -apple-system, sans-serif",
    maxWidth: 390,
    margin: "0 auto",
    minHeight: "100vh",
    background: COLORS.gray100,
    display: "flex",
    flexDirection: "column",
    position: "relative",
  },
  screen: {
    flex: 1,
    overflowY: "auto",
    paddingBottom: 80,
  },
  bottomNav: {
    position: "fixed",
    bottom: 0,
    left: "50%",
    transform: "translateX(-50%)",
    width: "100%",
    maxWidth: 390,
    background: COLORS.white,
    borderTop: `1px solid ${COLORS.gray200}`,
    display: "flex",
    zIndex: 100,
  },
  navItem: (active) => ({
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: "8px 0 6px",
    cursor: "pointer",
    gap: 2,
    background: "none",
    border: "none",
  }),
  navLabel: (active) => ({
    fontSize: 10,
    fontWeight: active ? 600 : 400,
    color: active ? COLORS.blue : COLORS.gray400,
  }),
  header: {
    background: COLORS.white,
    padding: "52px 20px 16px",
    borderBottom: `1px solid ${COLORS.gray200}`,
  },
  card: {
    background: COLORS.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  badge: (color, bg) => ({
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    background: bg,
    color: color,
    borderRadius: 999,
    padding: "4px 12px",
    fontWeight: 600,
    fontSize: 13,
  }),
  btn: (variant = "primary") => ({
    background: variant === "primary" ? COLORS.blue : variant === "ghost" ? "transparent" : COLORS.gray100,
    color: variant === "primary" ? COLORS.white : variant === "ghost" ? COLORS.blue : COLORS.gray800,
    border: variant === "ghost" ? `1.5px solid ${COLORS.blue}` : "none",
    borderRadius: 10,
    padding: "10px 18px",
    fontWeight: 600,
    fontSize: 14,
    cursor: "pointer",
    width: "100%",
  }),
  sectionTitle: {
    fontSize: 12,
    fontWeight: 600,
    color: COLORS.gray400,
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    marginBottom: 8,
  },
};

const inputFieldStyle = {
  width: "100%",
  border: `1.5px solid ${COLORS.gray200}`,
  borderRadius: 8,
  padding: "8px 10px",
  fontSize: 14,
  color: COLORS.gray800,
  marginTop: 4,
  outline: "none",
  fontFamily: "inherit",
};

const ADMIN_FIELDS = [
  ["hoTen", "Họ và tên"],
  ["ngaySinh", "Ngày sinh"],
  ["gioiTinh", "Giới tính"],
  ["maKCB", "Mã KCB"],
  ["diaChi", "Địa chỉ"],
  ["dienThoai", "Điện thoại"],
  ["doiTuong", "Đối tượng"],
  ["soThe", "Số thẻ BHYT"],
  ["hanThe", "Hạn thẻ"],
  ["chanDoan", "Chẩn đoán"],
];

// ===================== CLAUDE API HELPERS =====================

const ANTHROPIC_API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY;

async function callClaude(messages, { system, maxTokens = 1024 } = {}) {
  if (!ANTHROPIC_API_KEY) {
    throw new Error("VITE_ANTHROPIC_API_KEY chưa được cấu hình.");
  }
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: maxTokens,
      ...(system ? { system } : {}),
      messages,
    }),
  });
  if (!response.ok) {
    throw new Error(`Lỗi gọi API Claude (${response.status})`);
  }
  const data = await response.json();
  return data.content?.[0]?.text || "";
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const match = /^data:(.*);base64,(.*)$/.exec(reader.result || "");
      if (!match) return reject(new Error("Không đọc được ảnh."));
      resolve({ mediaType: match[1] || file.type || "image/jpeg", data: match[2] });
    };
    reader.onerror = () => reject(new Error("Không đọc được ảnh."));
    reader.readAsDataURL(file);
  });
}

async function extractPatientInfoFromImage(mediaType, base64Data) {
  const text = await callClaude(
    [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: base64Data } },
          {
            type: "text",
            text: 'Đây là ảnh chụp màn hình thông tin hành chính của một bệnh nhân lấy từ hệ thống bệnh viện. Hãy đọc kỹ và trả về CHỈ MỘT đối tượng JSON thuần (không markdown, không giải thích thêm) với các khóa sau (giá trị dạng chuỗi, để "" nếu ảnh không có thông tin đó): hoTen, ngaySinh (dd/mm/yyyy), gioiTinh, maKCB, diaChi, dienThoai, doiTuong, soThe, hanThe (dd/mm/yyyy), chanDoan.',
          },
        ],
      },
    ],
    { maxTokens: 1024 }
  );

  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("Không nhận dạng được dữ liệu từ ảnh.");
  return JSON.parse(match[0]);
}

function generatePatientId() {
  const seq = parseInt(localStorage.getItem("hencare_patient_seq") || "0", 10) + 1;
  localStorage.setItem("hencare_patient_seq", String(seq));
  return "BN" + String(seq).padStart(6, "0");
}

const ControlBadge = ({ level }) => {
  const map = {
    good: { label: "Kiểm soát tốt", color: COLORS.green, bg: COLORS.greenSoft, dot: "#22C55E" },
    partial: { label: "Kiểm soát một phần", color: COLORS.yellow, bg: COLORS.yellowSoft, dot: "#F59E0B" },
    poor: { label: "Không kiểm soát", color: COLORS.red, bg: COLORS.redSoft, dot: "#EF4444" },
  };
  const { label, color, bg, dot } = map[level];
  return (
    <span style={styles.badge(color, bg)}>
      <span style={{
        width: 8, height: 8, borderRadius: "50%", background: dot,
        boxShadow: level === "poor" ? `0 0 0 3px ${dot}40` : undefined,
        animation: level === "poor" ? "pulse 1.5s infinite" : undefined,
      }} />
      {label}
    </span>
  );
};

// ===================== SCREENS =====================

function HomeScreen({ onNav }) {
  const symptoms = [
    { label: "Ho", icon: "🤧", days: 2 },
    { label: "Khò khè", icon: "💨", days: 1 },
    { label: "Thức đêm", icon: "🌙", days: 0 },
  ];
  return (
    <div>
      <div style={{ background: `linear-gradient(135deg, #1D6FD8 0%, #2B7FE0 60%, #60A5FA 100%)`, padding: "52px 20px 24px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <p style={{ color: "rgba(255,255,255,0.7)", fontSize: 13, marginBottom: 2 }}>Xin chào, Mẹ Bảo!</p>
            <h1 style={{ color: COLORS.white, fontSize: 22, fontWeight: 700, marginBottom: 10 }}>HenCare</h1>
          </div>
          <div style={{
            width: 40, height: 40, borderRadius: "50%",
            background: "rgba(255,255,255,0.2)", display: "flex", alignItems: "center", justifyContent: "center",
            cursor: "pointer", fontSize: 18
          }}>🔔</div>
        </div>
        <div style={{
          background: "rgba(255,255,255,0.15)",
          borderRadius: 16, padding: "14px 16px",
          backdropFilter: "blur(8px)",
        }}>
          <p style={{ color: "rgba(255,255,255,0.8)", fontSize: 12, marginBottom: 6 }}>Bé Nguyễn Minh Bảo · 3 tuổi 2 tháng</p>
          <ControlBadge level="partial" />
          <div style={{ display: "flex", gap: 16, marginTop: 12 }}>
            {[
              { label: "Ngày không TC", value: "5" },
              { label: "Tuân thủ thuốc", value: "88%" },
              { label: "Tái khám", value: "15/8" },
            ].map(({ label, value }) => (
              <div key={label} style={{ flex: 1 }}>
                <div style={{ color: COLORS.white, fontSize: 18, fontWeight: 700 }}>{value}</div>
                <div style={{ color: "rgba(255,255,255,0.65)", fontSize: 10 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ padding: "16px 16px 0" }}>
        <p style={styles.sectionTitle}>Truy cập nhanh</p>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
          {[
            { icon: "📋", label: "Nhật ký hôm nay", color: COLORS.blueSoft, nav: "diary" },
            { icon: "💊", label: "Thuốc điều trị", color: "#FFF7ED", nav: "meds" },
            { icon: "🤖", label: "Chatbot AI", color: "#F5F3FF", nav: "chat" },
            { icon: "🚨", label: "Kế hoạch hành động", color: COLORS.redSoft, nav: "plan" },
            { icon: "🧑‍⚕️", label: "Hồ sơ bệnh nhân", color: "#ECFEFF", nav: "patients" },
          ].map(({ icon, label, color, nav }) => (
            <button key={label} onClick={() => onNav(nav)} style={{
              background: color, borderRadius: 14, padding: "14px 12px",
              border: "none", cursor: "pointer", textAlign: "left",
              display: "flex", flexDirection: "column", gap: 6,
            }}>
              <span style={{ fontSize: 24 }}>{icon}</span>
              <span style={{ fontSize: 13, fontWeight: 600, color: COLORS.gray800 }}>{label}</span>
            </button>
          ))}
        </div>

        <p style={styles.sectionTitle}>Tuần này</p>
        <div style={styles.card}>
          {symptoms.map(({ label, icon, days }) => (
            <div key={label} style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "8px 0", borderBottom: `1px solid ${COLORS.gray100}`
            }}>
              <span style={{ fontSize: 14, color: COLORS.gray800 }}>{icon} {label}</span>
              <span style={{
                fontSize: 12, fontWeight: 600,
                color: days > 0 ? COLORS.yellow : COLORS.green,
                background: days > 0 ? COLORS.yellowSoft : COLORS.greenSoft,
                borderRadius: 999, padding: "2px 10px",
              }}>{days > 0 ? `${days} ngày` : "Không có"}</span>
            </div>
          ))}
          <div style={{ marginTop: 10, padding: "10px 12px", background: COLORS.yellowSoft, borderRadius: 10, borderLeft: `3px solid ${COLORS.yellow}` }}>
            <p style={{ fontSize: 12, color: COLORS.yellow, fontWeight: 600, margin: 0 }}>⚠️ Bé đang ở vùng vàng — kiểm soát một phần</p>
            <p style={{ fontSize: 11, color: COLORS.gray600, margin: "4px 0 0" }}>Theo dõi sát và liên hệ bác sĩ nếu triệu chứng tăng</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function DiaryScreen() {
  const [checked, setChecked] = useState({});
  const [saved, setSaved] = useState(false);
  const items = [
    { id: "cough", icon: "🤧", label: "Ho" },
    { id: "wheeze", icon: "💨", label: "Khò khè" },
    { id: "breath", icon: "😮‍💨", label: "Khó thở" },
    { id: "night", icon: "🌙", label: "Thức giấc đêm" },
    { id: "rescue", icon: "💊", label: "Dùng thuốc cắt cơn" },
    { id: "er", icon: "🚑", label: "Đi cấp cứu" },
  ];
  const toggle = (id) => setChecked(p => ({ ...p, [id]: !p[id] }));
  const count = Object.values(checked).filter(Boolean).length;

  return (
    <div>
      <div style={styles.header}>
        <p style={{ fontSize: 12, color: COLORS.gray400, margin: 0 }}>Thứ Tư, 18/06/2026</p>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: COLORS.gray800, margin: "4px 0 0" }}>Nhật ký hôm nay</h2>
      </div>
      <div style={{ padding: 16 }}>
        <p style={styles.sectionTitle}>Bé hôm nay có...</p>
        <div style={styles.card}>
          {items.map(({ id, icon, label }) => (
            <div key={id} onClick={() => toggle(id)} style={{
              display: "flex", alignItems: "center", gap: 12,
              padding: "12px 0", borderBottom: `1px solid ${COLORS.gray100}`,
              cursor: "pointer",
            }}>
              <div style={{
                width: 22, height: 22, borderRadius: 6,
                border: `2px solid ${checked[id] ? COLORS.blue : COLORS.gray200}`,
                background: checked[id] ? COLORS.blue : COLORS.white,
                display: "flex", alignItems: "center", justifyContent: "center",
                flexShrink: 0,
              }}>
                {checked[id] && <span style={{ color: "white", fontSize: 13 }}>✓</span>}
              </div>
              <span style={{ fontSize: 18 }}>{icon}</span>
              <span style={{ fontSize: 15, color: COLORS.gray800, fontWeight: 500 }}>{label}</span>
            </div>
          ))}
        </div>

        {count > 0 && (
          <div style={{ background: count >= 2 ? COLORS.yellowSoft : COLORS.blueSoft, borderRadius: 12, padding: "12px 14px", marginBottom: 12, borderLeft: `3px solid ${count >= 2 ? COLORS.yellow : COLORS.blue}` }}>
            <p style={{ fontSize: 13, fontWeight: 600, color: count >= 2 ? COLORS.yellow : COLORS.blue, margin: 0 }}>
              {count >= 2 ? "⚠️ Bé có dấu hiệu cần theo dõi sát" : "ℹ️ Đã ghi nhận " + count + " triệu chứng"}
            </p>
          </div>
        )}

        <button
          onClick={() => setSaved(true)}
          style={{ ...styles.btn("primary"), opacity: saved ? 0.6 : 1 }}
          disabled={saved}
        >
          {saved ? "✓ Đã lưu hôm nay" : "Lưu nhật ký"}
        </button>
      </div>
    </div>
  );
}

function MedsScreen() {
  const [confirmed, setConfirmed] = useState({});
  const meds = [
    { id: "flix_am", name: "Flixotide 50mcg", time: "Sáng", dose: "2 nhát xịt", type: "ICS", color: COLORS.blueSoft, accent: COLORS.blue },
    { id: "flix_pm", name: "Flixotide 50mcg", time: "Tối", dose: "2 nhát xịt", type: "ICS", color: COLORS.blueSoft, accent: COLORS.blue },
    { id: "ventolin", name: "Ventolin 100mcg", time: "Khi cần", dose: "2 nhát xịt / lần", type: "SABA", color: "#FFF7ED", accent: "#EA580C" },
  ];
  return (
    <div>
      <div style={styles.header}>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: COLORS.gray800, margin: 0 }}>Thuốc điều trị</h2>
      </div>
      <div style={{ padding: 16 }}>
        <div style={{ background: COLORS.greenSoft, borderRadius: 12, padding: "12px 14px", marginBottom: 16, display: "flex", gap: 10, alignItems: "center" }}>
          <span style={{ fontSize: 22 }}>📊</span>
          <div>
            <p style={{ margin: 0, fontSize: 12, color: COLORS.gray600 }}>Tuân thủ thuốc tháng này</p>
            <p style={{ margin: 0, fontSize: 22, fontWeight: 700, color: COLORS.green }}>88%</p>
          </div>
        </div>

        <p style={styles.sectionTitle}>Lịch dùng thuốc</p>
        {meds.map(({ id, name, time, dose, type, color, accent }) => (
          <div key={id} style={{ ...styles.card, borderLeft: `4px solid ${accent}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <span style={{ fontSize: 11, fontWeight: 600, color: accent, background: color, borderRadius: 999, padding: "2px 8px" }}>{type}</span>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: COLORS.gray800, margin: "6px 0 2px" }}>{name}</h3>
                <p style={{ fontSize: 13, color: COLORS.gray600, margin: 0 }}>⏰ {time} · {dose}</p>
              </div>
              {type !== "SABA" && (
                <button
                  onClick={() => setConfirmed(p => ({ ...p, [id]: !p[id] }))}
                  style={{
                    background: confirmed[id] ? COLORS.green : COLORS.white,
                    color: confirmed[id] ? COLORS.white : COLORS.gray400,
                    border: `2px solid ${confirmed[id] ? COLORS.green : COLORS.gray200}`,
                    borderRadius: 10, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer",
                  }}
                >
                  {confirmed[id] ? "✓ Đã dùng" : "Xác nhận"}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PlanScreen() {
  const zones = [
    {
      id: "green", icon: "🟢", label: "Vùng xanh", sublabel: "Kiểm soát tốt",
      color: COLORS.green, bg: COLORS.greenSoft,
      title: "Không có triệu chứng",
      actions: ["Tiếp tục thuốc dự phòng hàng ngày", "Tái khám theo lịch hẹn", "Duy trì môi trường sạch, tránh khói bụi"],
    },
    {
      id: "yellow", icon: "🟡", label: "Vùng vàng", sublabel: "Cần chú ý",
      color: COLORS.yellow, bg: COLORS.yellowSoft,
      title: "Ho, khò khè tăng / thức giấc đêm",
      actions: ["Xịt Ventolin 2-4 nhát mỗi 20 phút (3 lần)", "Theo dõi nhịp thở mỗi 1 giờ", "Liên hệ bác sĩ nếu không cải thiện sau 1 giờ"],
    },
    {
      id: "red", icon: "🔴", label: "Vùng đỏ", sublabel: "Nguy hiểm",
      color: COLORS.red, bg: COLORS.redSoft,
      title: "Khó thở nặng / co kéo ngực / tím tái",
      actions: ["Xịt Ventolin ngay lập tức", "Gọi 115 hoặc đến cấp cứu", "KHÔNG để bé một mình"],
    },
  ];
  const [open, setOpen] = useState("yellow");
  return (
    <div>
      <div style={styles.header}>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: COLORS.gray800, margin: 0 }}>Kế hoạch hành động</h2>
        <p style={{ fontSize: 12, color: COLORS.gray400, margin: "4px 0 0" }}>Bé Nguyễn Minh Bảo · Bác sĩ Hoàng</p>
      </div>
      <div style={{ padding: 16 }}>
        {zones.map(({ id, icon, label, sublabel, color, bg, title, actions }) => (
          <div key={id} style={{
            borderRadius: 14, marginBottom: 10, overflow: "hidden",
            border: `1.5px solid ${open === id ? color : COLORS.gray200}`,
            background: open === id ? bg : COLORS.white,
          }}>
            <div onClick={() => setOpen(open === id ? null : id)} style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "14px 16px", cursor: "pointer",
            }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <span style={{ fontSize: 20 }}>{icon}</span>
                <div>
                  <p style={{ margin: 0, fontWeight: 700, fontSize: 15, color: open === id ? color : COLORS.gray800 }}>{label}</p>
                  <p style={{ margin: 0, fontSize: 12, color: COLORS.gray400 }}>{sublabel}</p>
                </div>
              </div>
              <span style={{ color: COLORS.gray400, fontSize: 14 }}>{open === id ? "▲" : "▼"}</span>
            </div>
            {open === id && (
              <div style={{ padding: "0 16px 14px", borderTop: `1px solid ${color}30` }}>
                <p style={{ fontSize: 13, fontWeight: 600, color, margin: "10px 0 8px" }}>{title}</p>
                {actions.map((a, i) => (
                  <div key={i} style={{ display: "flex", gap: 8, marginBottom: 6 }}>
                    <span style={{ color, fontWeight: 700, fontSize: 13, flexShrink: 0 }}>{i + 1}.</span>
                    <span style={{ fontSize: 13, color: COLORS.gray700 }}>{a}</span>
                  </div>
                ))}
                {id === "red" && (
                  <button style={{ ...styles.btn(), background: COLORS.red, color: "white", marginTop: 10 }}>
                    📞 Gọi 115
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ChatScreen() {
  const [messages, setMessages] = useState([
    { role: "ai", text: "Xin chào! Tôi là HenCare AI 🤖\n\nBé nhà bạn đang có triệu chứng gì? Tôi sẽ giúp đánh giá và đưa ra khuyến nghị phù hợp." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const send = async () => {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setInput("");
    const newMessages = [...messages, { role: "user", text: userMsg }];
    setMessages(newMessages);
    setLoading(true);

    try {
      const history = newMessages.map(m => ({
        role: m.role === "ai" ? "assistant" : "user",
        content: m.text,
      }));

      const reply = await callClaude(history, {
        maxTokens: 1000,
        system: `Bạn là chatbot AI của ứng dụng HenCare — hỗ trợ phụ huynh quản lý hen phế quản trẻ dưới 5 tuổi.

Hướng dẫn:
- Trả lời bằng tiếng Việt, ngắn gọn, thân thiện
- Hỏi thêm triệu chứng cụ thể khi cần
- Đưa ra khuyến nghị theo 3 vùng: xanh/vàng/đỏ
- KHÔNG chẩn đoán xác định, KHÔNG thay thế bác sĩ
- Khi có dấu hiệu nguy hiểm: yêu cầu đến cơ sở y tế ngay
- Mỗi câu trả lời tối đa 150 từ
- Dùng emoji phù hợp để dễ đọc`,
      });
      setMessages(prev => [...prev, { role: "ai", text: reply || "Xin lỗi, có lỗi xảy ra. Vui lòng thử lại." }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: "ai", text: err.message?.includes("VITE_ANTHROPIC_API_KEY") ? "⚠️ Chatbot chưa được cấu hình API key (VITE_ANTHROPIC_API_KEY)." : "Lỗi kết nối. Vui lòng thử lại." }]);
    }
    setLoading(false);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      <div style={styles.header}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 36, height: 36, borderRadius: "50%", background: `linear-gradient(135deg, ${COLORS.blue}, #818CF8)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>🤖</div>
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: COLORS.gray800, margin: 0 }}>HenCare AI</h2>
            <p style={{ fontSize: 11, color: COLORS.green, margin: 0 }}>● Hoạt động 24/7</p>
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "12px 16px", paddingBottom: 80 }}>
        {messages.map((m, i) => (
          <div key={i} style={{
            display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start",
            marginBottom: 10,
          }}>
            <div style={{
              maxWidth: "78%",
              background: m.role === "user" ? COLORS.blue : COLORS.white,
              color: m.role === "user" ? COLORS.white : COLORS.gray800,
              borderRadius: m.role === "user" ? "14px 14px 2px 14px" : "14px 14px 14px 2px",
              padding: "10px 14px",
              fontSize: 14,
              lineHeight: 1.5,
              boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
              whiteSpace: "pre-wrap",
            }}>
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display: "flex", gap: 6, padding: "10px 14px" }}>
            {[0, 1, 2].map(i => (
              <div key={i} style={{
                width: 8, height: 8, borderRadius: "50%", background: COLORS.blue,
                animation: `bounce 1s ${i * 0.2}s infinite`,
              }} />
            ))}
          </div>
        )}
      </div>

      <div style={{
        position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)",
        width: "100%", maxWidth: 390,
        padding: "10px 16px", background: COLORS.white, borderTop: `1px solid ${COLORS.gray200}`,
        display: "flex", gap: 10,
      }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === "Enter" && send()}
          placeholder="Bé đang có triệu chứng gì?"
          style={{
            flex: 1, border: `1.5px solid ${COLORS.gray200}`, borderRadius: 20,
            padding: "10px 16px", fontSize: 14, outline: "none",
            color: COLORS.gray800,
          }}
        />
        <button onClick={send} disabled={loading || !input.trim()} style={{
          width: 40, height: 40, borderRadius: "50%",
          background: input.trim() && !loading ? COLORS.blue : COLORS.gray200,
          border: "none", cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center",
          flexShrink: 0,
        }}>➤</button>
      </div>

      <div style={{ height: 60 }} />
      <div style={{
        position: "fixed", bottom: 70, left: "50%", transform: "translateX(-50%)",
        width: "calc(100% - 32px)", maxWidth: 358,
        background: COLORS.yellowSoft, borderRadius: 10, padding: "8px 12px",
        fontSize: 11, color: COLORS.yellow, textAlign: "center",
      }}>
        ⚠️ AI HenCare không thay thế tư vấn của bác sĩ
      </div>
    </div>
  );
}

function ReportScreen() {
  const weekData = [
    { day: "T2", sym: 3, med: 1 },
    { day: "T3", sym: 1, med: 0 },
    { day: "T4", sym: 2, med: 0 },
    { day: "T5", sym: 0, med: 0 },
    { day: "T6", sym: 1, med: 0 },
    { day: "T7", sym: 2, med: 1 },
    { day: "CN", sym: 1, med: 0 },
  ];
  const max = 5;
  return (
    <div>
      <div style={styles.header}>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: COLORS.gray800, margin: 0 }}>Báo cáo tiến triển</h2>
      </div>
      <div style={{ padding: 16 }}>
        <p style={styles.sectionTitle}>Tuần này (11–17/06/2026)</p>
        <div style={styles.card}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 100 }}>
            {weekData.map(({ day, sym, med }) => (
              <div key={day} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                <div style={{ width: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", height: 70, gap: 2 }}>
                  {med > 0 && <div style={{ width: "100%", height: (med / max) * 70, background: "#F97316", borderRadius: "4px 4px 0 0" }} />}
                  <div style={{ width: "100%", height: (sym / max) * 70, background: sym > 2 ? COLORS.yellow : COLORS.blue, borderRadius: med > 0 ? 0 : "4px 4px 0 0", opacity: 0.8 }} />
                </div>
                <span style={{ fontSize: 10, color: COLORS.gray400 }}>{day}</span>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
            <span style={{ fontSize: 11, color: COLORS.gray400, display: "flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: COLORS.blue, display: "inline-block" }} /> Triệu chứng
            </span>
            <span style={{ fontSize: 11, color: COLORS.gray400, display: "flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: "#F97316", display: "inline-block" }} /> Ventolin
            </span>
          </div>
        </div>

        <p style={styles.sectionTitle}>Tổng kết tháng 6</p>
        {[
          { label: "Ngày không triệu chứng", value: "12 / 17 ngày", color: COLORS.green },
          { label: "Tuân thủ Flixotide", value: "88%", color: COLORS.blue },
          { label: "Dùng Ventolin cắt cơn", value: "3 lần", color: "#F97316" },
          { label: "Đợt cấp", value: "0 lần", color: COLORS.green },
        ].map(({ label, value, color }) => (
          <div key={label} style={{ ...styles.card, padding: "12px 14px", marginBottom: 8, display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontSize: 13, color: COLORS.gray600 }}>{label}</span>
            <span style={{ fontSize: 14, fontWeight: 700, color }}>{value}</span>
          </div>
        ))}

        <button style={{ ...styles.btn("ghost"), marginTop: 8 }}>
          📄 Xuất báo cáo PDF tái khám
        </button>
      </div>
    </div>
  );
}

function PatientsScreen({ patients, onAdd, onOpen }) {
  return (
    <div>
      <div style={styles.header}>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: COLORS.gray800, margin: 0 }}>Hồ sơ bệnh nhân</h2>
      </div>
      <div style={{ padding: 16 }}>
        <button onClick={onAdd} style={styles.btn("primary")}>📷 Thêm bệnh nhân mới</button>

        {patients.length === 0 ? (
          <p style={{ textAlign: "center", color: COLORS.gray400, fontSize: 13, marginTop: 24 }}>
            Chưa có hồ sơ nào.<br />Tải ảnh thông tin bệnh nhân để tạo hồ sơ đầu tiên.
          </p>
        ) : (
          <div style={{ marginTop: 16 }}>
            <p style={styles.sectionTitle}>Danh sách ({patients.length})</p>
            {patients.map((p) => (
              <div key={p.id} onClick={() => onOpen(p.id)} style={{ ...styles.card, cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <p style={{ margin: 0, fontWeight: 700, fontSize: 15, color: COLORS.gray800 }}>{p.hoTen || "(Chưa có tên)"}</p>
                  <p style={{ margin: "2px 0 0", fontSize: 12, color: COLORS.gray400 }}>
                    Mã BN: {p.id}{p.maKCB ? ` · Mã KCB: ${p.maKCB}` : ""}
                  </p>
                </div>
                <span style={{ color: COLORS.gray400, fontSize: 18 }}>›</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PatientFormScreen({ existingPatient, onSave, onCancel }) {
  const [patientId] = useState(() => existingPatient?.id || generatePatientId());
  const [photoPreview, setPhotoPreview] = useState(null);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(() => ({
    hoTen: "", ngaySinh: "", gioiTinh: "", maKCB: "", diaChi: "",
    dienThoai: "", doiTuong: "", soThe: "", hanThe: "", chanDoan: "",
    tienSuBenh: "", ghiChu: "",
    ...existingPatient,
  }));
  const [meds, setMeds] = useState(existingPatient?.thuocDieuTri || []);

  const setField = (key) => (e) => setForm((p) => ({ ...p, [key]: e.target.value }));

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setExtracting(true);
    try {
      const { mediaType, data } = await fileToBase64(file);
      setPhotoPreview(`data:${mediaType};base64,${data}`);
      const extracted = await extractPatientInfoFromImage(mediaType, data);
      setForm((p) => ({ ...p, ...extracted }));
    } catch (err) {
      setError(err.message?.includes("VITE_ANTHROPIC_API_KEY")
        ? "⚠️ Chưa cấu hình API key (VITE_ANTHROPIC_API_KEY). Vui lòng nhập thông tin thủ công."
        : "Không nhận dạng được thông tin từ ảnh. Vui lòng kiểm tra lại ảnh hoặc nhập thủ công.");
    }
    setExtracting(false);
  };

  const addMed = () => setMeds((p) => [...p, { ten: "", lieuLuong: "", tanSuat: "" }]);
  const updateMed = (i, key, value) => setMeds((p) => p.map((m, idx) => (idx === i ? { ...m, [key]: value } : m)));
  const removeMed = (i) => setMeds((p) => p.filter((_, idx) => idx !== i));

  const handleSave = () => {
    onSave({ ...form, id: patientId, thuocDieuTri: meds, createdAt: existingPatient?.createdAt || new Date().toISOString() });
  };

  return (
    <div>
      <div style={styles.header}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button onClick={onCancel} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: COLORS.gray800, padding: 0 }}>←</button>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: COLORS.gray800, margin: 0 }}>
            {existingPatient ? "Hồ sơ bệnh nhân" : "Thêm bệnh nhân mới"}
          </h2>
        </div>
      </div>

      <div style={{ padding: 16 }}>
        <div style={{ ...styles.card, textAlign: "center" }}>
          <p style={{ fontSize: 12, color: COLORS.gray400, margin: "0 0 4px" }}>Mã bệnh nhân</p>
          <p style={{ fontSize: 20, fontWeight: 700, color: COLORS.blue, margin: 0 }}>{patientId}</p>
        </div>

        <p style={styles.sectionTitle}>Ảnh thông tin bệnh nhân</p>
        <label style={{
          ...styles.card, display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
          border: `1.5px dashed ${COLORS.gray200}`, cursor: "pointer",
        }}>
          {photoPreview ? (
            <img src={photoPreview} alt="Ảnh bệnh nhân" style={{ maxWidth: "100%", maxHeight: 200, borderRadius: 10, objectFit: "contain" }} />
          ) : (
            <>
              <span style={{ fontSize: 28 }}>📷</span>
              <span style={{ fontSize: 13, color: COLORS.gray600, fontWeight: 600 }}>Chụp ảnh / Tải ảnh thông tin bệnh nhân</span>
              <span style={{ fontSize: 11, color: COLORS.gray400 }}>Hệ thống sẽ tự động nhận dạng thông tin hành chính</span>
            </>
          )}
          <input type="file" accept="image/*" style={{ display: "none" }} onChange={handleFile} />
        </label>
        {extracting && <p style={{ fontSize: 12, color: COLORS.blue, textAlign: "center", marginTop: 6 }}>⏳ Đang nhận dạng thông tin từ ảnh...</p>}
        {error && <p style={{ fontSize: 12, color: COLORS.red, textAlign: "center", marginTop: 6 }}>{error}</p>}

        <p style={styles.sectionTitle}>Thông tin hành chính</p>
        <div style={styles.card}>
          {ADMIN_FIELDS.map(([key, label]) => (
            <div key={key} style={{ marginBottom: 10 }}>
              <label style={{ fontSize: 12, color: COLORS.gray400, fontWeight: 600 }}>{label}</label>
              <input value={form[key] || ""} onChange={setField(key)} style={inputFieldStyle} />
            </div>
          ))}
        </div>

        <p style={styles.sectionTitle}>Thông tin điều trị (tự nhập)</p>
        <div style={styles.card}>
          <label style={{ fontSize: 12, color: COLORS.gray400, fontWeight: 600 }}>Tiền sử bệnh</label>
          <textarea value={form.tienSuBenh || ""} onChange={setField("tienSuBenh")} rows={3} style={{ ...inputFieldStyle, resize: "vertical" }} />

          <label style={{ fontSize: 12, color: COLORS.gray400, fontWeight: 600, marginTop: 12, display: "block" }}>Thuốc đang dùng</label>
          {meds.map((m, i) => (
            <div key={i} style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <input placeholder="Tên thuốc" value={m.ten} onChange={(e) => updateMed(i, "ten", e.target.value)} style={{ ...inputFieldStyle, flex: 2, marginTop: 0 }} />
              <input placeholder="Liều lượng" value={m.lieuLuong} onChange={(e) => updateMed(i, "lieuLuong", e.target.value)} style={{ ...inputFieldStyle, flex: 1, marginTop: 0 }} />
              <input placeholder="Tần suất" value={m.tanSuat} onChange={(e) => updateMed(i, "tanSuat", e.target.value)} style={{ ...inputFieldStyle, flex: 1, marginTop: 0 }} />
              <button onClick={() => removeMed(i)} style={{ border: "none", background: "none", color: COLORS.red, fontSize: 16, cursor: "pointer", padding: "0 4px" }}>✕</button>
            </div>
          ))}
          <button onClick={addMed} style={{ ...styles.btn("ghost"), marginTop: 8 }}>+ Thêm thuốc</button>

          <label style={{ fontSize: 12, color: COLORS.gray400, fontWeight: 600, marginTop: 12, display: "block" }}>Ghi chú</label>
          <textarea value={form.ghiChu || ""} onChange={setField("ghiChu")} rows={2} style={{ ...inputFieldStyle, resize: "vertical" }} />
        </div>

        <button onClick={handleSave} disabled={extracting} style={{ ...styles.btn("primary"), opacity: extracting ? 0.6 : 1 }}>
          💾 Lưu hồ sơ bệnh nhân
        </button>
      </div>
    </div>
  );
}

// ===================== MAIN APP =====================
const NAV = [
  { id: "home", icon: "🏠", label: "Trang chủ" },
  { id: "diary", icon: "📋", label: "Nhật ký" },
  { id: "chat", icon: "🤖", label: "AI Chat" },
  { id: "meds", icon: "💊", label: "Thuốc" },
  { id: "report", icon: "📊", label: "Báo cáo" },
];

export default function HenCare() {
  const [tab, setTab] = useState("home");
  const [patients, setPatients] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("hencare_patients") || "[]");
    } catch {
      return [];
    }
  });
  const [editingPatient, setEditingPatient] = useState(null);

  useEffect(() => {
    localStorage.setItem("hencare_patients", JSON.stringify(patients));
  }, [patients]);

  const savePatient = (patient) => {
    setPatients((prev) => {
      const idx = prev.findIndex((p) => p.id === patient.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = patient;
        return copy;
      }
      return [...prev, patient];
    });
  };

  const screen = {
    home: <HomeScreen onNav={setTab} />,
    diary: <DiaryScreen />,
    meds: <MedsScreen />,
    plan: <PlanScreen />,
    chat: <ChatScreen />,
    report: <ReportScreen />,
    patients: (
      <PatientsScreen
        patients={patients}
        onAdd={() => { setEditingPatient(null); setTab("patientForm"); }}
        onOpen={(id) => { setEditingPatient(patients.find((p) => p.id === id) || null); setTab("patientForm"); }}
      />
    ),
    patientForm: (
      <PatientFormScreen
        existingPatient={editingPatient}
        onSave={(p) => { savePatient(p); setTab("patients"); }}
        onCancel={() => setTab("patients")}
      />
    ),
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #E5E7EB; }
        @keyframes pulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(239,68,68,0.4); }
          50% { box-shadow: 0 0 0 6px rgba(239,68,68,0); }
        }
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-6px); }
        }
        ::-webkit-scrollbar { width: 0; }
      `}</style>
      <div style={styles.app}>
        <div style={styles.screen}>
          {screen[tab] || screen.home}
        </div>
        {tab !== "chat" && (
          <nav style={styles.bottomNav}>
            {NAV.map(({ id, icon, label }) => (
              <button key={id} style={styles.navItem(tab === id)} onClick={() => setTab(id)}>
                <span style={{ fontSize: 20 }}>{icon}</span>
                <span style={styles.navLabel(tab === id)}>{label}</span>
                {tab === id && (
                  <span style={{ width: 4, height: 4, borderRadius: "50%", background: COLORS.blue }} />
                )}
              </button>
            ))}
          </nav>
        )}
      </div>
    </>
  );
}
