// Xử lý chung cho Netlify Function và Vercel Function: proxy giữa app HenCare và Claude API.
// API key nằm ở biến môi trường trên Netlify/Vercel (ANTHROPIC_API_KEY), không bao giờ gửi xuống trình duyệt.
import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-opus-5-5";
const BETAS = ["server-side-fallback-2026-07-01"];

const ADMIN_KEYS = [
  "hoTen", "ngaySinh", "gioiTinh", "maKCB", "diaChi",
  "dienThoai", "doiTuong", "soThe", "hanThe", "chanDoan",
];

const PATIENT_SCHEMA = {
  type: "object",
  properties: Object.fromEntries(ADMIN_KEYS.map((k) => [k, { type: "string" }])),
  required: ADMIN_KEYS,
  additionalProperties: false,
};

const EXTRACT_PROMPT = `Đây là ảnh chụp thông tin hành chính của một bệnh nhân (màn hình phần mềm bệnh viện, phiếu khám, thẻ BHYT...).
Đọc kỹ ảnh và điền các trường sau, giữ nguyên chính tả tiếng Việt có dấu như trong ảnh. Trường nào ảnh không có thì để chuỗi rỗng "", không đoán.
- hoTen: họ và tên bệnh nhân, viết hoa chữ cái đầu mỗi từ (ví dụ "Huỳnh Võ Lê Vy")
- ngaySinh: ngày sinh dạng dd/mm/yyyy
- gioiTinh: "Nam" hoặc "Nữ"
- maKCB: mã khám chữa bệnh / mã bệnh nhân / mã y tế
- diaChi: địa chỉ đầy đủ
- dienThoai: số điện thoại, chỉ gồm chữ số
- doiTuong: đối tượng (ví dụ "BHYT", "Viện phí", "Dịch vụ")
- soThe: số thẻ BHYT
- hanThe: hạn thẻ BHYT dạng dd/mm/yyyy
- chanDoan: toàn bộ chẩn đoán kèm mã ICD, các chẩn đoán ngăn cách bởi " / "
Không điền thông tin điều trị (thuốc, liều lượng, ngày tái khám).`;

const CHAT_SYSTEM = `Bạn là chatbot AI của ứng dụng HenCare — hỗ trợ phụ huynh quản lý hen phế quản trẻ dưới 5 tuổi.

Hướng dẫn:
- Trả lời bằng tiếng Việt, ngắn gọn, thân thiện
- Hỏi thêm triệu chứng cụ thể khi cần
- Đưa ra khuyến nghị theo 3 vùng: xanh/vàng/đỏ
- KHÔNG chẩn đoán xác định, KHÔNG thay thế bác sĩ
- Khi có dấu hiệu nguy hiểm: yêu cầu đến cơ sở y tế ngay
- Mỗi câu trả lời tối đa 150 từ
- Dùng emoji phù hợp để dễ đọc`;

const ALLOWED_MEDIA = ["image/jpeg", "image/png", "image/webp", "image/gif"];

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });

function textOf(response) {
  return response.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

async function extractPatient(client, image) {
  if (!image || !ALLOWED_MEDIA.includes(image.mediaType) || typeof image.data !== "string") {
    return json(400, { error: "Ảnh không hợp lệ (chỉ nhận JPEG, PNG, WEBP, GIF)." });
  }
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: BETAS,
    fallbacks: "default",
    output_config: {
      effort: "low",
      format: { type: "json_schema", schema: PATIENT_SCHEMA },
    },
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.data } },
          { type: "text", text: EXTRACT_PROMPT },
        ],
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    return json(422, { error: "AI từ chối xử lý ảnh này." });
  }
  if (response.stop_reason === "max_tokens") {
    return json(502, { error: "Kết quả nhận dạng bị cắt ngang, vui lòng thử lại." });
  }

  let data;
  try {
    data = JSON.parse(textOf(response));
  } catch {
    return json(502, { error: "Không đọc được kết quả nhận dạng." });
  }
  const patient = Object.fromEntries(
    ADMIN_KEYS.map((k) => [k, typeof data[k] === "string" ? data[k].trim() : ""])
  );
  return json(200, { patient });
}

async function chat(client, messages) {
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 40) {
    return json(400, { error: "Hội thoại không hợp lệ." });
  }
  const clean = messages
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  // API yêu cầu tin nhắn đầu tiên là của user: bỏ lời chào mở đầu của bot.
  while (clean.length && clean[0].role !== "user") clean.shift();
  if (!clean.length) return json(400, { error: "Hội thoại không hợp lệ." });

  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: BETAS,
    fallbacks: "default",
    output_config: { effort: "low" },
    system: CHAT_SYSTEM,
    messages: clean,
  });
  if (response.stop_reason === "refusal") {
    return json(200, { reply: "Xin lỗi, tôi không thể trả lời câu hỏi này. Vui lòng liên hệ bác sĩ." });
  }
  return json(200, { reply: textOf(response) });
}

export async function handleClaudeRequest(req) {
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  const apiKey = process.env.ANTHROPIC_API_KEY || process.env.VITE_ANTHROPIC_API_KEY;
  if (!apiKey) return json(500, { error: "NO_API_KEY" });

  let body;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "Body không phải JSON." });
  }

  const client = new Anthropic({ apiKey, timeout: 25_000, maxRetries: 1 });
  try {
    if (body.action === "extract") return await extractPatient(client, body.image);
    if (body.action === "chat") return await chat(client, body.messages);
    return json(400, { error: "action không hợp lệ." });
  } catch (err) {
    console.error("Claude API error:", err?.status, err?.message);
    if (err instanceof Anthropic.AuthenticationError) return json(500, { error: "API key không hợp lệ." });
    if (err instanceof Anthropic.RateLimitError) return json(429, { error: "Hệ thống đang quá tải, thử lại sau ít phút." });
    if (err instanceof Anthropic.APIError) return json(502, { error: `Lỗi Claude API (${err.status ?? "?"}).` });
    return json(500, { error: "Lỗi máy chủ." });
  }
}
