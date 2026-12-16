/**
 * Adapted (not byte-copied) from WEBSITE/packages/shared/src/email.ts:
 * `escapeHtml`, `document`, `paragraph` and `buildReplyMail`. Only the reply
 * template is vendored; the newsletter templates and their compliance tests
 * stay in the website repo. See PROVENANCE.md.
 */
export interface EmailBody {
	subject: string;
	html: string;
	text: string;
}

export function escapeHtml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function document(title: string, body: string): string {
	return [
		'<!doctype html>',
		'<html lang="en">',
		'<head>',
		'<meta charset="utf-8">',
		'<meta name="viewport" content="width=device-width,initial-scale=1">',
		`<title>${escapeHtml(title)}</title>`,
		'</head>',
		'<body style="margin:0;padding:0;background-color:#ffffff">',
		'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#ffffff">',
		'<tr><td align="center" style="padding:24px 16px">',
		'<table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px">',
		'<tr><td style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#111111">',
		body,
		'</td></tr>',
		'</table>',
		'</td></tr>',
		'</table>',
		'</body>',
		'</html>'
	].join('\n');
}

function paragraph(html: string): string {
	return `<p style="margin:0 0 16px">${html}</p>`;
}

/** Operator-typed body becomes escaped HTML with `<br>` for newlines. */
export function buildReplyMail(input: { body: string; fromName: string }): EmailBody {
	const safeBody = escapeHtml(input.body).replace(/\r\n|\r|\n/g, '<br>');
	return {
		subject: `Re: your message to ${input.fromName}`,
		html: document('Reply', paragraph(safeBody)),
		text: input.body
	};
}
