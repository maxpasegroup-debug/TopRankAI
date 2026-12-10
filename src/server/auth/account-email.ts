import { company } from "@/shared/company";

const logo = "https://toprankai.online/brand/toprank-email.png";

function escapeHtml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function emailFrame(title: string, instructions: string, actionHtml: string, notice: string) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><style>
  @media (max-width:480px){.page{padding:16px 8px!important}.inset{padding-left:20px!important;padding-right:20px!important}.headline{font-size:29px!important}}
</style></head>
<body style="margin:0;padding:0;background:#f6f1f3;color:#271a21;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">${instructions}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f6f1f3"><tr>
<td class="page" align="center" style="padding:36px 12px">
<!--[if mso]><table role="presentation" width="536" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="width:100%;max-width:536px;border:1px solid #e6d9df;border-top:5px solid #850d39;border-radius:16px;border-spacing:0">
  <tr><td class="inset" style="padding:27px 36px 24px;border-bottom:1px solid #eee4e8">
    <img src="${logo}" width="164" height="38" alt="TopRank AI" style="display:block;border:0;font:bold 22px Arial;color:#800c38">
  </td></tr>
  <tr><td class="inset" style="padding:30px 36px 26px">
    <h1 class="headline" style="margin:0 0 12px;font:700 34px/1.13 Arial,Helvetica,sans-serif;letter-spacing:-1px;color:#281923">${title}</h1>
    <p style="margin:0 0 24px;font-size:16px;line-height:25px;color:#53444d">${instructions}</p>
    ${actionHtml}
    <p style="margin:22px 0 0;font-size:14px;line-height:22px;color:#65545e">${notice}</p>
  </td></tr>
  <tr><td class="inset" bgcolor="#faf6f8" style="border-top:1px solid #eee4e8;border-radius:0 0 16px 16px;padding:16px 36px;font-size:13px;line-height:21px;color:#584852">
    Need help? <a href="mailto:${company.email}" style="font-weight:bold;color:#800c38;text-decoration:underline">${company.email}</a>
  </td></tr>
</table><!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
}

export function verificationEmail(code: string, purpose: "registration" | "pin") {
  const instructions = purpose === "registration"
    ? "Enter this code on the registration screen to finish creating your TopRank AI account."
    : "Enter this code on the TopRank AI verification screen to continue.";
  const privacy = purpose === "pin" ? "Keep your code and PIN private." : "Keep this code private.";
  const notice = privacy + " If you didn’t request it, you can ignore this email.";
  const codePanel = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#700a33" style="border-radius:12px">
    <tr><td align="center" style="padding:20px 8px 21px;color:#ffffff">
      <p style="margin:0 0 7px;font:bold 12px/18px Arial,sans-serif;letter-spacing:1.3px;text-transform:uppercase;color:#ffe8ef">Verification code</p>
      <p dir="ltr" style="margin:0;font:700 36px/44px 'Courier New',monospace;letter-spacing:4px;color:#ffffff">${escapeHtml(code)}</p>
      <p style="margin:6px 0 0;font-size:13px;line-height:19px;color:#ffe8ef">Valid for 10 minutes</p>
    </td></tr></table>`;
  return {
    html: emailFrame("Verify your email", instructions, codePanel, notice),
    text: `${instructions}\n\nVerification code: ${code}\nValid for 10 minutes.\n\n${notice}\n\nNeed help? ${company.email}`,
  };
}

export function passwordResetEmail(url: string) {
  const instructions = "Use the button below to choose a new password for your TopRank AI account.";
  const notice = "This link expires 30 minutes after your request. If you didn’t request a password reset, you can ignore this email.";
  const resetButton = `<table role="presentation" cellpadding="0" cellspacing="0"><tr>
    <td bgcolor="#800c38" style="border:1px solid #800c38;border-radius:8px;mso-padding-alt:14px 22px">
      <a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 22px;font:bold 16px/20px Arial,sans-serif;color:#ffffff;text-decoration:none">Reset password</a>
    </td></tr></table>`;
  return {
    html: emailFrame("Reset your password", instructions, resetButton, notice),
    text: `Use this link to reset your TopRank AI password:\n${url}\n\n${notice}\n\nNeed help? ${company.email}`,
  };
}

export function passwordChangedEmail(){
  const title="Your TopRank AI password was changed";
  const message="If you made this change, you can use your new password the next time you sign in.";
  const notice="If this wasn’t you, contact "+company.email+" immediately to secure your account.";
  return {subject:title,html:emailFrame(title,message,"",notice),text:[title,message,notice].join("\n\n")};
}
