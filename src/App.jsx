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
// Mọi lời gọi Claude đi qua hàm máy chủ /api/claude (Vercel: api/claude.js, Netlify: netlify/functions/claude.mjs),
// nên API key chỉ nằm trên máy chủ, không lộ trong mã nguồn trình duyệt.

const CLAUDE_ENDPOINT = "/api/claude";

async function callClaudeFunction(payload) {
  let response;
  try {
    response = await fetch(CLAUDE_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error("Không kết nối được máy chủ. Kiểm tra mạng và thử lại.");
  }
  const data = await response.json().catch(() => null);
  if (!data) {
    throw new Error("Máy chủ AI chưa được triển khai (không tìm thấy /api/claude).");
  }
  if (!response.ok) {
    if (data.error === "NO_API_KEY") {
      throw new Error("Chưa cấu hình ANTHROPIC_API_KEY trên máy chủ (Vercel/Netlify).");
    }
    throw new Error(data.error || `Lỗi máy chủ (${response.status}).`);
  }
  return data;
}

// Thu nhỏ ảnh (ảnh iPhone thường 3–5 MB) về JPEG tối đa 1600px để gửi nhanh và nằm trong giới hạn của Netlify.
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Không đọc được ảnh. Hãy thử ảnh JPEG hoặc PNG.")); };
    img.src = url;
  });
}

async function prepareImage(file, maxSide = 1600) {
  const img = await loadImage(file);
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return { dataUrl, mediaType: "image/jpeg", data: dataUrl.split(",")[1] };
}

async function extractPatientInfoFromImage(mediaType, base64Data) {
  const { patient } = await callClaudeFunction({ action: "extract", image: { mediaType, data: base64Data } });
  return patient || {};
}

function generatePatientId() {
  const seq = parseInt(localStorage.getItem("hencare_patient_seq") || "0", 10) + 1;
  localStorage.setItem("hencare_patient_seq", String(seq));
  return "BN" + String(seq).padStart(6, "0");
}

// ===================== DATE HELPERS =====================

// "20/12/2023" -> Date
function parseVNDate(str) {
  const m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec((str || "").trim());
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return isNaN(d) ? null : d;
}

// "2026-12-20" (input type=date) -> Date
function parseISODate(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str || "");
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

function formatVNDate(iso) {
  const d = parseISODate(iso);
  return d ? `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}` : "";
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Tuổi theo cách ghi của bệnh viện: dưới 6 tuổi tính theo tháng.
function formatAge(ngaySinh) {
  const dob = parseVNDate(ngaySinh);
  if (!dob) return "";
  const now = new Date();
  let months = (now.getFullYear() - dob.getFullYear()) * 12 + (now.getMonth() - dob.getMonth());
  if (now.getDate() < dob.getDate()) months -= 1;
  if (months < 0) return "";
  if (months < 72) return `${months} tháng tuổi`;
  return `${Math.floor(months / 12)} tuổi`;
}

// Số ngày từ hôm nay đến ngày tái khám (âm = đã quá hẹn).
function daysUntil(iso) {
  const d = parseISODate(iso);
  if (!d) return null;
  const t = new Date();
  const today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  return Math.round((d - today) / 86400000);
}

function FollowUpBadge({ iso }) {
  const days = daysUntil(iso);
  if (days === null) return null;
  let text, color, bg;
  if (days < 0) { text = `Quá hẹn ${-days} ngày`; color = COLORS.red; bg = COLORS.redSoft; }
  else if (days === 0) { text = "Tái khám hôm nay"; color = COLORS.yellow; bg = COLORS.yellowSoft; }
  else if (days <= 3) { text = `Tái khám sau ${days} ngày`; color = COLORS.yellow; bg = COLORS.yellowSoft; }
  else { text = `Tái khám ${formatVNDate(iso)}`; color = COLORS.blue; bg = COLORS.blueSoft; }
  return <span style={{ fontSize: 11, fontWeight: 600, color, background: bg, borderRadius: 999, padding: "2px 8px" }}>{text}</span>;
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

      const { reply } = await callClaudeFunction({ action: "chat", messages: history });
      setMessages(prev => [...prev, { role: "ai", text: reply || "Xin lỗi, có lỗi xảy ra. Vui lòng thử lại." }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: "ai", text: "⚠️ " + (err.message || "Lỗi kết nối. Vui lòng thử lại.") }]);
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

const labelStyle = { fontSize: 12, color: COLORS.gray400, fontWeight: 600, display: "block" };

const EMPTY_MED = { ten: "", lieuLuong: "", cachDung: "", soNgay: "" };

function PatientsScreen({ patients, onAddFromPhoto, onAddManual, onOpen }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const list = patients
    .filter((p) => !q || [p.hoTen, p.id, p.maKCB, p.dienThoai, p.soThe].some((v) => (v || "").toLowerCase().includes(q)))
    .sort((a, b) => {
      // Ai sắp đến hạn tái khám (hoặc đã quá hẹn) lên đầu.
      const da = daysUntil(a.ngayTaiKham), db = daysUntil(b.ngayTaiKham);
      if (da === null && db === null) return (b.createdAt || "").localeCompare(a.createdAt || "");
      if (da === null) return 1;
      if (db === null) return -1;
      return da - db;
    });

  const handlePick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onAddFromPhoto(file);
  };

  return (
    <div>
      <div style={styles.header}>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: COLORS.gray800, margin: 0 }}>Hồ sơ bệnh nhân</h2>
      </div>
      <div style={{ padding: 16 }}>
        <label style={{ ...styles.btn("primary"), display: "block", textAlign: "center" }}>
          📷 Tải ảnh để tạo hồ sơ mới
          <input type="file" accept="image/*" style={{ display: "none" }} onChange={handlePick} />
        </label>
        <p style={{ fontSize: 11, color: COLORS.gray400, textAlign: "center", margin: "6px 0 10px" }}>
          Hệ thống tự nhận dạng thông tin hành chính từ ảnh. Phần điều trị bạn tự điền.
        </p>
        <button onClick={onAddManual} style={styles.btn("ghost")}>✍️ Nhập thủ công</button>

        {patients.length === 0 ? (
          <p style={{ textAlign: "center", color: COLORS.gray400, fontSize: 13, marginTop: 24 }}>
            Chưa có hồ sơ nào.<br />Tải ảnh thông tin bệnh nhân để tạo hồ sơ đầu tiên.
          </p>
        ) : (
          <div style={{ marginTop: 16 }}>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="🔍 Tìm theo tên, mã BN, mã KCB, SĐT..."
              style={{ ...inputFieldStyle, marginTop: 0, marginBottom: 12, background: COLORS.white }}
            />
            <p style={styles.sectionTitle}>Danh sách ({list.length})</p>
            {list.map((p) => (
              <div key={p.id} onClick={() => onOpen(p.id)} style={{ ...styles.card, cursor: "pointer", display: "flex", gap: 12, alignItems: "center" }}>
                <div style={{
                  width: 40, height: 40, borderRadius: "50%", background: COLORS.blueSoft, color: COLORS.blue,
                  display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, flexShrink: 0,
                }}>{(p.hoTen || "?").trim().split(/\s+/).pop()?.[0]?.toUpperCase() || "?"}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontWeight: 700, fontSize: 15, color: COLORS.gray800 }}>{p.hoTen || "(Chưa có tên)"}</p>
                  <p style={{ margin: "2px 0 4px", fontSize: 12, color: COLORS.gray400 }}>
                    {[p.id, formatAge(p.ngaySinh), p.gioiTinh].filter(Boolean).join(" · ")}
                  </p>
                  <FollowUpBadge iso={p.ngayTaiKham} />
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

function PatientFormScreen({ existingPatient, initialFile, onSave, onDelete, onCancel }) {
  const [patientId] = useState(() => existingPatient?.id || generatePatientId());
  const [photoPreview, setPhotoPreview] = useState(null);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState("");
  const [autoFilled, setAutoFilled] = useState({});
  const [form, setForm] = useState(() => ({
    hoTen: "", ngaySinh: "", gioiTinh: "", maKCB: "", diaChi: "",
    dienThoai: "", doiTuong: "", soThe: "", hanThe: "", chanDoan: "",
    ngayKham: todayISO(), ngayTaiKham: "", tienSuBenh: "", loiDan: "", ghiChu: "",
    ...existingPatient,
  }));
  const [meds, setMeds] = useState(existingPatient?.thuocDieuTri || []);

  const setField = (key) => (e) => {
    const value = e.target.value;
    setForm((p) => ({ ...p, [key]: value }));
    setAutoFilled((p) => ({ ...p, [key]: false }));
  };

  const processFile = async (file) => {
    setError("");
    setExtracting(true);
    try {
      const { dataUrl, mediaType, data } = await prepareImage(file);
      setPhotoPreview(dataUrl);
      const extracted = await extractPatientInfoFromImage(mediaType, data);
      // Chỉ ghi đè các ô AI đọc được, không xoá những gì đã nhập.
      const found = Object.fromEntries(
        ADMIN_FIELDS.map(([k]) => [k, extracted[k]]).filter(([, v]) => typeof v === "string" && v.trim())
      );
      if (Object.keys(found).length === 0) {
        setError("Không tìm thấy thông tin bệnh nhân trong ảnh. Vui lòng chụp rõ hơn hoặc nhập thủ công.");
      }
      setForm((p) => ({ ...p, ...found }));
      setAutoFilled(Object.fromEntries(Object.keys(found).map((k) => [k, true])));
    } catch (err) {
      setError(`${err.message || "Không nhận dạng được ảnh."} Bạn vẫn có thể nhập thủ công.`);
    }
    setExtracting(false);
  };

  useEffect(() => {
    if (initialFile) processFile(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) processFile(file);
  };

  const addMed = () => setMeds((p) => [...p, { ...EMPTY_MED }]);
  const updateMed = (i, key, value) => setMeds((p) => p.map((m, idx) => (idx === i ? { ...m, [key]: value } : m)));
  const removeMed = (i) => setMeds((p) => p.filter((_, idx) => idx !== i));

  const setFollowUpAfter = (days) => {
    const base = parseISODate(form.ngayKham) || new Date();
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    setForm((p) => ({ ...p, ngayTaiKham: iso }));
  };

  const handleSave = () => {
    if (!form.hoTen.trim()) {
      setError("Vui lòng nhập họ tên bệnh nhân trước khi lưu.");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    onSave({
      ...form,
      id: patientId,
      thuocDieuTri: meds.filter((m) => m.ten.trim()),
      createdAt: existingPatient?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDelete = () => {
    if (window.confirm(`Xoá hồ sơ ${form.hoTen || patientId}? Thao tác này không hoàn tác được.`)) onDelete(patientId);
  };

  const age = formatAge(form.ngaySinh);

  return (
    <div>
      <div style={styles.header}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button onClick={onCancel} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: COLORS.gray800, padding: 0 }}>←</button>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: COLORS.gray800, margin: 0 }}>
            {existingPatient ? "Hồ sơ bệnh nhân" : "Đăng ký bệnh nhân mới"}
          </h2>
        </div>
      </div>

      <div style={{ padding: 16 }}>
        <div style={{ ...styles.card, textAlign: "center" }}>
          <p style={{ fontSize: 12, color: COLORS.gray400, margin: "0 0 4px" }}>Mã bệnh nhân</p>
          <p style={{ fontSize: 20, fontWeight: 700, color: COLORS.blue, margin: 0 }}>{patientId}</p>
          {(form.hoTen || age) && (
            <p style={{ fontSize: 13, color: COLORS.gray600, margin: "6px 0 0" }}>
              {[form.hoTen, age, form.gioiTinh].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>

        <p style={styles.sectionTitle}>Ảnh thông tin bệnh nhân</p>
        <label style={{
          ...styles.card, display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
          border: `1.5px dashed ${COLORS.gray200}`, cursor: extracting ? "wait" : "pointer",
        }}>
          {photoPreview ? (
            <>
              <img src={photoPreview} alt="Ảnh bệnh nhân" style={{ maxWidth: "100%", maxHeight: 220, borderRadius: 10, objectFit: "contain" }} />
              {!extracting && <span style={{ fontSize: 12, color: COLORS.blue, fontWeight: 600 }}>Chọn ảnh khác</span>}
            </>
          ) : (
            <>
              <span style={{ fontSize: 28 }}>📷</span>
              <span style={{ fontSize: 13, color: COLORS.gray600, fontWeight: 600 }}>Chụp ảnh / Tải ảnh thông tin bệnh nhân</span>
              <span style={{ fontSize: 11, color: COLORS.gray400 }}>Hệ thống sẽ tự động nhận dạng thông tin hành chính</span>
            </>
          )}
          <input type="file" accept="image/*" style={{ display: "none" }} onChange={handleFile} disabled={extracting} />
        </label>
        {extracting && <p style={{ fontSize: 12, color: COLORS.blue, textAlign: "center", margin: "-4px 0 12px" }}>⏳ Đang nhận dạng thông tin từ ảnh (khoảng 5–15 giây)...</p>}
        {error && <p style={{ fontSize: 12, color: COLORS.red, textAlign: "center", margin: "-4px 0 12px" }}>{error}</p>}
        {!extracting && Object.values(autoFilled).some(Boolean) && (
          <p style={{ fontSize: 12, color: COLORS.green, textAlign: "center", margin: "-4px 0 12px" }}>
            ✓ Đã tự điền {Object.values(autoFilled).filter(Boolean).length} trường. Vui lòng kiểm tra lại trước khi lưu.
          </p>
        )}

        <p style={styles.sectionTitle}>Thông tin hành chính (tự động nhận dạng)</p>
        <div style={styles.card}>
          {ADMIN_FIELDS.map(([key, label]) => {
            const Tag = key === "chanDoan" || key === "diaChi" ? "textarea" : "input";
            return (
              <div key={key} style={{ marginBottom: 10 }}>
                <label style={labelStyle}>
                  {label}
                  {autoFilled[key] && <span style={{ color: COLORS.green, fontWeight: 500 }}> · tự điền</span>}
                  {key === "ngaySinh" && age && <span style={{ color: COLORS.gray600, fontWeight: 500 }}> · {age}</span>}
                </label>
                <Tag
                  value={form[key] || ""}
                  onChange={setField(key)}
                  rows={key === "chanDoan" ? 4 : 2}
                  placeholder={key === "ngaySinh" || key === "hanThe" ? "dd/mm/yyyy" : ""}
                  inputMode={key === "dienThoai" ? "tel" : undefined}
                  style={{
                    ...inputFieldStyle,
                    ...(Tag === "textarea" ? { resize: "vertical" } : {}),
                    ...(autoFilled[key] ? { borderColor: "#86EFAC", background: COLORS.greenSoft } : {}),
                  }}
                />
              </div>
            );
          })}
        </div>

        <p style={styles.sectionTitle}>Thông tin điều trị (bác sĩ tự điền)</p>
        <div style={styles.card}>
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Ngày khám</label>
              <input type="date" value={form.ngayKham || ""} onChange={setField("ngayKham")} style={inputFieldStyle} />
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Ngày tái khám</label>
              <input type="date" value={form.ngayTaiKham || ""} onChange={setField("ngayTaiKham")} style={inputFieldStyle} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontSize: 11, color: COLORS.gray400 }}>Hẹn sau:</span>
            {[[7, "1 tuần"], [14, "2 tuần"], [30, "1 tháng"], [90, "3 tháng"]].map(([d, l]) => (
              <button key={d} onClick={() => setFollowUpAfter(d)} style={{
                border: `1px solid ${COLORS.gray200}`, background: COLORS.white, borderRadius: 999,
                padding: "3px 10px", fontSize: 12, color: COLORS.gray600, cursor: "pointer",
              }}>{l}</button>
            ))}
          </div>
          {form.ngayTaiKham && <div style={{ marginTop: 8 }}><FollowUpBadge iso={form.ngayTaiKham} /></div>}

          <label style={{ ...labelStyle, marginTop: 14 }}>Thuốc điều trị</label>
          {meds.length === 0 && <p style={{ fontSize: 12, color: COLORS.gray400, margin: "4px 0 0" }}>Chưa có thuốc nào.</p>}
          {meds.map((m, i) => (
            <div key={i} style={{ border: `1px solid ${COLORS.gray200}`, borderRadius: 10, padding: 10, marginTop: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: COLORS.gray600 }}>Thuốc {i + 1}</span>
                <button onClick={() => removeMed(i)} style={{ border: "none", background: "none", color: COLORS.red, fontSize: 13, cursor: "pointer" }}>✕ Xoá</button>
              </div>
              <input placeholder="Tên thuốc, hàm lượng (vd: Flixotide 50mcg)" value={m.ten} onChange={(e) => updateMed(i, "ten", e.target.value)} style={inputFieldStyle} />
              <div style={{ display: "flex", gap: 6 }}>
                <input placeholder="Liều mỗi lần (vd: 2 nhát xịt)" value={m.lieuLuong} onChange={(e) => updateMed(i, "lieuLuong", e.target.value)} style={{ ...inputFieldStyle, flex: 3 }} />
                <input placeholder="Số ngày" inputMode="numeric" value={m.soNgay || ""} onChange={(e) => updateMed(i, "soNgay", e.target.value)} style={{ ...inputFieldStyle, flex: 1 }} />
              </div>
              <input placeholder="Cách dùng (vd: sáng 1, tối 1, sau ăn)" value={m.cachDung ?? m.tanSuat ?? ""} onChange={(e) => updateMed(i, "cachDung", e.target.value)} style={inputFieldStyle} />
            </div>
          ))}
          <button onClick={addMed} style={{ ...styles.btn("ghost"), marginTop: 8 }}>+ Thêm thuốc</button>

          <label style={{ ...labelStyle, marginTop: 14 }}>Lời dặn</label>
          <textarea value={form.loiDan || ""} onChange={setField("loiDan")} rows={3} placeholder="Vd: tái khám ngay khi khó thở, sốt cao..." style={{ ...inputFieldStyle, resize: "vertical" }} />

          <label style={{ ...labelStyle, marginTop: 12 }}>Tiền sử bệnh</label>
          <textarea value={form.tienSuBenh || ""} onChange={setField("tienSuBenh")} rows={2} style={{ ...inputFieldStyle, resize: "vertical" }} />

          <label style={{ ...labelStyle, marginTop: 12 }}>Ghi chú</label>
          <textarea value={form.ghiChu || ""} onChange={setField("ghiChu")} rows={2} style={{ ...inputFieldStyle, resize: "vertical" }} />
        </div>

        <button onClick={handleSave} disabled={extracting} style={{ ...styles.btn("primary"), opacity: extracting ? 0.6 : 1 }}>
          💾 Lưu hồ sơ bệnh nhân
        </button>
        {existingPatient && (
          <button onClick={handleDelete} style={{ ...styles.btn("secondary"), color: COLORS.red, marginTop: 10 }}>
            🗑 Xoá hồ sơ
          </button>
        )}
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
  const [pendingFile, setPendingFile] = useState(null);
  const [formKey, setFormKey] = useState(0);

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
        onAddFromPhoto={(file) => { setEditingPatient(null); setPendingFile(file); setFormKey((k) => k + 1); setTab("patientForm"); }}
        onAddManual={() => { setEditingPatient(null); setPendingFile(null); setFormKey((k) => k + 1); setTab("patientForm"); }}
        onOpen={(id) => { setEditingPatient(patients.find((p) => p.id === id) || null); setPendingFile(null); setFormKey((k) => k + 1); setTab("patientForm"); }}
      />
    ),
    patientForm: (
      <PatientFormScreen
        key={formKey}
        existingPatient={editingPatient}
        initialFile={pendingFile}
        onSave={(p) => { savePatient(p); setPendingFile(null); setTab("patients"); }}
        onDelete={(id) => { setPatients((prev) => prev.filter((p) => p.id !== id)); setTab("patients"); }}
        onCancel={() => { setPendingFile(null); setTab("patients"); }}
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
