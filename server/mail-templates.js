"use strict";

// 晴天域礼统一品牌邮件模板。
// 所有平台外发邮件（验证码、重置、购买成功、到期提醒、域名更新、系统通知）共用同一套版式，
// 内联样式以兼容 Gmail / Outlook 等邮件客户端；邮件版式使用内联样式；品牌图标无法加载时仍保留替代文本和品牌名称。

const BRAND = Object.freeze({
  name: "晴天域礼",
  tagline: "免费二级域名 · DNS解析 · 域名管理",
  siteUrl: "https://dns.lynli.me",
  support: "qingtian_boss",
  copyright: "© 2026 晴天域礼 · 专注于更好的域名服务",
  // 平台通知邮件统一使用此官方发件人地址。
  from: "Boss@lynli.me"
});

const VARIANTS = Object.freeze({
  register: { title: "注册验证码", subtitle: "欢迎加入晴天域礼", icon: "🤖", button: "访问官网" },
  reset: { title: "重置密码", subtitle: "保护您的账户安全", icon: "🔒", button: "立即重置密码" },
  purchase: { title: "购买成功", subtitle: "感谢您的支持！", icon: "🛒", button: "前往管理中心" },
  expiry: { title: "到期提醒", subtitle: "请及时续费，避免停用", icon: "⏰", button: "立即续费" },
  domainUpdate: { title: "域名管理通知", subtitle: "您的域名已更新", icon: "🌐", button: "查看详情" },
  system: { title: "系统通知", subtitle: "感谢您一直以来的支持", icon: "📣", button: "访问官网" }
});

function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// 信息行：rows = [{ icon, label, value, accent }]
function renderRows(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return "";
  const lines = rows.map(row => {
    const accent = row.accent ? ' style="color:#e0453a;font-weight:700;"' : "";
    return `
      <tr>
        <td style="padding:10px 18px; font-size:15px; color:#5b6b7d;">${esc(row.icon || "•")}</td>
        <td style="padding:10px 0; font-size:15px; color:#5b6b7d; width:130px;">${esc(row.label)}</td>
        <td style="padding:10px 18px 10px 0; font-size:15px; color:#1f2d3d; font-weight:600;"${accent}>${esc(row.value)}</td>
      </tr>`;
  }).join("");
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0; background:#eef4fc; border-radius:12px;">
      <tbody>${lines}
      </tbody>
    </table>`;
}

/**
 * 渲染完整品牌邮件 HTML。
 * @param {object} opts
 * @param {string} opts.variant  register | reset | purchase | expiry | domainUpdate | system
 * @param {string} [opts.title] 覆盖横幅标题
 * @param {string} [opts.subtitle] 覆盖横幅副标题
 * @param {string} [opts.greeting] 称呼语，默认“您好！”
 * @param {string[]} [opts.intro] 正文说明段落（每行一段）
 * @param {string} [opts.code] 验证码（大号块展示）
 * @param {Array} [opts.rows] 信息行
 * @param {string} [opts.buttonLabel] 按钮文案（默认取 variant）
 * @param {string} [opts.buttonUrl] 按钮链接（默认官网）
 * @param {string} [opts.note] 按钮下方补充说明
 * @param {string} [opts.bodyHtml] 额外自定义 HTML（已由调用方转义）
 */
function renderMailTemplate(opts) {
  const options = opts || {};
  const variant = VARIANTS[options.variant] || VARIANTS.system;
  const title = esc(options.title || variant.title);
  const subtitle = esc(options.subtitle || variant.subtitle);
  const greeting = esc(options.greeting || "您好！");
  const intro = Array.isArray(options.intro) ? options.intro.map(line => `<p style="margin:0 0 12px; font-size:15px; line-height:1.7; color:#1f2d3d;">${esc(line)}</p>`).join("") : "";
  const codeBlock = options.code ? `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;">
      <tbody><tr>
        <td align="center" style="background:#eef4fc; border-radius:12px; padding:22px 0; font-size:34px; letter-spacing:10px; font-weight:700; color:#16498f; font-family:Arial,Helvetica,sans-serif;">${esc(options.code)}</td>
      </tr></tbody>
    </table>` : "";
  const rows = renderRows(options.rows);
  const buttonLabel = esc(options.buttonLabel || variant.button);
  const buttonUrl = esc(options.buttonUrl || BRAND.siteUrl);
  const note = options.note ? `<p style="margin:14px 0 0; font-size:13px; line-height:1.7; color:#5b6b7d;">${esc(options.note)}</p>` : "";
  const bodyHtml = options.bodyHtml || "";
  const brandIcon = '<img src="https://dns.lynli.me/public/assets/qtdns-bot-avatar.svg" alt="晴天域礼机器人" width="48" height="48" style="display:block;width:48px;height:48px;border-radius:14px;background:#fff;object-fit:cover;border:1px solid #dce8f7;">';

  return `<!DOCTYPE html>
<html lang="zh-CN" xmlns="http://www.w3.org/1999/xhtml">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0; padding:0; background:#f2f6fc;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f6fc; padding:24px 0;">
    <tbody><tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px; width:100%; background:#ffffff; border-radius:18px; overflow:hidden; border:1px solid #e3ecf7;">

        <!-- 品牌条 -->
        <tr>
          <td style="padding:18px 24px; border-bottom:1px solid #eef3fa;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tbody><tr>
                <td>
                  <table role="presentation" cellpadding="0" cellspacing="0"><tbody><tr>
                    <td style="width:48px;height:48px;border-radius:14px;background:#fff;text-align:center;">${brandIcon}</td>
                    <td style="padding-left:12px;">
                      <div style="font-size:18px; font-weight:700; color:#16324f; line-height:1.3;">${esc(BRAND.name)}</div>
                      <div style="font-size:12px; color:#5b6b7d;">${esc(BRAND.tagline)}</div>
                    </td>
                  </tr></tbody></table>
                </td>
                <td align="right" style="font-size:12px; color:#8aa0b8;">官方邮件</td>
              </tr></tbody>
            </table>
          </td>
        </tr>

        <!-- 蓝色横幅 -->
        <tr>
          <td style="background:linear-gradient(135deg,#16498f 0%,#1f63b8 55%,#2f7fe0 100%); padding:30px 24px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tbody><tr>
              <td>
                <div style="font-size:28px; font-weight:700; color:#ffffff; line-height:1.3;">${title}</div>
                <div style="margin-top:6px; font-size:15px; color:#cfe4fb;">${subtitle}</div>
              </td>
              <td align="right" style="font-size:46px;">${variant.icon}</td>
            </tr></tbody>
            </table>
          </td>
        </tr>

        <!-- 正文 -->
        <tr>
          <td style="padding:26px 24px 10px;">
            <p style="margin:0 0 12px; font-size:15px; font-weight:600; color:#1f2d3d;">${greeting}</p>
            ${intro}
            ${codeBlock}
            ${rows}
            ${bodyHtml}
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0 6px;">
              <tbody><tr>
                <td align="center" style="background:#2f7fe0; border-radius:10px;">
                  <a href="${buttonUrl}" style="display:inline-block; padding:13px 34px; font-size:15px; font-weight:600; color:#ffffff; text-decoration:none;">${buttonLabel}</a>
                </td>
              </tr></tbody>
            </table>
            ${note}
          </td>
        </tr>

        <!-- 底栏 -->
        <tr>
          <td style="padding:18px 24px; border-top:1px solid #eef3fa; background:#f7fafe;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tbody><tr>
                <td style="font-size:13px; color:#5b6b7d;">🌐 官网直达：${esc(BRAND.siteUrl)}</td>
                <td align="right" style="font-size:13px; color:#5b6b7d;">客服：${esc(BRAND.support)}</td>
              </tr></tbody>
            </table>
          </td>
        </tr>

        <!-- 页脚 -->
        <tr>
          <td align="center" style="padding:14px 24px; font-size:12px; color:#8aa0b8;">${esc(BRAND.copyright)}</td>
        </tr>

      </table>
    </td></tr></tbody>
  </table>
</body>
</html>`;
}

module.exports = { BRAND, VARIANTS, renderMailTemplate, esc };
