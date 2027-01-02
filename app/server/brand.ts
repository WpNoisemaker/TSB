// The TSB look for every email the app sends. Tables and inline styles only, and no images,
// so it holds up in Gmail, Outlook and Yahoo even when pictures are blocked.
import { esc } from './lib.js';

export type Brand = {
  title: string;
  body: string;                            // plain text; blank lines start a new paragraph
  code?: string;                           // sign-in code, shown large
  codeLabel?: string;                      // the line above the code
  button?: { label: string; url: string };
  note?: string;                           // small print under the body
};

const FONT = "'Instrument Sans',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";

export function brandHtml(b: Brand) {
  const paras = b.body.trim().split(/\n{2,}/).map((p) =>
    `<p style="margin:0 0 16px;font:400 16px/1.55 ${FONT};color:#111111;word-break:break-word">${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
  const button = b.button && /^https?:\/\//.test(b.button.url)
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px"><tr><td bgcolor="#0D0E11"><a href="${esc(b.button.url)}" style="display:inline-block;padding:15px 28px;font:600 16px/1 ${FONT};color:#ffffff;text-decoration:none">${esc(b.button.label)}</a></td></tr></table>`
    : '';
  const code = b.code
    ? `<p style="margin:0 0 8px;font:400 14px/1.5 ${FONT};color:#55585E">${esc(b.codeLabel || 'Or type this code in the app:')}</p><p style="margin:0 0 24px;padding:16px 20px;background:#F3EBD8;font:700 30px/1.2 ${FONT};letter-spacing:8px;color:#111111">${esc(b.code)}</p>`
    : '';
  const note = b.note ? `<p style="margin:8px 0 0;padding:16px 0 0;border-top:1px solid #E4E3DE;font:400 13px/1.55 ${FONT};color:#55585E;word-break:break-word">${esc(b.note).replace(/\n/g, '<br>')}</p>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(b.title)}</title></head>
<body style="margin:0;padding:0;background:#F6F6F3">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F6F6F3"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
<tr><td bgcolor="#0D0E11" style="padding:26px 32px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="font:700 28px/1 ${FONT};letter-spacing:-1px;color:#ffffff">TSB</td><td valign="top" style="padding-left:3px"><div style="width:8px;height:8px;border-top:2px solid #D8B76A;border-right:2px solid #D8B76A;font-size:0;line-height:0">&nbsp;</div></td></tr></table></td></tr>
<tr><td bgcolor="#FFFFFF" style="padding:32px"><h1 style="margin:0 0 16px;font:700 26px/1.15 ${FONT};letter-spacing:-.6px;color:#111111;word-break:break-word">${esc(b.title)}</h1>${paras}${button}${code}${note}</td></tr>
<tr><td style="padding:20px 32px;font:400 12px/1.5 ${FONT};color:#6B6E73">TSB Card, by The Shina Bello</td></tr>
</table></td></tr></table></body></html>`;
}
